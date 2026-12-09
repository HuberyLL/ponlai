/*!
 * Adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater), src/world/wildlife/Birds.js.
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import { BIRD } from './BirdShapes.ts';
import { standHeight } from './BirdPose.ts';
import { FAN, type Perch } from './BirdPerches.ts';
import { FLUSH, flyTo, threat, windYaw, type Bird, type Coast } from './Aloft.ts';
import { MODE, angleDiff, approach, spring } from './Flight.ts';

// How a seabird comes down onto a perch, stands on it and leaves it, as tidewater's birds do.
//
// A bird picks a free perch of its kind, flies to a point out along the perch's way off (where
// tidewater's come in from downwind: here the groves stand behind the perches), glides in along a
// cubic Hermite curve from its flight to a standing stop (braking, legs let down, quick shallow beats
// in the last second) and stands: facing into the wind with a few shuffling steps when the wind has
// turned past it, its head flicking about, its wings stretched up now and then and just after
// landing. It leaves when it grows restless, or when someone comes nearer than its species' flight
// distance (Aloft.ts FLUSH; on the sand a gull's is wider), opening its wings and jumping up, flapping
// hard: away from whoever came near (or along the perch's way off) and turned toward the wind, as
// tidewater's, but held within the fan of ways off the perch has clear of the groves
// (BirdPerches.ts FAN). By night a standing gull does not grow restless. A perch with someone within PICK_CLEAR metres is not picked, and a bird gives up its
// approach when someone comes within APPROACH_CLEAR times its flight distance of the perch.

// no perch is picked with someone within PICK_CLEAR metres of it; an approach is given up with
// someone within APPROACH_CLEAR times the flight distance
const PICK_CLEAR = 18, APPROACH_CLEAR = 2.5;
// how far out from its perch a bird starts its approach, and how high over it (m), by species
const APPROACH = { [ BIRD.GULL ]: [ 16, 2.5 ], [ BIRD.PELICAN ]: [ 22, 3 ] } as Readonly<Record<number, readonly [ number, number ]>>;
// a take-off's length (s), and the most it turns toward the wind (rad)
const TAKEOFF = 1.1, INTO_WIND = 0.35;
// the spring (Flight.ts `spring`, 1/s) of a standing bird's head flicking toward something new
const HEAD_FLICK = 25;

/** The body's height over the feet of `a` standing (m). */
export function bodyHeight( a: Bird ): number {

	return standHeight( a.f.sp ) * ( a.kind === BIRD.PELICAN ? 0.92 : 1 ) * a.f.scale;

}

// the flight distance of `a` on its perch (m)
function flush( a: Bird ): number {

	return FLUSH[ a.kind ] * ( a.perch?.kind === 'sand' && a.kind === BIRD.GULL ? 1.6 : 1 );

}

/** Sets `a` standing on `p` (already there, as a start places it). */
export function settle( a: Bird, coast: Coast, p: Perch ): void {

	a.perch = p;
	p.bird = a.id;
	stand( a, 20 + a.rng() * 120, 1 );
	a.f.turnTo( windYaw( coast.air ) + p.jitter );

}

// standing on its perch from now, for `restless` seconds, its wings' fold `fold`
function stand( a: Bird, restless: number, fold: number ): void {

	const f = a.f, p = a.perch!;
	a.state = 'perched';
	a.t = restless;
	a.fold = fold;
	a.stretch = fold < 1 ? 0.8 : 0;
	a.shuffle = 0;
	a.alarm = 0;
	// the head goes on from where it was in the air
	a.head = { yaw: { x: f.headYaw, v: 0 }, pitch: { x: f.headPitch, v: 0 }, yawTo: f.headYaw, pitchTo: f.headPitch, next: 0 };
	f.ground( MODE.STAND );
	f.x = p.x; f.y = p.y; f.z = p.z;
	f.pitch = a.kind === BIRD.PELICAN ? 0.12 : 0.24;
	f.gait = f.stride = 0;

}

/** Lets go of its perch. */
export function unperch( a: Bird ): void {

	if ( a.perch && a.perch.bird === a.id ) a.perch.bird = - 1;
	a.perch = null;

}

/** A free perch for `a` (a pelican's among the low ones), nearer ones and by night rock rather
 * than sand favoured, none with someone near it; or null. */
export function pickPerch( a: Bird, coast: Coast, roost: boolean ): Perch | null {

	let best: Perch | null = null, score = - Infinity;
	for ( const p of coast.perches ) {

		if ( p.bird >= 0 || ( a.kind === BIRD.PELICAN && ! p.pelican ) ) continue;
		if ( threat( coast.near, p.x, p.y, p.z ) < PICK_CLEAR ) continue;
		const s = - Math.hypot( p.x - a.f.x, p.z - a.f.z ) * 0.01 + a.rng() * 2 + ( roost && p.kind !== 'sand' ? 1 : 0 );
		if ( s > score ) { score = s; best = p; }

	}
	return best;

}

/** Sends `a` to perch `p`. */
export function approachPerch( a: Bird, p: Perch ): void {

	a.state = 'approach';
	a.perch = p;
	p.bird = a.id;

}

/** One step of `a` flying to its perch: to a point out from it, then the landing. Returns false
 * once it has given up (someone came too near the perch). */
export function stepApproach( a: Bird, coast: Coast, dt: number ): boolean {

	const f = a.f, p = a.perch!, air = coast.air, [ back, over ] = APPROACH[ a.kind ];
	if ( threat( coast.near, p.x, p.y, p.z ) < FLUSH[ a.kind ] * APPROACH_CLEAR ) {

		unperch( a );
		return false;

	}
	// (in along its way off, the one way in that is clear of the groves)
	const ax = p.x + p.out.x * back, az = p.z + p.out.z * back;
	if ( Math.hypot( ax - f.x, az - f.z ) < ( a.kind === BIRD.PELICAN ? 6 : 5 ) ) {

		// the landing's first step is this step's: a step that only began it held the bird still
		beginLanding( a );
		stepLanding( a, dt );

	} else flyTo( a, air, dt, ax, p.y + over, az, f.cfg.speed * 0.85, 1 );
	return true;

}

// begins the landing on its perch along a curve from its flight
function beginLanding( a: Bird ): void {

	const f = a.f, p = a.perch!, h = bodyHeight( a );
	const dist = Math.hypot( p.x - f.x, p.y + h - f.y, p.z - f.z );
	a.landing = { x0: f.x, y0: f.y, z0: f.z, vx: f.vx, vy: f.vy, vz: f.vz, T: Math.min( 4, Math.max( 1.2, dist / Math.max( 4, f.speed ) * 1.7 ) ), h };
	a.state = 'land';
	a.t = 0;

}

const smooth = ( a: number, b: number, x: number ) => {

	const t = Math.min( 1, Math.max( 0, ( x - a ) / ( b - a ) ) );
	return t * t * ( 3 - 2 * t );

};

/** One step of the landing: the cubic Hermite from where it began to its perch, arriving slowly
 * along its approach. */
export function stepLanding( a: Bird, dt: number ): void {

	const f = a.f, L = a.landing!, p = a.perch!;
	a.t += dt;
	const s = Math.min( 1, a.t / L.T ), T = L.T;
	const x1 = p.x, y1 = p.y + L.h, z1 = p.z;
	const h00 = 2 * s * s * s - 3 * s * s + 1, h10 = s * s * s - 2 * s * s + s, h01 = - 2 * s * s * s + 3 * s * s, h11 = s * s * s - s * s;
	const d00 = 6 * s * s - 6 * s, d10 = 3 * s * s - 4 * s + 1, d01 = - 6 * s * s + 6 * s, d11 = 3 * s * s - 2 * s;
	const ex = ( x1 - L.x0 ) * 0.05, ez = ( z1 - L.z0 ) * 0.05;
	f.x = h00 * L.x0 + h10 * T * L.vx + h01 * x1 + h11 * T * ex;
	f.y = h00 * L.y0 + h10 * T * L.vy + h01 * y1 + h11 * T * 0.2;
	f.z = h00 * L.z0 + h10 * T * L.vz + h01 * z1 + h11 * T * ez;
	const vx = ( d00 * L.x0 + d10 * T * L.vx + d01 * x1 + d11 * T * ex ) / T;
	const vy = ( d00 * L.y0 + d10 * T * L.vy + d01 * y1 + d11 * T * 0.2 ) / T;
	const vz = ( d00 * L.z0 + d10 * T * L.vz + d01 * z1 + d11 * T * ez ) / T;
	// it faces along its way, the more slowly the slower it goes: slowing over its perch, its way's
	// heading can swing round in a step, which turned it about in a frame
	const hs = Math.hypot( vx, vz );
	const turn = angleDiff( Math.atan2( vx, vz ), f.yaw ) * approach( 2 * hs, dt );
	f.bank += ( Math.min( 0.6, Math.max( - 0.6, turn / dt * hs / 9.81 ) ) - f.bank ) * approach( 6, dt );
	f.yaw += turn;
	f.vx = vx; f.vy = vy; f.vz = vz;
	f.speed = Math.hypot( hs, vy );
	f.gamma = Math.atan2( vy, Math.max( hs, 0.1 ) );
	// braking, the legs let down, quick shallow beats in the last second
	f.flare = smooth( 0.45, 0.9, s );
	f.legs = smooth( 0.3, 0.75, s );
	f.flapWant = s > 0.55 ? 0.6 : 0.15;
	f.animate( dt );
	if ( s >= 1 ) {

		stand( a, 25 + a.rng() * 120, 0 );

	}

}

/** One step of `a` standing on its perch: the wind's shuffle, the head, the wings; it takes off
 * when someone comes too near or it grows restless (by day). Returns true once it has taken off. */
export function stepStanding( a: Bird, coast: Coast, dt: number ): boolean {

	const f = a.f, p = a.perch!, sp = f.sp, H = a.head!;
	// turn to face into the wind, in a few shuffling steps
	const err = angleDiff( windYaw( coast.air ) + p.jitter, f.yaw );
	a.shuffle = Math.max( 0, a.shuffle! - dt );
	if ( Math.abs( err ) > 0.5 && a.shuffle <= 0 ) a.shuffle = 0.6;
	if ( a.shuffle > 0 ) {

		f.yaw += err * approach( 5, dt );
		f.gait = a.shuffle * 18;
		f.stride = sp.legs.toe * 0.8;

	} else f.stride = 0;
	// the head flicks toward something new every so often
	const pelican = a.kind === BIRD.PELICAN, range = pelican ? 0.6 : 1.2, pitch0 = pelican ? 0.75 : - 0.12;
	H.next -= dt;
	if ( H.next <= 0 ) {

		H.next = 0.4 + a.rng() * 2.2;
		H.yawTo = ( a.rng() - 0.5 ) * 2 * range;
		H.pitchTo = pitch0 + ( a.rng() - 0.5 ) * 0.3;

	}
	spring( H.yaw, H.yawTo, HEAD_FLICK, dt );
	spring( H.pitch, H.pitchTo, HEAD_FLICK, dt );
	f.headYaw = H.yaw.x; f.headPitch = H.pitch.x;
	// the wings: folded, stretched up for a moment now and then
	a.stretch = Math.max( 0, a.stretch! - dt );
	if ( a.stretch <= 0 && a.rng() < dt / 90 ) a.stretch = 1.6;
	f.stretch = Math.sin( Math.PI * Math.min( 1, a.stretch / 1.6 ) );
	a.fold = Math.min( 1, a.fold! + dt * 2.5 );
	f.fold = a.fold;
	// someone too near, a moment's alarm, and away; or restless (not by night, for a gull)
	a.t -= dt * ( a.kind === BIRD.GULL ? coast.day : 1 );
	const body = p.y + bodyHeight( a );
	if ( threat( coast.near, p.x, body, p.z ) < flush( a ) ) {

		a.alarm! += dt;
		if ( a.alarm! > ( pelican ? 0.3 : 0.15 + ( a.id % 5 ) * 0.07 ) ) {

			// away from them, and out to sea, clear of the groves behind the coast
			const n = nearestAway( coast, p );
			takeOff( a, coast, n.x, n.z );
			return true;

		}

	} else {

		a.alarm = 0;
		if ( a.t <= 0 ) {

			takeOff( a, coast, p.out.x, p.out.z );
			return true;

		}

	}
	return false;

}

// the way from the nearest person to the perch (x, z)
function nearestAway( coast: Coast, p: Perch ): { x: number; z: number } {

	let best = { x: 0, z: 1 }, d = Infinity;
	for ( const q of coast.near ) {

		const e = Math.hypot( p.x - q.x, p.z - q.z );
		if ( e < d ) { d = e; best = { x: p.x - q.x, z: p.z - q.z }; }

	}
	return best;

}

/** Takes `a` off its perch, away along ( ux, uz ): its wings open, it jumps up between straight
 * away and into the wind and climbs out flapping hard. */
export function takeOff( a: Bird, coast: Coast, ux: number, uz: number ): void {

	const f = a.f, p = a.perch!;
	// between away and into the wind, held within the perch's clear fan
	const away = Math.atan2( ux, uz ), into = windYaw( coast.air ), off = Math.atan2( p.out.x, p.out.z );
	const want = away + Math.min( INTO_WIND, Math.max( - INTO_WIND, angleDiff( into, away ) ) );
	f.mode = MODE.AIR;
	f.x = p.x; f.y = p.y + bodyHeight( a ); f.z = p.z;
	f.turnTo( off + Math.min( FAN, Math.max( - FAN, angleDiff( want, off ) ) ) );
	f.speed = f.cfg.minSpeed * 0.55;
	f.vy = 1.6;
	f.bank = 0;
	f.pitch = 0.5;
	f.flap = 1;
	f.phaseTo( 0.2 );
	f.fold = a.fold!;
	f.legs = 1;
	f.stretch = f.stride = 0;
	a.state = 'takeoff';
	a.t = 0;
	unperch( a );

}

/** One step of the take-off: wings open, a hop, hard flapping. Returns true once it flies. */
export function stepTakeOff( a: Bird, coast: Coast, dt: number ): boolean {

	const f = a.f;
	a.t += dt;
	f.fold = Math.max( 0, 1 - a.t / 0.18 );
	f.legs = Math.max( 0, 1 - a.t / 0.7 );
	f.extraPitch = 0.35 * Math.max( 0, 1 - a.t / 0.9 );
	f.steer( dt, f.x + Math.sin( f.yaw ) * 30, f.y + 6, f.z + Math.cos( f.yaw ) * 30, f.cfg.speed, 2, 0.2, coast.air.wind );
	f.animate( dt );
	if ( a.t <= TAKEOFF ) return false;
	f.extraPitch = 0;
	f.legs = 0;
	f.fold = 0;
	return true;

}

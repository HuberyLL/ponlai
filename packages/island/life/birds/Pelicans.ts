/*!
 * Adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater), src/world/wildlife/Birds.js.
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import { hash3i, mulberry32 } from '../../../render/data.ts';
import { SEA_LEVEL } from '../../world/ChunkDerived.ts';
import { SwimPath, type PathPoint } from '../SwimPath.ts';
import type { BirdAir } from './BirdAir.ts';
import { FAN, type Perch } from './BirdPerches.ts';
import { TAU, flyTo, threat, windYaw, type Bird, type Coast } from './Aloft.ts';
import { MODE, angleDiff, approach } from './Flight.ts';
import { approachPerch, pickPerch, settle, stepApproach, stepLanding, stepStanding, stepTakeOff } from './Perching.ts';

// The brown pelicans, as tidewater's live.
//
// A line skims the swell round the island, foragers circle over the water and plunge, and a few
// rest on low perches by the water.
//
// - The line (`Line`): its leader flies a loop round the island LOOP_OFF metres off the coast
//   (SwimPath.ts `ring`), low over one half of it and a few metres higher over the other, and the
//   others follow in its track a few metres apart, each a little to one side. A bout of flapping
//   starts at the leader and runs back down the line. Where each bird is and when a bout starts
//   are functions of the scene time (the leader at LINE_SPEED times the time along the loop, a bout
//   in each BOUT window at a time hashed from the window), so the line is the same however the
//   frames fall; the bank, the flapping and the body's pitch follow it in the steps.
// - A forager circles FORAGE_HEIGHT metres over the water off the coast, its head down. After a
//   while it plunges (DIVE of the times, where the water ahead of the dive is clear of the land): it
//   tips over and twists into the water with a big splash, floats, draining its pouch and then
//   swallowing, turned slowly into the wind, and runs off the water into the wind with heavy beats,
//   its feet splashing, to circle again (out to sea instead, turned toward the wind within a perch's
//   FAN, where the land lies within TAKEOFF_RUN ahead); or it rests on a low perch by the water (Perching.ts); or
//   it moves on along the coast to circle again. Someone coming near a floating pelican puts it up.

// the loop's distance off the coast (m), the line's speed along it (m/s), its birds' spacing along
// it (m) and the most of them
const LOOP_OFF = [ 20, 32 ] as const, LINE_SPEED = 11, LINE_GAP = 3.2;
// the loop's height over the sea: low over one half, higher over the other (m)
const LOOP_LOW = 1.1, LOOP_HIGH = 5;
// a bout of flapping in each window of BOUT seconds, BEATS beats long, passed back a bird every
// PASS seconds
const BOUT = 8.5, BEATS = [ 3, 6 ] as const, PASS = 0.38;
// a forager's circle: its height over the sea, its radius (m), and how far its near side lies off
// the coast's farthest point on the ray through its centre (m)
const FORAGE_HEIGHT = [ 11, 16 ] as const, FORAGE_RADIUS = [ 25, 45 ] as const, FORAGE_OFF = [ 10, 40 ] as const;
// how far round the island the next circle lies from the last, at most (rad, both ways together)
const FORAGE_MOVE = 1.0;
// the room a circle keeps over the water beyond its radius (m: a forager swings a little wide), and
// the most steps of that it moves out to find it
const FORAGE_CLEAR = 6, FORAGE_TRIES = 12;
// the share of a forager's circles that end in a dive, and how far ahead the water must be clear of
// the land (m: a plunge from the circles' height runs some twenty metres) by how much (m)
const DIVE = 0.6, DIVE_RUN = 26, DIVE_CLEAR = 6;
// how far a run off the water carries a pelican before it climbs clear (m: three seconds at up to
// eleven metres a second)
const TAKEOFF_RUN = 24;
const SALT_LOOP = 0x5c0a, SALT_BOUT = 0xb0a7;
const _p = { x: 0, z: 0 };
const _at: PathPoint = { x: 0, z: 0, y: 0, hx: 0, hz: 1, curve: 0 };

/** The pelicans' line: its loop round the island and where its leader starts on it. */
export class Line {

	readonly path: SwimPath;
	private readonly start: number;

	private constructor( path: SwimPath, start: number ) {

		this.path = path;
		this.start = start;

	}

	/** The line round the island `air` lies over, or null where no loop fits off its coast. */
	static round( air: BirdAir ): Line | null {

		for ( let k = 0; k < 4; k ++ ) {

			const rng = mulberry32( Math.floor( hash3i( k, 0, SALT_LOOP ) * 4294967296 ) );
			const c = air.centre, low = rng() * TAU;
			const path = SwimPath.ring( c, ( x, z ) => air.land( x, z ), rng, {
				points: 12, off: LOOP_OFF, margin: 4,
				// low over the half round `low`, rising over the other
				height: ( x, z ) => SEA_LEVEL + LOOP_LOW + ( LOOP_HIGH - LOOP_LOW ) * ( 0.5 - 0.5 * Math.cos( Math.atan2( z - c.z, x - c.x ) - low ) ),
			}, ( x, z ) => air.coast( x, z ) > LOOP_OFF[ 0 ] * 0.5 );
			if ( path ) return new Line( path, hash3i( k, 1, SALT_LOOP ) * path.length );

		}
		return null;

	}

	/** Where the line's bird in `slot` is at scene time `time` (the loop's point, `out`), and its
	 * side's offset across the loop (m). */
	place( slot: number, time: number, out: PathPoint ): number {

		this.path.at( this.start + LINE_SPEED * time - slot * ( LINE_GAP + ( slot % 2 ) * 0.4 ), out );
		return ( slot % 2 ? 1 : - 1 ) * Math.min( slot, 1 ) * 0.9;

	}

	/** Whether a bout of flapping reaches the line's bird in `slot` at scene time `time`, and its
	 * time since the bout reached it (s). */
	bout( slot: number, time: number, freq: number ): number {

		const t = time - slot * PASS, k = Math.floor( t / BOUT );
		const since = t - ( k + hash3i( k, 0, SALT_BOUT ) * 0.35 ) * BOUT;
		const beats = BEATS[ 0 ] + Math.floor( hash3i( k, 1, SALT_BOUT ) * ( BEATS[ 1 ] - BEATS[ 0 ] + 1 ) );
		return since > 0 && since < beats / freq ? since : - 1;

	}

}

/** Puts `a` in the line's `slot` at scene time `time`. */
export function startLine( a: Bird, line: Line, slot: number, time: number ): void {

	a.state = 'line';
	a.slot = slot;
	const side = line.place( slot, time, _at );
	a.f.place( _at.x - _at.hz * side, _at.y, _at.z + _at.hx * side, Math.atan2( _at.hx, _at.hz ) );

}

/** One step of the line's bird `a`, `dt` seconds to scene time `time`. */
export function stepLine( a: Bird, line: Line, dt: number, time: number ): void {

	const f = a.f, slot = a.slot!;
	const side = line.place( slot, time, _at );
	const x = _at.x - _at.hz * side, z = _at.z + _at.hx * side;
	const y = _at.y + Math.sin( time * 0.7 + slot ) * 0.15;
	const yaw = f.yaw + angleDiff( Math.atan2( _at.hx, _at.hz ), f.yaw );
	const rate = ( yaw - f.yaw ) / dt;
	f.bank += ( Math.max( - 0.5, Math.min( 0.5, rate * LINE_SPEED / 9.81 ) ) - f.bank ) * approach( 3, dt );
	f.vx = ( x - f.x ) / dt; f.vz = ( z - f.z ) / dt; f.vy = Math.max( - 3, Math.min( 3, ( y - f.y ) / dt ) );
	f.x = x; f.y = y; f.z = z; f.yaw = yaw;
	f.gamma = Math.atan2( f.vy, LINE_SPEED );
	const since = line.bout( slot, time, f.cfg.freq );
	f.flapWant = since >= 0 ? 0.8 : 0;
	// a bout starts at the top of the stroke
	if ( since >= 0 && since < dt ) f.phase += angleDiff( 0, f.phase );
	f.animate( dt );

}

/** Sets `a` circling over the water somewhere off the coast; `place`, there already. */
export function startForage( a: Bird, air: BirdAir, place = false ): void {

	// (a new circle lies along the coast from the bird, so it moves on over the water)
	const r = a.rng, angle = place ? r() * TAU : air.angleOf( a.f.x, a.f.z ) + ( r() - 0.5 ) * FORAGE_MOVE;
	const radius = FORAGE_RADIUS[ 0 ] + r() * ( FORAGE_RADIUS[ 1 ] - FORAGE_RADIUS[ 0 ] );
	// out along the ray until the whole circle lies over the water (a coast that bends back past the
	// ray's farthest land can reach under it)
	let off = radius + FORAGE_OFF[ 0 ] + r() * ( FORAGE_OFF[ 1 ] - FORAGE_OFF[ 0 ] );
	for ( let k = 0; k < FORAGE_TRIES && ! overWater( air, air.around( angle, off, _p ), radius + FORAGE_CLEAR ); k ++ ) off += FORAGE_CLEAR;
	const c = { x: _p.x, z: _p.z, y: SEA_LEVEL + FORAGE_HEIGHT[ 0 ] + r() * ( FORAGE_HEIGHT[ 1 ] - FORAGE_HEIGHT[ 0 ] ), r: radius, dir: r() < 0.5 ? 1 : - 1, t: 0 };
	a.circle = c;
	a.state = 'forage';
	a.t = 15 + r() * 25;
	if ( place ) a.f.place( c.x + c.r, c.y, c.z, 0 );

}

// whether the circle of `radius` round `p` lies over the water
function overWater( air: BirdAir, p: { x: number; z: number }, radius: number ): boolean {

	for ( let k = 0; k < 24; k ++ ) if ( air.land( p.x + Math.cos( k / 24 * TAU ) * radius, p.z + Math.sin( k / 24 * TAU ) * radius ) ) return false;
	return ! air.land( p.x, p.z );

}

/** Sets `a` resting on `p`, or foraging where there is none. */
export function startRestingPelican( a: Bird, coast: Coast, p: Perch | null ): void {

	if ( p ) settle( a, coast, p );
	else startForage( a, coast.air, true );

}

/** One step of a pelican off the line, `dt` seconds: foraging, diving, floating, taking off from
 * the water, or perching. */
export function stepPelican( a: Bird, coast: Coast, dt: number ): void {

	const f = a.f, air = coast.air;
	switch ( a.state ) {

		case 'perched':
			stepStanding( a, coast, dt );
			return;

		case 'takeoff':
			if ( stepTakeOff( a, coast, dt ) ) startForage( a, air );
			return;

		case 'approach':
			if ( stepApproach( a, coast, dt ) ) return;
			startForage( a, air );
			break;

		case 'land':
			stepLanding( a, dt );
			return;

		case 'dive': {

			// the plunge: it tips over, wings swept back, twisting just before it hits the water
			a.t += dt;
			f.dive += ( 1 - f.dive ) * approach( 3.5, dt );
			f.flapWant = 0;
			f.speed = Math.min( 17, f.speed + 12 * dt );
			f.vy = - f.speed * Math.min( 0.9, 0.3 + a.t * 1.2 );
			f.gamma = Math.asin( Math.min( 0, Math.max( - 0.95, f.vy / f.speed ) ) );
			const h = Math.max( f.speed * Math.cos( f.gamma ), 0 );
			f.vx = Math.sin( f.yaw ) * h; f.vz = Math.cos( f.yaw ) * h;
			f.x += f.vx * dt; f.z += f.vz * dt;
			f.y += f.vy * dt;
			f.twirl = a.twist! * smooth( 3.5, 1.0, f.y - SEA_LEVEL ) * 1.9;
			f.animate( dt );
			if ( f.y < SEA_LEVEL + 0.3 ) {

				coast.splash( f.x, f.z, 1 );
				f.ground( MODE.FLOAT );
				f.y = SEA_LEVEL + 0.3;
				// level on the water from its first floating step (the plunge's pitch, nose down,
				// showed for a step under the splash)
				f.pitch = 0.08 + Math.sin( coast.time * 1.3 + a.id ) * 0.04;
				a.state = 'float';
				a.t = 0;
				a.head = { yaw: { x: 0, v: 0 }, pitch: { x: f.headPitch, v: 0 }, yawTo: 0, pitchTo: 0, next: 0 };

			}
			return;

		}

		case 'float': {

			// bobbing on the water: the bill down (draining the pouch), then up (swallowing), a rest;
			// turned slowly into the wind
			a.t += dt;
			const time = coast.time, H = a.head!;
			f.y += ( SEA_LEVEL + 0.02 - f.y ) * approach( 6, dt );
			f.yaw += angleDiff( windYaw( air ), f.yaw ) * approach( 0.3, dt );
			f.pitch = 0.08 + Math.sin( time * 1.3 + a.id ) * 0.04;
			f.bank = - Math.sin( time * 0.9 + a.id ) * 0.05;
			const drain = a.t < 3 ? 1.1 : a.t < 4.5 ? - 0.9 : 0.55;
			H.pitch.x += ( drain - H.pitch.x ) * approach( 3, dt );
			f.headPitch = H.pitch.x;
			if ( a.t > 10 + ( a.id % 4 ) * 3 || threat( coast.near, f.x, f.y, f.z ) < 9 ) {

				// off the water into the wind, or out to sea where the land lies ahead
				a.state = 'waterTakeoff';
				a.t = 0;
				f.mode = MODE.AIR;
				f.turnTo( offTheWater( air, f.x, f.z, ( a.rng() - 0.5 ) * 0.6 ) );
				f.speed = 1;
				f.vy = 0;
				f.bank = 0;
				f.pitch = 0.3;
				f.fold = 1;
				f.flap = 0.8;
				f.phaseTo( 0.3 );

			}
			return;

		}

		case 'waterTakeoff': {

			// running over the water, heavy beats, the feet and the wing tips splashing
			a.t += dt;
			f.fold = Math.max( 0, 1 - a.t / 0.3 );
			f.speed = Math.min( 11, f.speed + dt * 4 );
			f.legs = a.t < 2 ? 1 : 0;
			f.flapWant = 1.25;
			f.vx = Math.sin( f.yaw ) * f.speed; f.vz = Math.cos( f.yaw ) * f.speed;
			f.x += f.vx * dt; f.z += f.vz * dt;
			const lift = smooth( 1.4, 2.6, a.t );
			f.vy = lift * 1.2;
			// it rises from its float onto its running feet (set there in a step, it jumped 0.1 m)
			f.y = Math.max( f.y + f.vy * dt, f.y + ( SEA_LEVEL + 0.12 - f.y ) * approach( 5, dt ) );
			f.gamma = 0.1 * lift;
			f.extraPitch = 0.25 * ( 1 - lift );
			const beat = Math.floor( f.phase / TAU );
			f.animate( dt );
			// a splash at each stroke's top while the feet still run on the water
			if ( lift < 0.9 && Math.floor( f.phase / TAU ) > beat ) coast.splash( f.x, f.z, 0.12 );
			if ( a.t > 3 ) {

				f.extraPitch = 0;
				f.legs = 0;
				startForage( a, air );

			}
			return;

		}

	}
	// circling over the water, looking for fish
	const c = a.circle!;
	a.t -= dt;
	const angle = Math.atan2( f.z - c.z, f.x - c.x ) + c.dir * 0.5;
	f.headPitch += ( 0.35 - f.headPitch ) * approach( 2, dt );
	flyTo( a, air, dt, c.x + Math.cos( angle ) * c.r, c.y, c.z + Math.sin( angle ) * c.r, f.cfg.speed * 0.9, 1, 1.2 );
	if ( a.t > 0 || a.state !== 'forage' ) return;
	// next: a dive where the water ahead is clear of the land, a rest on a perch, or another circle
	if ( a.rng() < DIVE && clearAhead( air, f.x, f.z, f.yaw, DIVE_RUN ) ) {

		a.state = 'dive';
		a.t = 0;
		a.twist = a.rng() < 0.5 ? - 1 : 1;
		return;

	}
	const p = pickPerch( a, coast, false );
	if ( p ) approachPerch( a, p );
	else startForage( a, air );

}

// whether the water `run` metres ahead of ( x, z ) along `yaw` is clear of the land
function clearAhead( air: BirdAir, x: number, z: number, yaw: number, run: number ): boolean {

	for ( let d = 0; d <= run; d += 2 ) if ( air.coast( x + Math.sin( yaw ) * d, z + Math.cos( yaw ) * d ) < DIVE_CLEAR ) return false;
	return true;

}

// The heading of a run off the water from ( x, z ): into the wind, give or take `jitter` (rad), where
// the water ahead is clear of the land; else out to sea, turned toward the wind by FAN at most.
function offTheWater( air: BirdAir, x: number, z: number, jitter: number ): number {

	const into = windYaw( air ) + jitter;
	if ( clearAhead( air, x, z, into, TAKEOFF_RUN ) ) return into;
	const out = air.seaward( x, z, _p ), off = Math.atan2( out.x, out.z );
	return off + Math.max( - FAN, Math.min( FAN, angleDiff( into, off ) ) );

}

const smooth = ( a: number, b: number, x: number ) => {

	const t = Math.min( 1, Math.max( 0, ( x - a ) / ( b - a ) ) );
	return t * t * ( 3 - 2 * t );

};

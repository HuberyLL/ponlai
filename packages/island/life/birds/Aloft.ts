/*!
 * Adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater), src/world/wildlife/Birds.js.
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import type { Rng } from '../../../render/data.ts';
import { SEA_LEVEL } from '../../world/ChunkDerived.ts';
import { BIRD, type BirdKind } from './BirdShapes.ts';
import type { Pose } from './BirdPose.ts';
import type { BirdAir } from './BirdAir.ts';
import type { Perch } from './BirdPerches.ts';
import { approach, type Flyer, type Spring } from './Flight.ts';
import type { Runner } from './Sanderlings.ts';

// What every flight of the seabirds shares.
//
// It holds a bird's state as the steps carry it, flies a bird toward a point clear of what stands
// below, and gives what every step reads (`Coast`): the air, the perches, the people near, the
// day's share, the step's time and a way to make a splash.
//
// A bird's behaviour is a small state machine of its species' (Gulls.ts, Terns.ts, Pelicans.ts,
// Frigates.ts, the perching in Perching.ts), stepped at the birds' fixed step (BirdsMotion.ts) with the
// step's scene time. Its random draws come from its own generator (`rng`), seeded where the birds
// start.
//
// A person is a threat by how near they are and how fast they come (`threat`: distance less speed
// over 0.6 s), and each species flushes within its own distance (`FLUSH`, tidewater's). A
// bird on or just over the sea rides its long waves by a share (`waveShare`): all of it on the
// water, none from WAVE_HEIGHT up or within WAVE_SHORE of the coast, where the wave maps' level
// meets the land's.

export const TAU = Math.PI * 2;

/** A bird as the steps carry it. */
export interface Bird {
	/** its place in the roster (BirdsMotion.ts), which seeds it */
	readonly id: number;
	readonly kind: BirdKind;
	/** its flight's state, made again at each start */
	f: Flyer;
	rng: Rng;
	/** its pose, drawn from its samples (Flight.ts `flightPose`) */
	readonly P: Pose;
	/** its last steps' samples (BirdsMotion.ts KEPT), the oldest first */
	readonly samples: Float64Array[];
	state: string;
	/** a timer (s) the state reads */
	t: number;
	/** a gull's goal; a forager's or a soarer's circle; a soarer's home; a tern's lane; a line's
	 * place in it; a patrol's direction */
	goal?: { x: number; y: number; z: number };
	circle?: { x: number; y: number; z: number; r: number; dir: number; t: number };
	home?: { x: number; z: number };
	lane?: { from: number; length: number; y: number; s: number };
	slot?: number;
	dir?: number;
	/** the perch it holds: standing on it, landing on it or flying to it */
	perch?: Perch | null;
	/** a landing's curve: where it began, its velocity there, its length (s) and the body's height
	 * over the feet at its end (m) */
	landing?: { x0: number; y0: number; z0: number; vx: number; vy: number; vz: number; T: number; h: number };
	/** a standing or floating bird's head: its yaw and pitch, where they turn to, and when next */
	head?: { yaw: Spring; pitch: Spring; yawTo: number; pitchTo: number; next: number };
	/** a standing bird's shuffle and wing stretch left (s), and its wings' fold */
	shuffle?: number;
	stretch?: number;
	fold?: number;
	/** how long someone has been too near (s) */
	alarm?: number;
	/** a pelican's twist into its dive (-1 or 1) */
	twist?: number;
	/** a sanderling's own state (Sanderlings.ts) */
	run?: Runner;
}

/** Someone on the ground the birds keep from: where (m) and how fast they move (m/s). */
export interface Near { x: number; y: number; z: number; speed: number }

/** What a bird's step reads beyond its own state: the air, the perches, the people near (each
 * frame's, held through its steps), the day's share (1 by day, 0 by night; each frame's), the
 * step's scene time, and where a splash is made. */
export interface Coast {
	readonly air: BirdAir;
	readonly perches: readonly Perch[];
	readonly near: readonly Near[];
	readonly day: number;
	readonly time: number;
	splash( x: number, z: number, k: number ): void;
}

/** How near someone may come before a bird of `kind` flies off (m; tidewater's flight initiation
 * distances, the gull's wider on the sand). */
export const FLUSH: Readonly<Record<number, number>> = { [ BIRD.GULL ]: 7, [ BIRD.PELICAN ]: 5.5, [ BIRD.TERN ]: 9 };

/** How near the nearest person is to ( x, y, z ), less what their speed closes in a moment (m;
 * Infinity with no one). */
export function threat( near: readonly Near[], x: number, y: number, z: number ): number {

	let least = Infinity;
	for ( const p of near ) least = Math.min( least, Math.hypot( p.x - x, ( p.y - y ) * 0.7, p.z - z ) - p.speed * 0.6 );
	return least;

}

/** The nearest person to ( x, z ), or null with no one. */
export function nearest( near: readonly Near[], x: number, z: number ): Near | null {

	let best: Near | null = null, d = Infinity;
	for ( const p of near ) {

		const e = Math.hypot( p.x - x, p.z - z );
		if ( e < d ) { d = e; best = p; }

	}
	return best;

}

/** The heading facing into the wind (rad). */
export function windYaw( air: BirdAir ): number {

	return Math.atan2( - air.wind.x, - air.wind.z );

}

/** How much the sea's long waves lift a bird at ( x, y, z ) (0..1): fully on the water, none from
 * WAVE_HEIGHT metres up, and none within WAVE_SHORE metres of the coast (the wave maps hold a deep
 * trough over dry ground: BirdMaterial.ts). */
export function waveShare( air: BirdAir, x: number, y: number, z: number ): number {

	const up = Math.min( 1, Math.max( 0, 1 - ( y - SEA_LEVEL - 0.3 ) / WAVE_HEIGHT ) );
	return up > 0 ? up * Math.min( 1, Math.max( 0, ( air.coast( x, z ) - WAVE_SHORE ) / 4 ) ) : 0;

}
const WAVE_HEIGHT = 2.2, WAVE_SHORE = 2;
// how far ahead a flight looks for what stands in its way (s: a gull climbs some seven metres in
// it) and how often along it (s: a few metres at a bird's speed, finer than a crown, which whole
// seconds stepped past), the steepest climb of a pull-up (m/s) and how quickly it is reached (1/s)
const LOOK = 3, LOOK_STEP = 0.25, PULL_UP = 8, PULL_RATE = 6;
// the turn ahead's points ( x, z by step: Flight.ts `ahead`)
const _turn = new Float64Array( 2 * Math.round( LOOK / LOOK_STEP ) );

// The most a pull-up from a climb of `vy` (m/s) climbs in `s` seconds (m): its climb raised toward
// PULL_UP at PULL_RATE, as `flyTo` raises it.
const pullUp = ( vy: number, s: number ) => PULL_UP * s - ( PULL_UP - vy ) * ( 1 - Math.exp( - PULL_RATE * s ) ) / PULL_RATE;

/** Flies `a` toward ( x, y, z ) for `dt` seconds, never lower than the clearance over what stands
 * below it and up to LOOK seconds ahead of it, along its way, toward ( x, z ) and along the turn it
 * makes onto that (the ground, the sea, the plants' crowns). A turn whose way rises past the pull-up's
 * climb (a new target taken low beside a tree) is put off: the bird holds its line, climbing, until
 * the turn clears. */
export function flyTo( a: Bird, air: BirdAir, dt: number, x: number, y: number, z: number, speed: number, power: number, turn = 1 ): void {

	const f = a.f;
	// what stands ahead along its way, and along the way to its target and the curve it turns along
	// onto that, which a turn onto a new target flies and neither straight way crosses (the highest,
	// and whether a pull-up clears it in time)
	const h = Math.hypot( f.vx, f.vz ), d = Math.hypot( x - f.x, z - f.z ) || 1, ux = ( x - f.x ) / d * h, uz = ( z - f.z ) / d * h;
	f.ahead( x, z, turn, LOOK_STEP, air.wind, _turn );
	let top = air.top( f.x, f.z ), wayClear = true, turnClear = true;
	for ( let k = 0; k < _turn.length; k += 2 ) {

		const s = ( k / 2 + 1 ) * LOOK_STEP, reach = f.y + pullUp( f.vy, s );
		const way = air.top( f.x + f.vx * s, f.z + f.vz * s ), onto = Math.max( air.top( f.x + ux * s, f.z + uz * s ), air.top( _turn[ k ], _turn[ k + 1 ] ) );
		top = Math.max( top, way, onto );
		wayClear &&= way < reach;
		turnClear &&= onto < reach;

	}
	// (holding its line: no turn, its wander's too)
	const held = wayClear && ! turnClear;
	const least = top + ( top > SEA_LEVEL + 0.5 ? 4 : 2 );
	// below its floor (what rose ahead faster than its climb): a pull-up, flapping hard, its climb
	// raised smoothly; its height itself is never moved, which drew a jump of up to a metre a frame
	const short = least - 1.5 - f.y;
	f.steer( dt, x, Math.max( y, least ), z, speed, short > 0 ? 2 : power, held ? 0 : turn, air.wind );
	if ( short > 0 ) {

		const vy = f.vy + ( Math.min( short * 2.5, PULL_UP ) - f.vy ) * approach( PULL_RATE, dt );
		if ( vy > f.vy ) {

			f.y += ( vy - f.vy ) * dt;
			f.vy = vy;

		}

	}
	f.animate( dt );

}

/*!
 * Adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater), src/world/wildlife/Birds.js.
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import { hash3i, mulberry32 } from '../../../render/data.ts';
import { SEA_LEVEL } from '../../world/ChunkDerived.ts';
import { SwimPath, type PathPoint } from '../SwimPath.ts';
import type { BirdAir } from './BirdAir.ts';
import { TAU, flyTo, type Bird } from './Aloft.ts';
import { angleDiff, approach } from './Flight.ts';

// The brown pelicans, as tidewater's fly.
//
// A line skims the swell round the island, and foragers circle over the water.
//
// - The line (`Line`): its leader flies a loop round the island LOOP_OFF metres off the coast
//   (SwimPath.ts `ring`), low over one half of it and a few metres higher over the other, and the
//   others follow in its track a few metres apart, each a little to one side. A bout of flapping
//   starts at the leader and runs back down the line. Where each bird is and when a bout starts
//   are functions of the scene time (the leader at LINE_SPEED times the time along the loop, a bout
//   in each BOUT window at a time hashed from the window), so the line is the same however the
//   frames fall; the bank, the flapping and the body's pitch follow it in the steps.
// - A forager circles FORAGE_HEIGHT metres over the water off the coast, its head down, and after a
//   while moves on along the coast to circle again (its dive and its rest on the water come with
//   the birds' behaviour).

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

	// (a new circle lies along the coast from the last, so the bird moves on over the water)
	const r = a.rng, angle = place ? r() * TAU : air.angleOf( a.circle!.x, a.circle!.z ) + ( r() - 0.5 ) * FORAGE_MOVE;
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

/** One step of the forager `a`, `dt` seconds. */
export function stepForage( a: Bird, air: BirdAir, dt: number ): void {

	const f = a.f, c = a.circle!;
	a.t -= dt;
	const angle = Math.atan2( f.z - c.z, f.x - c.x ) + c.dir * 0.5;
	f.headPitch += ( 0.35 - f.headPitch ) * approach( 2, dt );
	flyTo( a, air, dt, c.x + Math.cos( angle ) * c.r, c.y, c.z + Math.sin( angle ) * c.r, f.cfg.speed * 0.9, 1, 1.2 );
	if ( a.t <= 0 ) startForage( a, air );

}

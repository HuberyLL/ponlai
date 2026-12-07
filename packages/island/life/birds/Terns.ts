/*!
 * Adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater), src/world/wildlife/Birds.js.
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import { hash3i, mulberry32 } from '../../../render/data.ts';
import { SEA_LEVEL } from '../../world/ChunkDerived.ts';
import { SwimPath, type PathPoint } from '../SwimPath.ts';
import type { BirdAir } from './BirdAir.ts';
import { flyTo, type Bird } from './Aloft.ts';
import { approach } from './Flight.ts';

// The royal terns, as tidewater's patrol.
//
// They fly back and forth along a lane outside the surf, looking down for fish, weaving across the
// lane and rising and falling a little.
//
// The lanes are stretches of one loop round the island LANE_OFF metres off its coast (`Lanes`,
// SwimPath.ts `ring`), kept CLEAR metres off the coast all along, so a lane follows the coast's own
// shape and never cuts across a headland. A tern flies after a point that runs along its lane at
// its speed and turns back at the lane's ends, AHEAD metres in front of it and WEAVE metres to
// either side.

// the loop's distance off the coast (m), and the least it keeps from the coast all along (m)
const LANE_OFF = [ 25, 45 ] as const, CLEAR = 16;
// a lane's length (m), how far ahead of a tern its point runs and how far it weaves (m)
const LANE_LENGTH = [ 120, 220 ] as const, AHEAD = 14, WEAVE = 6;
const SALT_LANES = 0x7e2a;
const _at: PathPoint = { x: 0, z: 0, y: 0, hx: 0, hz: 1, curve: 0 };

/** The terns' lanes: a loop round the island off its coast. */
export class Lanes {

	readonly path: SwimPath;

	private constructor( path: SwimPath ) {

		this.path = path;

	}

	/** The lanes round the island `air` lies over, or null where no loop fits off its coast. */
	static round( air: BirdAir ): Lanes | null {

		for ( let k = 0; k < 4; k ++ ) {

			const rng = mulberry32( Math.floor( hash3i( k, 0, SALT_LANES ) * 4294967296 ) );
			const path = SwimPath.ring( air.centre, ( x, z ) => air.land( x, z ), rng, {
				points: 14, off: LANE_OFF, margin: 4, height: () => SEA_LEVEL,
			}, ( x, z ) => air.coast( x, z ) > CLEAR );
			if ( path ) return new Lanes( path );

		}
		return null;

	}

}

/** Sets `a` patrolling a lane of its own, somewhere along it. */
export function startTern( a: Bird, lanes: Lanes ): void {

	const r = a.rng, path = lanes.path;
	const length = Math.min( path.length, LANE_LENGTH[ 0 ] + r() * ( LANE_LENGTH[ 1 ] - LANE_LENGTH[ 0 ] ) );
	const from = r() * path.length;
	a.lane = { from, length, y: SEA_LEVEL + 8 + r() * 4, s: from + r() * length };
	a.dir = r() < 0.5 ? 1 : - 1;
	a.state = 'patrol';
	path.at( a.lane.s, _at );
	a.f.place( _at.x, a.lane.y, _at.z, Math.atan2( _at.hx * a.dir, _at.hz * a.dir ) );

}

/** One step of `dt` seconds at scene time `time`. */
export function stepTern( a: Bird, lanes: Lanes, air: BirdAir, dt: number, time: number ): void {

	const f = a.f, L = a.lane!;
	// the lane's point runs on at the tern's speed, and turns back at the lane's ends
	L.s += a.dir! * f.cfg.speed * dt;
	if ( L.s > L.from + L.length ) a.dir = - 1;
	else if ( L.s < L.from ) a.dir = 1;
	f.headPitch += ( 0.7 - f.headPitch ) * approach( 3, dt );
	lanes.path.at( L.s + a.dir! * AHEAD, _at );
	const side = Math.sin( time * 0.13 + a.id * 2 ) * WEAVE;
	flyTo( a, air, dt, _at.x + _at.hz * side, L.y + Math.sin( time * 0.4 + a.id ) * 1.5, _at.z - _at.hx * side, f.cfg.speed, 1, 0.8 );

}

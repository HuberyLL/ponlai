/*!
 * Adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater), src/world/wildlife/Birds.js.
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import { hash3i, mulberry32 } from '../../../render/data.ts';
import { SEA_LEVEL } from '../../world/ChunkDerived.ts';
import { SwimPath, type PathPoint } from '../SwimPath.ts';
import type { BirdAir } from './BirdAir.ts';
import { flyTo, windYaw, type Bird, type Coast } from './Aloft.ts';
import { MODE, approach } from './Flight.ts';

// The royal terns, as tidewater's patrol and plunge.
//
// They fly back and forth along a lane outside the surf, looking down for fish, weaving across the
// lane and rising and falling a little; every PATROL seconds or so one stops and hovers into the
// wind, and PLUNGE of the times plunges: wings swept back, straight down into the water with a
// splash, a moment under (not drawn), then out again with a smaller splash, climbing back to its
// lane (`rise`, until RISEN metres up).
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
// a patrol's length before it hovers (s: the least and the spread past it; after a hover, 5 to 15),
// and the share of hovers that end in a plunge
const PATROL = [ 4, 8 ] as const, PLUNGE = 0.45;
// the height over the sea a tern climbing out of a plunge (`rise`) is patrolling again from (m)
const RISEN = 3;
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
	a.t = PATROL[ 0 ] + r() * PATROL[ 1 ];
	path.at( a.lane.s, _at );
	a.f.place( _at.x, a.lane.y, _at.z, Math.atan2( _at.hx * a.dir, _at.hz * a.dir ) );

}

/** One step of `dt` seconds. */
export function stepTern( a: Bird, lanes: Lanes, coast: Coast, dt: number ): void {

	const f = a.f, air = coast.air;
	switch ( a.state ) {

		case 'hover': {

			// kiting into the wind: the air speed about the wind's, fast shallow beats, the tail fanned,
			// the drift that is left cancelled
			a.t -= dt;
			f.hover += ( 1 - f.hover ) * approach( 4, dt );
			const into = windYaw( air ), ws = Math.max( Math.hypot( air.wind.x, air.wind.z ), 3 );
			f.windK = 1;
			f.steer( dt, f.x + Math.sin( into ) * 10, f.y, f.z + Math.cos( into ) * 10, ws * 0.95, 1, 1.5, air.wind );
			holdStill( f, dt );
			f.flapWant = 0.7;
			f.headPitch += ( 1.1 - f.headPitch ) * approach( 5, dt );
			f.animate( dt );
			if ( a.t <= 0 ) {

				f.windK = 0.35;
				if ( a.rng() < PLUNGE ) {

					// it falls from the hover: the plunge's speed builds from its speed over the water
					a.state = 'dive';
					a.t = 0;
					f.speed = Math.hypot( f.vx, f.vz ) * ( 1 - HOLD * f.hover );

				} else patrol( a );

			}
			return;

		}

		case 'dive': {

			// the plunge: the wings swept back, steep, straight down into the water
			a.t += dt;
			f.hover = Math.max( 0, f.hover - dt * 4 );
			f.dive += ( 1 - f.dive ) * approach( 6, dt );
			f.flapWant = 0;
			f.speed = Math.min( 14, f.speed + 15 * dt );
			f.vy = - f.speed * 0.85;
			f.gamma = - 1.1;
			f.vx = Math.sin( f.yaw ) * f.speed * 0.3; f.vz = Math.cos( f.yaw ) * f.speed * 0.3;
			f.x += f.vx * dt; f.z += f.vz * dt;
			f.y += f.vy * dt;
			f.animate( dt );
			if ( f.y < SEA_LEVEL + 0.05 ) {

				coast.splash( f.x, f.z, 0.35 );
				f.ground( MODE.UNDER );
				f.y = SEA_LEVEL - 0.3;
				a.state = 'under';
				a.t = 0.35 + a.rng() * 0.3;

			}
			return;

		}

		case 'under':
			a.t -= dt;
			if ( a.t <= 0 ) {

				// it bursts out of the water and climbs away
				f.mode = MODE.AIR;
				f.y = SEA_LEVEL + 0.05;
				f.speed = 4;
				f.vy = 2.5;
				f.pitch = 0.6;
				f.flap = 1.2;
				coast.splash( f.x, f.z, 0.15 );
				patrol( a );
				a.state = 'rise';

			}
			return;

	}
	// (rising from a plunge, the same flight after its lane's point, until it is RISEN metres up)
	// back and forth along the lane, looking down for fish
	a.t -= dt;
	const L = a.lane!;
	// the lane's point runs on at the tern's speed, and turns back at the lane's ends
	L.s += a.dir! * f.cfg.speed * dt;
	if ( L.s > L.from + L.length ) a.dir = - 1;
	else if ( L.s < L.from ) a.dir = 1;
	f.headPitch += ( 0.7 - f.headPitch ) * approach( 3, dt );
	lanes.path.at( L.s + a.dir! * AHEAD, _at );
	const time = coast.time, side = Math.sin( time * 0.13 + a.id * 2 ) * WEAVE;
	flyTo( a, air, dt, _at.x + _at.hz * side, L.y + Math.sin( time * 0.4 + a.id ) * 1.5, _at.z - _at.hx * side, f.cfg.speed, 1, 0.8 );
	// out of a hover, which lets go of the air as it speeds up again
	if ( f.hover > 0 ) {

		f.hover = Math.max( 0, f.hover - dt * 2 );
		holdStill( f, dt );

	}
	if ( a.state === 'rise' ) {

		if ( f.y > SEA_LEVEL + RISEN ) a.state = 'patrol';

	} else if ( a.t <= 0 ) {

		a.state = 'hover';
		a.t = 1.5 + a.rng() * 2.5;

	}

}

// A hovering tern stands still over the water: the drift its flight into the wind leaves is
// cancelled, as much as its hover has grown (HOLD of it at a full hover), so that it slows into its
// hover and speeds out of it rather than stopping and starting in a step.
const HOLD = 0.85;
function holdStill( f: Bird[ 'f' ], dt: number ): void {

	f.x -= f.vx * dt * HOLD * f.hover;
	f.z -= f.vz * dt * HOLD * f.hover;

}

// back to patrolling its lane (its lane's point stood still while it hovered, over it)
function patrol( a: Bird ): void {

	a.state = 'patrol';
	a.t = 5 + a.rng() * 10;
	a.f.dive = 0;

}

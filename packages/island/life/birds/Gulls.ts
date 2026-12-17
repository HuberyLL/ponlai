/*!
 * Adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater), src/world/wildlife/Birds.js.
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import { SEA_LEVEL } from '../../world/ChunkDerived.ts';
import type { BirdAir } from './BirdAir.ts';
import type { Perch } from './BirdPerches.ts';
import { TAU, flyTo, type Bird, type Coast } from './Aloft.ts';
import { approachPerch, pickPerch, settle, stepApproach, stepLanding, stepStanding, stepTakeOff } from './Perching.ts';

// The laughing gulls, as tidewater's gulls live.
//
// They roam from goal to goal, now low along the shore, now over the water off it, now over the
// island, often near the islanders (gulls know where food comes from), and between goals now and
// then circle on an updraft, wings held still, drifting downwind and gaining height, or come down
// onto a perch (Perching.ts) and stand there until they grow restless or someone comes too near; by
// night they go to a perch and stay.
//
// Their goals are points on rays from the island's centre, offset from the coast (BirdAir.ts
// `around`), or near a person. An updraft climbs to THERMAL_TOP, about the island camera's height,
// where tidewater's rose to 45 m over a walker's view: higher, they would leave the island view.

// how high an updraft takes a gull (m over the sea)
const THERMAL_TOP = SEA_LEVEL + 40;
/** The highest a gull's updraft takes it (m over the sea). */
export const GULL_TOP = THERMAL_TOP - SEA_LEVEL;
// the share of goals near someone, when anyone is about
const NEAR_GOALS = 0.35;
const _p = { x: 0, z: 0 };

/** Sets `a` roaming from a goal of its own. */
export function startGull( a: Bird, coast: Coast ): void {

	goal( a, coast );
	const g = a.goal!;
	a.f.place( g.x, g.y, g.z, a.rng() * TAU );
	goal( a, coast );

}

/** Sets `a` standing on `p`, or roaming where there is none. */
export function startPerchedGull( a: Bird, coast: Coast, p: Perch | null ): void {

	if ( p ) settle( a, coast, p );
	else startGull( a, coast );

}

// the next goal: near someone, low along the shore, over the water off it, or over the island
function goal( a: Bird, coast: Coast ): void {

	const r = a.rng, k = r(), air: BirdAir = coast.air;
	let y: number;
	if ( coast.near.length > 0 && k < NEAR_GOALS ) {

		const p = coast.near[ Math.floor( r() * coast.near.length ) ];
		_p.x = p.x + ( r() - 0.5 ) * 70;
		_p.z = p.z + ( r() - 0.5 ) * 50;
		y = SEA_LEVEL + 7 + r() * 12;

	} else {

		const angle = r() * TAU, u = coast.near.length > 0 ? ( k - NEAR_GOALS ) / ( 1 - NEAR_GOALS ) : k;
		if ( u < 0.35 ) {

			air.around( angle, 4 + r() * 22, _p );
			y = SEA_LEVEL + 4 + r() * 5;

		} else if ( u < 0.75 ) {

			air.around( angle, 10 + r() * 70, _p );
			y = SEA_LEVEL + 8 + r() * 17;

		} else {

			air.around( angle, - ( 0.2 + r() * 0.5 ) * air.edge( angle ), _p );
			y = SEA_LEVEL + 10 + r() * 20;

		}

	}
	a.state = 'fly';
	a.goal = { x: _p.x, y, z: _p.z };
	a.t = 20 + r() * 20;

}

/** One step of `dt` seconds. */
export function stepGull( a: Bird, coast: Coast, dt: number ): void {

	const f = a.f, air = coast.air;
	switch ( a.state ) {

		case 'perched':
			stepStanding( a, coast, dt );
			return;

		case 'takeoff':
			if ( stepTakeOff( a, coast, dt ) ) {

				// away a little, climbing, then roaming
				a.state = 'fly';
				a.t = 12 + a.rng() * 25;
				a.goal = { x: f.x + Math.sin( f.yaw ) * 60, y: f.y + 8 + a.rng() * 10, z: f.z + Math.cos( f.yaw ) * 60 };

			}
			return;

		case 'approach':
			if ( stepApproach( a, coast, dt ) ) return;
			// (given up: roaming again, from this step)
			goal( a, coast );
			break;

		case 'land':
			stepLanding( a, dt );
			return;

		case 'circle': {

			a.t -= dt;
			const c = a.circle!;
			c.x += air.wind.x * 0.25 * dt;
			c.z += air.wind.z * 0.25 * dt;
			c.y = Math.min( c.y + dt * 0.5, THERMAL_TOP );
			const angle = Math.atan2( f.z - c.z, f.x - c.x ) + c.dir * 0.6;
			flyTo( a, air, dt, c.x + Math.cos( angle ) * c.r, c.y, c.z + Math.sin( angle ) * c.r, f.cfg.speed * 0.9, 0, 1.6 );
			if ( a.t <= 0 ) goal( a, coast );
			return;

		}

	}
	a.t -= dt;
	const g = a.goal!;
	if ( Math.hypot( g.x - f.x, g.z - f.z ) < 12 || a.t <= 0 ) {

		// next: a perch (by night always), a spell of circling on an updraft, or another goal
		// (a perch is flown to from the next step)
		const r = a.rng, k = r();
		const p = k < 0.3 || coast.day < 0.3 ? pickPerch( a, coast, coast.day < 0.3 ) : null;
		if ( p ) approachPerch( a, p );
		else if ( k < 0.6 ) {

			a.state = 'circle';
			a.circle = { x: f.x + ( r() - 0.5 ) * 30, z: f.z + ( r() - 0.5 ) * 30, r: 14 + r() * 14, dir: r() < 0.5 ? - 1 : 1, y: f.y, t: 0 };
			a.t = 10 + r() * 20;

		} else goal( a, coast );

	}
	// (this step flies on to its goal whatever comes next)
	flyTo( a, air, dt, a.goal!.x, a.goal!.y, a.goal!.z, f.cfg.speed, 1 );

}

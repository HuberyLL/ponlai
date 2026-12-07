/*!
 * Adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater), src/world/wildlife/Birds.js.
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import { SEA_LEVEL } from '../../world/ChunkDerived.ts';
import type { BirdAir } from './BirdAir.ts';
import { TAU, flyTo, type Bird } from './Aloft.ts';

// The laughing gulls aloft, as tidewater's gulls fly.
//
// They roam from goal to goal, now low along the shore, now over the water off it, now over the
// island, and between goals now and then circle on an updraft, wings held still, drifting downwind
// and gaining height.
//
// Their goals are points on rays from the island's centre, offset from the coast (BirdAir.ts
// `around`). An updraft climbs to THERMAL_TOP, about the island camera's height, where tidewater's
// rose to 45 m over a walker's view: higher, they would leave the island view.

// how high an updraft takes a gull (m over the sea)
const THERMAL_TOP = SEA_LEVEL + 40;
const _p = { x: 0, z: 0 };

/** Sets `a` roaming from a goal of its own. */
export function startGull( a: Bird, air: BirdAir ): void {

	goal( a, air );
	const g = a.goal!;
	a.f.place( g.x, g.y, g.z, a.rng() * TAU );
	goal( a, air );

}

// the next goal: low along the shore, over the water off it, or over the island
function goal( a: Bird, air: BirdAir ): void {

	const r = a.rng, k = r(), angle = r() * TAU;
	let y: number;
	if ( k < 0.35 ) {

		air.around( angle, 4 + r() * 22, _p );
		y = SEA_LEVEL + 4 + r() * 5;

	} else if ( k < 0.75 ) {

		air.around( angle, 10 + r() * 70, _p );
		y = SEA_LEVEL + 8 + r() * 17;

	} else {

		air.around( angle, - ( 0.2 + r() * 0.5 ) * air.edge( angle ), _p );
		y = SEA_LEVEL + 10 + r() * 20;

	}
	a.state = 'fly';
	a.goal = { x: _p.x, y, z: _p.z };
	a.t = 20 + r() * 20;

}

/** One step of `dt` seconds. */
export function stepGull( a: Bird, air: BirdAir, dt: number ): void {

	const f = a.f;
	if ( a.state === 'circle' ) {

		a.t -= dt;
		const c = a.circle!;
		c.x += air.wind.x * 0.25 * dt;
		c.z += air.wind.z * 0.25 * dt;
		c.y = Math.min( c.y + dt * 0.5, THERMAL_TOP );
		const angle = Math.atan2( f.z - c.z, f.x - c.x ) + c.dir * 0.6;
		flyTo( a, air, dt, c.x + Math.cos( angle ) * c.r, c.y, c.z + Math.sin( angle ) * c.r, f.cfg.speed * 0.9, 0, 1.6 );
		if ( a.t <= 0 ) goal( a, air );
		return;

	}
	a.t -= dt;
	const g = a.goal!;
	if ( Math.hypot( g.x - f.x, g.z - f.z ) < 12 || a.t <= 0 ) {

		// next: a spell of circling on an updraft, or another goal
		const r = a.rng;
		if ( r() < 0.45 ) {

			a.state = 'circle';
			a.circle = { x: f.x + ( r() - 0.5 ) * 30, z: f.z + ( r() - 0.5 ) * 30, r: 14 + r() * 14, dir: r() < 0.5 ? - 1 : 1, y: f.y, t: 0 };
			a.t = 10 + r() * 20;

		} else goal( a, air );

	}
	flyTo( a, air, dt, a.goal!.x, a.goal!.y, a.goal!.z, f.cfg.speed, 1 );

}

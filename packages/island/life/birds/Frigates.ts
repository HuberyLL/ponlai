/*!
 * Adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater), src/world/wildlife/Birds.js.
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import { SEA_LEVEL } from '../../world/ChunkDerived.ts';
import type { BirdAir } from './BirdAir.ts';
import { TAU, flyTo, type Bird } from './Aloft.ts';
import { approach } from './Flight.ts';

// The magnificent frigatebirds, as tidewater's soar.
//
// They circle on the wind with their wings still, the circle drifting downwind and pulled back to
// its home, the height breathing slowly.
//
// A home is a point over the island or the water near it (BirdAir.ts `around`). Tidewater's soar
// 75 to 160 m up, over a walker's view; ours circle at HEIGHT, which the island camera sees past
// and through the top of its view, and breathe by BREATH.

// a circle's height and how far its height breathes (m)
const HEIGHT = [ 30, 55 ] as const, BREATH = 10;
/** The highest a frigatebird's body circles (m over the sea). */
export const FRIGATE_TOP = HEIGHT[ 1 ] + BREATH;
const _p = { x: 0, z: 0 };

/** Sets `a` circling round a home of its own. */
export function startFrigate( a: Bird, air: BirdAir ): void {

	const r = a.rng, angle = r() * TAU, edge = air.edge( angle );
	air.around( angle, - 0.4 * edge + r() * ( 0.4 * edge + 60 ), _p );
	a.home = { x: _p.x, z: _p.z };
	a.circle = { x: _p.x, y: SEA_LEVEL + HEIGHT[ 0 ] + r() * ( HEIGHT[ 1 ] - HEIGHT[ 0 ] ), z: _p.z, r: 35 + r() * 35, dir: r() < 0.5 ? - 1 : 1, t: r() * 100 };
	a.state = 'soar';
	a.f.windK = 0.6;
	const on = r() * TAU, c = a.circle;
	a.f.place( c.x + Math.cos( on ) * c.r, c.y, c.z + Math.sin( on ) * c.r, on );

}

/** One step of `dt` seconds. */
export function stepFrigate( a: Bird, air: BirdAir, dt: number ): void {

	const f = a.f, c = a.circle!, home = a.home!;
	c.t += dt;
	c.x += ( air.wind.x * 0.3 + ( home.x - c.x ) * 0.01 ) * dt;
	c.z += ( air.wind.z * 0.3 + ( home.z - c.z ) * 0.01 ) * dt;
	const y = c.y + Math.sin( c.t * 0.05 ) * BREATH;
	const angle = Math.atan2( f.z - c.z, f.x - c.x ) + c.dir * 0.45;
	f.headYaw += ( c.dir * 0.25 - f.headYaw ) * approach( 1, dt );
	flyTo( a, air, dt, c.x + Math.cos( angle ) * c.r, y, c.z + Math.sin( angle ) * c.r, f.cfg.speed, f.y < y - 25 ? 1 : 0, 1.4 );

}

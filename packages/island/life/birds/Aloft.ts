/*!
 * Adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater), src/world/wildlife/Birds.js.
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import type { Rng } from '../../../render/data.ts';
import { SEA_LEVEL } from '../../world/ChunkDerived.ts';
import type { BirdKind } from './BirdShapes.ts';
import type { Pose } from './BirdPose.ts';
import type { BirdAir } from './BirdAir.ts';
import { approach, type Flyer } from './Flight.ts';

// What every flight of the seabirds shares.
//
// It holds a bird's state as the steps carry it, and flies a bird toward a point clear of what
// stands below.
//
// A bird's behaviour is a small state machine of its species' (Gulls.ts, Terns.ts, Pelicans.ts,
// Frigates.ts), stepped at the birds' fixed step (Birds.ts) with the step's scene time. Its random
// draws come from its own generator (`rng`), seeded where the birds start.

export const TAU = Math.PI * 2;

/** A bird as the steps carry it. */
export interface Bird {
	/** its place in the roster (Birds.ts), which seeds it */
	readonly id: number;
	readonly kind: BirdKind;
	/** its flight's state, made again at each start */
	f: Flyer;
	rng: Rng;
	/** its pose, drawn from its samples (Flight.ts `flightPose`) */
	readonly P: Pose;
	/** its last three steps' samples, the oldest first */
	readonly samples: [ Float64Array, Float64Array, Float64Array ];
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
}

/** Flies `a` toward ( x, y, z ) for `dt` seconds, never lower than the clearance over what stands
 * below it and a couple of seconds ahead of it (the ground, the sea, the bamboo's crowns). */
export function flyTo( a: Bird, air: BirdAir, dt: number, x: number, y: number, z: number, speed: number, power: number, turn = 1 ): void {

	const f = a.f;
	const lx = f.x + f.vx * 2, lz = f.z + f.vz * 2;
	const top = Math.max( air.top( lx, lz ), air.top( f.x, f.z ) );
	const least = top + ( top > SEA_LEVEL + 0.5 ? 4 : 2 );
	f.steer( dt, x, Math.max( y, least ), z, speed, power, turn, air.wind );
	if ( f.y < least - 1.5 ) f.y += ( least - 1.5 - f.y ) * approach( 3, dt );
	f.animate( dt );

}

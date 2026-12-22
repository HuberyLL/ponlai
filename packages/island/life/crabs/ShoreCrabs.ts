/*!
 * Adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater), src/world/wildlife/Crabs.js and Kit.js.
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import { CRITTER } from './CritterShapes.ts';
import { DRY, WET, slopeAt, type Burrow, type Den, type ShoreLand } from './ShoreHomes.ts';

// What the shore's crabs and lobsters do, a step at a time.
//
// The ghost crabs keep round their burrows and the hermit crabs round their homes, as tidewater's
// (4811ba4) do, and the coconut crabs and the lobsters round their dens, ours on the same
// pattern.
//
// A ghost crab hides in its burrow, peeks out (its eyestalks over the rim), comes up, picks at the
// sand, strolls or sprints sideways a few metres (now and then down toward the water), freezes when
// someone comes near, and when they come nearer runs flat out for its burrow, for a free burrow
// away from them, or just away and freezes (with nowhere it can walk to, it brakes where it ran). Down its burrow, it stays there while anyone is near and
// comes up again after a while, sooner at dusk and by night (`Shore.activity`). A hermit crab
// trundles round its home, pulls into its shell when someone comes close and comes out again slowly
// once they have gone; it lingers less by night, when land hermit crabs are about.
//
// Tidewater's clock (each frame's dt) and its one shared random stream become the steps of a fixed
// STEP (CrabsMotion.ts) and a generator of each crab's own (`Crab.rng`, seeded at each start), so a crab
// does the same however the frames fall and whatever the other crabs drew. A crab that takes a
// neighbour's burrow takes it in the step it decides to, and the crabs step in their fixed order, so
// two never pick the same one. Tidewater's targets on its hand-drawn beach become targets checked
// against the land: a ghost crab keeps to the sand above the wet band's top (WET) and a hermit crab
// to the dry ground (DRY) short of a steep bank. A walker counts as tidewater's viewer did: its
// distance, its speed as the closing speed, and none more than 6 m above or below the crab (the
// cliff's top over the beach).
//
// A coconut crab keeps to its den by day, backed in under its tree's roots or against its bank's
// foot (as far as CrabsMotion.ts backs it in). As the sun goes down it comes out, each at its own elevation of the
// sun under COCONUT_OUT, and forages the night through: a slow forward walk to a spot a few metres
// from its den (COCONUT_RANGE, short enough to walk back from in the hour before dawn), a while
// there turning the ground over with its claws, then the next. As the sun comes back up, each at
// its own elevation over COCONUT_HOME, it walks home. Someone near makes it stop and raise its
// claws (a coconut crab's guard, not a ghost crab's dash); someone close makes it back off to its
// den if it is near, else hold its guard until they have gone. It keeps to the dry ground above
// the swash.
//
// A lobster lives the same day at the reef's foot: by day still in its den, against the wall
// (CrabsMotion.ts backs it in as far as the ground lets it); by night
// out walking slowly forwards over the sand and the reef's low top round its den, stopping to feed
// (LOBSTER_RANGE, LOBSTER_PACE), home before dawn. Someone close (SCARE_LOBSTER) makes it dart
// backwards, as a lobster's tail flick does (FLICK: its top speed and while), then hurry home. It keeps
// under the water (LOBSTER_DEEP).

/** A crab's drawn values in a step's sample. */
export const SAMPLE = { X: 0, Z: 1, YAW: 2, PHASE: 3, STRIDE: 4, LIFT: 5, OUT: 6, EYES: 7, CLAWS: 8, SHOWN: 9, N: 10 } as const;
/** The gait's phase wraps at this many turns (a float in the shader keeps its precision). */
export const PHASE_WRAP = Math.PI * 2 * 64;

const TAU = Math.PI * 2;
// the most above or below a crab a walker counts (m)
const LEVEL = 6;
// how far a fleeing ghost crab looks for a burrow (m); with none, how many spots away from the
// walker it tries, and how hard it brakes when it has none to run to (m/s², moveTo's braking at
// its flight's acceleration)
const FLEE_REACH = 11, FLEE_TRIES = 4, FLEE_BRAKE = 50;
// a coconut crab: the sun's elevations (degrees) under which it comes out as the sun goes down
// (each its own, by its seed) and over which it walks home as the sun comes up; how far from its
// den it forages (m); its walking pace (m/s, the least and the range), the guard's and the
// backing-off distances (m), and the while it forages a spot (s)
const COCONUT_OUT = [ 3, - 6 ] as const, COCONUT_HOME = [ - 16, - 9 ] as const, COCONUT_RANGE = [ 3, 12 ] as const;
const COCONUT_PACE = [ 0.12, 0.06 ] as const, GUARD = 5, BACK = 2.5, FORAGE = [ 6, 20 ] as const;
// a lobster: the sun's elevations, its range round its den (m) and its pace (m/s), the distance
// that makes it flick away (m), the flick's speed (m/s) and while (s), and the least depth it
// walks at (m, the ground's height)
const LOBSTER_OUT = [ 3, - 4 ] as const, LOBSTER_HOME = [ - 14, - 8 ] as const, LOBSTER_RANGE = [ 2, 9 ] as const;
const LOBSTER_PACE = [ 0.05, 0.07 ] as const, SCARE_LOBSTER = 3, FLICK = [ 2.5, 0.3 ] as const;
export const LOBSTER_DEEP = - 0.8;
// how far a den's animal backs into it (its lengths, level: it stands on its legs there as
// anywhere), by species, and how far out it sits there (`out`)
export const DEN_DEPTH: Readonly<Record<number, number>> = { [ CRITTER.COCONUT ]: 0.35, [ CRITTER.LOBSTER ]: 0.55 };
export const DEN_OUT = 0.25;

/** Someone the crabs keep from: where their feet are and how fast they go (m/s). */
export interface Near { x: number; y: number; z: number; speed: number }

/** What a step reads: the land, the burrows and who holds each (a crab's id, or -1), the coconut
 * crabs' dens, the walkers, and the day. */
export interface Shore {
	land: ShoreLand;
	burrows: readonly Burrow[];
	dens: readonly Den[];
	occupant: Int32Array;
	/** The burrows within `r` of ( x, z ), in a fixed order. */
	burrowsNear( x: number, z: number, r: number ): readonly number[];
	near: readonly Near[];
	/** How busy the ghost crabs are (0.45 by day .. 0.95 by night), and the night's share (0 .. 1). */
	activity: number;
	night: number;
	/** The sun's elevation (degrees) and whether it is rising. */
	elevation: number;
	rising: boolean;
}

/** A crab as the steps carry it. */
export interface Crab {
	/** Its place among the crabs, which seeds it. */
	id: number;
	kind: typeof CRITTER.GHOST | typeof CRITTER.HERMIT | typeof CRITTER.COCONUT | typeof CRITTER.LOBSTER;
	/** Its burrow (a ghost crab's index into `Shore.burrows`, a coconut crab's den's into
	 * `Shore.dens`) and where its home is. */
	home: number; hx: number; hz: number;
	seed: number;
	/** Its drawn width (m; a coconut crab's, its length). */
	size: number;
	rng: () => number;
	state: string; t: number;
	x: number; z: number; yaw: number; speed: number;
	phase: number; stride: number; lift: number; out: number; eyes: number; claws: number; feed: number;
	tx: number; tz: number;
	/** The burrow a fleeing ghost crab runs for, or -1. */
	target: number;
	shown: boolean;
	/** Its last three steps' samples (SAMPLE), the newest last. */
	samples: [ Float64Array, Float64Array, Float64Array ];
}

const clamp = ( x: number, a: number, b: number ) => Math.min( b, Math.max( a, x ) );
// the share of the way an exponential approach at `rate` (1/s) goes in `dt` seconds
const approach = ( rate: number, dt: number ) => 1 - Math.exp( - rate * dt );
// the shortest turn from b to a (rad)
const angleDiff = ( a: number, b: number ) => {

	let d = ( a - b ) % TAU;
	if ( d > Math.PI ) d -= TAU;
	else if ( d < - Math.PI ) d += TAU;
	return d;

};

/** Writes the crab's drawn values into `s`. */
export function sampleCrab( c: Crab, s: Float64Array ): void {

	s[ SAMPLE.X ] = c.x; s[ SAMPLE.Z ] = c.z; s[ SAMPLE.YAW ] = c.yaw; s[ SAMPLE.PHASE ] = c.phase;
	s[ SAMPLE.STRIDE ] = c.stride; s[ SAMPLE.LIFT ] = c.lift; s[ SAMPLE.OUT ] = c.out; s[ SAMPLE.EYES ] = c.eyes;
	s[ SAMPLE.CLAWS ] = c.claws; s[ SAMPLE.SHOWN ] = c.shown ? 1 : 0;

}

// whether a ghost crab (on the sand above the wet band) or a hermit crab (on the dry ground) can go
// to ( x, z )
function walkable( c: Crab, land: ShoreLand, x: number, z: number ): boolean {

	const h = land.heightAt( x, z );
	if ( c.kind === CRITTER.GHOST ) return h >= WET && land.sandAt( x, z ) >= 0.5;
	if ( c.kind === CRITTER.COCONUT ) return h >= DRY + 0.1 && slopeAt( land, x, z ) <= 0.8;
	if ( c.kind === CRITTER.LOBSTER ) return h <= LOBSTER_DEEP && slopeAt( land, x, z ) <= 1.2;
	return h >= DRY && slopeAt( land, x, z ) <= 0.7;

}

// the nearest walker's distance and closing speed (m, m/s); far with nobody near
function threat( c: Crab, S: Shore ): { d: number; closing: number; from: Near | null } {

	let d = 1e9, closing = 0, from: Near | null = null;
	if ( ! S.near.length ) return { d, closing, from };
	const y = S.land.heightAt( c.x, c.z );
	for ( const w of S.near ) {

		if ( Math.abs( w.y - y ) > LEVEL ) continue;
		const e = Math.hypot( c.x - w.x, c.z - w.z );
		if ( e < d ) { d = e; closing = w.speed; from = w; }

	}
	return { d, closing, from };

}

// runs toward ( tx, tz ) at up to `v` (m/s): a ghost crab sideways, either side leading, whichever
// is nearer its heading; returns the distance left
function moveTo( c: Crab, dt: number, v: number, accel = 12 ): number {

	const dx = c.tx - c.x, dz = c.tz - c.z, d = Math.hypot( dx, dz );
	const want = d < 0.02 ? 0 : Math.min( v, d * 6 );
	c.speed += clamp( want - c.speed, - accel * 2 * dt, accel * dt );
	if ( d > 1e-4 ) {

		const s = Math.min( c.speed * dt, d );
		c.x += dx / d * s;
		c.z += dz / d * s;
		const heading = Math.atan2( dx, dz );
		if ( c.kind === CRITTER.GHOST ) {

			const a = heading + Math.PI / 2, b = heading - Math.PI / 2;
			const target = Math.abs( angleDiff( a, c.yaw ) ) < Math.abs( angleDiff( b, c.yaw ) ) ? a : b;
			c.yaw += angleDiff( target, c.yaw ) * approach( 14, dt );

		} else c.yaw += angleDiff( heading, c.yaw ) * approach( 3, dt );
		c.yaw = ( c.yaw + TAU ) % TAU;

	}
	return d;

}

// a target r0 .. r1 from home that the crab can walk to, `down` metres further down the land (toward
// the water); where none of a few tries is, home
function pickSpot( c: Crab, land: ShoreLand, r0: number, r1: number, down = 0 ): void {

	let dx = 0, dz = 0;
	if ( down > 0 ) {

		const e = 1, h = land.heightAt;
		dx = h( c.hx - e, c.hz ) - h( c.hx + e, c.hz ); dz = h( c.hx, c.hz - e ) - h( c.hx, c.hz + e );
		const l = Math.hypot( dx, dz );
		dx = l > 1e-6 ? dx / l * down : 0; dz = l > 1e-6 ? dz / l * down : 0;

	}
	for ( let k = 0; k < 4; k ++ ) {

		const a = c.rng() * TAU, r = r0 + c.rng() * ( r1 - r0 );
		const x = c.hx + Math.cos( a ) * r + dx, z = c.hz + Math.sin( a ) * r + dz;
		if ( walkable( c, land, x, z ) ) { c.tx = x; c.tz = z; return; }

	}
	c.tx = c.hx; c.tz = c.hz;

}

// a crab at its start's common values
function begin( c: Crab, x: number, z: number ): void {

	c.x = c.tx = x; c.z = c.tz = z;
	c.yaw = c.rng() * TAU; c.speed = 0; c.phase = c.rng() * TAU; c.stride = 0;
	c.out = 1; c.eyes = 1; c.claws = 0; c.feed = 0; c.target = - 1; c.shown = true;

}

/** Starts a ghost crab at its burrow: out and about by the shore's activity, else down the hole. */
export function startGhost( c: Crab, S: Shore ): void {

	const b = S.burrows[ c.home ];
	c.hx = b.x; c.hz = b.z;
	begin( c, b.x, b.z );
	c.lift = 0.32;
	if ( c.rng() < S.activity ) {

		const a = c.rng() * TAU, r = 0.5 + c.rng() * 4;
		const x = b.x + Math.cos( a ) * r, z = b.z + Math.sin( a ) * r;
		if ( walkable( c, S.land, x, z ) ) { c.x = c.tx = x; c.z = c.tz = z; }
		c.state = 'idle';
		c.t = 0.5 + c.rng() * 3;

	} else {

		c.state = 'hidden';
		c.out = 0; c.shown = false;
		c.t = 3 + c.rng() * 20;

	}

}

/** Starts a hermit crab near its home. */
export function startHermit( c: Crab ): void {

	const a = c.rng() * TAU, r = c.rng() * 2;
	begin( c, c.hx + Math.cos( a ) * r, c.hz + Math.sin( a ) * r );
	c.state = 'idle';
	c.t = c.rng() * 5;
	c.lift = 0.08;

}

/** One step of a ghost crab. */
export function stepGhost( c: Crab, S: Shore, dt: number ): void {

	const th = threat( c, S );
	const scary = th.d < 6.5 + th.closing * 1.2;
	const alert = th.d < 10 + th.closing * 1.5;
	c.t -= dt;

	switch ( c.state ) {

		case 'hidden':
			c.shown = false;
			c.out = 0;
			if ( th.d < 10 ) c.t = Math.max( c.t, 4 + c.rng() * 6 );
			if ( c.t <= 0 ) {

				c.state = 'peek';
				c.t = 1.5 + c.rng() * 3;
				c.x = c.tx = c.hx; c.z = c.tz = c.hz;
				c.shown = true;

			}
			break;

		case 'peek':
			// eyestalks just over the rim, looking round
			c.out += ( 0.45 - c.out ) * approach( 3, dt );
			c.eyes = 1;
			if ( alert ) { c.state = 'enter'; c.t = 0.3; } else if ( c.t <= 0 ) { c.state = 'emerge'; c.t = 0.5; }
			break;

		case 'emerge':
			c.out = Math.min( 1, c.out + dt * 1.6 );
			if ( alert ) c.state = 'enter';
			else if ( c.out >= 1 ) { c.state = 'idle'; c.t = 1 + c.rng() * 3; }
			break;

		case 'idle':
			// standing, picking at the sand with the claws
			c.feed += dt * 4;
			c.claws = 0.25 + 0.25 * Math.max( 0, Math.sin( c.feed ) );
			moveTo( c, dt, 0 );
			if ( scary ) flee( c, S, th.from! );
			else if ( alert ) { c.state = 'freeze'; c.t = 0.8 + c.rng() * 1.5; } else if ( c.t <= 0 ) {

				const r = c.rng();
				if ( r < 0.15 ) c.state = 'return';
				else {

					// a short trip: mostly a stroll, sometimes a sprint; now and then down toward the water
					c.state = r < 0.45 ? 'dash' : 'walk';
					pickSpot( c, S.land, 0.5, r < 0.45 ? 5 : 2.5, c.rng() < 0.2 ? 3 : 0 );
					c.t = 5;

				}

			}
			break;

		case 'walk':
		case 'dash': {

			const d = moveTo( c, dt, c.state === 'dash' ? 1.2 + c.seed * 0.9 : 0.12 + c.seed * 0.1 );
			c.claws = 0.1;
			if ( scary ) flee( c, S, th.from! );
			else if ( alert ) { c.state = 'freeze'; c.t = 0.6 + c.rng() * 1.5; } else if ( d < 0.05 || c.t <= 0 ) { c.state = 'idle'; c.t = 1 + c.rng() * 5; }
			break;

		}

		case 'freeze':
			// motionless, eyes up, watching (once it has braked, within a few frames)
			moveTo( c, dt, 0 );
			c.claws = 0.05;
			if ( scary ) flee( c, S, th.from! );
			else if ( c.t <= 0 ) {

				if ( alert ) flee( c, S, th.from! );
				else { c.state = 'idle'; c.t = 1 + c.rng() * 2; }

			}
			break;

		case 'flee': {

			// flat out; into the burrow when it reaches it
			const d = moveTo( c, dt, 2.1 + c.seed * 0.9, 25 );
			c.claws = 0;
			c.eyes = c.target >= 0 ? 0.6 : 1;
			if ( d < 0.08 ) {

				if ( c.target >= 0 ) { c.state = 'enter'; c.t = 0.25; } else { c.state = 'freeze'; c.t = 2 + c.rng() * 3; }

			}
			break;

		}

		case 'return': {

			c.tx = c.hx; c.tz = c.hz;
			const d = moveTo( c, dt, 0.3 + c.seed * 0.2 );
			if ( scary ) flee( c, S, th.from! );
			else if ( d < 0.05 ) { c.state = 'enter'; c.t = 0.4; }
			break;

		}

		case 'enter':
			// down the hole
			c.speed = 0;
			c.x += ( c.hx - c.x ) * approach( 20, dt );
			c.z += ( c.hz - c.z ) * approach( 20, dt );
			c.out = Math.max( 0, c.out - dt / 0.22 );
			c.eyes = Math.max( 0, c.eyes - dt * 4 );
			if ( c.out <= 0 ) {

				c.state = 'hidden';
				c.shown = false;
				c.x = c.tx = c.hx; c.z = c.tz = c.hz;
				// down while it is busy up there; up again after a while
				c.t = 12 + c.rng() * 25 + ( 1 - S.activity ) * 30;

			}
			break;

	}

	// the gait: the stride's frequency grows with the speed (a blur when sprinting)
	const W = c.size;
	c.phase = ( c.phase + TAU * clamp( c.speed / ( W * 2.4 ), 0, 13 ) * dt ) % PHASE_WRAP;
	c.stride += ( clamp( c.speed / ( W * 10 ), 0, 1 ) - c.stride ) * approach( 10, dt );
	c.lift += ( ( c.state === 'freeze' ? 0.26 : c.speed > 0.6 ? 0.4 : 0.32 ) - c.lift ) * approach( 8, dt );
	if ( c.state !== 'enter' && c.state !== 'peek' && c.state !== 'hidden' ) c.eyes += ( 1 - c.eyes ) * approach( 6, dt );

}

// runs for its burrow if that is not toward the walker; else a free one away from them; else away,
// to freeze there
function flee( c: Crab, S: Shore, from: Near ): void {

	c.state = 'flee';
	const ux = c.x - from.x, uz = c.z - from.z, ul = Math.hypot( ux, uz ) || 1;
	let best = - 1, bestS = - Infinity;
	const consider = ( i: number ) => {

		const o = S.occupant[ i ];
		if ( o >= 0 && o !== c.id ) return;
		const b = S.burrows[ i ], dx = b.x - c.x, dz = b.z - c.z, d = Math.hypot( dx, dz );
		if ( d > FLEE_REACH ) return;
		// burrows away from the walker score best; toward them only when very near
		const away = d > 0.01 ? ( dx * ux + dz * uz ) / ( d * ul ) : 1;
		if ( away < - 0.35 && d > 1.2 ) return;
		const s = - d * 0.5 + away * 2 + ( i === c.home ? 1.5 : 0 );
		if ( s > bestS ) { bestS = s; best = i; }

	};
	consider( c.home );
	for ( const i of S.burrowsNear( c.x, c.z, FLEE_REACH ) ) if ( i !== c.home ) consider( i );
	if ( best >= 0 ) {

		if ( best !== c.home ) {

			// moves in, now
			S.occupant[ c.home ] = - 1;
			S.occupant[ best ] = c.id;
			c.home = best;
			c.hx = S.burrows[ best ].x; c.hz = S.burrows[ best ].z;

		}
		c.target = best;
		c.tx = c.hx; c.tz = c.hz;

	} else {

		// away from the walker, a few tries round that way; with none it can walk to, on the way it
		// was going until it has braked (FLEE_BRAKE m/s², as moveTo brakes a ghost crab's flight),
		// never stopped dead
		c.target = - 1;
		for ( let k = 0; k < FLEE_TRIES; k ++ ) {

			const a = Math.atan2( ux, uz ) + ( c.rng() - 0.5 ) * 1.2 * ( 1 + k ), r = 4 + c.rng() * 5;
			const x = c.x + Math.sin( a ) * r, z = c.z + Math.cos( a ) * r;
			if ( walkable( c, S.land, x, z ) ) { c.tx = x; c.tz = z; return; }

		}
		const dx = c.tx - c.x, dz = c.tz - c.z, l = Math.hypot( dx, dz ), b = Math.min( l, c.speed * c.speed / ( 2 * FLEE_BRAKE ) + 0.1 );
		if ( l > 1e-4 ) { c.tx = c.x + dx / l * b; c.tz = c.z + dz / l * b; } else { c.tx = c.x; c.tz = c.z; }

	}

}

/** One step of a hermit crab. */
export function stepHermit( c: Crab, S: Shore, dt: number ): void {

	const th = threat( c, S );
	c.t -= dt;
	const close = th.d < 2.2 + th.closing * 0.6;
	switch ( c.state ) {

		case 'idle':
			moveTo( c, dt, 0 );
			if ( close ) withdraw( c );
			else if ( c.t <= 0 ) { c.state = 'walk'; pickSpot( c, S.land, 0, 3 ); c.t = 20; }
			break;

		case 'walk': {

			const d = moveTo( c, dt, 0.035 + c.seed * 0.03, 0.3 );
			if ( close ) withdraw( c );
			// (it lingers less by night)
			else if ( d < 0.03 || c.t <= 0 ) { c.state = 'idle'; c.t = ( 3 + c.rng() * 12 ) * ( 1 - 0.5 * S.night ); }
			break;

		}

		case 'withdrawn':
			// in the shell until it has been quiet a while, then out again, slowly
			c.speed = 0;
			c.out = Math.max( 0, c.out - dt / 0.25 );
			if ( th.d < 4 ) c.t = Math.max( c.t, 6 + c.rng() * 8 );
			if ( c.t <= 0 ) c.state = 'emerge';
			break;

		case 'emerge':
			c.out = Math.min( 1, c.out + dt / 2.5 );
			if ( close ) withdraw( c );
			else if ( c.out >= 1 ) { c.state = 'idle'; c.t = 2 + c.rng() * 4; }
			break;

	}

	const W = c.size;
	c.phase = ( c.phase + TAU * clamp( c.speed / ( W * 1.6 ), 0, 6 ) * dt ) % PHASE_WRAP;
	c.stride += ( clamp( c.speed / ( W * 3 ), 0, 1 ) - c.stride ) * approach( 6, dt );
	c.lift += ( ( c.out > 0.5 ? 0.14 : 0 ) * c.out - c.lift ) * approach( 6, dt );
	c.claws = 0.15;
	c.eyes = c.out;

}

function withdraw( c: Crab ): void {

	c.state = 'withdrawn';
	c.t = 8 + c.rng() * 10;

}

// whether it is a coconut crab's time out: under its own elevation as the sun goes down, until its
// own as it comes up
function abroad( c: Crab, S: Shore ): boolean {

	const k = ( c.seed * 7.31 ) % 1, lobster = c.kind === CRITTER.LOBSTER;
	const [ o0, o1 ] = lobster ? LOBSTER_OUT : COCONUT_OUT, [ h0, h1 ] = lobster ? LOBSTER_HOME : COCONUT_HOME;
	const out = o0 + ( o1 - o0 ) * c.seed, home = h0 + ( h1 - h0 ) * k;
	return S.elevation < ( S.rising ? home : out );

}

// a coconut crab's or a lobster's next foraging spot round its den
function forageSpot( c: Crab, S: Shore ): void {

	const [ r0, r1 ] = c.kind === CRITTER.LOBSTER ? LOBSTER_RANGE : COCONUT_RANGE;
	pickSpot( c, S.land, r0, r1 );

}

/** Starts a coconut crab or a lobster at its den: out foraging when it is its time, else in the
 * den. */
export function startDenDweller( c: Crab, S: Shore ): void {

	const d = S.dens[ c.home ];
	c.hx = d.x; c.hz = d.z;
	begin( c, d.x, d.z );
	c.yaw = d.yaw;
	c.claws = 0.1;
	if ( abroad( c, S ) ) {

		forageSpot( c, S );
		c.x = c.tx; c.z = c.tz;
		c.yaw = c.rng() * TAU;
		c.state = 'forage';
		c.t = c.rng() * FORAGE[ 1 ];
		c.lift = 0.1;

	} else {

		c.state = 'den';
		c.out = DEN_OUT;
		c.lift = 0.1;

	}
	if ( c.kind === CRITTER.LOBSTER ) { c.lift = 0.03; c.claws = 0; c.eyes = 0; }

}

/** One step of a coconut crab (the header). */
export function stepCoconut( c: Crab, S: Shore, dt: number ): void {

	const th = threat( c, S ), out = abroad( c, S );
	const fromDen = Math.hypot( c.x - c.hx, c.z - c.hz );
	const pace = COCONUT_PACE[ 0 ] + COCONUT_PACE[ 1 ] * c.seed;
	c.t -= dt;
	let claws = 0.15;
	const home = () => { c.state = 'home'; c.tx = c.hx; c.tz = c.hz; };

	switch ( c.state ) {

		case 'den':
			moveTo( c, dt, 0 );
			c.yaw += angleDiff( S.dens[ c.home ].yaw, c.yaw ) * approach( 1.5, dt );
			claws = 0.1;
			if ( out && th.d > GUARD * 2 ) { c.state = 'walk'; forageSpot( c, S ); }
			break;

		case 'walk': {

			const d = moveTo( c, dt, pace, 0.4 );
			if ( ! out ) home();
			else if ( th.d < GUARD ) c.state = 'guard';
			else if ( d < 0.05 ) { c.state = 'forage'; c.t = FORAGE[ 0 ] + c.rng() * ( FORAGE[ 1 ] - FORAGE[ 0 ] ); }
			break;

		}

		case 'forage':
			moveTo( c, dt, 0 );
			c.feed += dt;
			// (the great claw turns the ground over, the small one takes what it finds to the mouth)
			claws = 0.35 + 0.25 * Math.sin( c.feed * 2.1 );
			if ( ! out ) home();
			else if ( th.d < GUARD ) c.state = 'guard';
			else if ( c.t <= 0 ) { c.state = 'walk'; forageSpot( c, S ); }
			break;

		case 'guard':
			// still, its claws up, facing whoever came near; back to its den if it is near
			moveTo( c, dt, 0 );
			claws = 1;
			if ( th.from ) c.yaw += angleDiff( Math.atan2( th.from.x - c.x, th.from.z - c.z ), c.yaw ) * approach( 2, dt );
			if ( th.d < BACK && fromDen < COCONUT_RANGE[ 0 ] * 2 ) { home(); c.state = 'back'; }
			else if ( th.d > GUARD + 2 ) {

				if ( out ) { c.state = 'walk'; forageSpot( c, S ); } else home();

			}
			break;

		case 'back':
		case 'home': {

			const d = moveTo( c, dt, c.state === 'back' ? pace * 2 : pace, 0.4 );
			if ( c.state === 'home' && th.d < BACK && fromDen > COCONUT_RANGE[ 0 ] * 2 ) c.state = 'guard';
			else if ( d < 0.05 ) c.state = 'den';
			break;

		}

	}

	const W = c.size, inDen = c.state === 'den';
	c.phase = ( c.phase + TAU * clamp( c.speed / ( W * 0.9 ), 0, 3 ) * dt ) % PHASE_WRAP;
	c.stride += ( clamp( c.speed / ( W * 0.5 ), 0, 1 ) - c.stride ) * approach( 4, dt );
	c.out += ( ( inDen ? DEN_OUT : 1 ) - c.out ) * approach( 1.2, dt );
	c.lift = 0.1;
	c.claws += ( claws - c.claws ) * approach( 5, dt );
	c.eyes = 1;

}

// a lobster's flick's top speed: FLICK's, or less where the ground behind it ends, so the whole
// stroke (half its top speed over its while) stays on ground it can walk, never stopped dead
function flickTop( c: Crab, S: Shore ): number {

	const reach = FLICK[ 0 ] * FLICK[ 1 ] / 2, bx = - Math.sin( c.yaw ), bz = - Math.cos( c.yaw );
	let room = 0;
	for ( let k = 1; k <= 8; k ++ ) {

		const d = reach * k / 8;
		if ( ! walkable( c, S.land, c.x + bx * d, c.z + bz * d ) ) break;
		room = d;

	}
	return FLICK[ 0 ] * room / reach;

}

/** One step of a lobster (the header). */
export function stepLobster( c: Crab, S: Shore, dt: number ): void {

	const th = threat( c, S ), out = abroad( c, S );
	const pace = LOBSTER_PACE[ 0 ] + LOBSTER_PACE[ 1 ] * c.seed;
	c.t -= dt;
	const home = () => { c.state = 'home'; c.tx = c.hx; c.tz = c.hz; };
	if ( th.d < SCARE_LOBSTER && c.state !== 'den' && c.state !== 'flick' ) { c.state = 'flick'; c.t = FLICK[ 1 ]; c.speed = flickTop( c, S ); }

	switch ( c.state ) {

		case 'den':
			moveTo( c, dt, 0 );
			c.yaw += angleDiff( S.dens[ c.home ].yaw, c.yaw ) * approach( 1.5, dt );
			if ( out && th.d > SCARE_LOBSTER * 2 ) { c.state = 'walk'; forageSpot( c, S ); }
			break;

		case 'walk': {

			const d = moveTo( c, dt, pace, 0.3 );
			if ( ! out ) home();
			else if ( d < 0.05 ) { c.state = 'forage'; c.t = FORAGE[ 0 ] + c.rng() * ( FORAGE[ 1 ] - FORAGE[ 0 ] ); }
			break;

		}

		case 'forage':
			moveTo( c, dt, 0 );
			c.feed += dt;
			if ( ! out ) home();
			else if ( c.t <= 0 ) { c.state = 'walk'; forageSpot( c, S ); }
			break;

		case 'flick': {

			// backwards along its body in one stroke of its tail: its speed rising from rest to its
			// top (`speed`, flickTop) and falling back over the flick's while, as sin² does, so it
			// starts and stops without a jerk
			const s = c.speed * Math.sin( Math.PI * clamp( 1 - c.t / FLICK[ 1 ], 0, 1 ) ) ** 2 * dt;
			c.x -= Math.sin( c.yaw ) * s; c.z -= Math.cos( c.yaw ) * s;
			if ( c.t <= 0 ) { home(); c.speed = 0; }
			break;

		}

		case 'home': {

			const d = moveTo( c, dt, th.d < SCARE_LOBSTER * 3 ? pace * 4 : pace, 0.6 );
			if ( d < 0.05 ) c.state = 'den';
			break;

		}

	}

	const W = c.size, inDen = c.state === 'den';
	c.phase = ( c.phase + TAU * clamp( c.speed / ( W * 0.5 ), 0, 3 ) * dt ) % PHASE_WRAP;
	c.stride += ( clamp( c.speed / ( W * 0.3 ), 0, 1 ) - c.stride ) * approach( 4, dt );
	c.out += ( ( inDen ? DEN_OUT : 1 ) - c.out ) * approach( 1.2, dt );
	c.lift = 0.03;
	c.claws = 0;
	c.eyes = 0;

}

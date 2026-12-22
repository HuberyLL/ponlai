/*!
 * Adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater), src/world/wildlife/Shorebirds.js.
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import * as THREE from 'three/webgpu';
import { hash3i, mulberry32, type Rng } from '../../../render/data.ts';
import { SEA_LEVEL } from '../../world/ChunkDerived.ts';
import { TAU, nearest, type Bird, type Coast } from './Aloft.ts';
import type { BirdAir } from './BirdAir.ts';
import { MODE, angleDiff, approach, spring, type Spring } from './Flight.ts';

// The sanderlings: small flocks working the water's edge on the beaches, tidewater's (4811ba4).
//
// They keep to the wet sand just above the water, probing in stop-and-go spurts. The beach's waves
// run out at the still waterline (render's ocean/Surf.ts), so the water's edge they keep to is the
// still sea's, where tidewater's chase its swash up and down the sand. They run along the beach
// from someone walking up, and when pressed the flock bursts up, flies off low over the surf on
// one curve, wheels, and lands further along the beach, each bird on a spot of its own a little
// above the water. At night they roost in a group above the wet sand.
//
// Their beaches come from the land: the stretches of the coast whose shore is sand (the terrain's
// beach share, `sandAt`), found along the waterline itself (a bay's beach behind a point of land
// included) and kept where they run at least LEAST metres (`findBeaches`); each holds a flock per
// STRETCH metres of it, at most FLOCKS in all, and a flock of 7 to 10 birds (its place's hash). A
// flock keeps to its own stretch of the beach.
//
// They are a stepped simulation as the other seabirds are (BirdsMotion.ts): a flock steps before its
// birds, on its own generator seeded where the birds start; a bird's draws come from its own. The
// distances are tidewater's, in metres of the beach (the beach is at the world's scale), except
// the birds' spacing, which keeps them apart at their drawn size (BirdsMotion.ts SCALE).

/** A stretch of sandy coast: its waterline's points ( x, z ) in order, the arc length to each (m)
 * and its whole length. */
export interface Beach { x: Float64Array; z: Float64Array; s: Float64Array; length: number }

/** A flock: its beach and its stretch of it ( s0, s1 ), its birds (their places in the roster), its
 * generator, and what its steps carry (`stepFlock`). */
export interface Flock {
	readonly beach: Beach; readonly s0: number; readonly s1: number; readonly birds: number[];
	rng: Rng; state: 'feed' | 'fly'; s: number; drift: number; alarm: number; wary: boolean; away: number; cs: number;
	path: THREE.CatmullRomCurve3 | null; len: number; at: number;
	px: number; py: number; pz: number; hx: number; hz: number;
}

/** A sanderling's own state beyond its flyer's: its flock, its place in it (along the beach), how
 * far above the water it keeps (0..1), its legs' phase, its probing (the timer and the bill's
 * jab), the pause left (s), its velocity on the sand, its heading, its wings' fold, where it lands
 * and its place in the flock's flight, and how long since the flush (s). */
export interface Runner {
	flock: number; offset: number; margin: number; phase: number; peckT: number; head: Spring; stop: number;
	vx: number; vz: number; v: number; yaw: Spring; fold: number; lx: number; lz: number; form: [ number, number, number ]; t: number; s: number;
}

// the lattice the waterline is found on (m), how far apart (cells) two of its points may be in one
// beach and how far apart (m) a beach's points are kept; the sand's share of the shore over which
// the waterline is a beach, the least beach a flock works (m), the beach (m) a flock takes and the
// most flocks
const GRID = 1, LINK = 2, SPACING = 1.5, SAND = 0.5, LEAST = 30, STRETCH = 120, FLOCKS = 4;
// tidewater's: how near (m) someone makes them wary and makes them flush, and how fast someone
// running comes (m/s)
const WARY = 15, FLUSH = 8, RUNNING = 3.5;
// the birds' spacing (m: tidewater's 0.5 at the drawn scale) and the flock's spread along the beach
const SPACE = 1, SPREAD = 11;
// the height (m over the still water) the flight's ends are read at: the top of the beach's still
// band of wet sand (docs/design/sea-and-sky.md, The surf)
const FRONT = 0.25;
// the flock's speed along its flight's curve (m/s), and how near its spot (m) a bird coming in to
// land glides straight onto it
const FLOCK_SPEED = 12.5, CAPTURE = 5;
// the springs (Flight.ts `spring`, 1/s) of a bird's pivot to face its run and of its bill's jabs
const PIVOT = 22, JAB = 40;
// the hash's salts: a flock's generator, its size
const SALT_FLOCK = 0x5a4d, SALT_SIZE = 0x5a1e;

const _p = { x: 0, z: 0 }, _q = { x: 0, z: 0 }, _v = new THREE.Vector3(), _t = new THREE.Vector3();
const clamp = ( x: number, a: number, b: number ) => Math.min( b, Math.max( a, x ) );
const smooth = ( a: number, b: number, x: number ) => {

	const t = clamp( ( x - a ) / ( b - a ), 0, 1 );
	return t * t * ( 3 - 2 * t );

};
/** The beaches round the island (the header): the waterline's sandy points (`sandAt`: the sand's
 * share of the shore), chained into lines. */
export function findBeaches( air: BirdAir, sandAt: ( x: number, z: number ) => number ): Beach[] {

	// the waterline's cells on a lattice of GRID metres (the land's within a cell of the still water)
	// that are sand, in the lattice's order
	const c = air.centre, r = air.reach + 4, x0 = c.x - r, z0 = c.z - r, n = Math.ceil( 2 * r / GRID );
	const xs: number[] = [], zs: number[] = [];
	const at = new Int32Array( n * n ).fill( - 1 );
	for ( let j = 0; j < n; j ++ ) for ( let i = 0; i < n; i ++ ) {

		const x = x0 + ( i + 0.5 ) * GRID, z = z0 + ( j + 0.5 ) * GRID, d = air.coast( x, z );
		if ( d > - GRID && d <= 0 && sandAt( x, z ) > SAND ) {

			at[ j * n + i ] = xs.length;
			xs.push( x ); zs.push( z );

		}

	}
	// chained, nearest first, within LINK cells: each chain from the far end of what is left of its
	// cell's group (the point farthest from where the group was entered)
	const used = new Uint8Array( xs.length ), beaches: Beach[] = [];
	const nearestFree = ( k: number, reach: number ): number => {

		const i = Math.floor( ( xs[ k ] - x0 ) / GRID ), j = Math.floor( ( zs[ k ] - z0 ) / GRID );
		let best = - 1, d = Infinity;
		for ( let b = Math.max( 0, j - reach ); b <= Math.min( n - 1, j + reach ); b ++ ) for ( let a = Math.max( 0, i - reach ); a <= Math.min( n - 1, i + reach ); a ++ ) {

			const m = at[ b * n + a ];
			if ( m < 0 || used[ m ] || m === k ) continue;
			const e = ( xs[ m ] - xs[ k ] ) ** 2 + ( zs[ m ] - zs[ k ] ) ** 2;
			if ( e < d ) { d = e; best = m; }

		}
		return best;

	};
	// a group's points (all within LINK of one another, step by step)
	const group = ( k: number ): number[] => {

		const seen = new Set( [ k ] ), list = [ k ];
		for ( let q = 0; q < list.length; q ++ ) {

			const i = Math.floor( ( xs[ list[ q ] ] - x0 ) / GRID ), j = Math.floor( ( zs[ list[ q ] ] - z0 ) / GRID );
			for ( let b = Math.max( 0, j - LINK ); b <= Math.min( n - 1, j + LINK ); b ++ ) for ( let a = Math.max( 0, i - LINK ); a <= Math.min( n - 1, i + LINK ); a ++ ) {

				const m = at[ b * n + a ];
				if ( m >= 0 && ! used[ m ] && ! seen.has( m ) ) { seen.add( m ); list.push( m ); }

			}

		}
		return list;

	};
	for ( let k = 0; k < xs.length; k ++ ) {

		if ( used[ k ] ) continue;
		const g = group( k );
		let end = k, far = - 1;
		for ( const m of g ) {

			const e = ( xs[ m ] - xs[ k ] ) ** 2 + ( zs[ m ] - zs[ k ] ) ** 2;
			if ( e > far ) { far = e; end = m; }

		}
		const line = [ end ];
		used[ end ] = 1;
		for ( let m = nearestFree( end, LINK ); m >= 0; m = nearestFree( m, LINK ) ) {

			used[ m ] = 1;
			line.push( m );

		}
		// (points kept a SPACING apart, so the band's two cells across do not zigzag the line)
		const bx: number[] = [ xs[ line[ 0 ] ] ], bz: number[] = [ zs[ line[ 0 ] ] ];
		for ( const m of line ) {

			if ( Math.hypot( xs[ m ] - bx[ bx.length - 1 ], zs[ m ] - bz[ bz.length - 1 ] ) < SPACING ) continue;
			bx.push( xs[ m ] ); bz.push( zs[ m ] );

		}
		const s = new Float64Array( bx.length );
		for ( let i = 1; i < bx.length; i ++ ) s[ i ] = s[ i - 1 ] + Math.hypot( bx[ i ] - bx[ i - 1 ], bz[ i ] - bz[ i - 1 ] );
		if ( bx.length > 1 && s[ bx.length - 1 ] >= LEAST ) beaches.push( { x: Float64Array.from( bx ), z: Float64Array.from( bz ), s, length: s[ bx.length - 1 ] } );

	}
	return beaches;

}

/** The flocks on the beaches (the header): a beach's stretches, each with its birds' count. */
export function layFlocks( beaches: readonly Beach[] ): { beach: Beach; s0: number; s1: number; n: number }[] {

	const out: { beach: Beach; s0: number; s1: number; n: number }[] = [];
	for ( const beach of [ ...beaches ].sort( ( a, b ) => b.length - a.length ) ) {

		const c = Math.max( 1, Math.round( beach.length / STRETCH ) );
		for ( let j = 0; j < c && out.length < FLOCKS; j ++ ) {

			const n = 7 + Math.floor( hash3i( out.length, 0, SALT_SIZE ) * 4 );
			out.push( { beach, s0: beach.length * j / c, s1: beach.length * ( j + 1 ) / c, n } );

		}

	}
	return out;

}

// the arc length along the beach (m) of ( x, z ): its nearest point on the beach's line
function along( b: Beach, x: number, z: number ): number {

	let best = 0, d = Infinity;
	const last = b.s.length - 1;
	for ( let i = 0; i < last; i ++ ) {

		const ax = b.x[ i ], az = b.z[ i ], dx = b.x[ i + 1 ] - ax, dz = b.z[ i + 1 ] - az, l2 = dx * dx + dz * dz;
		const u = clamp( ( ( x - ax ) * dx + ( z - az ) * dz ) / l2, 0, 1 );
		const e = ( ax + dx * u - x ) ** 2 + ( az + dz * u - z ) ** 2;
		if ( e < d ) { d = e; best = b.s[ i ] + ( b.s[ i + 1 ] - b.s[ i ] ) * u; }

	}
	return best;

}

// the beach's line at arc length s (held to its ends), into out
function lineAt( b: Beach, s: number, out: { x: number; z: number } ): { x: number; z: number } {

	s = clamp( s, 0, b.length );
	let lo = 0, hi = b.s.length - 1;
	while ( hi - lo > 1 ) {

		const m = ( lo + hi ) >> 1;
		if ( b.s[ m ] <= s ) lo = m; else hi = m;

	}
	const f = ( s - b.s[ lo ] ) / Math.max( b.s[ hi ] - b.s[ lo ], 1e-6 );
	out.x = b.x[ lo ] + ( b.x[ hi ] - b.x[ lo ] ) * f;
	out.z = b.z[ lo ] + ( b.z[ hi ] - b.z[ lo ] ) * f;
	return out;

}

// the point at arc length s along the beach, `off` metres seaward (inland < 0) of where its sand
// first stands FRONT over the still water, going inland from its line, into out
function beachPoint( air: BirdAir, b: Beach, s: number, off: number, out: { x: number; z: number } ): { x: number; z: number } {

	lineAt( b, s, _q );
	const sx = _q.x, sz = _q.z;
	air.seaward( sx, sz, _q );
	let front = - 40;
	for ( let o = 4; o > - 40; o -= 0.5 ) {

		if ( air.height( sx + _q.x * o, sz + _q.z * o ) - SEA_LEVEL >= FRONT ) { front = o; break; }

	}
	out.x = sx + _q.x * ( front + off );
	out.z = sz + _q.z * ( front + off );
	return out;

}

/** Starts a flock at its stretch's middle, feeding, on its generator for the start `k`. */
export function startFlock( F: Flock, index: number, k: number ): void {

	F.rng = mulberry32( Math.floor( hash3i( index, k, SALT_FLOCK ) * 4294967296 ) );
	F.state = 'feed';
	F.s = F.cs = ( F.s0 + F.s1 ) / 2 + ( F.rng() - 0.5 ) * Math.max( 0, F.s1 - F.s0 - 16 );
	F.drift = F.rng() < 0.5 ? - 1 : 1;
	F.alarm = 0;
	F.wary = false;
	F.away = F.drift;
	F.path = null;

}

/** Starts a sanderling of flock `F` (its index `flock`) feeding at the water's edge. */
export function startSanderling( a: Bird, air: BirdAir, F: Flock, flock: number ): void {

	const rng = a.rng;
	const R: Runner = a.run = {
		flock, offset: ( rng() - 0.5 ) * SPREAD, margin: rng(), phase: rng() * TAU, peckT: rng(), head: { x: 0, v: 0 }, stop: 0,
		vx: 0, vz: 0, v: 0, yaw: { x: rng() * TAU, v: 0 }, fold: 1, lx: 0, lz: 0, form: [ ( rng() - 0.5 ) * 4, ( rng() - 0.5 ) * 1.2, ( rng() - 0.5 ) * 3 ], t: 0, s: 0,
	};
	R.s = clamp( F.s + R.offset + ( rng() - 0.5 ) * 4, 0, F.beach.length );
	beachPoint( air, F.beach, R.s, - 1 - rng() * 2, _p );
	const f = a.f;
	f.windK = 0.25;
	f.ground( MODE.STAND );
	f.x = _p.x; f.z = _p.z; f.y = air.height( _p.x, _p.z );
	f.yaw = R.yaw.x;
	f.fold = 1;
	a.state = 'feed';

}

/** A flock's step, before its birds' (`birds`: the roster's): the people near, its drift along the
 * beach, its flush, and its flight's place on its curve. */
export function stepFlock( F: Flock, birds: readonly Bird[], coast: Coast, dt: number ): void {

	const air = coast.air;
	let cs = 0, threat = Infinity, running = false, from: { x: number; z: number } | null = null;
	for ( const id of F.birds ) {

		const a = birds[ id ];
		cs += a.run!.s;
		if ( a.state === 'fly' ) continue;
		const p = nearest( coast.near, a.f.x, a.f.z );
		if ( ! p ) continue;
		const d = Math.hypot( p.x - a.f.x, p.z - a.f.z );
		if ( d < threat ) { threat = d; running = p.speed > RUNNING; from = p; }

	}
	F.cs = cs / F.birds.length;
	F.away = from ? Math.sign( F.cs - along( F.beach, from.x, from.z ) ) || 1 : F.drift;
	const flush = threat < FLUSH || ( running && threat < FLUSH * 1.7 );
	if ( F.state === 'feed' && flush ) {

		F.alarm += dt;
		if ( F.alarm > 0.15 ) startFlush( F, birds, air, from );

	} else F.alarm = Math.max( 0, F.alarm - dt );
	F.wary = threat < WARY + ( running ? 6 : 0 );

	// it drifts slowly along its stretch, and off along it from someone near
	if ( F.state === 'feed' ) {

		if ( F.rng() < dt / 25 ) F.drift = - F.drift;
		F.s += F.drift * 0.25 * dt + ( F.wary ? F.away * 1.4 * dt : 0 );
		F.s = F.s1 - F.s0 > 16 ? clamp( F.s, F.s0 + 8, F.s1 - 8 ) : ( F.s0 + F.s1 ) / 2;

	} else if ( F.path ) {

		F.at = Math.min( F.len, F.at + dt * FLOCK_SPEED );
		F.path.getPointAt( F.at / F.len, _v );
		F.path.getTangentAt( F.at / F.len, _t );
		F.px = _v.x; F.py = _v.y; F.pz = _v.z;
		F.hx = _t.x; F.hz = _t.z;
		// landed again: back to feeding once every bird is down
		if ( F.birds.every( ( id ) => birds[ id ].state !== 'fly' ) ) {

			F.state = 'feed';
			F.s = F.cs;
			F.path = null;

		}

	}

}

// The whole flock bursts up: out over the surf, along the beach, back in to land further on, each
// bird on its own spot a little above the water.
function startFlush( F: Flock, birds: readonly Bird[], air: BirdAir, from: { x: number; z: number } | null ): void {

	const rng = F.rng, b = F.beach, cs = F.cs;
	F.state = 'fly';
	const lo = Math.min( F.s0 + 10, ( F.s0 + F.s1 ) / 2 ), hi = Math.max( F.s1 - 10, ( F.s0 + F.s1 ) / 2 );
	let dir = F.away, dest = cs + dir * ( 55 + rng() * 50 );
	if ( dest < lo || dest > hi ) {

		// no room that way: out to sea and back past whoever came, as far as the stretch goes (a
		// short beach's farther end from them)
		const at = from ? along( b, from.x, from.z ) : cs;
		dir = - dir;
		dest = at + dir * ( 50 + rng() * 40 );
		if ( dest < lo || dest > hi ) dest = Math.abs( hi - at ) > Math.abs( lo - at ) ? hi : lo;
		dir = Math.sign( dest - cs ) || dir;

	}
	const mid = ( cs + dest ) / 2;
	// the curve's points: along the beach, over the still water, past the front at its start or end
	const point = ( s: number, y: number, off: number ) => {

		beachPoint( air, b, s, off, _p );
		return new THREE.Vector3( _p.x, SEA_LEVEL + y, _p.z );

	};
	const pts = [
		point( cs, 0.6, 0 ), point( cs + dir * 10, 2.2, 7 ), point( mid - dir * 12, 3 + rng() * 2, 14 + rng() * 8 ),
		point( mid + dir * 14, 2.5 + rng() * 2, 12 + rng() * 8 ), point( dest - dir * 12, 1.4, 4 ), point( dest, 0.4, - 1.5 ),
	];
	F.path = new THREE.CatmullRomCurve3( pts, false, 'centripetal' );
	F.len = F.path.getLength();
	F.at = 0;
	F.px = pts[ 0 ].x; F.py = pts[ 0 ].y; F.pz = pts[ 0 ].z;
	F.hx = pts[ 1 ].x - pts[ 0 ].x; F.hz = pts[ 1 ].z - pts[ 0 ].z;
	for ( const id of F.birds ) {

		const a = birds[ id ], R = a.run!;
		a.state = 'fly';
		// (its take-off spread over a moment)
		R.t = - rng() * 0.3;
		beachPoint( air, b, dest + R.offset * 0.8, - 0.5 - R.margin * 2, _q );
		R.lx = _q.x; R.lz = _q.z;

	}

}

/** A sanderling's step: feeding at the water's edge, or in its flock's flight. */
export function stepSanderling( a: Bird, F: Flock, birds: readonly Bird[], coast: Coast, dt: number ): void {

	if ( a.state === 'fly' ) flyBird( a, F, coast.air, dt );
	else feed( a, F, birds, coast, dt );

}

// On the sand: just above the water, with the flock along the beach.
function feed( a: Bird, F: Flock, birds: readonly Bird[], coast: Coast, dt: number ): void {

	const R = a.run!, f = a.f, air = coast.air, rng = a.rng;
	const x = f.x, z = f.z, e = 0.6;
	// uphill, and the slope there (rise over run); along the beach, the way its arc length grows
	const gx = ( air.height( x + e, z ) - air.height( x - e, z ) ) / ( 2 * e ), gz = ( air.height( x, z + e ) - air.height( x, z - e ) ) / ( 2 * e );
	let g = Math.hypot( gx, gz ), ux = gx / g, uz = gz / g;
	if ( ! ( g > 1e-4 ) ) {

		air.seaward( x, z, _q );
		ux = - _q.x; uz = - _q.z;

	}
	g = Math.max( g, 0.015 );
	let tx = - uz, tz = ux;
	lineAt( F.beach, R.s - 1, _p );
	const ox = _p.x, oz = _p.z;
	lineAt( F.beach, R.s + 1, _p );
	if ( tx * ( _p.x - ox ) + tz * ( _p.z - oz ) < 0 ) { tx = - tx; tz = - tz; }
	// how far up the sand from the still water's edge it stands (m along the ground; > 0: dry)
	const dm = ( air.height( x, z ) - SEA_LEVEL ) / g;

	// where it wants to be from the edge: just above the water (tidewater's place above the
	// backwash); at night roosting above the wet sand
	const want = coast.day < 0.4 ? 6 + R.margin * 1.5 : 0.15 + R.margin * 0.55;
	let vUp = clamp( ( want - dm ) * 2.2, - 1.3, 2.4 );
	// along the beach: with the flock, spaced out, off along it when wary, never past its stretch
	let vAl = clamp( ( F.s + R.offset - R.s ) * 0.6, - 0.9, 0.9 );
	if ( F.wary ) vAl = F.away * ( 1.3 + R.margin * 0.5 );
	if ( R.s < F.s0 ) vAl = Math.max( vAl, 0.5 );
	else if ( R.s > F.s1 ) vAl = Math.min( vAl, - 0.5 );
	for ( const id of F.birds ) {

		const o = birds[ id ];
		if ( o === a || o.state === 'fly' ) continue;
		const dx = x - o.f.x, dz = z - o.f.z, d2 = dx * dx + dz * dz;
		if ( d2 < SPACE * SPACE && d2 > 1e-6 ) {

			const d = Math.sqrt( d2 ), push = ( SPACE - d ) / SPACE * 1.5;
			vAl += ( dx * tx + dz * tz ) / d * push;
			vUp += ( dx * ux + dz * uz ) / d * push;

		}

	}

	// stop-and-go: quick spurts, then a pause to probe the sand (they run again when they have
	// strayed from their place above the water, or when the flock moves on)
	const err = want - dm;
	R.stop = Math.max( 0, R.stop - dt );
	if ( R.stop > 0 ) {

		if ( F.wary || Math.abs( err ) > 0.8 + R.margin * 0.5 || Math.abs( vAl ) > 0.7 ) R.stop = 0;

	} else if ( Math.abs( err ) < 0.3 && Math.abs( vAl ) < 0.55 && ! F.wary ) R.stop = 0.5 + rng() * 1.6;
	const go = R.stop > 0 ? 0 : 1;
	const k = approach( 14, dt );
	R.vx += ( ( ux * vUp + tx * vAl ) * go - R.vx ) * k;
	R.vz += ( ( uz * vUp + tz * vAl ) * go - R.vz ) * k;
	R.v = Math.hypot( R.vx, R.vz );
	f.x += R.vx * dt;
	f.z += R.vz * dt;
	R.s = along( F.beach, f.x, f.z );
	// it pivots to face its run, quickly but from a standstill (a turn that began at its fastest
	// was drawn as a jerk)
	if ( R.v > 0.15 ) spring( R.yaw, R.yaw.x + angleDiff( Math.atan2( R.vx, R.vz ), R.yaw.x ), PIVOT, dt );
	else spring( R.yaw, R.yaw.x, PIVOT, dt );

	// probing: quick jabs of the bill while stopped
	R.peckT += dt * ( R.stop > 0 ? 4.5 : 0 );
	const jab = R.stop > 0 ? Math.pow( Math.max( 0, Math.sin( R.peckT * Math.PI ) ), 0.6 ) : 0;
	spring( R.head, jab, JAB, dt );
	// legs: a blur of tiny, very fast steps (Hz)
	const steps = R.v > 0.05 ? clamp( 5 + R.v * 5, 5, 14 ) : 0;
	R.phase += TAU * steps * dt;
	R.fold = Math.min( 1, R.fold + dt * 4 );
	standing( a, air, steps > 0 ? R.v / steps / f.scale : 0 );

}

// its standing pose's fields (Flight.ts `standPose`): on the sand, its bill jabbing
function standing( a: Bird, air: BirdAir, stride: number ): void {

	const R = a.run!, f = a.f;
	f.mode = MODE.STAND;
	f.y = air.height( f.x, f.z );
	f.yaw = R.yaw.x;
	// leaning into its run as it speeds up, upright as it stops
	f.pitch = - 0.08 * R.head.x + 0.04 - 0.09 * Math.min( 1, R.v / 0.3 );
	f.gait = R.phase;
	f.stride = Math.min( stride, 0.07 );
	f.headYaw = 0;
	f.headPitch = - 0.1 + R.head.x * 1.15;
	f.fold = R.fold;
	f.stretch = 0;

}

// In the flock's flight: in formation round the flock's point on its curve, then down to its own
// spot.
function flyBird( a: Bird, F: Flock, air: BirdAir, dt: number ): void {

	const R = a.run!, f = a.f;
	R.t += dt;
	if ( R.t < 0 ) {

		// not off yet: still standing
		standing( a, air, 0 );
		return;

	}
	const hl = Math.hypot( F.hx, F.hz ) || 1, hx = F.hx / hl, hz = F.hz / hl, o = R.form;
	let tx = F.px + hx * o[ 2 ] - hz * o[ 0 ], ty = F.py + o[ 1 ] * 0.6, tz = F.pz + hz * o[ 2 ] + hx * o[ 0 ];
	if ( f.mode !== MODE.AIR ) {

		// off: a jump up toward its place in the flock, slow, wings opening
		f.mode = MODE.AIR;
		f.turnTo( Math.atan2( tx - f.x, tz - f.z ) );
		f.y += 0.06;
		f.speed = 3;
		f.vy = 1.5;
		f.flap = 0;
		f.bank = 0;
		f.pitch = 0.3;
		f.gait = f.stride = f.stretch = 0;
		f.fold = 1;

	}
	f.fold = Math.max( 0, f.fold - dt * 8 );
	const end = F.at >= F.len - 0.01, near = F.at > F.len - 14;
	const dl = Math.hypot( R.lx - f.x, R.lz - f.z );
	if ( end || near ) {

		// the final approach to its own spot
		tx = R.lx; tz = R.lz;
		ty = air.height( R.lx, R.lz ) + Math.min( 1.2, dl * 0.25 );

	}
	if ( near && dl < CAPTURE ) {

		// the last metres: straight in to its spot, slowing, wings fluttering and flared (a flyer
		// steered at its least speed circles wider than its spot)
		const ux = ( R.lx - f.x ) / dl, uz = ( R.lz - f.z ) / dl;
		f.yaw += angleDiff( Math.atan2( ux, uz ), f.yaw ) * approach( 12, dt );
		f.speed = Math.max( 1.2, Math.min( f.speed, dl * 2.2 ) );
		const go = Math.min( dl, f.speed * dt ), y = f.y;
		f.x += ux * go; f.z += uz * go;
		f.y += ( air.ground( f.x, f.z ) + dl * 0.15 - f.y ) * approach( 6, dt );
		f.vx = ux * f.speed; f.vz = uz * f.speed; f.vy = ( f.y - y ) / dt;
		f.bank += ( 0 - f.bank ) * approach( 8, dt );
		f.gamma = 0;
		f.flapWant = 0.6;

	} else {

		const ahead = Math.hypot( tx - f.x, tz - f.z );
		f.steer( dt, tx, ty, tz, clamp( 4 + ahead * 0.6, 5, 16 ), R.t < 0.6 ? 2 : 1, 2.2, air.wind );

	}
	const ground = air.ground( f.x, f.z );
	if ( f.y < ground + 0.25 && dl >= CAPTURE ) f.y = ground + 0.25;
	const left = Math.hypot( R.lx - f.x, R.lz - f.z );
	f.flare = smooth( 3, 0.8, left ) * ( end ? 1 : 0.5 );
	f.legs = smooth( 2.5, 0.8, left );
	f.animate( dt );
	if ( left < 0.15 && near ) {

		// down, running on a few steps
		a.state = 'feed';
		R.vx = f.vx * 0.3; R.vz = f.vz * 0.3;
		R.yaw.x = f.yaw; R.yaw.v = 0;
		R.fold = 0;
		R.stop = 0;
		R.s = along( F.beach, f.x, f.z );
		f.ground( MODE.STAND );
		standing( a, air, 0 );

	}

}

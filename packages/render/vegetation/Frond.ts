/*!
 * Adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater),
 * src/world/vegetation/PlantGeometry.js (addFrond, addTube).
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import * as THREE from 'three/webgpu';
import type { CanopyBuilder } from './CanopyMesh.ts';
import { smooth } from './TreeMesh.ts';

// A pinnate frond's mesh, a curved rachis with a strip of leaflets off each side, and a stalk's.
//
// What a pinnate leaf is built from (a fern's fronds, packages/island/world/Fern.ts; a banana's,
// Banana.ts; a palm's to come), after tidewater's fronds (its code, adapted):
// - The rachis (`frondRachis`): `segs` steps of length / segs from the origin, each at the azimuth
//   turned by `twist` along it and at the elevation lowered by bend s^bendPow toward the tip, so it
//   rises and arches over.
// - The wings: on each side of it a grid `cross` cells wide, each row at the rachis's point s
//   reaching out by the leaflets' length there (`leafLen( s )`, at least `minWidth`) at
//   `leafAngle( s )` from the rachis, drooping by `droop( s )` below the frond's plane (one wing
//   lower than the other by `roll` s^2 toward the tip) and curling down by `curl` t^2 across it.
//   Normals from the grid, turned to the frond's upper side.
// - The leaflets are no geometry: the wing is a strip whose uv is ( s along the frond, t across the
//   wing from the rachis ), and the kind's material cuts them out of it by a mask on ( s, t ) and
//   the record's leaflet length.
// - The record (CanopyMesh.ts `CanopyBuilder`, tidewater's vertex layout): `veg` ( stemU, the share
//   along the leaf sBase + ( 1 - sBase ) s, the flutter weight t smooth( 0.05, 0.3, s ) flutter, the
//   frond's phase ), `mat` ( part, age, the leaflets' length, the frond's seed ), so the shape can be
//   compared with tidewater's own, value for value (tools/island/verify-plant-shapes.mjs).
// - The stalk (`addTube`, tidewater's tube for a banana's pseudostem): rings of `radial` sides
//   at the points of a polyline, each of `radius( f )` at the share f along it, framed by the
//   polyline's tangent and the up axis. Its record: uv ( -1 + 0.5 f, the share round it ), so a
//   material tells it from a wing by u < 0; `veg` ( 1, s0 + ( s1 - s0 ) f, 0, phase ); `mat`
//   ( part, age, W, seed ).
// - Determinism: no stream of its own; the kind draws the options.

const _up = new THREE.Vector3( 0, 1, 0 );
const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();

/** A frond: see the header. Angles in radians, lengths in metres. */
export interface FrondOptions {
	origin: THREE.Vector3;
	azimuth: number;
	elevation: number;
	bend: number;
	twist?: number;
	length: number;
	segs?: number;
	cross?: number;
	leafLen: ( s: number ) => number;
	leafAngle: ( s: number ) => number;
	droop: ( s: number ) => number;
	curl?: number;
	part: number;
	age?: number;
	seed?: number;
	phase?: number;
	flutter?: number;
	minWidth?: number;
	bendPow?: number;
	stemU?: number;
	roll?: number;
	sBase?: number;
}

/** The frond's rachis: its segs + 1 points from the origin to the tip. */
export function frondRachis( o: FrondOptions ): THREE.Vector3[] {

	const { origin, azimuth, elevation, bend, twist = 0, length, segs = 8, bendPow = 1.4 } = o;
	const pts: THREE.Vector3[] = [];
	const p = origin.clone();
	for ( let k = 0; k <= segs; k ++ ) {

		pts.push( p.clone() );
		const sm = ( k + 0.5 ) / segs;
		const el = elevation - bend * Math.pow( sm, bendPow );
		const az = azimuth + twist * sm;
		_v0.set( Math.cos( el ) * Math.cos( az ), Math.sin( el ), Math.cos( el ) * Math.sin( az ) );
		p.addScaledVector( _v0, length / segs );

	}
	return pts;

}

/** The frond's two wings into `b` (see the header). */
export function addFrond( b: CanopyBuilder, o: FrondOptions ): void {

	const {
		azimuth, segs = 8, cross = 2, leafLen, leafAngle, droop, curl = 0.2,
		part, age = 0, seed = 0, phase = 0, flutter = 1, minWidth = 0.035, stemU = 1, roll = 0, sBase = 0,
	} = o;
	const pts = frondRachis( o );

	const azPerp = new THREE.Vector3( - Math.sin( azimuth ), 0, Math.cos( azimuth ) );
	const T = new THREE.Vector3(), S = new THREE.Vector3(), Nup = new THREE.Vector3(), side = new THREE.Vector3(), ld = new THREE.Vector3();
	type Cell = { q: THREE.Vector3; s: number; t: number; Ll: number; nup: THREE.Vector3 };

	for ( const sigma of [ - 1, 1 ] ) {

		const grid: Cell[][] = [];
		for ( let k = 0; k <= segs; k ++ ) {

			const s = k / segs;
			T.subVectors( pts[ Math.min( segs, k + 1 ) ], pts[ Math.max( 0, k - 1 ) ] ).normalize();
			S.crossVectors( T, _up );
			if ( S.lengthSq() < 0.04 ) S.copy( azPerp );
			S.normalize();
			Nup.crossVectors( S, T ).normalize();
			const Ll = Math.max( leafLen( s ), minWidth );
			const al = leafAngle( s );
			// the frond rolls about its rachis toward the tip: one wing hangs lower than the other
			const be = droop( s ) + sigma * roll * s * s;
			side.copy( S ).multiplyScalar( sigma * Math.cos( be ) ).addScaledVector( Nup, - Math.sin( be ) );
			ld.copy( T ).multiplyScalar( Math.cos( al ) ).addScaledVector( side, Math.sin( al ) ).normalize();
			const row: Cell[] = [];
			for ( let j = 0; j <= cross; j ++ ) {

				const t = j / cross;
				const q = pts[ k ].clone().addScaledVector( ld, Ll * t ).addScaledVector( Nup, - Ll * curl * t * t );
				row.push( { q, s, t, Ll, nup: Nup.clone() } );

			}
			grid.push( row );

		}

		// normals from the grid, turned to the frond's upper side
		const idx: number[][] = [];
		for ( let k = 0; k <= segs; k ++ ) {

			const r: number[] = [];
			for ( let j = 0; j <= cross; j ++ ) {

				const g = grid[ k ][ j ];
				const ka = Math.max( 0, k - 1 ), kb = Math.min( segs, k + 1 );
				const ja = Math.max( 0, j - 1 ), jb = Math.min( cross, j + 1 );
				_v1.subVectors( grid[ kb ][ j ].q, grid[ ka ][ j ].q );
				_v2.subVectors( grid[ k ][ jb ].q, grid[ k ][ ja ].q );
				_v3.crossVectors( _v1, _v2 );
				if ( _v3.lengthSq() < 1e-12 ) _v3.copy( g.nup );
				_v3.normalize();
				if ( _v3.dot( g.nup ) < 0 ) _v3.negate();
				const fl = g.t * smooth( 0.05, 0.3, g.s ) * flutter;
				r.push( b.vertex( g.q, _v3, g.s, g.t, [ stemU, sBase + ( 1 - sBase ) * g.s, fl, phase ], [ part, age, g.Ll, seed ] ) );

			}
			idx.push( r );

		}

		for ( let k = 0; k < segs; k ++ ) {

			for ( let j = 0; j < cross; j ++ ) {

				const a = idx[ k ][ j ], bb = idx[ k + 1 ][ j ], c = idx[ k + 1 ][ j + 1 ], d = idx[ k ][ j + 1 ];
				if ( sigma > 0 ) b.quad( a, d, c, bb );
				else b.quad( a, bb, c, d );

			}

		}

	}

}

/** A stalk: see the header. Lengths in metres. */
export interface StalkOptions {
	radius: ( f: number ) => number;
	radial?: number;
	part: number;
	age?: number;
	seed?: number;
	phase?: number;
	s0?: number;
	s1?: number;
	W?: number;
}

/** A tube along the polyline `pts` into `b` (see the header). */
export function addTube( b: CanopyBuilder, pts: readonly THREE.Vector3[], o: StalkOptions ): void {

	const { radius, radial = 4, part, age = 0, seed = 0, phase = 0, s0 = 0, s1 = 0.5, W = 0.1 } = o;
	const start = b.count;
	const n = pts.length;
	const T = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3();
	for ( let i = 0; i < n; i ++ ) {

		T.subVectors( pts[ Math.min( n - 1, i + 1 ) ], pts[ Math.max( 0, i - 1 ) ] ).normalize();
		X.crossVectors( T, _up );
		if ( X.lengthSq() < 1e-4 ) X.set( 1, 0, 0 );
		X.normalize();
		Y.crossVectors( X, T ).normalize();
		const f = i / ( n - 1 );
		const r = radius( f );
		for ( let j = 0; j <= radial; j ++ ) {

			const a = ( j / radial ) * Math.PI * 2;
			_v1.copy( X ).multiplyScalar( Math.cos( a ) ).addScaledVector( Y, Math.sin( a ) );
			_v0.copy( pts[ i ] ).addScaledVector( _v1, r );
			b.vertex( _v0, _v1, - 1 + 0.5 * f, j / radial, [ 1, s0 + ( s1 - s0 ) * f, 0, phase ], [ part, age, W, seed ] );

		}

	}

	for ( let i = 0; i < n - 1; i ++ ) {

		for ( let j = 0; j < radial; j ++ ) {

			const a = start + i * ( radial + 1 ) + j, c = a + radial + 1;
			b.quad( a, a + 1, c + 1, c );

		}

	}

}

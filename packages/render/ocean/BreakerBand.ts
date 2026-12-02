/*!
 * Portions adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater).
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import type { ShoreField } from '../RenderTypes.ts';
import { sampleShore } from './ShoreWaveField.ts';
import { SURF } from './Surf.ts';

// The breaker band: the water's grid made dense where the beaches' waves break, as plain data.
//
// A breaking wave's face leans forward and curls over a few decimetres (Surf.ts `profile`: its
// face spans a quarter to a half of the wave's height), and the water's grid has a vertex every
// metre and a half to two and a half along the shore, which cuts the crest flat and cannot hold
// the face. tidewater draws its water on a mesh some 0.25 m apart near the eye and moves each
// vertex along the wave's cross-section, shoreward as well as up (its `shoreEvaluate`). Here the
// grid's cells where the surf can stand are split into sub-cells BAND.spacing apart, and the water
// moves their vertices so (Water.ts, ShoreWaves.ts `bandAt`); the rest of the grid keeps its cells.
//
// A cell is in the band where any of its corners or its centre lies on a beach (the coast field's
// beach share above BAND.beach) in water between nothing and BAND.depth deep, the depth from which
// the highest waves of the reference wind's surf grow in (three times the depth they break in,
// ShoreWaves.ts `surfAt`). The band is a function of the land: the same world builds the same band,
// and a new world reloads the page. A stronger wind's surf grows in a little farther out than the
// band reaches; there the water keeps the surface field's heights, as it does off the band.
//
// The grid's lines are warped (dense near the island), so a cell's width depends on its column
// alone and its depth on its row alone. Each column is split into as many parts as its width
// needs and each row likewise, so two band cells that share an edge split it alike and share its
// vertices. A cell outside the band that shares an edge with the band takes that edge's vertices
// too, in a fan round a vertex at its centre, so the band meets the rest of the grid with no
// T-junction: every seam is made of vertices both sides share, as the skirt's inner row is the
// grid's boundary (Water.ts).

/** The band's constants: `spacing` (m) between its vertices (tidewater's near water mesh's),
 * `beach` the beach share of the coast a cell needs, and `depth` (m) the deepest water it covers:
 * three times the depth the highest 2 % of the reference wind's waves break in (Surf.ts
 * `breaking`: ( A 3.556 / gamma )^0.8 for an amplitude A). */
export const BAND = {
	spacing: 0.25, beach: 0.02,
	depth: 3 * Math.pow( SURF.amplitude * SURF.top * 3.556 / SURF.gamma, 0.8 ),
} as const;

/** The fields that place the band: the shore's distance, the coast field's beach share and the
 * floor's height (the island's world data), and the still water's height (m). */
export interface BandFields { shore: ShoreField; beach: ShoreField; floor: ShoreField; waterLevel: number }

/**
 * The band over a square grid of n by n cells whose lines lie at `axis` (n + 1 coordinates, m, the
 * same along x and z; the grid's vertex ( i, j ) is j ( n + 1 ) + i): `cells` 1 for each cell
 * ( j n + i ) the band triangulates, the band's cells and those that meet it along an edge;
 * `corners` the grid's vertices that are corners of band cells; `build( base )` the triangles of
 * those cells (`index`, facing up as the grid's do) and the new vertices they take, numbered from
 * `base`: `vertices` their positions ( x, 0, z ) and `inBand` 1 for each one in the band (a fan's
 * centre is not).
 */
export function breakerBand( axis: number[], fields: BandFields ): { cells: Uint8Array; corners: number[]; build( base: number ): { index: number[]; vertices: Float32Array; inBand: Float32Array } } {

	const n = axis.length - 1, N = n + 1;
	const { shore, beach, floor, waterLevel } = fields;
	const wet = ( x: number, z: number ) => {

		const d = waterLevel - sampleShore( floor, x, z );
		return d > 0 && d < BAND.depth && sampleShore( beach, x, z ) > BAND.beach && sampleShore( shore, x, z ) > - 1;

	};
	const inBand = new Uint8Array( n * n );
	for ( let j = 0; j < n; j ++ ) for ( let i = 0; i < n; i ++ ) {

		const x0 = axis[ i ], x1 = axis[ i + 1 ], z0 = axis[ j ], z1 = axis[ j + 1 ];
		inBand[ j * n + i ] = wet( x0, z0 ) || wet( x1, z0 ) || wet( x0, z1 ) || wet( x1, z1 ) || wet( ( x0 + x1 ) / 2, ( z0 + z1 ) / 2 ) ? 1 : 0;

	}
	const parts = axis.slice( 0, n ).map( ( a, i ) => Math.max( 1, Math.ceil( ( axis[ i + 1 ] - a ) / BAND.spacing ) ) );
	const cells = new Uint8Array( n * n );
	const corners = new Set<number>();
	for ( let k = 0; k < n * n; k ++ ) if ( inBand[ k ] ) {

		const i = k % n, j = ( k - i ) / n;
		cells[ k ] = 1;
		for ( const c of [ j * N + i, j * N + i + 1, ( j + 1 ) * N + i, ( j + 1 ) * N + i + 1 ] ) corners.add( c );
		for ( const [ di, dj ] of [ [ - 1, 0 ], [ 1, 0 ], [ 0, - 1 ], [ 0, 1 ] ] ) {

			const ii = i + di, jj = j + dj;
			if ( ii >= 0 && ii < n && jj >= 0 && jj < n ) cells[ jj * n + ii ] = 1;

		}

	}

	const build = ( base: number ) => {

		const xyz: number[] = [], flags: number[] = [], index: number[] = [];
		const position = ( v: number ): [ number, number ] => v < base ? [ axis[ v % N ], axis[ Math.floor( v / N ) ] ] : [ xyz[ ( v - base ) * 3 ], xyz[ ( v - base ) * 3 + 2 ] ];
		const add = ( x: number, z: number, band: number ) => {

			xyz.push( x, 0, z );
			flags.push( band );
			return base + flags.length - 1;

		};
		// (facing up, as the grid's ( i, j ), ( i, j + 1 ), ( i + 1, j ) do)
		const triangle = ( p: number, q: number, w: number ) => {

			const [ px, pz ] = position( p ), [ qx, qz ] = position( q ), [ wx, wz ] = position( w );
			if ( ( qz - pz ) * ( wx - px ) - ( qx - px ) * ( wz - pz ) > 0 ) index.push( p, q, w ); else index.push( p, w, q );

		};
		// the inner vertices of the grid's edges that band cells split: from ( i, j ) toward + x
		// (key 2 v) or + z (key 2 v + 1)
		const edges = new Map<number, number[]>();
		const edge = ( i: number, j: number, alongZ: boolean ) => {

			const key = 2 * ( j * N + i ) + ( alongZ ? 1 : 0 );
			let points = edges.get( key );
			if ( ! points ) {

				const count = alongZ ? parts[ j ] : parts[ i ];
				points = [];
				for ( let s = 1; s < count; s ++ ) {

					const t = s / count;
					points.push( alongZ ? add( axis[ i ], axis[ j ] + ( axis[ j + 1 ] - axis[ j ] ) * t, 1 ) : add( axis[ i ] + ( axis[ i + 1 ] - axis[ i ] ) * t, axis[ j ], 1 ) );

				}
				edges.set( key, points );

			}
			return points;

		};
		for ( let k = 0; k < n * n; k ++ ) if ( inBand[ k ] ) {

			const i = k % n, j = ( k - i ) / n, kx = parts[ i ], kz = parts[ j ];
			const bottom = edge( i, j, false ), top = edge( i, j + 1, false ), left = edge( i, j, true ), right = edge( i + 1, j, true );
			const inner: number[] = [];
			for ( let t = 1; t < kz; t ++ ) for ( let s = 1; s < kx; s ++ ) {

				inner.push( add( axis[ i ] + ( axis[ i + 1 ] - axis[ i ] ) * s / kx, axis[ j ] + ( axis[ j + 1 ] - axis[ j ] ) * t / kz, 1 ) );

			}
			const node = ( s: number, t: number ) => {

				if ( t === 0 ) return s === 0 ? j * N + i : s === kx ? j * N + i + 1 : bottom[ s - 1 ];
				if ( t === kz ) return s === 0 ? ( j + 1 ) * N + i : s === kx ? ( j + 1 ) * N + i + 1 : top[ s - 1 ];
				if ( s === 0 ) return left[ t - 1 ];
				if ( s === kx ) return right[ t - 1 ];
				return inner[ ( t - 1 ) * ( kx - 1 ) + s - 1 ];

			};
			for ( let t = 0; t < kz; t ++ ) for ( let s = 0; s < kx; s ++ ) {

				const a = node( s, t ), b = node( s, t + 1 ), c = node( s + 1, t ), d = node( s + 1, t + 1 );
				index.push( a, b, c, c, b, d );

			}

		}
		// the cells round the band: a fan round their centre through their corners and the inner
		// vertices of the edges they share with the band
		for ( let k = 0; k < n * n; k ++ ) if ( cells[ k ] && ! inBand[ k ] ) {

			const i = k % n, j = ( k - i ) / n;
			const split = ( a: number, b: number, alongZ: boolean ) => edges.get( 2 * ( b * N + a ) + ( alongZ ? 1 : 0 ) ) ?? [];
			const ring = [
				j * N + i, ...split( i, j, false ),
				j * N + i + 1, ...split( i + 1, j, true ),
				( j + 1 ) * N + i + 1, ...split( i, j + 1, false ).slice().reverse(),
				( j + 1 ) * N + i, ...split( i, j, true ).slice().reverse(),
			];
			const centre = add( ( axis[ i ] + axis[ i + 1 ] ) / 2, ( axis[ j ] + axis[ j + 1 ] ) / 2, 0 );
			for ( let r = 0; r < ring.length; r ++ ) triangle( centre, ring[ r ], ring[ ( r + 1 ) % ring.length ] );

		}
		return { index, vertices: new Float32Array( xyz ), inBand: new Float32Array( flags ) };

	};
	return { cells, corners: [ ...corners ], build };

}

/*!
 * Portions adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater).
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import type { ShoreField } from '../RenderTypes.ts';
import { sampleShore, type SurfCoast } from './ShoreWaveField.ts';

// The breakers' stations: points every STATION.spacing along each beach's waterline, as plain data.
//
// The breakers (Breakers.ts) follow the waves' crests along transects that run out to sea from
// points on the waterline, a fixed spacing apart (tidewater's `buildStations`, its spacing and its
// smoothing). tidewater lays them along one stretch of its one beach, picked by hand; here they
// lie along every beach of the coast long enough to carry a breaker, found from the land's fields
// alone: the waterline is the shore's distance field's zero contour (marching squares over its
// texels), the beaches the stretches of it where the coast field's beach share passes
// STATION.beach, and a stretch shorter than STATION.shortest is left out. A waterline that closes
// on itself (an island's, an islet's) is split into stretches around the loop, so a beach that
// crosses the point its walk began at stays whole; a loop that is beach all round is one closed
// stretch, whose last station neighbours its first. Each stretch is resampled evenly, smoothed
// (the transects must not follow every wiggle of the waterline) and resampled at the spacing, with
// the normal toward the sea. So the stations' count goes with the
// beaches' length, and the table is a function of the land: the same world builds the same
// stations, and a new world reloads the page (the table's size is fixed for a load). The swell
// does not enter it: where a beach lies in the island's lee its waves arrive small, and its
// breakers fade with them (Breakers.ts), with no switch of their own.

/** The stations' constants: `spacing` (m) between stations along the waterline (tidewater's),
 * `beach` the beach share of the coast that a station needs, `shortest` (m) the shortest stretch
 * of beach that takes breakers, `step` (m) the even spacing the waterline is smoothed at and
 * `smoothing` the passes of the smoothing (tidewater's 30, over its 0.5 m steps). */
export const STATION = { spacing: 0.6, beach: 0.5, shortest: 12, step: 0.5, smoothing: 30 } as const;

/** The stations: `data` per station ( x, z, the normal's x and z toward the sea ); `runs` each
 * stretch's first station, count and whether it closes on itself (the lip spans neighbours within
 * a stretch only, and the last and the first of a closed one). */
export interface BreakerStations { data: Float32Array; count: number; runs: [ number, number, boolean ][]; spacing: number; length: number }

type Point = [ number, number ];
interface Line { points: Point[]; closed: boolean }

// The shore's zero contour, as polylines through its texels' centres (marching squares), each
// edge's crossing interpolated linearly, and whether each closes on itself. Saddles are split by
// the cell's mean.
function waterline( shore: ShoreField ): Line[] {

	const { nx, nz, data, x0, z0, cell } = shore;
	const at = ( i: number, j: number ) => data[ j * nx + i ];
	const point = ( edge: number ): Point => {

		const k = edge >> 1, i = k % nx, j = ( k - i ) / nx;
		const [ i2, j2 ] = edge & 1 ? [ i, j + 1 ] : [ i + 1, j ];
		const a = at( i, j ), b = at( i2, j2 ), t = a / ( a - b );
		return [ x0 + ( i + 0.5 + ( i2 - i ) * t ) * cell, z0 + ( j + 0.5 + ( j2 - j ) * t ) * cell ];

	};
	// each crossing's neighbours along the contour (at most two)
	const links = new Map<number, number[]>();
	const link = ( a: number, b: number ) => {

		for ( const [ p, q ] of [ [ a, b ], [ b, a ] ] ) {

			const list = links.get( p );
			if ( list ) list.push( q ); else links.set( p, [ q ] );

		}

	};
	for ( let j = 0; j < nz - 1; j ++ ) for ( let i = 0; i < nx - 1; i ++ ) {

		const v = [ at( i, j ), at( i + 1, j ), at( i + 1, j + 1 ), at( i, j + 1 ) ];
		// the cell's edges: bottom, right, top, left
		const edges = [ 2 * ( j * nx + i ), 2 * ( j * nx + i + 1 ) + 1, 2 * ( ( j + 1 ) * nx + i ), 2 * ( j * nx + i ) + 1 ];
		const cut = [ 0, 1, 2, 3 ].filter( ( e ) => ( v[ e ] > 0 ) !== ( v[ ( e + 1 ) % 4 ] > 0 ) );
		if ( cut.length === 2 ) link( edges[ cut[ 0 ] ], edges[ cut[ 1 ] ] );
		else if ( cut.length === 4 ) {

			// a saddle: the corners that agree with the mean stay joined
			const joined = ( v[ 0 ] + v[ 1 ] + v[ 2 ] + v[ 3 ] > 0 ) === ( v[ 0 ] > 0 );
			if ( joined ) { link( edges[ 0 ], edges[ 1 ] ); link( edges[ 2 ], edges[ 3 ] ); } else { link( edges[ 3 ], edges[ 0 ] ); link( edges[ 1 ], edges[ 2 ] ); }

		}

	}
	// walk each chain from an end (or anywhere on a loop), in the order the crossings were found
	const seen = new Set<number>(), lines: Line[] = [];
	const keys = [ ...links.keys() ].sort( ( a, b ) => a - b );
	const walk = ( start: number ) => {

		const line: Point[] = [];
		let previous = - 1, current = start;
		while ( current >= 0 && ! seen.has( current ) ) {

			seen.add( current );
			line.push( point( current ) );
			const next = ( links.get( current ) ?? [] ).find( ( n ) => n !== previous && ! seen.has( n ) );
			previous = current;
			current = next ?? - 1;

		}
		// (a loop's last crossing links back to its first)
		const closed = line.length > 2 && ( links.get( previous ) ?? [] ).includes( start );
		if ( line.length > 1 ) lines.push( { points: line, closed } );

	};
	for ( const k of keys ) if ( ! seen.has( k ) && links.get( k )!.length === 1 ) walk( k );
	for ( const k of keys ) if ( ! seen.has( k ) ) walk( k );
	return lines;

}

// A polyline resampled every `step` (m) of its length, its ends kept.
function resample( line: Point[], step: number ): Point[] {

	const out: Point[] = [ line[ 0 ] ];
	let carried = 0;
	for ( let k = 1; k < line.length; k ++ ) {

		const [ ax, az ] = line[ k - 1 ], [ bx, bz ] = line[ k ];
		const length = Math.hypot( bx - ax, bz - az );
		let at = step - carried;
		while ( at <= length ) {

			const t = at / length;
			out.push( [ ax + ( bx - ax ) * t, az + ( bz - az ) * t ] );
			at += step;

		}
		carried = length - ( at - step );

	}
	return out;

}

const lengthOf = ( line: Point[] ) => line.reduce( ( sum, p, k ) => k ? sum + Math.hypot( p[ 0 ] - line[ k - 1 ][ 0 ], p[ 1 ] - line[ k - 1 ][ 1 ] ) : 0, 0 );

// A loop resampled evenly around it, the closing segment included, at the step nearest `step` (m)
// that divides its length.
function resampleLoop( loop: Point[], step: number ): Point[] {

	const closed = [ ...loop, loop[ 0 ] ], length = lengthOf( closed );
	const count = Math.max( Math.round( length / step ), 1 );
	return resample( closed, length / count * ( 1 - 1e-9 ) ).slice( 0, count );

}

/** The breakers' stations along every beach of the coast (see the note at the top). */
export function breakerStations( shore: ShoreField, coast: SurfCoast ): BreakerStations {

	const out: number[] = [], runs: [ number, number, boolean ][] = [];
	let total = 0;
	for ( const line of waterline( shore ) ) {

		// the stretches of beach along it; around a loop, from a point off the beach, so that no
		// beach is cut where the walk began (none: the loop is one closed stretch)
		let even = line.closed ? resampleLoop( line.points, STATION.step ) : resample( line.points, STATION.step );
		const isBeach = even.map( ( p ) => sampleShore( coast.beach, p[ 0 ], p[ 1 ] ) >= STATION.beach );
		const off = isBeach.indexOf( false );
		const ring = line.closed && off < 0;
		if ( line.closed && off > 0 ) even = [ ...even.slice( off ), ...even.slice( 0, off ) ];
		let run: Point[] = [];
		const stretches: Point[][] = [];
		for ( const p of even ) {

			if ( sampleShore( coast.beach, p[ 0 ], p[ 1 ] ) >= STATION.beach ) run.push( p );
			else if ( run.length ) { stretches.push( run ); run = []; }

		}
		if ( run.length ) stretches.push( run );
		for ( const stretch of stretches ) {

			if ( lengthOf( stretch ) < STATION.shortest ) continue;
			// smoothed, its ends held (tidewater's [ 1, 2, 1 ] passes; a ring's neighbours wrap)
			const n = stretch.length;
			const near = ( k: number ) => ring ? ( k + n ) % n : Math.min( Math.max( k, 0 ), n - 1 );
			let smooth = stretch;
			for ( let pass = 0; pass < STATION.smoothing; pass ++ ) {

				smooth = smooth.map( ( p, k ) => ! ring && ( k === 0 || k === n - 1 ) ? p
					: [ ( smooth[ near( k - 1 ) ][ 0 ] + 2 * p[ 0 ] + smooth[ near( k + 1 ) ][ 0 ] ) / 4, ( smooth[ near( k - 1 ) ][ 1 ] + 2 * p[ 1 ] + smooth[ near( k + 1 ) ][ 1 ] ) / 4 ] );

			}
			const points = ring ? resampleLoop( smooth, STATION.spacing ) : resample( smooth, STATION.spacing );
			if ( points.length < ( ring ? 3 : 2 ) ) continue;
			const m = points.length;
			const around = ( k: number ) => ring ? ( k + m ) % m : Math.min( Math.max( k, 0 ), m - 1 );
			// the normals, toward the sea: the side the shore's distance grows on, taken over the stretch
			const normals = points.map( ( _, k ) => {

				const a = points[ around( k - 1 ) ], b = points[ around( k + 1 ) ];
				const tx = b[ 0 ] - a[ 0 ], tz = b[ 1 ] - a[ 1 ], l = Math.hypot( tx, tz ) || 1;
				return [ - tz / l, tx / l ];

			} );
			let seaward = 0;
			for ( let k = 0; k < points.length; k ++ ) {

				const [ x, z ] = points[ k ], [ nx, nz ] = normals[ k ];
				seaward += sampleShore( shore, x + nx * 2, z + nz * 2 ) - sampleShore( shore, x - nx * 2, z - nz * 2 );

			}
			const sign = seaward < 0 ? - 1 : 1;
			runs.push( [ out.length / 4, points.length, ring ] );
			for ( let k = 0; k < points.length; k ++ ) out.push( points[ k ][ 0 ], points[ k ][ 1 ], normals[ k ][ 0 ] * sign, normals[ k ][ 1 ] * sign );
			total += ring ? lengthOf( [ ...points, points[ 0 ] ] ) : ( points.length - 1 ) * STATION.spacing;

		}

	}
	return { data: new Float32Array( out ), count: out.length / 4, runs, spacing: STATION.spacing, length: total };

}

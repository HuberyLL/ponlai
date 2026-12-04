// The island's beaches: where its coast keeps sand, from the shelter the island gives from the swell.
//
// Sand stays where the waves are weak, so a beach is the sand a sheltered stretch of rock coast
// keeps, and an exposed coast is rock (docs/design/island.md, The coast).
// - The swell comes from one heading (IslandShape.ts `swellTurn`) and wraps round the island: its
//   energy is spread over the whole circle as cos^2( theta / 2 ) of the angle from that heading
//   (Longuet-Higgins, Cartwright and Smith's cos^2s( theta / 2 ) spreading at s = 1; the broad
//   spread stands for the waves the island bends round itself, so the shelter deepens all the way
//   to the middle of the lee). The rock coast is as exposed as the share of that energy whose way
//   to it from the open sea crosses no rock (`shelterBuild`, rays over the rock from the sea just
//   off it). The island's own body shades its lee; a cove's headlands shade the cove from the
//   waves that come in at a slant.
// - The sand builds out from the rock coast by the world's `build` (m) times the coast's shelter:
//   all of it where the exposure is under SHELTER[0], none over SHELTER[1]. The shelter is the
//   coast's, carried straight out to sea, as the sand the waves move along the coast settles where
//   they weaken: read where the sand ends instead, it would fall off a convex coast within a few
//   metres, as the waves bend back in. The sand's line is the rock coast's offset by that build,
//   so the sand fills a sheltered cove to a smooth line across it and swells the island's lee into
//   a salient, widest in the middle of the lee; each beach ends where the coast comes out of the
//   shelter, on a headland or the island's flank. An island has as many beaches as it has
//   sheltered stretches of coast: one, a few, or none.
// - The land is the rock with the sand added and rounded as the rock is (`addSand`). The sand lies
//   seaward of the rock coast, and the rock runs on under it (Terrain.ts).
// - An island drawn `bare` keeps no sand. One drawn `around`, a sand island, has sand all round:
//   AROUND of the build on the exposed coast, all of it in the lee.
// - Along the waterline, the beach's share comes from how far the sand stands out from the rock
//   there, and the sea cliff's from the beach's (`beachCoast`); Terrain.ts spreads them over the
//   land and the sea.
//
// Exact arithmetic only (+ - * /, square roots, floor; directions from LandLattice.ts `turn`), so
// every engine places the same beaches.

import { smoothstep } from '../../render/data.ts';
import { Field2D, roundCorners } from './Field2D.ts';
import { fill, ROUNDING, type Shape } from './IslandShape.ts';
import { LAND, LAND_N, LandLattice, turn } from './LandLattice.ts';

/** The coast along the waterline: a point every metre of its length (`x`, `z`), how far the sand
 * stands out from the rock there (m), and the beach's share and the sea cliff's (0 .. 1 each). */
export interface BeachCoast {
	x: Float32Array; z: Float32Array; build: Float32Array; beach: Float32Array; cliff: Float32Array;
}

type Distance = ( x: number, z: number ) => number;
export interface CoastBox { x0: number; z0: number; x1: number; z1: number }

// The swell's spread: its directions over the circle and how far a ray looks for rock (m; past the
// window's edge there is none). The exposures between
// which the sand goes from all of the build to none. The share of the build a sand island keeps on
// its exposed coast. The builds (m) over which the waterline goes from rock to beach. The step of
// the shelter's grid and its rays (m). The blur that takes the steps of the rays' directions out
// of the build (passes of [ 1, 2, 1 ] / 4).
const SHELTER = [ 0.22, 0.36 ] as const;
const SPREAD = { directions: 72, reach: 160 } as const;
const AROUND = 0.4;
const BEACH_BUILD = [ 0.6, 2.5 ] as const;
const GRID = 1, STEP = 0.5, BLUR = 3;
// The ring of the sea's nodes along the rock's waterline whose shelter is measured (m off the rock).
const RING = 1.5;
// The share of the beach from which its sand reaches the waterline (Terrain.ts lowers the sand
// under the sea below it).
const SAND = 0.15;
/** The beach's share from which its sand reaches the waterline (Terrain.ts lowers the sand under
 * the sea below it). */
export const SAND_SHARE = SAND;

// ------------------------------------------------------------------ the sand

/** The island with its sand: the rock (`shape.rock`) with the sand the shelter keeps added, for a
 * swell from `swell` (a unit vector toward where it comes from), a build of `build` m, and the
 * draw's `around` and `bare`. The new shape's `rockDist` is the rock's signed distance over the
 * window the sand can reach. */
export function addSand( shape: Shape, swell: readonly [ number, number ], build: number, around: boolean, bare: boolean ): Shape {

	const rock = shape.rock, C = LAND.cell, H = LAND.half;
	const r = ROUNDING, reach = build + r.close + r.open + 4;
	const w = rock.cells(), pad = Math.ceil( reach / C );
	const win = { i0: Math.max( 1, w.i0 - pad ), j0: Math.max( 1, w.j0 - pad ), i1: Math.min( LAND_N - 1, w.i1 + pad ), j1: Math.min( LAND_N - 1, w.j1 + pad ) };
	const rockDist = rock.signedDistance( win );
	if ( bare ) return { ...shape, land: rock, rockDist };

	// the sand: where the rock's distance is under the build the shelter allows
	const b = shelterBuild( rockDist, swell, build, around );
	const nx = win.i1 - win.i0, nz = win.j1 - win.j0;
	const sand = new Field2D( rockDist.x0, rockDist.z0, nx, nz, C );
	for ( let j = 0; j < nz; j ++ ) for ( let i = 0; i < nx; i ++ ) {

		const k = j * nx + i, x = rockDist.x0 + ( i + 0.5 ) * C, z = rockDist.z0 + ( j + 0.5 ) * C;
		sand.data[ k ] = rockDist.data[ k ] - b.sample( x, z );

	}
	// rounded as the rock is (the rock itself kept whole), and the lakes the sand closes filled
	const rounded = roundCorners( sand.signedDistance(), r.close, r.open ).data;
	const solid = new Uint8Array( nx * nz );
	for ( let k = 0; k < solid.length; k ++ ) solid[ k ] = rounded[ k ] < 0 || rockDist.data[ k ] < 0 ? 1 : 0;
	const border: number[] = [];
	for ( let i = 0; i < nx; i ++ ) border.push( i, ( nz - 1 ) * nx + i );
	for ( let j = 0; j < nz; j ++ ) border.push( j * nx, j * nx + nx - 1 );
	const sea = fill( nx, nz, border.filter( ( q ) => ! solid[ q ] ), ( q ) => ! solid[ q ] );
	const land = new LandLattice( rock.words.slice() );
	let r2 = shape.radius * shape.radius;
	for ( let q = 0; q < nx * nz; q ++ ) {

		if ( sea[ q ] ) continue;
		const i = q % nx + win.i0, j = Math.floor( q / nx ) + win.j0;
		land.set( i, j );
		const x = - H + ( i + 0.5 ) * C, z = - H + ( j + 0.5 ) * C;
		r2 = Math.max( r2, x * x + z * z );

	}
	return { ...shape, land, rockDist, radius: Math.sqrt( r2 ) };

}

// How far the sand may build out at each node of a GRID m grid over the rock's distance's window
// (m): the build times the shelter of the coast the node lies off, for the sea within reach of the
// coast; under the rock near the coast, the most of its neighbours nearer the sea, so a read near
// the coast does not mix in a node with none.
function shelterBuild( rockDist: Field2D, swell: readonly [ number, number ], build: number, around: boolean ): Field2D {

	const nx = Math.ceil( rockDist.nx * rockDist.cell / GRID ), nz = Math.ceil( rockDist.nz * rockDist.cell / GRID );
	const x0 = rockDist.x0, z0 = rockDist.z0;
	const d = new Float32Array( nx * nz ), rockAt = new Uint8Array( nx * nz );
	for ( let j = 0; j < nz; j ++ ) for ( let i = 0; i < nx; i ++ ) {

		const k = j * nx + i;
		d[ k ] = rockDist.sample( x0 + ( i + 0.5 ) * GRID, z0 + ( j + 0.5 ) * GRID );
		rockAt[ k ] = d[ k ] < 0 ? 1 : 0;

	}
	// the spread's directions (toward where each part of the swell comes from) and their weights
	const S = SPREAD.directions, dirs: number[] = [], weights: number[] = [];
	let total = 0;
	for ( let s = 0; s < S; s ++ ) {

		const [ c, n ] = turn( s / S );
		const ex = swell[ 0 ] * c - swell[ 1 ] * n, ez = swell[ 0 ] * n + swell[ 1 ] * c;
		// cos^2( theta / 2 )
		dirs.push( ex, ez ); weights.push( ( 1 + c ) / 2 ); total += ( 1 + c ) / 2;

	}
	const out = new Field2D( x0, z0, nx, nz, GRID ), set = new Uint8Array( nx * nz );
	// the shelter of the coast: on the sea's nodes along the rock's waterline
	for ( let j = 0; j < nz; j ++ ) for ( let i = 0; i < nx; i ++ ) {

		const k = j * nx + i;
		if ( d[ k ] <= 0 || d[ k ] > RING ) continue;
		set[ k ] = 1;
		const px = x0 + ( i + 0.5 ) * GRID, pz = z0 + ( j + 0.5 ) * GRID;
		let open = 0;
		for ( let s = 0; s < S; s ++ ) {

			const ex = dirs[ 2 * s ], ez = dirs[ 2 * s + 1 ];
			let clear = true;
			for ( let t = STEP; t <= SPREAD.reach; t += STEP ) {

				const ci = Math.floor( ( px + ex * t - x0 ) / GRID ), cj = Math.floor( ( pz + ez * t - z0 ) / GRID );
				if ( ci < 0 || cj < 0 || ci >= nx || cj >= nz ) break;
				if ( rockAt[ cj * nx + ci ] ) { clear = false; break; }

			}
			if ( clear ) open += weights[ s ];

		}
		const shelter = 1 - smoothstep( SHELTER[ 0 ], SHELTER[ 1 ], open / total );
		out.data[ k ] = build * ( around ? AROUND + ( 1 - AROUND ) * shelter : shelter );

	}
	// carried out to sea from the coast, past the sand's reach by the blur's: each node the mean of
	// its neighbours nearer the coast, the nodes taken in the order of their distance
	const band = build + 2 + BLUR + 1, order: number[] = [];
	for ( let k = 0; k < nx * nz; k ++ ) if ( d[ k ] > RING && d[ k ] <= band ) order.push( k );
	order.sort( ( p, q ) => d[ p ] - d[ q ] || p - q );
	for ( const k of order ) {

		const i = k % nx, j = ( k - i ) / nx;
		let sum = 0, count = 0;
		for ( let dj = - 1; dj <= 1; dj ++ ) for ( let di = - 1; di <= 1; di ++ ) {

			const ii = i + di, jj = j + dj, q = jj * nx + ii;
			if ( ii < 0 || jj < 0 || ii >= nx || jj >= nz || ! set[ q ] || d[ q ] >= d[ k ] ) continue;
			sum += out.data[ q ]; count ++;

		}
		if ( count > 0 ) { out.data[ k ] = sum / count; set[ k ] = 1; }

	}
	// under the rock, as far in as the blur reaches: the most of its neighbours nearer the sea
	let grown = out.data;
	for ( let pass = 0; pass <= BLUR; pass ++ ) {

		const v = grown;
		grown = v.slice();
		for ( let j = 1; j < nz - 1; j ++ ) for ( let i = 1; i < nx - 1; i ++ ) {

			const k = j * nx + i;
			if ( rockAt[ k ] && v[ k ] === 0 ) grown[ k ] = Math.max( v[ k - 1 ], v[ k + 1 ], v[ k - nx ], v[ k + nx ] );

		}

	}
	// blurred, so the sand's line carries no step where a ray's direction passes a headland
	let a = grown, t = new Float32Array( nx * nz );
	for ( let pass = 0; pass < BLUR; pass ++ ) {

		for ( let j = 0; j < nz; j ++ ) for ( let i = 0; i < nx; i ++ ) {

			const k = j * nx + i;
			t[ k ] = ( a[ i > 0 ? k - 1 : k ] + 2 * a[ k ] + a[ i < nx - 1 ? k + 1 : k ] ) / 4;

		}
		for ( let j = 0; j < nz; j ++ ) for ( let i = 0; i < nx; i ++ ) {

			const k = j * nx + i;
			a[ k ] = ( t[ j > 0 ? k - nx : k ] + 2 * t[ k ] + t[ j < nz - 1 ? k + nx : k ] ) / 4;

		}

	}
	out.data = a;
	return out;

}

// ------------------------------------------------------------------ the waterline

// The longest closed line of the distance's zero contour over the box, as points ( x, z, x, z, .. ):
// marching squares on a 1 m grid, each edge's crossing interpolated, a saddle split by its mean.
function waterline( dist: Distance, box: CoastBox ): number[] {

	const x0 = Math.floor( box.x0 ), z0 = Math.floor( box.z0 ), nx = Math.ceil( box.x1 ) - x0 + 1, nz = Math.ceil( box.z1 ) - z0 + 1;
	const v = new Float32Array( nx * nz );
	for ( let j = 0; j < nz; j ++ ) for ( let i = 0; i < nx; i ++ ) v[ j * nx + i ] = dist( x0 + i, z0 + j );
	// an edge: twice its lower node's index, plus one when it runs along z
	const links = new Map<number, number[]>();
	const link = ( a: number, b: number ) => {

		( links.get( a ) ?? links.set( a, [] ).get( a ) as number[] ).push( b );
		( links.get( b ) ?? links.set( b, [] ).get( b ) as number[] ).push( a );

	};
	for ( let j = 0; j < nz - 1; j ++ ) for ( let i = 0; i < nx - 1; i ++ ) {

		const k = j * nx + i, c = [ v[ k ], v[ k + 1 ], v[ k + nx + 1 ], v[ k + nx ] ];
		const edges = [ 2 * k, 2 * ( k + 1 ) + 1, 2 * ( k + nx ), 2 * k + 1 ];
		const cut: number[] = [];
		for ( let e = 0; e < 4; e ++ ) if ( ( c[ e ] > 0 ) !== ( c[ ( e + 1 ) % 4 ] > 0 ) ) cut.push( e );
		if ( cut.length === 2 ) link( edges[ cut[ 0 ] ], edges[ cut[ 1 ] ] );
		else if ( cut.length === 4 ) {

			if ( ( c[ 0 ] + c[ 1 ] + c[ 2 ] + c[ 3 ] > 0 ) === ( c[ 0 ] > 0 ) ) { link( edges[ 0 ], edges[ 1 ] ); link( edges[ 2 ], edges[ 3 ] ); } else { link( edges[ 3 ], edges[ 0 ] ); link( edges[ 1 ], edges[ 2 ] ); }

		}

	}
	const point = ( edge: number, out: number[] ) => {

		const k = edge >> 1, i = k % nx, j = ( k - i ) / nx, k2 = edge & 1 ? k + nx : k + 1;
		const t = v[ k ] / ( v[ k ] - v[ k2 ] );
		out.push( x0 + i + ( edge & 1 ? 0 : t ), z0 + j + ( edge & 1 ? t : 0 ) );

	};
	const seen = new Set<number>();
	let best: number[] = [];
	for ( const first of [ ...links.keys() ].sort( ( a, b ) => a - b ) ) {

		if ( seen.has( first ) ) continue;
		const line: number[] = [];
		let previous = - 1, current = first;
		while ( current >= 0 && ! seen.has( current ) ) {

			seen.add( current );
			point( current, line );
			const next = ( links.get( current ) as number[] ).find( ( n ) => n !== previous && ! seen.has( n ) );
			previous = current;
			current = next ?? - 1;

		}
		if ( line.length > best.length ) best = line;

	}
	return best;

}

// A closed line resampled at the even step nearest 1 m.
function resample( line: number[] ): { x: Float32Array; z: Float32Array } {

	const n = line.length / 2;
	let length = 0;
	for ( let k = 0; k < n; k ++ ) {

		const q = ( k + 1 ) % n, ex = line[ 2 * q ] - line[ 2 * k ], ez = line[ 2 * q + 1 ] - line[ 2 * k + 1 ];
		length += Math.sqrt( ex * ex + ez * ez );

	}
	const count = Math.max( 8, Math.round( length ) ), step = length / count;
	const x = new Float32Array( count ), z = new Float32Array( count );
	let at = 0, m = 0;
	for ( let k = 0; k < n && m < count; k ++ ) {

		const q = ( k + 1 ) % n, ax = line[ 2 * k ], az = line[ 2 * k + 1 ], ex = line[ 2 * q ] - ax, ez = line[ 2 * q + 1 ] - az;
		const l = Math.sqrt( ex * ex + ez * ez );
		while ( m < count && m * step <= at + l ) { const t = l > 0 ? ( m * step - at ) / l : 0; x[ m ] = ax + ex * t; z[ m ] = az + ez * t; m ++; }
		at += l;

	}
	for ( ; m < count; m ++ ) { x[ m ] = line[ 0 ]; z[ m ] = line[ 1 ]; }
	return { x, z };

}

/** The coast along the waterline of the land's distance `dist` within `box`, from the rock's signed
 * distance `rockDist` (the sand's build at a waterline point is the rock's distance there). */
export function beachCoast( dist: Distance, box: CoastBox, rockDist: Field2D ): BeachCoast {

	const { x, z } = resample( waterline( dist, box ) ), n = x.length;
	const coast: BeachCoast = { x, z, build: new Float32Array( n ), beach: new Float32Array( n ), cliff: new Float32Array( n ) };
	for ( let k = 0; k < n; k ++ ) {

		const b = rockDist.contains( x[ k ], z[ k ] ) ? Math.max( 0, rockDist.sample( x[ k ], z[ k ] ) ) : 0;
		coast.build[ k ] = b;
		coast.beach[ k ] = smoothstep( BEACH_BUILD[ 0 ], BEACH_BUILD[ 1 ], b );
		// (the cliff ends where the sand reaches the waterline: its wall stands on the waterline,
		// where the sand would lie behind it)
		coast.cliff[ k ] = 1 - smoothstep( 0, SAND, coast.beach[ k ] );

	}
	return coast;

}

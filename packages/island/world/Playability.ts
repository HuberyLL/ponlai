// The world's island for a seed and a size, checked for play (`generateIsland`).
//
// A candidate is an island drawn by IslandShape.ts with its coast's kinds (CoastField.ts). It is
// played on if it passes every check in `CHECKS` (docs/design/island.md, Playability):
// - flat: the largest connected stretch of plateau (the land beyond the coast's band, Heights.ts
//   `bandWidth`) holds at least `flatShare` of the land (by size);
// - level: under any house's footprint (an 8 m square) on the plateau the ground rises and falls by
//   at most `level` m;
// - one land: the land is one piece;
// - no narrows: at most `narrow` of the land lies outside the land opened by a disc of `neck` m
//   radius (necks and spits too narrow to use);
// - a beach: at least one stretch of coast `beachLength` m long whose beach weight is over 0.6 and
//   which is at least `beachWidth` m wide;
// - mixed coast: no kind holds more than `dominant` of the coast, and at least two hold `second`;
// - it fits: every land cell within LAND_RADIUS of the world's centre.
// A candidate that fails gives way to the next, drawn from a hash of the seed and its number, up
// to `TRIES`; if none passes, the one that passed the most checks (the earliest among equals) is
// played, so a seed and a size always make one world.
// The checks read the height map on a 0.5 m grid from the land lattice's own distance, which is
// within a few centimetres of the chunks' finer one: they judge the land, not single vertices.

import { Field2D } from './Field2D.ts';
import { hash3i } from '../../render/data.ts';
import type { LandLattice } from './LandLattice.ts';
import { drawIsland, drawShape, fill, LAND_RADIUS, WORLD_SIZES, type Shape, type WorldSize } from './IslandShape.ts';
import { buildCoastField, coastSample, drawCoast, sampleCoast, type CoastDraw, type CoastField } from './CoastField.ts';
import { bandWidth, landTop } from './Heights.ts';

// The flat share is set by size: the coast's band is as wide on every size (Heights.ts), so it takes
// a larger share of a smaller island's land (its share goes as one over the square root of the area).
export const CHECKS = {
	flatShare: { small: 0.12, medium: 0.18, large: 0.22 } as Record<WorldSize, number>,
	level: 0.1, neck: 6, narrow: 0.05, beachLength: 30, beachWidth: 8, dominant: 0.8, second: 0.1,
};
/** The most candidates a seed draws. */
export const TRIES = 16;
// the house's footprint the level check reads (m), the grid's cell (m)
const HOUSE = 8, GRID = 0.5;

/** What the checks measured on a candidate. */
export interface Playability {
	flatShare: number; // the largest plateau stretch's share of the land
	level: number; // the most the ground rises and falls under a house on the plateau (m)
	pieces: number; // the land's pieces
	narrow: number; // the land's share outside the opening
	beach: number; // the longest beach stretch (m)
	shares: [ number, number, number ]; // the coast's shares of cliff, beach and grass bank
	radius: number; // the farthest land cell from the centre (m)
	passed: number; // how many of the seven checks passed
	pass: boolean;
}

export interface Island {
	seed: number;
	size: WorldSize;
	// which candidate was played (0: the seed's own) and the candidates' seeds tried
	candidate: number;
	tries: number;
	land: LandLattice;
	shape: Shape;
	coastDraw: CoastDraw;
	coast: CoastField;
	checks: Playability;
}

/** A candidate's seed: the world's own first, then hashes of it and the candidate's number. */
export const candidateSeed = ( seed: number, k: number ) => k === 0 ? seed : ( hash3i( seed, k, 4241 ) * 4294967296 ) | 0;

/** One candidate: its island, its coast and what the checks measured. */
export function candidate( seed: number, size: WorldSize ): Omit<Island, 'seed' | 'candidate' | 'tries' | 'size'> {

	const shape = drawIsland( drawShape( seed, WORLD_SIZES[ size ].area ), WORLD_SIZES[ size ].area );
	const coastDraw = drawCoast( seed );
	const coast = buildCoastField( shape.land, coastDraw );
	return { land: shape.land, shape, coastDraw, coast, checks: measure( shape, coast, size ) };

}

/** The island of a seed and a size: the first candidate that passes every check. */
export function generateIsland( seed: number, size: WorldSize ): Island {

	let best: Island | null = null;
	for ( let k = 0; k < TRIES; k ++ ) {

		const c = candidate( candidateSeed( seed, k ), size );
		const island: Island = { seed, size, candidate: k, tries: k + 1, ...c };
		if ( c.checks.pass ) return island;
		if ( ! best || c.checks.passed > best.checks.passed ) best = island;

	}
	( best as Island ).tries = TRIES;
	return best as Island;

}

// ------------------------------------------------------------------ the checks

/** The grid the checks read and the largest stretch of plateau on it (for tools/island/top-view.mjs). */
export interface PlayMaps { x0: number; z0: number; nx: number; nz: number; cell: number; flat: Uint8Array }

/** The checks' measures of an island and its coast; with `maps`, the grid and the flat stretch. */
export function measure( shape: Shape, coast: CoastField, size: WorldSize, maps?: Partial<PlayMaps> ): Playability {

	const C = CHECKS, land = shape.land;
	const box = land.bounds(), pad = 6;
	const x0 = Math.floor( ( box.xMin - pad ) / GRID ) * GRID, z0 = Math.floor( ( box.zMin - pad ) / GRID ) * GRID;
	const nx = Math.ceil( ( box.xMax + pad - x0 ) / GRID ), nz = Math.ceil( ( box.zMax + pad - z0 ) / GRID );
	const w = land.cells();
	const dist = land.signedDistance( { i0: Math.max( 0, w.i0 - 40 ), j0: Math.max( 0, w.j0 - 40 ), i1: w.i1 + 40, j1: w.j1 + 40 } );
	const n = nx * nz, d = new Float32Array( n ), h = new Float32Array( n ), plateau = new Uint8Array( n );
	const ring: number[] = [];
	const s = coastSample();
	let cliff = 0, beach = 0, bank = 0, landCells = 0;
	for ( let j = 0; j < nz; j ++ ) for ( let i = 0; i < nx; i ++ ) {

		const k = j * nx + i, x = x0 + ( i + 0.5 ) * GRID, z = z0 + ( j + 0.5 ) * GRID;
		const dd = dist.sample( x, z );
		sampleCoast( coast, x, z, s );
		// (the level check reads the plateau alone: the sea's cells hold the sea's level)
		d[ k ] = dd; h[ k ] = dd <= 0 ? landTop( - dd, s, x, z ) : 0;
		if ( dd < 0 ) {

			landCells ++;
			if ( - dd >= bandWidth( s ) ) plateau[ k ] = 1;
			if ( dd > - 1 ) {

				ring.push( k );
				cliff += s.cliff; beach += s.beach; bank += s.bank;

			}

		}

	}

	// flat: the largest 4-connected stretch of plateau
	const seen = new Uint8Array( n );
	let largest = 0, flat: Uint8Array = new Uint8Array( 0 );
	for ( let k = 0; k < n; k ++ ) if ( plateau[ k ] && ! seen[ k ] ) {

		const part = fill( nx, nz, [ k ], ( q ) => plateau[ q ] === 1 );
		let count = 0;
		for ( let q = 0; q < n; q ++ ) if ( part[ q ] ) { count ++; seen[ q ] = 1; }
		if ( count > largest ) { largest = count; flat = part; }

	}
	if ( maps ) Object.assign( maps, { x0, z0, nx, nz, cell: GRID, flat } );
	const flatShare = largest / Math.max( 1, landCells );

	// level: the range of the height under every house-sized window wholly on the plateau
	const r = Math.round( HOUSE / GRID );
	const hi = slide( h, nx, nz, r, Math.max ), lo = slide( h, nx, nz, r, Math.min );
	const on = slide( Float32Array.from( plateau ), nx, nz, r, Math.min );
	let level = 0;
	for ( let k = 0; k < n; k ++ ) if ( on[ k ] === 1 ) level = Math.max( level, hi[ k ] - lo[ k ] );

	// one land
	const landSeen = new Uint8Array( n );
	let pieces = 0;
	for ( let k = 0; k < n; k ++ ) if ( d[ k ] < 0 && ! landSeen[ k ] ) {

		pieces ++;
		const part = fill( nx, nz, [ k ], ( q ) => d[ q ] < 0 );
		for ( let q = 0; q < n; q ++ ) if ( part[ q ] ) landSeen[ q ] = 1;

	}

	// narrows: the land opened by a disc of the neck's radius
	const core = new Field2D( x0, z0, nx, nz, GRID );
	for ( let k = 0; k < n; k ++ ) core.data[ k ] = d[ k ] <= - C.neck ? - 1 : 1;
	const fromCore = core.signedDistance().data;
	let opened = 0;
	for ( let k = 0; k < n; k ++ ) if ( d[ k ] < 0 && fromCore[ k ] <= C.neck ) opened ++;
	const narrow = 1 - opened / Math.max( 1, landCells );

	// a beach: the longest stretch of the coast's ring with a beach weight over 0.6 and wide enough
	const onBeach = new Uint8Array( n );
	for ( const k of ring ) {

		const x = x0 + ( k % nx + 0.5 ) * GRID, z = z0 + ( Math.floor( k / nx ) + 0.5 ) * GRID;
		sampleCoast( coast, x, z, s );
		if ( s.beach > 0.6 && s.beachWidth >= C.beachWidth ) onBeach[ k ] = 1;

	}
	let longest = 0;
	const beachSeen = new Uint8Array( n );
	for ( const k of ring ) if ( onBeach[ k ] && ! beachSeen[ k ] ) {

		const part = fill8( nx, nz, k, ( q ) => onBeach[ q ] === 1 );
		for ( const q of part ) beachSeen[ q ] = 1;
		// the ring is about 1 m wide: its cells' area is its length
		longest = Math.max( longest, part.length * GRID * GRID );

	}

	const total = Math.max( 1e-9, cliff + beach + bank );
	const shares: [ number, number, number ] = [ cliff / total, beach / total, bank / total ];
	const sorted = [ ...shares ].sort( ( a, b ) => b - a );
	const results = [
		flatShare >= C.flatShare[ size ],
		level <= C.level,
		pieces === 1,
		narrow <= C.narrow,
		longest >= C.beachLength,
		sorted[ 0 ] <= C.dominant && sorted[ 1 ] >= C.second,
		shape.radius <= LAND_RADIUS,
	];
	const passed = results.filter( Boolean ).length;
	return { flatShare, level, pieces, narrow, beach: longest, shares, radius: shape.radius, passed, pass: passed === results.length };

}

// The sliding maximum or minimum over a square of side r cells (the window's corner at the cell),
// rows then columns; past the grid's edge the window is cut.
function slide( v: Float32Array, nx: number, nz: number, r: number, op: ( a: number, b: number ) => number ): Float32Array {

	const a = new Float32Array( v.length ), b = new Float32Array( v.length );
	for ( let j = 0; j < nz; j ++ ) for ( let i = 0; i < nx; i ++ ) {

		let m = v[ j * nx + i ];
		for ( let t = 1; t < r && i + t < nx; t ++ ) m = op( m, v[ j * nx + i + t ] );
		a[ j * nx + i ] = m;

	}
	for ( let j = 0; j < nz; j ++ ) for ( let i = 0; i < nx; i ++ ) {

		let m = a[ j * nx + i ];
		for ( let t = 1; t < r && j + t < nz; t ++ ) m = op( m, a[ ( j + t ) * nx + i ] );
		b[ j * nx + i ] = m;

	}
	return b;

}

// The 8-connected cells reachable from a cell through cells where pass( q ).
function fill8( nx: number, nz: number, start: number, pass: ( q: number ) => boolean ): number[] {

	const out = [ start ], seen = new Set( out );
	for ( let t = 0; t < out.length; t ++ ) {

		const q = out[ t ], i = q % nx, j = ( q - i ) / nx;
		for ( let dj = - 1; dj <= 1; dj ++ ) for ( let di = - 1; di <= 1; di ++ ) {

			const ii = i + di, jj = j + dj, p = jj * nx + ii;
			if ( ii < 0 || jj < 0 || ii >= nx || jj >= nz || seen.has( p ) || ! pass( p ) ) continue;
			seen.add( p ); out.push( p );

		}

	}
	return out;

}

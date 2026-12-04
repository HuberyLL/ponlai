// The world's island for a seed and a size, checked for play (`generateIsland`).
//
// A candidate is an island drawn by IslandShape.ts with its terrain (Terrain.ts). It is played on
// if it passes every check in `CHECKS` (docs/design/island.md, Playability):
// - flat: the largest connected stretch of plateau (the land the coast's band has not lowered)
//   holds at least `flatShare` of the rock's area, the world size's (by size), less the rock the
//   bank behind a beach takes past a sea cliff's band (Terrain.ts `CLIFF_BAND`, weighted by the
//   beach's share of the coast there). The bank is wider than a cliff's band, so a beach would
//   otherwise count against the shape: an island with sand all round keeps about half the plateau
//   of the same shape with rock all round;
// - level: under any house's footprint (an 8 m square) on the plateau the ground rises and falls by
//   at most `level` m;
// - one land: the land is one piece;
// - no narrows: at most `narrow` of the land lies outside the land opened by a disc of `neck` m
//   radius (necks and spits too narrow to use);
// - it fits: every land cell within LAND_RADIUS of the world's centre.
// The coast needs no check: its beaches are the sand its low-energy coast keeps, and rock round the
// rest (Beach.ts). The checks read the land with its sand.
// A candidate that fails gives way to the next, drawn from a hash of the seed and its number, up
// to `TRIES`; if none passes, the one that passed the most checks (the earliest among equals) is
// played, so a seed and a size always make one world.
// The checks read the height map on a 0.5 m grid from the land lattice's own distance, which is
// within a few centimetres of the chunks' finer one: they judge the land, not single vertices.

import { Field2D } from './Field2D.ts';
import { hash3i } from '../../render/data.ts';
import type { LandLattice } from './LandLattice.ts';
import { fill, LAND_RADIUS, type Shape, type WorldSize } from './IslandShape.ts';
import { buildTerrain, CLIFF_BAND, drawTerrain, landDistance, terrainAt, terrainSample, terrainShape, withSand, type TerrainGrids } from './Terrain.ts';

// The flat share is set by size: the coast's band is as wide on every size (Terrain.ts), so it takes
// a larger share of a smaller island's land (its share goes as one over the square root of the area).
// `rolled` is how far under the plateau's own level (m) the ground counts as the coast's band.
export const CHECKS = {
	flatShare: { small: 0.5, medium: 0.6, large: 0.65 } as Record<WorldSize, number>,
	level: 0.1, neck: 6, narrow: 0.05, rolled: 0.02,
};
/** The most candidates a seed draws. */
export const TRIES = 16;
// the house's footprint the level check reads (m), the grid's cell (m)
const HOUSE = 8, GRID = 0.5;

/** What the checks measured on a candidate. */
export interface Playability {
	flatShare: number; // the largest plateau stretch's share of the rock's area
	level: number; // the most the ground rises and falls under a house on the plateau (m)
	pieces: number; // the land's pieces
	narrow: number; // the land's share outside the opening
	radius: number; // the farthest land cell from the centre (m)
	passed: number; // how many of the five checks passed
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
	// the land lattice's own signed distance (m), continued past the lattice, and the terrain's
	// rasters built from it
	dist: ( x: number, z: number ) => number;
	terrain: TerrainGrids;
	checks: Playability;
}

/** A candidate's seed: the world's own first, then hashes of it and the candidate's number. */
export const candidateSeed = ( seed: number, k: number ) => k === 0 ? seed : ( hash3i( seed, k, 4241 ) * 4294967296 ) | 0;

/** One candidate: its island, its terrain and what the checks measured. */
export function candidate( seed: number, size: WorldSize ): Omit<Island, 'seed' | 'candidate' | 'tries' | 'size'> {

	const { shape, dist, terrain } = islandTerrain( seed, terrainShape( seed, size ) );
	return { land: shape.land, shape, dist, terrain, checks: measure( shape, terrain, size ) };

}

/** A candidate's island from its rock: the terrain's draw (`supply` overriding its draw of the sand
 * supply), the sand it keeps, the land's distance and the terrain's rasters. */
export function islandTerrain( seed: number, rock: Shape, supply?: number ): { shape: Shape; dist: ( x: number, z: number ) => number; terrain: TerrainGrids } {

	const draw = drawTerrain( seed, rock, supply ), shape = withSand( rock, draw ), dist = landDistance( shape.land );
	return { shape, dist, terrain: buildTerrain( shape, draw, dist ) };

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

/** The checks' measures of an island and its terrain. */
export function measure( shape: Shape, terrain: TerrainGrids, size: WorldSize ): Playability {

	const C = CHECKS, land = shape.land;
	const box = land.bounds(), pad = 6;
	const x0 = Math.floor( ( box.xMin - pad ) / GRID ) * GRID, z0 = Math.floor( ( box.zMin - pad ) / GRID ) * GRID;
	const nx = Math.ceil( ( box.xMax + pad - x0 ) / GRID ), nz = Math.ceil( ( box.zMax + pad - z0 ) / GRID );
	const w = land.cells();
	const dist = land.signedDistance( { i0: Math.max( 0, w.i0 - 40 ), j0: Math.max( 0, w.j0 - 40 ), i1: w.i1 + 40, j1: w.j1 + 40 } );
	const n = nx * nz, d = new Float32Array( n ), h = new Float32Array( n ), plateau = new Uint8Array( n );
	const s = terrainSample(), rock = shape.rockDist;
	let landCells = 0, bank = 0;
	for ( let j = 0; j < nz; j ++ ) for ( let i = 0; i < nx; i ++ ) {

		const k = j * nx + i, x = x0 + ( i + 0.5 ) * GRID, z = z0 + ( j + 0.5 ) * GRID;
		const dd = dist.sample( x, z );
		d[ k ] = dd;
		if ( dd >= 0 ) continue;
		// (the level check reads the plateau alone: the sea's cells hold the sea's level)
		landCells ++;
		h[ k ] = terrainAt( terrain, dd, x, z, s ).height;
		if ( h[ k ] >= s.plateau - C.rolled ) plateau[ k ] = 1;
		// (the rock a beach's bank takes past a sea cliff's band, by the beach's share of the coast)
		else if ( rock && rock.contains( x, z ) && rock.sample( x, z ) < - CLIFF_BAND ) bank += s.beach;

	}

	// flat: the largest 4-connected stretch of plateau
	const seen = new Uint8Array( n );
	let largest = 0;
	for ( let k = 0; k < n; k ++ ) if ( plateau[ k ] && ! seen[ k ] ) {

		const part = fill( nx, nz, [ k ], ( q ) => plateau[ q ] === 1 );
		let count = 0;
		for ( let q = 0; q < n; q ++ ) if ( part[ q ] ) { count ++; seen[ q ] = 1; }
		if ( count > largest ) largest = count;

	}
	// (of the rock's area, the world size's, less the bank behind its beaches: the sand adds land,
	// but no plateau, and the bank it leans on is the coast's band, not the shape's)
	const flatShare = largest / ( shape.area / ( GRID * GRID ) - bank );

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

	const results = [
		flatShare >= C.flatShare[ size ],
		level <= C.level,
		pieces === 1,
		narrow <= C.narrow,
		shape.radius <= LAND_RADIUS,
	];
	const passed = results.filter( Boolean ).length;
	return { flatShare, level, pieces, narrow, radius: shape.radius, passed, pass: passed === results.length };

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

// The world's island for a seed and a size, checked for play (`generateIsland`).
//
// A candidate is an island drawn by IslandShape.ts with its terrain (Terrain.ts), at the land's area
// whose flat land is the size's (`WORLD_SIZES`): the flat land is the largest connected stretch of
// plateau, the land the coast's band has not lowered. The band takes the land's edge, a few metres
// wide on a cliff and wider behind a beach, so its area goes as the coast's length, as the square
// root of the land's area: flat = land - k sqrt( land ). The candidate is drawn at the land's area
// that gives the size's flat land for a k (FIT.k to start), its flat land measured, k fitted to
// that, and drawn again until the flat land is within FIT.within of the size's, at most FIT.draws
// times (a shape scaled is the same shape, so k changes little: most islands take two draws, a
// few three, which adds about a quarter of a second to a world's generation).
// It is played on if it passes every check in `CHECKS` (docs/design/island.md, Playability):
// - level: under any house's footprint (an 8 m square) on the plateau the ground rises and falls by
//   at most `level` m;
// - one land: the land is one piece;
// - no narrows: at most `narrow` of the land lies outside the land opened by a disc of `neck` m
//   radius (necks and spits too narrow to use);
// - it fits: every land cell within LAND_RADIUS of the world's centre;
// - deep: some land lies `deep` m in from the coast (Terrain.ts `inlandDepth`), where a grove and a
//   stand of pines can stand off the coast's walk (things/bamboo/Groves.ts GROVES `narrow`,
//   things/pine/Place.ts PINES `wide`), so the island holds the timber and bamboo the game needs; a ring of land
//   round a lagoon can be narrower;
// - one walk: the ground people walk on (WorldShapes.ts `walkableAt`) is one piece, but for pieces
//   under `scrap` m^2 (a few cells of sand at the swash's edge or between a cliff's rim and a beach,
//   which navigation meshes drop as Recast's minimum region area does, about 6 m^2 by its demo's
//   default): the beach, its bank and the island's top are one walk, so nothing on the land is out
//   of the islanders' reach.
// The coast needs no check: an island has at most one beach, a single stretch by construction, and
// rock round the rest (Beach.ts).
// A candidate that fails gives way to the next, drawn from a hash of the seed and its number, up
// to `TRIES`; if none passes, the one that passed the most checks (the earliest among equals) is
// played, so a seed and a size always make one world.
// The checks read the height map on a 0.5 m grid from the land lattice's own distance, which is
// within a few centimetres of the chunks' finer one: they judge the land, not single vertices.

import { Field2D } from './Field2D.ts';
import { hash3i } from '../../render/data.ts';
import type { LandLattice } from './LandLattice.ts';
import { fill, LAND_RADIUS, WORLD_SIZES, type Shape, type WorldSize } from './IslandShape.ts';
import { walkableAt } from './WorldShapes.ts';
import { buildTerrain, drawTerrain, FLAT_ROLL, landDistance, terrainAt, terrainSample, terrainShape, terrainShapeOf, type TerrainGrids } from './Terrain.ts';

// `rolled` is how far under the plateau's own level (m) the ground counts as the coast's band.
export const CHECKS = { level: 0.1, neck: 6, narrow: 0.05, deep: 8, rolled: FLAT_ROLL, scrap: 4 };
// The flat land's fit (see the header): k's first value (m, about the mean over many islands; a
// beach all round about doubles it), how near the size's the flat land is kept (a share) and the
// most draws.
const FIT = { k: 13, within: 0.01, draws: 4 } as const;
/** The most candidates a seed draws. */
export const TRIES = 16;
// the house's footprint the level check reads (m), the grid's cell (m)
const HOUSE = 8, GRID = 0.5;
// How far inland the walk is judged cell by cell (m): past the coast's band and its rasters' blur
// (Terrain.ts INLAND, 17 m) the ground is the plateau, whose swell rises at a few hundredths.
const WALK_INLAND = 20;

/** What the checks measured on a candidate. */
export interface Playability {
	flat: number; // the flat land's area: the largest plateau stretch's (m^2)
	level: number; // the most the ground rises and falls under a house on the plateau (m)
	pieces: number; // the land's pieces
	narrow: number; // the land's share outside the opening
	deep: number; // how far in from the coast the land's deepest point lies (m)
	radius: number; // the farthest land cell from the centre (m)
	walks: number; // the pieces of walkable ground of `scrap` m^2 or more
	passed: number; // how many of the six checks passed
	pass: boolean;
}

export interface Island {
	seed: number;
	size: WorldSize;
	// which candidate was played (0: the seed's own) and the candidates' seeds tried
	candidate: number;
	tries: number;
	// how many times the candidate played was drawn to fit its flat land
	draws: number;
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

/** One candidate: its island, drawn until its flat land is the size's, its terrain and what the
 * checks measured. */
export function candidate( seed: number, size: WorldSize ): Omit<Island, 'seed' | 'candidate' | 'tries' | 'size'> {

	const target = WORLD_SIZES[ size ].flat;
	let k: number = FIT.k;
	for ( let draw = 1; ; draw ++ ) {

		// the land's area whose flat land is the target for this k: the root of r r - k r = target
		const r = ( k + Math.sqrt( k * k + 4 * target ) ) / 2, area = r * r;
		const shape = terrainShape( seed, area ), dist = landDistance( shape.land );
		const terrain = buildTerrain( terrainShapeOf( shape ), drawTerrain( seed, shape ), dist );
		// (the walk is judged on the draw played alone, the costliest check: the fit reads the flat land)
		const checks = measure( shape, terrain );
		if ( Math.abs( checks.flat - target ) <= FIT.within * target || draw === FIT.draws ) return { land: shape.land, shape, dist, terrain, checks: judge( { ...checks, walks: walksOf( shape, terrain ) } ), draws: draw };
		k = ( area - checks.flat ) / r;

	}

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

/** The checks' measures of an island and its terrain but the walk's (`walksOf`). */
export function measure( shape: Shape, terrain: TerrainGrids ): Omit<Playability, 'walks' | 'passed' | 'pass'> {

	const C = CHECKS, land = shape.land;
	const box = land.bounds(), pad = 6;
	const x0 = Math.floor( ( box.xMin - pad ) / GRID ) * GRID, z0 = Math.floor( ( box.zMin - pad ) / GRID ) * GRID;
	const nx = Math.ceil( ( box.xMax + pad - x0 ) / GRID ), nz = Math.ceil( ( box.zMax + pad - z0 ) / GRID );
	const w = land.cells();
	const dist = land.signedDistance( { i0: Math.max( 0, w.i0 - 40 ), j0: Math.max( 0, w.j0 - 40 ), i1: w.i1 + 40, j1: w.j1 + 40 } );
	const n = nx * nz, d = new Float32Array( n ), h = new Float32Array( n ), plateau = new Uint8Array( n );
	const s = terrainSample();
	let landCells = 0;
	for ( let j = 0; j < nz; j ++ ) for ( let i = 0; i < nx; i ++ ) {

		const k = j * nx + i, x = x0 + ( i + 0.5 ) * GRID, z = z0 + ( j + 0.5 ) * GRID;
		const dd = dist.sample( x, z );
		d[ k ] = dd;
		if ( dd >= 0 ) continue;
		// (the level check reads the plateau alone: the sea's cells hold the sea's level)
		landCells ++;
		h[ k ] = terrainAt( terrain, dd, x, z, s ).height;
		if ( h[ k ] >= s.plateau - C.rolled ) plateau[ k ] = 1;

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
	const flat = largest * GRID * GRID;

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

	// deep: the land's deepest point, on the terrain's rasters (Terrain.ts `inlandDepth`)
	let deep = 0;
	for ( const v of terrain.near ) deep = Math.max( deep, - v );

	return { flat, level, pieces, narrow, deep, radius: shape.radius };

}

/** The pieces of ground people walk on (WorldShapes.ts `walkableAt`) of `scrap` m^2 or more, on the
 * checks' grid, judged on the lattice's own distance and the terrain. */
export function walksOf( shape: Shape, terrain: TerrainGrids ): number {

	const land = shape.land, box = land.bounds(), pad = 6;
	const x0 = Math.floor( ( box.xMin - pad ) / GRID ) * GRID, z0 = Math.floor( ( box.zMin - pad ) / GRID ) * GRID;
	const nx = Math.ceil( ( box.xMax + pad - x0 ) / GRID ), nz = Math.ceil( ( box.zMax + pad - z0 ) / GRID );
	const w = land.cells();
	const dist = land.signedDistance( { i0: Math.max( 0, w.i0 - 40 ), j0: Math.max( 0, w.j0 - 40 ), i1: w.i1 + 40, j1: w.j1 + 40 } );
	const ground = { dist: ( x: number, z: number ) => dist.sample( x, z ), terrain };
	const n = nx * nz, walk = new Uint8Array( n );
	for ( let j = 0; j < nz; j ++ ) for ( let i = 0; i < nx; i ++ ) {

		const x = x0 + ( i + 0.5 ) * GRID, z = z0 + ( j + 0.5 ) * GRID, d = dist.sample( x, z );
		if ( d < - WALK_INLAND || d < 0 && walkableAt( ground, x, z ) ) walk[ j * nx + i ] = 1;

	}
	const seen = new Uint8Array( n );
	let walks = 0;
	for ( let k = 0; k < n; k ++ ) if ( walk[ k ] && ! seen[ k ] ) {

		const part = fill( nx, nz, [ k ], ( q ) => walk[ q ] === 1 );
		let count = 0;
		for ( let q = 0; q < n; q ++ ) if ( part[ q ] ) { count ++; seen[ q ] = 1; }
		if ( count * GRID * GRID >= CHECKS.scrap ) walks ++;

	}
	return walks;

}

/** Which checks the measures pass. */
export function judge( m: Omit<Playability, 'passed' | 'pass'> ): Playability {

	const C = CHECKS;
	const results = [
		m.level <= C.level,
		m.pieces === 1,
		m.narrow <= C.narrow,
		m.radius <= LAND_RADIUS,
		m.deep >= C.deep,
		m.walks === 1,
	];
	const passed = results.filter( Boolean ).length;
	return { ...m, passed, pass: passed === results.length };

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

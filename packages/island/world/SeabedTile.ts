// The ground's meshes: near tiles on world-anchored 16 m cells and one far mesh round them.
//
// The ground's meshes: a near tile for every world-anchored 16 m cell with land near or floor with
// detail (near the land or above DETAIL_DEPTH, `floorCells`), and one far mesh on the far grid's 4 m
// lattice round them (Bathymetry.ts). A tile is the ground's heightfield, the land's included: its
// triangles split between the land's material (`landGround`; GroundMesh.ts `groundMesh` builds
// them with the island's attributes) and the sea floor's (the tile's `sea` index), on the same
// lattice points, so the two meet without a seam. A tile is a function of its cell, the land
// within LAND_REACH (plus the contact shade's 1.5 m) of it and the world's grids alone: its lattice
// is anchored to the world, its normals are differences of the floor function rather than of its
// own triangles, so two tiles compute their shared border vertices alike, bit for bit.

import { farHeight, DETAIL_DEPTH, FAR_HALF, FAR_N, FLOOR_STEP, OPEN_LATTICE, openSeaBeds, seabedBeds, seabedFloor, type FarGrid } from './Bathymetry.ts';
import { shelfCeiling } from './Heights.ts';
import { LAND_REACH, type Footprint } from './WorldShapes.ts';
import { LAND, type LandLattice } from './LandLattice.ts';
import { contactVisibilitySampler, type SolidBounds } from './SkyOcclusion.ts';

/** How far the ground's point ( x, y, z ) lies over the land's edge (m): over the shallows' ceiling
 * (Heights.ts `shelfCeiling`) the ground takes the land's material, under it the sea floor's.
 * `y` is the height as the meshes store it (float32), so every mesh cuts the lattice alike
 * (`cutGround`). */
export const landGround = ( fp: Footprint ) => ( x: number, y: number, z: number ): number => y - shelfCeiling( fp.dist( x, z ) );

/** A point where the land's edge crosses a lattice edge: on the edge from lattice point `a` to `b`
 * (a before b in row order, which is world order: z, then x), `t` of the way. */
export interface GroundCut { a: number; b: number; t: number }

/**
 * The ground's triangles over a row-major lattice of `nx` points a row, cut along the land's edge
 * (the line where `over`, `landGround` at each point, crosses 0): the cells `cell( i, k )` keeps,
 * two triangles each, split by the diagonal from ( i + 1, k ) to ( i, k + 1 ), as the open sea's
 * lattice is (`buildFarFloor`); a
 * triangle the edge crosses becomes a triangle on one side and two on the other. Indices below the
 * lattice's point count are lattice points; index `points + c` is `cuts[ c ]`. A cut's `t` comes from
 * its two points' `over` alone, in world order, so two lattices sharing an edge cut it alike, bit
 * for bit (`cutPoint`, `cutValues`). `landCells` holds each land triangle's cell, k ( nx - 1 ) + i.
 */
export function cutGround( over: ArrayLike<number>, nx: number, nz: number, cell: ( i: number, k: number ) => boolean ): { land: number[]; landCells: number[]; sea: number[]; cuts: GroundCut[] } {

	const points = nx * nz, land: number[] = [], landCells: number[] = [], sea: number[] = [], cuts: GroundCut[] = [];
	let at = 0;
	const seen = new Map<number, number>();
	const cut = ( p: number, q: number ) => {

		const a = Math.min( p, q ), b = Math.max( p, q ), key = a * points + b;
		let c = seen.get( key );
		if ( c === undefined ) {

			seen.set( key, c = points + cuts.length );
			cuts.push( { a, b, t: over[ a ] / ( over[ a ] - over[ b ] ) } );

		}
		return c;

	};
	const triangle = ( p: number, q: number, r: number ) => {

		const sp = over[ p ] > 0, sq = over[ q ] > 0, sr = over[ r ] > 0;
		if ( sp === sq && sq === sr ) {

			if ( sp ) { land.push( p, q, r ); landCells.push( at ); } else sea.push( p, q, r );
			return;

		}
		// the odd corner first, the winding kept
		const [ o, u, v ] = sp !== sq && sp !== sr ? [ p, q, r ] : sq !== sp && sq !== sr ? [ q, r, p ] : [ r, p, q ];
		const cu = cut( o, u ), cv = cut( o, v );
		if ( over[ o ] > 0 ) {

			land.push( o, cu, cv ); landCells.push( at );
			sea.push( cu, u, v, cu, v, cv );

		} else {

			sea.push( o, cu, cv );
			land.push( cu, u, v, cu, v, cv ); landCells.push( at, at );

		}

	};
	for ( let k = 0; k < nz - 1; k ++ ) for ( let i = 0; i < nx - 1; i ++ ) {

		if ( ! cell( i, k ) ) continue;
		const a = k * nx + i;
		at = k * ( nx - 1 ) + i;
		triangle( a, a + nx, a + 1 );
		triangle( a + 1, a + nx, a + nx + 1 );

	}
	return { land, landCells, sea, cuts };

}

/** A cut's position from its lattice points' positions (x, y, z each), as every mesh computes it. */
export function cutPoint( positions: ArrayLike<number>, { a, b, t }: GroundCut, out: Float32Array, o: number ): void {

	for ( let c = 0; c < 3; c ++ ) out[ o + c ] = positions[ a * 3 + c ] + t * ( positions[ b * 3 + c ] - positions[ a * 3 + c ] );

}

/** Vertex `v`'s `size` values in `arr`, interpolated along cut `c` from its lattice points'. */
export function cutValues( arr: Float32Array, size: number, { a, b, t }: GroundCut, v: number ): void {

	for ( let s = 0; s < size; s ++ ) arr[ v * size + s ] = arr[ a * size + s ] + t * ( arr[ b * size + s ] - arr[ a * size + s ] );

}

/** Vertex `v`'s normal in `normals`, interpolated along cut `c` and normalised: a tile and the
 * island's ground give a cut point the same normal. */
export function cutNormal( normals: Float32Array, c: GroundCut, v: number ): void {

	cutValues( normals, 3, c, v );
	const l = Math.hypot( normals[ v * 3 ], normals[ v * 3 + 1 ], normals[ v * 3 + 2 ] );
	for ( let s = 0; s < 3; s ++ ) normals[ v * 3 + s ] /= l;

}

export const SEABED_TILE = 16;
// The sea floor's albedo, so that what the ambient probes (AmbientProbes.ts) and the ground bounce
// (BounceGround.ts) see of it is the floor the eye sees:
// - `sand`, the clean sand's mean as it lies under the water: a clean coral sand, a reef's
//   carbonate sand (GroundLook.ts `floorSand`; the beaches' sand is the same sand, its `beachSand`);
// - `gain`, the gain the seagrass (BounceGround.ts) and the silt on the submerged stones
//   (TerrainMaterial.ts) take.
// It lives here because GroundLook.ts imports three and the probes are built in the chunk workers.
export const FLOOR_ALBEDO = { sand: [ 0.566, 0.447, 0.327 ], gain: 0.194 } as const;
// vertices along a tile's side
export const TILE_SIDE = SEABED_TILE / FLOOR_STEP + 1;
// A cell gets a tile (and a chunk exists, Chunks.ts) when land lies this close to it (m):
// LAND_REACH, and 2 m for the footprint's rounded corners and raster; or when its floor has detail
// (`floorCells`). Elsewhere the floor is the far grid's, which the far floor draws.
export const TILE_REACH = LAND_REACH + 2;

export interface FloorTile {
	ci: number; cj: number;
	// TILE_SIDE x TILE_SIDE lattice points, row by row (z, then x), then the points where the land's
	// edge cuts the lattice's edges (`cutGround`); every array below has a value for each
	positions: Float32Array;
	normals: Float32Array;
	// contact visibility of the island and stones
	ao: Float32Array;
	// seagrass cover and pale-sand share (seabedBeds)
	bed: Float32Array;
	// the hard ground's share and its kind, and the reef there with its growth's noise (seabedBeds):
	// GROUND_SIZE to a vertex
	ground: Float32Array;
	// the triangles that take the sea floor's material: the lattice's cut along the land's edge
	// (`cutGround`)
	sea: Uint32Array;
}
/** The numbers a vertex of the floor carries in `ground`. */
export const GROUND_SIZE = 4;

/** The normal of a heightfield from its slopes, by central differences 2 * FLOOR_STEP wide. */
export function normalOf( out: Float32Array, o: number, west: number, east: number, south: number, north: number ): void {

	const nx = ( west - east ) / ( 2 * FLOOR_STEP ), nz = ( south - north ) / ( 2 * FLOOR_STEP );
	const l = Math.hypot( nx, 1, nz );
	out[ o ] = nx / l; out[ o + 1 ] = 1 / l; out[ o + 2 ] = nz / l;

}

/**
 * The near tile of cell ( ci, cj ): the floor over x in [ 16 ci, 16 ci + 16 ], z likewise, on the
 * world's 0.5 m lattice (shared with the neighbours on the borders), with its contact shade from
 * `solids` (those that shade the floor: the island and its stones).
 */
export function buildFloorTile( ci: number, cj: number, fp: Footprint, solids: readonly SolidBounds[] ): FloorTile {

	const n = TILE_SIDE, step = FLOOR_STEP;
	const x0 = ci * SEABED_TILE, z0 = cj * SEABED_TILE;
	// the floor's heights with one point of apron round the tile, for the border normals
	const floor = seabedFloor( fp ), beds = seabedBeds( fp );
	const m = n + 2, h = new Float64Array( m * m );
	for ( let j = 0; j < m; j ++ ) for ( let i = 0; i < m; i ++ ) h[ j * m + i ] = floor( x0 + ( i - 1 ) * step, z0 + ( j - 1 ) * step );

	const positions = new Float32Array( n * n * 3 ), normals = new Float32Array( n * n * 3 );
	const ao = new Float32Array( n * n ), bed = new Float32Array( n * n * 2 ), ground = new Float32Array( n * n * GROUND_SIZE );
	// only the solids within the contact radius of the tile can shade it
	const radius = 1.5;
	const near = solids.filter( ( s ) => s.min[ 0 ] < x0 + SEABED_TILE + radius && s.max[ 0 ] > x0 - radius
		&& s.min[ 2 ] < z0 + SEABED_TILE + radius && s.max[ 2 ] > z0 - radius );
	const contact = contactVisibilitySampler( near, undefined, { radius } );
	for ( let j = 0; j < n; j ++ ) for ( let i = 0; i < n; i ++ ) {

		const v = j * n + i, k = ( j + 1 ) * m + i + 1;
		const x = x0 + i * step, z = z0 + j * step;
		positions[ v * 3 ] = x; positions[ v * 3 + 1 ] = h[ k ]; positions[ v * 3 + 2 ] = z;
		normalOf( normals, v * 3, h[ k - 1 ], h[ k + 1 ], h[ k - m ], h[ k + m ] );
		ao[ v ] = near.length ? contact( x, positions[ v * 3 + 1 ], z, normals[ v * 3 ], normals[ v * 3 + 1 ], normals[ v * 3 + 2 ] ) : 1;
		// (from the stored height, as the far floor's: the two meet at the same bits)
		const [ grass, pale, hard, kind, reef, growth ] = beds( x, z, positions[ v * 3 + 1 ] );
		bed[ v * 2 ] = grass; bed[ v * 2 + 1 ] = pale;
		ground.set( [ hard, kind, reef, growth ], v * GROUND_SIZE );

	}
	// the sea floor's part of the lattice, cut along the land's edge: the cut points follow the
	// lattice points, their values interpolated along their edges
	const onLand = landGround( fp ), over = new Float64Array( n * n );
	for ( let v = 0; v < n * n; v ++ ) over[ v ] = onLand( positions[ v * 3 ], positions[ v * 3 + 1 ], positions[ v * 3 + 2 ] );
	const { sea, cuts } = cutGround( over, n, n, () => true );
	const total = n * n + cuts.length;
	const grow = ( a: Float32Array, k: number ) => { const out = new Float32Array( total * k ); out.set( a ); return out; };
	const P = grow( positions, 3 ), N = grow( normals, 3 ), A = grow( ao, 1 ), B = grow( bed, 2 ), G = grow( ground, GROUND_SIZE );
	cuts.forEach( ( c, k ) => {

		const v = n * n + k;
		cutPoint( positions, c, P, v * 3 );
		cutNormal( N, c, v );
		cutValues( A, 1, c, v ); cutValues( B, 2, c, v ); cutValues( G, GROUND_SIZE, c, v );

	} );
	return { ci, cj, positions: P, normals: N, ao: A, bed: B, ground: G, sea: new Uint32Array( sea ) };

}

// a cell's key in a set of cells, which sorts in rows ( cj, then ci ) by `inRows`
const cellKey = ( ci: number, cj: number ) => ( ci + 1024 ) * 2048 + cj + 1024;
const inRows = ( cells: Set<number> ): [ number, number ][] => [ ...cells ].sort( ( a, b ) => ( a % 2048 ) - ( b % 2048 ) || a - b ).map( ( k ) => [ Math.floor( k / 2048 ) - 1024, k % 2048 - 1024 ] );

/**
 * The cells ( ci, cj ) with floor detail, in row order: every 16 m cell with land within TILE_REACH
 * (`nearLandCells`), and every cell whose far floor rises above DETAIL_DEPTH at a node of the far
 * grid within a lattice cell of it (so a cell without a tile lies a lattice cell from any floor
 * that high, where a tile's floor is the far grid's, Bathymetry.ts `seabedFloor`). The far floor
 * leaves them out; each gets a near tile and is a chunk (Chunks.ts).
 */
export function floorCells( land: LandLattice, grid: FarGrid ): [ number, number ][] {

	const cells = new Set( nearLandCells( land ).map( ( [ ci, cj ] ) => cellKey( ci, cj ) ) );
	const per = SEABED_TILE / OPEN_LATTICE, c0 = - FAR_HALF / SEABED_TILE, c1 = FAR_HALF / SEABED_TILE;
	const node = ( i: number ) => Math.min( FAR_N - 1, Math.max( 0, i ) );
	for ( let cj = c0; cj < c1; cj ++ ) for ( let ci = c0; ci < c1; ci ++ ) {

		const i0 = ( ci - c0 ) * per - 1, j0 = ( cj - c0 ) * per - 1;
		let high = false;
		for ( let j = j0; j <= j0 + per + 2 && ! high; j ++ ) for ( let i = i0; i <= i0 + per + 2 && ! high; i ++ ) high = grid.data[ node( j ) * FAR_N + node( i ) ] > - DETAIL_DEPTH;
		if ( high ) cells.add( cellKey( ci, cj ) );

	}
	return inRows( cells );

}

/** The cells ( ci, cj ) with land within TILE_REACH, in row order. */
export function nearLandCells( land: LandLattice ): [ number, number ][] {

	const w = land.cells(), cell = LAND.cell, X0 = - LAND.half;
	const S = SEABED_TILE, R = TILE_REACH;
	const near = new Set<number>();
	const key = cellKey;
	for ( let j = w.j0; j < w.j1; j ++ ) for ( let i = w.i0; i < w.i1; i ++ ) {

		if ( ! land.has( i, j ) ) continue;
		// the land cell's square, and the tiles whose square lies within the reach of it
		const x0 = X0 + i * cell, z0 = X0 + j * cell, x1 = x0 + cell, z1 = z0 + cell;
		for ( let cj = Math.floor( ( z0 - R ) / S ); cj <= Math.floor( ( z1 + R ) / S ); cj ++ ) {

			const dz = Math.max( cj * S - z1, 0, z0 - ( cj + 1 ) * S );
			for ( let ci = Math.floor( ( x0 - R ) / S ); ci <= Math.floor( ( x1 + R ) / S ); ci ++ ) {

				const dx = Math.max( ci * S - x1, 0, x0 - ( ci + 1 ) * S );
				if ( dx * dx + dz * dz <= R * R ) near.add( key( ci, cj ) );

			}

		}

	}
	return inRows( near );

}

export interface FarFloor {
	positions: Float32Array;
	normals: Float32Array;
	bed: Float32Array;
	// the lattice's cells but those under near tiles
	indices: Uint32Array;
}


/**
 * The far floor: the far grid's lattice over the land lattice and 128 m round it, its cells in
 * the 16 m cells `near` (`floorCells`) left out: the near tiles meet it there at the same
 * heights.
 */
export function buildFarFloor( near: readonly [ number, number ][], grid: FarGrid ): FarFloor {

	const h = farHeight( grid );
	const L = OPEN_LATTICE, X0 = - FAR_HALF, n = 2 * FAR_HALF / L;
	const positions = new Float32Array( ( n + 1 ) * ( n + 1 ) * 3 ), normals = new Float32Array( positions.length );
	const bed = new Float32Array( ( n + 1 ) * ( n + 1 ) * 2 );
	for ( let j = 0; j <= n; j ++ ) for ( let i = 0; i <= n; i ++ ) {

		const v = j * ( n + 1 ) + i, x = X0 + i * L, z = X0 + j * L;
		positions[ v * 3 ] = x; positions[ v * 3 + 1 ] = h( x, z ); positions[ v * 3 + 2 ] = z;
		// by the same differences as a tile's, so a tile and the far floor shade the nodes they
		// share alike
		normalOf( normals, v * 3, h( x - FLOOR_STEP, z ), h( x + FLOOR_STEP, z ), h( x, z - FLOOR_STEP ), h( x, z + FLOOR_STEP ) );
		const [ grass, pale ] = openSeaBeds( x, z, positions[ v * 3 + 1 ] );
		bed[ v * 2 ] = grass; bed[ v * 2 + 1 ] = pale;

	}
	const covered = new Set( near.map( ( [ ci, cj ] ) => `${ ci },${ cj }` ) );
	const indices: number[] = [];
	for ( let j = 0; j < n; j ++ ) for ( let i = 0; i < n; i ++ ) {

		const ci = Math.floor( ( X0 + i * L ) / SEABED_TILE ), cj = Math.floor( ( X0 + j * L ) / SEABED_TILE );
		if ( covered.has( `${ ci },${ cj }` ) ) continue;
		const a = j * ( n + 1 ) + i;
		indices.push( a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2 );

	}
	return { positions, normals, bed, indices: new Uint32Array( indices ) };

}

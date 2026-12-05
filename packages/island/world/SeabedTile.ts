// The sea floor's meshes: near tiles on world-anchored 16 m cells and one far mesh round them.
//
// The sea floor's meshes: a near tile for every world-anchored 16 m cell of floor with detail (near
// the land or above DETAIL_DEPTH, `floorCells`; but those under the land), and one far mesh on the
// far grid's 4 m lattice round them (Bathymetry.ts). A tile is a function of its cell, the land
// within LAND_REACH (plus the contact shade's 1.5 m) of it and the world's grids alone: its lattice is anchored to the world, its normals are differences of the floor function
// rather than of its own triangles, so two tiles compute their shared border vertices alike, bit
// for bit.

import { farHeight, DETAIL_DEPTH, FAR_HALF, FAR_N, FLOOR_STEP, OPEN_LATTICE, openSeaBeds, seabedBeds, seabedFloor, type FarGrid } from './Bathymetry.ts';
import { LAND_REACH, type Footprint } from './WorldShapes.ts';
import { LAND, type LandLattice } from './LandLattice.ts';
import { contactVisibilitySampler, type SolidBounds } from './SkyOcclusion.ts';

export const SEABED_TILE = 16;
// The sea floor's albedo, so that what the ambient probes (AmbientProbes.ts) and the ground bounce
// (BounceGround.ts) see of it is the floor the eye sees:
// - `sand`, the clean sand's mean as it lies under the water: a clean coral sand, a reef's
//   carbonate sand (SeabedLook.ts `floorSand`; the beaches' sand is the same sand, BeachSand.ts);
// - `gain`, the gain the seagrass (BounceGround.ts) and the silt on the submerged stones
//   (TerrainMaterial.ts) take.
// It lives here because SeabedLook.ts imports three and the probes are built in the chunk workers.
export const FLOOR_ALBEDO = { sand: [ 0.566, 0.447, 0.327 ], gain: 0.194 } as const;
// vertices along a tile's side
export const TILE_SIDE = SEABED_TILE / FLOOR_STEP + 1;
// A cell gets a tile (and a chunk exists, Chunks.ts) when land lies this close to it (m):
// LAND_REACH, and 2 m for the footprint's rounded corners and raster; or when its floor has detail
// (`floorCells`). Elsewhere the floor is the far grid's, which the far floor draws.
export const TILE_REACH = LAND_REACH + 2;

export interface FloorTile {
	ci: number; cj: number;
	// TILE_SIDE x TILE_SIDE vertices, row by row (z, then x)
	positions: Float32Array;
	normals: Float32Array;
	// contact visibility of the island and stones
	ao: Float32Array;
	// seagrass cover and pale-sand share (seabedBeds)
	bed: Float32Array;
	// the hard ground's share and its kind, and the reef there with its growth's noise (seabedBeds):
	// GROUND_SIZE to a vertex
	ground: Float32Array;
}
/** The numbers a vertex of the floor carries in `ground`. */
export const GROUND_SIZE = 4;

// The normal of a heightfield from its slopes, by central differences 2 * FLOOR_STEP wide.
function normalOf( out: Float32Array, o: number, west: number, east: number, south: number, north: number ): void {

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
	return { ci, cj, positions, normals, ao, bed, ground };

}

// a cell's key in a set of cells, which sorts in rows ( cj, then ci ) by `inRows`
const cellKey = ( ci: number, cj: number ) => ( ci + 1024 ) * 2048 + cj + 1024;
const inRows = ( cells: Set<number> ): [ number, number ][] => [ ...cells ].sort( ( a, b ) => ( a % 2048 ) - ( b % 2048 ) || a - b ).map( ( k ) => [ Math.floor( k / 2048 ) - 1024, k % 2048 - 1024 ] );

/**
 * The cells ( ci, cj ) with floor detail, in row order: every 16 m cell with land within TILE_REACH
 * (`nearLandCells`), and every cell whose far floor rises above DETAIL_DEPTH at a node of the far
 * grid within a lattice cell of it (so a cell without a tile lies a lattice cell from any floor
 * that high, where a tile's floor is the far grid's, Bathymetry.ts `seabedFloor`). The far floor
 * leaves them out; all but those under the land get a near tile, and each is a chunk (Chunks.ts).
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

/** Whether the land covers cell ( ci, cj ) and 2 m round it: its floor lies inside the island's
 * solid, never seen, and its neighbours' borders with it too. */
export function underLand( land: LandLattice, ci: number, cj: number ): boolean {

	const cell = LAND.cell, X0 = - LAND.half, S = SEABED_TILE, m = 2;
	const i0 = Math.floor( ( ci * S - m - X0 ) / cell ), i1 = Math.ceil( ( ci * S + S + m - X0 ) / cell );
	const j0 = Math.floor( ( cj * S - m - X0 ) / cell ), j1 = Math.ceil( ( cj * S + S + m - X0 ) / cell );
	for ( let j = j0; j < j1; j ++ ) for ( let i = i0; i < i1; i ++ ) {

		if ( ! land.inside( X0 + ( i + 0.5 ) * cell, X0 + ( j + 0.5 ) * cell ) ) return false;

	}
	return true;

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
 * heights, and the cells without a tile lie under the land.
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

// Two triangles per lattice cell of a tile, split as the open sea's lattice is.
export function tileIndices(): Uint32Array {

	const n = TILE_SIDE, idx = new Uint32Array( ( n - 1 ) * ( n - 1 ) * 6 );
	for ( let j = 0, k = 0; j < n - 1; j ++ ) for ( let i = 0; i < n - 1; i ++ ) {

		const a = j * n + i;
		idx[ k ++ ] = a; idx[ k ++ ] = a + n; idx[ k ++ ] = a + 1;
		idx[ k ++ ] = a + 1; idx[ k ++ ] = a + n; idx[ k ++ ] = a + n + 1;

	}
	return idx;

}

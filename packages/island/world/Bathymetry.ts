import { fbm2, smoothstep } from '../../render/data.ts';
import { seamSink, SHELF_CEILING, shelfCeiling } from './Heights.ts';
import { seaZones, seaZonesRecord } from './Seabed.ts';
import { REEF_LIMIT } from './Reef.ts';
import { TERRAIN_DEEP, TERRAIN_HALF } from './Terrain.ts';
import { floorGround, groundDistance, LAND_REACH, type Footprint, type HeightFn } from './WorldShapes.ts';

// The sea floor's heights and beds: the terrain's floor on 0.5 m tiles near the land, a 4 m grid beyond.
//
// The near tiles' 0.5 m lattice covers the floor where it has detail, the far grid's 4 m lattice
// the rest.
// The floor is the island's height map off the coast (Terrain.ts: the shallows, the fall past them
// and the deep floor). A near tile reads it at
// each point (WorldShapes.ts `floorGround`, from the footprint and the world's grids, as the
// island's solid does); the far floor reads the far grid (`FarGrid`): the same height map on a
// world 4 m lattice out to FAR_HALF, built once per world from the land lattice's own distance
// (`buildFarGrid`). The floor has its detail where it lies above DETAIL_DEPTH or near the land:
// there a 16 m cell gets a near tile (SeabedTile.ts `floorCells`); elsewhere the near floor gives
// way to the far grid (`seabedFloor`'s blend, DETAIL_BLEND), so a near tile meets the far floor's
// mesh at the same heights and slopes.
// The island's solid draws the shallows (the floor above the shallows' ceiling, Heights.ts
// `shelfCeiling`: the beach's foreshore, within
// SHALLOWS[ 1 ] of the coast); the floor's meshes draw what lies below it, and sink under the
// island past the line where the two meet (Heights.ts `seamSink`), where they are never seen.
// Everything here is a function of world position, the land within LAND_REACH of it and the
// world's grids, so a stretch of floor does not depend on which chunk builds it.

// ------------------------------------------------------------------ the far grid

// The far floor's lattice (m): the far grid's nodes, and the far floor's mesh. Values between the
// nodes are interpolated on the two triangles per cell the floor's meshes draw (split by the
// diagonal from ( i + 1, j ) to ( i, j + 1 )), so a 0.5 m tile reproduces the far mesh exactly
// (its triangles lie inside the lattice's) and the two meet without a crack.
export const OPEN_LATTICE = 4;
/** The far floor covers the land lattice and 128 m round it: this far from the world's centre (m),
 * as the terrain's rasters (Terrain.ts). */
export const FAR_HALF = TERRAIN_HALF;
/** The far grid's nodes along a side. */
export const FAR_N = 2 * FAR_HALF / OPEN_LATTICE + 1;

/** The height map's floor on the world 4 m lattice over +-FAR_HALF: FAR_N x FAR_N nodes, row by row
 * (node ( i, j ) at ( -FAR_HALF + 4 i, -FAR_HALF + 4 j )). */
export interface FarGrid { data: Float32Array }

/** The far grid of a world from the height map at a point (`height`: the sea floor, Terrain.ts, off
 * the coast; under the land its value is never drawn). */
export function buildFarGrid( height: HeightFn ): FarGrid {

	const data = new Float32Array( FAR_N * FAR_N );
	for ( let j = 0; j < FAR_N; j ++ ) for ( let i = 0; i < FAR_N; i ++ ) data[ j * FAR_N + i ] = height( - FAR_HALF + i * OPEN_LATTICE, - FAR_HALF + j * OPEN_LATTICE );
	return { data };

}

/** The far grid's floor at ( x, z ), on the lattice's triangles; beyond the grid its edge continued. */
export function farHeight( grid: FarGrid ): HeightFn {

	const d = grid.data, last = FAR_N - 1;
	const node = ( i: number, j: number ) => d[ Math.min( last, Math.max( 0, j ) ) * FAR_N + Math.min( last, Math.max( 0, i ) ) ];
	return ( x, z ) => {

		const fx = ( x + FAR_HALF ) / OPEN_LATTICE, fz = ( z + FAR_HALF ) / OPEN_LATTICE;
		const i = Math.floor( fx ), j = Math.floor( fz ), u = fx - i, v = fz - j;
		if ( u + v <= 1 ) {

			const a = node( i, j );
			return a + ( node( i + 1, j ) - a ) * u + ( node( i, j + 1 ) - a ) * v;

		}
		const e = node( i + 1, j + 1 );
		return e + ( node( i, j + 1 ) - e ) * ( 1 - u ) + ( node( i + 1, j ) - e ) * ( 1 - v );

	};

}

// ------------------------------------------------------------------ the beds

// the beds' gentle warp, so neither field lines up with the grid or the shore
function bedWarp( x: number, z: number ): [ number, number ] {

	return [ fbm2( x * 0.021 + 5.1, z * 0.021 + 1.3, 3 ) * 9, fbm2( x * 0.021 + 8.7, z * 0.021 + 6.2, 3 ) * 9 ];

}

// The seagrass meadows' field, wherever the floor is deep enough for them (seabedBeds): meadows a
// few tens of metres across, with sand holes some ten metres across inside them (the blowouts and
// channels a real meadow is broken by), about a fifth of the floor in all. The field changes over
// several metres, so the open sea's 4 m lattice carries it without showing its triangles; the
// material cuts the meadows' sharp, frayed edges out of it (SeabedLook.ts).
function seagrass( x: number, z: number ): number {

	const [ wx, wz ] = bedWarp( x, z );
	const meadow = smoothstep( - 0.02, 0.26, fbm2( ( x + wx ) * 0.06 + 11.2, ( z + wz ) * 0.06 + 4.6, 4 ) );
	const holes = smoothstep( - 0.3, 0.05, fbm2( ( x - wz * 0.5 ) * 0.09 + 3.7, ( z + wx * 0.5 ) * 0.09 - 9.1, 3 ) );
	return meadow * holes;

}

// The far floor's seagrass grows within these depths (m): from about 0.4 m and full from a metre,
// thinning from 8 m and gone by 12 m. The near floor's meadows are the terrain's (Terrain.ts
// `meadow`).
const SEAGRASS_DEPTH = [ 0.4, 1, 8, 12 ];
const seagrassDepth = ( depth: number ) => smoothstep( SEAGRASS_DEPTH[ 0 ], SEAGRASS_DEPTH[ 1 ], depth ) * ( 1 - smoothstep( SEAGRASS_DEPTH[ 2 ], SEAGRASS_DEPTH[ 3 ], depth ) );

// The floor's hard ground (Seabed.ts `seaZones`, `hard`) is the island's rock where its face goes
// down into the sand at a rocky coast, whose share rises as the rock comes up through the last of
// the sand over it, and the ground among the stones' groups. Floors deeper than GROUND_DEPTH (m)
// carry none: the deep water's colour hides them.
const GROUND_DEPTH = 24;
const zones = seaZonesRecord();

/** The far floor's beds at ( x, z ) on a floor `floor` m high: seagrass cover in meadows within its
 * depths (none past the near floor, which the far floor's depths lie beyond), and no pale sand. */
export function openSeaBeds( x: number, z: number, floor: number ): [ number, number ] {

	return [ seagrass( x, z ) * seagrassDepth( - floor ), 0 ];

}

// The open sea's mean seagrass cover (openSeaBeds over a large area of floor within its depths),
// for the water's estimate of the floor beyond the beds it is given.
export const OPEN_SEAGRASS_MEAN = 0.186;

// ------------------------------------------------------------------ the floor

export { SHELF_CEILING };
// How far from the coast the island camera's frame reaches (m): it frames the land with this ring of
// shallows round it (camera/IslandFraming.ts).
export const SHELF_REACH = 14;
/** The floor's depth (m) from which it shows no more detail than the far grid's 4 m lattice: the
 * water's colour has turned to the deep's blue by then. A 16 m cell whose floor rises above it gets
 * a near tile (SeabedTile.ts `floorCells`). */
export const DETAIL_DEPTH = 20;
// The depths (m, of the far grid's floor) and the distances from the coast (m) over which the near
// floor gives way to the far grid: from DETAIL_DEPTH down and from LAND_REACH - 4 m out it is the
// far grid's alone, so a tile's border with a cell without one (whose far floor lies below
// DETAIL_DEPTH a lattice cell round it, and which lies farther than TILE_REACH from the land) is
// the far floor's, its last row's slopes too.
const DETAIL_BLEND = { depth: [ DETAIL_DEPTH - 4, DETAIL_DEPTH ], distance: [ 14, LAND_REACH - 4 ] } as const;

// Where the floor meets the island's shallows (the line where the height map crosses the shallows'
// ceiling) it is the height map up to the line and sinks under the island's solid past it
// (Heights.ts `seamSink`), as the solid sinks under the floor on the other side: the two cross
// with one height and one slope. Under the island the floor stays within UNDER (m) of the ceiling.
const UNDER = 2;
/** The highest the floor's mesh rises (m): what the height map gains over the shallows' ceiling
 * before its sinking under the island's solid takes it down again (0.21 m), with a margin. */
export const FLOOR_TOP = 0.25;
/** The highest the floor rises past the island's solid (m, beyond SHALLOWS[ 1 ] from the coast): the
 * shallows' sand (Terrain.ts keeps it lower), under the sea
 * (tools/island/verify-world-chunks.mjs S3 holds it). */
export const OPEN_TOP = - 0.4;
/** Under the deepest floor (m): the terrain's deep floor (Terrain.ts TERRAIN_DEEP), with a margin. */
export const FLOOR_BOTTOM = - ( TERRAIN_DEEP + 5 );

// The share of the near floor (against the far grid's) at a point d m from the coast whose far
// floor lies `far` m high.
const nearShare = ( d: number, far: number ) => 1 - smoothstep( DETAIL_BLEND.depth[ 0 ], DETAIL_BLEND.depth[ 1 ], - far ) * smoothstep( DETAIL_BLEND.distance[ 0 ], DETAIL_BLEND.distance[ 1 ], d );

/**
 * The sea floor's height (m, negative): the height map's floor, giving way to the far grid where
 * the floor lies deep and far from the land (`nearShare`: equal to it there), and sunk under the
 * island's solid where the map lies over the shallows' ceiling (the solid draws the shallows
 * there).
 */
export function seabedFloor( fp: Footprint ): HeightFn {

	const far = farHeight( fp.far );
	return ( x: number, z: number ) => {

		const d = fp.dist( x, z ), f = far( x, z ), w = nearShare( d, f );
		const h = w <= 0 ? f : w >= 1 ? floorGround( fp, x, z ) : floorGround( fp, x, z ) * w + f * ( 1 - w );
		const ceiling = shelfCeiling( d ), t = h - ceiling;
		return t <= 0 ? h : Math.max( h - seamSink( t ), ceiling - UNDER );

	};

}

// The floor's lattice (m): the near tiles sample the floor on it, and the floor is drawn as its
// triangles.
export const FLOOR_STEP = 0.5;

/**
 * The rendered floor: `seabedFloor`'s 0.5 m lattice, as the tiles store it (float32), interpolated
 * on the meshes' diagonal, so a stone seated on it sits on the triangles that are drawn.
 */
export function floorAt( fp: Footprint ): HeightFn {

	const floor = seabedFloor( fp );
	const nodes = new Map<number, number>();
	const node = ( i: number, j: number ) => {

		const key = ( i + 32768 ) * 65536 + j + 32768;
		let v = nodes.get( key );
		if ( v === undefined ) nodes.set( key, v = Math.fround( floor( i * FLOOR_STEP, j * FLOOR_STEP ) ) );
		return v;

	};
	return ( x, z ) => {

		const fx = x / FLOOR_STEP, fz = z / FLOOR_STEP;
		const i = Math.floor( fx ), j = Math.floor( fz ), u = fx - i, v = fz - j;
		if ( u + v <= 1 ) {

			const a = node( i, j );
			return a + ( node( i + 1, j ) - a ) * u + ( node( i, j + 1 ) - a ) * v;

		}
		const d = node( i + 1, j + 1 );
		return d + ( node( i, j + 1 ) - d ) * ( 1 - u ) + ( node( i + 1, j ) - d ) * ( 1 - v );

	};

}

// the depths (m) over which the floor's sand turns from clean to the deeper floor's own mix
const CLEAN_DEPTH = [ 1.8, 3 ] as const;

// Seabed beds, baked per vertex so they never repeat (a texture lookup tiled every 32 m and
// drew a lattice of identical dark patches). They follow from the terrain, so the floor has no
// pattern of its own: `grass` is the seagrass's cover, the terrain's meadows, which the floor's
// life reads and the ground does not draw; `pale` the clean sand of the upper shallows, which turns
// to the deeper floor's mix by depth alone (the floor's own height `floor`, m); `hard` the hard
// ground's share (Seabed.ts), and its `kind`: 0 the sand among a group of stones, 1 the island's
// rock where its face goes down into the sand (0.5 where there is none); `reef` where the point
// lies across the reef's outline (Reef.ts `inside`): 0 off the reef, from REEF_LIMIT m outside the
// outline, 0.5 on it, 1 from REEF_LIMIT m inside; and `growth`, a noise (0 .. 1) the reef's rock
// takes its patches of thick growth from (SeabedLook.ts), over GROWTH's sizes (m), 0 off the reef.
// All are smooth over a few metres; the material adds the fine edge detail. Where the floor gives
// way to the far grid they blend onto the far floor's, as the floor does (`nearShare`); the far
// floor has no hard ground.
const GROWTH = { size: 7, warp: 16, warpReach: 5 } as const;
export function seabedBeds( fp: Footprint ): ( x: number, z: number, floor: number ) => [ number, number, number, number, number, number ] {

	const far = farHeight( fp.far );
	return ( x: number, z: number, floor: number ) => {

		const distance = fp.dist( x, z ), w = nearShare( distance, far( x, z ) );
		// the far grid's beds alone, bit for bit (the blend below would round them)
		if ( w <= 0 ) return [ ...openSeaBeds( x, z, floor ), 0, 0.5, 0, 0 ];
		// Where the floor meets the island's shallows (at the shallows' ceiling) its sand is clean, as
		// the shallows' sand is (TerrainMaterial.ts COAST_GROUND), so the two meet in one colour.
		const pale = 1 - smoothstep( CLEAN_DEPTH[ 0 ], CLEAN_DEPTH[ 1 ], - floor );
		let grass = 0, hard = 0, kind = 0.5, reef = 0, growth = 0;
		if ( distance > 0 && - floor < GROUND_DEPTH ) {

			const Z = seaZones( fp.terrain, groundDistance( fp, x, z ), x, z, zones );
			grass = Z.meadow; hard = Z.hard; kind = hard > 0 ? Z.rock / hard : 0.5;
			reef = Math.min( 1, Math.max( 0, 0.5 + 0.5 * Z.reef / REEF_LIMIT ) );
			if ( reef > 0 ) {

				const wx = x + GROWTH.warpReach * fbm2( x / GROWTH.warp + 7.3, z / GROWTH.warp - 2.9, 2 ), wz = z + GROWTH.warpReach * fbm2( x / GROWTH.warp - 5.6, z / GROWTH.warp + 9.4, 2 );
				growth = Math.min( 1, Math.max( 0, 0.5 + 0.9 * fbm2( wx / GROWTH.size + 13.7, wz / GROWTH.size - 6.2, 3 ) ) );

			}

		}
		const [ openGrass, openPale ] = openSeaBeds( x, z, floor );
		return [ openGrass + ( grass - openGrass ) * w, openPale + ( pale - openPale ) * w, hard * w, kind, reef, growth ];

	};

}

import { fbm2, smoothstep } from '../../render/data.ts';
import { SHELF_CEILING, shelfCeiling } from './Heights.ts';
import { REEF, SEA_HALF, seaZones, seaZonesRecord, type SeaZones } from './Seabed.ts';
import { landHeight, LAND_REACH, type Footprint, type HeightFn } from './WorldShapes.ts';

// The sea floor's heights and beds: Seabed.ts's floor on 0.5 m tiles near the land, a 4 m grid beyond.
//
// The near tiles' 0.5 m lattice covers the floor where it has detail, the far grid's 4 m lattice
// the rest.
// The floor is the island's height map off the coast (Seabed.ts `seaFloor`: the reef flat, the
// beaches' sand shallows, the reef front and its slopes, the deep floor). A near tile reads it at
// each point (WorldShapes.ts `landHeight`, from the footprint and the world's grids, as the
// island's solid does); the far floor reads the far grid (`FarGrid`): the same height map on a
// world 4 m lattice out to FAR_HALF, built once per world from the land lattice's own distance
// (`buildFarGrid`). The floor has its detail where it lies above DETAIL_DEPTH or near the land:
// there a 16 m cell gets a near tile (SeabedTile.ts `floorCells`); elsewhere the near floor gives
// way to the far grid (`seabedFloor`'s blend, DETAIL_BLEND), so a near tile meets the far floor's
// mesh at the same heights and slopes.
// The island's solid draws the shallows (the floor above the shallows' ceiling, Heights.ts
// `shelfCeiling`: the beach's foreshore, the rubble under a bank, a cliff's foot, within
// SHALLOWS[ 1 ] of the coast); the floor's meshes draw what lies below it, run on a little over the
// island's edge (SEAM_LIP) and fold what rises above that back under the island, where it is never
// seen.
// Everything here is a function of world position, the land within LAND_REACH of it and the
// world's grids, so a stretch of floor does not depend on which chunk builds it.

// ------------------------------------------------------------------ the far grid

// The far floor's lattice (m): the far grid's nodes, and the far floor's mesh. Values between the
// nodes are interpolated on the two triangles per cell the floor's meshes draw (split by the
// diagonal from ( i + 1, j ) to ( i, j + 1 )), so a 0.5 m tile reproduces the far mesh exactly
// (its triangles lie inside the lattice's) and the two meet without a crack.
export const OPEN_LATTICE = 4;
/** The far floor covers the land lattice and 128 m round it: this far from the world's centre (m),
 * as the sea grid (Seabed.ts). */
export const FAR_HALF = SEA_HALF;
/** The far grid's nodes along a side. */
export const FAR_N = 2 * FAR_HALF / OPEN_LATTICE + 1;

/** The height map's floor on the world 4 m lattice over +-FAR_HALF: FAR_N x FAR_N nodes, row by row
 * (node ( i, j ) at ( -FAR_HALF + 4 i, -FAR_HALF + 4 j )). */
export interface FarGrid { data: Float32Array }

/** The far grid of a world from the height map at a point (`height`: the sea floor, Seabed.ts, off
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

// The seagrasses of a warm reef (Thalassia, Cymodocea: life/FloorLife.ts) grow in the shallows, on
// the reef flat's sand and in sheltered sand bays, from about 0.4 m and full from a metre; they thin
// from 8 m and are gone by 12 m. Where on that sand is the floor's zones' (`meadowZone`).
const SEAGRASS_DEPTH = [ 0.4, 1, 8, 12 ];
const seagrassDepth = ( depth: number ) => smoothstep( SEAGRASS_DEPTH[ 0 ], SEAGRASS_DEPTH[ 1 ], depth ) * ( 1 - smoothstep( SEAGRASS_DEPTH[ 2 ], SEAGRASS_DEPTH[ 3 ], depth ) );

// The seagrass's share of the floor by its zones (Seabed.ts SeaZones), given the meadows' field
// there (`seagrass`): the moat's sand, its pools full and its pavement by the field (a moat's
// bommies and its crest bare), and a beach's sand shallows where the coast is sheltered from the
// swell; none in a channel.
function meadowZone( Z: SeaZones, field: number ): number {

	const moat = Z.moat * ( 1 - Z.bommie ) * Math.max( field, 0.9 * Z.pool );
	const bay = Z.sand * ( 1 - smoothstep( 0.35, 0.7, Z.exposure ) ) * field;
	return Math.max( moat, bay ) * ( 1 - Z.channel ) * ( 1 - Z.crest );

}
const zones = seaZonesRecord();

// The reef's ground (`reefGround`), the mosaic a fringing reef reads by from above: a pavement of
// dead coral rock under a turf of algae, its colonies on it (life/FloorLife.ts), over the reef flat's
// moat, the crest, the bommies, the spurs, the front, the patch reefs, the ridges, the knolls and a
// cliff's foot; sheets of bare sand some 5 to 15 m across between the moat's pavement (SAND_SHEET:
// the noise's scale, m, and its levels from all pavement to all sand), so about two fifths of the
// moat is open sand; the sand in the pools (where the seagrass grows), the channels and the grooves
// between the spurs, which runs on down the front, so the spurs read as dark fingers between pale
// sand; and coral rubble on the upper slope's sand off its patch reefs, the terraces and the lower
// slope. The crest is the pavement's darkest band, where the turf is densest under the surge.
// Floors deeper than GROUND_DEPTH (m) carry none: the deep water's colour hides them.
const SAND_SHEET = { scale: 11, level: [ - 0.08, 0.12 ] } as const;
const GROUND_DEPTH = 24;

/** The moat's sand sheets' share at ( x, z ) (0 .. 1; see SAND_SHEET), which the reef's colonies keep
 * off too (life/SeaHabitat.ts). */
export function sandSheet( x: number, z: number ): number {

	return smoothstep( SAND_SHEET.level[ 0 ], SAND_SHEET.level[ 1 ], fbm2( x / SAND_SHEET.scale + 4.7, z / SAND_SHEET.scale - 8.3, 3 ) );

}

/** The reef's ground at ( x, z ) from its zones (see above): the hard ground's share (0 .. 1) and its
 * tone (0 rubble, 0.5 the pavement, 1 the crest). */
function reefGround( Z: SeaZones, x: number, z: number ): [ number, number ] {

	const sheet = sandSheet( x, z );
	const open = ( 1 - Z.channel ) * ( 1 - Z.groove ) * ( 1 - Z.pool ) * ( 1 - Z.sand );
	// (the moat's share eased to full a little way in, so its pavement and its sand sheets meet as
	// patches rather than fading into each other over the moat's edge)
	const rock = Math.max( Z.crest, smoothstep( 0.1, 0.4, Z.moat ) * ( 1 - Z.bommie ) * ( 1 - sheet ), Z.bommie, Z.spur, Z.front, Z.patch, Z.ridge, Z.knoll, 0.8 * Z.cliff );
	const rubble = Math.max( 0.6 * Z.upper * ( 1 - Z.patch ), 0.7 * Z.terrace, 0.4 * Z.lower ) * ( 1 - Z.knoll ) * ( 1 - Z.ridge );
	const hard = Math.max( rock, rubble ) * open;
	if ( hard <= 0 ) return [ 0, 0.5 ];
	return [ hard, Math.min( 1, 0.5 * rock / Math.max( rock + rubble, 1e-6 ) + 0.5 * Z.crest ) ];

}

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

// Where the floor meets the island's shallows it runs on over their cut edge, SEAM_LIP.lift (m)
// above the height map, over SEAM_LIP.band (m of the map's height) on either side of the shallows'
// ceiling, and folds back under the island only beyond that. The island's solid ends at the ceiling
// in a face down to its bottom; folded at the ceiling itself, the floor's ridge lay exactly on the
// island's edge, and wherever the island's mesh put that face a little seaward of the contour, or
// the floor's lattice cut the ridge lower between its nodes (a few centimetres on the shallows'
// slope), the face stood out of the floor as a thin dark crack along the seam. The floor over the
// island's edge is the same sand (TerrainMaterial.ts COAST_GROUND `cut`).
export const SEAM_LIP = { band: 0.15, lift: 0.06 } as const;
/** The highest the floor's mesh rises (m): its lip over the island's edge, which follows the
 * island's top a few centimetres over it, up to where the shallows' ceiling has risen to the sea's
 * level; the island's solid covers it there. */
export const FLOOR_TOP = SEAM_LIP.band + SEAM_LIP.lift;
/** The highest the floor rises past the island's solid (m, beyond SHALLOWS[ 1 ] from the coast): the
 * reef crest (Seabed.ts REEF.crest, less the floor's variation round it) and a beach's bar, under
 * the sea (tools/island/verify-world-chunks.mjs S3 holds it). */
export const OPEN_TOP = - 0.4;
/** Under the deepest floor (m): the deep floor's depth (Seabed.ts REEF.deep) and its undulation. */
export const FLOOR_BOTTOM = - ( REEF.deep[ 1 ] + 8 );

// The share of the near floor (against the far grid's) at a point d m from the coast whose far
// floor lies `far` m high.
const nearShare = ( d: number, far: number ) => 1 - smoothstep( DETAIL_BLEND.depth[ 0 ], DETAIL_BLEND.depth[ 1 ], - far ) * smoothstep( DETAIL_BLEND.distance[ 0 ], DETAIL_BLEND.distance[ 1 ], d );

/**
 * The sea floor's height (m, negative): the height map's floor, giving way to the far grid where
 * the floor lies deep and far from the land (`nearShare`: equal to it there), run on over the
 * island's edge (SEAM_LIP) and folded back under the island beyond it (the island's solid draws
 * the shallows there).
 */
export function seabedFloor( fp: Footprint ): HeightFn {

	const far = farHeight( fp.far );
	return ( x: number, z: number ) => {

		const d = fp.dist( x, z ), f = far( x, z ), w = nearShare( d, f );
		const h = w <= 0 ? f : w >= 1 ? landHeight( fp, x, z ) : landHeight( fp, x, z ) * w + f * ( 1 - w );
		const ceiling = shelfCeiling( d ), t = h - ceiling, { band, lift } = SEAM_LIP;
		if ( t <= - band ) return h;
		if ( t <= 0 ) return h + lift * smoothstep( - band, 0, t );
		return t <= band ? h + lift : ceiling + band + lift - ( t - band );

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

// the depths (m) over which the floor's sand turns from clean to the shallows' own mix
const CLEAN_DEPTH = [ 1.8, 3 ] as const;
// how far from the coast the pale sand's tongues reach (m, before their noise)
const PALE_REACH = 24;

// Seabed beds, baked per vertex so they never repeat (a texture lookup tiled every 32 m and
// drew a lattice of identical dark patches): `grass` is the seagrass and algae cover, `pale`
// the clean pale sand washed off the island. The pale sand reaches out from the shore in
// irregular tongues and bays rather than an even ring, and the meadows grow within their depths
// (SEAGRASS_DEPTH, at the floor's own height `floor`, m). Then the reef's ground (`reefGround`):
// `hard`, the hard ground's share, and its `tone`.
// All are smooth over a few metres; the material adds the fine edge detail. Where the floor gives
// way to the far grid they blend onto the far floor's, as the floor does (`nearShare`); the far
// floor has no reef's ground.
export function seabedBeds( fp: Footprint ): ( x: number, z: number, floor: number ) => [ number, number, number, number ] {

	const far = farHeight( fp.far );
	return ( x: number, z: number, floor: number ) => {

		const distance = fp.dist( x, z ), w = nearShare( distance, far( x, z ) );
		// the far grid's beds alone, bit for bit (the blend below would round them)
		if ( w <= 0 ) return [ ...openSeaBeds( x, z, floor ), 0, 0.5 ];
		const [ wx, wz ] = bedWarp( x, z );
		const reach = distance + fbm2( ( x + wx ) * 0.05 + 2.3, ( z + wz ) * 0.05 + 7.9, 3 ) * 32;
		// The pale sand thins out across the shallows, its last silt gone by the near floor's edge.
		const shelf = ( 1 - smoothstep( 1, 12, reach ) ) * ( 0.75 + 0.25 * smoothstep( - 0.2, 0.2, fbm2( x * 0.19 + 3.3, z * 0.19 + 0.4, 2 ) ) );
		// Where the floor meets the island's shallows (at the shallows' ceiling) its sand is clean, as
		// the shallows' sand is (TerrainMaterial.ts COAST_GROUND), so the two meet in one colour.
		const clean = 1 - smoothstep( CLEAN_DEPTH[ 0 ], CLEAN_DEPTH[ 1 ], - floor );
		const pale = Math.max( shelf, clean, 0.22 * ( 1 - smoothstep( 12, PALE_REACH, reach ) ) );
		const near = seagrassDepth( - floor ) * smoothstep( 2, 5, reach );
		const ground = - floor < GROUND_DEPTH && distance > 0;
		const Z = near > 0 || ground ? seaZones( fp.coast, fp.sea, fp.dist, x, z, zones ) : null;
		const grass = near > 0 && Z ? near * meadowZone( Z, seagrass( x, z ) ) : 0;
		const [ hard, tone ] = ground && Z ? reefGround( Z, x, z ) : [ 0, 0.5 ];
		const [ openGrass, openPale ] = openSeaBeds( x, z, floor );
		return [ openGrass + ( grass - openGrass ) * w, openPale + ( pale - openPale ) * w, hard * w, tone ];

	};

}

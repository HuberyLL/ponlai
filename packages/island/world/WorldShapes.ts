// The island's solid geometry as signed distance functions (metres, y up, sea level at 0).
// Everything here runs in the mesh worker: the island block and the land's distance (the sea floor
// is Bathymetry.ts, the submerged stones Stones.ts). The island's shape is the land
// (LandLattice.ts), its ground the terrain (Terrain.ts).
//
// Everything here is generic, so any land builds itself the same way: the footprint and the
// cliffs derive from the land, the terrain, the island's SDF and noise fields with fixed seeds
// (hashes of position in world-anchored cells), never from coordinates placed by hand. The
// island's top is the height map: the terrain's ground (Terrain.ts: a plateau that rolls over into
// the coast, the beach's sand, the sea floor), read with the footprint's distance near the coast
// (`groundAt`). A sea cliff's face is the cliff wall (Cliff.ts), laid over the height map where the
// coast is a cliff; there the land's top stays at the plateau's level up to the wall (`landTop`).

import { Field2D, roundCorners } from './Field2D.ts';
import { noise3, smoothstep, type Bounds } from '../../render/data.ts';
import { CliffWall } from './Cliff.ts';
import { LAND, type LandLattice } from './LandLattice.ts';
import { shelfCeiling, FOOT, LAND_PEAK, PLATEAU, SHALLOWS } from './Heights.ts';
import { terrainAt, terrainDistance, terrainSample, wallShare, type TerrainGrids, type TerrainSample } from './Terrain.ts';
import type { FarGrid } from './Bathymetry.ts';
import type { SDF } from './types.ts';

const grow = ( b: Bounds, m: number ): Bounds => ( { x0: b.x0 - m, z0: b.z0 - m, x1: b.x1 + m, z1: b.z1 + m } );

/** What a world is generated from besides its land: the terrain's rasters (Terrain.ts) and the far
 * floor's grid, each built once per world (WorldLand.ts `worldLand`). */
export interface WorldGrids { terrain: TerrainGrids; far: FarGrid }

export interface Footprint extends WorldGrids {
	// the footprint's corners rounded, at 0.08 m over its window (the app's footprint; a chunk's,
	// Chunks.ts, holds its window of the land field instead)
	fine?: Field2D;
	// the land lattice's own signed distance (0.25 m), over the whole lattice (likewise)
	coarse?: Field2D;
	// the land's box (a chunk's: its window)
	bounds: Bounds;
	dist( x: number, z: number ): number;
}

export type HeightFn = ( x: number, z: number ) => number;

/** The plateau's level (m): the land's top away from the coast (Heights.ts). */
export const ISLAND_TOP = PLATEAU;
export const ISLAND_BOTTOM = - 5.6;
/** The highest the island's top reaches (m): the tallest cliff top (Heights.ts). */
export const ISLAND_PEAK = LAND_PEAK;

// The farthest the generator reads the land (m): the footprint's distance is clamped to +-this, so
// whatever is made at a point depends only on the land within about this distance of it and the
// world's grids, the coast's band lies inside it, and the terrain reads its own raster's distance
// by then (Terrain.ts `terrainDistance`).
export const LAND_REACH = 24;
/** How far from the land the island's surface reaches (m): the land's material ends SHALLOWS[ 1 ]
 * m out (Heights.ts `shelfCeiling`), and the cliff wall's wobble (0.52 m) and batter (1.2 m over
 * its height) stay well inside; a chunk with no land this near has no island surface (Chunks.ts). */
export const ISLAND_REACH = SHALLOWS[ 1 ] + 2;

// ------------------------------------------------------------------ the land

const LAND_CELLS = Math.round( 2 * LAND.half / LAND.cell );
const landX = ( i: number ) => - LAND.half + ( i + 0.5 ) * LAND.cell;

/** The land's box (m): the extent of its lattice cells. */
export function landBounds( land: LandLattice ): Bounds {

	const b = land.bounds();
	return { x0: b.xMin, z0: b.zMin, x1: b.xMax, z1: b.zMax };

}

/** The centre of the land's area (m). */
export function landCentroid( land: LandLattice ): { x: number; z: number } {

	const w = land.cells();
	let n = 0, sx = 0, sz = 0;
	for ( let j = w.j0; j < w.j1; j ++ ) for ( let i = w.i0; i < w.i1; i ++ ) if ( land.has( i, j ) ) {

		n ++; sx += landX( i ); sz += landX( j );

	}
	return { x: sx / n, z: sz / n };

}

/** The land's area (m^2). */
export function landArea( land: LandLattice ): number {

	const w = land.cells();
	let n = 0;
	for ( let j = w.j0; j < w.j1; j ++ ) for ( let i = w.i0; i < w.i1; i ++ ) if ( land.has( i, j ) ) n ++;
	return n * LAND.cell * LAND.cell;

}

// ------------------------------------------------------------------ footprint

// The signed distance to the land's edge, its corners rounded and clamped to +-LAND_REACH: fine
// (0.08 m) over a window, by default the land's box and LAND_REACH + 4 m round it, and the
// lattice's own distance beyond. The default window holds every point nearer the land than
// LAND_REACH clear of the fine field's 3 m blend toward the lattice (with a metre for the lattice's
// own error), so the distance there is the fine field's alone, as a chunk's window over its own
// part of the world sees it: both build the same floor. The fine field's mask is the lattice's distance, interpolated, below zero; its
// window snaps out to a 2 m grid, so its cells lie on a lattice anchored to the world, whatever the
// window.
export function buildFootprint( land: LandLattice, grids: WorldGrids, window?: Bounds ): Footprint {

	const bounds = landBounds( land );
	const coarse = land.signedDistance( { i0: 0, j0: 0, i1: LAND_CELLS, j1: LAND_CELLS } );
	// past the lattice's edge the distance keeps growing with the distance from that edge
	const H = LAND.half;
	const lattice = ( x: number, z: number ) => coarse.sample( x, z )
		+ Math.hypot( Math.max( - H - x, 0, x - H ), Math.max( - H - z, 0, z - H ) );

	const pad = LAND_REACH + 4, w = window ?? { x0: bounds.x0 - pad, z0: bounds.z0 - pad, x1: bounds.x1 + pad, z1: bounds.z1 + pad };
	const snap = ( v: number, round: ( v: number ) => number ) => round( v / 2 ) * 2;
	const fine = Field2D.covering( snap( w.x0, Math.floor ), snap( w.x1, Math.ceil ), snap( w.z0, Math.floor ), snap( w.z1, Math.ceil ), 0.08 )
		.fill( ( x: number, z: number ) => lattice( x, z ) < 0 ? - 1 : 1 )
		.signedDistance();
	const rounded = roundCorners( fine, 0.9, 1.4 );

	return {
		...grids,
		fine: rounded,
		coarse,
		bounds,
		// signed horizontal distance to the island's edge (m), clamped to +-LAND_REACH
		dist( x: number, z: number ) {

			const d = rounded.contains( x, z ) ? sampleFineOrCoarse( rounded, lattice, x, z ) : lattice( x, z );
			return Math.max( - LAND_REACH, Math.min( LAND_REACH, d ) );

		},
	};

}

function sampleFineOrCoarse( fine: Field2D, coarse: HeightFn, x: number, z: number ): number {

	// blend toward the coarse field in the outer pad so the two never seam
	const ex = Math.min( x - fine.x0, fine.x0 + fine.nx * fine.cell - x );
	const ez = Math.min( z - fine.z0, fine.z0 + fine.nz * fine.cell - z );
	const w = smoothstep( 0.5, 3.0, Math.min( ex, ez ) );
	const f = fine.sample( x, z );
	return w >= 1 ? f : f * w + coarse( x, z ) * ( 1 - w );

}

// ------------------------------------------------------------------ island block

// The macro coast: a slow wobble of the wall around the footprint (m, + outward).
export function coastWobble( x: number, z: number ): number {

	const broad = noise3( x * 0.105 + 8.7, 4.2, z * 0.105 - 3.1 );
	const shoulder = noise3( x * 0.22 - z * 0.07 - 4.6, 7.9, z * 0.21 + x * 0.04 );
	return Math.tanh( broad * 2.25 + shoulder * 0.32 ) * 0.52;

}

// ------------------------------------------------------------------ the height map

// a terrain sample for the functions below (each fills it before it reads it)
const scratch = terrainSample();

/** The land's signed distance (m) the terrain reads at ( x, z ): the footprint's near the coast,
 * the world's raster beyond (Terrain.ts `terrainDistance`). */
export const groundDistance = ( fp: Footprint, x: number, z: number ): number => terrainDistance( fp.terrain, fp.dist( x, z ), x, z );

/** The terrain at ( x, z ) into `out` (Terrain.ts `terrainAt`), from the footprint's distance and
 * the world's rasters. */
export function groundAt( fp: Footprint, x: number, z: number, out: TerrainSample ): TerrainSample {

	return terrainAt( fp.terrain, groundDistance( fp, x, z ), x, z, out );

}

// How much a coast is a sea cliff, for the wall (Cliff.ts; Terrain.ts `wallShare`). Where it is
// none the height map alone is the coast.
const cliffShare = ( t: TerrainSample ) => wallShare( t.cliff );

// The land's top at a terrain sample on the land: the terrain's ground, held at the plateau's level
// by the wall's share where the coast is a cliff, so the island's top stays level up to the wall's
// shoulder and the wall, not the ground's own roll-over, is the cliff.
const landTop = ( t: TerrainSample ) => t.height + cliffShare( t ) * ( t.plateau - t.height );

/** The height map at ( x, z ): the land's top or the sea floor, from the footprint's distance and
 * the world's grids. */
export function landHeight( fp: Ground, x: number, z: number ): number {

	const d = fp.dist( x, z );
	terrainAt( fp.terrain, terrainDistance( fp.terrain, d, x, z ), x, z, scratch );
	return d <= 0 ? landTop( scratch ) : scratch.height;

}

/** The height map over a footprint, as a height function. */
export const landHeights = ( fp: Footprint ): HeightFn => ( x, z ) => landHeight( fp, x, z );

/** The cliff wall's top (Cliff.ts `CliffWall`): the land's top at ( x, z ), continued past the coast
 * at its height there. */
export function wallTop( fp: Footprint ): HeightFn {

	const t = terrainSample();
	return ( x, z ) => landTop( terrainAt( fp.terrain, Math.min( 0, fp.dist( x, z ) ), x, z, t ) );

}

/** How much of the coast near ( x, z ) is a sea cliff (0 .. 1): where the cliff's wall stands. */
export function cliffAt( fp: Footprint, x: number, z: number ): number {

	return cliffShare( groundAt( fp, x, z, scratch ) );

}

// Where the coast is a cliff, the height map under the wall is lowered over the band the wall's
// scars and ledges reach (3.4 m from the coast, Cliff.ts), easing back to the land's top over the
// next metre: the wall's face, not the map's step, is the cliff there. Under a whole wall it is
// lowered to the sea floor's sand, which runs in under the wall from the sea, so the wall stands
// in the sand down its whole face and the sand lies against its foot wherever the face stands;
// where the wall gives way to a beach, to FOOT over the sea.
const WALL_BAND = [ 3.4, 4.4 ] as const;
// Where only part of the coast is a wall (where it gives way to a beach), the wall's share holds the
// land's top up, so the sand the wall stands in lies higher than the sea's side of the coast. That
// sand runs on past the coast and down to the sea's side over WALL_APRON (m), banked against the
// wall's foot: a step at the coast's line left a fin of the wall standing on the beach.
const WALL_APRON = 1.5;

// The ground the island's solid and the floor's tiles draw at a terrain sample, d m from the coast:
// the height map, lowered under a cliff's wall (WALL_BAND), and banked up to it (WALL_APRON).
function groundUnderWall( t: TerrainSample, d: number ): number {

	const share = cliffShare( t );
	if ( share <= 0 ) return d > 0 ? t.height : landTop( t );
	const top = landTop( t );
	const lower = share * ( 1 - smoothstep( WALL_BAND[ 0 ], WALL_BAND[ 1 ], - d ) );
	const under = top - lower * ( top - ( FOOT + share * ( t.sand - FOOT ) ) );
	if ( d <= 0 ) return under;
	return Math.max( t.height, under + ( t.height - under ) * smoothstep( 0, WALL_APRON, d ) );

}

/** The ground the sea floor's tiles draw at ( x, z ) (Bathymetry.ts): the height map, and under a
 * cliff's wall the sand the wall stands in (`groundUnderWall`), as the island's solid has it. */
export function floorGround( fp: Footprint, x: number, z: number ): number {

	const d = fp.dist( x, z );
	return groundUnderWall( terrainAt( fp.terrain, terrainDistance( fp.terrain, d, x, z ), x, z, scratch ), d );

}

/** What `walkableAt` and `landHeight` read of a footprint: the land's distance and the terrain. */
export type Ground = Pick<Footprint, 'dist' | 'terrain'>;

/** Whether people can walk at ( x, z ): on the land above WALK_LEVEL, WALK_MARGIN inside the coast
 * where it is a cliff (so feet never hang over the rim), and under WALK_SLOPE. Pathfinding's
 * navigation meshes judge ground the same way, by the steepest slope an agent walks (Recast's
 * walkableSlopeAngle). The banks behind the beaches are made under it (Terrain.ts); the cliffs and
 * the steep ground where a beach's bank runs into one stay out. */
export function walkableAt( fp: Ground, x: number, z: number ): boolean {

	return walkRefusal( fp, x, z ) === null;

}

/** Why people cannot walk at ( x, z ) (`walkableAt`): 'sea' off the land, 'rim' within a cliff's
 * margin, 'swash' under WALK_LEVEL, 'steep' at WALK_SLOPE or over; null where they can. */
export function walkRefusal( fp: Ground, x: number, z: number ): 'sea' | 'rim' | 'swash' | 'steep' | null {

	const d = fp.dist( x, z );
	if ( d >= 0 ) return 'sea';
	terrainAt( fp.terrain, d, x, z, scratch );
	if ( cliffShare( scratch ) > 0 && d > - WALK_MARGIN ) return 'rim';
	if ( landTop( scratch ) < WALK_LEVEL ) return 'swash';
	const e = 0.25;
	const gx = landHeight( fp, x + e, z ) - landHeight( fp, x - e, z ), gz = landHeight( fp, x, z + e ) - landHeight( fp, x, z - e );
	return gx * gx + gz * gz < 4 * e * e * WALK_SLOPE * WALK_SLOPE ? null : 'steep';

}
// the lowest ground people walk on (m above the sea: clear of the swash), the steepest slope (rise
// over run), and how far inside a cliff's edge they keep (m)
const WALK_LEVEL = 0.3, WALK_SLOPE = 0.5, WALK_MARGIN = 0.9;

/** Whether turf grows at ( x, z ): on the land above the swash where the rock and its soil are on
 * top, never on the beach's sand. */
export function turfAt( fp: Footprint, x: number, z: number ): boolean {

	return turfShare( fp, x, z ) > 0;

}

/** Whether the meadow's grass grows at ( x, z ): where the turf does (`turfAt`), thinned at the
 * beach's back, where the soil stands only a little over the sand, to clumps of dune grass (a metre
 * or so across, from a fixed-seed noise), as many as the turf's share there. */
export function grassAt( fp: Footprint, x: number, z: number ): boolean {

	const share = turfShare( fp, x, z );
	if ( share <= 0 ) return false;
	if ( share >= 1 ) return true;
	const clump = noise3( x * 0.9 + 5.3, 3.1, z * 0.9 - 7.7 ) * 0.5 + 0.5 + noise3( x * 2.7 - 1.9, 8.4, z * 2.7 + 6.2 ) * 0.06;
	return clump > 0.8 - 0.6 * share;

}

// The heights (m) the soil stands over the sand between which the turf comes in at a beach's back:
// none where the sand is on top, the meadow's full turf from the upper.
const DUNE_GRASS = [ - 0.05, 0.35 ] as const;
/** A bank's lip above the sea (m): the sod's mat of roots shows in the earth just under it
 * (TerrainMaterial.ts). The turf runs on down the bank to the swash. */
export const BANK_LIP = 0.85;
// The coast's ground for the soil's map (`coastGround`): the heights of the sand over the rock (m)
// across which the ground turns to sand (as the floor's hard ground ends, Seabed.ts HARD, so the
// island's shallows and the floor's tiles agree on which is which), and the heights under the
// plateau (m) from which the rock's slope is a bank's ground: from the top of the roll-over, where
// the level meadow's turf gives out with the slope (a later start left a line of bare stone along
// the top of every bank).
const SAND_GROUND = [ - 0.05, 0.3 ] as const, BANK_GROUND = [ 0.02, 0.2 ] as const;

/** The coast's ground at ( x, z ), `d` m from the coast (signed, negative inland; a footprint's or
 * the shore's field's), into `out`: the share that is sand (the sand's layer on top), the share
 * that is a bank's ground (the rock's earth where it slopes to the sea, off a cliff). A bank is
 * turf from the plateau to the swash: stretches of bare earth along it read from above as places
 * where the grass had suddenly been taken off. */
export function coastGround( terrain: TerrainGrids, d: number, x: number, z: number, out: { sand: number; bank: number } ): void {

	const t = terrainAt( terrain, terrainDistance( terrain, d, x, z ), x, z, scratch );
	out.sand = smoothstep( SAND_GROUND[ 0 ], SAND_GROUND[ 1 ], t.sand - t.rock );
	const sloping = d >= 0 ? 1 : smoothstep( BANK_GROUND[ 0 ], BANK_GROUND[ 1 ], t.plateau - t.height );
	out.bank = ( 1 - out.sand ) * ( 1 - cliffShare( t ) ) * sloping;

}

// 0 where no turf grows, 1 where the meadow's turf does, between them at a beach's back
function turfShare( fp: Footprint, x: number, z: number ): number {

	const d = fp.dist( x, z );
	if ( d >= 0 ) return 0;
	const t = terrainAt( fp.terrain, d, x, z, scratch ), top = landTop( t );
	if ( top <= WALK_LEVEL ) return 0;
	return smoothstep( DUNE_GRASS[ 0 ], DUNE_GRASS[ 1 ], t.rock - t.sand );

}

// ------------------------------------------------------------------ island block

// The island block: the land's ground as a solid (the height map lowered under a cliff's wall, down
// to ISLAND_BOTTOM, where it lies over the shallows' ceiling: the sea floor's ground is the rendered
// floor's own field) and, where the coast is a cliff, the weathered sea cliff (Cliff.ts) laid over it,
// its top the height map's land top. Everything derives from the footprint and the terrain, so any
// land gets the same coast. `area` is the box the SDF is evaluated in, grown by 25 m (by default
// the whole land's). Every value is a function of the point alone, as chunk meshes need (their
// neighbours evaluate the same points in another order).
// The ground is drawn as a heightfield (SeabedTile.ts, GroundMesh.ts); the island's mesh keeps only
// the wall's rock that stands over it (GroundMesh.ts `wallOverGround`).
export function makeIslandSDF( fp: Footprint, area: Bounds = grow( fp.bounds, 25 ) ): SDF {

	const t = terrainSample();
	const wall = new CliffWall( ( x, z ) => fp.dist( x, z ), coastWobble, wallTop( fp ), ( x, z ) => floorGround( fp, x, z ), area );
	// the column's ground (the map, lowered under the wall) and the wall's share, for the last ( x, z )
	let cx = NaN, cz = NaN, ground = 0, share = 0, ceiling = 0;
	const column = ( x: number, z: number ) => {

		if ( x === cx && z === cz ) return;
		cx = x; cz = z;
		const d = fp.dist( x, z );
		terrainAt( fp.terrain, terrainDistance( fp.terrain, d, x, z ), x, z, t );
		share = cliffShare( t );
		ground = groundUnderWall( t, d );
		ceiling = shelfCeiling( d );

	};

	// the wall's rock alone (+Infinity where the coast has no wall)
	const rock = ( x: number, y: number, z: number ) => {

		column( x, z );
		return share > 0 ? Math.max( wall.at( x, y, z ), ISLAND_BOTTOM - y ) : Infinity;

	};
	// The wall's rock and the land's ground: under the shallows' ceiling the ground is the sea
	// floor's (SeabedTile.ts `landGround`), which its own field holds (the rendered floor's), so
	// stones stand on it and a sampler of the island skips the open shallows (`solidSide`).
	const islandSDF: SDF = ( x, y, z ) => {

		const r = rock( x, y, z );
		return Math.min( ground > ceiling ? Math.max( y - ground, ISLAND_BOTTOM - y ) : Infinity, r );

	};

	islandSDF.tint = ( x, y, z ) => 0.5 + noise3( x * 0.2 + 9.3, y * 0.16, z * 0.2 ) * 0.3;
	islandSDF.shed = ( x, z ) => wall.shed( x, z );
	islandSDF.rock = rock;
	// Per vertex for the cliff material: the facet's identity (which scar's face it lies on), how
	// recently that scar fell, the bed coordinate (strata) and the depth below the column's own
	// top (the meadow, or a ledge cut into the lip; 0 on a scar's floor).
	islandSDF.detail = ( x, y, z, out, o ) => {

		wall.at( x, y, z, true );
		const s = wall.owner >= 0 ? wall.scars[ wall.owner ] : null;
		out[ o ] = s ? s.id : 0.5;
		out[ o + 1 ] = s ? s.fresh : 0;
		out[ o + 2 ] = wall.beta;
		out[ o + 3 ] = wall.onFloor ? 0 : Math.max( 0, wall.ownTop - y );

	};
	// How much rock overhangs the point (0 open sky .. 1 under a roof: dry, unstreaked stone), the
	// coast's exposure to the waves (the spray zone climbs higher where it is exposed), whether
	// it lies in a pocket (whose occlusion the material lifts, so it does not read as a hole), and
	// how far it stands above its column's ground (m; 0 on the ground's heightfield): a face standing
	// above the ground is the wall's, whatever lies on the ground at its foot, which the material
	// reads from a map of the ground seen from above.
	islandSDF.detail2 = ( x, y, z, out, o ) => {

		const e = 0.02;
		let gx = islandSDF( x + e, y, z ) - islandSDF( x - e, y, z );
		let gy = islandSDF( x, y + e, z ) - islandSDF( x, y - e, z );
		let gz = islandSDF( x, y, z + e ) - islandSDF( x, y, z - e );
		const l = Math.hypot( gx, gy, gz ) || 1;
		gx /= l; gy /= l; gz /= l;
		let shelter = 0;
		if ( gy < 0.7 ) for ( const [ h, w ] of [ [ 0.25, 0.45 ], [ 0.6, 0.35 ], [ 1.3, 0.2 ] ] ) {

			if ( islandSDF( x + gx * 0.1, y + gy * 0.1 + h, z + gz * 0.1 ) < 0 ) shelter += w;

		}
		wall.at( x, y, z, true );
		out[ o ] = shelter;
		out[ o + 1 ] = wall.exposure;
		out[ o + 2 ] = wall.owner >= 0 && wall.scars[ wall.owner ].kind === 'pocket' ? 1 : 0;
		column( x, z );
		out[ o + 3 ] = y - ground;

	};
	return islandSDF;

}

// Beyond this distance from the footprint's coast (m) the island's solid is known from the
// footprint and the height map alone: CliffWall's column is plain where its offset s = d -
// coastWobble lies beyond +-3 m (no scar, notch or relief, Cliff.ts `column` and `at`), the wall
// there is max( s, y - top ) with the map's land top, and the wobble stays under 0.52 m. Inland the
// map lowered under the wall lies under the wall's top, so the solid's top is the map's; at sea the
// wall is empty and the solid is the land's ground, none where the map lies under the shallows'
// ceiling.
const SOLID_BAND = 3.6;

/** The distances from the coast (m) within which the cliff's rock stands over the ground as the
 * lattice draws it (GroundMesh.ts `wallOverGround`), so the island meshes its rock only there
 * (Chunks.ts). At sea, the band beyond which the wall is empty (SOLID_BAND). Inland, the band the
 * ground is lowered under the wall (WALL_BAND) and ROCK_INLAND beyond it: there the wall's top is
 * the ground's own, and the lattice, interpolated across the lowered band's last cells and over a
 * convex ground, draws the ground up to a few centimetres under it; on three lands of every size the
 * rock that stands over the drawn ground reached 2.3 m past the band, by millimetres. */
const ROCK_INLAND = 3;
export const ROCK_BAND = [ - WALL_BAND[ 1 ] - ROCK_INLAND, SOLID_BAND ] as const;

/** The island solid's side at ( x, z ) for any height between ISLAND_BOTTOM and the land's top
 * (the height map), from the footprint alone: -1 inside, 1 outside, 0 within SOLID_BAND of the
 * coast or out at sea where the ground lies over the shallows' ceiling (the island's SDF must be
 * sampled there). Exactly the sign of `makeIslandSDF( fp, ... )` where not 0, so a sampler that
 * needs only the sign skips the wall wherever this answers. */
export function solidSide( fp: Footprint, x: number, z: number ): number {

	const d = fp.dist( x, z );
	if ( d < - SOLID_BAND ) return - 1;
	if ( d <= SOLID_BAND ) return 0;
	return d >= SHALLOWS[ 1 ] || landHeight( fp, x, z ) <= shelfCeiling( d ) ? 1 : 0;

}

/** Whether turf grows at ( x, z ) on the island's solid where the footprint alone knows it
 * (`turfAt`, more than SOLID_BAND in from the coast, where `solidSide` is -1): the rim ground's
 * turf (RimGround.ts `RimLattice`) with the coast's band counted as outside, which the land's own
 * placement reads (RimGround.ts `landRimDistance`). */
export function turfOnSolid( fp: Footprint, x: number, z: number ): boolean {

	return fp.dist( x, z ) < - SOLID_BAND && turfAt( fp, x, z );

}

// The mesh cells that should keep the cliff's edges sharp (dual contouring): the wall down to
// below the reach of clear water, where the coast is a cliff. The meadow, the deep toe, the top
// SHOULDER_DEPTH of the wall and every other kind of coast keep the plain surface-nets vertex, which
// needs no extra field samples. The wall's lip rolls over in a convex shoulder and the rims of
// breaks through it are rounded (Cliff.ts): on such a curved surface dual contouring puts every
// vertex at the meeting of its cell's tangent planes, out of the curve, and the lip's edge became a
// row of voxel-sized teeth that its shadow drew on the steps under it.
const SHOULDER_DEPTH = 1.1;
export function cliffSharpCells( fp: Footprint ): ( x: number, y: number, z: number ) => boolean {

	const t = terrainSample();
	return ( x, y, z ) => {

		if ( y < - 1.8 ) return false;
		const d = fp.dist( x, z );
		if ( d <= - 3.4 || d >= 3.2 ) return false;
		terrainAt( fp.terrain, Math.min( 0, d ), x, z, t );
		return cliffShare( t ) > 0 && y < landTop( t ) - SHOULDER_DEPTH;

	};

}

// The island mesh's column range (SurfaceNets.ts `columnRange`): a column more than 3.5 m inside
// the coast holds no wall face (the cliff's scars and ledges stay within 3.4 m of it,
// cliffSharpCells), only the land's top (the height map), so the mesh samples it from 0.35 m below
// that top to 0.6 m above. tools/island/verify-world-chunks.mjs --long checks that every chunk comes
// out bit-identical with and without.
export function islandColumnRange( fp: Footprint ): ( x: number, z: number ) => readonly [ number, number ] | null {

	const range: [ number, number ] = [ 0, 0 ];
	return ( x, z ) => {

		if ( fp.dist( x, z ) >= - 3.5 ) return null;
		const top = landHeight( fp, x, z );
		range[ 0 ] = top - 0.35; range[ 1 ] = top + 0.6;
		return range;

	};

}

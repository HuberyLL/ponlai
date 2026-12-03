// The island's solid geometry as signed distance functions (metres, y up, sea level at 0).
// Everything here runs in the mesh worker: the island block and the land's distance (the sea floor
// is Bathymetry.ts, the submerged stones Stones.ts). The island's shape is the land
// (LandLattice.ts), its coast's kinds the coast field (CoastField.ts).
//
// Everything here is generic, so any land builds itself the same way: the footprint and the
// cliffs derive from the land, the coast field, the island's SDF and noise fields with fixed seeds
// (hashes of position in world-anchored cells), never from coordinates placed by hand. The
// island's top is the height map (Heights.ts): a plateau that rises or falls only in a band along
// the coast, by the coast's kind. A sea cliff's face is the cliff wall (Cliff.ts), laid over the
// height map where the coast is a cliff.

import { Field2D, roundCorners } from './Field2D.ts';
import { noise3, smoothstep, type Bounds } from '../../render/data.ts';
import { CliffWall } from './Cliff.ts';
import { LAND, type LandLattice } from './LandLattice.ts';
import { coastSample, sampleCoast, type CoastField, type CoastSample } from './CoastField.ts';
import { landTop, duneGrass, bankBare, shelfCeiling, FOOT, LAND_PEAK, PLATEAU, SHALLOWS } from './Heights.ts';
import { seaFloor, type SeaGrid } from './Seabed.ts';
import type { FarGrid } from './Bathymetry.ts';
import type { SDF } from './types.ts';

const grow = ( b: Bounds, m: number ): Bounds => ( { x0: b.x0 - m, z0: b.z0 - m, x1: b.x1 + m, z1: b.z1 + m } );

/** What a world is generated from besides its land: the coast field, the sea grid the floor reads
 * beyond a chunk's window (Seabed.ts) and the far floor's grid, each built once per world
 * (WorldLand.ts `worldLand`). */
export interface WorldGrids { coast: CoastField; sea: SeaGrid; far: FarGrid }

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
// world's grids, the coast's band (Heights.ts `bandWidth`) lies inside it, and the sea floor reads
// the sea grid's distance by then (Seabed.ts `seaDistance`).
export const LAND_REACH = 24;
/** How far from the land the island's solid reaches (m): the shallows end SHALLOWS[ 1 ] m out
 * (Heights.ts `shelfCeiling`), and the cliff wall's wobble (0.52 m) and batter (1.2 m over its
 * height) stay well inside; a chunk with no land this near has no island surface (Chunks.ts). */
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

// a coast sample for the functions below (each fills it before it reads it)
const scratch = coastSample();

/** The height map at ( x, z ): the land's top (Heights.ts) or the sea floor (Seabed.ts), from the
 * footprint's distance and the world's grids. */
export function landHeight( fp: Footprint, x: number, z: number ): number {

	const d = fp.dist( x, z );
	return d <= 0 ? landTop( - d, sampleCoast( fp.coast, x, z, scratch ), x, z ) : seaFloor( fp.coast, fp.sea, fp.dist, x, z );

}

/** The height map over a footprint, as a height function. */
export const landHeights = ( fp: Footprint ): HeightFn => ( x, z ) => landHeight( fp, x, z );

/** The cliff wall's top (Cliff.ts `CliffWall`): the land's top at ( x, z ), continued past the coast
 * at its height there. */
export function wallTop( fp: Footprint ): HeightFn {

	const c = coastSample();
	return ( x, z ) => landTop( Math.max( 0, - fp.dist( x, z ) ), sampleCoast( fp.coast, x, z, c ), x, z );

}

// How much a coast is a sea cliff, for the wall (Cliff.ts): none below a cliff weight of 0.25, all
// from 0.75. Below it the height map alone is the coast.
const cliffShare = ( c: CoastSample ) => smoothstep( 0.25, 0.75, c.cliff );

// Where the coast is a cliff, the height map under the wall is lowered to the cliff's foot over
// the band the wall's scars and ledges reach (3.4 m from the coast, Cliff.ts), easing back to the
// land's top over the next metre: the wall's face, not the map's step, is the cliff there.
const WALL_BAND = [ 3.4, 4.4 ] as const;

/** Whether people can walk at ( x, z ): on the land above WALK_LEVEL, its slope under WALK_SLOPE,
 * and WALK_MARGIN inside the coast where it is a cliff (so feet never hang over the rim). */
export function walkableAt( fp: Footprint, x: number, z: number ): boolean {

	const d = fp.dist( x, z );
	if ( d >= 0 ) return false;
	const c = sampleCoast( fp.coast, x, z, scratch );
	if ( cliffShare( c ) > 0 && d > - WALK_MARGIN ) return false;
	if ( landTop( - d, c, x, z ) < WALK_LEVEL ) return false;
	const e = 0.25;
	const gx = landHeight( fp, x + e, z ) - landHeight( fp, x - e, z ), gz = landHeight( fp, x, z + e ) - landHeight( fp, x, z - e );
	return gx * gx + gz * gz < 4 * e * e * WALK_SLOPE * WALK_SLOPE;

}
// the lowest ground people walk on (m above the sea: clear of the swash), the steepest slope (rise
// over run), and how far inside a cliff's edge they keep (m)
const WALK_LEVEL = 0.3, WALK_SLOPE = 0.5, WALK_MARGIN = 0.9;

/** Whether turf grows at ( x, z ): on the land above the swash, on a beach only from its berm's
 * end inland (the sand is bare), on a grass bank only inland of where its sod ends, near the top
 * of its earth step (Heights.ts `bankBare`). */
export function turfAt( fp: Footprint, x: number, z: number ): boolean {

	return turfShare( fp, x, z ) > 0;

}

/** Whether the meadow's grass grows at ( x, z ): where the turf does (`turfAt`), thinned over a
 * beach's dune ridge to clumps of dune grass on the sand (Heights.ts `duneGrass`; the clumps a metre
 * or so across, from a fixed-seed noise), as many as the ridge's share. */
export function grassAt( fp: Footprint, x: number, z: number ): boolean {

	const share = turfShare( fp, x, z );
	if ( share <= 0 ) return false;
	if ( share >= 1 ) return true;
	const clump = noise3( x * 0.9 + 5.3, 3.1, z * 0.9 - 7.7 ) * 0.5 + 0.5 + noise3( x * 2.7 - 1.9, 8.4, z * 2.7 + 6.2 ) * 0.06;
	return clump > 0.8 - 0.6 * share;

}

// 0 where no turf grows, 1 where the meadow's turf does, between them on a beach's dune ridge
function turfShare( fp: Footprint, x: number, z: number ): number {

	const d = fp.dist( x, z );
	if ( d >= 0 ) return 0;
	const c = sampleCoast( fp.coast, x, z, scratch );
	if ( c.beach > 0.5 && - d < 0.85 * c.beachWidth + 0.75 ) return 0;
	if ( c.bank > 0.5 && - d < bankBare( x, z ) ) return 0;
	if ( landTop( - d, c, x, z ) <= WALK_LEVEL ) return 0;
	return 1 - ( 1 - duneGrass( - d, c.beachWidth ) ) * smoothstep( 0.25, 0.6, c.beach );

}

// ------------------------------------------------------------------ island block

// The island block: the height map's solid (the land's top and the shallows, the floor above the
// shallows' ceiling, Heights.ts `shelfCeiling`, down to ISLAND_BOTTOM) and, where the coast is a cliff, the weathered sea cliff
// (Cliff.ts) laid over it, its top the height map's land top. Everything derives from the footprint
// and the coast field, so any land gets the same kinds of coast. `area` is the box the SDF is
// evaluated in, grown by 25 m (by default the whole land's). Every value is a function of the point
// alone, as chunk meshes need (their neighbours evaluate the same points in another order).
// The map's solid is y below the map, cut off where the map lies below the shallows' ceiling (the
// sea floor's tiles draw that, Bathymetry.ts): its cut face stands on the line where the floor
// crosses the ceiling, under the floor's lip over the island's edge (Bathymetry.ts SEAM_LIP), never
// seen. From SHALLOWS[ 1 ] out the ceiling lies over the floor everywhere: the column is empty.
export function makeIslandSDF( fp: Footprint, area: Bounds = grow( fp.bounds, 25 ) ): SDF {

	const c = coastSample();
	const wall = new CliffWall( ( x, z ) => fp.dist( x, z ), coastWobble, wallTop( fp ), area );
	// the column's map (lowered under the wall) and the wall's share, for the last ( x, z )
	let cx = NaN, cz = NaN, map = 0, ceiling = 0, share = 0;
	const column = ( x: number, z: number ) => {

		if ( x === cx && z === cz ) return;
		cx = x; cz = z;
		const d = fp.dist( x, z );
		sampleCoast( fp.coast, x, z, c );
		ceiling = shelfCeiling( d );
		map = d <= 0 ? landTop( - d, c, x, z ) : seaFloor( fp.coast, fp.sea, fp.dist, x, z );
		share = cliffShare( c );
		if ( share > 0 && d < 0 ) {

			const lower = share * ( 1 - smoothstep( WALL_BAND[ 0 ], WALL_BAND[ 1 ], - d ) );
			map -= lower * ( map - FOOT );

		}

	};

	const islandSDF: SDF = ( x, y, z ) => {

		column( x, z );
		const solid = Math.max( y - map, ISLAND_BOTTOM - y, ceiling - map );
		return share > 0 ? Math.min( solid, Math.max( wall.at( x, y, z ), ISLAND_BOTTOM - y ) ) : solid;

	};

	islandSDF.tint = ( x, y, z ) => 0.5 + noise3( x * 0.2 + 9.3, y * 0.16, z * 0.2 ) * 0.3;
	islandSDF.shed = ( x, z ) => wall.shed( x, z );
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
	// coast's exposure to the waves (the spray zone climbs higher where it is exposed) and whether
	// it lies in a pocket (whose occlusion the material lifts, so it does not read as a hole).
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

	};
	return islandSDF;

}

// Beyond this distance from the footprint's coast (m) the island's solid is known from the
// footprint and the height map alone: CliffWall's column is plain where its offset s = d -
// coastWobble lies beyond +-3 m (no scar, notch or relief, Cliff.ts `column` and `at`), the wall
// there is max( s, y - top ) with the map's land top, and the wobble stays under 0.52 m. Inland the
// map lowered under the wall lies under the wall's top, so the solid's top is the map's; at sea the
// wall is empty and the map's solid is the shallows.
const SOLID_BAND = 3.6;

/** The island solid's side at ( x, z ) for any height between ISLAND_BOTTOM and the land's top
 * (the height map), from the footprint alone: -1 inside, 1 outside, 0 within SOLID_BAND of the
 * coast or over the shallows (the island's SDF must be sampled there). Exactly the sign of
 * `makeIslandSDF( fp, ... )` where not 0, so a sampler that needs only the sign skips the wall
 * wherever this answers. */
export function solidSide( fp: Footprint, x: number, z: number ): number {

	const d = fp.dist( x, z );
	if ( d < - SOLID_BAND ) return - 1;
	if ( d <= SOLID_BAND ) return 0;
	return d >= SHALLOWS[ 1 ] || landHeight( fp, x, z ) <= shelfCeiling( d ) ? 1 : 0;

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

	const c = coastSample();
	return ( x, y, z ) => {

		if ( y < - 1.8 ) return false;
		const d = fp.dist( x, z );
		if ( d <= - 3.4 || d >= 3.2 ) return false;
		sampleCoast( fp.coast, x, z, c );
		return cliffShare( c ) > 0 && y < landTop( Math.max( 0, - d ), c, x, z ) - SHOULDER_DEPTH;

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

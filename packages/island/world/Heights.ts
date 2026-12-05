// The levels the island's ground is built between: the plateau's and the shallows' ceiling.
//
// The land is a plateau PLATEAU m above the sea with a very gentle swell (GROUND: under a house's
// 8 m footprint it rises and falls by at most about 10 cm, which Playability.ts measures). How the
// plateau rolls over into the coast, the beach and the sea floor are the terrain's (Terrain.ts),
// which reads the plateau's level here.
// The island's solid draws the terrain above the shallows' ceiling (`shelfCeiling`) and the floor's
// tiles what lies below it (Bathymetry.ts); `seamSink` is how the two part at their seam.
// Every value is exact arithmetic of the point, so a chunk and the main thread get the same bits
// from the same inputs.

import { noise3, smoothstep } from '../../render/data.ts';

/** The plateau's level above the sea (m). */
export const PLATEAU = 2;
// The plateau's swell: a noise of wavelength `scale` (m) and amplitude `height` (m), with a finer
// one over it.
export const GROUND = { height: 0.1, scale: 70, fine: 0.015, fineScale: 11 };
/** Over the highest the land's top reaches (m): the plateau's swell, with a margin. */
export const LAND_PEAK = PLATEAU + GROUND.height + GROUND.fine + 0.4;
/** The height map under a cliff's wall (m above the sea): the wall's own foot stands on it
 * (WorldShapes.ts `makeIslandSDF`). */
export const FOOT = 0.2;
/** The shallows' ceiling near the coast (m): the island's solid draws the floor above it, the
 * floor's tiles what lies below (Bathymetry.ts). It lies just under the sea, so the floor's tiles
 * draw the whole ground under the water in their own material, up to the waterline and the foot of
 * the cliffs, and the island's solid what stands above it: a ceiling 1.6 m down gave the shallows
 * above it to the island's solid, whose sand, lit and textured as the beach's, met the floor's in a
 * line along the coast through the clear water. */
export const SHELF_CEILING = - 0.1;
/** The distances from the coast (m) over which the shallows' ceiling rises from SHELF_CEILING to
 * the sea's level (`shelfCeiling`): the island's solid ends by SHALLOWS[ 1 ] m out whatever the
 * floor's shape, and the floor's tiles draw the rest, a beach's sand shallows that stay a metre or
 * so deep for tens of metres. */
export const SHALLOWS = [ 8, 16 ] as const;

// How the island's solid and the floor's tiles part at their seam, the line where the height map
// crosses the shallows' ceiling. Each is the height map on its own side of the line and sinks under
// the other past it, by `dip` times the square of how far the map has passed the ceiling (m of
// height), and by `plunge` times the cube of what exceeds `from`, which takes it out of the way.
// So the two cross where both are the height map and both have its slope: the seam has no step,
// no lip and no face, and where the two meshes' triangles place the crossing a few decimetres
// apart, the ground on top is the same ground. (A floor that ran on over the solid's cut edge and
// folded back under it left a ridge along the seam, seen through the shallows as a dark line.)
const SEAM = { dip: 1.2, from: 0.3, plunge: 12 } as const;

/** How far a mesh lies under the height map where the map has passed the shallows' ceiling by `u`
 * m into the other mesh's side (see SEAM); 0 on its own side. */
export function seamSink( u: number ): number {

	if ( u <= 0 ) return 0;
	const over = Math.max( 0, u - SEAM.from );
	return SEAM.dip * u * u + SEAM.plunge * over * over * over;

}

/** The plateau's level at ( x, z ) (m). */
export function plateau( x: number, z: number ): number {

	const G = GROUND;
	return PLATEAU + G.height * noise3( x / G.scale + 3.7, 6.1, z / G.scale - 8.2 ) + G.fine * noise3( x / G.fineScale - 1.3, 2.9, z / G.fineScale + 4.4 );

}

/** The shallows' ceiling at signed distance d from the coast (m): SHELF_CEILING out to
 * SHALLOWS[ 0 ], rising to the sea's level by SHALLOWS[ 1 ] (beyond it the floor lies lower
 * everywhere: Terrain.ts keeps the sand and the rock under the sea there). The island's solid is
 * the height map above it (WorldShapes.ts `makeIslandSDF`), the floor's tiles the height map below
 * it (Bathymetry.ts `seabedFloor`); past it each sinks under the other (`seamSink`). */
export function shelfCeiling( d: number ): number {

	return SHELF_CEILING * ( 1 - smoothstep( SHALLOWS[ 0 ], SHALLOWS[ 1 ], d ) );

}

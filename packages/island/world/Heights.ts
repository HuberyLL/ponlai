// The levels the island's ground is built between: the plateau's and the shallows' ceiling.
//
// The land is a plateau PLATEAU m above the sea with a very gentle swell (GROUND: under a house's
// 8 m footprint it rises and falls by at most about 10 cm, which Playability.ts measures). How the
// plateau rolls over into the coast, the beach and the sea floor are the terrain's (Terrain.ts),
// which reads the plateau's level here.
// The island's solid draws the terrain above the shallows' ceiling (`shelfCeiling`) and the floor's
// tiles what lies below it (Bathymetry.ts).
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
/** The shallows' ceiling near the coast (m): the island's solid draws the floor above it (the
 * shallows), the floor's tiles what lies below (Bathymetry.ts). Stone crowns keep their own, lower
 * budget (-1.30 m, Stones.ts), so nothing ever reaches the surface. */
export const SHELF_CEILING = - 1.6;
/** The distances from the coast (m) over which the shallows' ceiling rises from SHELF_CEILING to
 * the sea's level (`shelfCeiling`): the island's solid ends by SHALLOWS[ 1 ] m out whatever the
 * floor's shape, and the floor's tiles draw the rest, a beach's sand shallows that stay a metre or
 * so deep for tens of metres. */
export const SHALLOWS = [ 8, 16 ] as const;

/** The plateau's level at ( x, z ) (m). */
export function plateau( x: number, z: number ): number {

	const G = GROUND;
	return PLATEAU + G.height * noise3( x / G.scale + 3.7, 6.1, z / G.scale - 8.2 ) + G.fine * noise3( x / G.fineScale - 1.3, 2.9, z / G.fineScale + 4.4 );

}

/** The shallows' ceiling at signed distance d from the coast (m): SHELF_CEILING out to
 * SHALLOWS[ 0 ], rising to the sea's level by SHALLOWS[ 1 ] (beyond it the floor lies lower
 * everywhere: Terrain.ts keeps the sand and the rock under the sea there). The island's solid is
 * the height map above it (WorldShapes.ts `makeIslandSDF`), the floor's tiles fold back under the
 * island over it (Bathymetry.ts `seabedFloor`). */
export function shelfCeiling( d: number ): number {

	return SHELF_CEILING * ( 1 - smoothstep( SHALLOWS[ 0 ], SHALLOWS[ 1 ], d ) );

}

import { LAND, LAND_N, type LandLattice } from './LandLattice.ts';
import { buildFarGrid } from './Bathymetry.ts';
import { buildSeaGrid, seaFloor } from './Seabed.ts';
import { generateIsland } from './Playability.ts';
import type { WorldSize } from './IslandShape.ts';
import type { WorldGrids } from './WorldShapes.ts';

// The land of a seed and a size, and the world's grids over it.
//
// The island the playability check keeps for the seed and the size (Playability.ts
// `generateIsland`), and the grids every chunk reads whole (WorldShapes.ts `WorldGrids`): its coast
// field, the sea grid (Seabed.ts: the land lattice's own distance, beyond the lattice growing with
// the distance from its edge, and the coast's blurs) and the far floor's grid, the sea floor on the
// far floor's lattice from that distance. The chunks' worker builds the world's land from it
// (chunkWorker.ts `buildLand`), and the headless game its ground (the game's sim/grid.ts), so both
// stand on the same heights.

export interface WorldLand {
	land: LandLattice;
	grids: WorldGrids;
	// which of the seed's candidates the check kept (Playability.ts)
	candidate: number;
}

/** The land of `seed` and `size` and its grids. */
export function worldLand( seed: number, size: WorldSize ): WorldLand {

	const island = generateIsland( seed, size ), land = island.land;
	const coarse = land.signedDistance( { i0: 0, j0: 0, i1: LAND_N, j1: LAND_N } ), H = LAND.half;
	const dist = ( x: number, z: number ) => coarse.sample( x, z ) + Math.hypot( Math.max( - H - x, 0, x - H ), Math.max( - H - z, 0, z - H ) );
	const sea = buildSeaGrid( island.coast, dist );
	// (under the land the far grid holds the sea floor at the coast, never drawn)
	const far = buildFarGrid( ( x, z ) => seaFloor( island.coast, sea, dist, x, z ) );
	return { land, grids: { coast: island.coast, sea, far }, candidate: island.candidate };

}

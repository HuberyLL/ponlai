import type { LandLattice } from './LandLattice.ts';
import { buildFarGrid } from './Bathymetry.ts';
import { generateIsland } from './Playability.ts';
import { terrainAt, terrainSample } from './Terrain.ts';
import type { WorldSize } from './IslandShape.ts';
import type { WorldGrids } from './WorldShapes.ts';

// The land of a seed and a size, and the world's grids over it.
//
// The island the playability check keeps for the seed and the size (Playability.ts
// `generateIsland`), and the grids every chunk reads whole (WorldShapes.ts `WorldGrids`): the
// terrain's rasters (Terrain.ts: the land lattice's own distance, beyond the lattice growing with
// the distance from its edge, its blurs and the coast's shares) and the far floor's grid, the
// terrain's ground on the far floor's lattice from that distance. The chunks' worker builds the
// world's land from it (chunkWorker.ts `buildLand`), and the headless game its ground (the game's
// sim/grid.ts), so both stand on the same heights.

export interface WorldLand {
	land: LandLattice;
	grids: WorldGrids;
	// which of the seed's candidates the check kept (Playability.ts)
	candidate: number;
}

/** The land of `seed` and `size` and its grids. */
export function worldLand( seed: number, size: WorldSize ): WorldLand {

	const { land, dist, terrain, candidate } = generateIsland( seed, size ), t = terrainSample();
	// (under the land the far grid holds the land's ground, never drawn)
	const far = buildFarGrid( ( x, z ) => terrainAt( terrain, dist( x, z ), x, z, t ).height );
	return { land, grids: { terrain, far }, candidate };

}

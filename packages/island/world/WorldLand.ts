import type { LandLattice } from './LandLattice.ts';
import { buildFarGrid } from './Bathymetry.ts';
import { generateIsland } from './Playability.ts';
import { terrainAt, terrainSample } from './Terrain.ts';
import type { WorldSize } from './IslandShape.ts';
import { buildFootprint, type Footprint, type WorldGrids } from './WorldShapes.ts';
import { placeOnLand, type LandPlacement, type PlantOptions } from './LandPlacement.ts';

// The land of a seed and a size, the world's grids over it and what stands on it.
//
// The island the playability check keeps for the seed and the size (Playability.ts
// `generateIsland`), the grids every chunk reads whole (WorldShapes.ts `WorldGrids`): the
// terrain's rasters (Terrain.ts: the land lattice's own distance, beyond the lattice growing with
// the distance from its edge, its blurs and the coast's shares) and the far floor's grid, the
// terrain's ground on the far floor's lattice from that distance; and what stands on the land,
// placed from the land and its grids alone (LandPlacement.ts: the culms, the island's plants, the
// stone outcrops and the roster of the resources among them, by the page's plant options). The
// chunks' worker builds the world's land from it (chunkWorker.ts `buildLand`), and the headless
// game its ground (the game's sim/grid.ts), so both stand on the same heights and hold the same
// plants, stones and resources.

export interface WorldLand {
	land: LandLattice;
	grids: WorldGrids;
	// which of the seed's candidates the check kept (Playability.ts)
	candidate: number;
	// what stands on it and its roster of resources (LandPlacement.ts, Resources.ts)
	placed: LandPlacement;
	// the land's footprint the placement stood on (WorldShapes.ts `buildFootprint`; null for a land
	// without its plants, which builds none), for what is made from the placement after it (the
	// outcrops' meshes: chunkWorker.ts `buildLand`)
	footprint: Footprint | null;
}

/** The land of `seed` and `size`, its grids and what stands on it with the plant `options`. */
export function worldLand( seed: number, size: WorldSize, options: PlantOptions = {} ): WorldLand {

	const { land, dist, terrain, candidate } = generateIsland( seed, size ), t = terrainSample();
	// (under the land the far grid holds the land's ground, never drawn)
	const far = buildFarGrid( ( x, z ) => terrainAt( terrain, dist( x, z ), x, z, t ).height );
	const grids = { terrain, far }, footprint = options.plants === false ? null : buildFootprint( land, grids );
	return { land, grids, candidate, placed: placeOnLand( land, grids, options, footprint ?? undefined ), footprint };

}

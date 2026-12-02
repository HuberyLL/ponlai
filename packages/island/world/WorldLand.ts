import { LAND, LAND_N, type LandLattice } from './LandLattice.ts';
import { buildFarGrid } from './Bathymetry.ts';
import { coastSample, sampleCoast } from './CoastField.ts';
import { outerSpurs, seaFloor } from './Heights.ts';
import { generateIsland } from './Playability.ts';
import type { WorldSize } from './IslandShape.ts';
import type { WorldGrids } from './WorldShapes.ts';

// The land of a seed and a size, and the world's grids over it.
//
// The island the playability check keeps for the seed and the size (Playability.ts
// `generateIsland`), and the grids every chunk reads whole (WorldShapes.ts `WorldGrids`): its coast
// field and the far floor's grid, the height map's floor on the land lattice's own distance (beyond
// the lattice the distance keeps growing with the distance from its edge). The chunks' worker builds
// the world's land from it (chunkWorker.ts `buildLand`), and the headless game its ground (the game's
// sim/grid.ts), so both stand on the same heights.

export interface WorldLand {
	land: LandLattice;
	grids: WorldGrids;
	// which of the seed's candidates the check kept (Playability.ts)
	candidate: number;
}

// the step of the distance's gradient (m): the far grid's own lattice
const SPUR_STEP = 4;

/** The land of `seed` and `size` and its grids. */
export function worldLand( seed: number, size: WorldSize ): WorldLand {

	const island = generateIsland( seed, size ), land = island.land;
	const coarse = land.signedDistance( { i0: 0, j0: 0, i1: LAND_N, j1: LAND_N } ), H = LAND.half, c = coastSample();
	const dist = ( x: number, z: number ) => coarse.sample( x, z ) + Math.hypot( Math.max( - H - x, 0, x - H ), Math.max( - H - z, 0, z - H ) );
	// the outer slope's spurs run down it from the nearest coast point, found along the distance's
	// gradient (central differences over SPUR_STEP m)
	const e = SPUR_STEP;
	const floorAt = ( d: number, x: number, z: number ) => {

		const gx = ( dist( x + e, z ) - dist( x - e, z ) ) / ( 2 * e ), gz = ( dist( x, z + e ) - dist( x, z - e ) ) / ( 2 * e );
		const g = Math.hypot( gx, gz ) || 1;
		return seaFloor( d, sampleCoast( island.coast, x, z, c ), x, z ) + outerSpurs( d, x, z, x - d * gx / g, z - d * gz / g );

	};
	const grids: WorldGrids = { coast: island.coast, far: buildFarGrid( dist, floorAt ) };
	return { land, grids, candidate: island.candidate };

}

import type { Bounds } from '../../render/data.ts';
import type { ThingSites } from '../things/Placed.ts';
import { withGroves } from '../things/bamboo/Groves.ts';
import { outcropResource, placeOutcrops, type Outcrop } from '../things/outcrop/Place.ts';
import { plantLand } from './IslandPlants.ts';
import { LAND, type LandLattice } from './LandLattice.ts';
import { withPlants } from './PlantSwitch.ts';
import { rosterOf, type Resource } from './Resources.ts';
import { landRimDistance } from './RimGround.ts';
import { SEABED_TILE } from './SeabedTile.ts';
import { buildFootprint, coastGround, groundDistance, landHeight, walkableAt, ISLAND_REACH, LAND_REACH, type Footprint, type WorldGrids } from './WorldShapes.ts';

// What stands on a land, placed from the land and its grids alone: the plants, the outcrops and the
// roster.
//
// The chunks' worker runs it in the land's job (chunkWorker.ts `buildLand`), so it is cached with the
// land's record under the generator's hash and its options' key (WorldChunks.ts), and node builds the
// same in `worldLand` (WorldLand.ts), with no chunk. No three.js.
// - The distance from the edge of the turf's top is found from the footprint alone (RimGround.ts
//   `landRimDistance`), which is the rim ground's own wherever a plant of this placement stands; where
//   people walk is the footprint's (`walkableAt`), the game's ground grid's own (game/sim/grid.ts).
// - The stone outcrops come after every plant (things/outcrop/Place.ts): they keep clear of the plants
//   and move none of them.
// - The feet stand on the land's height here; the page seats them on its own height map (IslandPlants.ts
//   `plantIsland`).
// - The roster (`resources`) is listed from these lists (Resources.ts), so the page and the headless game
//   read the same one from the land's record.

/** The options that change the placement: whether the land holds its plants (`plants=off`) and the
 * groves' look (`bamboo=cover,height`, things/bamboo/Groves.ts `loadBambooLook`); by default the
 * page's. */
export interface PlantOptions { plants?: boolean; bamboo?: string | null }

/** What stands on a land: the island's plants but the shade's last lattice (IslandPlants.ts), the stone
 * outcrops and the roster of the resources among them. */
export interface LandPlacement {
	plants: ThingSites;
	outcrops: Outcrop[];
	resources: Resource[];
}

/** What stands on `land` with its `grids`, on its `footprint` (built here when not given). */
export function placeOnLand( land: LandLattice, grids: WorldGrids, { plants = true, bamboo = null }: PlantOptions = {}, footprint?: Footprint ): LandPlacement {

	const fp = plants ? footprint ?? buildFootprint( land, grids ) : null;
	return withPlants( plants, () => withGroves( grids.terrain, bamboo, () => {

		if ( ! fp ) return { plants: plantLand( { terrain: grids.terrain, box: { x0: 0, z0: 0, x1: 0, z1: 0 }, rim: () => 0, height: () => 0, sand: () => 0, walk: () => false } ), outcrops: [], resources: [] };
		const rim = landRimDistance( fp ), height = ( x: number, z: number ) => landHeight( fp, x, z );
		// the chunks that may hold the island, in the chunks' order
		const reach = ISLAND_REACH + LAND.cell, b = fp.bounds, T = SEABED_TILE;
		const ci0 = Math.floor( ( b.x0 - reach ) / T ), ci1 = Math.ceil( ( b.x1 + reach ) / T );
		const cj0 = Math.floor( ( b.z0 - reach ) / T ), cj1 = Math.ceil( ( b.z1 + reach ) / T );
		const box: Bounds = { x0: ci0 * T, z0: cj0 * T, x1: ci1 * T, z1: cj1 * T };
		const g = grids.terrain, coast = { sand: 0, bank: 0 };
		const placed = plantLand( {
			terrain: g, box, rim, height, walk: ( x, z ) => walkableAt( fp, x, z ),
			sand: ( x, z ) => {

				const d = groundDistance( fp, x, z );
				if ( Math.abs( d ) >= LAND_REACH ) return 0;
				coastGround( g, d, x, z, coast );
				return coast.sand;

			},
		} );
		const outcrops = placeOutcrops( { land, fp, terrain: g, rim, height, box, plants: placed } );
		return { plants: placed, outcrops, resources: [ ...rosterOf( placed ), ...outcrops.map( outcropResource ) ] };

	} ) );

}

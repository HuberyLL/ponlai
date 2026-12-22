import type { Bounds } from '../../render/data.ts';
import type { ThingSites } from '../things/Placed.ts';
import { plantCulms, withPlanting, type CulmSite } from './BambooGroves.ts';
import { plantLand } from './IslandPlants.ts';
import { LAND, type LandLattice } from './LandLattice.ts';
import { placeOutcrops, type Outcrop } from './Outcrops.ts';
import { rosterOf, type Resource } from './Resources.ts';
import { landRimDistance } from './RimGround.ts';
import { SEABED_TILE } from './SeabedTile.ts';
import { buildFootprint, coastGround, groundDistance, landHeight, walkableAt, ISLAND_REACH, LAND_REACH, type Footprint, type WorldGrids } from './WorldShapes.ts';

// What stands on a land, placed from the land and its grids alone: the culms, the plants, the outcrops and the roster.
//
// The land's placement: the bamboo's culms (BambooGroves.ts `plantCulms`) and the island's other
// plants but the shade's last lattice (IslandPlants.ts `plantLand`), from the land, its grids and
// the footprint built from them (WorldShapes.ts `buildFootprint`) and nothing a chunk makes. The
// chunks' worker runs it in the land's job (chunkWorker.ts `buildLand`), so it is cached with the
// land's record under the generator's hash and its options' key (WorldChunks.ts), and node builds
// the same in `worldLand` (WorldLand.ts), with no chunk.
// - Where the plants read the land: the gates' height is the land's (WorldShapes.ts
//   `landHeight`), the beach's sand is the coast's ground at the footprint's distance
//   (`groundDistance`), and the distance from the edge of the turf's top is the rim ground's found
//   from the footprint alone (RimGround.ts `landRimDistance`), which is the rim ground's own
//   wherever a plant of this placement stands; where people walk is the footprint's
//   (`walkableAt`), the game's ground grid's own (game/sim/grid.ts).
// - The lattices run over the box of the chunks that may hold the island (those within
//   ISLAND_REACH and a land cell of the land's box), the culms over each of those chunks in the
//   chunks' order ( cj, ci ), each in the lattice's row order, as the page's chunks hold them: a
//   chunk without the island's top holds no plant, so its cells add none.
// - After every plant, the stone outcrops (Outcrops.ts `placeOutcrops`), which keep clear of the
//   plants and move none of them.
// - The feet stand on the land's height here; the page seats them on its own height map
//   (Bamboo.ts `islandCulms`, IslandPlants.ts `plantIsland`).
// - Its options (`PlantOptions`) are the page's: `plants=off` (no plant and no outcrop) and the
//   groves' look (`bamboo=`), set for the placement alone (BambooGroves.ts `withPlanting`).
// - The roster (`resources`) is what of it the game's rules may take, listed from these lists
//   (Resources.ts `rosterOf`, whose header maps the draw lists to it), so the page and the headless
//   game read the same one from the land's record.
// Plain numbers and no three.js.

/** The options that change the placement: whether the land holds its plants (`plants=off`) and the
 * groves' look (`bamboo=cover,height`, BambooGroves.ts `loadBambooLook`); by default the page's. */
export interface PlantOptions { plants?: boolean; bamboo?: string | null }

/** What stands on a land from the land alone: the culms (in the chunks' order, then the lattice's
 * rows), the island's plants but the shade's last lattice, each foot on the land's height, the stone
 * outcrops and the roster of the resources among them. */
export interface LandPlacement {
	culms: CulmSite[];
	plants: ThingSites;
	outcrops: Outcrop[];
	resources: Resource[];
}

/** What stands on `land` with its `grids` (see the header), on its footprint `footprint` (built
 * here when not given; WorldShapes.ts `buildFootprint`). */
export function placeOnLand( land: LandLattice, grids: WorldGrids, { plants = true, bamboo = null }: PlantOptions = {}, footprint?: Footprint ): LandPlacement {

	// (a land without its plants places none: no footprint to build)
	const fp = plants ? footprint ?? buildFootprint( land, grids ) : null;
	return withPlanting( grids.terrain, { plants, bamboo }, () => {

		const culms: CulmSite[] = [];
		if ( ! fp ) return { culms, plants: plantLand( { terrain: grids.terrain, box: { x0: 0, z0: 0, x1: 0, z1: 0 }, rim: () => 0, height: () => 0, sand: () => 0, walk: () => false } ), outcrops: [], resources: [] };
		const rim = landRimDistance( fp ), height = ( x: number, z: number ) => landHeight( fp, x, z );
		// the chunks that may hold the island, in the chunks' order
		const reach = ISLAND_REACH + LAND.cell, b = fp.bounds, T = SEABED_TILE;
		const ci0 = Math.floor( ( b.x0 - reach ) / T ), ci1 = Math.ceil( ( b.x1 + reach ) / T );
		const cj0 = Math.floor( ( b.z0 - reach ) / T ), cj1 = Math.ceil( ( b.z1 + reach ) / T );
		for ( let cj = cj0; cj < cj1; cj ++ ) for ( let ci = ci0; ci < ci1; ci ++ ) {

			culms.push( ...plantCulms( rim, height, { x0: ci * T, z0: cj * T, x1: ( ci + 1 ) * T, z1: ( cj + 1 ) * T } ) );

		}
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
		return { culms, plants: placed, outcrops, resources: rosterOf( culms, placed, outcrops ) };

	} );

}

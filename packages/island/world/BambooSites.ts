import { surfaceHeights } from './ChunkMerge.ts';
import type { CulmSite } from './BambooGroves.ts';
import type { PlantBed } from './PlantBed.ts';
import type { WorldData } from './types.ts';

// Where each culm of the bamboo stands on the merged world, without anything drawn.
//
// The land's placement plants the culms (LandPlacement.ts, by BambooGroves.ts); here their feet are
// seated on the world's height map, and a plant bed clears its disc and adds its own. Bamboo.ts draws
// these sites, and the birds fly over them (life/birds/BirdsMotion.ts `plantStands`): this module
// imports no drawing code, so the birds' headless runs load it alone.

/** A disc cleared of the island's culms and the culms planted in it: the plant bed's (PlantBed.ts), or
 * the test hamlet's (HamletPlan.ts, none planted). */
export type Clearing = Pick<PlantBed, 'holds' | 'culms'>;

export type Sites = { culms: CulmSite[] };

/** The sites over `data`'s land (`islandCulms`); with a plant bed (PlantBed.ts), none inside the
 * disc it clears, and its own culms after them. The birds' headless runs read them too, with no bed
 * (tools/island/verify-sea-life.mjs `--birds`). */
export function plantSites( data: WorldData, bed: Clearing | null = null ): Sites {

	const culms = islandCulms( data );
	const sites: Sites = { culms: bed ? culms.filter( ( c ) => ! bed.holds( c.x, c.z ) ) : culms };
	if ( bed ) sites.culms.push( ...bed.culms );
	return sites;

}

/** The culms over `data`'s land, as the land's placement planted them (LandPlacement.ts: every land
 * chunk in the chunks' order), each foot on the world's height map. */
export function islandCulms( data: WorldData ): CulmSite[] {

	const top = surfaceHeights( data );
	return data.placed.culms.map( ( c ) => ( { ...c, y: top( c.x, c.z ) } ) );

}

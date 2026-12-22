import type { PlacedThing, ThingSite } from '../Placed.ts';
import { plainPlant, single } from '../Planting.ts';

// What the rest of the island asks of the shrubs.
//
// They stand in the woods' skirt and in the meadow's islands, which assure every world a few
// (arranged/Skirt.ts, arranged/MeadowIslands.ts).

export const shrub = {
	name: 'shrub',
	room: 2.4,
	resource: single,
	sink: ( site: ThingSite ) => 0.08 * site.scale,
	...plainPlant( { scale: [ 0.75, 1.3 ], prototypes: 2 }, { row: 1, width: 7, patch: 2.5, step: 2, jitter: 0.6, salt: [ 6400, 6000 ] } ),
} satisfies PlacedThing;

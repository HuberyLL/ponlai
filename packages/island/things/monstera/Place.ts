import type { PlacedThing, ThingSite } from '../Placed.ts';
import { plainPlant } from '../Planting.ts';

// What the rest of the island asks of the monsteras.
//
// They stand in the woods' shade alone (arranged/Shade.ts).

export const monstera = {
	name: 'monstera' as const,
	room: 1.6,
	sink: ( site: ThingSite ) => 0.04 * site.scale,
	...plainPlant( { scale: [ 0.8, 1.4 ], prototypes: 2 }, { row: 1, width: 6, patch: 2, step: 1.3, jitter: 0.6, salt: [ 6000, 6000 ] } ),
} satisfies PlacedThing;

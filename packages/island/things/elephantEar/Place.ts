import type { PlacedThing, ThingSite } from '../Placed.ts';
import { plainPlant } from '../Planting.ts';

// What the rest of the island asks of the elephant ears.
//
// They stand in the woods' shade alone (arranged/Shade.ts).

export const elephantEar = {
	name: 'elephantEar' as const,
	room: 1.7,
	sink: ( site: ThingSite ) => 0.04 * site.scale,
	...plainPlant( { scale: [ 0.95, 1.5 ], prototypes: 2 }, { row: 1, width: 6, patch: 2, step: 1.4, jitter: 0.6, salt: [ 6100, 6000 ] } ),
} satisfies PlacedThing;

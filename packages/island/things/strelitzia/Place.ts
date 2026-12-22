import type { PlacedThing, ThingSite } from '../Placed.ts';
import { plainPlant } from '../Planting.ts';

// What the rest of the island asks of the strelitzias.
//
// They stand in the woods' skirt and in the meadow's islands (arranged/Skirt.ts,
// arranged/MeadowIslands.ts).

export const strelitzia = {
	name: 'strelitzia' as const,
	room: 1.3,
	sink: ( site: ThingSite ) => 0.03 * site.scale,
	...plainPlant( { scale: [ 0.85, 1.15 ], prototypes: 2 }, { row: 1, width: 6, patch: 2, step: 1.1, jitter: 0.6, salt: [ 6300, 6000 ] } ),
} satisfies PlacedThing;

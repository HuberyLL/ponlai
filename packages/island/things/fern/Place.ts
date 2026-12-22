import type { PlacedThing } from '../Placed.ts';
import { plainPlant } from '../Planting.ts';

// What the rest of the island asks of the ferns.
//
// They stand in the woods' shade, under the broadleaf trees and along the cliffs' tops
// (arranged/Shade.ts), never in the sun: seen from above a fern reads as a dark star on the grass.

export const FERNS = { scale: [ 0.75, 1.45 ], prototypes: 3 } as const;

export const fern = {
	name: 'fern',
	room: 1.4,
	sink: () => 0.03,
	...plainPlant( FERNS, { row: 0, width: 5, spacing: 1.6, patch: 2, step: 1.1, jitter: 0.7, salt: [ 3000, 3000 ] } ),
} satisfies PlacedThing;

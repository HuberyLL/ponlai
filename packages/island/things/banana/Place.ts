import { GROVES, groveAt } from '../../world/BambooGroves.ts';
import { inlandDepth } from '../../world/Terrain.ts';
import type { PlacedThing, ThingGround, ThingSite } from '../Placed.ts';
import { alongGroves, drawn, plainPlant } from '../Planting.ts';

// Where the banana clumps stand, and what the rest of the island asks of them.
//
// In small groups on the open side of a grove's edge, where the meadow meets the culms (Planting.ts
// `alongGroves`), each clump where the groves' density is under `open`.

const BANANAS = {
	salt: 6607, cell: 8, chance: 1, clumps: [ 2, 5 ] as const, spread: 2.2, jitter: 0.8, out: [ 1.2, 3.5 ] as const, open: 0.15,
	scale: [ 0.85, 1.15 ] as const, prototypes: 2,
};

function place( ground: ThingGround ): ThingSite[] {

	const bananas: ThingSite[] = [];
	alongGroves( ground, BANANAS, ( x, z, rng ) => {

		const own = drawn( rng, BANANAS );
		if ( inlandDepth( ground.terrain, x, z ) < GROVES.ring[ 0 ] || ! ground.onTop( x, z, 1 ) || groveAt( x, z ) >= BANANAS.open || ! ground.keep( x, z ) ) return;
		bananas.push( { x, y: ground.height( x, z ), z, ...own } );

	} );
	return bananas;

}

export const banana = {
	name: 'banana',
	room: 3,
	place,
	trunk: { r: 0.5, beach: false },
	...plainPlant( BANANAS, { row: 0, width: 6, spacing: 3.5, patch: 2.5, step: 2.2, jitter: 0.5, salt: [ 4000, 4000 ] } ),
} satisfies PlacedThing;

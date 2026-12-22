import { GROVES, groveAt } from '../../world/BambooGroves.ts';
import { inlandDepth } from '../../world/Terrain.ts';
import type { PlacedThing, ThingGround, ThingSite } from '../Placed.ts';
import { alongGroves, plainPlant } from '../Planting.ts';

// Where the heliconias stand, and what the rest of the island asks of them.
//
// The middle layer with the bananas: in groups close in front of a grove's open edge (Planting.ts
// `alongGroves`), each clump where the groves' density is under `open`; and in the woods' skirt
// (arranged/Skirt.ts).

const HELICONIAS = { salt: 6611, cell: 7, chance: 0.55, clumps: [ 3, 6 ] as const, spread: 1.1, jitter: 0.6, out: [ 0.3, 1.8 ] as const, open: 0.4 };

function place( ground: ThingGround ): ThingSite[] {

	const heliconias: ThingSite[] = [];
	alongGroves( ground, HELICONIAS, ( x, z, rng ) => {

		if ( inlandDepth( ground.terrain, x, z ) < GROVES.ring[ 0 ] || groveAt( x, z ) >= HELICONIAS.open ) return;
		const own = heliconia.grow( rng );
		if ( ground.onTop( x, z, 0.8 ) && ground.keep( x, z ) ) heliconias.push( { x, y: ground.height( x, z ), z, ...own } );

	} );
	return heliconias;

}

export const heliconia = {
	name: 'heliconia' as const,
	room: 1.3,
	place,
	sink: ( site: ThingSite ) => 0.04 * site.scale,
	...plainPlant( { scale: [ 0.85, 1.2 ], prototypes: 2 }, { row: 1, width: 6, patch: 2, step: 1.1, jitter: 0.6, salt: [ 6200, 6000 ] } ),
} satisfies PlacedThing;

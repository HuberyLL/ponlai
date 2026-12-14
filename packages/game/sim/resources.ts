import type { Resource } from '../../island/land.ts';
import type { Sim } from './Sim.ts';

// The resources system: the land's roster by id, how much of each is left, and the ground they block.
//
// The resources system: what the land holds that the rules may take (the island's
// world/Resources.ts roster: bamboo clumps, pines, palms, shrubs), as the land's job lists it and
// the simulation is given it (types.ts IslandInput `resources`). The roster is the land's, never
// the game's state: a new game and a loaded one on the same world read the same, by the same ids
// (`get`), in the roster's order (`list`). This module names no kind.
//
// How much of a resource is left (`left`) is what decides whether its blocks stand: a block stands
// while more than its `over` is left (ResourceBlock), and a standing block blocks its ground on the
// grid (`resourceGround`: a disc of radius `r`, or the cell under its point for `r` 0), beside the
// buildings' (places.ts `obstructPlaces`, at a new game and at a load alike), so the islanders walk
// round trunks, culms and shrubs and none starts inside one.
//
// No rule takes from a resource yet, so every resource is whole: `left` answers its `full`, and
// nothing of it is saved. The first rule that takes from one keeps the amounts as a system's state
// (types.ts SimSystems, under `resources`): what was taken, by id, for the resources taken from
// only, so `left` is `full` less it and a save keeps it with the other systems (with a new
// SAVE_FORMAT and an upgrade step that adds the empty record: ../save.ts, ../migrations.ts). A
// block that falls then opens its ground again: the grid only blocks cells, so the rule rebuilds
// its open cells from the top (grid.ts Grid `top`) with what still stands, and every walk under
// way finds its way again (actions.ts `findWaysAgain`).

export class Resources {

	/** the roster, in the land's order */
	readonly list: readonly Resource[];
	private readonly byId: Map<string, Resource>;

	constructor( roster: readonly Resource[] ) {

		this.list = roster;
		this.byId = new Map( roster.map( ( r ) => [ r.id, r ] ) );

	}

	/** The resource with an id, or undefined. */
	get( id: string ): Resource | undefined {

		return this.byId.get( id );

	}

	/** How much of a resource is left: its `full` (nothing takes from one yet); 0 for an id the
	 * land does not hold. */
	left( id: string ): number {

		return this.byId.get( id )?.full ?? 0;

	}

}

/** The ground the standing resources block: a disc per block that stands (more than its `over`
 * left), in the roster's order. */
export function resourceGround( sim: Sim ): { x: number; z: number; r: number }[] {

	const out: { x: number; z: number; r: number }[] = [];
	for ( const resource of sim.resources.list ) {

		const left = sim.resources.left( resource.id );
		for ( const b of resource.blocks ?? [] ) if ( left > b.over ) out.push( b );

	}
	return out;

}

import { GROUND, activityId, yieldOf } from '../kinds.ts';
import type { Words } from '../words/catalogue.ts';

// What a body can do, as a plain sentence of the catalogue, for an action that has no words of the
// NPC's own (`npc.can`).

export interface Naming {
	/** undefined when the id is not one's (a kind itself) */
	resource( place: string ): string | undefined;
	/** what a mark on a resource covers */
	marked( place: string ): string;
	/** any other place by its id, or a kind of resource; empty without one */
	place( place: string | undefined ): string;
}

/** Its kind's row of the catalogue (`activity`): one for each use and way, and one for what lies on
 * the ground, where they read apart; else its `other` row; without one, its id. */
export function activitySentence( { lookup, t }: Words, { does, args }: { does: string; args: Readonly<Record<string, string>> }, naming: Naming ): string {

	const how = args.use ?? args.way, row = ( kind: string ) => `activity.${ does }.${ kind }`;
	const kind = args.place === undefined ? undefined : naming.resource( args.place ), y = args.way === undefined ? undefined : yieldOf( kind ?? args.place, args.way );
	const item = args.item ?? y?.item ?? '';
	const values = { place: kind !== undefined && args.way !== undefined ? t( 'activity.marked', { place: naming.marked( args.place ) } ) : naming.place( args.place ), item: lookup( `item.${ item }`, item, args.use !== undefined ? { count: 1 } : undefined ), side: args.side === undefined ? '' : lookup( `side.${ args.side }`, args.side ) };
	return lookup( row( how ?? ( args.place === GROUND ? GROUND : 'other' ) ), lookup( row( 'other' ), activityId( does, args ), values ), values );

}

import { activityId } from '../../sim/activities.ts';
import { GROUND } from '../../sim/content/carrying.ts';
import { yieldOf } from '../../sim/registry.ts';
import type { Words } from '../i18n/catalogue.ts';

// What an islander can do, as a sentence of the catalogue, in any of its languages.
//
// An action of the body (sim/activities.ts) in the catalogue's words (`activity`), the same for whoever reads
// it: the player on an islander's card (words.ts `activityWords`, in the interface's language), and
// the islander himself, who decides by it (brain/, in his game's). How a place is named depends on
// who tells it (the game's own state, or what one islander perceives), so the naming is passed in.
// The log tells a deed done or failed in a form of its own (`record.did`, `record.failed`: the same
// rows, as a sentence's predicate), since a card's line says what is under way.

/** How places are named for a sentence. */
export interface Naming {
	/** a resource of the land's kind by its id; undefined when the id is not one's (a kind itself) */
	resource( place: string ): string | undefined;
	/** what a mark on a resource covers, for a way of taking it */
	marked( place: string, way: string ): string;
	/** any other place by its id, or a kind of resource by its own; empty without one */
	place( place: string | undefined ): string;
}

/** The catalogue's parts that tell an action: under way (a card's line), done and failed (the log's). */
export type ActivityForm = 'activity' | 'record.did' | 'record.failed';

/** An action in a sentence. Its kind's row of the catalogue (`activity`): one for each use and way,
 * and one for what lies on the ground, where they read apart; else its `other` row; without one, its
 * id. An item put to a use is one of them. In another form (`form`), that part's rows, and nothing
 * where it has none. */
export function activitySentence( { lookup, t }: Words, { does, args }: { does: string; args: Readonly<Record<string, string>> }, naming: Naming, form: ActivityForm = 'activity' ): string {

	const id = form === 'activity' ? activityId( does, args ) : '', how = args.use ?? args.way;
	const row = ( kind: string ) => `${ form }.${ does }.${ kind }`;
	const kind = args.place === undefined ? undefined : naming.resource( args.place ), y = args.way === undefined ? undefined : yieldOf( kind ?? args.place, args.way );
	const item = args.item ?? y?.item ?? '';
	const values = { place: kind !== undefined && args.way !== undefined ? t( 'activity.marked', { place: naming.marked( args.place, args.way ) } ) : naming.place( args.place ), item: lookup( `item.${ item }`, item, args.use !== undefined ? { count: 1 } : undefined ), side: args.side === undefined ? '' : lookup( `side.${ args.side }`, args.side ) };
	return lookup( row( how ?? ( args.place === GROUND ? GROUND : 'other' ) ), lookup( row( 'other' ), id, values ), values );

}

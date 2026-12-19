import type { Tool } from './actions.ts';
import type { Sim } from './Sim.ts';
import type { Documents, EntityId, Mind, Villager } from './types.ts';

// What an islander's mind keeps: its documents, its intent, its action pool, and the tools that change them.
//
// What an islander's mind keeps (types.ts Mind), saved with it:
//
// - Three documents it writes about itself, each a question it answers as it likes: who it is
//   (`self`), where it comes from (`origin`), where it is going (`aim`). They start empty; nobody
//   else writes them, the player included, who may read them. That an agent keeps files of its
//   own writing and reads them at each waking is after OpenLife (Masumori et al. 2026,
//   arXiv 2606.31046).
// - What it means to do now (`intent`): words of its own, which the body reads at each decision
//   (brain/Reading.ts). Nothing counts or checks them: the body picks each step itself.
// - The rows of its action pool it has disabled (`disabled`): a row is a content with a kind of
//   action of it, or a whole content; what is disabled is not among the body's options
//   (activities.ts) until it is enabled again.
// - The language model it thinks with, by name; empty, the game's default. Nothing here reads it.
//
// The tools are the mind's (actions.ts Tool `mind`): they run beside whatever the body does and
// take nothing from it. `intend` replaces the intent, `write` one whole document; each has a limit
// of length, which is what makes a mind choose what to keep, and one over it is refused whole, the
// old text kept. A change is an event (events.ts `planned`, `wrote`, `pooled`), and so is one that
// did not fit (`overran`) or named no row of the pool (`misnamed`), so the islander knows that it
// did not.

/** the documents, in the order they are read */
export const DOCUMENTS: readonly ( keyof Documents )[] = [ 'self', 'origin', 'aim' ];
/** the most characters a document and an intent hold (first values) */
export const DOCUMENT_MOST = 2000, INTENT_MOST = 600;

/** A new islander's mind: nothing written yet. */
export function newMind(): Mind {

	return { model: '', documents: { self: '', origin: '', aim: '' }, intent: '', disabled: [] };

}

const length = ( text: string ) => Array.from( text ).length;

// what a mind wrote was too long to keep
function overran( sim: Sim, who: EntityId, reason: string, document?: keyof Documents ): { ok: false; reason: string } {

	const tick = sim.state.systems.clock.tick;
	sim.emit( document ? { kind: 'overran', tick, who, document } : { kind: 'overran', tick, who } );
	return { ok: false, reason };

}

const WRITE = { document: { type: 'text' }, text: { type: 'prose' } } as const;

/** `write( { document, text } )`: one of the documents replaced whole. */
export const write: Tool<typeof WRITE> = {
	args: WRITE,
	mind: true,
	start: ( sim, body, { document, text } ) => {

		const which = DOCUMENTS.find( ( id ) => id === document );
		if ( ! which ) return { ok: false, reason: `there is no document called ${ document } (${ DOCUMENTS.join( ', ' ) })` };
		if ( length( text ) > DOCUMENT_MOST ) return overran( sim, body.id, `a document holds ${ DOCUMENT_MOST } characters, and this has ${ length( text ) }`, which );
		body.mind.documents[ which ] = text;
		sim.emit( { kind: 'wrote', tick: sim.state.systems.clock.tick, who: body.id, document: which } );
		return { ok: true, value: `wrote ${ which }` };

	},
};

const INTEND = { text: { type: 'prose' } } as const;

/** `intend( { text } )`: what the mind tells the body it means to do now, replaced whole (the body
 * reads it at each decision, as the mind's own words: brain/Reading.ts). A change is an event
 * (`planned`); one too long is refused whole (`overran`). */
export const intend: Tool<typeof INTEND> = {
	args: INTEND,
	mind: true,
	start: ( sim, body, { text } ) => {

		if ( length( text ) > INTENT_MOST ) return overran( sim, body.id, `an intent holds ${ INTENT_MOST } characters, and this has ${ length( text ) }` );
		body.mind.intent = text;
		sim.emit( { kind: 'planned', tick: sim.state.systems.clock.tick, who: body.id, text } );
		return { ok: true, value: 'intended' };

	},
};

const POOL = { rows: { type: 'list' } } as const;

/** The rows of an islander's action pool as it perceives them now (activities.ts `poolRows`). */
export type PoolOf = ( sim: Sim, body: Villager ) => ReadonlySet<string>;

/** `disable( { rows } )` and `enable( { rows } )`, given how to read an islander's pool: rows of its
 * action pool, each a content's key alone (all it offers) or with a kind of action of it
 * ('chest1 deposit'), taken out of what its body may choose from, or put back (activities.ts).
 * Only rows the pool has are taken: one it does not have is refused, and that is an event
 * (`misnamed`) the mind reads with the names it could have meant; the rest are changed, an event
 * (`pooled`). A whole content enabled has its rows disabled one by one enabled with it. */
export function pooled( on: boolean, poolOf: PoolOf ): Tool<typeof POOL> {

	return {
		args: POOL,
		mind: true,
		start: ( sim, body, { rows } ) => {

			const named = [ ...new Set( rows.map( ( row ) => row.trim() ).filter( Boolean ) ) ];
			if ( named.length === 0 ) return { ok: false, reason: 'no row of the pool is named' };
			const pool = poolOf( sim, body ), given = named.filter( ( row ) => pool.has( row ) ), wrong = named.filter( ( row ) => ! pool.has( row ) );
			const tick = sim.state.systems.clock.tick;
			if ( wrong.length > 0 ) sim.emit( { kind: 'misnamed', tick, who: body.id, rows: wrong, on } );
			if ( given.length === 0 ) return { ok: false, reason: `the pool has no row ${ wrong.join( ', ' ) }` };
			// (a content enabled whole: its rows with it)
			const kept = body.mind.disabled.filter( ( row ) => ! given.includes( row ) && ! ( on && given.some( ( content ) => row.startsWith( `${ content } ` ) ) ) );
			body.mind.disabled = on ? kept : [ ...kept, ...given ];
			sim.emit( { kind: 'pooled', tick, who: body.id, rows: given, on } );
			return wrong.length > 0 ? { ok: false, reason: `${ on ? 'enabled' : 'disabled' } ${ given.join( ', ' ) }; the pool has no row ${ wrong.join( ', ' ) }` } : { ok: true, value: `${ on ? 'enabled' : 'disabled' } ${ given.join( ', ' ) }` };

		},
	};

}

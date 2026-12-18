import type { Tool } from './actions.ts';
import { activityDef } from './registry.ts';
import type { Sim } from './Sim.ts';
import type { Documents, EntityId, Mind } from './types.ts';

// What an islander's mind keeps: its documents, its plan, and the tools that rewrite them.
//
// What an islander's mind keeps (types.ts Mind), saved with it:
//
// - Three documents it writes about itself, each a question it answers as it likes: who it is
//   (`self`), where it comes from (`origin`), where it is going (`aim`). They start empty; nobody
//   else writes them, the player included, who may read them. That an agent keeps files of its
//   own writing and reads them at each waking is after OpenLife (Masumori et al. 2026,
//   arXiv 2606.31046).
// - Its plan: words for whoever decides for the body, with the activities not to do for now and
//   those to put first, which change the list of what it can do (activities.ts `planned`). A plan
//   that removes choices holds where advice does not is after JEV-Star (arXiv 2609.27331).
// - The language model it thinks with, by name; empty, the game's default. Nothing here reads it.
//
// The tools are the mind's (actions.ts Tool `mind`): they run beside whatever the body does and
// take nothing from it. `plan` replaces the whole plan, `write` one whole document; each has a
// limit of length, which is what makes a mind choose what to keep, and one over it is refused
// whole, the old text kept. A change is an event (events.ts `planned`, `wrote`), and so is one that
// did not fit (`overran`), so the islander knows that it did not.

/** the documents, in the order they are read */
export const DOCUMENTS: readonly ( keyof Documents )[] = [ 'self', 'origin', 'aim' ];
/** the most characters a document and a plan's words hold (first values) */
export const DOCUMENT_MOST = 2000, PLAN_MOST = 1000;
/** the most activities a plan sets aside, and the most it puts first (first value) */
export const PLAN_ENTRIES = 20;

/** A new islander's mind: nothing written yet. */
export function newMind(): Mind {

	return { model: '', documents: { self: '', origin: '', aim: '' }, plan: { text: '', not: [], first: [] } };

}

const length = ( text: string ) => Array.from( text ).length;

// what a mind wrote was too long to keep
function overran( sim: Sim, who: EntityId, reason: string, document?: keyof Documents ): { ok: false; reason: string } {

	const tick = sim.state.systems.clock.tick;
	sim.emit( document ? { kind: 'overran', tick, who, document } : { kind: 'overran', tick, who } );
	return { ok: false, reason };

}

const PLAN = { text: { type: 'prose' }, not: { type: 'texts', optional: true }, first: { type: 'texts', optional: true } } as const;

/** `plan( { text, not?, first? } )`: the plan replaced whole. An entry of `not` and `first` is an
 * activity's id or the beginning of one ('feed campfire1'); its first word names a kind of
 * activity. */
export const plan: Tool<typeof PLAN> = {
	args: PLAN,
	mind: true,
	start: ( sim, body, { text, not = [], first = [] } ) => {

		if ( length( text ) > PLAN_MOST ) return overran( sim, body.id, `a plan holds ${ PLAN_MOST } characters, and this has ${ length( text ) }` );
		if ( not.length > PLAN_ENTRIES || first.length > PLAN_ENTRIES ) return overran( sim, body.id, `a plan names ${ PLAN_ENTRIES } activities at most in each list` );
		const unknown = [ ...not, ...first ].find( ( entry ) => ! activityDef( entry.split( ' ' )[ 0 ] ) );
		if ( unknown !== undefined ) return { ok: false, reason: `${ unknown } names no activity` };
		body.mind.plan = { text, not, first };
		sim.emit( { kind: 'planned', tick: sim.state.systems.clock.tick, who: body.id } );
		return { ok: true, value: 'planned' };

	},
};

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

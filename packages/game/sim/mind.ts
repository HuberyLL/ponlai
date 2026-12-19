import type { Tool } from './actions.ts';
import { creditSoFar } from './activities.ts';
import { activityDef } from './registry.ts';
import { planAnew } from './senses.ts';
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
// - Its plan: words, and the things it sets out to do, in order, each an activity or the beginning
//   of one with how many times or pieces, or how many to keep in its place (types.ts Task). It is
//   what the list of what the islander can do is made from (activities.ts `planned`), and counted
//   as it is done there.
// - The language model it thinks with, by name; empty, the game's default. Nothing here reads it.
//
// The tools are the mind's (actions.ts Tool `mind`): they run beside whatever the body does and
// take nothing from it. `plan` replaces the whole plan, `write` one whole document; each has a
// limit of length, which is what makes a mind choose what to keep, and one over it is refused
// whole, the old text kept. A change is an event (events.ts `planned`, `wrote`), and so is one that
// did not fit (`overran`), so the islander knows that it did not.

/** the documents, in the order they are read */
export const DOCUMENTS: readonly ( keyof Documents )[] = [ 'self', 'origin', 'aim' ];
/** the most characters a document, a plan's words and an intent hold (first values) */
export const DOCUMENT_MOST = 2000, PLAN_MOST = 1000, INTENT_MOST = 600;
/** the most things a plan sets out to do (first value) */
export const PLAN_TASKS = 12;

/** A new islander's mind: nothing written yet. */
export function newMind(): Mind {

	return { model: '', documents: { self: '', origin: '', aim: '' }, plan: { text: '', tasks: [] }, intent: '', disabled: [] };

}

const length = ( text: string ) => Array.from( text ).length;

// what a mind wrote was too long to keep
function overran( sim: Sim, who: EntityId, reason: string, document?: keyof Documents ): { ok: false; reason: string } {

	const tick = sim.state.systems.clock.tick;
	sim.emit( document ? { kind: 'overran', tick, who, document } : { kind: 'overran', tick, who } );
	return { ok: false, reason };

}

const PLAN = { text: { type: 'prose' }, tasks: { type: 'tasks', optional: true } } as const;

/** `plan( { text, tasks? } )`: the plan replaced whole. A thing to do names an activity by its id or
 * the beginning of one ('feed campfire1 branch'), whose first word is a kind of activity, and a
 * number of pieces only for a kind that handles them, and one to keep in a place only for a kind
 * that brings them there, and then neither pieces nor times: a standing thing is counted in its
 * place alone. One the old plan was still at, to go just as far, goes on from where it stood;
 * anything else is counted from now. */
export const plan: Tool<typeof PLAN> = {
	args: PLAN,
	mind: true,
	start: ( sim, body, { text, tasks = [] } ) => {

		if ( length( text ) > PLAN_MOST ) return overran( sim, body.id, `a plan holds ${ PLAN_MOST } characters, and this has ${ length( text ) }` );
		if ( tasks.length > PLAN_TASKS ) return overran( sim, body.id, `a plan sets out to do ${ PLAN_TASKS } things at most` );
		for ( const { what, amount, keep, times } of tasks ) {

			const def = activityDef( what.split( ' ' )[ 0 ] );
			if ( ! def ) return { ok: false, reason: `${ what } names no activity` };
			if ( amount !== undefined && ! def.handles ) return { ok: false, reason: `${ what } is not counted in pieces` };
			if ( keep !== undefined && ! def.holds ) return { ok: false, reason: `${ what } brings nothing to a place` };
			if ( keep !== undefined && ( amount ?? times ) !== undefined ) return { ok: false, reason: `${ what } kept so many is counted in its place, never in pieces or times` };

		}
		creditSoFar( sim, body );
		const before = body.mind.plan.tasks.filter( ( t ) => ! t.over );
		body.mind.plan = { text, tasks: tasks.map( ( given ) => {

			// (each of the old goes on as one of the new)
			const at = before.findIndex( ( t ) => t.what === given.what && t.amount === given.amount && t.keep === given.keep && t.times === given.times );
			const { did, got } = at < 0 ? { did: 0, got: 0 } : before.splice( at, 1 )[ 0 ];
			return { ...given, did, got };

		} ) };
		planAnew( sim, body );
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
		sim.emit( { kind: 'planned', tick: sim.state.systems.clock.tick, who: body.id } );
		return { ok: true, value: 'intended' };

	},
};

const POOL = { rows: { type: 'list' } } as const;

// the rows of the pool given, each a content's key, or a key and a kind of action of it
function pooled( on: boolean ): Tool<typeof POOL> {

	return {
		args: POOL,
		mind: true,
		start: ( sim, body, { rows } ) => {

			const given = [ ...new Set( rows.map( ( row ) => row.trim() ).filter( Boolean ) ) ];
			if ( given.length === 0 ) return { ok: false, reason: 'no row of the pool is named' };
			const kept = body.mind.disabled.filter( ( row ) => ! given.includes( row ) );
			body.mind.disabled = on ? kept : [ ...kept, ...given ];
			sim.emit( { kind: 'pooled', tick: sim.state.systems.clock.tick, who: body.id, rows: given, on } );
			return { ok: true, value: `${ on ? 'enabled' : 'disabled' } ${ given.join( ', ' ) }` };

		},
	};

}

/** `disable( { rows } )` and `enable( { rows } )`: rows of the islander's action pool, each a
 * content's key alone (all it offers) or with a kind of action of it ('chest1 deposit'), taken out
 * of what its body may choose from, or put back (activities.ts). Each is an event (`pooled`). */
export const disable = pooled( false ), enable = pooled( true );

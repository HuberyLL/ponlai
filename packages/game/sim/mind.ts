import type { Tool } from './actions.ts';
import type { Mind } from './types.ts';

// What an islander's mind keeps: how it sees itself, its dream, today's plan; and their tools.
//
// Each is saved with the islander, in its own words (types.ts Mind):
//
// - How it sees itself (`self`): sentences, one after another. It adds one (`self_add`) or changes
//   one it names word for word (`self_change`); a new sentence left empty strikes the old one out.
//   One that matches none changes nothing, and nobody guesses which it meant. What the body is good
//   and bad at is told beside these sentences (brain/Reading.ts), from its attributes: it is not
//   among them, so these tools never reach it. They start empty.
// - What it wants of its life (`dream`): written whole (`want`).
// - What it means to do today (`plan`): written whole (`plan`), which the body reads at each
//   decision (brain/Reading.ts). Nothing counts or checks it: the body picks each step itself. It
//   holds PLAN_MOST characters; a longer one is refused whole and the old one stands (`overran`),
//   which the islander knows of.
// - The language model it thinks with, by name; empty, the game's default. Nothing here reads it.
//
// That an agent keeps what it wrote of itself and reads it at each waking is after OpenLife
// (Masumori et al. 2026, arXiv 2606.31046). Nobody else writes these, the player included, who may
// read them. Nothing here chooses what the mind keeps or when.
//
// The tools are the mind's (actions.ts Tool `mind`): they run beside whatever the body does and
// take nothing from it. A change is an event (events.ts `planned`, `wrote`).

/** the most characters today's plan holds */
export const PLAN_MOST = 300;

/** A new islander's mind: nothing written yet. */
export function newMind(): Mind {

	return { model: '', self: [], dream: '', plan: '' };

}

const length = ( text: string ) => Array.from( text ).length;

/** What was written as the sentences it is kept as: one a line, blank ones left out. */
export const sentencesOf = ( text: string ): string[] => text.split( '\n' ).map( ( line ) => line.trim() ).filter( Boolean );

const PLAN = { text: { type: 'prose' } } as const;

/** `plan( { text } )`: today's plan replaced whole (`planned`); one too long changes nothing
 * (`overran`). */
export const plan: Tool<typeof PLAN> = {
	args: PLAN,
	mind: true,
	start: ( sim, body, { text } ) => {

		const tick = sim.state.systems.clock.tick;
		if ( length( text ) > PLAN_MOST ) {

			sim.emit( { kind: 'overran', tick, who: body.id } );
			return { ok: false, reason: `a plan holds ${ PLAN_MOST } characters, and this has ${ length( text ) }` };

		}
		body.mind.plan = text;
		sim.emit( { kind: 'planned', tick, who: body.id, text } );
		return { ok: true, value: 'planned' };

	},
};

const SELF_ADD = { text: { type: 'text' } } as const;

/** `self_add( { text } )`: a sentence added to how it sees itself (several lines, a sentence each). */
export const selfAdd: Tool<typeof SELF_ADD> = {
	args: SELF_ADD,
	mind: true,
	start: ( sim, body, { text } ) => {

		body.mind.self.push( ...sentencesOf( text ) );
		sim.emit( { kind: 'wrote', tick: sim.state.systems.clock.tick, who: body.id, what: 'self', text } );
		return { ok: true, value: 'added a sentence' };

	},
};

const SELF_CHANGE = { old: { type: 'text' }, text: { type: 'prose' } } as const;

/** `self_change( { old, text } )`: the sentence of how it sees itself that is `old`, word for word,
 * replaced by `text`, or struck out when that is empty; none such, and nothing changes. */
export const selfChange: Tool<typeof SELF_CHANGE> = {
	args: SELF_CHANGE,
	mind: true,
	start: ( sim, body, { old, text } ) => {

		const at = body.mind.self.indexOf( old );
		if ( at < 0 ) return { ok: false, reason: 'it wrote no such sentence of itself' };
		body.mind.self.splice( at, 1, ...sentencesOf( text ) );
		sim.emit( { kind: 'wrote', tick: sim.state.systems.clock.tick, who: body.id, what: 'self', text, old } );
		return { ok: true, value: text === '' ? 'struck a sentence out' : 'changed a sentence' };

	},
};

const WANT = { text: { type: 'prose' } } as const;

/** `want( { text } )`: what it wants of its life, replaced whole. */
export const want: Tool<typeof WANT> = {
	args: WANT,
	mind: true,
	start: ( sim, body, { text } ) => {

		body.mind.dream = text;
		sim.emit( { kind: 'wrote', tick: sim.state.systems.clock.tick, who: body.id, what: 'dream', text } );
		return { ok: true, value: 'wrote its dream' };

	},
};

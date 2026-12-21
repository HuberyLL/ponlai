import type { Tool } from './actions.ts';
import { tooLong } from './length.ts';
import type { Most } from './length.ts';
import type { Sim } from './Sim.ts';
import type { Earlier, Mind, Villager } from './types.ts';

// What an islander's mind keeps: the days grown old, how it sees itself, its dream, today's plan; and the tools.
//
// Each is saved with the islander, in its own words (types.ts Mind):
//
// - The days grown old (`earlier`). What happens to an islander is remembered plainly, as it happened
//   (Villager.recent: senses.ts). Once that holds MEMORY_MOST, the oldest of it, up to MEMORY_OLD, is
//   put to its mind by itself (Sim.ts `retell`; agent.ts `retell` says when and which), together with
//   what it retold before, and it tells them again in one text of at most RETOLD_MOST, which takes
//   their place: what happened goes, and only its own words of it are left. So the older a day, the
//   shorter it is told. A text that is longer is refused, and nothing goes.
// - How it sees itself (`self`): sentences, one after another. It adds one (`self_add`) or changes
//   one it names word for word (`self_change`); a new sentence left empty strikes the old one out.
//   One that matches none changes nothing, and nobody guesses which it meant. What the body is good
//   and bad at is told beside these sentences (brain/Reading.ts), from its attributes: it is not
//   among them, so these tools never reach it. They start empty.
// - What it wants of its life (`dream`): written whole (`want`).
// - What it means to do today (`plan`): written whole (`plan`), which the body reads at each
//   decision (brain/Reading.ts). Nothing counts or checks it: the body picks each step itself. It
//   holds PLAN_MOST, counted as its language is (length.ts); a longer one is refused whole and the
//   old one stands (`overran`), which the islander knows of.
// - The language model it thinks with, by name; empty, the game's default. Nothing here reads it.
//
// That an agent keeps what it wrote of itself and reads it at each waking is after OpenLife
// (Masumori et al. 2026, arXiv 2606.31046). Nobody else writes these, the player included, who may
// read them. Nothing here chooses what the mind keeps or when.
//
// The tools are the mind's (actions.ts Tool `mind`): they run beside whatever the body does and
// take nothing from it. A change is an event (events.ts `planned`, `wrote`).

/** the most today's plan holds */
export const PLAN_MOST: Most = { characters: 300, words: 180 };
/** how much an islander remembers, as it reads it, before the oldest is retold; how much of the
 * oldest is retold at once; and the most that telling holds (first values: some three days of a
 * talkative game, of which it keeps the last as they happened) */
export const MEMORY_MOST: Most = { characters: 6000, words: 3600 }, MEMORY_OLD: Most = { characters: 3000, words: 1800 }, RETOLD_MOST: Most = { characters: 600, words: 360 };

/** A new islander's mind: nothing written yet. */
export function newMind(): Mind {

	return { model: '', earlier: null, self: [], dream: '', plan: '' };

}

/** Why a telling of the days grown old cannot take their place, or null where it can. */
export function retoldRefusal( sim: Sim, text: unknown ): string | null {

	if ( typeof text !== 'string' || text.trim() === '' ) return 'what was retold is a text that is not blank';
	const long = tooLong( sim, text.trim(), RETOLD_MOST );
	return long && `a telling ${ long }`;

}

/** The days grown old as the islander retold them, in the place of the first `through` things it
 * remembers and of what it had retold before. */
export function growOld( sim: Sim, body: Villager, through: number, { text, from, to }: Earlier ): void {

	body.recent.splice( 0, through );
	body.mind.earlier = { text: text.trim(), from, to };
	sim.emit( { kind: 'retold', tick: sim.state.systems.clock.tick, who: body.id, events: through, ...body.mind.earlier } );

}

/** What was written as the sentences it is kept as: one a line, blank ones left out. */
export const sentencesOf = ( text: string ): string[] => text.split( '\n' ).map( ( line ) => line.trim() ).filter( Boolean );

const PLAN = { text: { type: 'prose' } } as const;

/** `plan( { text } )`: today's plan replaced whole (`planned`); one too long changes nothing
 * (`overran`). */
export const plan: Tool<typeof PLAN> = {
	args: PLAN,
	mind: true,
	start: ( sim, body, { text } ) => {

		const tick = sim.state.systems.clock.tick, refused = tooLong( sim, text, PLAN_MOST );
		if ( refused ) {

			sim.emit( { kind: 'overran', tick, who: body.id } );
			return { ok: false, reason: `a plan ${ refused }` };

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

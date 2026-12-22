import type { Tool } from './actions.ts';
import { tooLong } from './length.ts';
import type { Most } from './length.ts';
import type { Sim } from './Sim.ts';
import type { Earlier, Mind, Villager } from './types.ts';

// What an islander's mind keeps: the days grown old, how it sees itself, its dream, today's plan; and the tools.
//
// Each is saved with the islander, in its own words (types.ts Mind). Nobody else writes these, the
// player included, who may read them, and nothing here chooses what the mind keeps or when. That an
// agent keeps what it wrote of itself and reads it at each waking is after OpenLife (Masumori et
// al. 2026, arXiv 2606.31046).
//
// - The days grown old (`earlier`). What happens to an islander is remembered plainly, as it
//   happened (Villager.recent: senses.ts). Once that holds MEMORY_MOST, the oldest of it, up to
//   MEMORY_OLD, is put to its mind by itself (Sim.ts `retell`; agent.ts `retell` says when and
//   which), together with what it retold before, and one text of at most RETOLD_MOST takes their
//   place. So the older a day, the shorter it is told.
// - How it sees itself (`self`): sentences, none to begin with. What the body is good and bad at is
//   told beside them (brain/Reading.ts), from its attributes: it is not among them, so the tools
//   never reach it.
// - What it wants of its life (`dream`).
// - What it means to do today (`plan`), which the body reads at each decision (brain/Reading.ts).
//   Nothing counts or checks it: the body picks each step itself.
// - The language model it thinks with, by name; empty, the game's default. Nothing here reads it.
//
// The tools are the mind's (actions.ts Tool `mind`): they run beside whatever the body does and
// take nothing from it.

/** counted as its language is (length.ts) */
export const PLAN_MOST: Most = { characters: 300, words: 180 };
/** how much an islander remembers, as it reads it, before the oldest is retold; how much of the
 * oldest is retold at once; and the most that telling holds (first values: some three days of a
 * talkative game, of which it keeps the last as they happened) */
export const MEMORY_MOST: Most = { characters: 6000, words: 3600 }, MEMORY_OLD: Most = { characters: 3000, words: 1800 }, RETOLD_MOST: Most = { characters: 600, words: 360 };

export function newMind(): Mind {

	return { model: '', earlier: null, self: [], dream: '', plan: '' };

}

/** Why a telling of the days grown old cannot be used, or null where it can. One refused changes
 * nothing: what it was to replace stays. */
export function retoldRefusal( sim: Sim, text: unknown ): string | null {

	if ( typeof text !== 'string' || text.trim() === '' ) return 'what was retold is a text that is not blank';
	const long = tooLong( sim, text.trim(), RETOLD_MOST );
	return long && `a telling ${ long }`;

}

/** What the islander retold takes the place of the first `through` things it remembers and of what
 * it had retold before. */
export function growOld( sim: Sim, body: Villager, through: number, { text, from, to }: Earlier ): void {

	body.recent.splice( 0, through );
	body.mind.earlier = { text: text.trim(), from, to };
	sim.emit( { kind: 'retold', tick: sim.state.systems.clock.tick, who: body.id, events: through, ...body.mind.earlier } );

}

/** One a line, blank ones left out. */
export const sentencesOf = ( text: string ): string[] => text.split( '\n' ).map( ( line ) => line.trim() ).filter( Boolean );

const PLAN = { text: { type: 'prose' } } as const;

/** Today's plan replaced whole. One too long changes nothing, and the islander knows of it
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

/** Sentences added to how it sees itself, one a line. */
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

/** The sentence of how it sees itself that is `old`, word for word, replaced by `text`, or struck
 * out when that is empty. None such, and nothing changes: nobody guesses which it meant. */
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

/** What it wants of its life, replaced whole. */
export const want: Tool<typeof WANT> = {
	args: WANT,
	mind: true,
	start: ( sim, body, { text } ) => {

		body.mind.dream = text;
		sim.emit( { kind: 'wrote', tick: sim.state.systems.clock.tick, who: body.id, what: 'dream', text } );
		return { ok: true, value: 'wrote its dream' };

	},
};

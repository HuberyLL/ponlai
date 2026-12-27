import type { Earlier } from '../Perception.ts';
import type { Npc } from '../World.ts';
import { tooLong } from './length.ts';
import type { Most } from './length.ts';
import type { Minds } from './Minds.ts';
import type { MindTool } from './Tool.ts';

// What an NPC's mind keeps: the days grown old, how it sees itself, its dream, today's plan; and the tools.
//
// Each is saved with the NPC, in its own words (Perception.ts Mind). Nobody else writes these, the
// player included, who may read them, and nothing here chooses what the mind keeps or when. That an
// agent keeps what it wrote of itself and reads it at each waking is after OpenLife (Masumori et
// al. 2026, arXiv 2606.31046).
//
// - The days grown old (`earlier`). What happens to an NPC is remembered plainly, as it
//   happened (Npc.recent: senses.ts). Once that holds MEMORY_MOST, the oldest of it, up to
//   MEMORY_OLD, is put to its mind by itself (Minds.ts `retell`; Perception.ts `retell` says when and
//   which), together with what it retold before, and one text of at most RETOLD_MOST takes their
//   place. So the older a day, the shorter it is told.
// - How it sees itself (`self`): sentences, none to begin with. What the body is good and bad at is
//   told beside them (page/Reading.ts), from its attributes: it is not among them, so the tools
//   never reach it.
// - What it wants of its life (`dream`).
// - What it means to do today (`plan`), which the body reads at each decision (page/Reading.ts).
//   Nothing counts or checks it: the body picks each step itself.
// - The language model it thinks with, by name; empty, the game's default. Nothing here reads it.
//
// The tools are the mind's (actions.ts Tool `mind`): they run beside whatever the body does and
// take nothing from it.

/** counted as its language is (length.ts) */
export const PLAN_MOST: Most = { characters: 300, words: 180 };
/** how much an NPC remembers, as it reads it, before the oldest is retold; how much of the
 * oldest is retold at once; and the most that telling holds (first values: some three days of a
 * talkative game, of which it keeps the last as they happened) */
export const MEMORY_MOST: Most = { characters: 6000, words: 3600 }, MEMORY_OLD: Most = { characters: 3000, words: 1800 }, RETOLD_MOST: Most = { characters: 600, words: 360 };

/** Why a telling of the days grown old cannot be used, or null where it can. One refused changes
 * nothing: what it was to replace stays. */
export function retoldRefusal( language: string, text: unknown ): string | null {

	if ( typeof text !== 'string' || text.trim() === '' ) return 'what was retold is a text that is not blank';
	const long = tooLong( language, text.trim(), RETOLD_MOST );
	return long && `a telling ${ long }`;

}

/** What the NPC retold takes the place of the first `through` things it remembers and of what
 * it had retold before. */
export function growOld( minds: Minds, npc: Npc, through: number, { text, from, to }: Earlier ): void {

	npc.recent.splice( 0, through );
	npc.mind.earlier = { text: text.trim(), from, to };
	minds.happened( { kind: 'retold', tick: minds.world.tick, who: npc.id, events: through, ...npc.mind.earlier } );

}

/** One a line, blank ones left out. */
export const sentencesOf = ( text: string ): string[] => text.split( '\n' ).map( ( line ) => line.trim() ).filter( Boolean );

const PLAN = { text: { type: 'prose' } } as const;

/** Today's plan replaced whole. One too long changes nothing, and the NPC knows of it
 * (`overran`). */
export const plan: MindTool<typeof PLAN> = {
	args: PLAN,
	run: ( minds, npc, { text } ) => {

		const tick = minds.world.tick, refused = tooLong( minds.world.language, text, PLAN_MOST );
		if ( refused ) {

			minds.happened( { kind: 'overran', tick, who: npc.id } );
			return { ok: false, reason: `a plan ${ refused }` };

		}
		npc.mind.plan = text;
		minds.happened( { kind: 'planned', tick, who: npc.id, text } );
		return { ok: true, value: 'planned' };

	},
};

const SELF_ADD = { text: { type: 'text' } } as const;

/** Sentences added to how it sees itself, one a line. */
export const selfAdd: MindTool<typeof SELF_ADD> = {
	args: SELF_ADD,
	run: ( minds, npc, { text } ) => {

		npc.mind.self.push( ...sentencesOf( text ) );
		minds.happened( { kind: 'wrote', tick: minds.world.tick, who: npc.id, what: 'self', text } );
		return { ok: true, value: 'added a sentence' };

	},
};

const SELF_CHANGE = { old: { type: 'text' }, text: { type: 'prose' } } as const;

/** The sentence of how it sees itself that is `old`, word for word, replaced by `text`, or struck
 * out when that is empty. None such, and nothing changes: nobody guesses which it meant. */
export const selfChange: MindTool<typeof SELF_CHANGE> = {
	args: SELF_CHANGE,
	run: ( minds, npc, { old, text } ) => {

		const at = npc.mind.self.indexOf( old );
		if ( at < 0 ) return { ok: false, reason: 'it wrote no such sentence of itself' };
		npc.mind.self.splice( at, 1, ...sentencesOf( text ) );
		minds.happened( { kind: 'wrote', tick: minds.world.tick, who: npc.id, what: 'self', text, old } );
		return { ok: true, value: text === '' ? 'struck a sentence out' : 'changed a sentence' };

	},
};

const WANT = { text: { type: 'prose' } } as const;

/** What it wants of its life, replaced whole. */
export const want: MindTool<typeof WANT> = {
	args: WANT,
	run: ( minds, npc, { text } ) => {

		npc.mind.dream = text;
		minds.happened( { kind: 'wrote', tick: minds.world.tick, who: npc.id, what: 'dream', text } );
		return { ok: true, value: 'wrote its dream' };

	},
};

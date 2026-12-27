import type { EntityId, Member } from '../Perception.ts';
import type { Npc } from '../World.ts';
import { distance } from './distance.ts';
import type { NpcEvent } from './events.ts';
import { tooLong } from './length.ts';
import type { Minds } from './Minds.ts';
import type { MindTool } from './Tool.ts';

// Speaking: words said out loud, heard by those near, and the player's words, heard anywhere.
//
// - An NPC's mind speaks out loud, always to someone. The words are heard by everyone in
//   earshot, those it spoke to and those who only overhear; the player hears every word said to
//   them wherever the speaker stands. There are no words to nobody: what is said to everyone where
//   nobody is near is said to the player.
// - The player's words go to NPCs wherever they are, held while the player is writing and
//   until QUIET game seconds have passed since the last of them, so words written in a row are
//   heard in one go. Someone asleep hears nothing, then or on waking. A word without words is a
//   nudge.
// - Words said open a talk (Talks.ts), where the agent takes part in talks. Where it does not,
//   whoever heard them has its body decide (senses.ts), and the body may choose to think. One the
//   player spoke to has its mind called at once: it answers in the talk they open, and where there
//   is none (a nudge, an agent without talks, a talk it gave no answer in) it thinks by itself. Who
//   thinks when is Minds.ts `wakeMinds`.
//
// The words themselves are kept by those who heard them and in the record (../Chronicle.ts), never
// in the simulation's state.

/** m: the distance one NPC hears another's ordinary speech; first value */
export const EARSHOT = 15;
/** the game seconds the player's words wait after the last of them before they are said (three
 * seconds on screen: a pause between lines written in a row; first value) */
export const QUIET = 180;
/** how long the player is taken to be writing after the page last said so, unless it says they
 * stopped (game seconds: ten seconds on screen, longer than a pause between keys; first value) */
export const TYPING_HOLD = 600;
/** counted as the NPCs' language is (length.ts; first values) */
export const WORDS_MOST = { characters: 500, words: 300 };

/** The player's words not yet said, as written at `tick`; without words, a nudge. */
export interface HeldWords { tick: number; to: EntityId[] | 'all'; words?: string }

/** Every line said counted, the player's words not said yet, and the seconds of quiet still wanted
 * before they are. Plain data, saved with the world. */
export interface SpeechState { count: number; held: HeldWords[]; quiet: number }

export const newSpeech = (): SpeechState => ( { count: 0, held: [], quiet: 0 } );

/** Every other NPC awake within EARSHOT of it, in the order of the roll; none while it is
 * asleep itself. */
export function hearersOf( minds: Minds, v: Npc ): Npc[] {

	return minds.world.isAware( v ) ? minds.world.npcs().filter( ( o ) => o !== v && minds.world.isAware( o ) && distance( o.pos, v.pos ) <= EARSHOT ) : [];

}

// null: they can be said
function wordsRefusal( minds: Minds, words: string ): string | null {

	if ( words === '' ) return 'words said are some words';
	const refused = tooLong( minds.world.language, words, WORDS_MOST );
	return refused && `a line ${ refused }`;

}

/** An NPC says words, to some of those who hear it (ids), the player, or everyone near
 * (`all`): said at once to those of them who hear it now, or, where none of them does, not said.
 * `called`: those it called by a name it did not know to be theirs, with the name. The event it
 * made (`said` or `unsaid`), else why not. */
export function sayAsNpc( minds: Minds, v: Npc, words: string, to: readonly Member[] | 'all', called: Readonly<Record<EntityId, string>> = {} ): NpcEvent | string {

	const refused = wordsRefusal( minds, words.trim() );
	if ( refused ) return refused;
	if ( to !== 'all' ) for ( const id of to ) if ( id === v.id || ( id !== 'player' && ! Object.hasOwn( minds.world.names(), id ) ) ) return `${ id } is nobody to speak to`;
	const tick = minds.world.tick, hearers = hearersOf( minds, v ).map( ( o ) => o.id );
	const everyone = to === 'all' && hearers.length > 0;
	const by = Object.keys( called ).length > 0 ? { called: { ...called } } : {};
	const named = to === 'all' ? everyone ? hearers : [ 'player' ] : to.filter( ( id ) => id === 'player' || hearers.includes( id ) );
	if ( named.length === 0 ) {

		const e: NpcEvent = { kind: 'unsaid', tick, who: v.id, words: words.trim(), to: ( to as readonly Member[] ).filter( ( id ) => id !== 'player' ), ...by };
		minds.happened( e );
		return e;

	}
	const speech = minds.speech;
	const e: NpcEvent = { kind: 'said', tick, who: v.id, n: ++ speech.count, words: words.trim(), to: named, heard: hearers, where: { ...v.pos }, ...by };
	if ( everyone ) e.all = true;
	const missed = to === 'all' ? [] : to.filter( ( id ) => ! named.includes( id ) );
	if ( missed.length > 0 ) e.missed = missed;
	minds.happened( e );
	minds.talks.said( e );
	return e;

}

/** The player speaks to one or more NPCs (ids) or to everyone: null when held, else why
 * not. */
export function writeAsPlayer( minds: Minds, to: readonly EntityId[] | 'all', words?: string ): string | null {

	const said = words?.trim();
	if ( said !== undefined ) {

		const refused = wordsRefusal( minds, said );
		if ( refused ) return refused;

	}
	if ( to !== 'all' ) for ( const id of to ) if ( ! minds.npc( id ) ) return `${ id } is not here`;
	const speech = minds.speech;
	speech.held.push( { tick: minds.world.tick, to: to === 'all' ? 'all' : [ ...new Set( to ) ], ...said !== undefined && { words: said } } );
	speech.quiet = QUIET;
	return null;

}

// the player's words said: the minds of those who hear them are asked in an order drawn, so no one
// always thinks first
function sayAsPlayer( minds: Minds, to: EntityId[] | 'all', words: string | undefined ): void {

	const named = to === 'all' ? minds.world.npcs().map( ( v ) => v.id ) : to.filter( ( id ) => minds.npc( id ) );
	if ( named.length === 0 ) return;
	const tick = minds.world.tick, heard = named.filter( ( id ) => minds.world.isAware( minds.npc( id )! ) );
	const e: NpcEvent = { kind: 'said', tick, who: 'player', n: ++ minds.speech.count, to: named, heard };
	if ( words !== undefined ) e.words = words;
	if ( to === 'all' ) e.all = true;
	minds.happened( e );
	// an NPC without a mind has its body decide instead
	if ( ! minds.agent?.think ) {

		for ( const id of heard ) minds.npc( id )!.wake.due = true;
		return;

	}
	const draws = heard.map( ( id ) => ( { v: minds.npc( id )!, at: minds.world.random() } ) ).sort( ( a, b ) => a.at - b.at );
	for ( const [ k, { v } ] of draws.entries() ) minds.callMind( v, 'spoken-to', tick + ( k + 1 ) / ( draws.length + 1 ) );
	minds.talks.said( e );

}

/** Each tick, and for the time a paused frame stands for (`seconds`): the player's words held are
 * said once the player is quiet; words for someone who has died since are said to those left, if
 * any. */
export function stepSpeech( minds: Minds, seconds = 1 ): void {

	const speech = minds.speech, typing = minds.typing > 0;
	minds.typing = Math.max( 0, minds.typing - seconds );
	if ( speech.held.length === 0 ) return;
	speech.quiet = typing ? QUIET : speech.quiet - seconds;
	if ( speech.quiet > 0 ) return;
	const held = speech.held;
	speech.held = [];
	speech.quiet = 0;
	for ( const { to, words } of held ) sayAsPlayer( minds, to, words );

}

// the living NPC but the speaker whose name this is: as it is, else however its letters are
// written
function bearerOf( minds: Minds, speaker: Npc, name: string ): EntityId | undefined {

	const others = minds.world.npcs().filter( ( v ) => v !== speaker );
	return ( others.find( ( v ) => v.name === name ) ?? others.find( ( v ) => v.name.toLowerCase() === name.toLowerCase() ) )?.id;

}

const SPEAK = { words: { type: 'text' }, to: { type: 'audience' } } as const;

/** The mind speaks out loud. A name called out reaches whoever bears it, though the caller may only
 * have heard the name (`called`), and the speaker keeps the name it called, not whose it turned out
 * to be; one that is nobody's is left out where there is someone else it speaks to. */
export const speak: MindTool<typeof SPEAK> = {
	args: SPEAK,
	run: ( minds, npc, { words, to } ) => {

		const ids = new Set<Member>(), nobody: string[] = [], called: Record<EntityId, string> = {};
		for ( const who of to === 'all' ? [] : to ) {

			const id = who === 'player' || Object.hasOwn( minds.world.names(), who ) ? who : bearerOf( minds, npc, who );
			if ( id === undefined ) nobody.push( who );
			else ids.add( id );
			if ( id !== undefined && id !== who && ! npc.knownNames.includes( id ) ) called[ id ] = who;

		}
		const e = sayAsNpc( minds, npc, words, to === 'all' ? to : ids.size > 0 ? [ ...ids ] : nobody, called );
		return typeof e === 'string' ? { ok: false, reason: e } : e.kind === 'said' ? { ok: true, value: `said ${ e.n }` } : { ok: false, reason: 'nobody it named could hear it' };

	},
};

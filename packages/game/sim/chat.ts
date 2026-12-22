import type { Tool } from './actions.ts';
import type { SimEvent } from './events.ts';
import { tooLong } from './length.ts';
import { distance } from './maths.ts';
import { isAware } from './senses.ts';
import type { Sim } from './Sim.ts';
import type { EntityId, Member, SimSystems, Villager } from './types.ts';

// Speaking: words said out loud, heard by those near, and the player's words, heard anywhere.
//
// Words pass two ways (the design: the islanders talk where they stand, the player from anywhere):
//
// - An islander's mind speaks out loud, always to someone: one or more of those who hear it now,
//   the player, or everyone near (`sayAsIslander`, the mind's `speak`). Who hears it now is every
//   other islander awake within EARSHOT (`hearersOf`); the player hears every word said to them
//   wherever the speaker stands. The words are heard by everyone in earshot, those it spoke to and
//   those who only overhear, and each keeps the line among what happened to them (senses.ts
//   `heard`), marked with whom it was said to; someone named who cannot hear it now is not spoken
//   to (`missed`), and words nobody named could hear are not said at all (`unsaid`), which the
//   speaker keeps. A name called out reaches whoever bears it (`speak`), and the speaker keeps the
//   name it called, not whose it turned out to be. There are no words to nobody: what is said to
//   everyone where nobody is near is said to the player.
// - The player's words go to the one or more islanders they name, or, naming none, to everyone,
//   wherever they are
//   (`writeAsPlayer`), held while the player is writing (`typing`, which the page tells: that the
//   player writes, and that they stopped; taken to have stopped TYPING_HOLD game seconds after the
//   last word of it, whatever the page failed to tell) and until QUIET game seconds have passed
//   since the last of them, then said together (`stepChat`), so words written in a row are heard in
//   one go. Someone asleep hears nothing, then or on waking. A
//   word without words is a nudge.
// - What happens next: words said open a talk, in which the minds of those who heard them answer
//   each other line by line (talk.ts), where the agent takes part in talks. Where it does not, it is
//   each one's own: an islander spoken to has its body decide (senses.ts), one who only overheard
//   too, and the body may choose to think. One the player spoke to has its mind called at once (Wake
//   `mind`, `spoken-to`), those one line of the player's speaks to together in an order drawn (one
//   without a mind has its body decide): it answers in the talk they open, and where there is none (a
//   nudge, an agent without talks, a talk it gave no answer in) it thinks by itself. Who thinks when,
//   one at a time among those who hear each other, is Sim.ts `wakeMinds`; words said to a mind while
//   it thinks void the thought (Sim.ts `think`).
//
// Every line said is numbered (`count`) and said the moment the mind's answer is acted on; it takes
// no time of its own. The words themselves are kept by those who heard them and in
// the record (../Chronicle.ts), never in the simulation's state.

/** words carry this far (m: the distance one islander hears another's ordinary speech; first
 * value) */
export const EARSHOT = 15;
/** the game seconds the player's words wait after the last of them before they are said (three
 * seconds on screen: a pause between lines written in a row; first value) */
export const QUIET = 180;
/** how long the player is taken to be writing after the page last said so, unless it says they
 * stopped (game seconds: ten seconds on screen, longer than a pause between keys; first value) */
export const TYPING_HOLD = 600;
/** the most a line holds, counted as the islanders' language is (length.ts; first values) */
export const WORDS_MOST = { characters: 500, words: 300 };

/** A new game's: nothing said, nothing held. */
export function newChats(): SimSystems[ 'chat' ] {

	return { count: 0, held: [], quiet: 0 };

}

/** Those who hear an islander now: every other islander awake within EARSHOT of it, in the order of
 * the roll; none while it is asleep itself. */
export function hearersOf( sim: Sim, v: Villager ): Villager[] {

	return isAware( v ) ? sim.state.villagers.filter( ( o ) => o !== v && isAware( o ) && distance( o.pos, v.pos ) <= EARSHOT ) : [];

}

// words checked: some, and not too long; why not, else null
function wordsRefusal( sim: Sim, words: string ): string | null {

	if ( words === '' ) return 'words said are some words';
	const refused = tooLong( sim, words, WORDS_MOST );
	return refused && `a line ${ refused }`;

}

/** An islander says words, to some of those who hear it (ids), the player, or everyone near
 * (`all`; the player, where nobody is near): said at once to those of them who hear it now, or,
 * where none of them does, not said. `called`: those it called by a name it did not know to be
 * theirs, with the name.
 * The event it made (`said` or `unsaid`), else why not. */
export function sayAsIslander( sim: Sim, v: Villager, words: string, to: readonly Member[] | 'all', called: Readonly<Record<EntityId, string>> = {} ): SimEvent | string {

	const refused = wordsRefusal( sim, words.trim() );
	if ( refused ) return refused;
	if ( to !== 'all' ) for ( const id of to ) if ( id === v.id || ( id !== 'player' && sim.nameOf( id ) === undefined ) ) return `${ id } is nobody to speak to`;
	const tick = sim.state.systems.clock.tick, hearers = hearersOf( sim, v ).map( ( o ) => o.id );
	const everyone = to === 'all' && hearers.length > 0;
	const by = Object.keys( called ).length > 0 ? { called: { ...called } } : {};
	const named = to === 'all' ? everyone ? hearers : [ 'player' ] : to.filter( ( id ) => id === 'player' || hearers.includes( id ) );
	if ( named.length === 0 ) {

		const e: SimEvent = { kind: 'unsaid', tick, who: v.id, words: words.trim(), to: ( to as readonly Member[] ).filter( ( id ) => id !== 'player' ), ...by };
		sim.emit( e );
		return e;

	}
	const chat = sim.state.systems.chat;
	const e: SimEvent = { kind: 'said', tick, who: v.id, n: ++ chat.count, words: words.trim(), to: named, heard: hearers, where: { ...v.pos }, ...by };
	if ( everyone ) e.all = true;
	const missed = to === 'all' ? [] : to.filter( ( id ) => ! named.includes( id ) );
	if ( missed.length > 0 ) e.missed = missed;
	sim.emit( e );
	sim.talks.said( e );
	return e;

}

/** The player speaks to one or more islanders (ids) or to everyone (`all`): held until the player
 * is quiet (see the header). Null when held, else why not. */
export function writeAsPlayer( sim: Sim, to: readonly EntityId[] | 'all', words?: string ): string | null {

	const said = words?.trim();
	if ( said !== undefined ) {

		const refused = wordsRefusal( sim, said );
		if ( refused ) return refused;

	}
	if ( to !== 'all' ) for ( const id of to ) if ( ! sim.villager( id ) ) return `${ id } is not on the island`;
	const chat = sim.state.systems.chat;
	chat.held.push( { tick: sim.state.systems.clock.tick, to: to === 'all' ? 'all' : [ ...new Set( to ) ], ...said !== undefined && { words: said } } );
	chat.quiet = QUIET;
	return null;

}

// the player's words said: heard by those they name who are awake, whose minds are asked at once,
// in an order drawn (so no one always thinks first)
function sayAsPlayer( sim: Sim, to: EntityId[] | 'all', words: string | undefined ): void {

	const named = to === 'all' ? sim.state.villagers.map( ( v ) => v.id ) : to.filter( ( id ) => sim.villager( id ) );
	if ( named.length === 0 ) return;
	const tick = sim.state.systems.clock.tick, heard = named.filter( ( id ) => isAware( sim.villager( id )! ) );
	const e: SimEvent = { kind: 'said', tick, who: 'player', n: ++ sim.state.systems.chat.count, to: named, heard };
	if ( words !== undefined ) e.words = words;
	if ( to === 'all' ) e.all = true;
	sim.emit( e );
	// (an islander without a mind has its body decide instead)
	if ( ! sim.agent?.think ) {

		for ( const id of heard ) sim.villager( id )!.wake.due = true;
		return;

	}
	const draws = heard.map( ( id ) => ( { v: sim.villager( id )!, at: sim.random() } ) ).sort( ( a, b ) => a.at - b.at );
	for ( const [ k, { v } ] of draws.entries() ) sim.callMind( v, 'spoken-to', tick + ( k + 1 ) / ( draws.length + 1 ) );
	sim.talks.said( e );

}

/** Each tick, and for the time a paused frame stands for (`seconds`): the player's words held are
 * said once the player is quiet (see the header); words for someone who has died since are said
 * to those left, if any. */
export function stepChat( sim: Sim, seconds = 1 ): void {

	const chat = sim.state.systems.chat, typing = sim.typing > 0;
	sim.typing = Math.max( 0, sim.typing - seconds );
	if ( chat.held.length === 0 ) return;
	chat.quiet = typing ? QUIET : chat.quiet - seconds;
	if ( chat.quiet > 0 ) return;
	const held = chat.held;
	chat.held = [];
	chat.quiet = 0;
	for ( const { to, words } of held ) sayAsPlayer( sim, to, words );

}

// the living islander but the speaker whose name this is: as it is, else however its letters are
// written
function bearerOf( sim: Sim, speaker: Villager, name: string ): EntityId | undefined {

	const villagers = sim.state.villagers.filter( ( v ) => v !== speaker );
	return ( villagers.find( ( v ) => v.name === name ) ?? villagers.find( ( v ) => v.name.toLowerCase() === name.toLowerCase() ) )?.id;

}

const SPEAK = { words: { type: 'text' }, to: { type: 'audience' } } as const;

/** `speak( { words, to } )`: the mind speaks out loud, to some of those who hear it (ids), the player
 * (`player`), or everyone near (`all`): said at once (`sayAsIslander`). A name called out reaches
 * whoever bears it, though the caller may only have heard the name (`called`); one that is nobody's
 * is left out where there is someone else it speaks to. */
export const speak: Tool<typeof SPEAK> = {
	args: SPEAK,
	mind: true,
	start: ( sim, body, { words, to } ) => {

		const ids = new Set<Member>(), nobody: string[] = [], called: Record<EntityId, string> = {};
		for ( const who of to === 'all' ? [] : to ) {

			const id = who === 'player' || sim.nameOf( who ) !== undefined ? who : bearerOf( sim, body, who );
			if ( id === undefined ) nobody.push( who );
			else ids.add( id );
			if ( id !== undefined && id !== who && ! body.knownNames.includes( id ) ) called[ id ] = who;

		}
		const e = sayAsIslander( sim, body, words, to === 'all' ? to : ids.size > 0 ? [ ...ids ] : nobody, called );
		return typeof e === 'string' ? { ok: false, reason: e } : e.kind === 'said' ? { ok: true, value: `said ${ e.n }` } : { ok: false, reason: 'nobody it named could hear it' };

	},
};

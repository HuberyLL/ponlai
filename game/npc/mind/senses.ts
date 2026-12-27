import type { EntityId } from '../Perception.ts';
import type { Npc, NpcWorld } from '../World.ts';
import { distance } from './distance.ts';
import type { NpcEvent, NpcEventKind } from './events.ts';

// What reaches an NPC of what happens: which events, what it keeps of them, and being asked.
//
// Every kind of event (events.ts) says how it is perceived (PERCEIVED), and Minds.ts `happened`
// hands each one over as it happens (`perceiveEvent`). Two things may follow for each NPC it
// reaches:
//
// - It is kept in what they remember (Npc.recent), oldest first, as it is, data alone. It goes only
//   when their mind has told it again in its own words (keeping.ts `growOld`). An NPC whose agent
//   has no mind to do so (Agent `retell`) keeps the last RECENT_STEPS.
// - Its body decides again (`decides`, Wake `due`; asked by Minds.ts) for everything of the world it
//   perceives, one rule for all, but for the kinds named in KEPT_ONLY. The player's words go to its
//   mind instead (Speech.ts), and so do all words where the agent takes part in talks (Talks.ts):
//   whoever is in one has its body decide once it is out of it. Nothing polls: beside these, a body
//   with nothing under way is asked, but for one that chose to think and waits for its mind's turn.
//
// How an event is perceived:
//
// - `self`: it is the NPC's own (`who`): their body, what they were doing, what their mind did.
// - `given`: they are the one something was handed to, or whose sight someone came back into.
// - `heard`: words said that they heard, someone leaving the talk they are in (the event names who:
//   Speech.ts, Talks.ts).
// - `seen`: within SIGHT of where it happened.
// - `sky`: by everyone awake, wherever they are: the sky and the wind turning.
// - `known`: by everyone: what the player marks and sets out.
//
// Someone asleep sees and hears nothing, the player's words included, and is not told of them on
// waking. What everyone knows they know too, but it has them decide nothing. Their own body still
// reaches them.

/** what an NPC sees round it (m) */
export const SIGHT = 20;
/** the events an NPC without a mind keeps (about a day of them: first value) */
export const RECENT_STEPS = 240;

/** Whether words an NPC only overheard (said to others near it) have its body decide, as words said
 * to it do. Measured before it was set: on recorded decisions of an idle body, a line that someone
 * near spoke to another had it choose to think about as often as nothing new did (a few in a
 * hundred), and words said to it nearly always, so the body sifts what it overhears itself. */
const OVERHEARD = true;

type Sense = 'self' | 'given' | 'heard' | 'seen' | 'sky' | 'known';

/** The kinds kept without the body deciding: what others do day to day with what is everyone's
 * (`outcome`; a hand-over between others is `gave` seen, `decides`), the weather, someone back in
 * sight or gone from a talk, and what its own mind did (its own words: `decides`). */
const KEPT_ONLY: ReadonlySet<NpcEventKind> = new Set( [ 'outcome', 'sky', 'wind', 'returned', 'unsaid', 'left', 'planned', 'overran' ] );

/** A kind that reaches no NPC is for the player alone. */
const PERCEIVED: Readonly<Record<NpcEventKind, readonly Sense[]>> = {
	landed: [ 'seen' ],
	died: [ 'seen' ],
	state: [ 'self' ],
	need: [ 'self' ],
	// (the speaker keeps its words as it says them, and those who heard them as they hear them)
	said: [ 'self', 'heard' ],
	unsaid: [ 'self' ],
	voided: [],
	left: [ 'heard' ],
	parted: [],
	woke: [],
	gave: [ 'self', 'given', 'seen' ],
	placed: [ 'known' ],
	marked: [ 'known' ],
	unmarked: [ 'known' ],
	built: [ 'seen' ],
	started: [ 'seen' ],
	stopped: [ 'seen' ],
	low: [ 'seen' ],
	finished: [ 'self' ],
	planned: [ 'self' ],
	// (what it wrote of itself it reads as it now stands: page/Reading.ts)
	wrote: [],
	overran: [ 'self' ],
	thought: [ 'self' ],
	// what an action is made of, and what it took from the land: it ends as a whole (`finished`)
	chose: [],
	began: [],
	outcome: [ 'seen' ],
	gathered: [],
	unanswered: [],
	// (it remembers what it told, not that it told it)
	retold: [],
	sky: [ 'sky' ],
	wind: [ 'sky' ],
	returned: [ 'given' ],
};

function senseOf( world: NpcWorld, npc: Npc, e: NpcEvent ): Sense | null {

	for ( const sense of PERCEIVED[ e.kind ] ) {

		if ( sense === 'self' && 'who' in e && e.who === npc.id ) return sense;
		if ( sense === 'given' && ( e.kind === 'gave' || e.kind === 'returned' ) && e.to === npc.id ) return sense;
		if ( sense === 'known' || ( sense === 'sky' && world.isAware( npc ) ) ) return sense;
		if ( sense === 'heard' && ( e.kind === 'said' || e.kind === 'left' ) && e.heard.includes( npc.id ) ) return sense;
		if ( sense === 'seen' && world.isAware( npc ) ) {

			const p = world.placeOf( e );
			if ( p && distance( p, npc.pos ) <= SIGHT ) return sense;

		}

	}
	return null;

}

/** `forgets`: nothing grows old in its own words, so the oldest goes. */
export function perceiveEvent( world: NpcWorld, e: NpcEvent, forgets: boolean ): void {

	if ( PERCEIVED[ e.kind ].length === 0 ) return;
	for ( const npc of world.npcs() ) {

		const sense = senseOf( world, npc, e );
		if ( ! sense || ( ( e.kind === 'outcome' || ( e.kind === 'gave' && sense === 'seen' ) ) && ! isOthers( world, npc, e ) ) ) continue;
		npc.recent.push( { event: world.asKnown?.( npc, e ) ?? e } );
		if ( forgets && npc.recent.length > RECENT_STEPS ) npc.recent.splice( 0, npc.recent.length - RECENT_STEPS );
		if ( e.kind === 'died' ) npc.knownDead.push( e.who );
		if ( e.kind === 'said' && sense === 'heard' ) learnName( world, npc, e );
		if ( decides( world, npc, e, sense ) ) npc.wake.due = true;

	}

}

// whether words hold a name: whole, where its script puts letters side by side in a word ("Tom" is
// not in "Tomorrow"); Chinese runs on, so a name in it stands anywhere, but not as a part of someone
// else's longer one (`others`: the names there are). As it was typed, or as a name is written: one
// typed "anna" is in "I'm Anna", and one that is a word too, "Will", is not in "I will"
function holdsName( words: string, name: string, others: readonly string[] ): boolean {

	const plain = ( text: string ) => text.replace( /[\\^$.*+?()[\]{}|]/g, '\\$&' ), begun = ( text: string ) => text.replace( /(?<!\p{L})\p{L}/gu, ( c ) => c.toUpperCase() );
	const longer = others.filter( ( one ) => one.length > name.length && one.toLowerCase().includes( name.toLowerCase() ) ).sort( ( a, b ) => b.length - a.length );
	const left = longer.reduce( ( text, one ) => text.replace( new RegExp( plain( one ), 'giu' ), ' ' ), words );
	const letter = '(?!\\p{Script=Han})[\\p{L}\\p{N}]', own = [ name, begun( name ), begun( name.toLowerCase() ) ].map( plain ).join( '|' );
	return new RegExp( `(?<!${ letter }(?=${ letter }))(?:${ own })(?!(?<=${ letter })${ letter })`, 'u' ).test( left );

}

// Nobody knows another's name to begin with. Whoever hears a person say words with that person's
// own name in them knows it from then on; no one else's words teach it, the player's neither. An
// event keeps ids, never names, so what was seen of them before reads by the name too, once it is
// known (page/Reading.ts). The player's name everyone knows.
function learnName( world: NpcWorld, npc: Npc, { who, words }: Extract<NpcEvent, { kind: 'said' }> ): void {

	const names = world.names(), name = who === 'player' || who === npc.id || npc.knownNames.includes( who ) ? undefined : names[ who ];
	if ( name !== undefined && words !== undefined && holdsName( words, name, [ world.player, ...Object.values( names ) ] ) ) npc.knownNames.push( who as EntityId );

}

// whether something another did, seen, was with what is everyone's: a hand-over, or what went into
// a shared place or came out of it
function isOthers( world: NpcWorld, npc: Npc, e: NpcEvent ): boolean {

	if ( e.kind === 'gave' ) return e.who !== npc.id && e.to !== npc.id;
	if ( e.kind !== 'outcome' || e.who === npc.id || e.outcome !== 'done' || ! e.moved ) return false;
	const { place } = ( e.call.args ?? {} ) as { place?: string };
	return place !== undefined && world.isShared( place );

}

// Whether an event has the body decide again: of words, those it heard from an NPC, not its own nor
// the player's, which go to its mind; of its own doings, one that ended, not one broken off for
// another.
function decides( world: NpcWorld, npc: Npc, e: NpcEvent, sense: Sense ): boolean {

	if ( KEPT_ONLY.has( e.kind ) ) return false;
	if ( e.kind === 'said' ) return sense === 'heard' && e.who !== 'player' && ( OVERHEARD || e.to.includes( npc.id ) );
	if ( e.kind === 'gave' ) return sense === 'given';
	if ( e.kind === 'finished' ) return e.outcome !== 'interrupted';
	return sense !== 'known' || world.isAware( npc );

}

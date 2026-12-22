import { atBuilding, buildingOf, isBuilt, landmarkAt, storeOf } from './buildings.ts';
import type { PlaceName, SimEvent, SimEventKind } from './events.ts';
import { room } from './items.ts';
import { knowsBuilding } from './known.ts';
import { distance } from './maths.ts';
import { buildingKind, isUnaware } from './registry.ts';
import type { Sim } from './Sim.ts';
import { SECONDS_PER_GAME_DAY } from './types.ts';
import type { BuildingState, Landmark, Vec2, Villager, Wake } from './types.ts';

// What reaches an islander of what happens: which events, what it keeps of them, and being asked.
//
// What reaches an islander of what happens (events.ts). Every kind of event says how it is
// perceived (PERCEIVED), and Sim.emit hands each one over as it happens (`perceiveEvent`). Two
// things may follow for each islander it reaches:
//
// - It is kept in what they remember (Villager.recent), oldest first, as it is, data alone. It goes
//   only when their mind has told it again in its own words (mind.ts `growOld`). An islander whose
//   agent has no mind to do so (agent.ts `retell`: the stand-in) keeps the last RECENT_STEPS.
// - Its body decides again (`decides`, Wake `due`; asked by Sim.ts) for everything of the world it
//   perceives, one rule for all: what it sees (someone landed or died, a building built, one that runs
//   on a supply started, running low or stopped), what it hears (words said to it, and words it
//   overheard: chat.ts), what everyone knows (while it is awake), what is handed to it; and of its own,
//   what it was doing ended (done or not, not broken off for another), its body crossed a line (a state
//   began or ended, a need fell to its critical line), its mind came back from thinking. The kinds kept
//   and never asked about are named (KEPT_ONLY): what others do day to day with what is everyone's (put
//   into or taken from a store, fuel put in, things brought to a site, a hand-over between others), the
//   sky and the wind turning, someone coming back into sight or leaving a talk, and what its own mind
//   did, its words included. The player's words go to its mind instead (chat.ts), and so do all words
//   where the agent takes part in talks (talk.ts): whoever is in one has its body decide once it is out
//   of it. Nothing polls: beside these, a body with nothing under way is asked, but for one that chose
//   to think and waits for its mind's turn (Sim.ts `wake`).
//
// How an event is perceived:
//
// - `self`: it is the islander's own (`who`): their body, what they were doing, what their mind did.
// - `given`: they are the one something was handed to.
// - `heard`: words said that they heard, someone leaving the talk they are in (the event names who:
//   chat.ts, talk.ts).
// - `seen`: within SIGHT of where it happened.
// - `sky`: by everyone awake, wherever they are: the sky and the wind turning.
// - `known`: by everyone: what the player marks and sets out.
//
// Someone asleep (an option that declares it: registry.ts OptionDef `unaware`) sees and hears
// nothing, the player's words included, and is not told of them on waking. What everyone knows they
// know too, but it has them decide nothing. Their own body still reaches them.
//
// Whose death an islander perceived they know for good (`knownDead`), past the events they keep.
//
// An event keeps where it happened as a person would say it: the built building nearest to it,
// within SIGHT of it, and whether it was close by (`landmarkOf`, events.ts Named `landmark`), kept
// as it happens since a sentence of it is told long after, when others may have been built. Where:
// the building or the resource it tells of, where someone died, else where its doer stood. The
// building an event tells of is never its own landmark: it has the nearest other. With no built
// building in sight there is none. An islander knows an event by the buildings they know themselves
// (known.ts, `asKnown`): one they have never seen is no landmark to them and has no part in how its
// kind is numbered. Which sentences say it is the reader's (brain/Remembering.ts).
//
// Nobody knows another's name to begin with. Whoever hears a person say words with that person's own
// name in them knows it from then on (`learnName`, Villager.knownNames); no one else's words teach
// it, the player's neither. An event keeps ids, never names, so what was seen of them before reads
// by the name too, once it is known (brain/Reading.ts). The player's name everyone knows.
//
// Someone who was out of sight for AWAY or more and walks back into it has come back (`returned`), to
// each who sees them (`seePeople`): it is their own walking that brought them near, more than that of
// the one who sees them, so one who comes home does not find that the others came back. Whom one lay
// beside asleep never left one's sight.
//
// A store is open only to someone at it, who then remembers what it held and when it last stood at
// it (`seeStores`, Villager.stores): what they go by until they come back to it, whoever was there
// meanwhile.

/** someone this far off (m) is near: beside one, as one tells it (brain/Reading.ts), and close
 * enough to see how much more they could carry (people.ts) */
export const NEAR = 15;
/** what an islander sees round them (m) */
export const SIGHT = 20;
/** how long (game seconds: half a day) someone was out of sight for their coming back to be noted */
export const AWAY = SECONDS_PER_GAME_DAY / 2;
/** the events an islander without a mind keeps (about a day of them: first value) */
export const RECENT_STEPS = 240;

/** Whether words an islander only overheard (said to others near it) have its body decide, as words
 * said to it do. Measured before it was set: on recorded decisions of an idle body, a line that
 * someone near spoke to another had it choose to think about as often as nothing new did (a few in
 * a hundred), and words said to it nearly always, so the body sifts what it overhears itself. */
const OVERHEARD = true;

type Sense = 'self' | 'given' | 'heard' | 'seen' | 'sky' | 'known';

/** The kinds kept without the body deciding (see the header): what others do day to day with what
 * is everyone's (`outcome`, a hand-over between others: `gave` seen), the weather, someone back in
 * sight or gone from a talk, and what its own mind did (its own words: `decides`). */
const KEPT_ONLY: ReadonlySet<SimEventKind> = new Set( [ 'outcome', 'sky', 'wind', 'returned', 'unsaid', 'left', 'planned', 'overran' ] );

/** How each kind of event is perceived (see the header). A kind that reaches no islander is for the
 * player alone. */
const PERCEIVED: Readonly<Record<SimEventKind, readonly Sense[]>> = {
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
	// (what it wrote of itself it reads as it now stands: brain/Reading.ts)
	wrote: [],
	overran: [ 'self' ],
	thought: [ 'self' ],
	// what an action is made of, and what it took from the land: it ends as a whole (`finished`)
	chose: [],
	began: [],
	// (what others did with what is everyone's, seen: kept, nobody is asked for it)
	outcome: [ 'seen' ],
	gathered: [],
	unanswered: [],
	// (it remembers what it told, not that it told it)
	retold: [],
	sky: [ 'sky' ],
	wind: [ 'sky' ],
	returned: [ 'given' ],
};

/** Whether an islander hears and sees what goes on round them now (see the header). */
export function isAware( v: Readonly<Villager> ): boolean {

	const call = v.action?.call;
	return call?.tool !== 'do' || ! isUnaware( ( call.args as { action?: unknown } ).action );

}

/** A new islander's: nothing to be asked yet. */
export function newWake(): Wake {

	return { due: false, asked: false, after: 0, mind: [], thinking: [], mindAfter: 0, failures: 0, since: 0, retellAfter: 0 };

}

// where an event happened: where its building stands, else where the one it is about does
function placeOf( sim: Sim, e: SimEvent ): Vec2 | undefined {

	if ( 'building' in e ) return buildingOf( sim.state, e.building );
	return 'who' in e ? e.kind === 'died' ? e.at : sim.villager( e.who )?.pos : undefined;

}

// how an event reaches an islander, or null
function senseOf( sim: Sim, v: Villager, e: SimEvent ): Sense | null {

	for ( const sense of PERCEIVED[ e.kind ] ) {

		if ( sense === 'self' && 'who' in e && e.who === v.id ) return sense;
		if ( sense === 'given' && ( e.kind === 'gave' || e.kind === 'returned' ) && e.to === v.id ) return sense;
		if ( sense === 'known' || ( sense === 'sky' && isAware( v ) ) ) return sense;
		if ( sense === 'heard' && ( e.kind === 'said' || e.kind === 'left' ) && e.heard.includes( v.id ) ) return sense;
		if ( sense === 'seen' && isAware( v ) ) {

			const p = placeOf( sim, e );
			if ( p && distance( p, v.pos ) <= SIGHT ) return sense;

		}

	}
	return null;

}

/** The landmark of where an event happened (see the header); undefined for none. */
export function landmarkOf( sim: Sim, e: SimEvent, known?: ( b: BuildingState ) => boolean ): Landmark | undefined {

	const { state } = sim, at = ( p: Vec2 | undefined, but?: string ) => p && landmarkAt( state, p, SIGHT, but, known );
	// (where the building or what grows is, else where the doer stands)
	const of = ( place: unknown, who: string ) => {

		const id = typeof place === 'string' ? place : '', b = buildingOf( state, id );
		return at( b ?? sim.resources.get( id ) ?? sim.villager( who )?.pos, b?.id );

	};
	switch ( e.kind ) {

		case 'died': return at( e.at );
		case 'placed': case 'built': return at( buildingOf( state, e.building ), e.building );
		case 'marked': case 'unmarked': return at( sim.resources.get( e.place ) );
		case 'finished': return of( e.args.place, e.who );
		case 'outcome': return of( ( e.call.args as { place?: unknown } | undefined )?.place, e.who );
		default: return undefined;

	}

}

/** How the buildings and marked resources an event names are told apart as it happens
 * (events.ts `names`): each by its kind, numbered among those of its kind where there are several
 * (buildings in the order placed, marks by their place), and a building still a site so marked;
 * undefined when it names none. */
export function namesOf( sim: Sim, e: SimEvent, known?: ( b: BuildingState ) => boolean ): Record<string, PlaceName> | undefined {

	const ids = new Set<string>(), add = ( id: unknown ) => typeof id === 'string' && ids.add( id );
	add( e.landmark?.place );
	if ( 'building' in e ) add( e.building );
	if ( 'place' in e ) add( e.place );
	if ( 'args' in e ) add( e.args.place );
	if ( 'call' in e ) add( ( e.call.args as { place?: unknown } | undefined )?.place );
	return placeNames( sim, ids, known );

}

/** How the buildings and marked resources of these ids are told apart now (`namesOf`); undefined
 * for none of them. */
function placeNames( sim: Sim, ids: Iterable<string>, known: ( b: BuildingState ) => boolean = () => true ): Record<string, PlaceName> | undefined {

	const out: Record<string, PlaceName> = {}, order = ( id: string ) => Number( /\d+$/.exec( id )?.[ 0 ] );
	for ( const id of ids ) {

		const b = buildingOf( sim.state, id ), r = b ? undefined : sim.resources.get( id );
		const same = b ? sim.state.buildings.filter( ( x ) => x.kind === b.kind && ( x === b || known( x ) ) ).map( ( x ) => x.id ).sort( ( x, y ) => order( x ) - order( y ) )
			: r ? sim.state.systems.marks.list.filter( ( m ) => sim.resources.get( m.place )?.kind === r.kind ).map( ( m ) => m.place ).sort() : null;
		if ( ! same ) continue;
		const name: PlaceName = { kind: b ? b.kind : r!.kind }, n = same.indexOf( id );
		if ( same.length > 1 && n >= 0 ) name.n = n + 1;
		if ( b && ! isBuilt( b ) ) name.site = true;
		out[ id ] = name;

	}
	return Object.keys( out ).length > 0 ? out : undefined;

}

// an event as an islander knows it, by the buildings they know (see the header): itself, for whoever
// knows them all
function asKnown( sim: Sim, v: Villager, e: SimEvent ): SimEvent {

	const known = ( b: BuildingState ) => knowsBuilding( v, b );
	if ( sim.state.buildings.every( known ) ) return e;
	const own = { ...e }, landmark = landmarkOf( sim, e, known );
	delete own.landmark;
	delete own.names;
	if ( landmark ) own.landmark = landmark;
	const names = namesOf( sim, own, known );
	if ( names ) own.names = names;
	return own;

}

/** What happened reaches the islanders it reaches (see the header). */
export function perceiveEvent( sim: Sim, e: SimEvent ): void {

	if ( PERCEIVED[ e.kind ].length === 0 ) return;
	for ( const v of sim.state.villagers ) {

		const sense = senseOf( sim, v, e );
		if ( ! sense || ( ( e.kind === 'outcome' || ( e.kind === 'gave' && sense === 'seen' ) ) && ! shared( sim, v, e ) ) ) continue;
		v.recent.push( { event: asKnown( sim, v, e ) } );
		if ( ! sim.agent?.retell ) forget( v );
		if ( e.kind === 'died' ) v.knownDead.push( e.who );
		if ( e.kind === 'said' && sense === 'heard' ) learnName( sim, v, e );
		if ( decides( v, e, sense ) ) v.wake.due = true;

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

// what an islander heard someone say of themselves by name (see the header)
function learnName( sim: Sim, v: Villager, { who, words }: Extract<SimEvent, { kind: 'said' }> ): void {

	const name = who === 'player' || who === v.id || v.knownNames.includes( who ) ? undefined : sim.nameOf( who );
	const others = [ sim.state.systems.names.player, ...sim.state.villagers.map( ( o ) => o.name ), ...sim.state.systems.life.dead.map( ( o ) => o.name ) ];
	if ( name !== undefined && words !== undefined && holdsName( words, name, others ) ) v.knownNames.push( who );

}

// whether something another did, seen, was with what is everyone's: a hand-over, or what went into
// a building or came out of it
function shared( sim: Sim, v: Villager, e: SimEvent ): boolean {

	if ( e.kind === 'gave' ) return e.who !== v.id && e.to !== v.id;
	if ( e.kind !== 'outcome' || e.who === v.id || e.outcome !== 'done' || ! e.moved || e.call.tool !== 'do' ) return false;
	const place = ( e.call.args as { place?: string } ).place;
	return sim.state.buildings.some( ( b ) => b.id === place );

}

// whether an event has the body decide again (see the header): words it heard from an islander,
// said to it or overheard (OVERHEARD), but not its own nor the player's, which go to its mind
function decides( v: Villager, e: SimEvent, sense: Sense ): boolean {

	if ( KEPT_ONLY.has( e.kind ) ) return false;
	if ( e.kind === 'said' ) return sense === 'heard' && e.who !== 'player' && ( OVERHEARD || e.to.includes( v.id ) );
	if ( e.kind === 'gave' ) return sense === 'given';
	if ( e.kind === 'finished' ) return e.outcome !== 'interrupted';
	return sense !== 'known' || isAware( v );

}

// the oldest past what one without a mind keeps go
function forget( v: Villager ): void {

	if ( v.recent.length > RECENT_STEPS ) v.recent.splice( 0, v.recent.length - RECENT_STEPS );

}

/** Each tick, once all have walked: whom an islander has in sight now, and who came back into it
 * (see the header). */
export function seePeople( sim: Sim, v: Villager ): void {

	const tick = sim.state.systems.clock.tick;
	for ( const o of sim.state.villagers ) {

		if ( o === v || distance( o.pos, v.pos ) > SIGHT ) continue;
		const last = v.sighted[ o.id ];
		v.sighted[ o.id ] = tick;
		if ( last === undefined || tick - last < AWAY || ! isAware( v ) ) continue;
		// how much nearer each brought the two this tick
		const was = distance( o.prev, v.prev ), theirs = was - distance( o.pos, v.prev ), own = was - distance( o.prev, v.pos );
		if ( theirs > Math.max( own, 0 ) ) sim.emit( { kind: 'returned', tick, who: o.id, to: v.id } );

	}

}

/** Each tick: what the stores an islander stands at hold now is what it knows of them. */
export function seeStores( sim: Sim, v: Villager ): void {

	for ( const b of sim.state.buildings ) {

		if ( ! buildingKind( b.kind )?.capacity || ! isBuilt( b ) || ! atBuilding( sim.grid, b, v.pos ) || ! isAware( v ) ) continue;
		const seen = v.stores[ b.id ], store = storeOf( b ), kinds = Object.keys( store.items ), tick = sim.state.systems.clock.tick;
		if ( seen && kinds.length === Object.keys( seen.items ).length && kinds.every( ( kind ) => seen.items[ kind ] === store.items[ kind ] ) ) {

			seen.at = tick;
			continue;

		}
		v.stores[ b.id ] = { items: { ...store.items }, room: Math.floor( room( store ) * 10 ) / 10, at: tick };

	}

}

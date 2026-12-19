import { atBuilding, buildingOf, isBuilt, storeOf } from './buildings.ts';
import type { PlaceName, SimEvent, SimEventKind } from './events.ts';
import { room } from './items.ts';
import { distance } from './maths.ts';
import { buildingKind, isUnaware } from './registry.ts';
import type { Sim } from './Sim.ts';
import type { MindReason, Vec2, Villager, Wake } from './types.ts';

// What reaches an islander of what happens: which events, what it keeps of them, and being asked.
//
// What reaches an islander of what happens (events.ts). Every kind of event says how it is
// perceived (PERCEIVED), and Sim.emit hands each one over as it happens (`perceiveEvent`). Two
// things may follow for each islander it reaches:
//
// - It is kept in their recent events (Villager.recent), oldest first, about a day of them
//   (RECENT_STEPS): past that the oldest FORGET_AT_ONCE go together, so what is read begins the
//   same from one time to the next (brain/Models.ts). The event is kept as it is, data alone.
// - Its body decides again (`decides`, Wake `due`; asked by Sim.ts) for everything of the world it
//   perceives, one rule for all: what it sees (someone landed or died, a building built, one that
//   runs on a supply started, running low or stopped), what it hears, what everyone knows (while it
//   is awake), what is handed to it; and of its own, what it was doing ended (done or not, not
//   broken off for another), its body crossed a line (a state began or ended, a need fell to its
//   critical line), its mind came back from thinking. The kinds kept and never asked about are
//   named (KEPT_ONLY): what others do day to day with what is everyone's (put into or taken from a
//   store, fuel put in, things brought to a site, a hand-over between others), and what it said or
//   wrote itself. The player's words go to its mind instead. Nothing polls: beside these, a body
//   with nothing under way is asked (Sim.ts `wake`).
//
// How an event is perceived:
//
// - `self`: it is the islander's own (`who`): their body, what they were doing, what they meant to
//   say.
// - `given`: they are the one something was handed to.
// - `heard`: within EARSHOT of the one who spoke, straight across, at that tick; the player, who is
//   not on the island, is heard by everyone spoken to, wherever they are.
// - `seen`: within SIGHT of where it happened.
// - `known`: by everyone: what the player marks and sets out.
//
// Someone asleep (an option that declares it: registry.ts OptionDef `unaware`) hears and sees
// nothing, the player's words included: those are not kept for later. What everyone knows they
// know too, but it has them decide nothing. Their own body still reaches them.
//
// The player's words are kept until the islander's mind has read them (`unread`), past what is
// kept otherwise, and have the mind asked at once (Wake.mind, `wakeMind`), where its agent has one
// (agent.ts `Agent.think`).
//
// Whose death an islander perceived they know for good (`knownDead`), past the events they keep.
//
// A store is open only to someone at it, who then remembers what it held and when it last stood at
// it (`seeStores`, Villager.stores): what they go by until they come back to it, whoever was there
// meanwhile.

/** words carry this far (m) */
export const EARSHOT = 15;
/** what an islander sees round them (m) */
export const SIGHT = 20;
/** the recent events an islander keeps (about a day of them: first value), and how many of the
 * oldest go at once past it, so what it reads begins the same from one time to the next
 * (brain/Models.ts, what a vendor keeps) */
export const RECENT_STEPS = 240, FORGET_AT_ONCE = 40;

type Sense = 'self' | 'given' | 'heard' | 'seen' | 'known';

/** The kinds kept without the body deciding (see the header): what others do day to day with what
 * is everyone's (`outcome`, a hand-over between others: `gave` seen), and what its own mind did. */
const KEPT_ONLY: ReadonlySet<SimEventKind> = new Set( [ 'outcome', 'meant', 'planned', 'wrote', 'pooled', 'misnamed', 'overran' ] );

/** How each kind of event is perceived (see the header). A kind that reaches no islander is for the
 * player alone. */
const PERCEIVED: Readonly<Record<SimEventKind, readonly Sense[]>> = {
	landed: [ 'seen' ],
	died: [ 'seen' ],
	state: [ 'self' ],
	need: [ 'self' ],
	// (the speaker keeps what it meant to say, from the moment it decided on it, and the others the
	// lines as they are said)
	said: [ 'heard' ],
	meant: [ 'self' ],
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
	wrote: [ 'self' ],
	overran: [ 'self' ],
	thought: [ 'self' ],
	pooled: [ 'self' ],
	misnamed: [ 'self' ],
	// what an action is made of, and what it took from the land: it ends as a whole (`finished`)
	chose: [],
	began: [],
	// (what others did with what is everyone's, seen: kept, nobody is asked for it)
	outcome: [ 'seen' ],
	gathered: [],
	unanswered: [],
};

/** Whether an islander hears and sees what goes on round them now (see the header). */
export function isAware( v: Readonly<Villager> ): boolean {

	const call = v.action?.call;
	return call?.tool !== 'do' || ! isUnaware( ( call.args as { action?: unknown } ).action );

}

/** A new islander's: nothing to be asked yet. */
export function newWake(): Wake {

	return { due: false, asked: false, after: 0, mind: [], thinking: [], mindAfter: 0, failures: 0 };

}

/** The islander's mind is to be asked, for a reason (once for each). */
function wakeMind( v: Villager, why: MindReason ): void {

	if ( ! v.wake.mind.includes( why ) ) v.wake.mind.push( why );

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
		if ( sense === 'given' && e.kind === 'gave' && e.to === v.id ) return sense;
		if ( sense === 'known' ) return sense;
		if ( ( sense === 'heard' || sense === 'seen' ) && isAware( v ) ) {

			// (a speaker keeps what it meant, not its lines as they are said)
			if ( e.kind === 'said' && e.who === v.id ) return null;
			if ( e.kind === 'said' && e.who === 'player' ) {

				if ( e.to === undefined || e.to === 'all' || e.to.includes( v.id ) ) return sense;
				continue;

			}

			const p = placeOf( sim, e );
			if ( p && distance( p, v.pos ) <= ( sense === 'heard' ? EARSHOT : SIGHT ) ) return sense;

		}

	}
	return null;

}

/** How the buildings and marked resources an event names are told apart as it happens
 * (events.ts `names`): each by its kind, numbered among those of its kind where there are several
 * (buildings in the order placed, marks by their place), and a building still a site so marked;
 * undefined when it names none. */
export function namesOf( sim: Sim, e: SimEvent ): Record<string, PlaceName> | undefined {

	const ids = new Set<string>(), add = ( id: unknown ) => typeof id === 'string' && ids.add( id );
	if ( 'building' in e ) add( e.building );
	if ( 'place' in e ) add( e.place );
	if ( 'args' in e ) add( e.args.place );
	if ( 'call' in e ) add( ( e.call.args as { place?: unknown } | undefined )?.place );
	const out: Record<string, PlaceName> = {}, order = ( id: string ) => Number( /\d+$/.exec( id )?.[ 0 ] );
	for ( const id of ids ) {

		const b = buildingOf( sim.state, id ), r = b ? undefined : sim.resources.get( id );
		const same = b ? sim.state.buildings.filter( ( x ) => x.kind === b.kind ).map( ( x ) => x.id ).sort( ( x, y ) => order( x ) - order( y ) )
			: r ? sim.state.systems.marks.list.filter( ( m ) => sim.resources.get( m.place )?.kind === r.kind ).map( ( m ) => m.place ).sort() : null;
		if ( ! same ) continue;
		const name: PlaceName = { kind: b ? b.kind : r!.kind }, n = same.indexOf( id );
		if ( same.length > 1 && n >= 0 ) name.n = n + 1;
		if ( b && ! isBuilt( b ) ) name.site = true;
		out[ id ] = name;

	}
	return Object.keys( out ).length > 0 ? out : undefined;

}

/** What happened reaches the islanders it reaches (see the header). */
export function perceiveEvent( sim: Sim, e: SimEvent ): void {

	if ( PERCEIVED[ e.kind ].length === 0 ) return;
	for ( const v of sim.state.villagers ) {

		const sense = senseOf( sim, v, e );
		if ( ! sense || ( ( e.kind === 'outcome' || ( e.kind === 'gave' && sense === 'seen' ) ) && ! shared( sim, v, e ) ) ) continue;
		const forMind = e.kind === 'said' && e.who === 'player' && sim.agent?.think !== undefined;
		v.recent.push( forMind ? { event: e, unread: true } : { event: e } );
		forget( v );
		if ( e.kind === 'died' ) v.knownDead.push( e.who );
		if ( forMind ) wakeMind( v, 'spoken-to' );
		if ( decides( v, e, sense ) ) v.wake.due = true;

	}

}

// whether something another did, seen, was with what is everyone's: a hand-over, or what went into
// a building or came out of it
function shared( sim: Sim, v: Villager, e: SimEvent ): boolean {

	if ( e.kind === 'gave' ) return e.who !== v.id && e.to !== v.id;
	if ( e.kind !== 'outcome' || e.who === v.id || e.outcome !== 'done' || ! e.moved || e.call.tool !== 'do' ) return false;
	const place = ( e.call.args as { place?: string } ).place;
	return sim.state.buildings.some( ( b ) => b.id === place );

}

// whether an event has the body decide again (see the header). The player's words go to its mind,
// which is asked at once.
function decides( v: Villager, e: SimEvent, sense: Sense ): boolean {

	if ( KEPT_ONLY.has( e.kind ) ) return false;
	if ( e.kind === 'gave' ) return sense === 'given';
	if ( e.kind === 'finished' ) return e.outcome !== 'interrupted';
	if ( e.kind === 'said' && e.who === 'player' ) return false;
	return sense !== 'known' || isAware( v );

}

// the oldest past what is kept go (once past it, FORGET_AT_ONCE more of them), but never words of
// the player's still to be read
function forget( v: Villager ): void {

	if ( v.recent.length <= RECENT_STEPS ) return;
	for ( let over = v.recent.length - RECENT_STEPS + FORGET_AT_ONCE; over > 0; over -- ) {

		const oldest = v.recent.findIndex( ( r ) => ! r.unread );
		if ( oldest < 0 ) return;
		v.recent.splice( oldest, 1 );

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

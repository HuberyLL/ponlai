import { atBuilding, buildingOf, isBuilt, storeOf } from './buildings.ts';
import type { SimEvent, SimEventKind } from './events.ts';
import { room } from './items.ts';
import { distance } from './maths.ts';
import { buildingKind, isUnaware } from './registry.ts';
import type { Sim } from './Sim.ts';
import { isPressed } from './needs.ts';
import type { MindReason, Vec2, Villager, Wake } from './types.ts';

// What reaches an islander of what happens: which events, what it keeps of them, and being woken.
//
// What reaches an islander of what happens (events.ts). Every kind of event says how it is
// perceived (PERCEIVED), and Sim.emit hands each one over as it happens (`perceiveEvent`). Two
// things follow for each islander it reaches:
//
// - It is kept in their recent events (Villager.recent), oldest first, at most RECENT_KEPT: what
//   falls off the end is forgotten. The event is kept as it is, data alone. An activity that ends
//   as it ended before takes the place of that time and counts it (`times`): one who goes back and
//   forth all day remembers that, and what else there was. So does the last time it thought.
// - Their agent is to be asked what they do next (`Wake.due`; asked by Sim.ts), once however many
//   events came since. Beside having nothing under way at all, this is the only thing that has an
//   agent asked: nothing polls. What an islander did itself with its mind (said a line, wrote a
//   document) or by picking something else to do is kept and has nobody asked.
//
// How an event is perceived:
//
// - `self`: it is the islander's own (`who`): their body, what they were doing, what they said.
// - `given`: they are the one something was handed to.
// - `heard`: within EARSHOT of the one who spoke, straight across, at that tick; the player, who is
//   not on the island, is heard by everyone spoken to, wherever they are.
// - `seen`: within SIGHT of where it happened.
// - `known`: by everyone: what the player marks and sets out.
//
// Someone asleep (an option that declares it: registry.ts OptionDef `unaware`) hears and sees
// nothing, the player's words included: those are not kept for later. What everyone knows they
// know too, but it has nobody asked before they wake. Their own body still reaches them.
//
// The player's words are kept until the islander's mind has read them (`unread`), even past
// RECENT_KEPT, and have the mind asked at once (Wake.mind), where its agent has one
// (agent.ts `Agent.think`).
//
// How often the mind is asked for a reason of its own (`wakeMind`): a wish to think does not count
// within SETTLED game seconds of a new plan, unless a need is at its critical line (`pressed`), and
// no such reason is taken up twice within SETTLED, nor while the mind is at something already; only
// one that wants a new plan (none, or nothing of it that can be done now; something that could not
// be done) then waits, and is met if the mind plans anew meanwhile. A plan that is done wakes
// nothing by itself (Sim.ts `ask`). The player's words and a wish to speak are never held back.
//
// Whose death an islander perceived they know for good (`knownDead`), past the events they keep.
//
// A store is open only to someone at it, who then remembers what it held (`seeStores`,
// Villager.stores): what they go by until they come back to it, whoever was there meanwhile.

/** words carry this far (m) */
export const EARSHOT = 15;
/** what an islander sees round them (m) */
export const SIGHT = 20;
/** the recent events an islander keeps, the oldest forgotten (first value) */
export const RECENT_KEPT = 30;

/** how long a new plan is left to itself, and a reason to think is not repeated (game seconds: a
 * minute on screen; first value) */
export const SETTLED = 60 * 60;

type Sense = 'self' | 'given' | 'heard' | 'seen' | 'known';

/** How each kind of event is perceived (see the header), and by which of those ways it is only
 * kept, asking nobody (`quiet`). A kind that reaches no islander is for the player alone. */
const PERCEIVED: Readonly<Record<SimEventKind, { by: readonly Sense[]; quiet?: readonly Sense[] }>> = {
	landed: { by: [ 'seen' ] },
	died: { by: [ 'seen' ] },
	state: { by: [ 'self' ] },
	need: { by: [ 'self' ] },
	said: { by: [ 'self', 'heard' ], quiet: [ 'self' ] },
	gave: { by: [ 'self', 'given' ], quiet: [ 'self' ] },
	placed: { by: [ 'known' ] },
	marked: { by: [ 'known' ] },
	unmarked: { by: [ 'known' ] },
	built: { by: [ 'seen' ] },
	started: { by: [ 'seen' ] },
	stopped: { by: [ 'seen' ] },
	finished: { by: [ 'self' ] },
	planned: { by: [ 'self' ] },
	fulfilled: { by: [ 'self' ] },
	wrote: { by: [ 'self' ], quiet: [ 'self' ] },
	overran: { by: [ 'self' ], quiet: [ 'self' ] },
	thought: { by: [ 'self' ], quiet: [ 'self' ] },
	// what an activity is made of, and what it took from the land: it ends as a whole (`finished`)
	chose: { by: [] },
	began: { by: [] },
	outcome: { by: [] },
	gathered: { by: [] },
	unanswered: { by: [] },
};

/** Whether an islander hears and sees what goes on round them now (see the header). */
export function isAware( v: Readonly<Villager> ): boolean {

	const call = v.action?.call;
	return call?.tool !== 'do' || ! isUnaware( ( call.args as { action?: unknown } ).action );

}

/** A new islander's: nothing to be asked yet. */
export function newWake(): Wake {

	return { due: false, asked: false, after: 0, mind: [], thinking: [], mindAfter: 0, minded: {}, settled: 0 };

}

/** The islander's mind is to be asked, for a reason (once for each), unless it is too soon for that
 * one (see the header). */
export function wakeMind( sim: Sim, v: Villager, why: MindReason ): void {

	const { wake } = v, { tick } = sim.state.systems.clock;
	if ( why === 'think' && isPressed( v.needs ) ) why = 'pressed';
	if ( why !== 'spoken-to' && why !== 'speak' ) {

		// (what wants a new plan waits for what the mind is at to end without one)
		if ( wake.mind.length + ( PLANLESS.includes( why ) ? 0 : wake.thinking.length ) > 0 || tick < ( wake.minded[ why ] ?? - Infinity ) + SETTLED || ( why === 'think' && tick < wake.settled ) ) return;
		wake.minded[ why ] = tick;

	}
	if ( ! wake.mind.includes( why ) ) wake.mind.push( why );

}

// the reasons that a new plan does away with
const PLANLESS: readonly MindReason[] = [ 'plan', 'stuck' ];

/** The islander has a new plan: left to itself for a while, and what still waited for one is met. */
export function planAnew( sim: Sim, { wake }: Villager ): void {

	wake.settled = sim.state.systems.clock.tick + SETTLED;
	for ( const why of PLANLESS ) if ( wake.mind.includes( why ) ) {

		wake.mind = wake.mind.filter( ( w ) => w !== why );
		delete wake.minded[ why ];

	}

}

// where an event happened: where its building stands, else where the one it is about does
function placeOf( sim: Sim, e: SimEvent ): Vec2 | undefined {

	if ( 'building' in e ) return buildingOf( sim.state, e.building );
	return 'who' in e ? e.kind === 'died' ? e.at : sim.villager( e.who )?.pos : undefined;

}

// how an event reaches an islander, or null
function senseOf( sim: Sim, v: Villager, e: SimEvent ): Sense | null {

	for ( const sense of PERCEIVED[ e.kind ].by ) {

		if ( sense === 'self' && 'who' in e && e.who === v.id ) return sense;
		if ( sense === 'given' && e.kind === 'gave' && e.to === v.id ) return sense;
		if ( sense === 'known' ) return sense;
		if ( ( sense === 'heard' || sense === 'seen' ) && isAware( v ) ) {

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

/** What happened reaches the islanders it reaches (see the header). */
export function perceiveEvent( sim: Sim, e: SimEvent ): void {

	const { by, quiet } = PERCEIVED[ e.kind ];
	if ( by.length === 0 ) return;
	for ( const v of sim.state.villagers ) {

		const sense = senseOf( sim, v, e );
		if ( ! sense ) continue;
		const forMind = e.kind === 'said' && e.who === 'player' && sim.agent?.think !== undefined;
		v.recent.push( forMind ? { event: e, unread: true } : { event: e, ...again( v, e ) } );
		forget( v );
		if ( e.kind === 'died' ) v.knownDead.push( e.who );
		if ( forMind ) wakeMind( sim, v, 'spoken-to' );
		if ( quiet?.includes( sense ) || ( sense === 'known' && ! isAware( v ) ) || ( e.kind === 'finished' && e.outcome === 'interrupted' ) ) continue;
		v.wake.due = true;

	}

}

// how often an activity has ended this way by now; the last time before, and the last thought before
// another, are taken out of what is kept
function again( v: Villager, e: SimEvent ): { times?: number } {

	if ( e.kind !== 'finished' && e.kind !== 'thought' ) return {};
	const same = v.recent.findIndex( ( { event: o } ) => o.kind === 'finished' && e.kind === 'finished' ? o.does === e.does && o.outcome === e.outcome && o.reason === e.reason && JSON.stringify( o.args ) === JSON.stringify( e.args ) : o.kind === e.kind );
	if ( same < 0 ) return {};
	const [ { times = 1 } ] = v.recent.splice( same, 1 );
	return e.kind === 'finished' ? { times: times + 1 } : {};

}

// the oldest past what is kept go, but never words of the player's still to be read
function forget( v: Villager ): void {

	for ( let over = v.recent.length - RECENT_KEPT; over > 0; over -- ) {

		const oldest = v.recent.findIndex( ( r ) => ! r.unread );
		if ( oldest < 0 ) return;
		v.recent.splice( oldest, 1 );

	}

}

/** Each tick: what the stores an islander stands at hold now is what it knows of them. */
export function seeStores( sim: Sim, v: Villager ): void {

	for ( const b of sim.state.buildings ) {

		if ( ! buildingKind( b.kind )?.capacity || ! isBuilt( b ) || ! atBuilding( sim.grid, b, v.pos ) || ! isAware( v ) ) continue;
		const seen = v.stores[ b.id ], store = storeOf( b ), kinds = Object.keys( store.items );
		if ( seen && kinds.length === Object.keys( seen.items ).length && kinds.every( ( kind ) => seen.items[ kind ] === store.items[ kind ] ) ) continue;
		v.stores[ b.id ] = { items: { ...store.items }, room: Math.floor( room( store ) * 10 ) / 10 };

	}

}

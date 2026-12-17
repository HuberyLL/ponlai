import { ACTIONS, refuse, run } from './actions.ts';
import { timeOf } from './clock.ts';
import type { GameTime } from './clock.ts';
import { weightOf } from './items.ts';
import { pileById, nearestPiles } from './piles.ts';
import { placesAt, placesFor } from './places.ts';
import { itemKinds, needs } from './registry.ts';
import { nearestResources, resourcePlace } from './resources.ts';
import { suppliesKnown } from './supply.ts';
import { onPlaces, workOf } from './work.ts';
import type { Work } from './work.ts';
import { checkArgs } from './schema.ts';
import type { Sim } from './Sim.ts';
import type { ActionCall, ActionOutcome, ActionResult, EntityId, Items, Villager } from './types.ts';

// The agent loop's frame: an agent's tool calls checked at one entrance and run on the body.
//
// The agent loop's frame: an agent thinks from what an islander perceives and answers with tool
// calls, which run on the islander's body. The tools are the five actions (actions.ts).
//
// The answer is outside input, and `act` is its one entrance: whatever an agent (or the game's own
// controls) hands it, a list of calls each naming a tool of ACTIONS with arguments its schema
// takes (schema.ts), it checks here before any rule runs, and refuses the rest with the reason
// (events.ts: refused). It checks the islander too, when the answer comes: an agent may answer late
// (Sim.think), and an islander who died meanwhile is no longer on the island, so the answer is
// refused for them rather than acted on. A refused call is kept with its tool alone, never with
// arguments it was refused for, so nothing unchecked reaches the state or the save.
//
// Perception is what a person would perceive, never the world's state (docs/design/game-design.md,
// "Perception"): the time; the places and people in sight (within SIGHT, no occlusion yet), and the
// island's buildings wherever they are (the islanders built them: what shows inside one, only while
// at it; the options each offers and who is going to it or at it, from afar; one out of sight marked
// `far`, the one hint of distance, as a person knows what lies across the island), and the piles
// nearest it that hold what the work needs (a site's lack, what gives a supply a marked building
// wants), wherever they lie (piles.ts `nearestPiles`), each by its id and kind, and what shows on them,
// as numbers, with no positions or distances (never the islander itself); of the land's resources,
// the nearest few of each kind with something to
// take that it can walk to, wherever they are (resources.ts `nearestResources`: an islander knows
// their island; never all of them), and those it stands at, each with what it gives and who is
// going to it or at it; the work known to everyone (work.ts: the unfinished sites and the player's
// marks, what each needs or gives, and who is on it); what answers each need, the
// items whose use raises it and by how much (registry.ts ItemDef `answers`: `answers`, as people know
// what quenches thirst); what gives each supply, the items and how much a piece (ItemDef
// `supplies`: `supplies`, as people know what burns), beside the buildings that run on one, which
// show whether they run, what they hold of it and what they lack (supply.ts); the places stood at and their
// open `do` options; what others did to it
// since its last thought (the words it heard, what was handed to it: Villager.noticed, each by
// who, their name and the time); the body as one feels it: its needs and its health as whole
// numbers, how warm it feels (FEELS: a word for where its body temperature stands, never the
// number), the states it is in by id (states.ts), its bag, what the bag weighs and what it can
// carry (kilograms to a tenth: items.ts) and the action under way; and how the last action ended. Memory, hearing the leader and what starts a thought are designed
// with the language model; until then the simulation asks for a thought whenever an islander has
// nothing under way (Sim.ts), and forgets what it noticed once that thought's answer is acted on.

/** what an islander sees round them (m): the whole island today */
export const SIGHT = 20;

/** What a tool did: its result, or why it could not. */
export type ToolResult = ActionResult;

export type ToolCall = ActionCall;

/** A place in sight (or a building anywhere), by its id and kind, and what shows on it (a site's progress and what it still
 * needs; inside a chest, while at it; a pile's items; a person's name, age and what they are doing;
 * what a resource gives, by each way of taking, and who is going to it or at it; who is going to a
 * building or at it). A building also tells the `do` options it offers (`offers`), and one out of
 * sight is `far`. */
export interface SeenPlace {
	place: string;
	kind: string;
	shows?: Record<string, unknown>;
	offers?: string[];
	far?: true;
}

/** The game's time of a tick: the day counted from 1, and the time of day to the minute. */
export type PerceivedTime = GameTime;

/** Something another islander did to one, by who it was: words heard, or items handed over. */
export type NoticedEvent = { who: EntityId; name: string; time: PerceivedTime; said: string } | { who: EntityId; name: string; time: PerceivedTime; gave: Items };

/** What an islander perceives. */
export interface Perception {
	/** the day counted from 1, and the time of day to the minute */
	time: PerceivedTime;
	seen: SeenPlace[];
	/** the work known to everyone: the unfinished sites, then the player's marks (work.ts) */
	work: Work[];
	/** what answers each need: by need, the items whose use raises it and by how much, in the order
	 * the items were registered */
	answers: Record<string, Items>;
	/** what gives each supply: by supply, the items that give it and how much a piece, in the order
	 * the items were registered */
	supplies: Record<string, Items>;
	/** the places stood at (usually one; none between places) and the `do` options each offers now */
	atHand: { place: string; options: string[] }[];
	/** what others did to it since its last thought, oldest first */
	noticed: NoticedEvent[];
	/** the needs by id, 0..100 in whole numbers, in the order registered (registry.ts), then the
	 * health (0..100, whole), how warm it feels, the states it is in by id, the bag, what it weighs
	 * and what it can carry (kg, to a tenth), and the action under way (null: none); no need takes
	 * one of those names */
	body: {
		[ need: string ]: unknown;
		health: number;
		feels: Feeling;
		states: string[];
		bag: Items;
		load: number;
		loadLimit: number;
		doing: ActionCall | null;
	};
	/** how the last action ended; null before the first */
	last: ActionOutcome | null;
}

/** How warm a body feels: its body temperature told as a word, by the lines of FEELS. */
export type Feeling = 'freezing' | 'chilly' | 'comfortable' | 'warm' | 'overheated';

/** body temperature (°C) below which a body feels freezing and chilly, and above which it feels
 * warm and overheated: the cold, chilled, heated and hot states' lines (content/condition.ts) */
const FEELS = { freezing: 35, chilly: 36.7, warm: 37.3, overheated: 39 } as const;

function feeling( temperature: number ): Feeling {

	if ( temperature < FEELS.freezing ) return 'freezing';
	if ( temperature > FEELS.overheated ) return 'overheated';
	if ( temperature < FEELS.chilly ) return 'chilly';
	if ( temperature > FEELS.warm ) return 'warm';
	return 'comfortable';

}

/** What decides for the islanders (Sim.agent): tool calls now, or later through a Promise. It is
 * told whom it thinks for (the islander's id: an agent keeps a memory per islander). */
export interface Agent {
	think( perception: Perception, who: EntityId ): ToolCall[] | Promise<ToolCall[]>;
	/** whether it hears the player's words: the game asks it for a thought as they are said
	 * (Session.speak, Session.takeHeard); the stand-in does not */
	readonly hears?: boolean;
}

/** The perception hook: what an islander perceives now (copies: the agent cannot touch the state). */
export function perceive( sim: Sim, body: Villager ): Perception {

	const places = placesFor( sim, body );
	const here = placesAt( sim, body, places );
	const seen: SeenPlace[] = [];
	const buildings = new Set( sim.state.buildings.map( ( b ) => b.id ) );
	const on = onPlaces( sim );
	for ( const place of places ) {

		const far = place.distance( body.pos ) > SIGHT;
		if ( far && ! buildings.has( place.id ) ) continue;
		let shows = place.shows( here.includes( place ) );
		if ( ! buildings.has( place.id ) ) {

			seen.push( shows ? { place: place.id, kind: place.kind, shows } : { place: place.id, kind: place.kind } );
			continue;

		}
		// a building: who is on it, the options it offers, whether it is out of sight
		const by = on.get( place.id );
		if ( by ) shows = { ...shows, by };
		const building: SeenPlace = shows ? { place: place.id, kind: place.kind, shows, offers: Object.keys( place.options ) } : { place: place.id, kind: place.kind, offers: Object.keys( place.options ) };
		if ( far ) building.far = true;
		seen.push( building );

	}
	// the land's resources: the nearest with something to take, then those stood at
	const known = new Set<string>();
	const resources = [ ...nearestResources( sim, body.pos ).map( ( r ) => resourcePlace( sim, r ) ), ...here.filter( ( p ) => sim.resources.get( p.id ) ) ];
	for ( const place of resources ) {

		if ( known.has( place.id ) ) continue;
		known.add( place.id );
		const by = on.get( place.id );
		seen.push( { place: place.id, kind: place.kind, shows: by ? { ...place.shows( false ), by } : place.shows( false )! } );

	}
	// the piles nearest it that hold what the work needs (a site's lack, what gives a supply a
	// building wants), wherever they lie
	const work = workOf( sim, on ), seenIds = new Set( seen.map( ( s ) => s.place ) ), supplies = suppliesKnown();
	const wanted = work.flatMap( ( w ) => [ ...Object.keys( w.needs ?? {} ), ...Object.keys( w.wants ?? {} ).flatMap( ( s ) => Object.keys( supplies[ s ] ?? {} ) ) ] );
	for ( const item of new Set( wanted ) ) for ( const pile of nearestPiles( sim, item, body.pos ) ) {

		if ( seenIds.has( pile.id ) ) continue;
		seenIds.add( pile.id );
		const place = pileById( sim, pile.id )!;
		seen.push( { place: place.id, kind: place.kind, shows: place.shows( here.some( ( h ) => h.id === pile.id ) )! } );

	}
	const startHour = sim.state.systems.clock.startHour;
	const noticed = body.noticed.map( ( n ): NoticedEvent => {

		const by = { who: n.who, name: sim.nameOf( n.who ) ?? n.who, time: timeOf( n.tick, startHour ) };
		return 'said' in n ? { ...by, said: n.said } : { ...by, gave: n.gave };

	} );
	return structuredClone( {
		time: timeOf( sim.state.systems.clock.tick, startHour ),
		seen,
		work,
		answers: answersOf(),
		supplies,
		atHand: here.map( ( p ) => ( { place: p.id, options: Object.keys( p.options ).filter( ( o ) => p.options[ o ].open( sim ) ) } ) ),
		noticed,
		body: { ...perceivedNeeds( body ), health: Math.round( body.health ), feels: feeling( body.temperature ), states: sim.statesOf( body ).map( ( s ) => s.id ), bag: body.bag, load: tenth( weightOf( body.bag ) ), loadLimit: tenth( sim.loadLimit( body ) ), doing: body.action?.call ?? null },
		last: body.last,
	} );

}

// what answers each need, by need: the items whose use raises it and by how much
function answersOf(): Record<string, Items> {

	const out: Record<string, Items> = {};
	for ( const item of itemKinds() ) for ( const need in item.answers ?? {} ) ( out[ need ] ??= {} )[ item.id ] = item.answers![ need ];
	return out;

}

// a weight as a person would tell it: to a tenth of a kilogram
const tenth = ( kg: number ) => Math.round( kg * 10 ) / 10;

// the body's needs as numbers a person would feel them by: whole, by id
function perceivedNeeds( body: Villager ): Record<string, number> {

	const felt: Record<string, number> = {};
	for ( const need of needs() ) felt[ need.id ] = Math.round( body.needs[ need.id ] );
	return felt;

}

/** The entrance: an agent's answer for an islander (by id), checked and run call by call, in
 * order; each refused call gets its reason. */
export function act( sim: Sim, who: EntityId, calls: unknown ): ToolResult[] {

	if ( ! Array.isArray( calls ) ) return [ refuseFor( sim, who, { tool: '' }, 'an answer is a list of tool calls' ) ];
	// every entry gets its result, in order (Array.from: a gap is a call that names no tool)
	return Array.from( calls, ( given: unknown ) => {

		const call: { tool?: unknown; args?: unknown } = typeof given === 'object' && given !== null ? given : {};
		const name = call.tool;
		if ( typeof name !== 'string' || name === '' ) return refuseFor( sim, who, { tool: '' }, 'a call names its tool' );
		const tool = ACTIONS.get( name );
		if ( ! tool ) return refuseFor( sim, who, { tool: name }, `there is no tool called ${ name }` );
		const body = sim.villager( who );
		if ( ! body ) return refuse( sim, null, who, { tool: name }, `${ who } is not on the island`, tool.mind );
		const checked = checkArgs( name, tool.args, call.args );
		if ( ! checked.ok ) return refuse( sim, body, who, { tool: name }, checked.reason, tool.mind );
		return run( sim, body, name, tool, checked.args );

	} );

}

// a call refused before its tool is known: perceived by the islander when they are on the island
function refuseFor( sim: Sim, who: EntityId, call: ActionCall, reason: string ): ToolResult {

	return refuse( sim, sim.villager( who ) ?? null, who, call, reason );

}

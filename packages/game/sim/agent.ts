import { ACTIONS, refuse, run } from './actions.ts';
import type { Tool } from './actions.ts';
import { choicesFor, choose, contentOf, interruptActivity, poolRows } from './activities.ts';
import type { Choice } from './activities.ts';
import { ATTRIBUTES, attributeNow } from './attributes.ts';
import type { Attributes } from './attributes.ts';
import { timeOf } from './clock.ts';
import type { GameTime } from './clock.ts';
import type { SimEvent } from './events.ts';
import { weightOf } from './items.ts';
import { ageOf } from './life.ts';
import { PLAYER, diary, intend, merge, note, notesNow, pooled, write } from './mind.ts';
import { pileById, nearestPiles } from './piles.ts';
import { placesAt, placesFor } from './places.ts';
import type { Place } from './places.ts';
import { activityDef, bodyKeyDefs, itemKinds, needs } from './registry.ts';
import { nearestResources, resourcePlace } from './resources.ts';
import { NEAR, SIGHT, fadingOf } from './senses.ts';
import { chatsOf, reaction, send, shownOf } from './chat.ts';
import { suppliesKnown } from './supply.ts';
import { onPlaces, workOf } from './work.ts';
import type { Work } from './work.ts';
import { checkArgs } from './schema.ts';
import type { Sim } from './Sim.ts';
import type { ActionCall, ActionResult, ChatMessage, EntityId, Items, Member, Mind, MindReason, SimSystems, Villager } from './types.ts';

// What stands between the rules and what decides for the islanders: perception, questions, entrance.
//
// What decides for the islanders is an Agent, put in from outside (Sim.agent). It is asked two
// questions, each from what an islander perceives, and may answer either at once or later:
//
// - `choose`: the body's: what to do now, as one of the options (Perception `can`: activities.ts),
//   by its id; or, instead, to think (`mind`), where the agent has a mind.
// - `think` (an agent without a mind has none): the mind's, asked when the player wrote to the
//   islander or its body chose to think (types.ts MindReason). It answers with calls of the mind's
//   tools: write a message in a chat or react to one (chat.ts), say what it means to do now, write
//   a document, disable or enable rows of its action pool (mind.ts). It never moves the body.
//
// When each is asked: senses.ts and Sim.ts (`ask`, `think`). Neither waits for the other.
//
// Every answer is outside input, and `act` is its one entrance: whatever an agent (or the game's
// own controls) hands it, a list of calls each naming a tool of TOOLS with arguments its schema
// takes (schema.ts), it checks here before any rule runs, and refuses the rest with the reason
// (events.ts: refused). It checks the islander too, when the answer comes: an agent may answer
// late, and an islander who died meanwhile is no longer on the island, so the answer is refused for
// them rather than acted on. A choice is checked against what can be done at that moment. A refused
// call is kept with its tool alone, never with arguments it was refused for, so nothing unchecked
// reaches the state or the save. The four actions themselves are tools too, for the debug panel and
// the checks: one that begins ends the activity under way, and no agent's answer needs them.
//
// Perception is what a person would perceive, never the world's state (docs/design/game-design.md,
// "Perception"), its places the nearest first: the time; who it is; the places and people in sight
// (within SIGHT, no occlusion yet), and the island's buildings wherever they are (the islanders
// built them: what a store holds, while at it, else as it was when it was last there (`remembered`;
// a store never stood at shows nothing: senses.ts); the options each offers and who is at it, of
// those in sight who stand at it (work.ts `onPlaces`: never one on the way, nor one out of sight);
// one out of sight marked `far`, the one hint of distance, as a person knows what lies across the
// island), and the nearest piles of every item, wherever they lie (piles.ts `nearestPiles`), each
// by its id and kind: one in sight shows how many of each item lie on it, one further off only
// which items (`lies`, marked `far`), with no positions or distances (never the islander itself);
// of the land's resources, the nearest few of each kind with something to take that it can walk
// to, wherever they are (resources.ts `nearestResources`: an islander knows their island; never all
// of them), and those it stands at, each with what it gives and who is at it; the work known to
// everyone (work.ts: the unfinished sites and the player's marks, what each needs or gives and who
// is at it, as above); what answers each need, the items whose use raises it and by how much (registry.ts ItemDef
// `answers`: `answers`, as people know what quenches thirst); what gives each supply, the items and
// how much a piece (ItemDef `supplies`: `supplies`, as people know what burns), beside the
// buildings that run on one, which show whether they run, what they hold of it and what they lack
// (supply.ts); the places stood at and their open `do` options; what happened to it and round it
// lately (`recent`: senses.ts), the last of it what it is asked about, how many of its oldest go
// when they are next forgotten once that is near (`fading`), and the names of those it
// tells of, the player's among them (`called`), and the islanders' sexes (`sexes`); the chats it is
// in, what of each is read and how far it has read it (`chat`: chat.ts); what its mind keeps
// (mind.ts), and of its notes those it reads now (`notes`: mind.ts `notesNow`); the body as one
// feels it: its needs and its health as whole numbers, how warm it feels (FEELS: a word for where its body temperature stands, never the
// number), the states it is in by id (states.ts), its bag, what the bag weighs and what it can
// carry (kilograms to a tenth: items.ts) and the action under way; and what it can do now (`can`).

/** What a tool did: its result, or why it could not. */
export type ToolResult = ActionResult;

export type ToolCall = ActionCall;

/** A place in sight (or a building anywhere), by its id and kind, and what shows on it (a site's
 * progress and what it still needs; what a store holds, or held when one was last there
 * (`remembered`); a pile's items; a person's name, age and what they are doing, and, for one near,
 * the kinds of items they could take one more of (`takes`, from which whether their hands are full
 * shows: people.ts); what a resource gives, by each
 * way of taking, and who is at it; who is at a building, of those in sight). A person within NEAR
 * is `near`. A building also tells the `do` options it offers (`offers`), and one out of sight is
 * `far`. */
export interface SeenPlace {
	place: string;
	kind: string;
	shows?: Record<string, unknown>;
	offers?: string[];
	far?: true;
	near?: true;
}

/** The game's time of a tick: the day counted from 1, and the time of day to the minute. */
export type PerceivedTime = GameTime;

/** Something that happened to an islander or round it (senses.ts), when. */
export interface RecentEvent { time: PerceivedTime; event: SimEvent }

/** A chat an islander is in, as it reads it (chat.ts): its id, who is in it, the messages read (the
 * last READ_MOST at most: chat.ts `shownOf`; `earlier`: there were more before them) and the number
 * of the last it has read. */
export interface PerceivedChat { id: string; members: 'all' | Member[]; shown: ChatMessage[]; earlier?: true; read: number }

/** What an islander perceives. */
export interface Perception {
	/** the day counted from 1, and the time of day to the minute */
	time: PerceivedTime;
	/** the game's tick now, and the hour the game began at, to tell the time of another tick
	 * (clock.ts `timeOf`) */
	clock: { tick: number; startHour: number };
	/** who it is: its age in whole years, its attributes as they are now (attributes.ts), whole */
	self: { id: EntityId; name: string; sex: Villager[ 'sex' ]; age: number; attributes: Attributes };
	/** what is in sight and what it knows of, the nearest first */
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
	/** what happened to it and round it, oldest first: the last is what it is asked about */
	recent: RecentEvent[];
	/** how many of the oldest of `recent` go when they are next forgotten, once that is near (0: it
	 * is not: senses.ts `fadingOf`) */
	fading: number;
	/** the chats it is in, the chat of everyone first (chat.ts) */
	chat: PerceivedChat[];
	/** the islanders' names by id, the dead's included, and those of them it knows to be dead */
	names: Record<EntityId, string>;
	/** whether each of them is a man or a woman, by id */
	sexes: Record<EntityId, Villager[ 'sex' ]>;
	dead: EntityId[];
	/** the action under way, whether or not it is among the options now; null: none */
	activity: { does: string; args: Record<string, string> } | null;
	/** what the islanders call the player, and themselves together */
	called: SimSystems[ 'names' ];
	/** what its mind keeps (mind.ts), and the language it writes in (a tag: zh-CN) */
	mind: Mind;
	/** the notes of its mind it reads now, in order (mind.ts `notesNow`): those of what is at hand
	 * or in what it has still to read, never the rest of `mind.notes`; empty but in `perceive` */
	notes: { about: string; text: string; tick: number }[];
	language: string;
	/** the needs by id, 0..100 in whole numbers, in the order registered (registry.ts), then the
	 * what it feels of the body's keys that are felt (registry.ts BodyKeyDef `felt`), the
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
	/** what it can do now (activities.ts), what is under way marked `doing` */
	can: Choice[];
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

/** An answer to what to do now: the id of an entry of the list (none: go on as before), or that the
 * mind is to think. */
export interface Choosing { id?: string; mind?: 'think' }

/** What decides for the islanders (see the header; Sim.agent). It is told whom it decides for. An
 * answer promised has to come or fail, however late: until it does, that islander is not asked the
 * same question again, so an agent that waits on something gives up by itself. */
export interface Agent {
	choose( perception: Perception, who: EntityId ): Choosing | Promise<Choosing>;
	/** the mind's answer, told why it is asked; none: the islanders have no mind, and the player's
	 * words go unanswered */
	think?( perception: Perception, who: EntityId, why: readonly MindReason[] ): ToolCall[] | Promise<ToolCall[]>;
}

/** The perception hook: what an islander perceives now (copies: the agent cannot touch the state). */
export function perceive( sim: Sim, body: Villager ): Perception {

	const p = sense( sim, body );
	p.can = choicesFor( sim, body, p );
	// (what can be done where it stands is of what is at hand)
	p.notes = notesNow( p, p.can.filter( ( c ) => ! activityDef( c.does )?.goes ).map( contentOf ) );
	return p;

}

/** What an islander perceives, without the list made from it (`can`). */
export function sense( sim: Sim, body: Villager ): Perception {

	const places = placesFor( sim, body );
	const here = placesAt( sim, body, places );
	const found: { at: Place; as: SeenPlace }[] = [];
	const buildings = new Set( sim.state.buildings.map( ( b ) => b.id ) );
	const on = onPlaces( sim, body, SIGHT );
	for ( const place of places ) {

		const far = place.distance( body.pos ) > SIGHT;
		if ( far && ! buildings.has( place.id ) ) continue;
		const isHere = here.includes( place );
		let shows = place.shows( isHere );
		if ( ! buildings.has( place.id ) ) {

			const as: SeenPlace = shows ? { place: place.id, kind: place.kind, shows } : { place: place.id, kind: place.kind };
			// (someone near: whether their hands are full shows, and so what they could take one more of)
			const person = sim.villager( place.id );
			if ( person && place.distance( body.pos ) <= NEAR ) {

				const room = sim.loadLimit( person ) - weightOf( person.bag );
				as.near = true;
				as.shows = { ...shows, takes: itemKinds().filter( ( i ) => i.weight <= room ).map( ( i ) => i.id ) };

			}
			found.push( { at: place, as } );
			continue;

		}
		// a building: what it held when last seen, who is on it, the options it offers, whether it is
		// out of sight
		const kept = isHere ? undefined : body.stores[ place.id ], by = on.get( place.id );
		if ( kept ) shows = { ...shows, items: kept.items, room: kept.room, remembered: true, ...kept.at !== undefined && { seenAt: kept.at } };
		if ( by ) shows = { ...shows, by };
		const building: SeenPlace = shows ? { place: place.id, kind: place.kind, shows, offers: Object.keys( place.options ) } : { place: place.id, kind: place.kind, offers: Object.keys( place.options ) };
		if ( far ) building.far = true;
		found.push( { at: place, as: building } );

	}
	// the land's resources: the nearest with something to take, then those stood at
	const known = new Set<string>();
	const resources = [ ...nearestResources( sim, body.pos ).map( ( r ) => resourcePlace( sim, r ) ), ...here.filter( ( p ) => sim.resources.get( p.id ) ) ];
	for ( const place of resources ) {

		if ( known.has( place.id ) ) continue;
		known.add( place.id );
		const by = on.get( place.id );
		found.push( { at: place, as: { place: place.id, kind: place.kind, shows: by ? { ...place.shows( false ), by } : place.shows( false )! } } );

	}
	// the piles nearest it of every item, wherever they lie: what one in sight holds, and of one out
	// of sight only what lies there
	const seenIds = new Set( found.map( ( f ) => f.at.id ) );
	for ( const { id: item } of itemKinds() ) for ( const pile of nearestPiles( sim, item, body.pos ) ) {

		if ( seenIds.has( pile.id ) ) continue;
		seenIds.add( pile.id );
		const place = pileById( sim, pile.id )!;
		found.push( { at: place, as: place.distance( body.pos ) > SIGHT ? { place: place.id, kind: place.kind, shows: { lies: Object.keys( pile.items ).sort() }, far: true } : { place: place.id, kind: place.kind, shows: place.shows( here.some( ( h ) => h.id === pile.id ) )! } } );

	}
	const seen = found.map( ( { at, as } ) => ( { d: at.distance( body.pos ), as } ) ).sort( ( a, b ) => a.d - b.d ).map( ( { as } ) => as );
	const clock = sim.state.systems.clock;
	const p: Perception = structuredClone( {
		time: timeOf( clock.tick, clock.startHour ),
		clock: { tick: clock.tick, startHour: clock.startHour },
		self: { id: body.id, name: body.name, sex: body.sex, age: Math.floor( ageOf( body, clock.tick ) ), attributes: Object.fromEntries( ATTRIBUTES.map( ( id ) => [ id, Math.round( attributeNow( body, id, clock.tick ) ) ] ) ) as Attributes },
		seen,
		work: workOf( sim, on ),
		answers: answersOf(),
		supplies: suppliesKnown(),
		atHand: here.map( ( p ) => ( { place: p.id, options: Object.keys( p.options ).filter( ( o ) => p.options[ o ].open( sim ) ) } ) ),
		recent: body.recent.map( ( { event } ) => ( { time: timeOf( event.tick, clock.startHour ), event } ) ),
		fading: fadingOf( body.recent.length ),
		chat: chatsOf( sim, body ).map( ( g ) => {

			// (what another meant as it wrote is the player's to see, not the islanders': ChatMessage `thought`)
			const shown = shownOf( g ).map( ( { thought: _, ...m } ) => m ), earlier = shown.length < g.dropped + g.messages.length;
			return { id: g.id, members: g.members, shown, ...earlier && { earlier: true as const }, read: body.chat.read[ g.id ] ?? 0 };

		} ),
		names: Object.fromEntries( [ ...sim.state.villagers, ...sim.state.systems.life.dead ].map( ( v ) => [ v.id, v.name ] ) ),
		sexes: Object.fromEntries( [ ...sim.state.villagers, ...sim.state.systems.life.dead ].map( ( v ) => [ v.id, v.sex ] ) ),
		dead: body.knownDead,
		activity: body.activity && { does: body.activity.does, args: body.activity.args },
		called: sim.state.systems.names,
		mind: body.mind,
		notes: [],
		language: sim.state.systems.language.tag,
		body: { ...perceivedNeeds( body ), ...Object.fromEntries( bodyKeyDefs().flatMap( ( k ) => k.felt ? [ [ k.id, k.felt( sim, body ) ] ] : [] ) ), health: Math.round( body.health ), feels: feeling( body.temperature ), states: sim.statesOf( body ).map( ( s ) => s.id ), bag: body.bag, load: tenth( weightOf( body.bag ) ), loadLimit: tenth( sim.loadLimit( body ) ), doing: body.action?.call ?? null },
		can: [],
	} );
	return p;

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

const CHOOSE = { id: { type: 'text' } } as const;

/** The tools of the entrance: the four actions, picking one of the options (`choose`), and the
 * mind's: writing in a chat and reacting to a message (chat.ts), and those that change what it
 * keeps (mind.ts). */
export const TOOLS: ReadonlyMap<string, Pick<Tool, 'args' | 'mind'>> = new Map<string, Pick<Tool, 'args' | 'mind'>>( [
	...ACTIONS,
	[ 'choose', { args: CHOOSE } ],
	[ 'send', send ],
	[ 'react', reaction ],
	[ 'write', write ],
	[ 'intend', intend ],
	[ 'disable', pooled( false, ( sim, body ) => poolRows( perceive( sim, body ) ) ) ],
	[ 'enable', pooled( true, ( sim, body ) => poolRows( perceive( sim, body ) ) ) ],
	[ 'diary', diary ],
	[ 'merge', merge ],
	// (what may be noted: the player, and the contents of the pool but oneself)
	[ 'note', note( ( sim, body ) => new Set( [ PLAYER, ...[ ...poolRows( perceive( sim, body ) ) ].filter( ( row ) => ! row.includes( ' ' ) && row !== 'self' ) ] ) ) ],
] );

/** The entrance: calls for an islander (by id), checked and run one by one, in order; each refused
 * call gets its reason. `from` the mind, only the mind's tools are taken. */
export function act( sim: Sim, who: EntityId, calls: unknown, from?: 'mind' ): ToolResult[] {

	if ( ! Array.isArray( calls ) ) return [ refuseFor( sim, who, { tool: '' }, 'an answer is a list of tool calls' ) ];
	// every entry gets its result, in order (Array.from: a gap is a call that names no tool)
	return Array.from( calls, ( given: unknown ) => {

		const call: { tool?: unknown; args?: unknown } = typeof given === 'object' && given !== null ? given : {};
		const name = call.tool;
		if ( typeof name !== 'string' || name === '' ) return refuseFor( sim, who, { tool: '' }, 'a call names its tool' );
		const tool = TOOLS.get( name );
		if ( ! tool ) return refuseFor( sim, who, { tool: name }, `there is no tool called ${ name }` );
		const body = sim.villager( who );
		if ( ! body ) return refuse( sim, null, who, { tool: name }, `${ who } is not on the island`, tool.mind );
		if ( from === 'mind' && ! tool.mind ) return refuse( sim, body, who, { tool: name }, 'the mind does not move the body', true );
		const checked = checkArgs( name, tool.args, call.args );
		if ( ! checked.ok ) return refuseFor( sim, who, { tool: name }, checked.reason, tool.mind );
		if ( name === 'choose' ) {

			const { id } = checked.args as { id: string }, chosen = choose( sim, body, id, sense( sim, body ) );
			return chosen.ok ? chosen : refuse( sim, body, who, { tool: name }, chosen.reason, true );

		}
		// an action from outside any activity that begins takes the body over from the one under way;
		// one refused is nothing to that activity
		const { last, activity } = body, result = run( sim, body, name, tool as Tool, checked.args );
		if ( ! tool.mind && activity ) {

			if ( result.ok ) interruptActivity( sim, body, `told to ${ name }` );
			else body.last = last;

		}
		return result;

	} );

}

// a call refused before its tool is known: how the last action ended, for an islander at no
// activity
function refuseFor( sim: Sim, who: EntityId, call: ActionCall, reason: string, mind = false ): ToolResult {

	const body = sim.villager( who ) ?? null;
	return refuse( sim, body, who, call, reason, mind || ( body !== null && body.activity !== null ) );

}

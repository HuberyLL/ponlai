import { advanceAction, findWaysAgain, holdAction, interruptAction, stopAction } from './actions.ts';
import { act, perceive, sense } from './agent.ts';
import type { Agent, Choosing, ToolCall, ToolResult } from './agent.ts';
import { interruptActivity, stepActivity } from './activities.ts';
import { dayOf, hourOf } from './clock.ts';
import type { SimEvent } from './events.ts';
import { Grid } from './grid.ts';
import { answeredNeeds, fallNeeds, setNeed } from './needs.ts';
import { fillBody, makeBody } from './body.ts';
import { findPath, goalAt } from './path.ts';
import { placeBuilding } from './buildings.ts';
import { direction, distance, planar } from './maths.ts';
import { growOld, retoldRefusal } from './mind.ts';
import { look } from './known.ts';
import { isAware, landmarkOf, namesOf, perceiveEvent, seePeople, seeStores } from './senses.ts';
import { EARSHOT, newChats, stepChat } from './chat.ts';
import { Talks } from './talk.ts';
import type { InTalk } from './talk.ts';
import { obstructPlaces } from './places.ts';
import { dropAll } from './piles.ts';
import { bagOf, weightOf } from './items.ts';
import { Resources, stepResources } from './resources.ts';
import { stepSupplies } from './supply.ts';
import { endDone } from './marks.ts';
import { random } from './rng.ts';
import { ageOf, drawLifespan } from './life.ts';
import { LOAD_AT_PEAK, abilitiesOf, loadedWalk } from './abilities.ts';
import { OLD_AGE, stepHealth } from './health.ts';
import { sameStates, statesOf } from './states.ts';
import { airAt, bearableRange, stepTemperature } from './warmth.ts';
import { shownAt, startWeather, stepWeather } from './weather.ts';
import type { StateDef } from './registry.ts';
import type { Abilities, Ability } from './abilities.ts';
import { buildingKind } from './registry.ts';
import { SECONDS_PER_GAME_DAY, SECONDS_PER_YEAR, WALK_SPEED } from './types.ts';
import type { BuildingState, EntityId, IslandInput, MindReason, PileState, SimSave, SimState, SimSystems, Vec2, Villager } from './types.ts';
import type { Body, Sex } from '../../island/land.ts';
// the game's content: it registers its definitions, which the simulation reads (registry.ts)
import './content/index.ts';

// The island simulation: a fixed step of one game second, with every change kept in SimState.
//
// The island simulation: a fixed step of one game second, with every change kept in SimState, so a
// save holds the state whole (`save`: its systems as they are, each islander, building and pile as
// a thing, by a generic split that copies no field by name). One seeded generator
// (SimState.systems.rng) is its only source of chance. The islanders are bodies on the ground grid
// with needs that fall (needs.ts), a bag (items.ts) and an action under way (actions.ts), and are
// places to one another (people.ts: they see each other, and act on each other by the options
// registered at a person), and speak to each other and the player (chat.ts); the places they act at (places.ts) keep their own state here too (the
// buildings, and the piles of what lies on the ground: piles.ts). The land's resources
// (resources.ts) are the island's, given with it, and how much of each is left the game's (what is
// taken and grows back, and the player's marks of what to take: marks.ts); those that stand block
// the ground, as the buildings do, and the ground follows as they fall and stand again
// (`reground`). The core here names no piece of content: the needs, items, kinds of place and of
// building are read from registry.ts. An agent decides for them (agent.ts) beside the world, never
// holding up a tick. The weather is a system of its own (weather.ts: the sky and the wind, from a
// chain seeded by the game's seed); the air follows it (warmth.ts), and the app shows it.
//
// What happens is emitted as events (events.ts), at the tick it happens, by the rule that makes
// it: here a landing, a death, a need falling critical and a blueprint placed;
// the actions' own in actions.ts and the places'. The session takes them (`take`) and hands them on.
// What the work of a tick brings about (a building built, a fire started, a mark done with) is told
// after the work itself (`emitResult`): whoever did it is done with it first, whoever built with them
// too, so they remember the doing before what came of it.
//
// Each tick: the weather turns if its turn has come (weather.ts; the sky or the wind shown changing is
// an event), what was taken from the land grows back where its time has come (resources.ts), the needs
// fall (those something on the world answers: needs.ts `answeredNeeds`) and the body temperature moves
// in the air where each body stands (warmth.ts), its health is harmed by the states its body is in or
// recovers (health.ts), it walks a step (at its walking speed: abilities.ts), what comes into its
// sight is known to it from then on (known.ts) and its action advances
// (once its condition held: actions.ts), then the next step of what it set out to do begins
// (activities.ts). The player's words held are delivered once the player is quiet (chat.ts). Those
// whose health ran out and those who reached their lifespan die (life.ts; what they were doing ends
// interrupted, their cause of death recorded), then the questions that are due are put to the agent
// (`wake`): what to do next, and what to think, each in flight by itself (senses.ts says what has them
// asked), as is what grew old in a memory that is full, told again (`retell`), and what those in a talk
// say to each other (talk.ts). An agent that answers at once (the stand-in) acts within the tick, so a
// game with it is deterministic for a seed; a slow one acts when it answers, through the same entrance
// (agent.ts `act`), which refuses the answer of an islander who died meanwhile. Last, the states each
// body is in are found again (states.ts: one starting or ending is an event and works the abilities out
// again), as they are after an answer or the debug panel changes a body between ticks: between ticks an
// islander's states are always its body's.
//
// A new game starts with three grown islanders: a man, a woman and one of either, each 20 to 35
// years old, from the seed. An islander who dies leaves the roll for the list of the dead
// (SimState.systems.life.dead), and ids are never reused; what it carried falls on the ground where
// it stood (piles.ts).

// the islanders' names by the language of the game and by sex, the first that no islander ever held:
// ordinary full names in Chinese, given names in English and any other language, none a word on its
// own (whoever hears a person say theirs knows it: senses.ts); a name is content kept in the save,
// not a word of the interface's catalogue (ui/i18n/)
const NAMES: Readonly<Record<'zh' | 'en', Readonly<Record<Sex, readonly string[]>>>> = {
	zh: {
		male: [ '陈宇', '林浩', '周明', '赵磊', '吴杰', '孙涛' ],
		female: [ '李婷', '王芳', '张颖', '刘敏', '黄琳', '徐静' ],
	},
	en: {
		male: [ 'Tom', 'Ben', 'Luke', 'Adam', 'Henry', 'Peter' ],
		female: [ 'Anna', 'Ruth', 'Emma', 'Clara', 'Alice', 'Nora' ],
	},
};
/** what the player and the islanders together are called, where a new game is given no names */
export const CALLED: Readonly<SimSystems[ 'names' ]> = { player: '岛主', people: '岛民', island: '蓬莱' };
// the language a new game's islanders think in, given none
const LANGUAGE = 'zh-CN';
// the ages of the islanders a game starts with, and of those the debug panel adds (years)
const GROWN = [ 20, 35 ] as const;
// islanders after the first stand round the game's start a golden angle apart
// the golden angle's cosine and sine (π ( 3 − √5 ) rad), as literals: each new islander starts a
// golden turn on from the last, turned with exact operations (maths.ts)
const GOLDEN_COS = - 0.7373688780783197, GOLDEN_SIN = 0.6754902942615238;
// an islander's kind as a thing in a save, the kind of place it is to the others (people.ts)
const PERSON = 'person';
// a pile's kind as a thing in a save, the kind of place it is (piles.ts)
const PILE = 'pile';
/** how long an agent that gave no answer to be used is left before it is asked again (game seconds:
 * one on screen) */
const ASK_AGAIN = 60;
/** a mind that keeps failing is asked again after twice as long each time, from ASK_AGAIN up to this
 * (game seconds: a minute on screen), the usual capped exponential backoff */
const ASK_AGAIN_MOST = 3600;

// why a mind's answer is as good as none
const notCalls = ( answer: unknown ) => Array.isArray( answer ) ? null : 'an answer is a list of tool calls';

export class Sim {

	readonly state: SimState;
	readonly grid: Grid;
	/** the land's resources by id and how much of each is left (resources.ts) */
	readonly resources: Resources;
	/** the needs that fall on this world: those something on it answers (needs.ts `answeredNeeds`) */
	readonly falling: ReadonlySet<string>;
	/** the game runs at the day clock's own rate, or not at all */
	paused = false;
	/** fraction of the next tick already elapsed (0..1), for interpolating positions */
	alpha = 0;
	/** what thinks for the islanders; null: nothing, they stand idle */
	agent: Agent | null = null;
	/** a fixed air temperature (°C) in place of the island's, for the play tool's stories
	 * (warmth.ts `airAt`); not saved */
	airOverride: number | null = null;
	/** how much longer (game seconds) the player is taken to be writing words to the islanders, so
	 * their words wait (chat.ts): the page tells as the player writes and stops (../Session.ts
	 * `typing`), and it runs out by itself (chat.ts TYPING_HOLD); not saved */
	typing = 0;
	private carry = 0;
	/** the questions in flight, what they do, what they think, what they tell again and what they do in
	 * a talk, each with the agent it was put to: one put to an agent since replaced counts no more, and
	 * its answer is dropped */
	private readonly asking = new Map<EntityId, Agent>();
	private readonly minding = new Map<EntityId, Agent>();
	private readonly retelling = new Map<EntityId, Agent>();
	private readonly talking = new Map<EntityId, Agent>();
	/** the talks under way (talk.ts), not saved */
	readonly talks = new Talks( this );
	/** what happened since the session last took it, in order */
	private events: SimEvent[] = [];
	/** what the work of this tick brought about, until all of it is done; null outside a tick's work */
	private results: SimEvent[] | null = null;
	/** each islander's abilities, worked out again on what changes them (abilities.ts), not saved */
	private readonly abilities = new Map<EntityId, Abilities>();
	/** the states each islander is in (states.ts), kept to tell when one starts or ends, not saved */
	private readonly states = new Map<EntityId, StateDef[]>();
	/** what took the last of an islander's health this tick, until it dies at the tick's end */
	private readonly fatal = new Map<EntityId, string>();
	/** how fast each islander's health changed at the last tick (a game day), not saved */
	private readonly healing = new Map<EntityId, number>();
	/** whether each islander heard and saw at the last tick's end, to tell when one wakes, not saved */
	private readonly awake = new Map<EntityId, boolean>();

	constructor( state: SimState, input: IslandInput ) {

		this.state = state;
		this.grid = new Grid( input );
		this.resources = new Resources( input.resources, input.parts ?? {}, state.systems.resources, input.patches );
		// (on the bare land, before what stands on it blocks the ground)
		this.falling = answeredNeeds( this );
		obstructPlaces( this );

	}

	// ------------------------------------------------------------------ the islanders

	/** the islanders' count */
	population(): number {

		return this.state.villagers.length;

	}

	/** A new islander of a sex and age, standing near the game's start (round the main ground's
	 * cell nearest it: grid.ts `start`, on a beach by the palms); what is not given is drawn: either
	 * sex, grown (20 to 35). Without a body it is the debug panel's population bump, as how
	 * islanders arrive is not designed yet. A name given (a new
	 * game's, as the player wrote it: `checkNames`) is theirs; else the first of their sex's names no
	 * one has held. Returns its id. */
	addIslander( body: Partial<Body> = {}, called?: string ): EntityId {

		const state = this.state, grid = this.grid, n = state.villagers.length;
		const { sex, age, lifespan } = drawPerson( state.systems, body );
		let rx = 1, rz = 0;
		for ( let i = 0; i < n; i ++ ) [ rx, rz ] = [ rx * GOLDEN_COS - rz * GOLDEN_SIN, rx * GOLDEN_SIN + rz * GOLDEN_COS ];
		const middle = grid.nearestOpen( grid.indexAt( grid.start.x, grid.start.z ), Infinity, grid.main );
		const k = middle < 0 ? - 1 : grid.nearestOpen( grid.indexAt( grid.centreX( middle ) + rx * 1.5, grid.centreZ( middle ) + rz * 1.5 ), 40, grid.main );
		if ( k < 0 ) throw new Error( 'No open ground near the game\'s start' );
		const p = grid.centreOf( k );
		const count = n + state.systems.life.dead.length;
		const name = called ?? nameFor( state.systems.language.tag, sex, new Set( [ state.systems.names.player, ...[ ...state.villagers, ...state.systems.life.dead ].map( ( v ) => v.name ) ] ) );
		const id = `v${ count + 1 }`;
		// the core fields, then the body's declared keys (body.ts), the needs first
		const v = {
			id, name, look: count, sex, born: state.systems.clock.tick - Math.round( age * SECONDS_PER_YEAR ), lifespan,
			pos: { ...p }, prev: { ...p }, facing: direction( - p.x, - p.z ) ?? { x: 0, z: 1 }, path: null,
			bag: {}, action: null, last: null,
		} as unknown as Villager;
		makeBody( this, v );
		state.villagers.push( v );
		this.states.set( id, statesOf( v ) );
		this.awake.set( id, isAware( v ) );
		this.emit( { kind: 'landed', tick: state.systems.clock.tick, who: id } );
		return id;

	}

	/** What an islander can do now (abilities.ts), as a share of an ordinary adult at their peak:
	 * worked out once and kept until something changes it (a birthday). */
	ability( v: Readonly<Villager>, ability: Ability ): number {

		let all = this.abilities.get( v.id );
		if ( ! all ) this.abilities.set( v.id, all = abilitiesOf( v, this.state.systems.clock.tick, this.statesOf( v ).map( ( s ) => s.effects ?? {} ) ) );
		return all[ ability ];

	}

	/** How fast an islander's health changed at the last tick, a game day: below 0 while harmed, above
	 * 0 while it recovers, 0 at the top (health.ts). */
	healthChange( v: Readonly<Villager> ): number {

		return this.healing.get( v.id ) ?? 0;

	}

	/** The states an islander is in (states.ts), as of the last tick. */
	statesOf( v: Readonly<Villager> ): readonly StateDef[] {

		return this.states.get( v.id ) ?? [];

	}

	/** What an islander can carry now (kg): LOAD_AT_PEAK times its strength ability (abilities.ts). */
	loadLimit( v: Readonly<Villager> ): number {

		return LOAD_AT_PEAK * this.ability( v, 'strength' );

	}

	/** An islander's walking speed now (metres per game second): the walking speed of an ordinary
	 * adult at their peak times its walking ability, slowed by what it carries (abilities.ts
	 * `loadedWalk`). */
	walkSpeed( v: Readonly<Villager> ): number {

		return WALK_SPEED * this.ability( v, 'walk' ) * loadedWalk( weightOf( v.bag ), this.loadLimit( v ) );

	}

	/** An islander's age (years) now, between ticks too (`alpha`), as the figures show it. */
	age( v: Readonly<Villager> ): number {

		return ageOf( v, this.state.systems.clock.tick + this.alpha );

	}

	// ------------------------------------------------------------------ clock

	/** hour of day, 0..24 */
	hour(): number {

		return hourOf( this.state.systems.clock );

	}

	/** whole days since the game began */
	day(): number {

		return dayOf( this.state.systems.clock );

	}

	/** uniform in [ 0, 1 ), from the seeded generator the save carries */
	random(): number {

		return random( this.state.systems.rng );

	}

	/** Run forward by real seconds at the day clock's rate (nothing while paused), given the day
	 * clock's length in real seconds; returns the game seconds (ticks) run. */
	advance( realSeconds: number, secondsPerDay: number ): number {

		if ( this.paused ) return 0;
		this.carry += realSeconds * SECONDS_PER_GAME_DAY / secondsPerDay;
		const ticks = Math.floor( this.carry );
		this.carry -= ticks;
		this.alpha = this.carry;
		this.step( ticks );
		return ticks;

	}

	/** Run whole ticks. */
	step( ticks: number ): void {

		for ( let i = 0; i < ticks; i ++ ) this.tick();

	}

	private tick(): void {

		const state = this.state, { clock, weather } = state.systems, was = shownAt( weather, clock.tick );
		clock.tick ++;
		stepWeather( weather, clock );
		const now = shownAt( weather, clock.tick );
		if ( now.sky !== was.sky ) this.emit( { kind: 'sky', tick: clock.tick, from: was.sky, to: now.sky } );
		if ( now.wind !== was.wind ) this.emit( { kind: 'wind', tick: clock.tick, from: was.wind, to: now.wind } );
		stepResources( this );
		stepSupplies( this );
		this.results = [];
		for ( const v of state.villagers ) {

			v.prev.x = v.pos.x;
			v.prev.z = v.pos.z;
			// a birthday: the attributes' ageing moves on a year (attributes.ts)
			if ( ( state.systems.clock.tick - v.born ) % SECONDS_PER_YEAR === 0 ) this.abilities.delete( v.id );
			const air = airAt( this, v.pos );
			const fell = fallNeeds( v.needs, air, this.falling );
			if ( fell ) for ( const need of fell ) this.emit( { kind: 'need', tick: state.systems.clock.tick, who: v.id, need } );
			stepTemperature( v, air, bearableRange( this, v ) );
			// the harms of the states the body is in now; walking and acting by the abilities as of
			// the last tick's end
			const health = stepHealth( v, statesOf( v ), state.systems.clock.tick );
			this.healing.set( v.id, health.perDay );
			if ( health.cause ) this.fatal.set( v.id, health.cause );
			holdAction( this, v );
			this.walk( v );
			look( this, v );
			advanceAction( this, v );
			stepActivity( this, v );
			seeStores( this, v );

		}
		this.tellResults();
		for ( const v of state.villagers ) seePeople( this, v );
		if ( this.fatal.size > 0 || state.villagers.some( ( v ) => ageOf( v, state.systems.clock.tick ) >= v.lifespan ) ) this.die();
		// the marks the tick saw done (a fire fed full)
		endDone( this );
		stepChat( this );
		this.wake();
		// the states found at the tick's end, after what the agent did, so between ticks they are
		// the bodies' own
		for ( const v of state.villagers ) this.feel( v );

	}

	/** The states an islander is in, found again from its body: each one that starts or ends is an
	 * event, and works its abilities out again; and whether it hears and sees, waking an event. */
	private feel( v: Villager ): void {

		const aware = isAware( v );
		if ( this.awake.get( v.id ) === false && aware ) this.emit( { kind: 'woke', tick: this.state.systems.clock.tick, who: v.id } );
		this.awake.set( v.id, aware );
		const was = this.statesOf( v ), now = statesOf( v );
		if ( sameStates( was, now ) ) return;
		const tick = this.state.systems.clock.tick;
		for ( const s of was ) if ( ! now.includes( s ) ) this.emit( { kind: 'state', tick, who: v.id, state: s.id, on: false } );
		for ( const s of now ) if ( ! was.includes( s ) ) this.emit( { kind: 'state', tick, who: v.id, state: s.id, on: true } );
		this.states.set( v.id, now );
		this.abilities.delete( v.id );

	}

	/** Those whose health ran out this tick, and those who reached their lifespan, leave the roll for
	 * the list of the dead, with what they died of (the harm that took the last of it, else old age). */
	private die(): void {

		const state = this.state, tick = state.systems.clock.tick;
		state.villagers = state.villagers.filter( ( v ) => {

			const cause = this.fatal.get( v.id ) ?? ( ageOf( v, tick ) >= v.lifespan ? OLD_AGE : null );
			if ( ! cause ) return true;
			interruptActivity( this, v, 'died' );
			interruptAction( this, v, 'died' );
			// what it carried falls where it stood (piles.ts)
			dropAll( this, bagOf( this, v ), v.pos );
			this.abilities.delete( v.id );
			this.states.delete( v.id );
			this.healing.delete( v.id );
			this.awake.delete( v.id );
			state.systems.life.dead.push( { id: v.id, name: v.name, look: v.look, sex: v.sex, born: v.born, died: tick, cause } );
			this.emit( { kind: 'died', tick, who: v.id, age: Math.floor( ( tick - v.born ) / SECONDS_PER_YEAR ), cause, at: { ...v.pos } } );
			return false;

		} );
		this.fatal.clear();

	}

	// ------------------------------------------------------------------ events

	/** Something happened (events.ts): kept until the session takes it, and perceived by the
	 * islanders it reaches (senses.ts). */
	emit( event: SimEvent ): void {

		const landmark = landmarkOf( this, event );
		if ( landmark ) event.landmark = landmark;
		const names = namesOf( this, event );
		if ( names ) event.names = names;
		this.events.push( event );
		perceiveEvent( this, event );

	}

	/** Something came of what an islander does: emitted once all of this tick's work is done (see the
	 * header), at once outside it. */
	emitResult( event: SimEvent ): void {

		if ( this.results ) this.results.push( event );
		else this.emit( event );

	}

	private tellResults(): void {

		const results = this.results ?? [];
		this.results = null;
		// (whoever else was at work on what is built now is done with it too)
		for ( const e of results ) if ( e.kind === 'built' ) for ( const v of this.state.villagers ) {

			if ( v.action?.call.tool !== 'do' || ( v.action.call.args as { place?: string } ).place !== e.building ) continue;
			// (they built it to its end too)
			if ( e.by && ! e.by.includes( v.id ) ) e.by.push( v.id );
			advanceAction( this, v );
			stepActivity( this, v );

		}
		for ( const e of results ) this.emit( e );

	}

	/** What happened since the last take, in order; the session hands it on (../Session.ts). */
	take(): SimEvent[] {

		const events = this.events;
		this.events = [];
		return events;

	}

	// ------------------------------------------------------------------ bodies

	villager( id: EntityId ): Villager | undefined {

		return this.state.villagers.find( ( v ) => v.id === id );

	}

	/** An islander's name by id, the dead's included. */
	nameOf( id: EntityId ): string | undefined {

		return ( this.villager( id ) ?? this.state.systems.life.dead.find( ( d ) => d.id === id ) )?.name;

	}

	/** The body's motor: find a path to a point and walk it from the next tick on, dropping the
	 * action under way (the debug panel's walk; an agent walks by `go`). Null when it sets off (or
	 * already stands there), else why it cannot. */
	walkTo( id: EntityId, target: Vec2 ): string | null {

		const v = this.villager( id );
		if ( ! v ) return 'No such islander';
		const goal = goalAt( this.grid, target );
		if ( ! goal ) return 'Nowhere to stand there';
		const path = findPath( this.grid, v.pos, goal );
		if ( ! path ) return 'No way there';
		interruptActivity( this, v, 'walked' );
		stopAction( this, v );
		v.path = path.length > 0 ? path : null;
		return null;

	}

	/** Set an islander's need (the debug panel's), within 0..NEED_MAX (needs.ts); a fall to the
	 * critical line is an event, as when it falls by itself, and the states follow at once. */
	setNeed( id: EntityId, need: string, value: number ): void {

		const v = this.villager( id );
		if ( ! v ) return;
		if ( setNeed( v.needs, need, value ) ) this.emit( { kind: 'need', tick: this.state.systems.clock.tick, who: id, need } );
		this.feel( v );

	}

	// ------------------------------------------------------------------ the player

	/** Place a building of a kind (buildings.ts) at a point of the ground (world metres): null
	 * when it stands there, else why not (blueprintRefusal); every walk under way finds its way
	 * round it. */
	placeBlueprint( kind: string, x: number, z: number ): string | null {

		const reason = placeBuilding( this, kind, { x, z } );
		if ( reason ) return reason;
		findWaysAgain( this );
		return null;

	}

	/** The ground blocked again from the island's top, after a block of the land's resources fell or
	 * stood again (resources.ts): what stands is what the state holds, as at a load, and every walk
	 * under way finds its way again. */
	reground(): void {

		this.grid.open.set( this.grid.top );
		obstructPlaces( this );
		findWaysAgain( this );

	}

	/** One game second along the body's path. */
	private walk( v: Villager ): void {

		const path = v.path;
		// (whoever is in a talk stands: talk.ts)
		if ( ! path || this.talks.has( v.id ) ) return;
		let left = this.walkSpeed( v );
		while ( left > 0 && path.length > 0 ) {

			const wp = path[ 0 ];
			const dx = wp.x - v.pos.x, dz = wp.z - v.pos.z;
			const d = planar( dx, dz );
			if ( d > 1e-9 ) v.facing = { x: dx / d, z: dz / d };
			if ( d <= left ) {

				v.pos.x = wp.x;
				v.pos.z = wp.z;
				left -= d;
				path.shift();

			} else {

				v.pos.x += dx / d * left;
				v.pos.z += dz / d * left;
				left = 0;

			}

		}
		if ( path.length === 0 ) v.path = null;

	}

	// ------------------------------------------------------------------ thinking

	/** Whether an islander's mind is thinking. */
	thinking( id: EntityId ): boolean {

		return this.agent !== null && this.minding.get( id ) === this.agent;

	}

	/** Every question that is to be put now, put: to the minds first (`wakeMinds`); then to each
	 * islander's agent, what to do next when something happened to it or round it that has it decide
	 * (senses.ts) or it has nothing under way, never while its mind thinks or it is in a talk
	 * (talk.ts). A body that chose to think and waits for its mind's turn has decided: it is asked only
	 * when something happens that has it decide. One whose mind waits for the player's words alone, or
	 * to be asked again after it failed, decides as ever, by the plan it has. A question written as put
	 * but not in flight is one a loaded game takes up again. An islander moved from outside (an action
	 * or a walk that belongs to no activity) is asked once that is over. */
	wake(): void {

		this.wakeMinds();
		const tick = this.state.systems.clock.tick;
		if ( this.agent ) for ( const v of this.state.villagers ) {

			const { due, asked, after } = v.wake, idle = ! v.action && ! v.path;
			// (a body whose mind thinks decides nothing new: it goes on, or waits where it is)
			if ( this.thinking( v.id ) || this.talks.has( v.id ) ) continue;
			// (the reasons of a thought that was in flight when the game was saved are still in `thinking`)
			const waits = this.minds( v ) && [ ...v.wake.mind, ...v.wake.thinking ].includes( 'think' );
			if ( ( due || asked || ( idle && ! v.activity && ! waits ) ) && ( idle || v.activity ) && tick >= after ) this.ask( v.id );

		}

	}

	/** Whether an islander's mind is thinking, or waiting for its turn to: it has a reason to think,
	 * and is not waiting to be asked again after it failed. */
	minds( v: Villager ): boolean {

		return this.thinking( v.id ) || ( v.wake.mind.length + v.wake.thinking.length > 0 && this.state.systems.clock.tick >= v.wake.mindAfter && this.agent?.think !== undefined );

	}

	/** An islander's mind is to think, for `why`: it waits for its turn (`waiting`), from `since`
	 * unless it waits already (Wake `since`). */
	callMind( v: Villager, why: MindReason, since = this.state.systems.clock.tick ): void {

		if ( v.wake.mind.length === 0 ) v.wake.since = since;
		if ( ! v.wake.mind.includes( why ) ) v.wake.mind.push( why );

	}

	/** The minds that are waiting for their turn to think, in the order they will have it: those the
	 * player spoke to first, then the one that has waited longer (Wake `since`); none asleep, none in a
	 * talk (talk.ts), whose turn comes once it is out of it. */
	waiting(): Villager[] {

		const later = ( v: Villager ) => v.wake.mind.includes( 'spoken-to' ) ? 0 : 1;
		return this.state.villagers.filter( ( v ) => ! this.thinking( v.id ) && ! this.talks.has( v.id ) && this.minds( v ) && isAware( v ) ).sort( ( a, b ) => later( a ) - later( b ) || a.wake.since - b.wake.since );

	}

	/** The minds' questions alone (the player's words are heard while the game is paused too): the
	 * talks' first (talk.ts `step`), then those of the minds that think by themselves, of which one at
	 * a time thinks among islanders who hear each other (within chat.ts EARSHOT, where they
	 * stand now), so the next hears what the one before said; those waiting have their turn in order
	 * (`waiting`), each once nobody in its earshot is thinking. One who fell asleep waiting leaves
	 * the queue: what it was to think over stays among what happened, and its body decides once it
	 * wakes. */
	wakeMinds(): void {

		for ( const v of this.state.villagers ) if ( v.wake.mind.length > 0 && ! isAware( v ) ) v.wake.mind = [];
		this.talks.step();
		const busy = this.state.villagers.filter( ( v ) => this.thinking( v.id ) );
		for ( const v of this.waiting() ) {

			if ( busy.some( ( o ) => distance( o.pos, v.pos ) <= EARSHOT ) ) continue;
			this.think( v.id );
			if ( this.thinking( v.id ) ) busy.push( v );

		}

	}

	/**
	 * Ask the agent what an islander does now, from what it perceives. The simulation never waits
	 * for the answer: the body goes on with what it is doing meanwhile, and what is chosen goes
	 * through the entrance (agent.ts `act`) when it arrives (at once for an answer that is not a
	 * Promise), which checks it and the islander then, not when it asked. Something that happens
	 * meanwhile has it asked again after. An answer that cannot be used, and none, has it asked
	 * again in ASK_AGAIN game seconds. Resolves to the choice's result (null when nothing was
	 * chosen); null when there is no agent, no such islander, or the question is in flight for it.
	 */
	ask( id: EntityId ): Promise<ToolResult | null> | null {

		const v = this.villager( id ), agent = this.agent;
		if ( ! v || ! agent || this.asking.get( id ) === agent ) return null;
		v.wake.asked = true;
		const again = ( wake: Villager[ 'wake' ] ) => {

			wake.due = true;
			wake.after = this.state.systems.clock.tick + ASK_AGAIN;

		};
		const answered = ( answer: unknown ): ToolResult | null => {

			const { id: chosen, mind } = ( typeof answer === 'object' && answer !== null ? answer : {} ) as Choosing;
			v.wake.asked = false;
			// (an answer that lands while the mind thinks or is in a talk, begun since it was asked, is
			// dropped: the body decides again when the mind comes back, from what it then holds)
			if ( this.thinking( id ) || this.talks.has( id ) ) return null;
			const result = chosen === undefined ? null : act( this, id, [ { tool: 'choose', args: { id: chosen } } ] )[ 0 ];
			// (a body that chose to think waits for its turn to write, going on with what it had in hand:
			// `waiting`; one asleep, woken by something that had it decide, wakes up to think)
			if ( mind === 'think' && agent.think ) {

				if ( ! isAware( v ) ) {

					interruptActivity( this, v, 'thought' );
					interruptAction( this, v, 'thought' );

				}
				this.callMind( v, 'think' );
				// (a mind waiting to be asked again after it failed: the body is asked again meanwhile)
				if ( this.state.systems.clock.tick < v.wake.mindAfter ) again( v.wake );
				return result;

			}
			if ( result ? ! result.ok : ! v.activity ) again( v.wake );
			return result;

		};
		return this.question<Choosing, ToolResult | null>( agent, this.asking, id, 'choice', () => {

			v.wake.due = false;
			return agent.choose( perceive( this, v ), id );

		}, answered, () => {

			v.wake.asked = false;
			again( v.wake );
			return null;

		} );

	}

	/** Ask an islander's mind (agent.ts Agent `think`), told why (Wake `mind`). Words said to it
	 * while it thinks (by an islander, or the player; words it only overheard do not count) drop the
	 * answer (`voided`), and the mind is asked again with them, for the same reasons, where it stood
	 * in the queue. A question that failed is put again after ASK_AGAIN game seconds, twice as long
	 * after each failure in a row up to ASK_AGAIN_MOST; only the first failure of a run is an event,
	 * so a mind that keeps failing does not fill what the islander remembers. Resolves to its calls'
	 * results; null when there is no mind to ask, or it is in flight. */
	think( id: EntityId ): Promise<ToolResult[] | null> | null {

		const v = this.villager( id ), agent = this.agent;
		if ( ! v || ! agent?.think || this.minding.get( id ) === agent ) return null;
		const wake = v.wake, why = [ ...new Set( [ ...wake.thinking, ...wake.mind ] ) ], since = wake.since;
		wake.thinking = why;
		wake.mind = [];
		const said = this.state.systems.chat.count, read = v.recent.at( - 1 );
		// (what reached it since the question was put, which it has not read: all it holds, where the
		// last it read has been forgotten meanwhile)
		const unread = () => v.recent.length - 1 - v.recent.lastIndexOf( read! );
		return this.question<ToolCall[], ToolResult[]>( agent, this.minding, id, 'mind', () => agent.think!( perceive( this, v ), id, why ), ( calls: ToolCall[] ) => {

			const tick = this.state.systems.clock.tick;
			// (words said to it since it began: what it thought goes, and it thinks again, where it stood
			// in the queue; words it only overheard void nothing)
			if ( v.recent.some( ( { event: e } ) => e.kind === 'said' && e.n > said && e.who !== id && e.heard.includes( id ) && e.to.includes( id ) ) ) {

				wake.mind = [ ...new Set( [ ...why, ...wake.mind ] ) ];
				wake.thinking = [];
				wake.since = since;
				this.emit( { kind: 'voided', tick, who: id } );
				return [];

			}
			wake.thinking = [];
			wake.failures = 0;
			// (that it thought is something it remembers, whatever came of it: else it would want to again)
			if ( this.villager( id ) ) this.emit( { kind: 'thought', tick, who: id, unread: unread() } );
			const results = act( this, id, calls, 'mind' );
			this.retell( id );
			return results;

		}, () => {

			// (what the body asked for is dropped, and that the mind came back empty is told: the body goes
			// on as it meant to; the player's words wait to be thought over again)
			wake.mind = [ ...new Set( [ ...why.filter( ( w ) => w === 'spoken-to' ), ...wake.mind ] ) ];
			wake.thinking = [];
			wake.since = since;
			if ( this.backOff( wake ) === 0 && this.villager( id ) ) this.emit( { kind: 'thought', tick: this.state.systems.clock.tick, who: id, unread: unread(), failed: true } );
			return [];

		}, notCalls );

	}

	/** Ask an islander's mind what it does in a talk (talk.ts), whose rules act on the answer: a list
	 * of calls (agent.ts Agent `talk`), or null: one that gave no answer said nothing. What the mind was
	 * called for is being asked, as in a thought, until the talk settles it (`settle`); where it gave
	 * no answer it is asked for that by itself, only after a while, as after a thought that failed. */
	askInTalk( v: Villager, agent: Agent, talk: InTalk, answered: ( calls: ToolCall[] | null ) => void ): void {

		v.wake.thinking = [ ...new Set( [ ...v.wake.thinking, ...v.wake.mind ] ) ];
		v.wake.mind = [];
		this.question<ToolCall[], void>( agent, this.talking, v.id, 'talk', () => agent.talk!( perceive( this, v ), v.id, talk ), answered, () => {

			this.backOff( v.wake );
			answered( null );

		}, notCalls );

	}

	/** What a mind was called for when it was last asked in a talk: answered with what it did there, so
	 * it is not asked by itself for the same; or, where it gave no answer or the answer is void, still
	 * to be answered. */
	settle( id: EntityId, answered: boolean ): void {

		const wake = this.villager( id )?.wake;
		if ( ! wake ) return;
		if ( answered ) wake.failures = wake.mindAfter = 0;
		else wake.mind = [ ...new Set( [ ...wake.thinking, ...wake.mind ] ) ];
		wake.thinking = [];

	}

	// a mind that gave no answer is asked again later, twice as long after each failure in a row; how
	// many there were before this one
	private backOff( wake: Villager[ 'wake' ] ): number {

		wake.mindAfter = this.state.systems.clock.tick + Math.min( ASK_AGAIN * ( 1 << Math.min( wake.failures, 8 ) ), ASK_AGAIN_MOST );
		return wake.failures ++;

	}

	/** Once an islander has thought, or is out of a talk: the oldest of what it remembers is told again
	 * where that is full (agent.ts Agent `retell`, mind.ts), a question of its own that takes nothing
	 * from a thought and that neither its body nor its mind waits for. What happens meanwhile is
	 * remembered after what grew old, which goes when the answer comes. One that cannot be used changes
	 * nothing, and it is asked again at the first thought or talk after ASK_AGAIN_MOST. Resolves to
	 * whether it was told; null when nothing is to be told, or it is in flight. */
	retell( id: EntityId ): Promise<boolean | null> | null {

		const v = this.villager( id ), agent = this.agent;
		if ( ! v || ! agent?.retell || this.retelling.get( id ) === agent || this.state.systems.clock.tick < v.wake.retellAfter ) return null;
		const old = agent.retell( sense( this, v ), id );
		if ( ! old ) return null;
		// (up to the last thing that was read, wherever it is among what it remembers by then)
		const last = v.recent[ old.through - 1 ];
		return this.question<string, boolean>( agent, this.retelling, id, 'retell', () => old.text, ( text ) => {

			if ( ! this.villager( id ) ) return false;
			growOld( this, v, v.recent.indexOf( last ) + 1, { text, from: old.from, to: old.to } );
			return true;

		}, () => {

			v.wake.retellAfter = this.state.systems.clock.tick + ASK_AGAIN_MOST;
			return false;

		}, ( text ) => retoldRefusal( this, text ) );

	}

	// a question put to an agent, its answer acted on when it comes; `flight`: its line's in flight;
	// `unusable`: why an answer is as good as none, so what was asked for stands
	private question<A, R>( agent: Agent, flight: Map<EntityId, Agent>, id: EntityId, line: 'choice' | 'mind' | 'retell' | 'talk', pose: () => A | Promise<A>, answered: ( answer: A ) => R, failed: () => R, unusable: ( answer: unknown ) => string | null = () => null ): Promise<R | null> {

		const act = ( answer: A ) => {

			const wrong = unusable( answer );
			if ( wrong ) return none( new Error( wrong ) );
			const result = answered( answer ), body = this.villager( id );
			// an answer between ticks may change the body (eating): its states follow
			if ( body ) this.feel( body );
			return result;

		};
		const none = ( error: unknown ) => {

			this.emit( { kind: 'unanswered', tick: this.state.systems.clock.tick, who: id, line, reason: error instanceof Error ? error.message : String( error ) } );
			return failed();

		};
		let answer: A | Promise<A>;
		try {

			answer = pose();

		} catch ( error ) {

			return Promise.resolve( none( error ) );

		}
		if ( ! ( answer instanceof Promise ) ) return Promise.resolve( act( answer ) );
		flight.set( id, agent );
		// (in flight no more before it is acted on: what that brings about may have it asked again)
		const landed = () => {

			if ( flight.get( id ) !== agent ) return false;
			flight.delete( id );
			return this.agent === agent;

		};
		return answer.then( ( a ) => landed() ? act( a ) : null, ( error: unknown ) => landed() ? none( error ) : null );

	}

	/** The states each islander is in, found from the bodies without an event (a loaded game: it
	 * starts none). */
	knowStates(): void {

		for ( const v of this.state.villagers ) {

			this.states.set( v.id, statesOf( v ) );
			this.awake.set( v.id, isAware( v ) );

		}

	}

	/** The simulation's part of a save (SimSave): the systems as they are, then each islander (kind
	 * `person`) and each building as a thing, its id (and kind) apart from the rest of it. Nothing is
	 * copied by name, so whatever the state holds is saved, keys this build does not know included;
	 * the keys keep their order, which is part of the state (a bag's order is the order its items are
	 * perceived in). It shares the state's objects: write it out at once (`save`, ../save.ts). */
	saved(): SimSave {

		const { systems, villagers, buildings, piles } = this.state;
		return {
			systems,
			things: [
				...villagers.map( ( { id, ...state } ) => ( { id, kind: PERSON, state } ) ),
				...buildings.map( ( { id, kind, ...state } ) => ( { id, kind, state } ) ),
				...piles.map( ( { id, ...state } ) => ( { id, kind: PILE, state } ) ),
			],
		};

	}

	/** The simulation's part of a save as JSON (`saved`). */
	save(): string {

		return JSON.stringify( this.saved() );

	}

}

/** What a new game is made of beyond its island: its seed (the islanders, their lifespans, the
 * weather), the hour it starts at, its islanders' sexes and ages (the simulation's three by
 * default), the language its islanders think in, what the player, the islanders together and the
 * island are called, and its islanders' names in order (the player's, from the create page:
 * `checkNames`; else each the first of their sex's names). */
export interface NewGame { seed?: number; startHour?: number; bodies?: readonly Body[]; language?: string; names?: Partial<SimSystems[ 'names' ]>; cast?: readonly string[] }

/** the most characters a name the player gives holds (the player's, the island's, an islander's) */
export const NAME_MOST = 12;

// the bodies a new game's islanders start as: those given, else a man, a woman and one of either
const startingBodies = ( options: NewGame ): readonly Partial<Body>[] => options.bodies?.length ? options.bodies : [ { sex: 'male' }, { sex: 'female' }, {} ];

// a new islander's sex, age and lifespan, drawn from the game's generator where not given, in the
// one order a game draws them in
function drawPerson( systems: SimSystems, body: Partial<Body> ): { sex: Sex; age: number; lifespan: number } {

	const sex = body.sex ?? ( random( systems.rng ) < 0.5 ? 'male' : 'female' );
	const age = body.age ?? GROWN[ 0 ] + ( GROWN[ 1 ] - GROWN[ 0 ] ) * random( systems.rng );
	return { sex, age, lifespan: drawLifespan( systems.rng, sex, age ) };

}

// the first of a sex's names in a language that no one has held (a name is one person's for good, the dead's too:
// past the list, a number tells them apart)
function nameFor( language: string, sex: Sex, held: ReadonlySet<string> ): string {

	const pool = NAMES[ language.startsWith( 'zh' ) ? 'zh' : 'en' ][ sex ];
	let name = pool.find( ( x ) => ! held.has( x ) );
	for ( let i = 2; name === undefined; i ++ ) name = pool.map( ( x ) => `${ x }${ i }` ).find( ( x ) => ! held.has( x ) );
	return name;

}

/** The names a new game's islanders would have, given none: the same draws `newGame` makes, for the
 * create page to offer (the player may write others). */
export function startingNames( options: NewGame = {} ): string[] {

	const seed = ( options.seed ?? 1 ) >>> 0, systems = { rng: { seed, state: seed } } as SimSystems;
	const held = new Set( [ options.names?.player ?? CALLED.player ] ), out: string[] = [];
	for ( const body of startingBodies( options ) ) {

		const name = nameFor( options.language ?? LANGUAGE, drawPerson( systems, body ).sex, held );
		held.add( name );
		out.push( name );

	}
	return out;

}

/** Why the names a player gives a new game (each as written, its spaces at either end taken off)
 * cannot be taken (the player's, the island's, each islander's), naming which (`player`, `island`, the islander's place in the cast from 0): an empty
 * one, one longer than NAME_MOST characters, or one that another person already has (the player and
 * the islanders are people to each other, and a name names one of them alone). Null when they can. */
export function checkNames( names: { player: string; island: string; cast: readonly string[] } ): { which: 'player' | 'island' | number; why: 'empty' | 'long' | 'taken' } | null {

	const all: [ 'player' | 'island' | number, string ][] = [ [ 'player', names.player ], [ 'island', names.island ], ...names.cast.map( ( name, i ): [ number, string ] => [ i, name ] ) ];
	for ( const [ which, name ] of all ) {

		if ( name === '' ) return { which, why: 'empty' };
		if ( Array.from( name ).length > NAME_MOST ) return { which, why: 'long' };

	}
	const people = [ names.player, ...names.cast ];
	const twice = people.findIndex( ( name, i ) => people.indexOf( name ) !== i );
	return twice < 0 ? null : { which: twice === 0 ? 'player' : twice - 1, why: 'taken' };

}

/** A new game on an island: its islanders lying on the beach at the game's start, just woken
 * (Villager.lying), a few steps apart, a man, a woman and one of either, grown (`bodies` gives
 * others: the `bodies` URL option, Game.ts). */
export function newGame( input: IslandInput, options: NewGame = {} ): Sim {

	const seed = ( options.seed ?? 1 ) >>> 0;
	const sim = new Sim( {
		systems: { clock: { tick: 0, startHour: options.startHour ?? 8 }, rng: { seed, state: seed }, weather: startWeather( seed, 0 ), life: { dead: [] }, buildings: { placed: {} }, piles: { made: 0 }, resources: { amounts: {} }, marks: { list: [] }, language: { tag: options.language ?? LANGUAGE }, names: { ...CALLED, ...options.names }, chat: newChats() },
		villagers: [], buildings: [], piles: [],
	}, input );
	startingBodies( options ).forEach( ( body, i ) => sim.addIslander( body, options.cast?.[ i ] ) );
	for ( const v of sim.state.villagers ) v.lying = true;
	return sim;

}

/** Whether this build can load a thing of a kind: an islander (`person`), a pile (`pile`) or a
 * building of a kind registered. ../save.ts `inspectSave` is given it, so a save of another build's kinds reads as
 * such before anything tries to load it. */
export function knowsThing( kind: string ): boolean {

	return kind === PERSON || kind === PILE || buildingKind( kind ) !== undefined;

}

/** A saved game, from the simulation's part of a save or its JSON (Sim.save), which a whole save
 * holds (../save.ts checks its shape first). The objects given become the game's own state, which
 * it changes as it runs: a caller parses the text for it and keeps no other hold on them. Throws
 * for a thing of a kind this build does not know (neither `person` nor a building registered). Each
 * body gets the keys of the body it lacks, the registered needs among them (body.ts `fillBody`). */
export function loadGame( saved: string | SimSave, input: IslandInput ): Sim {

	const { systems, things } = typeof saved === 'string' ? JSON.parse( saved ) as SimSave : saved;
	const villagers: Villager[] = [], buildings: BuildingState[] = [], piles: PileState[] = [];
	for ( const { id, kind, state } of things ) {

		// (../save.ts refuses a thing whose state holds an `id` or a `kind` of its own)
		if ( ! knowsThing( kind ) ) throw new Error( `This save holds a thing of a kind this game does not know: ${ kind }` );
		if ( kind === PERSON ) villagers.push( { id, ...state } as unknown as Villager );
		else if ( kind === PILE ) piles.push( { id, ...state } as unknown as PileState );
		else buildings.push( { id, kind, ...state } as unknown as BuildingState );

	}
	// what a save written before a key of the body was declared lacks, or holds only in part (a need
	// registered since): filled as the key says (body.ts)
	const sim = new Sim( { systems, villagers, buildings, piles }, input );
	for ( const v of villagers ) fillBody( sim, v );
	sim.knowStates();
	return sim;

}

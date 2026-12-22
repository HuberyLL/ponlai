// Plain data shared by the island simulation, its view, the debug panel and the tests.
//
// Everything in SimState is JSON and is saved, whatever the state holds: the systems as they are,
// each islander, building and pile as a thing (SimSave).
//
// Node runs the simulation's TypeScript by stripping the types, so files under packages/game/sim
// import types with `import type` and use only erasable syntax (no enums, namespaces or constructor
// parameter properties).

import type { HeightFn, LandLattice, Resource, Sex, WorldGrids } from '../../island/land.ts';
import type { Attributes } from './attributes.ts';
import type { SimEvent } from './events.ts';
import type { WeatherState } from './weather.ts';

export interface Vec2 { x: number; z: number }

/** A finished building that tells where something is (buildings.ts `landmarkAt`). `close`: the
 * thing is within CLOSE of it; without it, only within sight of it. */
export interface Landmark { place: string; close?: true }

/** A cell of the ground grid: column i along +x, row j along +z. */
export interface Cell { i: number; j: number }

export type EntityId = string;
/** one tick is one game second */
export const SECONDS_PER_GAME_DAY = 86400;
/** a year of an islander's life is a game day (docs/design/game-design.md, The islanders) */
export const SECONDS_PER_YEAR = SECONDS_PER_GAME_DAY;
/** an ordinary adult's walking speed at their peak, metres per game second: 1.3 m/s on screen at
 * the game's 24-minute day at 1x, a usual walking pace (healthy adults outdoors average 1.31 m/s:
 * Murtagh et al., "Outdoor Walking Speeds of Apparently Healthy Adults: A Systematic Review and
 * Meta-analysis", Sports Medicine 2021). Each islander's is this times its walking ability
 * (abilities.ts). */
export const WALK_SPEED = 1.3 * 1440 / 86400;

export interface Villager {
	id: EntityId;
	name: string;
	/** palette index for the view (packages/island/characters/looks.ts) */
	look: number;
	sex: Sex;
	/** the tick it was born at, below 0 for those who came grown */
	born: number;
	/** the age it dies of old age at (years) */
	lifespan: number;
	/** world position (m) now and at the previous tick, for interpolation */
	pos: Vec2;
	prev: Vec2;
	/** the way it faces, a unit vector in the ground plane (the view takes its yaw, atan2( x, z )) */
	facing: Vec2;
	/** waypoints still ahead; null while standing */
	path: Vec2[] | null;
	/** 0..NEED_MAX each */
	needs: Needs;
	/** the attributes' peaks, 0..100 */
	attributes: Attributes;
	/** 0..HEALTH_MAX (health.ts) */
	health: number;
	/** the body temperature, °C (warmth.ts) */
	temperature: number;
	bag: Items;
	action: ActionState | null;
	/** null before the first */
	last: ActionOutcome | null;
	/** what its actions carry out */
	activity: ActivityState | null;
	/** what each store held as it last saw it, by the building's id */
	stores: Record<EntityId, StoreSeen>;
	/** oldest first */
	recent: Recent[];
	/** those whose death it perceived */
	knownDead: EntityId[];
	/** those whose name it knows, the dead's included; its own is not among them */
	knownNames: EntityId[];
	/** the tick each other islander was last in sight, by id */
	sighted: Record<EntityId, number>;
	known: Known;
	wake: Wake;
	mind: Mind;
	/** whether it still lies on the beach where it came to: a new game's first islanders, until
	 * something takes the body over (actions.ts `stopAction`) */
	lying: boolean;
}

export interface ActivityState {
	does: string;
	args: Record<string, string>;
	/** the tick it began at */
	since: number;
	/** how many times each option of a place (by its id) and each tool but `go` (by its name) was
	 * done */
	did: Record<string, number>;
	/** an action of it ran since the last step was chosen: `Villager.last` says how it ended */
	ran: boolean;
	/** the actions in a row that could not be done */
	misses: number;
	/** the one of several it settled on (the shrub it picks from) */
	target?: EntityId;
	/** the pile it took up things from or laid them on */
	pile?: EntityId;
	/** what its walks came upon that the islander had not seen before, how many of each kind */
	saw?: Record<string, number>;
	/** something of it was new to them: a building, or of a kind they had known none of */
	struck?: true;
	/** the pieces handled so far, where its kind counts them (registry.ts ActivityDef `handles`) */
	got?: number;
	/** what the bag held as it began, so its end tells what came and went */
	bag: Items;
}

/** A store as someone last saw it: `room` in kg, `at` the tick they last stood at it. */
export interface StoreSeen { items: Items; room: number; at?: number }

/** What an islander has seen of the island (known.ts): the ground, a bit for each patch of it (32
 * to a whole number of either sign, row by row), and the buildings and piles. */
export interface Known { land: number[]; things: Record<EntityId, true> }

export interface Recent { event: SimEvent }

/** Why a mind is asked: the player spoke to it (words, or a nudge), or its body chose to think. */
export type MindReason = 'spoken-to' | 'think';

/** What an islander's agent is still to be asked, on two lines that never wait for each other: what
 * to do next, and what to think. A question in flight stays written here (`asked`, `thinking`)
 * until its answer is acted on, so a loaded game asks it again. */
export interface Wake {
	/** something happened since the last question of what to do was put */
	due: boolean;
	/** that question is put and not answered yet */
	asked: boolean;
	/** it is not put again before this tick (after an answer that could not be used) */
	after: number;
	/** why the mind is to be asked, since it was last asked */
	mind: MindReason[];
	/** why it is being asked now (empty: it is not) */
	thinking: MindReason[];
	/** it is not asked again before this tick (after it gave no answer) */
	mindAfter: number;
	/** how many times in a row it gave no answer */
	failures: number;
	/** the tick it began to wait for its turn to think (Sim.ts `waiting`), kept when its turn comes
	 * to nothing (voided, failed); those one line of the player's speaks to together a fraction of
	 * a tick apart, in an order drawn */
	since: number;
	/** it is not asked to retell what grew old before this tick (after it gave no answer: Sim.ts
	 * `retell`) */
	retellAfter: number;
}

export type Member = EntityId | 'player';

/** The player's words not yet said, as written at `tick`; without words, a nudge. */
export interface HeldWords { tick: number; to: EntityId[] | 'all'; words?: string }

/** The days an islander no longer remembers as they happened, retold in its own words: the first
 * and the last of them, counted from 1. */
export interface Earlier { text: string; from: number; to: number }

/** What an islander's mind keeps, in its own words (mind.ts), and the language model it thinks with
 * (empty: the game's default). */
export interface Mind {
	model: string;
	/** null: it remembers everything as it happened */
	earlier: Earlier | null;
	/** a sentence each, in the order it wrote them */
	self: string[];
	dream: string;
	/** today's plan, which the body goes by */
	plan: string;
}

/** An islander who died: what the record still names them by. */
export interface Departed {
	id: EntityId;
	name: string;
	/** those who never learnt its name tell of it by its look */
	look: number;
	sex: Sex;
	born: number;
	died: number;
	/** the harm that took the last of its health (registry.ts StateDef), or old age (health.ts
	 * OLD_AGE) */
	cause: string;
}

/** need id to its level, in the order the needs are registered (a need newer than the save its body
 * came from is after the others: needs.ts `fillNeeds`) */
export type Needs = Record<string, number>;

/** item kind to count; a kind is present only while its count is above zero */
export type Items = Record<string, number>;

/** A call of one of the four actions (actions.ts): its name and arguments, plain JSON. */
export interface ActionCall { tool: string; args?: unknown }

/** An action with duration: walking (`go`, with Villager.path), `wait` and a timed `do`. */
export interface ActionState {
	call: ActionCall;
	/** the tick it ends at; null for `go`, which ends on arrival, and for a `do` that runs until a
	 * new action replaces it (`follow`) */
	until: number | null;
}

export type ActionResult = { ok: true; value?: string } | { ok: false; reason: string };

/** How a call ended (events.ts says when each one comes); `replaced`: by the islander's next
 * action. */
export type Outcome = 'done' | 'failed' | 'interrupted' | 'refused' | 'replaced';

/** How the last action ended. Never `replaced`: the action that replaced it has an outcome of its
 * own. */
export interface ActionOutcome { call: ActionCall; outcome: Exclude<Outcome, 'replaced'>; result: ActionResult }

/** Game seconds of an ordinary adult's work: heavy work goes at one's strength, fine work at one's
 * dexterity (abilities.ts). */
export interface Workload { heavy: number; fine: number }

export interface BuildingState {
	/** the kind's name and its count among that kind ever placed (chest1), never reused */
	id: string;
	kind: string;
	x: number;
	z: number;
	/** built once both reach its kind's work */
	worked: Workload;
	/** what its store holds (empty for a kind without one) */
	items: Items;
	/** the units of its supply it holds; absent for a kind that runs on none (supply.ts) */
	stored?: number;
}

/** Items of one kind lying on one cell of the ground; x and z are the cell's centre. */
export interface PileState {
	/** pile and the count of piles ever made (pile1), never reused */
	id: string;
	x: number;
	z: number;
	items: Items;
}

/** What the simulation's systems keep for themselves, each under its own name. A save keeps the
 * object as it is, keys it does not know included. */
export interface SimSystems {
	clock: {
		/** game seconds since the game began */
		tick: number;
		/** hour of day at tick 0 */
		startHour: number;
	};
	rng: {
		/** the game's seed (not the world's) */
		seed: number;
		state: number;
	};
	weather: WeatherState;
	life: {
		/** in the order they died */
		dead: Departed[];
	};
	buildings: {
		/** how many of each kind were ever placed: the count in their ids */
		placed: Record<string, number>;
	};
	piles: {
		/** how many were ever made: the count in their ids */
		made: number;
	};
	resources: {
		/** each resource that is not whole, by its id, in the order each first changed */
		amounts: Record<string, ResourceAmount>;
	};
	marks: {
		/** in the order marked */
		list: Mark[];
	};
	language: {
		/** the language the islanders read and write, a tag (zh-CN, en), set as the game starts */
		tag: string;
	};
	names: {
		/** what the islanders call the player, themselves together, and the island. Set as the game
		 * starts and never changed, as an islander's own name is: what a mind has written names
		 * people by words alone, and a name that changed would name nobody */
		player: string;
		people: string;
		island: string;
	};
	/** every line said counted (`count`), the player's words not said yet (`held`) and the game
	 * seconds of quiet still wanted before they are (`quiet`) */
	chat: {
		count: number;
		held: HeldWords[];
		quiet: number;
	};
}

/** How much of a resource there is, where it is not whole: its own units `left`, what it `bears` by
 * the way of taking it (registry.ts YieldDef, by id), the tick each amount that grows back `next`
 * grows a unit (or a step of size), by the way of taking whose units they are, and while a unit
 * that came back grows, its `size` (a share of grown; absent: grown). */
export interface ResourceAmount {
	left: number;
	bears: Record<string, number>;
	next: Record<string, number>;
	size?: number;
}

/** What the player marked: a resource to be taken by a way of taking it (registry.ts YieldDef), or
 * a building for one of its options; `left`, for a resource that grows in a patch, the clumps still
 * to be taken (none: the one marked alone). */
export interface Mark {
	place: string;
	action: string;
	tick: number;
	left?: string[];
}

export interface SimState {
	systems: SimSystems;
	villagers: Villager[];
	buildings: BuildingState[];
	piles: PileState[];
}

/** One thing as a save holds it: `kind` is `person` for an islander, a building's kind, or `pile`;
 * `state` the rest of what it is, under the same keys as in SimState. */
export interface SavedThing {
	id: EntityId;
	kind: string;
	state: Record<string, unknown>;
}

/** The simulation's part of a save; its things are its islanders, then its buildings, then its
 * piles, in their order. */
export interface SimSave {
	systems: SimSystems;
	things: SavedThing[];
}

/** What the island looks like to the simulation, from the world generator's own exports (never
 * re-sampled here). */
export interface IslandInput {
	land: LandLattice;
	resources: readonly Resource[];
	/** the units of each part of a resource, in the order they go, by its id, where they are not
	 * all of one unit (an outcrop's stones); a resource not listed is `full` parts of one unit */
	parts?: Readonly<Record<string, readonly number[]>>;
	/** the resources that grow together (a bamboo grove's clumps); a resource not listed stands
	 * singly */
	patches?: readonly ( readonly string[] )[];
	grids: WorldGrids;
	/** the ground people walk on, a byte per ground cell (grid.ts `topFromTiles`); without it the
	 * grid finds it from the land and its grids */
	top?: Uint8Array;
	/** m; without it the grid finds it from the land and its grids */
	height?: HeightFn;
	/** without it the grid finds it on the land (IslandRecord.ts `gameStart`) */
	start?: Vec2;
}

export interface GridApi {
	/** cell size (m) */
	readonly size: number;
	readonly cols: number;
	readonly rows: number;
	/** cell ( 0, 0 )'s outer corner */
	readonly x0: number;
	readonly z0: number;
	cellAt( p: Vec2 ): Cell;
	centre( c: Cell ): Vec2;
	/** on the island top, clear of the rim, no building and no standing resource's block there */
	walkable( c: Cell ): boolean;
	/** ground height (m) at a world position */
	height( x: number, z: number ): number;
}

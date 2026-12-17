// Plain data shared by the island simulation, its view, the debug panel and the tests.
//
// Plain data shared by the island simulation, its view, the debug panel and the tests. Nothing here
// imports three.js or touches the DOM: the simulation runs headless in node as well as in the
// page. Everything in SimState is JSON: its systems are saved as they are, and each islander,
// building and pile as a thing (SimSave, Sim.ts `save`), so whatever the state holds is saved.
//
// Node runs the simulation's TypeScript by stripping the types, so files under packages/game/sim
// import types with `import type` and use only erasable syntax (no enums, namespaces or
// constructor parameter properties).

import type { HeightFn, LandLattice, Resource, Sex, WorldGrids } from '../../island/land.ts';
import type { Attributes } from './attributes.ts';
import type { WeatherState } from './weather.ts';

export interface Vec2 { x: number; z: number }

/** A cell of the simulation's ground grid: column i along +x, row j along +z. */
export interface Cell { i: number; j: number }

export type EntityId = string;
/** one tick is one game second */
export const SECONDS_PER_GAME_DAY = 86400;
/** a year of an islander's life is a game day (docs/design/game-design.md, The islanders) */
export const SECONDS_PER_YEAR = SECONDS_PER_GAME_DAY;
/** an ordinary adult's walking speed at their peak, metres per game second: 1.8 m/s on screen at
 * the game's 24-minute day at 1x (each islander's is this times its walking ability: abilities.ts) */
export const WALK_SPEED = 0.9 * 2880 / 86400;

/** An islander's body. */
export interface Villager {
	id: EntityId;
	name: string;
	/** palette index for the view (packages/island/characters/looks.ts) */
	look: number;
	sex: Sex;
	/** the tick it was born at, before 0 for those who came grown (its age: life.ts `ageOf`) */
	born: number;
	/** the age it dies of old age at (years), drawn as it came (life.ts) */
	lifespan: number;
	/** world position (m) now and at the previous tick, for interpolation */
	pos: Vec2;
	prev: Vec2;
	/** the way it faces, a unit vector in the ground plane (the view takes its yaw, atan2( x, z )) */
	facing: Vec2;
	/** waypoints still ahead while walking; null while standing */
	path: Vec2[] | null;
	/** 0..NEED_MAX each, by need (needs.ts): the first of the body's declared keys, held after the
	 * core fields (body.ts) */
	needs: Needs;
	/** the attributes' peaks, 0..100, drawn as it appeared (attributes.ts) */
	attributes: Attributes;
	/** 0..HEALTH_MAX (health.ts) */
	health: number;
	/** the body temperature, °C (warmth.ts) */
	temperature: number;
	/** what the islander carries (items.ts) */
	bag: Items;
	/** the action under way (actions.ts); null: nothing */
	action: ActionState | null;
	/** how the last action ended, for the next thought; null before the first (what was said and
	 * given is not kept here: the events say it, events.ts) */
	last: ActionOutcome | null;
	/** what others did to the islander since its last thought, oldest first, at most NOTICED_KEPT
	 * (people.ts): Sim.think drops what a thought perceived once its answer is acted on */
	noticed: Notice[];
}

/** Something another islander did to one: words it heard, or items handed to it, at a tick. */
export type Notice = { who: EntityId; tick: number; said: string } | { who: EntityId; tick: number; gave: Items };

/** An islander who died: what the record still names them by. */
export interface Departed {
	id: EntityId;
	name: string;
	sex: Sex;
	born: number;
	/** the tick it died at */
	died: number;
	/** what it died of: the harm that took the last of its health (registry.ts StateDef), or old age
	 * (health.ts OLD_AGE) */
	cause: string;
}

/** need id to its level, the needs registered in their order (registry.ts, needs.ts; a body loaded
 * from a save written before a need was registered has it after the others: needs.ts `fillNeeds`) */
export type Needs = Record<string, number>;

/** item kind to count; a kind is present only while its count is above zero */
export type Items = Record<string, number>;

/** A call of one of the five actions (actions.ts): its name and arguments, plain JSON. */
export interface ActionCall { tool: string; args?: unknown }

/** An action with duration, as the islander's state: walking (`go`, with Villager.path), `wait` and a timed `do`. */
export interface ActionState {
	call: ActionCall;
	/** the tick it ends at; null for `go`, which ends on arrival, and for a `do` that runs until a
	 * new action replaces it (`follow`) */
	until: number | null;
}

/** What an action did: its result, or why it could not. */
export type ActionResult = { ok: true; value?: string } | { ok: false; reason: string };

/** How a call ended, whatever the action (events.ts says when each one comes): done, failed,
 * interrupted, refused, or replaced by the islander's next action. */
export type Outcome = 'done' | 'failed' | 'interrupted' | 'refused' | 'replaced';

/** How the last action ended, as the next thought perceives it (never `replaced`: the action that
 * replaced it has an outcome of its own). */
export interface ActionOutcome { call: ActionCall; outcome: Exclude<Outcome, 'replaced'>; result: ActionResult }

/** A building the player placed (buildings.ts): its kind, where it stands, the work done on it, what it holds. */
export interface BuildingState {
	/** its place's id: the kind's name and its count among that kind ever placed (chest1), never reused */
	id: string;
	kind: string;
	x: number;
	z: number;
	/** the work done on it, in game seconds of an ordinary adult's work: built once this reaches its
	 * kind's work */
	worked: number;
	/** what its store holds (empty for a kind without one: registry.ts BuildingDef `capacity`) */
	items: Items;
	/** the units of its supply it holds, for a kind that runs on one (registry.ts BuildingDef
	 * `runs`; supply.ts); absent for the others */
	stored?: number;
}

/** Items lying on one cell of the ground (piles.ts): where (the cell's centre), and what, of one kind. */
export interface PileState {
	/** its place's id: pile and the count of piles ever made (pile1), never reused */
	id: string;
	x: number;
	z: number;
	items: Items;
}

/** The state the simulation's systems keep for themselves, each under its own name: the game's
 * clock, its seeded generator, the weather, the list of the dead, the buildings' count, the piles',
 * the amounts of the land's resources and the player's marks. A save keeps the object
 * as it is, keys it does not know included. */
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
		/** the seeded generator's state (rng.ts) */
		state: number;
	};
	/** the sky and the wind (weather.ts) */
	weather: WeatherState;
	life: {
		/** the islanders who died, in the order they died */
		dead: Departed[];
	};
	buildings: {
		/** how many of each building kind were ever placed: the count in their ids (buildings.ts) */
		placed: Record<string, number>;
	};
	piles: {
		/** how many piles were ever made: the count in their ids (piles.ts) */
		made: number;
	};
	resources: {
		/** each of the land's resources that is not whole, by its id, in the order each first
		 * changed (resources.ts) */
		amounts: Record<string, ResourceAmount>;
	};
	marks: {
		/** what the player marked to be taken, in the order marked (marks.ts) */
		list: Mark[];
	};
}

/** How much of a resource there is, where it is not whole (resources.ts): its own units `left`,
 * what it bears by the way of taking it (registry.ts YieldDef, by id), the tick each amount that
 * grows back next grows a unit (or a step of size), by the way of taking whose units they are, and
 * while a unit that came back grows, its size (a share of grown: a felled tree's sapling; absent:
 * grown). */
export interface ResourceAmount {
	left: number;
	bears: Record<string, number>;
	next: Record<string, number>;
	size?: number;
}

/** What the player marked (marks.ts): a resource to be taken, or a building for one of its options;
 * its id, the way of taking it (registry.ts YieldDef) or the option, and the tick it was marked at. */
export interface Mark {
	place: string;
	action: string;
	tick: number;
}

export interface SimState {
	/** each system's own state (SimSystems) */
	systems: SimSystems;
	villagers: Villager[];
	/** what the player placed, in the order placed */
	buildings: BuildingState[];
	/** what lies on the ground, in the order the piles were made */
	piles: PileState[];
}

/** One thing as a save holds it: its id, its kind (`person` for an islander, a building's kind,
 * `pile` for a pile) and the rest of what it is (its state, under the same keys as in SimState). */
export interface SavedThing {
	id: EntityId;
	kind: string;
	state: Record<string, unknown>;
}

/** The simulation's part of a save (Sim.ts `save`, `loadGame`): its systems as they are, and its
 * islanders, then its buildings, then its piles, as things in their order. */
export interface SimSave {
	systems: SimSystems;
	things: SavedThing[];
}

/**
 * What the island looks like to the simulation, from the world generator's own exports (never
 * re-sampled here): the land, whose outline WorldShapes' footprint gives, and what stands on it
 * that the rules may take.
 */
export interface IslandInput {
	land: LandLattice;
	/** the land's resources (the island's world/Resources.ts roster: its record's, the island's
	 * world/IslandRecord.ts, through grid.ts `recordInput`), which the rules
	 * keep by id (resources.ts) and whose standing blocks the ground (places.ts) */
	resources: readonly Resource[];
	/** the units of each part of a resource, in the order they go, by its id, where they are not all
	 * of one unit (the island's world/ResourceParts.ts `resourceParts`: an outcrop's stones); a resource
	 * not listed is `full` parts of one unit */
	parts?: Readonly<Record<string, readonly number[]>>;
	/** the world's grids over the land (the island's world/WorldLand.ts `worldLand`), which its heights read */
	grids: WorldGrids;
	/** the ground people walk on, a byte per ground cell (grid.ts `topFromTiles`: the app takes it
	 * from the world's chunks); without it the grid finds it from the land and its grids */
	top?: Uint8Array;
	/** the land's height (m; the app's: the world's height map); without it the grid finds it from
	 * the land and its grids */
	height?: HeightFn;
	/** the game's start (a save's record of its island: IslandRecord.ts `start`); without it the grid
	 * finds it from the land's grids (Terrain.ts `landStart`) */
	start?: Vec2;
}

export interface GridApi {
	/** cell size (m) */
	readonly size: number;
	readonly cols: number;
	readonly rows: number;
	/** world position of cell ( 0, 0 )'s outer corner */
	readonly x0: number;
	readonly z0: number;
	cellAt( p: Vec2 ): Cell;
	centre( c: Cell ): Vec2;
	/** on the island top, clear of the rim, no building and no standing resource's block there */
	walkable( c: Cell ): boolean;
	/** ground height (m) at a world position */
	height( x: number, z: number ): number;
}

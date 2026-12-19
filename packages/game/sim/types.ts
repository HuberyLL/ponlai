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
import type { Named, SimEvent } from './events.ts';
import type { WeatherState } from './weather.ts';

export interface Vec2 { x: number; z: number }

/** A cell of the simulation's ground grid: column i along +x, row j along +z. */
export interface Cell { i: number; j: number }

export type EntityId = string;
/** one tick is one game second */
export const SECONDS_PER_GAME_DAY = 86400;
/** a year of an islander's life is a game day (docs/design/game-design.md, The islanders) */
export const SECONDS_PER_YEAR = SECONDS_PER_GAME_DAY;
/** an ordinary adult's walking speed at their peak, metres per game second: 1.3 m/s on screen at
 * the game's 24-minute day at 1x, a usual walking pace (healthy adults walking outdoors at their
 * usual pace average 1.31 m/s: Murtagh et al., "Outdoor Walking Speeds of Apparently Healthy
 * Adults: A Systematic Review and Meta-analysis", Sports Medicine 2021). Each islander's is this
 * times its walking ability (abilities.ts). */
export const WALK_SPEED = 1.3 * 1440 / 86400;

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
	/** how the last action ended, which the activity under way goes on from (activities.ts); null
	 * before the first (what was said and given is not kept here: the events say it, events.ts) */
	last: ActionOutcome | null;
	/** the activity under way, which its actions carry out (activities.ts); null: none */
	activity: ActivityState | null;
	/** what each store held as it last saw it, by the building's id (senses.ts) */
	stores: Record<EntityId, StoreSeen>;
	/** what happened to it and round it, oldest first (senses.ts) */
	recent: Recent[];
	/** those whose death it perceived, by id (senses.ts) */
	knownDead: EntityId[];
	/** what its agent is still to be asked (senses.ts, Sim.ts) */
	wake: Wake;
	/** how far it has read each chat it is in (chat.ts) */
	chat: ChatReader;
	/** what its mind keeps (mind.ts) */
	mind: Mind;
}

/** An action of the body as the state of the one at it (activities.ts): which (registry.ts
 * ActivityDef), of what, since when, and how far its steps have come. */
export interface ActivityState {
	does: string;
	args: Record<string, string>;
	/** the tick it began at */
	since: number;
	/** what it has done so far: how many times each option of a place (by its id) and each tool but
	 * `go` (by its name) */
	did: Record<string, number>;
	/** an action of it ran since the last step was chosen: `Villager.last` says how it ended */
	ran: boolean;
	/** the actions in a row that could not be done */
	misses: number;
	/** the one of several it settled on (the shrub it picks from) */
	target?: EntityId;
	/** the pieces it has handled so far, where its kind counts them (registry.ts ActivityDef `handles`) */
	got?: number;
	/** what the bag held as it began, so its end tells what came and went (events.ts `finished`
	 * `changed`) */
	bag: Items;
}

/** A store as someone last saw it: what it held, the room in it (kg), and the tick they last stood
 * at it (`at`). */
export interface StoreSeen { items: Items; room: number; at?: number }

/** Something that happened, as one who perceived it keeps it. */
export interface Recent { event: SimEvent }

/** Why a mind is asked: the player wrote to it in a chat (a direct chat, a mention, a nudge), or its
 * body chose to think. */
export type MindReason = 'spoken-to' | 'think';

/** What an islander's agent is still to be asked, on two lines that never wait for each other:
 * what to do next, and what to think. A question in flight stays written here (`asked`,
 * `thinking`) until its answer is acted on, so a loaded game asks it again. */
export interface Wake {
	/** something happened since the last question of what to do was put */
	due: boolean;
	/** that question is put and not answered yet */
	asked: boolean;
	/** it is not put again before this tick (after an answer that could not be used) */
	after: number;
	/** why the mind is to be asked, since it was last asked */
	mind: MindReason[];
	/** why the mind is being asked now (empty: it is not) */
	thinking: MindReason[];
	/** it is not asked again before this tick (after it gave no answer) */
	mindAfter: number;
	/** how many times in a row it gave no answer */
	failures: number;
	/** where it stands among the minds waiting for their turn to write in a chat (Sim.ts `waiting`):
	 * the tick it began to wait, kept when its turn comes to nothing (voided, failed); those one
	 * message of the player's calls on together a fraction of a tick apart, in an order drawn */
	since: number;
}

/** Who writes in a chat: an islander by id, or the player. */
export type Member = EntityId | 'player';

/** What a message carries of the world beside its words (chat.ts): a person, a kind of item, or a
 * place (a building, a resource of the land, a pile), by id. */
export interface Attachment { kind: 'person' | 'item' | 'place'; id: string }

/** A message in a chat (chat.ts): its number (every chat's messages counted together, from 1), the
 * chat, when it was posted and by whom (`island`: what happened on the island, `event`, by value);
 * its words (none: a nudge, an island's message, a reaction), whom it mentions, what it carries; a
 * reaction (`reaction`: its kind, a registered one, on the message numbered `to`); and, for the
 * player alone, what its writer meant to do as it wrote it, where it wrote that in the same thought
 * (`thought`), which no islander reads. */
export interface ChatMessage extends Named {
	n: number;
	group: string;
	tick: number;
	from: Member | 'island';
	words?: string;
	at?: Member[] | 'all';
	with?: Attachment;
	event?: SimEvent;
	reaction?: { to: number; kind: string };
	thought?: string;
}

/** A chat (chat.ts): its id, who is in it (`all`: the player and every islander) and its messages,
 * the oldest past what is kept gone (`dropped`: how many). */
export interface ChatGroup {
	id: string;
	members: 'all' | Member[];
	messages: ChatMessage[];
	dropped: number;
}

/** How far an islander has read each chat it is in (chat.ts): the number of the last message read,
 * by the chat's id. */
export interface ChatReader { read: Record<string, number> }

/** What an islander's mind keeps (mind.ts): the language model it thinks with (empty: the game's
 * default), its three documents, what it means to do now, the rows of its action pool it has
 * disabled, its diary and its notes. */
export interface Mind {
	model: string;
	documents: Documents;
	/** what the mind tells the body it means to do now, in its own words (mind.ts `intend`) */
	intent: string;
	/** the rows of its action pool it has disabled: a content's key with an action's kind
	 * ('chest1 deposit'), or a content's key alone, all it offers (mind.ts) */
	disabled: string[];
	/** what it wrote down day by day (mind.ts `diary`, `merge`) */
	diary: Diary;
	/** what it wrote of a content (a person, a place, a thing: its key as the action pool has it,
	 * an islander's id, or `player`), one note each (mind.ts `note`) */
	notes: Record<string, Note>;
}

/** An islander's diary (mind.ts): what it made of the days it merged (`earlier`, rewritten at the
 * tick `merged`), then what it wrote since, each entry at the tick it was written (its day is the
 * stamp). The entry or note of the latest tick is the one written last. */
export interface Diary { earlier: string; merged?: number; entries: { tick: number; text: string }[] }

/** What an islander wrote of one content, and the tick it wrote it at. */
export interface Note { text: string; tick: number }

/** The documents an islander writes about itself: who it is, where it comes from, where it is
 * going. */
export interface Documents { self: string; origin: string; aim: string }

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

/** A call of one of the four actions (actions.ts): its name and arguments, plain JSON. */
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

/** How the last action ended, as its activity goes on from it (never `replaced`: the action that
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
 * the amounts of the land's resources, the player's marks, the language the islanders think in
 * and what they call the player and themselves. A save keeps the object as it is, keys it does not know included. */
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
	language: {
		/** the language the islanders read and write, set as the game starts (a tag: zh-CN, en) */
		tag: string;
	};
	names: {
		/** what the islanders call the player, what they call themselves together, and the island
		 * (its chat's name: chat.ts). Set as the game starts and never changed, as an islander's own
		 * name is: what a mind has written and remembers names people by words alone, and a name that
		 * changed would name nobody */
		player: string;
		people: string;
		island: string;
	};
	/** the chats (chat.ts): every message ever posted counted (`count`), the chats, the player's
	 * words not delivered yet (`held`) and the game seconds of quiet still wanted before they are
	 * (`quiet`) */
	chat: {
		count: number;
		groups: ChatGroup[];
		held: ChatMessage[];
		quiet: number;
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
 * its id, the way of taking it (registry.ts YieldDef) or the option, and the tick it was marked at;
 * for a resource that grows in a patch (resources.ts `patchOf`), the clumps of the patch still to
 * be taken (`left`; none: the one marked alone). */
export interface Mark {
	place: string;
	action: string;
	tick: number;
	left?: string[];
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
	/** the resources that grow together, by patch (the island's world/ResourcePatches.ts
	 * `resourcePatches`: a bamboo grove's clumps); a resource not listed stands singly */
	patches?: readonly ( readonly string[] )[];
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

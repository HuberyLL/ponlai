import type { GameTime } from './mind/clock.ts';
import type { NpcEvent } from './mind/events.ts';

// What an NPC perceives, is asked and may answer: the plain data between a world and its minds.
//
// A world makes a Perception for each question (World.ts `perceive`); an Agent answers it. This is
// all an agent ever gets, so it can know no more than the NPC does. A perception is what a person
// would perceive, never the world's state: what is in sight, and beyond it only what the NPC has
// seen before, as it was when last seen. Things are told by id, kind and nearness, with no
// positions or distances. Everything is plain JSON.
//
// An agent is asked four things, on lines that do not wait for each other: what the body does next
// (`choose`), what the mind thinks (`think`), what it says and does in a talk (`talk`), and the
// oldest of what it remembers told again (`retell`). None waits for another, but that whoever is in
// a talk is asked nothing else. An answer is outside input: Minds.ts checks it as it comes.

export type EntityId = string;
export type Member = EntityId | 'player';
export interface Vec2 { x: number; z: number }
/** an item's kind to its count, above zero */
export type Items = Record<string, number>;
export type Sex = 'male' | 'female';

export interface ToolCall { tool: string; args?: unknown }
export type ActionResult = { ok: true; value?: string } | { ok: false; reason: string };
/** How a call ended; `replaced`: by the next action. */
export type Outcome = 'done' | 'failed' | 'interrupted' | 'refused' | 'replaced';

export const ATTRIBUTES = [ 'strength', 'dexterity', 'constitution', 'athletics' ] as const;
/** 0..100 each, an ordinary adult's 50 */
export type Attributes = Record<typeof ATTRIBUTES[ number ], number>;

/** A finished building that tells where something is. `close`: right beside it; without it, only
 * within sight of it. */
export interface Landmark { place: string; close?: true }

/** A place in sight (or a building anywhere), by its id and kind, and what `shows` on it. A
 * building also tells the options it offers (`offers`) and who stands at it, of those in sight;
 * what its store holds is as it was when last there (`remembered`) unless one stands at it, and
 * nothing if never stood at. A person shows what they are doing and the place they do it to (`at`),
 * what they stand at (`beside`), and, near by (`near`), the kinds of items they could take one more
 * of (`takes`). `far`: out of sight; a pile then shows only which items `lies` there, not how
 * many. */
export interface SeenPlace {
	place: string;
	kind: string;
	shows?: Record<string, unknown>;
	offers?: string[];
	far?: true;
	near?: true;
	landmark?: Landmark;
}

/** What shows of a person to whoever sees them, the age in whole years; `light`: how light the skin
 * is, for telling two apart. */
export interface Person { sex: Sex; age: number; hair: string; beard: string | null; light: number }

export interface RecentEvent { time: GameTime; event: NpcEvent }

/** Something asked for at a place: a site to be built, a thing marked to be taken, a building to be
 * fed. `construction`: how far along a site is, `fine` the share of the work left that is fine work
 * (whole percents), `needs` what it still needs brought (absent: nothing); `action`: the way of
 * taking or the option asked for, `gives` what it gives there now, `room` what room it has for its
 */
export interface Work {
	place: string;
	kind: string;
	construction?: number;
	fine?: number;
	needs?: Items;
	action?: string;
	gives?: Items;
	wants?: Items;
	by: EntityId[];
	landmark?: Landmark;
}

/** Something the body can do now, by its id (kinds.ts `activityId`); `asked`: the player asked for
 * it; `doing`: it is under way. */
export interface Choice {
	id: string;
	does: string;
	args: Readonly<Record<string, string>>;
	gives?: string;
	asked?: true;
	doing?: true;
}

/** Its body temperature told as a word, never the number. */
export type Feeling = 'freezing' | 'chilly' | 'comfortable' | 'warm' | 'overheated';

/** The days an NPC no longer remembers as they happened, told again in its own words: the first and
 * the last of them, counted from 1. */
export interface Earlier { text: string; from: number; to: number }

/** What an NPC's mind keeps, in its own words (mind/keeping.ts). */
export interface Mind {
	/** the language model it thinks with, by name; empty: the game's default */
	model: string;
	/** null: it remembers everything as it happened */
	earlier: Earlier | null;
	/** how it sees itself, a sentence each, in the order it wrote them */
	self: string[];
	dream: string;
	/** today's plan, which the body goes by */
	plan: string;
}

export interface Perception {
	time: GameTime;
	/** the hour the game began at tells the time of another tick (mind/clock.ts `timeOf`) */
	clock: { tick: number; startHour: number };
	weather: { sky: string; wind: string };
	/** its age in whole years, its attributes as they are now, whole */
	self: { id: EntityId; name: string; sex: Sex; age: number; attributes: Attributes };
	/** nearest first */
	seen: SeenPlace[];
	landmark?: Landmark;
	/** how many it knows of and could walk to of each kind of the land's resources, and of each
	 * other kind of place it can walk to */
	known: Record<string, number>;
	/** the sides to which it could walk to ground it has not seen */
	around: string[];
	work: Work[];
	/** by need, the items whose use raises it and by how much */
	answers: Record<string, Items>;
	/** by supply, the items that give it and how much a piece */
	supplies: Record<string, Items>;
	atHand: { place: string; options: string[] }[];
	/** what happened to it and round it, oldest first: the last is what it is asked about */
	recent: RecentEvent[];
	/** who hears it now: those it can speak to, beside the player */
	earshot: EntityId[];
	/** the names it knows, the dead's included, its own among them; what shows of everyone it has
	 * met or knows by name, itself among them; and those it knows to be dead */
	names: Record<EntityId, string>;
	people: Record<EntityId, Person>;
	dead: EntityId[];
	activity: { does: string; args: Record<string, string> } | null;
	/** what the NPCs call the player */
	called: { player: string };
	mind: Mind;
	/** the language it reads and writes, a tag (zh-CN, en) */
	language: string;
	/** the needs by id, 0..100 in whole numbers, then what it feels beside them; the health (0..100,
	 * whole); the bag's weight and what it can carry (kg, to a tenth). No need takes one of the
	 * names below */
	body: {
		[ need: string ]: unknown;
		health: number;
		feels: Feeling;
		states: string[];
		bag: Items;
		load: number;
		loadLimit: number;
		doing: ToolCall | null;
		lying: boolean;
	};
	can: Choice[];
}

/** The id of an entry of `can` (none: go on as before), or that the mind is to think. */
export interface Choosing { id?: string; mind?: 'think' }

/** Why a mind is asked: the player spoke to it (words, or a nudge), or its body chose to think. */
export type MindReason = 'spoken-to' | 'think';

/** What an agent is told of a talk beside what the NPC perceives: whether it is asked in it for the
 * `first` time, and how many of the last things the NPC remembers (Perception `recent`) are new: at
 * first those since the talk's first line that it heard, then those since it was last asked. */
export interface InTalk { first: boolean; since: number }

/** What grew old and is being told again: `through`, how many of the first things the NPC remembers
 * that is; the days are those it covers with what was told before. */
export interface Retelling extends Omit<Earlier, 'text'> { through: number; text: string | Promise<string> }

/** An answer promised has to come or fail, however late: until it does, that NPC is not asked the
 * same question again, so an agent that waits on something gives up by itself. */
export interface Agent {
	choose( perception: Perception, who: EntityId ): Choosing | Promise<Choosing>;
	/** the mind's answer, told why it is asked: calls of the mind's tools, which never move the
	 * body. None: the NPCs have no mind, and the player's words go unanswered */
	think?( perception: Perception, who: EntityId, why: readonly MindReason[] ): ToolCall[] | Promise<ToolCall[]>;
	/** the oldest of what it remembers told again, shorter, in its own words, or null while it is
	 * not full: the agent says whether it is, since how long it is depends on the words it is read
	 * in. None: what is remembered is never told again, and the oldest goes */
	retell?( perception: Perception, who: EntityId ): Retelling | null;
	/** asked at each beat of a talk (mind/Talks.ts): the calls of a thought, of which one line of
	 * all those in the talk is said, and two a talk alone has: to say nothing for now (`silent`, as
	 * good as no call), and to stop talking and go (`go`). None: the NPCs take part in no talk, and
	 * words said have the bodies decide */
	talk?( perception: Perception, who: EntityId, talk: InTalk ): ToolCall[] | Promise<ToolCall[]>;
}

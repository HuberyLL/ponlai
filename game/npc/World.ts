import type { ActionResult, EntityId, Mind, MindReason, Perception, Vec2 } from './Perception.ts';
import type { NpcEvent } from './mind/events.ts';

// What the minds ask of the world they live in, and what the world keeps for each NPC's mind.
//
// The world owns the bodies, the places and the rules; the minds (mind/Minds.ts) own who is asked
// what and when, what is said, and what is remembered. A world gives an object of this shape, hands
// every event over as it happens (`Minds.happened`) and steps the minds once a tick
// (`Minds.step`). Nothing here names a kind of world: time is counted in the world's own seconds,
// distance in metres.

export interface Recent { event: NpcEvent }

/** What an NPC is still to be asked, on two lines that never wait for each other: what to do next,
 * and what to think. A question in flight stays written here (`asked`, `thinking`) until its answer
 * is acted on, so a loaded game asks it again. Ticks are the world's. */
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
	/** the tick it began to wait for its turn to think, kept when its turn comes to nothing (voided,
	 * failed); those one line of the player's speaks to together a fraction of a tick apart, in an
	 * order drawn */
	since: number;
	/** it is not asked to retell what grew old before this tick (after it gave no answer) */
	retellAfter: number;
}

export const newWake = (): Wake => ( { due: false, asked: false, after: 0, mind: [], thinking: [], mindAfter: 0, failures: 0, since: 0, retellAfter: 0 } );
export const newMind = (): Mind => ( { model: '', earlier: null, self: [], dream: '', plan: '' } );

/** What the minds read and write of an NPC: plain data, kept and saved by the world with the rest
 * of it. */
export interface Npc {
	readonly id: EntityId;
	readonly name: string;
	readonly pos: Readonly<Vec2>;
	/** what happened to it and round it, oldest first */
	recent: Recent[];
	/** those whose death it perceived */
	knownDead: EntityId[];
	/** those whose name it knows, the dead's included; its own is not among them */
	knownNames: EntityId[];
	wake: Wake;
	mind: Mind;
}

export interface NpcWorld {
	/** seconds since the world began */
	readonly tick: number;
	/** the language the NPCs read and write, a tag (zh-CN, en) */
	readonly language: string;
	/** what the NPCs call the player */
	readonly player: string;
	/** the living, always in the same order */
	npcs(): readonly Npc[];
	/** everyone's name by id, the dead's included */
	names(): Readonly<Record<EntityId, string>>;
	/** 0..1, from the world's own seeded generator */
	random(): number;
	/** whether it hears and sees what goes on round it: not asleep */
	isAware( npc: Npc ): boolean;
	/** `idle`: its body has nothing under way; `atWork`: it set out to do something that is not
	 * over */
	bodyOf( npc: Npc ): { idle: boolean; atWork: boolean };
	/** what it perceives now, as copies the agent cannot reach the world through */
	perceive( npc: Npc ): Perception;
	/** the body sets out to do an entry of its Perception's `can`, checked against what can be done
	 * now: the answer may come late */
	choose( npc: Npc, id: string ): ActionResult;
	/** someone asleep that chose to think wakes up for it */
	wakeUp( npc: Npc ): void;
	/** where an event happened, for who can see it; undefined: nowhere to be seen */
	placeOf( event: NpcEvent ): Vec2 | undefined;
	/** whether a place is everyone's, so that what another does there is worth keeping */
	isShared( place: string ): boolean;
	/** an event as this NPC knows it, where that is less than what happened: without what tells
	 * apart places it has never seen */
	asKnown?( npc: Npc, event: NpcEvent ): NpcEvent;
	/** told of every event, the minds' own among them (for a record, a recording, the interface) */
	told?( event: NpcEvent ): void;
}

import type { ActionCall, ActionResult, Documents, EntityId, Items, Member, Outcome, Vec2 } from './types.ts';

// What happened: the simulation's events, each emitted once at its tick and handed to listeners.
//
// What happened, said once: the rule that makes a change others show or keep emits it as an event,
// at the tick it happened (Sim.emit), and nothing else writes it down. The session takes the events
// in the order they came (Sim.take) and hands each to its listeners (../Session.ts `listen`): the
// record (../Chronicle.ts), the interface's speech (../ui/People.ts) and the play tool
// (tools/game/play-game.mjs) read this one stream, never the state, for what happened (they may
// still sample the state for what is, as the needs' bars do). So a second line said within a frame
// is a second event, and every event carries its own tick, not the time someone looked. The
// simulation itself hands each on as it is emitted to the islanders it reaches: each kind says how
// it is perceived (senses.ts), and the rule that said or gave writes only its own part of the
// state. Each kind shows with a default where a presentation has no form of its own for it (the
// record's default row, ui/data/record.ts `recordKind`; the play tool's line).
//
// An event holds what it is about by value (ids, words, counts, and how the places it names were
// told apart: `names`), so it reads the same once the state has moved on (the one who said it died,
// the chest was emptied, a second fire was placed, the site was built). Events are not saved: the
// session hands them on before it saves (Session.save), so a loaded game starts with none, and a
// game's events are a function of its state's path like the state itself.
//
// Every call of an action ends in one outcome of a few, the categories the interface can show
// whatever the action (types.ts Outcome):
//
// - done: it did what it set out to (its result is ok: arrived, caught nothing, built, gave);
// - failed: it ran and could not (no way any more, a full bag at the catch);
// - interrupted: something it needs stopped holding while it was under way (its place gone, the
//   islander no longer at it, the one followed dead, the islander dead), checked every tick in one
//   place (actions.ts `holds`);
// - refused: it never began, and changed nothing: arguments the tool does not take (the entrance,
//   agent.ts `act`, schema.ts), a rule's no (nothing here offers that), an islander no longer on
//   the island (a late answer);
// - replaced: the islander began another action instead. Only here: the islander keeps the
//   new action's outcome (Villager.last), not this one. The new one replaces it once it has begun
//   (a refused call replaces nothing), so an instant one's own events (a `gave`) come before this,
//   at the same tick.
//
// Speaking is the mind's (agent.ts `say`, `react`; chat.ts): words said are their `said` event
// alone (a reaction its `reacted`, words nobody could hear their `unsaid`), with no outcome event;
// a call refused (no words, a late answer) is a refused outcome like any call's.

export type SimEvent = Named & (
	/** an islander came to the island (Sim.addIslander: a new game's at its start) */
	| { kind: 'landed'; tick: number; who: EntityId }
	/** an islander died, at an age in whole years, of a cause (types.ts Departed), where it stood */
	| { kind: 'died'; tick: number; who: EntityId; age: number; cause: string; at: Vec2 }
	/** an islander's state started (`on`) or ended (states.ts) */
	| { kind: 'state'; tick: number; who: EntityId; state: string; on: boolean }
	/** words said (chat.ts), numbered among every line said: an islander's, out loud where it stood
	 * (`where`), to some of those who heard it or to the player (`to`; `all`: it spoke to everyone
	 * near, and `to` holds who that was), with who heard it (`heard`: every islander awake in
	 * earshot, those it spoke to and those who only overheard) and whom it named that could not hear
	 * it (`missed`); or the player's, to islanders wherever they are (`to`), heard by those of them
	 * awake (none in `words`: a nudge) */
	| { kind: 'said'; tick: number; who: Member; n: number; words?: string; to: Member[]; all?: true; heard: EntityId[]; where?: Vec2; missed?: EntityId[] }
	/** an islander's mind meant to speak and nobody it named could hear it (chat.ts): its words, whom
	 * it named (`all`: everyone near, and nobody was) */
	| { kind: 'unsaid'; tick: number; who: EntityId; words: string; to: EntityId[]; all?: true }
	/** a reaction of a registered kind to the last line someone said that the one reacting heard
	 * (`n`), seen and heard by those in earshot (`heard`) */
	| { kind: 'reacted'; tick: number; who: EntityId; to: Member; n: number; reaction: string; heard: EntityId[] }
	/** an islander's mind was thinking when someone spoke to it: what it thought is dropped, and it
	 * thinks again with the new words (Sim.ts `think`) */
	| { kind: 'voided'; tick: number; who: EntityId }
	/** an islander woke: it hears and sees again (senses.ts `isAware`; Sim.ts) */
	| { kind: 'woke'; tick: number; who: EntityId }
	/** a hand-over (content/person.ts `give`; perceived by the one given to: senses.ts) */
	| { kind: 'gave'; tick: number; who: EntityId; to: EntityId; item: string; count: number }
	/** the player placed a building's blueprint (buildings.ts `placeBuilding`, called by
	 * Sim.placeBlueprint) */
	| { kind: 'placed'; tick: number; building: string; of: string }
	/** a building's work is done (buildings.ts `work`); the materials brought to its site became
	 * part of it (`used`, when its kind takes any) */
	| { kind: 'built'; tick: number; building: string; of: string; used?: Items }
	/** what a way of taking took from a resource of the land (resources.ts): its units, and all the
	 * items they gave (`count`: those the bag took and those laid on the ground there) */
	| { kind: 'gathered'; tick: number; who: EntityId; place: string; action: string; item: string; count: number; units: number }
	/** a building that runs on a supply started running: it had none stored and someone put some in
	 * (supply.ts, content/feed.ts `feed`) */
	| { kind: 'started'; tick: number; building: string; of: string; supply: string }
	/** a building that runs on a supply used the last of what it had stored and stopped (supply.ts) */
	| { kind: 'stopped'; tick: number; building: string; of: string; supply: string }
	/** what a running building holds of its supply fell below what lasts its kind's `low` hours
	 * (supply.ts, registry.ts BuildingDef `runs`) */
	| { kind: 'low'; tick: number; building: string; of: string; supply: string; hours: number }
	/** the player marked a resource to be taken by a way of taking (marks.ts) */
	| { kind: 'marked'; tick: number; place: string; action: string }
	/** a mark was cleared: by the player, or by itself once nothing was left to take (`done`) */
	| { kind: 'unmarked'; tick: number; place: string; action: string; done: boolean }
	/** a need fell to CRITICAL_NEED (needs.ts) */
	| { kind: 'need'; tick: number; who: EntityId; need: string }
	/** an islander set out to do something (activities.ts) */
	| { kind: 'chose'; tick: number; who: EntityId; does: string; args: Record<string, string> }
	/** what an islander set out to do ended: done, could not be done (and why), or interrupted by
	 * something else it chose, by a call from outside or by its death */
	| { kind: 'finished'; tick: number; who: EntityId; does: string; args: Record<string, string>; outcome: 'done' | 'failed' | 'interrupted'; reason?: string;
		/** what came into the bag (more than none) and went out of it (less) */
		changed?: Items;
		/** the tick it began at, and how many it took of what it handles (registry.ts ActivityDef
		 * `handles`), wherever they went */
		since: number;
		got?: number }
	/** an islander's mind changed what it means to do now (mind.ts `intend`), to these words */
	| { kind: 'planned'; tick: number; who: EntityId; text: string }
	/** an islander's mind wrote one of its documents (mind.ts) */
	| { kind: 'wrote'; tick: number; who: EntityId; document: keyof Documents }
	/** what its mind wrote was too long to keep, and the old text stands: a document, or the intent;
	 * or of its memory (mind.ts): a diary entry that did not fit (`room`, the characters left in the
	 * diary; `size`, the entry's; `text`, the entry word for word, unless it is longer than a whole
	 * diary), a merge that still left it too long, a note too long (`about`) */
	| { kind: 'overran'; tick: number; who: EntityId; document?: keyof Documents; memory?: 'diary' | 'merge' | 'note'; about?: string; text?: string; room?: number; size?: number }
	/** its mind wrote a few lines in its diary (mind.ts `diary`) */
	| { kind: 'jotted'; tick: number; who: EntityId; text: string }
	/** its mind made the diary's days up to `through` one account of earlier days (mind.ts `merge`) */
	| { kind: 'merged'; tick: number; who: EntityId; through: number }
	/** its mind wrote (`cleared`: emptied) its note of a content (mind.ts `note`) */
	| { kind: 'noted'; tick: number; who: EntityId; about: string; cleared?: true }
	/** its mind wrote a note of something by a name nobody or nothing has, as it wrote it, or of one
	 * no longer there (`gone`: dead, or a note's content since gone) */
	| { kind: 'unnoted'; tick: number; who: EntityId; about: string; gone?: true }
	/** its mind was woken and has answered, whatever came of it; `failed`: it gave no answer (an
	 * error, no answer in time), and what was asked of it is dropped */
	| { kind: 'thought'; tick: number; who: EntityId; failed?: true }
	/** its mind disabled (`on` false) or enabled rows of its action pool (mind.ts) */
	| { kind: 'pooled'; tick: number; who: EntityId; rows: string[]; on: boolean }
	/** rows named to its pool that it does not have, refused, as the mind wrote them */
	| { kind: 'misnamed'; tick: number; who: EntityId; rows: string[]; on: boolean }
	/** an agent gave no answer it was asked for (it threw, or its promise was rejected): on which
	 * line, and what it said; it is asked again (Sim.ts) */
	| { kind: 'unanswered'; tick: number; who: EntityId; line: 'choice' | 'mind'; reason: string }
	/** an action with duration began (an instant one has only its outcome) */
	| { kind: 'began'; tick: number; who: EntityId; call: ActionCall }
	/** a call ended: how (the header), its result, and what it moved between bags, by islander (an
	 * instant action's, or a timed one's at its finish; absent when nothing moved) */
	| { kind: 'outcome'; tick: number; who: EntityId; call: ActionCall; outcome: Outcome; result: ActionResult; moved?: Record<EntityId, Items> } );

/** How a place an event names was told apart when it happened: its kind; its number among those of
 * its kind, where there were several; a building that was still a site. */
export interface PlaceName { kind: string; n?: number; site?: true }

/** The buildings and marked resources an event names, by id, as they were told apart when it
 * happened (Sim.emit, senses.ts `namesOf`), so a sentence of it reads the same once a second of a
 * kind is placed or a site is built. */
export interface Named { names?: Record<string, PlaceName> }

/** An event's kind. */
export type SimEventKind = SimEvent[ 'kind' ];

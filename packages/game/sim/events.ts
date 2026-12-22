import type { WeatherName, WindLevel } from '../../render/weather.ts';
import type { TalkEnd } from './talk.ts';
import type { ActionCall, ActionResult, EntityId, Items, Landmark, Member, Outcome, Vec2 } from './types.ts';

// What happened: the simulation's events, each emitted once at its tick and handed to listeners.
//
// The rule that makes a change others show or keep emits it as an event (Sim.emit), and nothing
// else writes it down: listeners read this one stream, never the state, for what happened (they may
// still sample the state for what is, as the needs' bars do). The simulation itself hands each on
// as it is emitted to the islanders it reaches: each kind says how it is perceived (senses.ts).
// Each kind shows with a default where a presentation has no form of its own for it
// (ui/data/record.ts `recordKind`; the play tool's line).
//
// An event holds what it is about by value (ids, words, counts), so it reads the same once the
// state has moved on. Events are not saved: the session hands them on before it saves.
//
// Every call of an action ends in one outcome (types.ts Outcome):
//
// - done: it did what it set out to (its result is ok);
// - failed: it ran and could not (no way any more);
// - interrupted: something it needs stopped holding while it was under way (its place gone, the
//   islander no longer at it, the one followed dead, the islander dead);
// - refused: it never began, and changed nothing: arguments the tool does not take, a rule's no, an
//   islander no longer on the island (a late answer);
// - replaced: the islander began another action instead. The new one replaces it once it has begun,
//   so an instant one's own events (a `gave`) come before this, at the same tick.
//
// Words said are their `said` event alone (words nobody could hear their `unsaid`), with no outcome
// event; a call refused is a refused outcome like any call's.

export type SimEvent = Named & (
	| { kind: 'landed'; tick: number; who: EntityId }
	/** the age in whole years, the cause as in types.ts Departed, where it stood */
	| { kind: 'died'; tick: number; who: EntityId; age: number; cause: string; at: Vec2 }
	/** an islander's state (states.ts) started (`on`) or ended */
	| { kind: 'state'; tick: number; who: EntityId; state: string; on: boolean }
	/** words said (chat.ts), numbered among every line said: an islander's, out loud where it stood
	 * (`where`), to some of those who heard it or to the player (`to`; `all`: it spoke to everyone
	 * near, and `to` holds who that was), with who heard it (`heard`: every islander awake in
	 * earshot, those it spoke to and those who only overheard) and whom it named that could not
	 * hear it (`missed`), and whom it called by a name it did not know to be theirs, with the name
	 * (`called`); or the player's, to islanders wherever they are (`to`), heard by those of them
	 * awake (no `words`: a nudge) */
	| { kind: 'said'; tick: number; who: Member; n: number; words?: string; to: Member[]; all?: true; heard: EntityId[]; where?: Vec2; missed?: EntityId[]; called?: Record<EntityId, string> }
	/** an islander's mind meant to speak and nobody it named could hear it: its words, whom it
	 * named (`called`: as in `said`) */
	| { kind: 'unsaid'; tick: number; who: EntityId; words: string; to: EntityId[]; called?: Record<EntityId, string> }
	/** an islander's mind was thinking when someone spoke to it: what it thought is dropped, and it
	 * thinks again with the new words (Sim.ts `think`) */
	| { kind: 'voided'; tick: number; who: EntityId }
	/** an islander stopped talking and went to do something, leaving a talk (talk.ts); `heard`:
	 * those still in it */
	| { kind: 'left'; tick: number; who: EntityId; heard: EntityId[] }
	/** a talk ended: everyone who was in it, how many lines were said, and how; for whoever looks
	 * into it */
	| { kind: 'parted'; tick: number; of: EntityId[]; lines: number; how: TalkEnd }
	/** it hears and sees again (senses.ts `isAware`) */
	| { kind: 'woke'; tick: number; who: EntityId }
	/** a hand-over (content/person.ts `give`), perceived by the one given to */
	| { kind: 'gave'; tick: number; who: EntityId; to: EntityId; item: string; count: number }
	| { kind: 'placed'; tick: number; building: string; of: string }
	/** a building's work is done; `used`: the materials that became part of it, when its kind takes
	 * any; `by`: who built it to its end, the one whose work it was first, then whoever else was at
	 * work on it then */
	| { kind: 'built'; tick: number; building: string; of: string; used?: Items; by?: EntityId[] }
	/** what a way of taking took from a resource of the land: its units, and all the items they
	 * gave (`count`: those the bag took and those laid on the ground there) */
	| { kind: 'gathered'; tick: number; who: EntityId; place: string; action: string; item: string; count: number; units: number }
	/** a building that runs on a supply (supply.ts) had none stored and someone put some in */
	| { kind: 'started'; tick: number; building: string; of: string; supply: string }
	/** it used the last of what it had stored */
	| { kind: 'stopped'; tick: number; building: string; of: string; supply: string }
	/** what it holds fell below what lasts its kind's `low` hours (registry.ts BuildingDef
	 * `runs`) */
	| { kind: 'low'; tick: number; building: string; of: string; supply: string; hours: number }
	| { kind: 'marked'; tick: number; place: string; action: string }
	/** by the player, or by itself once nothing was left to take (`done`), then with whose take
	 * that was (`by`; none for a building's mark) */
	| { kind: 'unmarked'; tick: number; place: string; action: string; done: boolean; by?: EntityId }
	/** a need fell to CRITICAL_NEED (needs.ts) */
	| { kind: 'need'; tick: number; who: EntityId; need: string }
	| { kind: 'chose'; tick: number; who: EntityId; does: string; args: Record<string, string> }
	/** what an islander set out to do ended; interrupted: by something else it chose, by a call
	 * from outside or by its death */
	| { kind: 'finished'; tick: number; who: EntityId; does: string; args: Record<string, string>; outcome: 'done' | 'failed' | 'interrupted'; reason?: string;
		/** what came into the bag (above 0) and went out of it (below) */
		changed?: Items;
		/** the tick it began at, and how many it took of what it handles (registry.ts ActivityDef
		 * `handles`), wherever they went */
		since: number;
		got?: number;
		/** the pile it took up things from or laid them on */
		pile?: EntityId;
		/** what it came upon that the islander had not seen before, how many of each kind */
		saw?: Record<string, number> }
	/** an islander's mind wrote today's plan */
	| { kind: 'planned'; tick: number; who: EntityId; text: string }
	/** its mind changed what it wrote of itself: a sentence of how it sees itself added, put in the
	 * place of another (`old`) or struck out (`text` empty), or its dream; for the record alone */
	| { kind: 'wrote'; tick: number; who: EntityId; what: 'self' | 'dream'; text: string; old?: string }
	/** the plan its mind wrote was too long to keep, and the old one stands */
	| { kind: 'overran'; tick: number; who: EntityId }
	/** its mind told the days grown old again (mind.ts `growOld`): the text, the days it covers,
	 * and how many of the things it remembered went; for a recording alone */
	| { kind: 'retold'; tick: number; who: EntityId; text: string; from: number; to: number; events: number }
	/** the sky or the wind shown turned (weather.ts `shownAt`) */
	| { kind: 'sky'; tick: number; from: WeatherName; to: WeatherName }
	| { kind: 'wind'; tick: number; from: WindLevel; to: WindLevel }
	/** an islander walked back into the sight of another (`to`) who had not seen them for long */
	| { kind: 'returned'; tick: number; who: EntityId; to: EntityId }
	/** its mind was woken and has answered, whatever came of it; `unread`: how many of the last
	 * things it remembers reached it after it was asked, so what it thought does not take them in;
	 * `failed`: it gave no answer (an error, no answer in time), and what was asked of it is
	 * dropped */
	| { kind: 'thought'; tick: number; who: EntityId; unread: number; failed?: true }
	/** an agent gave no answer it was asked for (it threw, or its promise was rejected): on which
	 * line, and what it said; it is asked again */
	| { kind: 'unanswered'; tick: number; who: EntityId; line: 'choice' | 'mind' | 'retell' | 'talk'; reason: string }
	/** an instant action has only its outcome */
	| { kind: 'began'; tick: number; who: EntityId; call: ActionCall }
	/** a call ended; `moved`: what it moved between bags, by islander (an instant action's, or a
	 * timed one's at its finish; absent when nothing moved) */
	| { kind: 'outcome'; tick: number; who: EntityId; call: ActionCall; outcome: Outcome; result: ActionResult; moved?: Record<EntityId, Items> } );

/** How a place an event names was told apart when it happened: its number among those of its kind,
 * where there were several; a building that was still a site. */
export interface PlaceName { kind: string; n?: number; site?: true }

/** The buildings and marked resources an event names, by id, as they were told apart when it
 * happened (senses.ts `namesOf`), so a sentence of it reads the same once a second of a kind is
 * placed or a site is built; and the built building that stood nearest to where it happened, within
 * sight of it (senses.ts `landmarkOf`), named among them. An event from before landmarks were kept
 * has none, and reads without one. */
export interface Named { names?: Record<string, PlaceName>; landmark?: Landmark }

export type SimEventKind = SimEvent[ 'kind' ];

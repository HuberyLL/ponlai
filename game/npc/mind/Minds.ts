import type { ActionResult, Agent, Choosing, EntityId, InTalk, MindReason, ToolCall } from '../Perception.ts';
import type { Npc, NpcWorld, Wake } from '../World.ts';
import { distance } from './distance.ts';
import type { NpcEvent } from './events.ts';
import { growOld, plan, retoldRefusal, selfAdd, selfChange, want } from './keeping.ts';
import { checkArgs } from './schema.ts';
import type { ArgsOf } from './schema.ts';
import { perceiveEvent } from './senses.ts';
import { EARSHOT, newSpeech, speak, stepSpeech, writeAsPlayer } from './Speech.ts';
import type { SpeechState } from './Speech.ts';
import { Talks } from './Talks.ts';
import type { MindTool } from './Tool.ts';

// The minds of a world's NPCs: who is asked what and when, and what comes of each answer.
//
// The world (World.ts) keeps the bodies and the rules, hands every event over (`happened`) and calls
// `step` once a tick. The agent (Perception.ts Agent; brain/Brain.ts is the real one) answers, at
// once or late: a slow one never holds up a tick, and its answer is acted on when it comes, through
// one entrance (`act` for the mind's tools, the world's `choose` for the body). An answer is
// outside input: what cannot be used changes nothing, and it is asked again later.
//
// A refused call is kept with its tool alone, never with the arguments it was refused for, so
// nothing unchecked reaches what is remembered or saved.

/** how long an agent that gave no answer to be used is left before it is asked again (the world's
 * seconds), and the most that grows to for a mind that keeps failing (first values) */
const ASK_AGAIN = 60, ASK_AGAIN_MOST = 3600;

/** The mind's tools; a talk has two more of its own (Talks.ts). */
export const TOOLS: ReadonlyMap<string, MindTool> = new Map( [ [ 'speak', speak ], [ 'plan', plan ], [ 'self_add', selfAdd ], [ 'self_change', selfChange ], [ 'want', want ] ] as unknown as [ string, MindTool ][] );

// why an answer of the mind is as good as none
const notCalls = ( answer: unknown ): string | null => Array.isArray( answer ) ? null : 'an answer is a list of tool calls';

type Line = 'choice' | 'mind' | 'retell' | 'talk';

export class Minds {

	readonly world: NpcWorld;
	readonly talks: Talks;
	/** plain data, for the world to save and to hand back */
	speech: SpeechState;
	/** the seconds the player is still taken to be writing (Speech.ts TYPING_HOLD) */
	typing = 0;
	/** the world stands still: only what the player said is answered */
	paused = false;
	/** null: nobody decides anything */
	agent: Agent | null = null;
	/** the questions in flight, each with the agent it was put to: one put to an agent since
	 * replaced counts no more */
	private readonly flights: Readonly<Record<Line, Map<EntityId, Agent>>> = { choice: new Map(), mind: new Map(), retell: new Map(), talk: new Map() };

	constructor( world: NpcWorld, speech: SpeechState = newSpeech() ) {

		this.world = world;
		this.speech = speech;
		this.talks = new Talks( this );

	}

	npc( id: EntityId ): Npc | undefined {

		return this.world.npcs().find( ( v ) => v.id === id );

	}

	/** An event, the world's or the minds' own: it reaches those who perceive it, then whoever
	 * listens. */
	happened( e: NpcEvent ): void {

		perceiveEvent( this.world, e, ! this.agent?.retell );
		this.world.told?.( e );

	}

	/** The player speaks to NPCs (ids) or to everyone, wherever they are; without words, a nudge.
	 * Null when the words are held until the player is quiet, else why not. */
	playerSays( to: readonly EntityId[] | 'all', words?: string ): string | null {

		return writeAsPlayer( this, to, words );

	}

	/** Once a tick, and for each frame while the world is `paused` with the seconds it stands for:
	 * the player's words, then every question that is to be put now. */
	step( seconds = 1, paused = false ): void {

		this.paused = paused;
		stepSpeech( this, seconds );
		this.wakeMinds();
		if ( ! paused ) this.wakeBodies();

	}

	thinking( id: EntityId ): boolean {

		return this.agent !== null && this.flights.mind.get( id ) === this.agent;

	}

	/** Whether an NPC's mind is thinking, or waiting for its turn to; one waiting to be asked again
	 * after it failed is not. */
	minds( v: Npc ): boolean {

		return this.thinking( v.id ) || ( v.wake.mind.length + v.wake.thinking.length > 0 && this.world.tick >= v.wake.mindAfter && this.agent?.think !== undefined );

	}

	/** An NPC's mind is to think, for `why`: it waits for its turn (`waiting`), from `since` unless
	 * it waits already. */
	callMind( v: Npc, why: MindReason, since = this.world.tick ): void {

		if ( v.wake.mind.length === 0 ) v.wake.since = since;
		if ( ! v.wake.mind.includes( why ) ) v.wake.mind.push( why );

	}

	/** The minds that are waiting for their turn to think, in the order they will have it: those
	 * the player spoke to first, then the one that has waited longer. */
	waiting(): Npc[] {

		const later = ( v: Npc ) => v.wake.mind.includes( 'spoken-to' ) ? 0 : 1;
		return this.world.npcs().filter( ( v ) => ! this.thinking( v.id ) && ! this.talks.has( v.id ) && this.minds( v ) && this.world.isAware( v ) ).sort( ( a, b ) => later( a ) - later( b ) || a.wake.since - b.wake.since );

	}

	// The talks' questions first, then those of the minds that think by themselves. Of these, one at
	// a time thinks among NPCs who hear each other, where they stand now, so the next hears what the
	// one before said. One who fell asleep waiting leaves the queue: what it was to think over stays
	// among what happened, and its body decides once it wakes
	private wakeMinds(): void {

		for ( const v of this.world.npcs() ) if ( v.wake.mind.length > 0 && ! this.world.isAware( v ) ) v.wake.mind = [];
		this.talks.step();
		const busy = this.world.npcs().filter( ( v ) => this.thinking( v.id ) );
		for ( const v of this.waiting() ) {

			if ( busy.some( ( o ) => distance( o.pos, v.pos ) <= EARSHOT ) ) continue;
			this.think( v.id );
			if ( this.thinking( v.id ) ) busy.push( v );

		}

	}

	// What to do next, when something happened that has a body decide (senses.ts) or it has nothing
	// under way. One whose mind waits for the player's words alone, or to be asked again after it
	// failed, decides as ever, by the plan it has. A question written as put but not in flight is one
	// a loaded game takes up again. A body moved from outside is asked once that is over
	private wakeBodies(): void {

		const { tick } = this.world;
		if ( this.agent ) for ( const v of this.world.npcs() ) {

			const { due, asked, after } = v.wake, { idle, atWork } = this.world.bodyOf( v );
			// (a body whose mind thinks decides nothing new: it goes on, or waits where it is)
			if ( this.thinking( v.id ) || this.talks.has( v.id ) ) continue;
			// (the reasons of a thought that was in flight when the game was saved are still in `thinking`)
			const waits = this.minds( v ) && [ ...v.wake.mind, ...v.wake.thinking ].includes( 'think' );
			if ( ( due || asked || ( idle && ! atWork && ! waits ) ) && ( idle || atWork ) && tick >= after ) this.ask( v.id );

		}

	}

	/** Calls of the mind's tools for an NPC, checked and run one by one, in order. */
	act( who: EntityId, calls: unknown ): ActionResult[] {

		const refuse = ( tool: string, reason: string ): ActionResult => {

			const result: ActionResult = { ok: false, reason };
			this.happened( { kind: 'outcome', tick: this.world.tick, who, call: { tool }, outcome: 'refused', result } );
			return result;

		};
		if ( ! Array.isArray( calls ) ) return [ refuse( '', notCalls( calls )! ) ];
		// (Array.from: a gap is a call that names no tool)
		return Array.from( calls, ( given: unknown ) => {

			const { tool: name, args }: { tool?: unknown; args?: unknown } = typeof given === 'object' && given !== null ? given : {};
			if ( typeof name !== 'string' || name === '' ) return refuse( '', 'a call names its tool' );
			const tool = TOOLS.get( name ), npc = this.npc( who );
			if ( ! tool ) return refuse( name, `there is no tool called ${ name }` );
			if ( ! npc ) return refuse( name, `${ who } is not here` );
			const checked = checkArgs( name, tool.args, args );
			if ( ! checked.ok ) return refuse( name, checked.reason );
			const result = tool.run( this, npc, checked.args as ArgsOf<typeof tool.args> );
			return result.ok ? result : refuse( name, result.reason );

		} );

	}

	/** Ask the agent what an NPC does now. The body goes on with what it is doing until the answer
	 * comes. An answer that cannot be used, and none, has it asked again in ASK_AGAIN seconds.
	 * Resolves to the choice's result (null when nothing was chosen); null when there is no agent,
	 * no such NPC, or the question is in flight for it. */
	ask( id: EntityId ): Promise<ActionResult | null> | null {

		const v = this.npc( id ), { agent } = this;
		if ( ! v || ! agent || this.flights.choice.get( id ) === agent ) return null;
		v.wake.asked = true;
		const again = () => {

			v.wake.due = true;
			v.wake.after = this.world.tick + ASK_AGAIN;

		};
		return this.question<Choosing, ActionResult | null>( agent, 'choice', id, () => {

			v.wake.due = false;
			return agent.choose( this.world.perceive( v ), id );

		}, ( answer: unknown ) => {

			const { id: chosen, mind } = ( typeof answer === 'object' && answer !== null ? answer : {} ) as Choosing;
			v.wake.asked = false;
			// (an answer that lands while the mind thinks or is in a talk, begun since it was asked, is
			// dropped: the body decides again when the mind comes back, from what it then holds)
			if ( ! this.npc( id ) || this.thinking( id ) || this.talks.has( id ) ) return null;
			const result = chosen === undefined ? null : typeof chosen === 'string' ? this.world.choose( v, chosen ) : { ok: false as const, reason: 'a choice is an id' };
			// (a body that chose to think waits for its turn, going on with what it had in hand; one
			// asleep, woken by something that had it decide, wakes up to think)
			if ( mind === 'think' && agent.think ) {

				if ( ! this.world.isAware( v ) ) this.world.wakeUp( v );
				this.callMind( v, 'think' );
				// (a mind waiting to be asked again after it failed: the body is asked again meanwhile)
				if ( this.world.tick < v.wake.mindAfter ) again();
				return result;

			}
			if ( result ? ! result.ok : ! this.world.bodyOf( v ).atWork ) again();
			return result;

		}, () => {

			v.wake.asked = false;
			again();
			return null;

		} );

	}

	/** Ask an NPC's mind, told why. A question that failed is put again later (`backOff`); only the
	 * first failure of a run is an event, so a mind that keeps failing does not fill what the NPC
	 * remembers. Resolves to its calls' results; null when there is no mind to ask, or it is in
	 * flight. */
	think( id: EntityId ): Promise<ActionResult[] | null> | null {

		const v = this.npc( id ), { agent } = this;
		if ( ! v || ! agent?.think || this.flights.mind.get( id ) === agent ) return null;
		const { wake } = v, why = [ ...new Set( [ ...wake.thinking, ...wake.mind ] ) ], { since } = wake;
		wake.thinking = why;
		wake.mind = [];
		const said = this.speech.count, read = v.recent.at( - 1 );
		// (what reached it since the question was put, which it has not read: all it holds, where the
		// last it read has been forgotten meanwhile)
		const unread = () => v.recent.length - 1 - v.recent.lastIndexOf( read! );
		return this.question<ToolCall[], ActionResult[]>( agent, 'mind', id, () => agent.think!( this.world.perceive( v ), id, why ), ( calls ) => {

			const { tick } = this.world;
			// (words said to it since it began, by an NPC or the player: what it thought goes, and it
			// thinks again with them, where it stood in the queue; words it only overheard void nothing)
			if ( v.recent.some( ( { event: e } ) => e.kind === 'said' && e.n > said && e.who !== id && e.heard.includes( id ) && e.to.includes( id ) ) ) {

				wake.mind = [ ...new Set( [ ...why, ...wake.mind ] ) ];
				wake.thinking = [];
				wake.since = since;
				this.happened( { kind: 'voided', tick, who: id } );
				return [];

			}
			wake.thinking = [];
			wake.failures = 0;
			// (that it thought is something it remembers, whatever came of it: else it would want to again)
			if ( this.npc( id ) ) this.happened( { kind: 'thought', tick, who: id, unread: unread() } );
			const results = this.act( id, calls );
			this.retell( id );
			return results;

		}, () => {

			// (what the body asked for is dropped, and that the mind came back empty is told: the body
			// goes on as it meant to; the player's words wait to be thought over again)
			wake.mind = [ ...new Set( [ ...why.filter( ( w ) => w === 'spoken-to' ), ...wake.mind ] ) ];
			wake.thinking = [];
			wake.since = since;
			if ( this.backOff( wake ) === 0 && this.npc( id ) ) this.happened( { kind: 'thought', tick: this.world.tick, who: id, unread: unread(), failed: true } );
			return [];

		}, notCalls );

	}

	/** Ask an NPC's mind what it does in a talk (Talks.ts), whose rules act on the answer: a list of
	 * calls, or null: one that gave no answer said nothing. What the mind was called for is being
	 * asked, as in a thought, until the talk settles it (`settle`). */
	askInTalk( v: Npc, agent: Agent, talk: InTalk, answered: ( calls: ToolCall[] | null ) => void ): void {

		v.wake.thinking = [ ...new Set( [ ...v.wake.thinking, ...v.wake.mind ] ) ];
		v.wake.mind = [];
		this.question<ToolCall[], void>( agent, 'talk', v.id, () => agent.talk!( this.world.perceive( v ), v.id, talk ), answered, () => {

			this.backOff( v.wake );
			answered( null );

		}, notCalls );

	}

	/** What a mind was called for when it was last asked in a talk: answered with what it did there,
	 * so it is not asked by itself for the same; or, where it gave no answer or the answer is void,
	 * still to be answered. */
	settle( id: EntityId, answered: boolean ): void {

		const wake = this.npc( id )?.wake;
		if ( ! wake ) return;
		if ( answered ) wake.failures = wake.mindAfter = 0;
		else wake.mind = [ ...new Set( [ ...wake.thinking, ...wake.mind ] ) ];
		wake.thinking = [];

	}

	// a mind that gave no answer is asked again later, twice as long after each failure in a row; how
	// many there were before this one
	private backOff( wake: Wake ): number {

		wake.mindAfter = this.world.tick + Math.min( ASK_AGAIN * ( 1 << Math.min( wake.failures, 8 ) ), ASK_AGAIN_MOST );
		return wake.failures ++;

	}

	/** Once an NPC has thought, or is out of a talk: the oldest of what it remembers is told again
	 * where that is full (keeping.ts), a question of its own that neither its body nor its mind
	 * waits for. What happens meanwhile is remembered after what grew old. One that cannot be used
	 * changes nothing, and it is asked again at the first thought or talk after ASK_AGAIN_MOST.
	 * Resolves to whether it was told; null when nothing is to be told, or it is in flight. */
	retell( id: EntityId ): Promise<boolean | null> | null {

		const v = this.npc( id ), { agent } = this;
		if ( ! v || ! agent?.retell || this.flights.retell.get( id ) === agent || this.world.tick < v.wake.retellAfter ) return null;
		const old = agent.retell( this.world.perceive( v ), id );
		if ( ! old ) return null;
		// (up to the last thing that was read, wherever it is among what it remembers by then)
		const last = v.recent[ old.through - 1 ];
		return this.question<string, boolean>( agent, 'retell', id, () => old.text, ( text ) => {

			if ( ! this.npc( id ) ) return false;
			growOld( this, v, v.recent.indexOf( last ) + 1, { text, from: old.from, to: old.to } );
			return true;

		}, () => {

			v.wake.retellAfter = this.world.tick + ASK_AGAIN_MOST;
			return false;

		}, ( text ) => retoldRefusal( this.world.language, text ) );

	}

	// a question put to an agent, its answer acted on when it comes; `unusable`: why an answer is as
	// good as none, so what was asked for stands
	private question<A, R>( agent: Agent, line: Line, id: EntityId, pose: () => A | Promise<A>, answered: ( answer: A ) => R, failed: () => R, unusable: ( answer: unknown ) => string | null = () => null ): Promise<R | null> {

		const flight = this.flights[ line ];
		const none = ( error: unknown ) => {

			this.happened( { kind: 'unanswered', tick: this.world.tick, who: id, line, reason: error instanceof Error ? error.message : String( error ) } );
			return failed();

		};
		const act = ( answer: A ) => {

			const wrong = unusable( answer );
			return wrong ? none( new Error( wrong ) ) : answered( answer );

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

}

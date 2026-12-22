import type { Agent, Choosing, Perception, Retelling, ToolCall } from '../sim/agent.ts';
import { isTalkedOut } from '../sim/talk.ts';
import type { InTalk } from '../sim/talk.ts';
import type { EntityId, MindReason } from '../sim/types.ts';
import { JEV } from './Jev.ts';
import type { Decide, Decided, DecideRequest } from './Jev.ts';
import { ModelError } from './ModelError.ts';
import { MODELS, defaultChoice } from './Waking.ts';
import type { Write, WriteRequest, Written } from './Waking.ts';
import { GO_ON, THINK } from './Reading.ts';

// An islander's body and brain: a decision model that picks each action, a language model that thinks.
//
// The islanders' Agent (sim/agent.ts), of two models (the design: the body and the brain):
//
// - The body is the decision model (Jev.ts). At each decision (the rules say when: sim/senses.ts)
//   it is asked one question: which of the actions it can do now (sim/activities.ts), going on with
//   the one in hand where there is one, or thinking. It writes no words. Thinking is one of its
//   options like any other, and the question says what it is for: words someone said that want an
//   answer, or something today's plan does not cover; and that one who has just thought, with
//   nothing new since, need not again (Reading.ts, `ask.next`). The rules never choose for it and
//   weigh no option above another.
// - The brain is the language model (Models.ts; each islander's own: types.ts Mind `model`, else
//   the one the player chose for the island (BrainOptions `model`), else the game's own (Waking.ts `defaultChoice`)).
//   It thinks when the body chooses to, when the player speaks to the islander (sim/chat.ts), or
//   when a talk is over (below; it then has every tool but the one to speak with),
//   and answers with calls of its tools: speak, write today's plan, add or change a sentence of how
//   it sees itself, write its dream; several, or none. It never moves the body: what it means the
//   body to do it writes in the plan, which the body reads at every decision.
// - In a talk (sim/talk.ts) the language model is asked at each beat, with three tools: to say a line,
//   to say nothing for now, to stop talking and go. It reads all it reads to think, as things were
//   when the talk came to it, and after that the talk so far and what else happened meanwhile, a line
//   each: at each beat what it read at the one before (kept here, `talks`), word for word, with the
//   new lines after it, so a vendor finds all but those kept.
// - Once the islander remembers all it can, the same language model is asked, by itself, to tell the
//   oldest of it again (sim/mind.ts, Reading.ts `retell`): it reads that, who it is and how it sees
//   itself, nothing of the moment, and has one tool. What it writes takes the place of what it read.
//
// What the models read is all in the catalogues, put together by a Reading (Reading.ts), in the
// islanders' own language. The models themselves come in as two functions over plain data, so the
// keys and the network stay outside (a tool's clients, the page's that asks the development server:
// Remote.ts, a recording), and this module runs in a page as in node.
//
// A failed question fails (the rules then go on: Sim.ts), but not at once: it is held back for a
// wait that doubles with each failure in a row of that model, up to LONGEST_WAIT, so a vendor out of
// breath is not asked without end. One that no waiting mends (ModelError `permanent`) fails at once.

/** the longest a failure is held back (ms) */
const LONGEST_WAIT = 30_000;

/** What the brain read at a beat of a talk, and the strangers told of there so far. */
export interface TalkPage { request: Omit<WriteRequest, 'model'>; met: string[] }

/** What the models are given to read, and what their answers mean (Reading.ts). */
export interface Reading {
	/** the body's question, and its options' names with their ids (an action's, GO_ON or THINK) */
	decide( p: Perception ): { request: DecideRequest; ids: ReadonlyMap<string, string> };
	/** everything the brain reads, and its tools, in the words of the model asked (a few of a tool's
	 * may be its vendor's own; without a model, the words of all); `talked`: a talk is over, and
	 * there is no tool to speak with (sim/talk.ts) */
	write( p: Perception, model?: string, talked?: boolean ): Omit<WriteRequest, 'model'>;
	/** the oldest of what it remembers, to be told again (sim/agent.ts Retelling), what the brain reads
	 * for it, and the text among the calls it made; null while its memory is not full */
	retell( p: Perception ): Omit<Retelling, 'text'> & { request: Omit<WriteRequest, 'model'>; told( calls: Written[ 'calls' ] ): unknown } | null;
	/** what the brain reads at a beat of a talk (sim/talk.ts) and its tools there: at the first (no
	 * `before`) all it reads to think, the last `since` things that happened being the talk's; at each
	 * later one what it read `before`, word for word, and after it the `since` things that came since */
	talk( p: Perception, since: number, model?: string, before?: TalkPage ): TalkPage;
	/** the calls the brain made, as the game's (sim/agent.ts TOOLS), or a talk's (sim/agent.ts Agent
	 * `talk`); a call of a tool it was not offered is left out */
	calls( p: Perception, calls: Written[ 'calls' ], inTalk?: boolean ): ToolCall[];
}

/** What a question was put as, what came back word for word, what it took and, where the client
 * knows, what it cost (US dollars). */
export interface Told { model: string; read: DecideRequest | Omit<WriteRequest, 'model'>; said: Pick<Decided, 'choices' | 'nouls'> | Pick<Written, 'calls' | 'text'>; usage: Decided[ 'usage' ] | Written[ 'usage' ]; dollars?: number }

export interface BrainOptions {
	decide: Decide;
	write: Write;
	reading: Reading;
	/** the language model of an islander who has none of their own (types.ts Mind `model`), read at
	 * each thought: the one the player chose for the island; the game's own without it */
	model?(): string;
	/** told of every answer as it comes, before it is acted on (for a recording) */
	asked?( who: EntityId, line: 'choice' | 'mind' | 'retell' | 'talk', told: Told ): void;
}

export class Brain implements Agent {

	// the failures in a row of each model
	private readonly failures = new Map<string, number>();
	private readonly options: BrainOptions;
	// what each islander last read in the talk it is in, or was in last
	private readonly talks = new Map<EntityId, TalkPage>();

	constructor( options: BrainOptions ) {

		this.options = options;

	}

	async choose( p: Perception, who: EntityId ): Promise<Choosing> {

		const { request, ids } = this.options.reading.decide( p );
		const { choices, nouls, usage, dollars } = await this.ask( JEV, () => this.options.decide( request ) );
		this.options.asked?.( who, 'choice', { model: JEV, read: request, said: { choices, nouls }, usage, ...dollars !== undefined && { dollars } } );
		const { choice } = choices.next, id = ids.get( choice );
		return id === THINK ? { mind: 'think' } : id === GO_ON || id === undefined ? {} : { id };

	}

	async think( p: Perception, who: EntityId, why: readonly MindReason[] = [ 'think' ] ): Promise<ToolCall[]> {

		const model = this.modelOf( p );
		return this.options.reading.calls( p, await this.write( model, who, 'mind', this.options.reading.write( p, model, isTalkedOut( why ) ) ) );

	}

	async talk( p: Perception, who: EntityId, { first, since }: InTalk ): Promise<ToolCall[]> {

		const model = this.modelOf( p ), { reading } = this.options, page = reading.talk( p, since, model, first ? undefined : this.talks.get( who ) );
		this.talks.set( who, page );
		return reading.calls( p, await this.write( model, who, 'talk', page.request ), true );

	}

	retell( p: Perception, who: EntityId ): Retelling | null {

		const old = this.options.reading.retell( p );
		if ( ! old ) return null;
		const { request, told, ...grown } = old;
		// (what is no text the rules refuse: sim/mind.ts)
		return { ...grown, text: this.write( this.modelOf( p ), who, 'retell', request ).then( ( calls ) => told( calls ) as string ) };

	}

	// the language model an islander thinks with
	private modelOf( p: Perception ): string {

		return p.mind.model || this.options.model?.() || MODELS[ defaultChoice() ];

	}

	// what an islander's language model calls, of what it is given to read
	private async write( model: string, who: EntityId, line: 'mind' | 'retell' | 'talk', read: Omit<WriteRequest, 'model'> ): Promise<Written[ 'calls' ]> {

		const { calls, text, usage, dollars } = await this.ask( model, () => this.options.write( { model, ...read } ) );
		this.options.asked?.( who, line, { model, read, said: { calls, text }, usage, ...dollars !== undefined && { dollars } } );
		return calls;

	}

	// a model's answer, or its failure after the wait it calls for
	private async ask<A>( model: string, put: () => Promise<A> ): Promise<A> {

		try {

			const answer = await put();
			this.failures.delete( model );
			return answer;

		} catch ( error ) {

			const failed = ModelError.of( model, error ), n = ( this.failures.get( model ) ?? 0 ) + 1;
			this.failures.set( model, n );
			if ( ! failed.permanent ) await new Promise( ( resolve ) => setTimeout( resolve, Math.min( LONGEST_WAIT, 1000 * 2 ** n ) ) );
			throw failed;

		}

	}

}

import type { Agent, Choosing, Perception, Retelling, ToolCall } from '../sim/agent.ts';
import type { InTalk } from '../sim/talk.ts';
import type { EntityId } from '../sim/types.ts';
import { JEV } from './Jev.ts';
import type { Decide, Decided, DecideRequest } from './Jev.ts';
import { ModelError } from './ModelError.ts';
import { MODELS, defaultChoice } from './Waking.ts';
import type { Write, WriteRequest, Written } from './Waking.ts';
import { GO_ON, THINK } from './Reading.ts';
import type { OwnPages } from './Reading.ts';

// An islander's body and brain: a decision model that picks each action, a language model that thinks.
//
// - The body is the decision model (Jev.ts). At each decision (the rules say when: sim/senses.ts)
//   it is asked one question: which of the actions it can do now, going on with the one in hand, or
//   thinking. Thinking is one of its options like any other: the rules never choose for it and
//   weigh no option above another.
// - The brain is the language model (Models.ts). It thinks when the body chooses to, or when the
//   player speaks to the islander, and answers with calls of its tools, several or none. It never
//   moves the body: what it means the body to do it writes in the plan, which the body reads at
//   every decision.
// - In a talk (sim/talk.ts) the language model is asked at each beat, with the tools it thinks with
//   and two more: to say nothing for now, and to stop talking and go. At each beat it reads what it
//   read at the one before (kept here, `talks`), word for word, with what is new after it, so a
//   vendor finds all but that kept.
// - Once the islander remembers all it can, the same language model is asked, by itself, to tell
//   the oldest of it again (sim/mind.ts); what it writes takes the place of what it read.
//
// The models come in as two functions over plain data, so the keys and the network stay outside and
// this module runs in a page as in node.

/** the longest a failure is held back (ms). A failure is held back for a wait that doubles with
 * each one in a row of that model, so a vendor out of breath is not asked without end; one that no
 * waiting mends fails at once */
const LONGEST_WAIT = 30_000;

/** What the brain read at a beat of a talk, the strangers told of there so far (their ids), and
 * what its own writing was as it was last read there. */
export interface TalkPage { request: Omit<WriteRequest, 'model'>; met: string[]; own: OwnPages }

/** What the models are given to read, and what their answers mean (Reading.ts). */
export interface Reading {
	/** the body's question, and its options' names with their ids (an action's, GO_ON or THINK) */
	decide( p: Perception ): { request: DecideRequest; ids: ReadonlyMap<string, string> };
	/** everything the brain reads, and its tools, in the words of the model asked (a few of a
	 * tool's may be its vendor's own; without a model, the words of all) */
	write( p: Perception, model?: string ): Omit<WriteRequest, 'model'>;
	/** the oldest of what it remembers, to be told again, what the brain reads for it, and the text
	 * among the calls it made; null while its memory is not full */
	retell( p: Perception ): Omit<Retelling, 'text'> & { request: Omit<WriteRequest, 'model'>; told( calls: Written[ 'calls' ] ): unknown } | null;
	/** what the brain reads at a beat of a talk and its tools there: at the first (no `before`) all
	 * it reads to think, the last `since` things that happened being the talk's; at each later one
	 * what it read `before`, and after it what it wrote anew and the `since` things that came
	 * since */
	talk( p: Perception, since: number, model?: string, before?: TalkPage ): TalkPage;
	/** the calls the brain made, as the game's (sim/agent.ts TOOLS) or a talk's; a call of a tool
	 * it was not offered is left out */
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
	 * each thought: the one the player chose for the island; without it, the game's own (Waking.ts
	 * `defaultChoice`) */
	model?(): string;
	/** told of every answer as it comes, before it is acted on (for a recording) */
	asked?( who: EntityId, line: 'choice' | 'mind' | 'retell' | 'talk', told: Told ): void;
}

export class Brain implements Agent {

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

	async think( p: Perception, who: EntityId ): Promise<ToolCall[]> {

		const model = this.modelOf( p );
		return this.options.reading.calls( p, await this.write( model, who, 'mind', this.options.reading.write( p, model ) ) );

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
		// what is no text the rules refuse (sim/mind.ts)
		return { ...grown, text: this.write( this.modelOf( p ), who, 'retell', request ).then( ( calls ) => told( calls ) as string ) };

	}

	private modelOf( p: Perception ): string {

		return p.mind.model || this.options.model?.() || MODELS[ defaultChoice() ];

	}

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

import type { Agent, Choosing, Perception, ToolCall } from '../sim/agent.ts';
import type { EntityId, MindReason } from '../sim/types.ts';
import { JEV } from './Jev.ts';
import type { Decide, Decided, DecideRequest } from './Jev.ts';
import { ModelError } from './ModelError.ts';
import { DEFAULT_MODEL } from './Waking.ts';
import type { Write, WriteRequest, Written } from './Waking.ts';
import { GO_ON, THINK } from './Reading.ts';

// An islander's body and brain: a decision model that picks each action, a language model that thinks.
//
// The islanders' Agent (sim/agent.ts), of two models (the design: the body and the brain):
//
// - The body is the decision model (Jev.ts). At each decision (the rules say when: sim/senses.ts)
//   it is asked one question: which of the actions it can do now (sim/activities.ts), going on with
//   the one in hand where there is one, or thinking. It writes no words. Thinking is one of its
//   options like any other, and it knows what it is for: it is told that listening, speaking and
//   deciding what to do are the brain's, and that a brain that has just thought, with
//   nothing new since, need not be asked again (Reading.ts `body.role`). The rules never choose for
//   it and weigh no option above another.
// - The brain is the language model (Models.ts; each islander's own: types.ts Mind `model`, else
//   the one the player chose for the island (BrainOptions `model`), else the game's DEFAULT_MODEL). It thinks when the body chooses to, or when the
//   player speaks to the islander (sim/chat.ts), and answers with calls of its tools: speak or
//   react to what it heard, rewrite the intent, disable or enable rows of the action
//   pool, rewrite a document, write in its diary or merge its days, write a note; or none. It never
//   moves the body: what it means the body to do it writes in the intent, which the body reads at
//   every decision.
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

/** What the models are given to read, and what their answers mean (Reading.ts). */
export interface Reading {
	/** the body's question, and its options' names with their ids (an action's, GO_ON or THINK) */
	decide( p: Perception ): { request: DecideRequest; ids: ReadonlyMap<string, string> };
	/** everything the brain reads, and its tools */
	write( p: Perception, why: readonly MindReason[] ): Omit<WriteRequest, 'model'>;
	/** the calls the brain made, as the game's (sim/agent.ts TOOLS) */
	calls( p: Perception, calls: Written[ 'calls' ] ): ToolCall[];
}

/** What a question was put as, what came back word for word, what it took and, where the client
 * knows, what it cost (US dollars). */
export interface Told { model: string; read: DecideRequest | Omit<WriteRequest, 'model'>; said: Pick<Decided, 'choices' | 'nouls'> | Pick<Written, 'calls' | 'text'>; usage: Decided[ 'usage' ] | Written[ 'usage' ]; dollars?: number }

export interface BrainOptions {
	decide: Decide;
	write: Write;
	reading: Reading;
	/** the language model of an islander who has none of their own (types.ts Mind `model`), read at
	 * each thought: the one the player chose for the island; DEFAULT_MODEL without it */
	model?(): string;
	/** told of every answer as it comes, before it is acted on (for a recording) */
	asked?( who: EntityId, line: 'choice' | 'mind', told: Told ): void;
}

export class Brain implements Agent {

	// the failures in a row of each model
	private readonly failures = new Map<string, number>();
	private readonly options: BrainOptions;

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

	async think( p: Perception, who: EntityId, why: readonly MindReason[] ): Promise<ToolCall[]> {

		const model = p.mind.model || this.options.model?.() || DEFAULT_MODEL, read = this.options.reading.write( p, why );
		const { calls, text, usage, dollars } = await this.ask( model, () => this.options.write( { model, ...read } ) );
		this.options.asked?.( who, 'mind', { model, read, said: { calls, text }, usage, ...dollars !== undefined && { dollars } } );
		return this.options.reading.calls( p, calls );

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

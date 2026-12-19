import { atHand, isRest } from '../sim/activities.ts';
import type { Choice } from '../sim/activities.ts';
import type { Agent, Choosing, Perception, ToolCall } from '../sim/agent.ts';
import type { EntityId, MindReason } from '../sim/types.ts';
import { JEV } from './Jev.ts';
import type { Decide, Decided, DecideRequest } from './Jev.ts';
import { ModelError } from './ModelError.ts';
import type { Write, WriteRequest, Written } from './Models.ts';

// The islanders' brain: a decision model for what the body does, a language model for the mind.
//
// The islanders' brain, an Agent (sim/agent.ts) of two models:
//
// - The decision model (Jev.ts) is asked in one request of up to three questions that do not know
//   of each other: about the body, whether there is something to say to someone, and whether there
//   is something to think over. It writes no words.
// - The language model (Models.ts; each islander's own: types.ts Mind `model`) is the mind: it
//   says something, rewrites the plan or a document, or does nothing. It never moves the body.
//
// What is asked about the body:
//
// - At something, only whether to put it down, as a likelihood: from PUT_DOWN on he does, and is
//   asked what to do instead in a request of its own; below it he goes on. With nothing else there
//   is to do but rest, he is not asked. So work in hand has its own weight, and no list is gone
//   through afresh at every word he hears.
// - At nothing, or resting, which thing on the list; with one thing on it, that, unasked.
//
// What to do is theirs to choose, so nothing here prefers one thing to another: the list and its
// order are the rules', from the plan (sim/activities.ts). The two wishes are likelihoods, and from
// YES one is a yes. With both, the likelier goes. With words of the player's still to be read
// neither counts: the rules have the mind asked for those already (sim/senses.ts), and a wish that
// is an answer to them would have it answer twice.
//
// What the models read is all in the catalogues, put together by a Reading (Reading.ts), in the
// islanders' own language. The models themselves come in as two functions over plain data, so the
// keys and the network stay outside (a tool's clients, a server's, a recording), and this module
// runs in a page as in node.
//
// A failed question fails (the rules put it again with what is perceived then: Sim.ts), but not at
// once: it is held back for a wait that doubles with each failure in a row of that model, up to
// LONGEST_WAIT, so a vendor out of breath is not asked without end. One that no waiting mends
// (ModelError `permanent`) fails at once.

/** the likelihood from which a wish is one (the decision model's documentation starts at it) */
export const YES = 0.7;
/** the likelihood from which what is at hand is put down (read off recorded moments: first value) */
export const PUT_DOWN = 0.6;
/** the longest a failure is held back (ms) */
const LONGEST_WAIT = 30_000;

/** What the models are given to read, and what their answers mean (Reading.ts). */
export interface Reading {
	/** what is asked of the body, if anything (which of a list to do, or whether to put down what is at
	 * hand), and `wishes`, the two of the mind; the options' names with their ids */
	decide( p: Perception, ask: { next?: readonly Choice[]; drop?: boolean; wishes?: boolean } ): { request: DecideRequest; ids: ReadonlyMap<string, string> };
	/** everything the mind reads, and its tools */
	write( p: Perception, why: readonly MindReason[] ): Omit<WriteRequest, 'model'>;
	/** the calls the mind made, as the game's (sim/agent.ts TOOLS) */
	calls( p: Perception, calls: Written[ 'calls' ] ): ToolCall[];
}

/** What a question was put as, what came back word for word and what it took. */
export interface Told { model: string; read: DecideRequest | Omit<WriteRequest, 'model'>; said: Pick<Decided, 'choices' | 'nouls'> | Pick<Written, 'calls' | 'text'>; usage: Decided[ 'usage' ] | Written[ 'usage' ];
	/** a second question that the answer to the first led to */
	then?: Pick<Told, 'read' | 'said'> }

export interface BrainOptions {
	decide: Decide;
	write: Write;
	reading: Reading;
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

		const { reading } = this.options, at = atHand( p.can );
		const ask = at === undefined ? p.can.length > 1 ? { next: p.can } : {} : p.can.some( ( c ) => c !== at && ! isRest( c ) ) ? { drop: true } : {};
		const first = reading.decide( p, { ...ask, wishes: true } );
		const { choices, nouls, usage } = await this.ask( JEV, () => this.options.decide( first.request ) );
		const told: Told = { model: JEV, read: first.request, said: { choices, nouls }, usage };
		const answer: Choosing = {};
		let id = at === undefined && p.can.length === 1 ? p.can[ 0 ].id : choices.next && first.ids.get( choices.next.choice );
		if ( nouls.drop >= PUT_DOWN ) {

			const second = reading.decide( p, { next: p.can } ), { choices: then, nouls: none, usage: more } = await this.ask( JEV, () => this.options.decide( second.request ) );
			id = second.ids.get( then.next.choice );
			told.then = { read: second.request, said: { choices: then, nouls: none } };
			told.usage = { input: usage.input + more.input, output: usage.output + more.output };

		}
		this.options.asked?.( who, 'choice', told );
		if ( id !== undefined ) answer.id = id;
		const { speak, think } = nouls;
		if ( Math.max( speak, think ) >= YES && ! p.recent.some( ( r ) => r.unread ) ) answer.mind = speak >= think ? 'speak' : 'think';
		return answer;

	}

	async think( p: Perception, who: EntityId, why: readonly MindReason[] ): Promise<ToolCall[]> {

		const { model } = p.mind, read = this.options.reading.write( p, why );
		const { calls, text, usage } = await this.ask( model, () => this.options.write( { model, ...read } ) );
		this.options.asked?.( who, 'mind', { model, read, said: { calls, text }, usage } );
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

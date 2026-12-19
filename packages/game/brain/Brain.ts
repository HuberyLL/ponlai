import { isNamed } from '../sim/activities.ts';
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
// - The decision model (Jev.ts) is asked what to do now, in one request of three questions that do
//   not know of each other: which thing on the list, whether there is something to say to someone,
//   whether there is something to think over. It writes no words.
// - The language model (Models.ts; each islander's own: types.ts Mind `model`) is the mind: it
//   says something, rewrites the plan or a document, or does nothing. It never moves the body.
//
// What to do is theirs to choose, so nothing here prefers one thing to another:
//
// - The list comes from the rules, what the plan sets aside gone and what it puts first in front
//   (sim/activities.ts). A decision model leans to what it reads first, so the rest is put in an
//   order drawn anew for each moment (`shuffled`): an order that says nothing.
// - The two wishes are likelihoods, and from YES one is a yes. With both, the likelier goes. With
//   words of the player's still to be read neither counts: the rules have the mind asked for those
//   already (sim/senses.ts), and a wish that is an answer to them would have it answer twice.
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
/** the longest a failure is held back (ms) */
const LONGEST_WAIT = 30_000;

/** What the models are given to read, and what their answers mean (Reading.ts). */
export interface Reading {
	/** the three questions, the list in the order given; the options' names with their ids */
	decide( p: Perception, list: readonly Choice[] ): { request: DecideRequest; ids: ReadonlyMap<string, string> };
	/** everything the mind reads, and its tools */
	write( p: Perception, why: readonly MindReason[] ): Omit<WriteRequest, 'model'>;
	/** the calls the mind made, as the game's (sim/agent.ts TOOLS) */
	calls( p: Perception, calls: Written[ 'calls' ] ): ToolCall[];
}

/** What a question was put as, what came back word for word and what it took. */
export interface Told { model: string; read: DecideRequest | Omit<WriteRequest, 'model'>; said: Pick<Decided, 'choices' | 'nouls'> | Pick<Written, 'calls' | 'text'>; usage: Decided[ 'usage' ] | Written[ 'usage' ] }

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

		const { request, ids } = this.options.reading.decide( p, shuffled( p ) );
		const { choices, nouls, usage } = await this.ask( JEV, () => this.options.decide( request ) );
		this.options.asked?.( who, 'choice', { model: JEV, read: request, said: { choices, nouls }, usage } );
		const id = ids.get( choices.next.choice ), { speak, think } = nouls;
		const answer: Choosing = id === undefined ? {} : { id };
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

/** An islander's list with nothing said by its order but what their plan puts first: the rest drawn
 * anew for each moment, the same for the same islander at the same moment of the same day. */
export function shuffled( p: Perception ): Choice[] {

	const { first } = p.mind.plan, { day, hour, minute } = p.time;
	const ahead = p.can.filter( ( c ) => first.some( ( entry ) => isNamed( entry, c.id ) ) );
	const rest = p.can.filter( ( c ) => ! ahead.includes( c ) );
	const drawn = ( c: Choice ) => hash( `${ p.self.id } ${ day } ${ hour } ${ minute } ${ c.id }` );
	return [ ...ahead, ...rest.map( ( c ) => ( { c, at: drawn( c ) } ) ).sort( ( a, b ) => a.at - b.at ).map( ( { c } ) => c ) ];

}

// a text's number, 32 bits: FNV-1a (Fowler, Noll and Vo), its bits mixed once more (MurmurHash3's
// finish) so that texts that differ in a letter fall far apart
function hash( text: string ): number {

	let h = 0x811c9dc5;
	for ( let i = 0; i < text.length; i ++ ) h = Math.imul( h ^ text.charCodeAt( i ), 0x01000193 );
	h = Math.imul( h ^ ( h >>> 16 ), 0x85ebca6b );
	h = Math.imul( h ^ ( h >>> 13 ), 0xc2b2ae35 );
	return ( h ^ ( h >>> 16 ) ) >>> 0;

}

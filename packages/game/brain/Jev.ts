import { ModelError } from './ModelError.ts';

// The decision model's client: one request to Jev with its questions, answered by probabilities.
//
// Jev, TypeSafe's decision model (https://docs.typesafe.ai), reads a state and answers questions
// about it by choosing, never by writing: a choice among named options, or how likely a statement
// is to hold (a "noul", 0 to 1). One request asks several questions at once, each answered by
// itself. The AI SDK the language models go through (Models.ts) does not carry it under the name
// its key has here, so this is the small client its own documentation asks for.
//
// - The version is written out (JEV): a version's answers stay what they are, and a newer one is a
//   change made here, after the scenes are played again.
// - The network comes in from outside (`fetch`), and so does the key, which goes into the request's
//   header and nowhere else: not into an answer, an error or a trace.
// - It asks once. Whoever is asked for goes on living meanwhile, so a failed question is never
//   repeated as it was: the caller waits and asks with what is perceived then (Brain.ts).
//
// It runs where the keys are: in node (a tool, or the development server that asks for the page:
// tools/game/minds-server.mjs), never in the page, which takes only its types and JEV.

/** the version of the decision model asked */
export const JEV = 'jev-1.16.0';
const ADDRESS = 'https://api.typesafe.ai/v1/systemone';
/** how long an answer may take (ms): it comes in well under a second */
const PATIENCE = 20_000;

/** A question: one of some options, by name with what there is to add to it (null: nothing), or how likely something is. */
export type Question =
	| { type: 'choice'; instructions: string; criteria: Record<string, string | null> }
	| { type: 'noul'; instructions: string; criteria?: { true: string; false: string } };

export interface DecideRequest { state: string | Record<string, unknown>; questions: Record<string, Question> }

/** An answer by its question's name: the option chosen and each one's probability, or the likelihood. */
export interface Decided {
	choices: Record<string, { choice: string; probabilities: Record<string, number> }>;
	nouls: Record<string, number>;
	model: string;
	usage: { input: number; output: number };
	/** what it cost (US dollars), where the client knows the price (the development server's:
	 * tools/game/model-prices.mjs) */
	dollars?: number;
}

export type Decide = ( request: DecideRequest ) => Promise<Decided>;

/** A client of the decision model, given the network and the key. */
export function jev( { key, fetch }: { key: string; fetch: typeof globalThis.fetch } ): Decide {

	return async ( { state, questions } ) => {

		let response: Response, body: Record<string, any>;
		try {

			response = await fetch( ADDRESS, {
				method: 'POST',
				headers: { Authorization: `Bearer ${ key }`, 'Content-Type': 'application/json' },
				body: JSON.stringify( { model: JEV, state, questions } ),
				signal: AbortSignal.timeout( PATIENCE ),
			} );
			if ( ! response.ok ) throw new ModelError( JEV, response.status );
			body = await response.json();

		} catch ( error ) {

			throw ModelError.of( JEV, error );

		}

		const out: Decided = { choices: {}, nouls: {}, model: String( body.model ), usage: { input: Number( body.usage?.input_tokens ?? 0 ), output: Number( body.usage?.output_tokens ?? 0 ) } };
		for ( const name in questions ) {

			const answer = body.answers?.[ name ], asked = questions[ name ];
			if ( asked.type === 'choice' && typeof answer?.choice === 'string' && Object.hasOwn( asked.criteria, answer.choice ) ) out.choices[ name ] = { choice: answer.choice, probabilities: answer.probabilities ?? {} };
			else if ( asked.type === 'noul' && Number.isFinite( answer?.noul ) ) out.nouls[ name ] = answer.noul;
			else throw new ModelError( JEV, null, `no usable answer to ${ name }` );

		}
		return out;

	};

}

import type { Decide } from './Jev.ts';
import { ModelError } from './ModelError.ts';
import type { Write } from './Waking.ts';

// The page's client of the models: each question handed to the development server, which asks them.
//
// The keys stay where the server runs (the main checkout's .env), never in the page: the page posts
// what a model is to read to the server's minds address (Server.ts, under the
// Vite plugin tools/repo/vite-minds.mjs) and takes back the answer, word for word as the clients
// that call the vendors give it (Jev.ts, Models.ts), with what it cost. Brain.ts takes the two
// functions as it takes those clients, so a thought in the page is the thought a tool has.
//
// - A failure comes back as a ModelError, as from those clients: the server's (the model's status
//   and its few words), or the page's own where no server answered (none runs: a page served
//   without one, the server stopped, the network down), which no status names and waiting may mend.
// - Every request carries a header of its own (HEADER), and goes to the page's own origin: the
//   server answers only requests with the header from its own origin (Server.ts `sameOrigin`), so
//   no page of another origin, another port of this machine included, can spend the keys.
// - The server's refusal for its spending limit comes as a ModelError with that `limit`.
// - It asks once, as those clients do: waiting and asking again is Brain.ts's and the game's.

/** the header every request carries (the server refuses one without it) */
export const HEADER = 'x-ponlai-minds';
/** what JEV's question is asked as, when the server is to be asked whether the models answer */
const CHECKED = 'the models';

/** What the server has keys for: the decision model, and the language models by name. */
export interface Offered { jev: boolean; models: string[] }

/** The page's client of the models. */
export interface RemoteMinds {
	decide: Decide;
	write: Write;
	/** what the server has keys for (null: no server answered) */
	offered(): Promise<Offered | null>;
	/** asks the server to ask both models a question of the least cost: resolves once both answer */
	check( model: string ): Promise<void>;
}

/** A client of the server at `base` (its minds address, ending in a slash), over the page's network. */
export function remoteMinds( { base, fetch }: { base: string; fetch: typeof globalThis.fetch } ): RemoteMinds {

	const post = async <A>( route: string, model: string, body: unknown ): Promise<A> => {

		let response: Response;
		try {

			response = await fetch( base + route, { method: 'POST', headers: { 'Content-Type': 'application/json', [ HEADER ]: '1' }, body: JSON.stringify( body ) } );

		} catch {

			throw new ModelError( model, null, 'the server did not answer' );

		}
		const json = await response.json().catch( () => null ) as Record<string, unknown> | null;
		if ( response.ok && json ) return json as A;
		// (the server's own refusal names the model's status; anything else is no server for minds)
		if ( json && typeof json.what === 'string' ) throw new ModelError( typeof json.model === 'string' ? json.model : model, typeof json.status === 'number' ? json.status : null, json.what, typeof json.limit === 'number' ? json.limit : null );
		throw new ModelError( model, null, `no server for the models here (HTTP ${ response.status })` );

	};

	return {
		decide: ( request ) => post( 'decide', 'jev', request ),
		write: ( request ) => post( 'write', request.model, request ),
		offered: async () => {

			try {

				const response = await fetch( base + 'offered', { headers: { [ HEADER ]: '1' } } );
				const json = response.ok ? await response.json() as Offered : null;
				return json && typeof json.jev === 'boolean' && Array.isArray( json.models ) ? json : null;

			} catch {

				return null;

			}

		},
		check: async ( model ) => {

			await post( 'check', CHECKED, { model } );

		},
	};

}

import type { Decide } from './Jev.ts';
import { ModelError } from './ModelError.ts';
import type { Write } from './Waking.ts';

// The page's client of the models: each question handed to the development server, which asks them.
//
// The keys stay where the server runs, never in the page. The server (Server.ts) gives the answer
// word for word as the clients that call the vendors do (Jev.ts, Models.ts), with what it cost, so
// a thought in the page is the thought a tool has. As those do, it asks once.

/** the server refuses a request without it, and any from another origin (Server.ts `sameOrigin`) */
export const HEADER = 'x-ponlai-minds';
/** what is told as failing when the server is asked whether the models answer */
const CHECKED = 'the models';

export interface Offered { jev: boolean; models: string[] }

export interface RemoteMinds {
	decide: Decide;
	write: Write;
	/** null: no server answered */
	offered(): Promise<Offered | null>;
	/** has the server ask both models a question of the least cost: resolves once both answer */
	check( model: string ): Promise<void>;
}

/** `base`: its minds address, ending in a slash. */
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
		// the server's own refusal names the model's status; anything else is no server for minds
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

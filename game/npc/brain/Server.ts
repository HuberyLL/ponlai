import { JEV, jev } from './Jev.ts';
import type { DecideRequest } from './Jev.ts';
import { ModelError } from './ModelError.ts';
import { models } from './Models.ts';
import { MODELS, parseModel } from './Waking.ts';
import type { Vendor, WriteRequest } from './Waking.ts';

// The development server's side of the NPCs' minds: it asks the models for the page.
//
// The keys stay with the server (the main checkout's .env: game/tools/npc/model-keys.mjs): the page
// posts each question to it (Remote.ts). The Vite plugin tools/repo/vite-minds.mjs mounts it on the
// development and the preview servers; a built page served by anything else has none, and the page
// says it cannot reach the models. It runs in node alone: the page never imports it.
//
// Its routes, under the minds address:
//
// - GET `offered`: whether there is a key for the decision model, and the language models of
//   Waking.ts MODELS that have a key and a price, by name. Names only, never a value.
// - POST `decide` (a DecideRequest), `write` (a WriteRequest): the answer, its `dollars` beside it.
//   A language model without a price is refused.
// - POST `check` ({ model }): the decision model and the language model each asked the cheapest
//   question there is; it answers once both did.
//
// Only the page this server serves may ask. The header alone does not ensure it: the development
// server's own cross-origin handling, which runs before the minds' routes, answers a browser's
// preflight for any page on this machine (another port of localhost), which could then send the
// header and read the answer.
//
// Keys are read again for each request (an edit of .env applies at once), handed to the clients
// made for it and dropped; never in an answer, a log line or an error.

/** By whose they are (game/tools/npc/model-keys.mjs KEY_NAMES). */
export type Keys = Partial<Record<Vendor | 'jev', string>>;

export interface MindsRequest {
	method: string;
	route: string;
	/** the page's header (Remote.ts HEADER), the browser's `Sec-Fetch-Site`, its `Origin`, and the
	 * `Host` it asked */
	header: string | undefined;
	site?: string;
	origin?: string;
	host?: string;
	body: unknown;
}
export interface MindsAnswer { status: number; json: unknown }

export interface ServerOptions {
	readKeys(): Keys;
	/** US dollars */
	costOf( model: string, usage: Record<string, number> ): number;
	hasPrice( model: string ): boolean;
	/** the most the questions may cost from the server's start (US dollars); once it is reached
	 * every question is refused until the server starts again. Questions already on their way are
	 * answered, so the total may pass it by what they cost */
	budget: number;
	fetch?: typeof globalThis.fetch;
	log?( line: string ): void;
}

/** Whether a request comes from the server's own origin: as the browser says, else (a browser that
 * does not send `Sec-Fetch-Site`) as its `Origin`, which a browser sends with every cross-origin
 * request; a request with neither is no other page's. */
export function sameOrigin( { site, origin, host }: Pick<MindsRequest, 'site' | 'origin' | 'host'> ): boolean {

	if ( site !== undefined ) return site === 'same-origin';
	if ( origin === undefined ) return true;
	try {

		return host !== undefined && new URL( origin ).host === host;

	} catch {

		return false;

	}

}

export function mindsServer( { readKeys, costOf, hasPrice, budget, fetch = globalThis.fetch, log = () => {} }: ServerOptions ): ( request: MindsRequest ) => Promise<MindsAnswer> {

	let spent = 0;
	const tell = ( route: string, model: string, dollars: number ) => {

		spent += dollars;
		log( `minds: ${ route } ${ model } $${ dollars.toFixed( 4 ) } (since the server started $${ spent.toFixed( 3 ) })` );

	};
	const failed = ( model: string, error: unknown ): MindsAnswer => {

		const e = ModelError.of( model, error );
		log( `minds: ${ e.message }` );
		return { status: 502, json: { model: e.model, status: e.status, what: e.what } };

	};
	const decide = async ( keys: Keys, request: DecideRequest ) => {

		if ( ! keys.jev ) throw new ModelError( JEV, 401, 'there is no key for the decision model' );
		const answer = await jev( { key: keys.jev, fetch } )( request );
		const dollars = costOf( JEV, answer.usage );
		tell( 'decide', JEV, dollars );
		return { ...answer, dollars };

	};
	const write = async ( keys: Keys, request: WriteRequest ) => {

		const answer = await models( { keys, fetch } )( request );
		const dollars = costOf( request.model, answer.usage );
		tell( 'write', request.model, dollars );
		return { ...answer, dollars };

	};

	return async ( { method, route, header, site, origin, host, body } ) => {

		if ( header !== '1' || ! sameOrigin( { site, origin, host } ) ) return { status: 403, json: { message: 'not a request of the page this server serves' } };
		const keys = readKeys();
		if ( method === 'GET' && route === 'offered' ) {

			const named = Object.values( MODELS ).filter( ( name ) => hasPrice( name ) && keys[ parseModel( name )!.vendor ] );
			return { status: 200, json: { jev: Boolean( keys.jev ), models: named } };

		}
		if ( method !== 'POST' || ! [ 'decide', 'write', 'check' ].includes( route ) ) return { status: 404, json: { message: 'no such route' } };
		if ( typeof body !== 'object' || body === null ) return { status: 400, json: { message: 'a request is a JSON object' } };
		const model = route === 'decide' ? JEV : String( ( body as { model?: unknown } ).model );
		if ( route !== 'decide' && ! hasPrice( model ) ) return failed( model, new ModelError( model, 400, 'this model has no price, so it is not asked' ) );
		if ( spent >= budget ) {

			log( `minds: refused, $${ spent.toFixed( 3 ) } spent of the limit of $${ budget }` );
			return { status: 402, json: { model, status: 402, what: `the server has spent its limit of $${ budget } since it started`, limit: budget } };

		}
		try {

			if ( route === 'decide' ) return { status: 200, json: await decide( keys, body as DecideRequest ) };
			if ( route === 'write' ) return { status: 200, json: await write( keys, body as WriteRequest ) };
			// the cheapest questions: one likelihood, one word
			await decide( keys, { state: 'A check.', questions: { ok: { type: 'noul', instructions: 'Is this a check?' } } } );
			await write( keys, { model, tools: {}, kept: [], settled: [], prompt: 'Answer with one word. Ready?' } );
			return { status: 200, json: { ok: true } };

		} catch ( error ) {

			return failed( error instanceof ModelError ? error.model : model, error );

		}

	};

}

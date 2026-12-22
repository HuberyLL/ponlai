// What went wrong with a model, told without anything that could hold a key.
//
// A failed call's own error may quote the request, its headers or a part of the key. What goes on
// from here into the game, a transcript or a recording is only this: which model, the HTTP status,
// and a few words of ours.

/** statuses that no waiting mends: the request, the key, the account or the country asked from is at
 * fault */
const PERMANENT: ReadonlySet<number> = new Set( [ 400, 401, 402, 403, 404, 413, 415, 422, 451 ] );

export class ModelError extends Error {

	/** null where no answer came or it was of no use */
	readonly status: number | null;
	readonly permanent: boolean;
	/** the message is both */
	readonly model: string;
	readonly what: string;
	/** the spending limit (US dollars) the server that asks the models reached (Server.ts), where
	 * that is what went wrong: no model was asked */
	readonly limit: number | null;

	constructor( model: string, status: number | null, what = status === null ? 'no answer' : status === 451 ? 'not served in the region this network is in (HTTP 451)' : `HTTP ${ status }`, limit: number | null = null ) {

		super( `${ model }: ${ what }` );
		this.name = 'ModelError';
		this.status = status;
		this.permanent = status !== null && PERMANENT.has( status );
		this.model = model;
		this.what = what;
		this.limit = limit;

	}

	static of( model: string, error: unknown ): ModelError {

		if ( error instanceof ModelError ) return error;
		const { statusCode, name, lastError } = ( typeof error === 'object' && error !== null ? error : {} ) as { statusCode?: unknown; name?: unknown; lastError?: unknown };
		if ( typeof statusCode === 'number' ) return new ModelError( model, statusCode );
		if ( lastError !== undefined ) return ModelError.of( model, lastError );
		return new ModelError( model, null, name === 'TimeoutError' || name === 'AbortError' ? 'took too long' : `no answer (${ typeof name === 'string' ? name : 'error' })` );

	}

}

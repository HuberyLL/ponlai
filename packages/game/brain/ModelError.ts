// What went wrong with a model, told without anything that could hold a key.
//
// A failed call's own error may quote the request, its headers or a part of the key (a vendor's
// refusal of a key quotes some of it). What goes on from here into the game, a transcript or a
// recording is only this: which model, the HTTP status, and a few words of ours (and, where the
// server that asks the models for the page refused for its spending limit, that limit).

/** statuses that no waiting mends: the request, the key, the account or the country asked from is at
 * fault */
const PERMANENT: ReadonlySet<number> = new Set( [ 400, 401, 402, 403, 404, 413, 415, 422, 451 ] );

export class ModelError extends Error {

	/** the HTTP status, or null where no answer came or it was of no use */
	readonly status: number | null;
	/** whether asking again is of no use */
	readonly permanent: boolean;
	/** the model asked, and what went wrong in a few words of ours (the message is both) */
	readonly model: string;
	readonly what: string;
	/** the spending limit the server that asks the models reached (US dollars), where that is what
	 * went wrong (Server.ts): no model was asked */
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

	/** Any error of a call to a model, as one of these: its status where it has one, else its kind. */
	static of( model: string, error: unknown ): ModelError {

		if ( error instanceof ModelError ) return error;
		const { statusCode, name, lastError } = ( typeof error === 'object' && error !== null ? error : {} ) as { statusCode?: unknown; name?: unknown; lastError?: unknown };
		if ( typeof statusCode === 'number' ) return new ModelError( model, statusCode );
		if ( lastError !== undefined ) return ModelError.of( model, lastError );
		return new ModelError( model, null, name === 'TimeoutError' || name === 'AbortError' ? 'took too long' : `no answer (${ typeof name === 'string' ? name : 'error' })` );

	}

}

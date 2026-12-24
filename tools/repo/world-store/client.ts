// What a dev server's chunk workers import in place of packages/island/world/WorldCache.ts: the same
// store, kept by the server for every worktree on this machine (tools/repo/vite-world-store.mjs,
// which swaps the import). A server without the store gives the browser's own cache.
import { openChunkStore as openBrowserStore, type ChunkStore } from '../../../packages/island/world/WorldCache.ts';
import { decodeRecord, encodeRecord } from './record.ts';

export { cacheBrowser } from '../../../packages/island/world/WorldCache.ts';
export type { ChunkStore };

const ROUTE = '/__worlds/';

const nameOf = async ( key: string ) => Array.from( new Uint8Array( await crypto.subtle.digest( 'SHA-1', new TextEncoder().encode( key ) ) ), ( b ) => b.toString( 16 ).padStart( 2, '0' ) ).join( '' );

// Every answer is read to its end, an empty one too: Chromium counts a request whose worker closes
// before that as failed, and a capture with a failed request is no good.
async function ask( url: string, init?: RequestInit ): Promise<ArrayBuffer | null> {

	const r = await fetch( url, init ), bytes = await r.arrayBuffer();
	return r.status === 200 ? bytes : null;

}

export async function openChunkStore( generator: string ): Promise<ChunkStore | null> {

	// (a server without the route answers with its page, or not at all)
	const there = await ask( ROUTE ).then( ( bytes ) => bytes?.byteLength === 0, () => false );
	if ( ! there ) return openBrowserStore( generator );
	const url = async ( key: string ) => `${ ROUTE }${ generator }/${ await nameOf( key ) }`;
	return {
		async read<T>( key: string ) {

			try {

				// (nothing for a record it does not hold: a 404 would log an error in the page)
				const bytes = await ask( await url( key ) );
				return bytes?.byteLength ? decodeRecord( bytes ) as T : undefined;

			} catch ( error ) {

				console.warn( 'world store: reading failed', error );
				return undefined;

			}

		},
		write( key, value ) {

			try {

				// (encoded before this returns: the caller transfers the value's buffers next)
				const body = encodeRecord( value );
				return url( key ).then( ( to ) => ask( to, { method: 'PUT', body } ) ).then( () => {}, ( error: unknown ) => console.warn( 'world store: storing failed', error ) );

			} catch ( error ) {

				console.warn( 'world store: storing failed', error );
				return Promise.resolve();

			}

		},
		// the server drops the worlds longest unused
		keep: () => Promise.resolve(),
		close() {},
	};

}

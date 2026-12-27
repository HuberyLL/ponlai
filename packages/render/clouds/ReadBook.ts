// Pages of the book of grown clouds from where its files lie (Book.ts), fetched and unpacked by a worker: a large one would hold up a frame.
import type { PageFile } from './BookIndex.ts';
import type { ReadBook } from './Book.ts';

/** `address`: the folder of the book's files, with a slash at its end. */
export function bookAt( address: string ): ReadBook {

	const worker = new Worker( new URL( './bookWorker.ts', import.meta.url ), { type: 'module' } ), waiting = new Map<number, { resolve: ( data: ArrayBuffer ) => void; reject: ( error: Error ) => void }>();
	let asked = 0;
	const lost = ( error: Error ): void => {

		for ( const { reject } of waiting.values() ) reject( error );
		waiting.clear();

	};
	worker.onmessage = ( { data: { n, data, error } }: MessageEvent<{ n: number; data?: ArrayBuffer; error?: string }> ) => {

		const one = waiting.get( n );
		waiting.delete( n );
		if ( data ) one?.resolve( data ); else one?.reject( new Error( `clouds: ${ error }` ) );

	};
	worker.onerror = ( event ) => { lost( new Error( `clouds, the book: ${ event.message }` ) ); };
	return ( file: string, page: PageFile ) => new Promise( ( resolve, reject ) => {

		waiting.set( ++ asked, { resolve, reject } );
		worker.postMessage( { n: asked, url: address + file, page } );

	} );

}

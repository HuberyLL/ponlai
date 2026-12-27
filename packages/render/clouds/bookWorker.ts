// The worker of ReadBook.ts: brings pages of the book over the net and unpacks them.
import type { PageFile } from './BookIndex.ts';
import { unpacked } from './pages.ts';

self.onmessage = async ( { data: { n, url, page } }: MessageEvent<{ n: number; url: string; page: PageFile }> ) => {

	try {

		const answer = await fetch( url, { headers: { Range: `bytes=${ page.at }-${ page.at + page.packed - 1 }` } } );
		if ( ! answer.ok ) throw new Error( `${ url }: ${ answer.status }` );
		const data = unpacked( page, new Uint8Array( await new Response( answer.body!.pipeThrough( new DecompressionStream( 'deflate-raw' ) ) ).arrayBuffer() ) );
		self.postMessage( { n, data }, { transfer: [ data ] } );

	} catch ( error ) {

		self.postMessage( { n, error: String( error ) } );

	}

};

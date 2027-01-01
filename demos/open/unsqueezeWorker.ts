// The worker of Unsqueezer.ts: unpacks what it is given and works out again what was left out of it.
import { got, opened } from '../../packages/world/data.ts';
import type { Answer, Ask } from './Unsqueezer.ts';

const here = self as unknown as { onmessage: ( event: MessageEvent<Ask> ) => void; postMessage( answer: Answer, given?: ArrayBuffer[] ): void };

here.onmessage = async ( { data: { k, what, packed } } ) => {

	try {

		const told = await new Response( new Blob( [ packed ] ).stream().pipeThrough( new DecompressionStream( 'deflate-raw' ) ) ).arrayBuffer(), bytes = typeof what === 'string' ? got( what, told ) : opened( what, told );
		here.postMessage( { k, bytes }, [ bytes ] );

	} catch ( e ) {

		here.postMessage( { k, error: `${ typeof what === 'string' ? what : `tile ${ what.level } ${ what.i } ${ what.j }` }: ${ String( e ) }` } );

	}

};

// Vite plugin: the islanders' minds for the page, asked by the development and the preview servers.
//
// Mounts tools/game/minds-server.mjs at MINDS (`/__minds/`) on `vite` (npm run dev, tools/kit/
// serve.mjs) and `vite preview`, so the page (packages/game/brain/Remote.ts) can have the models
// asked without holding a key: the keys are read from the main checkout's .env
// (tools/game/model-keys.mjs) by the server alone. A request without the minds' header
// (Remote.ts HEADER) is refused, so no other site's page can spend them. A build carries nothing of
// this: the plugin only serves.
import { mindsServer } from '../game/minds-server.mjs';
import { readKeys } from '../game/model-keys.mjs';

/** the address the page asks the minds at, under the server's root */
export const MINDS = '/__minds/';
const HEADER = 'x-ponlai-minds';
/** the most a request may hold (bytes): a waking reads some tens of thousands of characters */
const LARGEST = 4 * 1024 * 1024;

function mount( server ) {

	const handle = mindsServer( { readKeys, log: ( line ) => server.config.logger.info( line, { timestamp: true } ) } );
	server.middlewares.use( MINDS, async ( request, response ) => {

		const answer = ( status, json ) => {

			response.statusCode = status;
			response.setHeader( 'Content-Type', 'application/json' );
			response.end( JSON.stringify( json ) );

		};
		if ( request.headers[ HEADER ] !== '1' ) return answer( 403, { message: 'not the page\'s request' } );
		let size = 0, body = null;
		const chunks = [];
		for await ( const chunk of request ) {

			size += chunk.length;
			if ( size > LARGEST ) return answer( 413, { message: 'too large' } );
			chunks.push( chunk );

		}
		if ( request.method === 'POST' ) {

			try {

				body = JSON.parse( Buffer.concat( chunks ).toString( 'utf8' ) );

			} catch {

				return answer( 400, { message: 'not JSON' } );

			}

		}
		const route = ( request.url ?? '' ).replace( /^\/+/, '' ).split( '?' )[ 0 ];
		const { status, json } = await handle( { method: request.method, route, body } );
		answer( status, json );

	} );

}

export function minds() {

	return {
		name: 'ponlai-minds',
		configureServer: mount,
		configurePreviewServer: mount,
	};

}

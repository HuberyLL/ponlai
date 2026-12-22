// Vite plugin: the islanders' minds for the page, asked by the development and the preview servers.
//
// Mounts the minds' routes (packages/game/brain/Server.ts) at MINDS on `vite` and `vite preview`,
// so the page (packages/game/brain/Remote.ts) can have the models asked without holding a key: the
// server alone reads the keys, from the main checkout's .env (tools/game/model-keys.mjs). A build
// carries nothing of this.
//
// Server.ts answers only the page's own requests (its header, from the server's own origin); this
// passes it the headers that say so. Once the questions have cost PONLAI_MINDS_BUDGET US dollars
// since the server's start, the page is refused and stops the game.
import { mindsServer } from '../../packages/game/brain/Server.ts';
import { HEADER } from '../../packages/game/brain/Remote.ts';
import { costOf, hasPrice } from '../game/model-prices.mjs';
import { readKeys } from '../game/model-keys.mjs';

export const MINDS = '/__minds/';
/** bytes: the largest of some 120,000 recorded questions read about 38 KB (a waking on the fourth
 * day), so this leaves about six times that */
const LARGEST = 256 * 1024;
/** US dollars, where PONLAI_MINDS_BUDGET names no other */
const BUDGET = 5;

export function budgetOf( env = process.env ) {

	const asked = Number( env.PONLAI_MINDS_BUDGET );
	return env.PONLAI_MINDS_BUDGET !== undefined && env.PONLAI_MINDS_BUDGET.trim() !== '' && Number.isFinite( asked ) && asked > 0 ? asked : BUDGET;

}

const one = ( value ) => typeof value === 'string' ? value : undefined;

function mount( server ) {

	const log = ( line ) => server.config.logger.info( line, { timestamp: true } );
	const budget = budgetOf();
	log( `minds: the islanders' models may cost $${ budget } from now (PONLAI_MINDS_BUDGET)` );
	const handle = mindsServer( { readKeys, costOf, hasPrice, budget, log } );
	server.middlewares.use( MINDS, async ( request, response ) => {

		const answer = ( status, json ) => {

			if ( response.headersSent || response.writableEnded ) return;
			response.statusCode = status;
			response.setHeader( 'Content-Type', 'application/json' );
			response.end( JSON.stringify( json ) );

		};
		// whatever goes wrong here (a key file that cannot be read, a client that leaves
		// mid-request) leaves the server running; the message names no key
		try {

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
			const h = request.headers;
			const { status, json } = await handle( { method: request.method, route, header: one( h[ HEADER ] ), site: one( h[ 'sec-fetch-site' ] ), origin: one( h.origin ), host: one( h.host ), body } );
			answer( status, json );

		} catch ( error ) {

			log( `minds: the request failed (${ error?.code ?? error?.name ?? 'error' })` );
			answer( 500, { message: 'the server could not answer' } );

		}

	} );

}

export function minds() {

	return {
		name: 'ponlai-minds',
		configureServer: mount,
		configurePreviewServer: mount,
	};

}

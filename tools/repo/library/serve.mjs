// The library's page and what it asks for, on this machine alone (tools/repo/library.mjs serve).
//
// It answers only a browser on this machine that asks for it by a local name, and changes something
// only for a request with the page's own header, which a page of another site cannot send.
import { createReadStream, existsSync, mkdirSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT } from '../../kit/root.mjs';

const PAGE = path.join( path.dirname( fileURLToPath( import.meta.url ) ), 'page.html' );
const THREE = [ path.join( ROOT, 'node_modules/three' ) ].map( ( p ) => existsSync( p ) ? realpathSync( p ) : p )[ 0 ];
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.json': 'application/json' };
const LOCAL = /^(127\.0\.0\.1|localhost)(:\d+)?$/, MOST = 8e6;

function send( res, file, inside ) {

	if ( ! existsSync( file ) ) return end( res, 404, 'nothing there' );
	const real = realpathSync( file );
	if ( ! real.startsWith( realpathSync( inside ) ) || ! statSync( real ).isFile() ) return end( res, 403, 'not to be read' );
	res.writeHead( 200, { 'content-type': TYPES[ path.extname( real ).toLowerCase() ] ?? 'application/octet-stream', 'content-length': statSync( real ).size, 'cache-control': 'no-cache' } );
	createReadStream( real ).pipe( res );

}

function end( res, code, body ) {

	res.writeHead( code, { 'content-type': typeof body === 'string' ? 'text/plain; charset=utf-8' : 'application/json' } );
	res.end( typeof body === 'string' ? body : JSON.stringify( body ) );

}

async function bodyOf( req ) {

	const parts = [];
	let size = 0;
	for await ( const part of req ) { size += part.length; if ( size > MOST ) throw new Error( 'too large' ); parts.push( part ); }
	return Buffer.concat( parts );

}

/** Everything the page shows, in one answer. */
function told( library ) {

	const cards = library.cards(), index = library.index(), words = path.join( library.dir, 'words.json' );
	return {
		at: index.at, loose: index.loose, trash: library.trashed(), words: existsSync( words ) ? JSON.parse( readFileSync( words, 'utf8' ) ) : {},
		cards: [ ...cards ].map( ( [ id, card ] ) => ( { id, ...card, ...( index.cards[ id ] ?? { bytes: 0, files: 0, newest: 0, missing: [], users: [], branches: [] } ), paths: card.files,
			thumb: existsSync( path.join( library.thumbsDir, `${ id }.jpg` ) ), why: card.class === 'work' ? library.inTheWay( id, cards, index ) : [], barred: library.barred( id, cards ) } ) ),
	};

}

/** On `port`; 0 takes a free one and says nothing. */
export function serve( library, port ) {

	const server = createServer( ( req, res ) => {

		answer( req, res ).catch( ( error ) => res.headersSent ? res.end() : end( res, 400, error.message ) );

	} );
	const answer = async ( req, res ) => {

		if ( ! LOCAL.test( req.headers.host ?? '' ) ) return end( res, 403, 'only on this machine' );
		const { pathname, searchParams } = new URL( req.url, 'http://localhost' ), id = searchParams.get( 'id' );
		if ( req.method === 'POST' ) {

			if ( req.headers[ 'x-library' ] !== '1' ) return end( res, 403, 'only from the page' );
			const body = await bodyOf( req );
			if ( pathname === '/thumb' ) {

				if ( ! library.card( id ) || body.readUInt16BE( 0 ) !== 0xffd8 ) return end( res, 400, 'a picture of a card, as a JPEG' );
				const file = path.join( library.thumbsDir, `${ id }.jpg` );
				mkdirSync( path.dirname( file ), { recursive: true } );
				writeFileSync( file, body );

			} else {

				const { ids = [], set, name } = JSON.parse( body.toString( 'utf8' ) );
				if ( pathname === '/set' ) for ( const one of ids ) library.set( one, set );
				else if ( pathname === '/trash' ) for ( const one of ids ) library.trash( one );
				else if ( pathname === '/restore' ) library.restore( name );
				else return end( res, 404, 'nothing there' );

			}
			return end( res, 200, { done: true } );

		}
		if ( pathname === '/' ) return send( res, PAGE, path.dirname( PAGE ) );
		if ( pathname === '/all' ) return end( res, 200, told( library ) );
		if ( pathname === '/thumb' ) return library.card( id ) ? send( res, path.join( library.thumbsDir, `${ id }.jpg` ), library.dir ) : end( res, 404, 'no such card' );
		if ( pathname.startsWith( '/three/' ) ) return send( res, path.join( THREE, decodeURIComponent( pathname.slice( 7 ) ) ), THREE );
		if ( pathname === '/picture' || pathname === '/model' ) {

			const card = library.card( id ), file = pathname === '/picture' ? card?.picture : card?.files.find( ( f ) => f.endsWith( '.glb' ) );
			return file ? send( res, path.join( library.main, file ), library.main ) : end( res, 404, 'none' );

		}
		return end( res, 404, 'nothing there' );

	};
	server.on( 'error', ( error ) => { console.error( `library: ${ error.message }` ); process.exit( 1 ); } );
	server.listen( port, '127.0.0.1', () => { if ( port ) console.log( `http://127.0.0.1:${ port }/` ); } );
	return server;

}

// Vite plugin: the dev servers of every worktree share one store of generated worlds.
//
// The browser's cache of a world (packages/island/world/WorldCache.ts) is one browser profile's, for
// one server's address. With several worktrees open the same world was generated again for each
// address in each profile, minutes of twelve cores each time. Here the chunk workers of a dev
// server read and write the records through the server instead (world-store/client.ts, swapped in for
// WorldCache.ts where chunkWorker.ts imports it), in a folder of the main checkout
// (tools/project.mjs `output.worlds`): a world is generated once for each state of the generator's
// sources, whichever worktree asks first. A build and `vite preview` keep the browser's cache.
//
// - A record is named by the hash of the generator's sources and the hash of its key, which names
//   that hash again, the seed, the size, the options and the browser: a changed generator reads none
//   of the old ones.
// - A record is stored only while the sources on disk still have the hash the page was served with.
//   A worker module fetched after an edit, for a page that loaded before it, would otherwise store
//   the new code's chunk under the old code's hash, for every worktree.
// - A record appears whole (written aside, then renamed), so a reader never meets half of one.
// - Past LARGEST bytes the generators longest unused are deleted, never those read in the last
//   hour. The folder is safe to delete.
import { execFileSync } from 'node:child_process';
import { createReadStream, createWriteStream, existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync, utimesSync } from 'node:fs';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { outputDir } from '../kit/root.mjs';
import { worldGeneratorDigest } from './vite-world-generator.mjs';

const ROUTE = '/__worlds/';
const CLIENT = '/tools/repo/world-store/client.ts';
const LARGEST = 16 * 1024 ** 3;
const HOUR = 3600e3;
// ms: the sources are read again at most so often
const FRESH = 1000;

function mainCheckout( root ) {

	try {

		const common = execFileSync( 'git', [ 'rev-parse', '--path-format=absolute', '--git-common-dir' ], { cwd: root, encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'ignore' ], timeout: 5000 } ).trim();
		if ( path.basename( common ) === '.git' ) return path.dirname( common );

	} catch { /* not a git checkout: this one */ }
	return root;

}

const sizeOf = ( dir ) => readdirSync( dir ).reduce( ( n, f ) => { try { return n + statSync( path.join( dir, f ) ).size; } catch { return n; } }, 0 );

/** Deletes the generators longest unused until the store holds at most `largest` bytes. */
export function trimWorlds( store, { largest = LARGEST, now = Date.now() } = {} ) {

	const all = readdirSync( store ).map( ( name ) => path.join( store, name ) ).map( ( dir ) => ( { dir, used: statSync( dir ).mtimeMs, size: sizeOf( dir ) } ) ).sort( ( a, b ) => b.used - a.used );
	let total = 0;
	for ( const { dir, used, size } of all ) {

		total += size;
		if ( total > largest && now - used > HOUR ) rmSync( dir, { recursive: true, force: true } );

	}

}

export function worldStore() {

	let root = process.cwd();
	return {
		name: 'ponlai-world-store',
		apply: 'serve',
		// before Vite's own resolver, which would settle the import first
		enforce: 'pre',
		configResolved( config ) { root = config.root; },
		resolveId( source, importer ) {

			return source === './WorldCache.ts' && importer?.split( '?' )[ 0 ].endsWith( '/packages/island/world/chunkWorker.ts' ) ? root + CLIENT : null;

		},
		configureServer( server ) {

			const store = outputDir( mainCheckout( root ), 'worlds' );
			mkdirSync( store, { recursive: true } );
			trimWorlds( store );
			let digest = null, read = 0;
			const current = () => {

				if ( Date.now() - read > FRESH ) { digest = worldGeneratorDigest( root ); read = Date.now(); }
				return digest;

			};
			server.middlewares.use( ROUTE, async ( request, response ) => {

				const answer = ( status ) => { response.statusCode = status; response.end(); };
				try {

					if ( request.url === '/' ) return answer( 200 );
					const [ , generator, name ] = /^\/([0-9a-f]{32})\/([0-9a-f]{40})$/.exec( request.url ) ?? [];
					if ( ! name ) return answer( 400 );
					const dir = path.join( store, generator ), file = path.join( dir, name );
					if ( request.method === 'PUT' ) {

						if ( generator !== current() ) { for await ( const _ of request ); return answer( 200 ); }
						mkdirSync( dir, { recursive: true } );
						const aside = `${ file }.${ process.pid }-${ Math.random().toString( 36 ).slice( 2 ) }`;
						try { await pipeline( request, createWriteStream( aside ) ); renameSync( aside, file ); } catch ( error ) { rmSync( aside, { force: true } ); throw error; }
						return answer( 200 );

					}
					if ( ! existsSync( file ) ) return answer( 200 );
					const now = new Date();
					utimesSync( dir, now, now );
					response.setHeader( 'Content-Type', 'application/octet-stream' );
					response.setHeader( 'Content-Length', statSync( file ).size );
					response.setHeader( 'Cache-Control', 'no-store' );
					await pipeline( createReadStream( file ), response );

				} catch ( error ) {

					// (a page closed half way is no fault of the server's)
					if ( error.code !== 'ERR_STREAM_PREMATURE_CLOSE' ) server.config.logger.warn( `world store: ${ error.message }` );
					if ( ! response.headersSent ) answer( 500 ); else response.destroy();

				}

			} );

		},
	};

}

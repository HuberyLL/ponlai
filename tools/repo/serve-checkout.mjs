// Fills a commit's worktree with what git does not hold, for tools/kit/serve.mjs `--sha` (the
// configuration's `serve.prepare`), once its dependencies are in.
//
// The assets fill its public/ themselves (tools/repo/vite-assets.mjs, in commits that have
// assets.lock.json). A commit without the lock, from before the assets left git, holds none of
// them: the files its public/ lacks are copied from the calling checkout's public/, so an asset changed since shows in its later
// version.
//   prepareCheckout( { repo, caller } )   repo: the commit's worktree; caller: the checkout serving it
import { constants, copyFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';

export function prepareCheckout( { repo, caller } ) {

	const from = join( caller, 'public' );
	if ( existsSync( join( repo, 'assets.lock.json' ) ) || ! existsSync( from ) ) return;

	let copied = 0;
	const fill = ( dir ) => {

		for ( const e of readdirSync( join( from, dir ), { withFileTypes: true } ) ) {

			const path = join( dir, e.name ), target = join( repo, 'public', path );
			if ( e.isDirectory() ) fill( path );
			else if ( ! existsSync( target ) ) {

				mkdirSync( dirname( target ), { recursive: true } );
				copyFileSync( join( from, path ), target, constants.COPYFILE_FICLONE );
				copied ++;

			}

		}

	};

	fill( '' );

	console.log( `public/: no assets.lock.json, ${ copied } file(s) it lacked copied from ${ from }` );

}

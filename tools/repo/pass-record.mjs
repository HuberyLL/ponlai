// Records of passed checks, so that the same inputs are not proved again (tools/check.mjs, read-passes.mjs).
//
// They live in the main checkout's artifacts/verify-cache/ (git-ignored), so every worktree shares
// them: a record's key holds everything the verdict depends on, never a branch or a path, and a pass
// proven on a branch counts on its merge. A module; it is no command of its own.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { ROOT } from '../kit/root.mjs';

function mainCheckout() {

	try {

		const common = execFileSync( 'git', [ 'rev-parse', '--path-format=absolute', '--git-common-dir' ], { cwd: ROOT, encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'ignore' ] } ).trim();
		return common.endsWith( '/.git' ) ? dirname( common ) : ROOT;

	} catch {

		return ROOT;

	}

}

export const storeDir = () => join( mainCheckout(), 'artifacts', 'verify-cache' );

/** `parts`: everything the check's verdict depends on. */
export function passRecord( parts ) {

	const path = join( storeDir(), `${ createHash( 'sha256' ).update( parts.join( '\n' ) ).digest( 'hex' ) }.json` );
	return {

		read() {

			try {

				return JSON.parse( readFileSync( path, 'utf8' ) );

			} catch {

				return null;

			}

		},

		// written whole, then renamed, so a reader never sees half
		write( pass ) {

			mkdirSync( dirname( path ), { recursive: true } );
			writeFileSync( `${ path }.${ process.pid }.tmp`, JSON.stringify( pass, null, '\t' ) + '\n' );
			renameSync( `${ path }.${ process.pid }.tmp`, path );

		},

	};

}

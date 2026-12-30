// Vite's server.fs.allow for a checkout: its workspace root, and the folder its packages really are in.
//
// A worktree's node_modules is a folder of links to the main checkout's packages (tools/kit/serve.mjs),
// so a file a package's CSS names (the interface fonts' slices) resolves outside the worktree, and
// the dev server would refuse it. The folder the `vite` package's link resolves to is where every
// linked package lives.
import { realpathSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { searchForWorkspaceRoot } from 'vite';

export function fsAllow() {

	// ( this checkout's, from whatever folder the command was given )
	const root = searchForWorkspaceRoot( fileURLToPath( new URL( '../../', import.meta.url ) ) );
	try {

		return [ root, path.dirname( realpathSync( path.join( root, 'node_modules', 'vite' ) ) ) ];

	} catch {

		return [ root ];

	}

}

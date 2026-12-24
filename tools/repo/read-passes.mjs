// Passes of a check, each kept with every file the check read: it runs again only when one of them changed.
//
// Most checks of the game's rules read a few hundred sources and none of the shaders, the materials or the
// look, so a change to the picture need not prove the rules again. What a check reads is taken from the
// run itself (tools/kit/note-reads.mjs), never from a list written by hand: a run whose every read finds
// what it found then does the same and passes again. That holds for a check whose verdict is its files'
// alone; tools/check.mjs names them. One that starts a program or a bundler is run every time.
//
// The passes lie in the main checkout's artifacts/verify-cache/reads/, shared by every worktree: a folder
// per check with its arguments and the node version, KEPT passes in it, one per state of the sources (a
// branch's and `main`'s stand side by side). Installed packages count by package-lock.json.
//
// A module; it prints nothing.
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import PROJECT from '../project.mjs';
import { ROOT, TOOLS } from '../kit/root.mjs';

const KEPT = 16;
const sha = ( data ) => createHash( 'sha256' ).update( data ).digest( 'hex' ).slice( 0, 32 );

/** A path from the repository's top, or null for what a pass does not depend on (note-reads.mjs). */
export function inRepository( file ) {

	const name = path.relative( ROOT, path.resolve( file ) );
	return name.startsWith( '..' ) || path.isAbsolute( name ) || /^(node_modules|\.git|\.claude)(\/|$)/.test( name ) || name === PROJECT.output.root || name.startsWith( `${ PROJECT.output.root }/` ) ? null : name;

}

/** What the file or folder `name` (from the repository's top) holds: a hash of its bytes or of its list. */
export function stateOf( name ) {

	const file = path.join( ROOT, name );
	try {

		return statSync( file ).isDirectory() ? `list ${ sha( readdirSync( file ).filter( ( f ) => inRepository( path.join( file, f ) ) !== null && f !== '.DS_Store' ).sort().join( '\n' ) ) }` : sha( readFileSync( file ) );

	} catch {

		return 'none';

	}

}

const states = new Map();
const stateNow = ( name ) => states.get( name ) ?? states.set( name, stateOf( name ) ).get( name );

/** The passes of the check run as `args` (node's arguments), kept under `store`. */
export function readPasses( store, args ) {

	const dir = path.join( store, 'reads', sha( [ process.version, ...args ].join( '\n' ) ) );
	let notes = null;
	return {

		/** The pass whose every file still holds what it held, or null. */
		known() {

			let files = [];
			try { files = readdirSync( dir ).filter( ( f ) => f.endsWith( '.json' ) ).map( ( f ) => path.join( dir, f ) ); } catch { /* none yet */ }
			for ( const file of files ) {

				let pass;
				try { pass = JSON.parse( readFileSync( file, 'utf8' ) ); } catch { continue; }
				if ( ! Object.entries( pass.files ).every( ( [ name, state ] ) => stateNow( name ) === state ) ) continue;
				try { utimesSync( file, new Date(), new Date() ); } catch { /* gone meanwhile */ }
				return pass;

			}
			return null;

		},

		/** The environment to run the check in, which notes what it reads. */
		env( env ) {

			notes = path.join( mkdtempSync( path.join( tmpdir(), 'reads-' ) ), 'reads' );
			return { ...env, [ `${ PROJECT.machine.envPrefix }READS` ]: notes, NODE_OPTIONS: `${ env.NODE_OPTIONS ?? '' } --import ${ pathToFileURL( path.join( TOOLS, 'kit/note-reads.mjs' ) ) }`.trim() };

		},

		/** After the run: keeps its pass, unless two reads of a file found it changed meanwhile. */
		done( passed ) {

			let text = '';
			try { text = readFileSync( notes, 'utf8' ); } catch { /* it read nothing */ }
			rmSync( path.dirname( notes ), { recursive: true, force: true } );
			const files = { 'package-lock.json': stateOf( 'package-lock.json' ) };
			for ( const line of text.split( '\n' ).filter( Boolean ) ) {

				const [ name, state ] = line.split( '\t' );
				if ( name === '!' ) passed = false;
				if ( files[ name ] !== undefined && files[ name ] !== state ) passed = false;
				files[ name ] = state;

			}
			if ( ! passed || ! text ) return;
			mkdirSync( dir, { recursive: true } );
			const file = path.join( dir, `${ sha( JSON.stringify( files ) ) }.json` );
			writeFileSync( `${ file }.${ process.pid }`, JSON.stringify( { args, time: new Date().toISOString().replace( /\.\d+Z$/, 'Z' ), files }, null, '\t' ) );
			renameSync( `${ file }.${ process.pid }`, file );
			const all = readdirSync( dir ).map( ( f ) => ( { f: path.join( dir, f ), t: statSync( path.join( dir, f ), { throwIfNoEntry: false } )?.mtimeMs ?? 0 } ) ).sort( ( a, b ) => b.t - a.t );
			for ( const { f } of all.slice( KEPT ) ) rmSync( f, { force: true } );

		},

	};

}

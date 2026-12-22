// A record of passed runs for the CPU world verifiers (verify-world-chunks, verify-world-stats,
// verify-chunk-derived, verify-built-probes, verify-sea-life), so a merge that does not touch the world's generator does
// not spend a quarter of an hour proving it again.
//
// A run's key is a hash of everything its verdict depends on: the node version, the verifier's
// arguments (`--force` left out) and the contents of every source file it loads, found by walking
// its import graph from the script itself. The walk reads the specifiers in the source text (static
// and dynamic imports and re-exports, `new URL( '...', import.meta.url )` for workers, Vite's
// `ssrLoadModule( '/packages/...' )`), resolves the relative and root ones to files in the repository and
// follows them. A script's or module's contents are hashed as TypeScript's transpiler emits them, its
// comments removed (`runtimeText`): what runs is the emitted code, so a change to a comment or a type
// alone keeps the record, while any change to the code a run executes invalidates it. A `/*!`
// notice stays in the emit. Every other file (package-lock.json, JSON data) is hashed as it is. A type-only
// import or re-export (`import type`, `export type ... from`) is not followed: TypeScript erases it
// whatever its settings, so it loads nothing (one with a type among values, `import { type A, b }`,
// is followed, as it loads its module). Packages
// (three, vite, typescript) are covered by package-lock.json, hashed whenever the graph imports one.
// The walk is textual on purpose: it needs no loader hooks, and it sees the modules a run loads on
// paths it did not take this time (a specifier it cannot resolve, as in a comment, is left out).
//
// A verifier that reads data files no import names (a folder of fixtures it lists) passes their
// absolute paths (`data`), which the key holds as it holds the sources, each file's bytes.
//
// `check()` prints one line and exits 0 when a pass with the same key is recorded; `record()` is
// called once the verifier has passed, so a failure, an exception or an interrupted run records
// nothing. Records live in the main checkout's artifacts/verify-cache/ (git-ignored), found through
// git's common directory, so every worktree of the repository shares them: the key holds the
// contents, never a branch or a path, and a pass proven on a branch counts on its merge.
// tools/check.mjs keeps its own record here too (`passRecord`): the whole list's pass, keyed by the
// tree it checked.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { ROOT as TOP } from '../kit/root.mjs';

// the repository's root, with its trailing separator (a file under it starts with it)
const ROOT = TOP + sep;

const SPECIFIERS = [
	/\bfrom\s*['"]([^'"\n]+)['"]/g,
	/\bimport\s*['"]([^'"\n]+)['"]/g,
	/\bimport\s*\(\s*['"]([^'"\n]+)['"]\s*\)/g,
	/\bnew\s+URL\s*\(\s*['"]([^'"\n]+)['"]\s*,\s*import\.meta\.url/g,
	/\bssrLoadModule\s*\(\s*['"]([^'"\n]+)['"]/g,
];
// a type-only import or re-export, which loads nothing
const TYPE_ONLY = /\b(?:import|export)\s+type\s+[^;'"]*?\bfrom\s*['"][^'"\n]+['"]/g;
const EXTENSIONS = [ '', '.ts', '.mts', '.mjs', '.js', '/index.ts', '/index.js' ];

const sha256 = ( data ) => createHash( 'sha256' ).update( data ).digest( 'hex' );

const SCRIPT = /\.(?:ts|mts|js|mjs)$/;
const EMIT = { removeComments: true, target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext };

// A file's contents as the key sees them: a script's emitted code without its comments (the
// transpiler's own output, so it parses rather than guesses where a comment starts: a `//` in a string
// or a regular expression stays), any other file's bytes.
function runtimeText( file ) {

	const bytes = readFileSync( join( ROOT, file ) );
	return SCRIPT.test( file ) ? ts.transpileModule( bytes.toString( 'utf8' ), { fileName: file, compilerOptions: EMIT } ).outputText : bytes;

}

function resolveFile( from, specifier ) {

	const base = specifier.startsWith( '/' ) ? join( ROOT, specifier ) : resolve( dirname( from ), specifier );
	for ( const extension of EXTENSIONS ) {

		const path = base + extension;
		if ( existsSync( path ) && statSync( path ).isFile() ) return path;

	}
	return null;

}

// The specifiers `file` (absolute) loads, type-only imports left out.
function specifiersOf( file ) {

	const text = readFileSync( file, 'utf8' ).replace( TYPE_ONLY, '' );
	return SPECIFIERS.flatMap( ( pattern ) => [ ...text.matchAll( pattern ) ].map( ( m ) => m[ 1 ] ) );

}

/** The files of a graph (`files`, from `sourceGraph`) that themselves import shader code: TSL
 * (`three/tsl`) or the render pipeline's main entry point, which loads all of it. */
function shaderImporters( files ) {

	const entry = join( ROOT, 'packages/render/index.ts' );
	return files.filter( ( file ) => SCRIPT.test( file ) && specifiersOf( join( ROOT, file ) ).some( ( s ) =>
		s === 'three/tsl' || /^[./]/.test( s ) && resolveFile( join( ROOT, file ), s ) === entry ) );

}

/** Hands `cache` (from `verifyCache`) back, or ends the run (exit 1) when a source it holds imports
 * shader code (`shaderImporters`), naming the module to split: so that a change to the picture alone
 * does not run a simulation's verifier again. */
export function refuseShaders( cache ) {

	const { files } = cache;
	const found = shaderImporters( files );
	if ( ! found.length ) return cache;
	// (the render pipeline's own files last: an importer above it is what brought them in)
	const own = ( f ) => f.startsWith( 'packages/render/' );
	found.sort( ( a, b ) => own( a ) - own( b ) );
	console.error( `FAIL the simulation's sources reach shader code, so every change to the picture would run it again: ${ found.length } of its ${ files.length } files import three/tsl or packages/render/index.ts` );
	for ( const f of found.slice( 0, 5 ) ) console.error( `     ${ f }` );
	if ( found.length > 5 ) console.error( `     and ${ found.length - 5 } more` );
	console.error( `     Move what the simulation needs from the first of them into a module that draws nothing (as life/birds/BirdsMotion.ts is to Birds.ts, world/PineForm.ts to Pine.ts), take plain code from packages/render/data.ts, and use \`import type\` for types.` );
	process.exit( 1 );

}

// Every repository file the script loads (itself included) and whether it imports a package.
export function sourceGraph( entry ) {

	const files = new Set(), queue = [ entry ];
	let packages = false;
	while ( queue.length > 0 ) {

		const file = queue.pop();
		if ( files.has( file ) ) continue;
		files.add( file );
		for ( const specifier of specifiersOf( file ) ) {

			if ( specifier.startsWith( '.' ) || specifier.startsWith( '/' ) ) {

				const path = resolveFile( file, specifier );
				if ( path && path.startsWith( ROOT ) ) queue.push( path );

			} else if ( ! specifier.startsWith( 'node:' ) && ! specifier.startsWith( 'virtual:' ) ) packages = true;

		}

	}
	const list = [ ...files ].map( ( path ) => relative( ROOT, path ) ).sort();
	if ( packages ) list.push( 'package-lock.json' );
	return list;

}

function git( ...args ) {

	try {

		return execFileSync( 'git', args, { cwd: ROOT, encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'ignore' ] } ).trim();

	} catch {

		return null;

	}

}

// The main checkout's artifacts/ when the repository is a worktree, so all worktrees share one store.
function storeDir() {

	const common = git( 'rev-parse', '--path-format=absolute', '--git-common-dir' );
	const top = common && common.endsWith( '/.git' ) ? dirname( common ) : ROOT;
	return join( top, 'artifacts', 'verify-cache' );

}

/** A record of a pass named by `parts` (everything its verdict depends on), for a check that is
 * no verifier with an import graph (tools/check.mjs, keyed by the tree it checked). */
export function passRecord( parts ) {

	const path = join( storeDir(), `${ sha256( parts.join( '\n' ) ) }.json` );
	return {

		read() {

			try {

				return JSON.parse( readFileSync( path, 'utf8' ) );

			} catch {

				return null;

			}

		},

		write( pass ) {

			mkdirSync( dirname( path ), { recursive: true } );
			writeFileSync( `${ path }.${ process.pid }.tmp`, JSON.stringify( pass, null, '\t' ) + '\n' );
			renameSync( `${ path }.${ process.pid }.tmp`, path );

		},

	};

}

export function verifyCache( scriptUrl, data = [] ) {

	const script = fileURLToPath( scriptUrl );
	const name = relative( ROOT, script );
	const args = process.argv.slice( 2 ).filter( ( a ) => a !== '--force' );
	const files = [ ...sourceGraph( script ), ...data.map( ( file ) => relative( ROOT, file ) ) ];
	const lines = [ `node ${ process.version }`, `script ${ name }`, `args ${ JSON.stringify( args ) }` ];
	for ( const file of files ) lines.push( `${ file } ${ sha256( runtimeText( file ) ) }` );
	const key = sha256( lines.join( '\n' ) );
	const path = join( storeDir(), `${ key }.json` );

	return {

		key, files,

		// Exits 0 when this key passed before (unless --force); otherwise returns and the run goes on.
		check() {

			if ( process.argv.includes( '--force' ) || ! existsSync( path ) ) return;
			let pass;
			try {

				pass = JSON.parse( readFileSync( path, 'utf8' ) );

			} catch {

				return;

			}
			console.log( `${ name }: skipped, these inputs passed at ${ pass.commit } on ${ pass.time } (${ files.length } files hashed, key ${ key.slice( 0, 12 ) }); --force runs it` );
			process.exit( 0 );

		},

		// Called once the run has passed: written whole, then renamed, so a reader never sees half.
		record() {

			const head = git( 'rev-parse', '--short', 'HEAD' ) ?? 'unknown';
			const dirty = git( 'status', '--porcelain', '--untracked-files=no' );
			const pass = {
				script: name, args, node: process.version, time: new Date().toISOString().replace( /\.\d+Z$/, 'Z' ),
				commit: dirty ? `${ head } (uncommitted changes)` : head, files: lines.slice( 3 ),
			};
			mkdirSync( dirname( path ), { recursive: true } );
			writeFileSync( `${ path }.${ process.pid }.tmp`, JSON.stringify( pass, null, '\t' ) + '\n' );
			renameSync( `${ path }.${ process.pid }.tmp`, path );
			console.log( `     pass recorded (key ${ key.slice( 0, 12 ) })` );

		},

	};

}

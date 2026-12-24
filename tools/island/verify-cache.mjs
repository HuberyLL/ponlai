// A record of passed runs for the CPU world verifiers (verify-world-chunks,
// verify-chunk-derived, verify-built-probes, verify-sea-life), so a merge that does not touch the
// world's generator does not spend a quarter of an hour proving it again.
//
// A run's key is a hash of everything its verdict depends on: the node version, the verifier's
// arguments (`--force` left out) and the contents of every source file it loads, found by walking
// its import graph from the script itself. A script's or module's contents are hashed as
// TypeScript's transpiler emits them, its comments removed, so a change to a comment or a type
// alone keeps the record; a `/*!` notice stays in the emit. Every other file (package-lock.json,
// JSON data) is hashed as it is. A type-only import (`import type`, `export type ... from`) is not
// followed, as it loads nothing (one with a type among values, `import { type A, b }`, is).
// Packages are covered by package-lock.json, hashed whenever the graph imports one. The walk is
// textual on purpose: it needs no loader hooks, and it sees the modules a run loads on paths it did
// not take this time (a specifier it cannot resolve, as in a comment, is left out).
//
// A verifier that reads data files no import names passes their absolute paths (`data`).
//
// Records live in the main checkout's artifacts/verify-cache/ (git-ignored), so every worktree
// shares them: the key holds the contents, never a branch or a path, and a pass proven on a branch
// counts on its merge.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { ROOT as TOP, outputDir } from '../kit/root.mjs';
import { takeTurn } from '../kit/turn.mjs';

const ROOT = TOP + sep;

const SPECIFIERS = [
	/\bfrom\s*['"]([^'"\n]+)['"]/g,
	/\bimport\s*['"]([^'"\n]+)['"]/g,
	/\bimport\s*\(\s*['"]([^'"\n]+)['"]\s*\)/g,
	/\bnew\s+URL\s*\(\s*['"]([^'"\n]+)['"]\s*,\s*import\.meta\.url/g,
	/\bssrLoadModule\s*\(\s*['"]([^'"\n]+)['"]/g,
];
const TYPE_ONLY = /\b(?:import|export)\s+type\s+[^;'"]*?\bfrom\s*['"][^'"\n]+['"]/g;
const EXTENSIONS = [ '', '.ts', '.mts', '.mjs', '.js', '/index.ts', '/index.js' ];

const sha256 = ( data ) => createHash( 'sha256' ).update( data ).digest( 'hex' );

const SCRIPT = /\.(?:ts|mts|js|mjs)$/;
const EMIT = { removeComments: true, target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext };

// The transpiler's own output, so it parses rather than guesses where a comment starts: a `//` in a
// string or a regular expression stays.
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

function specifiersOf( file ) {

	const text = readFileSync( file, 'utf8' ).replace( TYPE_ONLY, '' );
	return SPECIFIERS.flatMap( ( pattern ) => [ ...text.matchAll( pattern ) ].map( ( m ) => m[ 1 ] ) );

}

/** Of a graph's files, those that themselves import shader code: TSL (`three/tsl`) or the render
 * pipeline's main entry point, which loads all of it. */
function shaderImporters( files ) {

	const entry = join( ROOT, 'packages/render/index.ts' );
	return files.filter( ( file ) => SCRIPT.test( file ) && specifiersOf( join( ROOT, file ) ).some( ( s ) =>
		s === 'three/tsl' || /^[./]/.test( s ) && resolveFile( join( ROOT, file ), s ) === entry ) );

}

/** Hands `cache` back, or ends the run (exit 1) when a source it holds imports shader code, naming
 * the module to split: so that a change to the picture alone does not run a simulation's verifier
 * again. */
export function refuseShaders( cache ) {

	const { files } = cache;
	const found = shaderImporters( files );
	if ( ! found.length ) return cache;
	// the render pipeline's own files last: an importer above it is what brought them in
	const own = ( f ) => f.startsWith( 'packages/render/' );
	found.sort( ( a, b ) => own( a ) - own( b ) );
	console.error( `FAIL the simulation's sources reach shader code, so every change to the picture would run it again: ${ found.length } of its ${ files.length } files import three/tsl or packages/render/index.ts` );
	for ( const f of found.slice( 0, 5 ) ) console.error( `     ${ f }` );
	if ( found.length > 5 ) console.error( `     and ${ found.length - 5 } more` );
	console.error( `     Move what the simulation needs from the first of them into a module that draws nothing (as life/birds/BirdsMotion.ts is to Birds.ts, a thing's Place.ts to its Draw.ts), take plain code from packages/render/data.ts, and use \`import type\` for types.` );
	process.exit( 1 );

}

// Every repository file the scripts `entries` load (themselves included), and package-lock.json where
// one imports a package.
export function sourceGraph( ...entries ) {

	const files = new Set(), queue = entries;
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

function mainCheckout() {

	const common = git( 'rev-parse', '--path-format=absolute', '--git-common-dir' );
	return common && common.endsWith( '/.git' ) ? dirname( common ) : ROOT;

}

/** Where the passes are kept, for every worktree. */
export const storeDir = () => join( mainCheckout(), 'artifacts', 'verify-cache' );

/** Waits until no other verifier that spreads its work over the cores runs on the machine, whichever
 * worktree started it. Such a verifier calls this once its record did not let it skip. Several at once
 * finish no sooner, and their threads leave no core for whatever else the machine runs. It does not
 * import kit/qos.mjs either (docs/reference/gpu-lock.md, Process priority). */
export const worldTurn = () => takeTurn( join( outputDir( mainCheckout(), 'jobs' ), 'world-turns' ), {
	onWait: ( ahead ) => console.log( `another check of the world runs on this machine: waiting, ${ ahead } before this one` ),
} );

/** For a check that is no verifier with an import graph (tools/check.mjs, keyed by the tree it
 * checked); `parts` is everything its verdict depends on. */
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

		// Written whole, then renamed, so a reader never sees half.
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

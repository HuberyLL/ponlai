// Runs the checks a change waits for, in seconds, and the slow ones apart, which nothing waits for.
//
// Usage:
//   npm run check                 before a commit: types, lint, the layers' borders, the rules' tests
//   npm run check -- --full       before a merge: the same, the docs' lint and both builds
//   npm run check -- --slow       after a push, on GitHub: a few whole worlds, in minutes
//   npm run check -- --release    before a public version, on GitHub: every world, in most of an hour
//
// Options:
//   --full        adds `npm run build`, `npm run build:template` (templates/blank/, the render
//                 pipeline in a project of its own) and the docs' lint
//   --slow        the slow list alone: whole worlds built and played, one or two where a check
//                 knows several
//   --release     the slow list on every world its checks know
//   --shard I/N   with either: every Nth check from the Ith, to spread the list over machines
//   --force       runs what a record says passed before
//
// What a mistake costs decides which list holds its check. One that a revert takes back is worth
// seconds of waiting, never minutes: the slow list runs on GitHub after each push to the main
// branch (.github/workflows/check.yml), and a failure there is fixed first thing next. What only
// some worlds show waits for a public version. A new check joins the first list when it needs no GPU
// and takes a few seconds, else the slow one. A check's planted faults are in no list: they prove the
// check, so whoever writes or changes it runs them (tools/game/planted-faults.mjs).
//
// A tree that passed a list skips it: when the working tree holds exactly what is staged, the key
// is that tree's hash with the node version. The world's verifiers also keep a record each, keyed
// by the sources they load (tools/island/verify-cache.mjs holds both).
//
// Output: each check's output under a `[check] <name>` line, whole, in the list's order; then a
// summary line and a line per check with pass or FAIL, its time and why it failed.
//
// GPU lock and browser: neither. The checks that render are run by hand
// (docs/bindings/verifying-rendering-changes.md, Kinds).
//
// Exit codes: 0 every check passed; 1 a check failed or a bad option.
import './kit/help.mjs';
import { spawn, execFileSync } from 'node:child_process';
import { availableParallelism } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { appPolicy } from './kit/qos.mjs';
import { passRecord } from './island/verify-cache.mjs';

const ROOT = path.resolve( path.dirname( fileURLToPath( import.meta.url ) ), '..' );

let list = 'commit', force = false, shard = null;
for ( let i = 2; i < process.argv.length; i ++ ) {

	const a = process.argv[ i ];
	if ( a === '--full' || a === '--slow' || a === '--release' ) list = a.slice( 2 );
	else if ( a === '--force' ) force = true;
	else if ( a === '--shard' && /^[1-9]\d*\/[1-9]\d*$/.test( process.argv[ i + 1 ] ?? '' ) ) shard = process.argv[ ++ i ].split( '/' ).map( Number );
	else {

		console.error( `check: bad option '${ a }' (--full, --slow, --release, --shard I/N, --force)` );
		process.exit( 1 );

	}

}

const node = ( tool, ...args ) => [ process.execPath, [ `tools/${ tool }`, ...args ] ];
const npm = ( script ) => [ 'npm', [ 'run', '--silent', script ] ];

function markdownStaged() {

	const out = execFileSync( 'git', [ 'diff', '--cached', '--name-only', '--diff-filter=ACMR' ], { cwd: ROOT, encoding: 'utf8' } );
	return out.split( '\n' ).some( ( f ) => f.endsWith( '.md' ) );

}

// The tree this run checks, when the working tree holds exactly what is staged (null otherwise:
// the checks read the working tree, so only then does the staged tree name what they read).
function checkedTree() {

	const git = ( ...args ) => execFileSync( 'git', args, { cwd: ROOT, encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'ignore' ] } ).trim();
	try {

		if ( git( 'diff', '--name-only' ) || git( 'ls-files', '--others', '--exclude-standard' ) ) return null;
		return git( 'write-tree' );

	} catch {

		return null;

	}

}

const tree = checkedTree();
const record = ( of ) => passRecord( [ 'check', of, `node ${ process.version }`, `tree ${ tree }` ] );
if ( tree && ! force && ! shard ) {

	const pass = record( list ).read() ?? ( list === 'commit' ? record( 'full' ).read() : null );
	if ( pass ) {

		console.log( `[check] skipped: this tree (${ tree.slice( 0, 12 ) }) passed the ${ pass.list } checks on ${ pass.time }; --force runs them` );
		process.exit( 0 );

	}

}

const checks = ( folder, ...names ) => names.map( ( name ) => [ `verify-${ name }`, node( `${ folder }/verify-${ name }.mjs` ) ] );
const forced = force ? [ '--force' ] : [];

// each reads the tree and writes nothing another reads, so they run a few at once, the longest first
const quick = [
	...checks( 'game', 'brain', 'felling', 'save', 'gathering', 'supply', 'memory', 'known' ),
	// (the build type-checks first)
	list === 'full' ? [ 'builds', [ 'sh', [ '-c', 'npm run --silent build && npm run --silent build:template' ] ] ] : [ 'typecheck', npm( 'typecheck' ) ],
	[ 'lint', npm( 'lint' ) ],
	...checks( 'repo', 'layers', 'entry-points', 'settings', 'three-internals', 'licences', 'translations' ),
	[ 'verify-no-binaries', node( 'verify-no-binaries.mjs' ) ],
	...checks( 'game', 'game', 'invariants', 'weather-rules', 'islanders', 'gait', 'agent', 'sleep', 'talk', 'chat', 'building', 'explanations', 'live-minds',
		'items', 'item-pictures', 'i18n', 'ink', 'player-settings', 'palette', 'opening' ),
	...checks( 'island', 'world-seed', 'appendages' ),
	...checks( 'render', 'slope-variance', 'framegraph', 'day-cycle', 'graphics-options', 'frame-pacer', 'weather-state', 'wind', 'local-lights', 'extensions', 'look-params' ),
	...( list === 'full' || markdownStaged() ? [ [ 'lint:docs', npm( 'lint:docs' ) ] ] : [] ),
];
// each spreads its own work over the cores, so they run one at a time; the arguments name the
// worlds of the slow list, and a release takes the checks' own defaults
const world = ( name, always, few ) => [ `verify-${ name }`, node( `island/verify-${ name }.mjs`, ...always, ...( list === 'release' ? [] : few ), ...forced ) ];
const worlds = [
	world( 'sea-life', [ '--schools', '--birds', '--crabs' ], [ '--sizes', 'small,medium', '--seeds', '1' ] ),
	world( 'world-chunks', [], [ '--lands', '1:small' ] ),
	world( 'world-minimums', [], [ '--seeds', '1..4' ] ),
	...[ 'plants-off', 'chunk-derived', 'built-probes' ].map( ( name ) => world( name, [], [] ) ),
];
const slow = [
	...[ 'gathering', 'felling' ].map( ( name ) => [ `verify-${ name } --world 2:small`, node( `game/verify-${ name }.mjs`, '--world', '2:small' ) ] ),
	...[ 'island-record', 'walkable', 'resources' ].map( ( name ) => [ `verify-${ name }`, node( `island/verify-${ name }.mjs`, ...forced ) ] ),
	...checks( 'repo', 'lint' ),
];
const share = ( of ) => shard ? of.filter( ( _, i ) => i % shard[ 1 ] === shard[ 0 ] - 1 ) : of;
const apart = list === 'slow' || list === 'release';
const cheap = apart ? share( slow ) : quick;
const heavy = apart ? share( worlds ) : [];

// One check run to its end, its output (stdout and stderr as they came) held for the caller.
function run( name, [ cmd, args ] ) {

	const t = performance.now();
	const [ file, argv ] = appPolicy( cmd, args );
	return new Promise( ( resolve ) => {

		const out = [];
		const child = spawn( file, argv, { cwd: ROOT, stdio: [ 'ignore', 'pipe', 'pipe' ] } );
		child.stdout.on( 'data', ( b ) => out.push( b ) );
		child.stderr.on( 'data', ( b ) => out.push( b ) );
		const end = ( status, signal, error ) => resolve( { name, ok: status === 0, out: Buffer.concat( out ), seconds: ( performance.now() - t ) / 1000,
			why: status === 0 ? '' : error ? error.message : signal ? `signal ${ signal }` : `exit ${ status }` } );
		child.on( 'error', ( error ) => end( null, null, error ) );
		child.on( 'close', ( status, signal ) => end( status, signal ) );

	} );

}

const show = ( r ) => process.stdout.write( `\n[check] ${ r.name }\n${ r.out }` );
const results = [];
const start = performance.now();

// The cheap checks, a few at once: each only reads the tree, and a pass record is written to a
// file of its own and renamed into place (tools/island/verify-cache.mjs). Each one's output is
// printed whole once it and every check before it in the list have ended, so the log reads in the
// list's order.
const cores = availableParallelism();
const slots = Math.max( 1, cores - Math.min( 4, Math.floor( cores / 4 ) ) );
const done = new Array( cheap.length );
let next = 0, shown = 0;
await Promise.all( Array.from( { length: Math.min( slots, cheap.length ) }, async () => {

	while ( next < cheap.length ) {

		const i = next ++;
		done[ i ] = await run( ...cheap[ i ] );
		while ( shown < cheap.length && done[ shown ] ) show( done[ shown ++ ] );

	}

} ) );
results.push( ...done );

// The heavy ones one at a time.
for ( const check of heavy ) {

	const r = await run( ...check );
	show( r );
	results.push( r );

}

const failed = results.filter( ( r ) => ! r.ok );
console.log( `\n[check] ${ list } checks: ${ results.length - failed.length } passed, ${ failed.length } failed, ${ ( ( performance.now() - start ) / 1000 ).toFixed( 1 ) } s` );
for ( const r of results ) console.log( `  ${ r.ok ? 'pass' : 'FAIL' }  ${ r.name.padEnd( 24 ) } ${ r.seconds.toFixed( 1 ).padStart( 6 ) } s${ r.why ? `  (${ r.why })` : '' }` );
if ( tree && ! shard && ! failed.length && tree === checkedTree() ) {

	record( list ).write( { check: list, list, tree, node: process.version, time: new Date().toISOString().replace( /\.\d+Z$/, 'Z' ) } );
	console.log( `  pass recorded for this tree (${ tree.slice( 0, 12 ) })` );

}
process.exit( failed.length ? 1 : 0 );

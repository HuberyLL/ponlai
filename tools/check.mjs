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
// seconds of waiting, never minutes; a failure of the slow list on GitHub
// (.github/workflows/check.yml) is fixed first thing next. A new check joins the first list when it
// needs no GPU and takes a few seconds, else the slow one. A check's planted faults are in no list:
// whoever writes or changes the check runs them (tools/game/planted-faults.mjs).
//
// A tree that passed a list skips it: when the working tree holds exactly what is staged, the key
// is that tree's hash with the node version. The world's verifiers also keep a record each, keyed
// by the sources they load (tools/island/verify-cache.mjs holds both). And a check of the game, the
// island or the render pipeline in the first list runs only when a file it read at its last pass has
// changed (tools/repo/read-passes.mjs): a change to the picture does not prove the game's rules again.
//
// One check runs at a time on the machine; the others wait their turn, first come, first served. Its
// processes keep the ordinary priority (docs/reference/gpu-lock.md, Process priority).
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
import { outputDir } from './kit/root.mjs';
import PROJECT from './project.mjs';
import { takeTurn } from './kit/turn.mjs';
import { passRecord, storeDir } from './island/verify-cache.mjs';
import { ensureAssets } from './repo/assets.mjs';
import { readPasses } from './repo/read-passes.mjs';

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

// Null unless the working tree holds exactly what is staged: the checks read the working tree, so
// only then does the staged tree name what they read.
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
// checks whose verdict is the files they read and nothing else
const byFiles = ( folder, ...names ) => checks( folder, ...names ).map( ( [ name, command ] ) => [ name, command, readPasses( storeDir(), command[ 1 ] ) ] );
const forced = force ? [ '--force' ] : [];

// the longest first
const quick = [
	...byFiles( 'game', 'brain', 'felling', 'save', 'gathering', 'supply', 'memory', 'known' ),
	// (the build type-checks first; into a folder of its own, since a server may be serving dist/)
	list === 'full' ? [ 'builds', [ 'sh', [ '-c', 'npm run --silent build -- --outDir artifacts/check-build && rm -rf artifacts/check-build && npm run --silent build:template' ] ] ] : [ 'typecheck', npm( 'typecheck' ) ],
	[ 'lint', npm( 'lint' ) ],
	...checks( 'repo', 'layers', 'entry-points', 'settings', 'three-internals', 'licences', 'translations', 'library' ),
	[ 'verify-no-binaries', node( 'verify-no-binaries.mjs' ) ],
	...byFiles( 'game', 'game', 'invariants', 'weather-rules', 'islanders', 'bodies', 'agent', 'sleep', 'talk', 'chat', 'building', 'explanations', 'live-minds',
		'items', 'item-pictures', 'i18n', 'ink', 'player-settings', 'palette', 'opening' ),
	...byFiles( 'motion', 'moves', 'holds' ),
	...checks( 'island', 'world-seed' ),
	...byFiles( 'island', 'appendages' ),
	...checks( 'render', 'graphics-options' ),
	...byFiles( 'render', 'slope-variance', 'framegraph', 'day-cycle', 'frame-pacer', 'weather-state', 'wind', 'local-lights', 'extensions', 'look-params', 'detail' ),
	...byFiles( 'camera', 'camera' ),
	...( list === 'full' || markdownStaged() ? [ [ 'lint:docs', npm( 'lint:docs' ) ] ] : [] ),
];
// each spreads its own work over the cores, so they run one at a time. Run bare, a check takes the least
// world that shows a fault, which is what a change waits for; the arguments name the worlds of the slow
// list, then those of a release
const world = ( name, always, few, whole = [] ) => [ `verify-${ name }`, node( `island/verify-${ name }.mjs`, ...always, ...( list === 'release' ? whole : few ), ...forced ) ];
const worlds = [
	world( 'sea-life', [ '--schools', '--birds', '--crabs' ], [ '--sizes', 'small,medium', '--seeds', '1' ], [ '--sizes', 'small,medium,large' ] ),
	world( 'world-chunks', [], [], [ '--lands', '1:small,1:medium,1:large' ] ),
	world( 'world-minimums', [], [], [ '--seeds', '1..40' ] ),
	world( 'chunk-derived', [], [], [ '--size', 'medium' ] ),
	...[ 'plants-off', 'built-probes' ].map( ( name ) => world( name, [], [] ) ),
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

// with the applications' priority they would hold back whatever has the ordinary one (kit/qos.mjs)
const env = { ...process.env, [ `${ PROJECT.machine.envPrefix }QOS` ]: 'off' };

function run( name, [ cmd, args ], passes = null ) {

	const known = force ? null : passes?.known();
	if ( known ) return { name, ok: true, out: '', seconds: 0, why: `its files as they passed on ${ known.time }` };
	const t = performance.now();
	return new Promise( ( resolve ) => {

		const out = [];
		const child = spawn( cmd, args, { cwd: ROOT, env: passes?.env( env ) ?? env, stdio: [ 'ignore', 'pipe', 'pipe' ] } );
		child.stdout.on( 'data', ( b ) => out.push( b ) );
		child.stderr.on( 'data', ( b ) => out.push( b ) );
		const end = ( status, signal, error ) => resolve( { name, ok: status === 0, out: Buffer.concat( out ), seconds: ( performance.now() - t ) / 1000,
			why: status === 0 ? '' : error ? error.message : signal ? `signal ${ signal }` : `exit ${ status }` } );
		child.on( 'error', ( error ) => end( null, null, error ) );
		child.on( 'close', ( status, signal ) => { passes?.done( status === 0 ); end( status, signal ); } );

	} );

}

// One check at a time on the machine, whichever worktree starts it: each uses every core, and
// several at once (a few branches merged together) leave none for what else the machine runs.
const main = ( () => {

	try { return path.dirname( execFileSync( 'git', [ 'rev-parse', '--path-format=absolute', '--git-common-dir' ], { cwd: ROOT, encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'ignore' ] } ).trim() ); } catch { return ROOT; }

} )();
await takeTurn( path.join( outputDir( main, 'jobs' ), 'check-turns' ), { onWait: ( ahead ) => console.log( `[check] another check runs on this machine: waiting, ${ ahead } before this one` ) } );

// a check and the build read the assets: those that public/ lacks are pulled once, before either
if ( ! apart ) await ensureAssets( ROOT, console );

const show = ( r ) => r.out && process.stdout.write( `\n[check] ${ r.name }\n${ r.out }` );
const results = [];
const start = performance.now();

// A few at once: each only reads the tree, and a pass record is written to a file of its own and
// renamed into place (tools/island/verify-cache.mjs). The outputs are printed in the list's order.
// They leave nearly half of the cores: the machine also draws pages.
const cores = availableParallelism();
const slots = Math.max( 1, cores - Math.floor( cores * 0.45 ) );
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

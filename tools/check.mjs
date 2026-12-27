// Runs the checks a change waits for, in seconds.
//
// Usage:
//   npm run check                 before a commit: types, lint, the layers' borders, the rules' tests
//   npm run check -- --full       before a merge: the same, the docs' lint and both builds
//
// Options:
//   --full        adds `npm run build`, `npm run build:template` (templates/blank/, the render
//                 pipeline in a project of its own) and the docs' lint
//   --force       runs what a record says passed before
//
// A mistake that a revert takes back is worth seconds of waiting, never minutes: a new check joins the
// list when it needs no GPU and takes a few seconds. A check's planted faults are in no list:
// whoever writes or changes the check runs them (tools/kit/planted-faults.mjs).
//
// A tree that passed a list skips it: when the working tree holds exactly what is staged, the key
// is that tree's hash with the node version (tools/repo/pass-record.mjs). And a check whose verdict is the
// files it reads runs only when one it read at its last pass has changed (tools/repo/read-passes.mjs).
//
// GitHub runs the full list after each push to main (.github/workflows/check.yml), from what is
// published alone. While the release assets.lock.json names is not, that machine (`CI`) builds without the
// assets and leaves out the checks that read them, and says so; everywhere else their lack is a failure.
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
import { passRecord, storeDir } from './repo/pass-record.mjs';
import { ensureAssets } from './repo/assets.mjs';
import { readPasses } from './repo/read-passes.mjs';

const ROOT = path.resolve( path.dirname( fileURLToPath( import.meta.url ) ), '..' );

let list = 'commit', force = false;
for ( let i = 2; i < process.argv.length; i ++ ) {

	const a = process.argv[ i ];
	if ( a === '--full' ) list = 'full';
	else if ( a === '--force' ) force = true;
	else {

		console.error( `check: bad option '${ a }' (--full, --force)` );
		process.exit( 1 );

	}

}

// (the tools of the game's own part are beside it, in game/tools/)
const node = ( tool, ...args ) => [ process.execPath, [ tool.startsWith( 'game/' ) ? tool : `tools/${ tool }`, ...args ] ];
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
if ( tree && ! force ) {

	const pass = record( list ).read() ?? ( list === 'commit' ? record( 'full' ).read() : null );
	if ( pass ) {

		console.log( `[check] skipped: this tree (${ tree.slice( 0, 12 ) }) passed the ${ pass.list } checks on ${ pass.time }; --force runs them` );
		process.exit( 0 );

	}

}

const checks = ( folder, ...names ) => names.map( ( name ) => [ `verify-${ name }`, node( `${ folder }/verify-${ name }.mjs` ) ] );
// checks whose verdict is the files they read and nothing else
const byFiles = ( folder, ...names ) => checks( folder, ...names ).map( ( [ name, command ] ) => [ name, command, readPasses( storeDir(), command[ 1 ] ) ] );

// the longest first
const all = [
	...byFiles( 'game/tools/npc', 'npc' ),
	// (the build type-checks first; into a folder of its own, since a server may be serving dist/)
	list === 'full' ? [ 'builds', [ 'sh', [ '-c', 'npm run --silent build -- --outDir artifacts/check-build && rm -rf artifacts/check-build && if [ -z "$PONLAI_WITHOUT_ASSETS" ]; then npm run --silent build:template; else npx tsc -p templates/blank && node -e "$TEMPLATE"; fi' ] ] ] : [ 'typecheck', npm( 'typecheck' ) ],
	[ 'lint', npm( 'lint' ) ],
	...checks( 'repo', 'layers', 'entry-points', 'settings', 'three-internals', 'licences', 'translations', 'library', 'lint' ),
	[ 'verify-no-binaries', node( 'verify-no-binaries.mjs' ) ],
	...byFiles( 'motion', 'moves', 'holds' ),
	...checks( 'render', 'graphics-options' ),
	...byFiles( 'render', 'slope-variance', 'framegraph', 'day-cycle', 'frame-pacer', 'weather-state', 'wind', 'local-lights', 'extensions', 'look-params', 'detail' ),
	...byFiles( 'camera', 'camera' ),
	...byFiles( 'state', 'state' ),
	...byFiles( 'game/tools/items', 'items' ),
	...byFiles( 'game/tools/people', 'create' ),
	...( list === 'full' || markdownStaged() ? [ [ 'lint:docs', npm( 'lint:docs' ) ] ] : [] ),
];

// the checks that read public/
const READ_ASSETS = new Set( [ 'verify-moves', 'verify-holds' ] );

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
const without = await ensureAssets( ROOT, console ) > 0 && Boolean( process.env.CI );
const leftOut = without ? all.filter( ( [ name ] ) => READ_ASSETS.has( name ) ) : [], chosen = all.filter( ( c ) => ! leftOut.includes( c ) );
if ( without ) {

	env.PONLAI_WITHOUT_ASSETS = '1';
	// the template's public/ is links to the assets: with none to follow, it is not copied
	env.TEMPLATE = "import( 'vite' ).then( ( vite ) => vite.build( { root: 'templates/blank', build: { copyPublicDir: false } } ) )";

}


const show = ( r ) => r.out && process.stdout.write( `\n[check] ${ r.name }\n${ r.out }` );
const start = performance.now();

// A few at once: each only reads the tree, and a pass record is written to a file of its own and
// renamed into place (tools/repo/pass-record.mjs). The outputs are printed in the list's order.
// They leave nearly half of the cores: the machine also draws pages.
const cores = availableParallelism();
const slots = Math.max( 1, cores - Math.floor( cores * 0.45 ) );
const done = new Array( chosen.length );
let next = 0, shown = 0;
await Promise.all( Array.from( { length: Math.min( slots, chosen.length ) }, async () => {

	while ( next < chosen.length ) {

		const i = next ++;
		done[ i ] = await run( ...chosen[ i ] );
		while ( shown < chosen.length && done[ shown ] ) show( done[ shown ++ ] );

	}

} ) );

const results = done, failed = results.filter( ( r ) => ! r.ok );
console.log( `\n[check] ${ list } checks: ${ results.length - failed.length } passed, ${ failed.length } failed, ${ ( ( performance.now() - start ) / 1000 ).toFixed( 1 ) } s` );
for ( const r of results ) console.log( `  ${ r.ok ? 'pass' : 'FAIL' }  ${ r.name.padEnd( 24 ) } ${ r.seconds.toFixed( 1 ).padStart( 6 ) } s${ r.why ? `  (${ r.why })` : '' }` );
for ( const [ name ] of leftOut ) console.log( `  left out  ${ name }: the assets it reads are not published` );
if ( tree && ! failed.length && ! without && tree === checkedTree() ) {

	record( list ).write( { check: list, list, tree, node: process.version, time: new Date().toISOString().replace( /\.\d+Z$/, 'Z' ) } );
	console.log( `  pass recorded for this tree (${ tree.slice( 0, 12 ) })` );

}
process.exit( failed.length ? 1 : 0 );

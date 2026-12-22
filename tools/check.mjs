// Runs the checks every commit passes, a few at once, and says which passed and how long each took.
//
// It is the one command to run before a commit: the type check, the code lint and every check
// that needs no GPU, in under a minute. It checks the files in the working tree, not
// what is staged, so a change left unstaged is checked too. The other checks of a change, by its
// kind: docs/bindings/verifying-rendering-changes.md, Kinds.
//
// Usage:
//   node tools/check.mjs [--full] [--force]
//   npm run check                 the commit-time checks
//   npm run check -- --full       also the production builds and the world's chunk checks
//
// Options:
//   --full    adds `npm run build`, the blank project's build (`npm run build:template`:
//             templates/blank/, the render pipeline in a project of its own),
//             tools/island/verify-world-chunks.mjs, tools/island/verify-chunk-derived.mjs,
//             tools/island/verify-built-probes.mjs, tools/island/verify-plants-off.mjs,
//             tools/island/verify-world-minimums.mjs and
//             tools/island/verify-sea-life.mjs (with `--schools --birds --crabs`, on all its worlds, in
//             place of the commit-time list's one world), and runs the docs' lint whatever is
//             staged; the type check runs once, as the build's first step
//   --force   runs every check even when this tree passed before, the world's verifiers too
//             (each gets `--force`): for a doubt about the records. What a skip cannot see
//             (installed packages, assets, the machine's tools) the check workflow's run on each
//             push to the main branch covers from a clean machine (.github/workflows/check.yml)
//
// A check runs when what it reads has changed. The whole list is skipped for a tree that passed
// it before: when the working tree holds nothing but what is staged (no unstaged change, no
// untracked file), the run's key is that tree's hash (`git write-tree`) with the node version, and
// a recorded pass prints one line and exits 0; a `--full` pass also counts for the commit-time
// list. So a merge of a branch that was checked whole on the same tree, or a second merge of the
// same work, costs nothing. Within a run, the world's verifiers (verify-world-chunks,
// verify-chunk-derived, verify-built-probes, verify-plants-off, verify-world-minimums, verify-sea-life) each skip themselves when the sources they load have not
// changed since they passed (tools/island/verify-cache.mjs, which holds both records): a change
// that does not touch the generator or the sea's life never builds a world.
//
// The commit-time list, in order: the cheap checks, run a few at once (as many as the cores, less a
// quarter of them and at most four kept back), then the one that spreads its own work over the
// cores. The cheap ones: the type check (`npm run typecheck`), the code lint (`npm run lint`,
// tools/repo/lint/plugin.mjs), verify-layers, verify-entry-points, verify-settings,
// verify-file-size, verify-comment-refs (the files and names the code's comments point at),
// verify-headers (the modules' header first lines), verify-tool-manuals (the tools' manuals and
// `--help`), verify-three-internals and verify-kit (tools/repo/),
// tools/verify-no-binaries.mjs (every file in the index), verify-licences (REUSE and the notices'
// SPDX tags; it needs uv), verify-skill-links and verify-translations (tools/repo/), the game's
// verify-game, verify-agent, verify-chat, verify-talk, verify-brain, verify-live-minds, verify-save,
// verify-islanders, verify-sleep, verify-memory, verify-known, verify-weather-rules, verify-items, verify-invariants, verify-building,
// verify-explanations, verify-gathering and verify-felling (each on the page's world, and on seed 2 small in a run of its
// own), verify-supply, verify-gait, the world's names
// (tools/island/verify-world-seed.mjs), the land's roster of resources
// (tools/island/verify-resources.mjs: recorded like the world's verifiers), the ground people walk
// (tools/island/verify-walkable.mjs, recorded too), the record a save keeps of its island
// (tools/island/verify-island-record.mjs, recorded too), the sea creatures' fins
// and flippers (tools/island/verify-appendages.mjs), the game's verify-i18n, verify-ink,
// verify-item-pictures, verify-player-settings, verify-palette and verify-opening (tools/game/), the render pipeline's
// verify-framegraph, verify-day-cycle, verify-graphics-options, verify-frame-pacer,
// verify-weather-state, verify-wind, verify-local-lights, verify-extensions, verify-look-params and
// verify-slope-variance (tools/render/), tools/repo/verify-lint.mjs, and the docs' lint (`npm run lint:docs`) when a
// Markdown file is staged. Then the fish schools', the birds' and the crabs' simulations on the
// medium world of seed 1 (`verify-sea-life --schools --birds --crabs`: recorded like the world's
// verifiers, so it builds the world only after a change to what it loads, then about a minute). Under `--full` the builds
// and the world's verifiers take its place, one after another. Each check runs to its end even
// after another failed, so one run lists every failure.
//
// Output: each check's output (stdout and stderr together) under a `[check] <name>` line, printed
// whole once it and every check before it have ended, so the log keeps the list's order; then a
// summary line (passed, failed, total seconds) and a line per check with pass or FAIL, its time and
// why it failed (its exit code or signal). It writes no file but its pass record.
//
// GPU lock and browser: neither. Nothing here renders, so it runs while another session holds the
// GPU. Each check starts under the application scheduling policy (tools/kit/qos.mjs `appPolicy`).
//
// Cost: the cheap checks take about as long as the slowest of them (the type check) where the
// cores allow, about a quarter of their time one after another (measured on a busy machine); the
// schools' check adds under a minute after a change to what it loads. `--full` adds the builds,
// and some minutes more after a change to the world's generator or the sea's life (the worlds are
// built). Nothing for a tree that passed.
//
// Exit codes: 0 every check passed; 1 a check failed or an unknown option.
//
// A check belongs in the commit-time list when it needs no GPU and the whole list stays near a
// minute; a slower one goes under `--full`. A cheap check runs beside the others, so it writes
// nothing another check reads (a file of its own is renamed into place); one that spreads its work
// over the cores goes with the heavy ones. The checks that render (captures, parity, the GPU
// verify tools) are run by hand (docs/bindings/verifying-rendering-changes.md, Kinds).
import './kit/help.mjs';
import { spawn, execFileSync } from 'node:child_process';
import { availableParallelism } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { appPolicy } from './kit/qos.mjs';
import { passRecord } from './island/verify-cache.mjs';

const ROOT = path.resolve( path.dirname( fileURLToPath( import.meta.url ) ), '..' );

let full = false, force = false;
for ( const a of process.argv.slice( 2 ) ) {

	if ( a === '--full' ) full = true;
	else if ( a === '--force' ) force = true;
	else {

		console.error( `check: unknown option '${ a }' (only --full and --force)` );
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
const record = ( list ) => passRecord( [ 'check', list, `node ${ process.version }`, `tree ${ tree }` ] );
if ( tree && ! force ) {

	const pass = record( 'full' ).read() ?? ( full ? null : record( 'commit-time' ).read() );
	if ( pass ) {

		console.log( `[check] skipped: this tree (${ tree.slice( 0, 12 ) }) passed the ${ pass.list } checks on ${ pass.time }; --force runs them` );
		process.exit( 0 );

	}

}

const cheap = [
	// (`--full`'s build type-checks first, so the type check runs once)
	...( full ? [] : [ [ 'typecheck', npm( 'typecheck' ) ] ] ),
	[ 'lint', npm( 'lint' ) ],
	[ 'verify-layers', node( 'repo/verify-layers.mjs' ) ],
	[ 'verify-entry-points', node( 'repo/verify-entry-points.mjs' ) ],
	[ 'verify-settings', node( 'repo/verify-settings.mjs' ) ],
	[ 'verify-file-size', node( 'repo/verify-file-size.mjs' ) ],
	[ 'verify-comment-refs', node( 'repo/verify-comment-refs.mjs' ) ],
	[ 'verify-headers', node( 'repo/verify-headers.mjs' ) ],
	[ 'verify-tool-manuals', node( 'repo/verify-tool-manuals.mjs' ) ],
	[ 'verify-three-internals', node( 'repo/verify-three-internals.mjs' ) ],
	[ 'verify-kit', node( 'repo/verify-kit.mjs' ) ],
	[ 'verify-no-binaries', node( 'verify-no-binaries.mjs' ) ],
	[ 'verify-licences', node( 'repo/verify-licences.mjs' ) ],
	[ 'verify-skill-links', node( 'repo/verify-skill-links.mjs' ) ],
	[ 'verify-translations', node( 'repo/verify-translations.mjs' ) ],
	[ 'verify-game', node( 'game/verify-game.mjs' ) ],
	[ 'verify-agent', node( 'game/verify-agent.mjs' ) ],
	[ 'verify-chat', node( 'game/verify-chat.mjs' ) ],
	[ 'verify-talk', node( 'game/verify-talk.mjs' ) ],
	[ 'verify-brain', node( 'game/verify-brain.mjs' ) ],
	[ 'verify-live-minds', node( 'game/verify-live-minds.mjs' ) ],
	[ 'verify-save', node( 'game/verify-save.mjs' ) ],
	[ 'verify-islanders', node( 'game/verify-islanders.mjs' ) ],
	[ 'verify-sleep', node( 'game/verify-sleep.mjs' ) ],
	[ 'verify-memory', node( 'game/verify-memory.mjs' ) ],
	[ 'verify-known', node( 'game/verify-known.mjs' ) ],
	[ 'verify-weather-rules', node( 'game/verify-weather-rules.mjs' ) ],
	[ 'verify-items', node( 'game/verify-items.mjs' ) ],
	[ 'verify-invariants', node( 'game/verify-invariants.mjs' ) ],
	[ 'verify-building', node( 'game/verify-building.mjs' ) ],
	[ 'verify-explanations', node( 'game/verify-explanations.mjs' ) ],
	[ 'verify-gathering', node( 'game/verify-gathering.mjs' ) ],
	[ 'verify-gathering --world 2:small', node( 'game/verify-gathering.mjs', '--world', '2:small' ) ],
	[ 'verify-felling', node( 'game/verify-felling.mjs' ) ],
	[ 'verify-felling --world 2:small', node( 'game/verify-felling.mjs', '--world', '2:small' ) ],
	[ 'verify-supply', node( 'game/verify-supply.mjs' ) ],
	[ 'verify-gait', node( 'game/verify-gait.mjs' ) ],
	[ 'verify-world-seed', node( 'island/verify-world-seed.mjs' ) ],
	[ 'verify-resources', node( 'island/verify-resources.mjs', ...( force ? [ '--force' ] : [] ) ) ],
	[ 'verify-walkable', node( 'island/verify-walkable.mjs', ...( force ? [ '--force' ] : [] ) ) ],
	[ 'verify-island-record', node( 'island/verify-island-record.mjs', ...( force ? [ '--force' ] : [] ) ) ],
	[ 'verify-appendages', node( 'island/verify-appendages.mjs' ) ],
	[ 'verify-i18n', node( 'game/verify-i18n.mjs' ) ],
	[ 'verify-ink', node( 'game/verify-ink.mjs' ) ],
	[ 'verify-item-pictures', node( 'game/verify-item-pictures.mjs' ) ],
	[ 'verify-player-settings', node( 'game/verify-player-settings.mjs' ) ],
	[ 'verify-palette', node( 'game/verify-palette.mjs' ) ],
	[ 'verify-opening', node( 'game/verify-opening.mjs' ) ],
	[ 'verify-framegraph', node( 'render/verify-framegraph.mjs' ) ],
	[ 'verify-day-cycle', node( 'render/verify-day-cycle.mjs' ) ],
	[ 'verify-graphics-options', node( 'render/verify-graphics-options.mjs' ) ],
	[ 'verify-frame-pacer', node( 'render/verify-frame-pacer.mjs' ) ],
	[ 'verify-weather-state', node( 'render/verify-weather-state.mjs' ) ],
	[ 'verify-wind', node( 'render/verify-wind.mjs' ) ],
	[ 'verify-local-lights', node( 'render/verify-local-lights.mjs' ) ],
	[ 'verify-extensions', node( 'render/verify-extensions.mjs' ) ],
	[ 'verify-look-params', node( 'render/verify-look-params.mjs' ) ],
	[ 'verify-slope-variance', node( 'render/verify-slope-variance.mjs' ) ],
	[ 'verify-lint', node( 'repo/verify-lint.mjs' ) ],
	...( full || markdownStaged() ? [ [ 'lint:docs', npm( 'lint:docs' ) ] ] : [] ),
];
const heavy = full
	? [ [ 'build', npm( 'build' ) ], [ 'build:template', npm( 'build:template' ) ],
		...[ 'verify-world-chunks', 'verify-chunk-derived', 'verify-built-probes', 'verify-plants-off', 'verify-world-minimums', 'verify-sea-life' ].map( ( name ) => [ name, node( `island/${ name }.mjs`, ...( name === 'verify-sea-life' ? [ '--schools', '--birds', '--crabs' ] : [] ), ...( force ? [ '--force' ] : [] ) ) ] ) ]
	// (the fish schools' and the birds' simulations on one world: a pass is recorded, so it builds
	// the world only after a change to the sea's life, the birds or the world's generator; `--full`
	// runs it on every world instead, that one among them)
	: [ [ 'verify-sea-life --schools --birds --crabs', node( 'island/verify-sea-life.mjs', '--schools', '--birds', '--crabs', '--sizes', 'medium', '--seeds', '1', ...( force ? [ '--force' ] : [] ) ) ] ];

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

// The heavy ones one at a time: each spreads its own work over the cores (the builds, the world's
// verifiers on their pools).
for ( const check of heavy ) {

	const r = await run( ...check );
	show( r );
	results.push( r );

}

const failed = results.filter( ( r ) => ! r.ok );
console.log( `\n[check] ${ full ? 'full' : 'commit-time' } checks: ${ results.length - failed.length } passed, ${ failed.length } failed, ${ ( ( performance.now() - start ) / 1000 ).toFixed( 1 ) } s` );
for ( const r of results ) console.log( `  ${ r.ok ? 'pass' : 'FAIL' }  ${ r.name.padEnd( 24 ) } ${ r.seconds.toFixed( 1 ).padStart( 6 ) } s${ r.why ? `  (${ r.why })` : '' }` );
if ( tree && ! failed.length && tree === checkedTree() ) {

	const list = full ? 'full' : 'commit-time';
	record( list ).write( { check: list, list, tree, node: process.version, time: new Date().toISOString().replace( /\.\d+Z$/, 'Z' ) } );
	console.log( `  pass recorded for this tree (${ tree.slice( 0, 12 ) })` );

}
process.exit( failed.length ? 1 : 0 );

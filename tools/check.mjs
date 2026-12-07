// Runs the checks every commit passes, one after another, and says which passed and how long each took.
//
// It is the one command to run before a commit: the type check, the code lint and every check
// that needs no GPU, in about a quarter of a minute. It checks the files in the working tree, not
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
//             tools/island/verify-world-chunks.mjs, tools/island/verify-chunk-derived.mjs and
//             tools/island/verify-sea-life.mjs (with `--schools`, on all its worlds, in place of
//             the commit-time list's one world), and runs the docs' lint whatever is staged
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
// verify-chunk-derived, verify-sea-life) each skip themselves when the sources they load have not
// changed since they passed (tools/island/verify-cache.mjs, which holds both records): a change
// that does not touch the generator or the sea's life never builds a world.
//
// The commit-time list, in order (cheap and wide first, so a broken type fails before the rest):
// the type check (`npm run typecheck`), the code lint (`npm run lint`, tools/repo/lint/plugin.mjs),
// verify-layers, verify-entry-points, verify-settings, verify-file-size, verify-headers (the modules'
// header first lines), verify-tool-manuals (the tools' manuals and `--help`),
// verify-three-internals and verify-kit (tools/repo/), tools/verify-no-binaries.mjs (every file in
// the index), verify-licences (REUSE and the notices' SPDX tags; it needs uv), verify-skill-links
// and verify-translations (tools/repo/), the game's verify-game, the world's names
// (tools/island/verify-world-seed.mjs), the sea creatures' fins and flippers
// (tools/island/verify-appendages.mjs), the fish schools' simulation on the medium world of seed 1
// (`verify-sea-life --schools`: recorded like the world's verifiers, so it builds the world only
// after a change to what it loads, then under a minute), the game's verify-i18n, verify-ink, verify-player-settings
// and verify-opening (tools/game/), the render pipeline's verify-framegraph, verify-day-cycle,
// verify-graphics-options, verify-weather-state, verify-wind, verify-local-lights,
// verify-extensions, verify-look-params and verify-slope-variance (tools/render/), then
// tools/repo/verify-lint.mjs, and the docs' lint (`npm run lint:docs`) when a
// Markdown file is staged. Each check runs to its end even after another failed, so one run lists every failure.
//
// Output: each check's own output on the terminal as it comes, under a `[check] <name>` line;
// then a summary line (passed, failed, total seconds) and a line per check with pass or FAIL, its
// time and why it failed (its exit code or signal). It writes no file.
//
// GPU lock and browser: neither. Nothing here renders, so it runs while another session holds the
// GPU. Each check starts under the application scheduling policy (tools/kit/qos.mjs `appPolicy`).
//
// Cost: about a quarter of a minute; `--full` about a minute, and some six more after a change to
// the world's generator or the sea's life (the worlds are built); nothing for a tree that passed.
//
// Exit codes: 0 every check passed; 1 a check failed or an unknown option.
//
// A check belongs in the commit-time list when it needs no GPU and the whole list stays near a
// minute; a slower one goes under `--full`. The checks that render (captures, parity, the GPU
// verify tools) are run by hand (docs/bindings/verifying-rendering-changes.md, Kinds).
import './kit/help.mjs';
import { spawnSync, execFileSync } from 'node:child_process';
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

const checks = [
	[ 'typecheck', npm( 'typecheck' ) ],
	[ 'lint', npm( 'lint' ) ],
	[ 'verify-layers', node( 'repo/verify-layers.mjs' ) ],
	[ 'verify-entry-points', node( 'repo/verify-entry-points.mjs' ) ],
	[ 'verify-settings', node( 'repo/verify-settings.mjs' ) ],
	[ 'verify-file-size', node( 'repo/verify-file-size.mjs' ) ],
	[ 'verify-headers', node( 'repo/verify-headers.mjs' ) ],
	[ 'verify-tool-manuals', node( 'repo/verify-tool-manuals.mjs' ) ],
	[ 'verify-three-internals', node( 'repo/verify-three-internals.mjs' ) ],
	[ 'verify-kit', node( 'repo/verify-kit.mjs' ) ],
	[ 'verify-no-binaries', node( 'verify-no-binaries.mjs' ) ],
	[ 'verify-licences', node( 'repo/verify-licences.mjs' ) ],
	[ 'verify-skill-links', node( 'repo/verify-skill-links.mjs' ) ],
	[ 'verify-translations', node( 'repo/verify-translations.mjs' ) ],
	[ 'verify-game', node( 'game/verify-game.mjs' ) ],
	[ 'verify-world-seed', node( 'island/verify-world-seed.mjs' ) ],
	[ 'verify-appendages', node( 'island/verify-appendages.mjs' ) ],
	// (the fish schools' simulation on one world: a pass is recorded, so it builds the world only
	// after a change to the sea's life or the world's generator; `--full` runs it on every world
	// instead, that one among them)
	...( full ? [] : [ [ 'verify-sea-life --schools', node( 'island/verify-sea-life.mjs', '--schools', '--sizes', 'medium', '--seeds', '1', ...( force ? [ '--force' ] : [] ) ) ] ] ),
	[ 'verify-i18n', node( 'game/verify-i18n.mjs' ) ],
	[ 'verify-ink', node( 'game/verify-ink.mjs' ) ],
	[ 'verify-player-settings', node( 'game/verify-player-settings.mjs' ) ],
	[ 'verify-opening', node( 'game/verify-opening.mjs' ) ],
	[ 'verify-framegraph', node( 'render/verify-framegraph.mjs' ) ],
	[ 'verify-day-cycle', node( 'render/verify-day-cycle.mjs' ) ],
	[ 'verify-graphics-options', node( 'render/verify-graphics-options.mjs' ) ],
	[ 'verify-weather-state', node( 'render/verify-weather-state.mjs' ) ],
	[ 'verify-wind', node( 'render/verify-wind.mjs' ) ],
	[ 'verify-local-lights', node( 'render/verify-local-lights.mjs' ) ],
	[ 'verify-extensions', node( 'render/verify-extensions.mjs' ) ],
	[ 'verify-look-params', node( 'render/verify-look-params.mjs' ) ],
	[ 'verify-slope-variance', node( 'render/verify-slope-variance.mjs' ) ],
	[ 'verify-lint', node( 'repo/verify-lint.mjs' ) ],
];
if ( full || markdownStaged() ) checks.push( [ 'lint:docs', npm( 'lint:docs' ) ] );
if ( full ) checks.push( [ 'build', npm( 'build' ) ], [ 'build:template', npm( 'build:template' ) ], ...[ 'verify-world-chunks', 'verify-chunk-derived', 'verify-sea-life' ].map( ( name ) => [ name, node( `island/${ name }.mjs`, ...( name === 'verify-sea-life' ? [ '--schools' ] : [] ), ...( force ? [ '--force' ] : [] ) ) ] ) );

const results = [];
const start = performance.now();
for ( const [ name, [ cmd, args ] ] of checks ) {

	console.log( `\n[check] ${ name }` );
	const t = performance.now();
	const [ file, argv ] = appPolicy( cmd, args );
	const run = spawnSync( file, argv, { cwd: ROOT, stdio: 'inherit' } );
	const seconds = ( performance.now() - t ) / 1000;
	const ok = run.status === 0;
	results.push( { name, ok, seconds, why: ok ? '' : run.error ? run.error.message : run.signal ? `signal ${ run.signal }` : `exit ${ run.status }` } );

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

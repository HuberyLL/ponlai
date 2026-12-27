// Finishes a change: proves the branch it stands in against main, and leaves one sheet and one page to decide from.
//
// `tools/kit/look.mjs` is for exploring, when only the picture counts; this is run once, when the
// change is done and committed. It puts together the tools that answer each question, and holds
// only what joins them:
// 1. The base is the commit the branch left main at. Its build and its pictures are kept by commit
//    (tools/kit/serve.mjs `--sha`, tools/kit/reference.mjs), so only the first run from it pays.
// 2. The checks of a merge (the configuration's `finish.check`).
// 3. Whether the page can look or run any different: the two production builds are compared, the
//    marks a comment changes too (`finish.marks`) and the hashes in the files' names left out. The
//    same build, or one that differs only in parts the views' page never loads (`finish.apart`),
//    renders the same: every part that renders is then skipped, and the page says so.
// 4. The views before and after (tools/kit/parity/capture-set.mjs), within its tolerance, with the
//    views a changed folder keeps of its own (`finish.ownViews`): all at the tools' default size
//    (`size`), then the few that the sheet shows again at the size the look is judged at
//    (`finish.shownSize`).
// 5. The checks that render, chosen from the files and lines the branch changed. Their table, by
//    the kind of change, is `finish.checks` in the configuration, and nowhere else.
// 6. The time of a frame, the two builds in turn (the profiler's `--compare`), alone on the machine.
// The checks and the builds run together, then the views. The page and the sheet are then written: what
// a merge is decided from. The checks that render and the timing go on after it, one after the other,
// and the page is written again at the end. A part that fails stops only what needs it.
//
// Usage:
//   node tools/kit/finish.mjs [options]
//
// Options:
//   --skip a,b     leaves out parts: check, views, checks, time
//   --views a,b    the views compared, names and groups (default the configuration's)
//   --view "name:query[::js]"   one more view, repeatable (tools/kit/parity/adhoc.mjs): what no view shows
//   --scenes a,b   the profiler's scenes timed (default the configuration's)
//
// Output: a line on stdout as each part ends, and the page, twice when something goes on after the
// views (`Still running`). Files, in artifacts/finish/<branch>/
// (the configuration's `output.finish`; the last run's are replaced):
//   page.md     what passed, failed and was skipped, with why; the views that differ, largest
//               first; the time before and after per scene; where the minutes went
//   sheet.png   before, after and their difference: the views that differ most, each whole and its
//               most changed place at 1:1, then one that does not differ
//   logs/, views/, views-shown/, time/ and a folder per check   each part's log and files
// A view that differs, or a frame that takes longer, is no failure: the page reports it and the
// user judges. `cannot tell` in a time means that the noise was wider than `finish.tell`; for the
// GPU's time, the part then counts as not judged.
//
// GPU lock and browser: it takes no lock itself; each tool it runs takes its own
// (docs/reference/gpu-lock.md), and nothing of it runs beside the timing. Every part is a job
// (tools/kit/job.mjs), and the servers are its own: all are stopped on every way out, Ctrl-C and an
// error included, and by a guard process a moment later when the run itself was killed.
//
// Cost: under a minute for a change that renders the same; else a few minutes to the first page, and
// some more for the checks that render and the timing. The page says where they went.
//
// Exit codes: 0 nothing failed; 1 a part failed; 2 nothing to prove (bad usage, uncommitted changes,
// no commit since main, another run in this checkout); 3 nothing failed, but a part could not judge
// (the GPU was busy) or is pending (the user is playing, so nothing is timed:
// docs/reference/gpu-lock.md, While the user plays).
import './help.mjs';
import './qos.mjs';
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import PROJECT from '../project.mjs';
import { ROOT, outputDir } from './root.mjs';
import { encodePng } from './png.mjs';
import { EXIT_PLAYING } from './playing.mjs';

const FINISH = PROJECT.finish;
const PARTS = [ 'check', 'views', 'checks', 'time' ];
const JOB = path.join( ROOT, 'tools/kit/job.mjs' );
// the sheet: the views it shows that differ, a tile's width, a label's height, and a close-up's
// size in the capture's pixels
const SHOWN = 5, TILE = 640, TEXT = 16, CLOSE = [ 640, 360 ];

function stop( message, code = 2 ) {

	console.error( `finish: ${ message }` );
	process.exit( code );

}

const git = ( ...args ) => execFileSync( 'git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 } ).trim();
const lines = ( text ) => text.split( '\n' ).filter( Boolean );
const minutes = ( ms ) => `${ ( ms / 60000 ).toFixed( 1 ) } min`;

// ------------------------------------------------------------------ the jobs

/** The logs in a folder of the jobs that started since a time and have not ended. */
function running( dir, name, since ) {

	return ( existsSync( dir ) ? readdirSync( dir ) : [] ).filter( ( f ) => name.test( f ) ).map( ( f ) => path.join( dir, f ) ).filter( ( log ) => {

		const text = readFileSync( log, 'utf8' );
		return Date.parse( text.match( /^\[job\] start (\S+)/ )?.[ 1 ] ) >= since && ! /^\[done\] /m.test( text );

	} );

}

// The parts first, since serve.mjs may be about to start a server; the servers are then found by
// their logs, whether or not serve.mjs came to say their address.
function stopJobs( out, since ) {

	for ( const [ dir, name ] of [ [ path.join( out, 'logs' ), /\.log$/ ], [ outputDir( ROOT, 'jobs' ), /^serve-.*\.log$/ ] ] ) {

		const logs = running( dir, name, since );
		if ( logs.length ) spawnSync( process.execPath, [ JOB, 'stop', ...logs ], { cwd: ROOT, stdio: 'ignore' } );

	}

}

const alive = ( pid ) => { try { return process.kill( pid, 0 ); } catch { return false; } };

// The run's guard, a process of its own: it stops the jobs when the run was killed and could not.
// The last to go, it stands for the run in GUARD, since a second run beside it, on the same build,
// would lose its jobs to it.
const GUARD = path.join( outputDir( ROOT, 'finish' ), 'running' );
if ( process.argv[ 2 ] === '--guard' ) {

	const [ pid, out, since ] = process.argv.slice( 3 );
	while ( alive( Number( pid ) ) ) await sleep( 300 );
	stopJobs( out, Number( since ) );
	rmSync( GUARD, { force: true } );
	process.exit();

}

// ------------------------------------------------------------------ what is proved

const options = { skip: '', views: null, view: [], scenes: null };
for ( let i = 2; i < process.argv.length; i += 2 ) {

	const name = process.argv[ i ].replace( /^--/, '' ), value = process.argv[ i + 1 ];
	if ( ! process.argv[ i ].startsWith( '--' ) || ! ( name in options ) || value === undefined ) stop( `bad option ${ process.argv[ i ] } (--help)` );
	if ( name === 'view' ) options.view.push( value ); else options[ name ] = value;

}
const skip = new Set( options.skip.split( ',' ).filter( Boolean ) );
for ( const name of skip ) if ( ! PARTS.includes( name ) ) stop( `--skip ${ name }: the parts are ${ PARTS.join( ', ' ) }` );
if ( ! FINISH ) stop( 'this project has no `finish` in tools/project.mjs' );
let here = null;
try { here = execFileSync( 'git', [ 'rev-parse', '--show-toplevel' ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'ignore' ] } ).trim(); } catch { /* not a checkout: refused below */ }
if ( here !== ROOT ) stop( `run the branch's own copy, from its worktree: this one proves ${ ROOT }` );
const dirty = lines( git( 'status', '--porcelain' ) );
if ( dirty.length ) stop( `commit first, since the proof is of a commit; not committed:\n${ dirty.slice( 0, 10 ).join( '\n' ) }` );
const head = git( 'rev-parse', 'HEAD' ), base = git( 'merge-base', FINISH.main, 'HEAD' );
if ( head === base ) stop( `nothing to prove: ${ head.slice( 0, 8 ) } is in ${ FINISH.main }` );
if ( existsSync( GUARD ) && alive( Number( readFileSync( GUARD, 'utf8' ) ) ) ) stop( `another run is at work in this checkout, or is ending: wait for it (${ GUARD })` );
const branch = git( 'branch', '--show-current' ) || head.slice( 0, 12 );
const changed = lines( git( 'diff', '--name-only', '--no-renames', base, head ) );

const started = Date.now();
const out = path.join( outputDir( ROOT, 'finish' ), branch.replace( /[^\w.-]+/g, '-' ) );
rmSync( out, { recursive: true, force: true } );
mkdirSync( path.join( out, 'logs' ), { recursive: true } );
// the base's pictures: in the main checkout, for every branch that starts from it
const store = path.join( outputDir( path.dirname( git( 'rev-parse', '--path-format=absolute', '--git-common-dir' ) ), 'parity' ), base );

process.on( 'exit', () => stopJobs( out, started ) );
const guard = spawn( process.execPath, [ fileURLToPath( import.meta.url ), '--guard', String( process.pid ), out, String( started ) ], { detached: true, stdio: 'ignore' } );
guard.unref();
writeFileSync( GUARD, String( guard.pid ) );
for ( const signal of [ 'SIGINT', 'SIGTERM', 'SIGHUP' ] ) process.on( signal, () => process.exit( 130 ) );

/** Runs a command to its end as a job with a log of its own: { code, text, log }. */
function run( name, command ) {

	const log = path.join( out, 'logs', `${ name }.log` );
	return new Promise( ( resolve ) => {

		const child = spawn( process.execPath, [ JOB, 'run', '--log', log, '--', ...command ], { cwd: ROOT, stdio: 'ignore' } );
		child.on( 'close', ( code ) => resolve( { code: code ?? 1, text: existsSync( log ) ? readFileSync( log, 'utf8' ) : '', log } ) );

	} );

}

const node = ( tool, ...args ) => [ process.execPath, tool, ...args ];

/** Starts a server: its URL and the checkout it serves. The port is the same from run to run when
 * it is free, because the browser keeps the generated world and the shaders by address. */
async function serve( name, port, ...args ) {

	for ( const at of [ [ '--port', String( port ) ], [] ] ) {

		const { text, log } = await run( `serve-${ name }`, node( 'tools/kit/serve.mjs', ...args, ...at ) );
		const url = text.match( /^(http:\S+)\s+log /m )?.[ 1 ];
		if ( url ) return { url, dir: text.match( /^serving (.+?) {2}HEAD/m )[ 1 ] };
		if ( ! /^port \d+ (is|was) taken/m.test( text ) ) throw new Error( `${ name } does not build or serve: ${ log }` );

	}
	throw new Error( `no port for ${ name }` );

}

const parts = [];

/** Runs one part: `work` returns { state, why } (state: passed, failed, skipped, unsure,
 * pending). An error
 * fails the part alone. */
async function part( name, work ) {

	const t = Date.now(), p = { name };
	parts.push( p );
	try { Object.assign( p, await work() ); } catch ( error ) { Object.assign( p, { state: 'failed', why: error.message } ); }
	p.ms = Date.now() - t;
	console.log( `[finish ${ minutes( Date.now() - started ) }] ${ p.name }: ${ p.state }${ p.why ? ` (${ p.why })` : '' }` );
	return p;

}

const skipped = ( name, why ) => part( name, () => ( { state: 'skipped', why } ) );
const verdict = ( { code, log }, why = '' ) => code === EXIT_PLAYING ? { state: 'pending', why: `the user is playing: run it again later${ why && `; ${ why }` }` } : code === 0 ? { state: 'passed', why } : { state: 'failed', why: `${ why || `exit ${ code }` }; ${ path.relative( ROOT, log ) }` };

// ------------------------------------------------------------------ whether the page is the same

const HASHED = /-[\w-]{8}(\.(?:js|css|woff2?))$/;

/** A build in `dir`/dist as two digests: of all of it (`all`), and of what the page of the views
 * loads (`page`): its own chunks followed through Vite's manifest but for the parts in
 * `finish.apart`, and every file that belongs to no chunk (the workers, the textures). */
function digests( dir ) {

	const dist = path.join( dir, 'dist' ), marks = FINISH.marks( dir );
	const files = readdirSync( dist, { recursive: true, withFileTypes: true } ).filter( ( e ) => e.isFile() )
		.map( ( e ) => path.relative( dist, path.join( e.parentPath, e.name ) ) ).filter( ( f ) => ! /(^|\/)\./.test( f ) && ! FINISH.ignore.test( f ) );
	const names = new Set( files.map( ( f ) => path.basename( f ) ) );
	const sha = ( data ) => createHash( 'sha256' ).update( data ).digest( 'hex' );
	const digest = new Map( files.map( ( file ) => {

		let data = readFileSync( path.join( dist, file ) );
		if ( /\.(js|css|html)$/.test( file ) ) {

			data = data.toString().replace( /[\w.-]+-[\w-]{8}\.(?:js|css|woff2?)/g, ( name ) => names.has( name ) ? name.replace( HASHED, '$1' ) : name );
			for ( const mark of marks ) data = data.replaceAll( mark, '' );

		}
		return [ file, sha( data ) ];

	} ) );
	const list = ( of ) => sha( of.map( ( f ) => `${ f.replace( HASHED, '$1' ) } ${ digest.get( f ) }` ).sort().join( '\n' ) );

	// (a build from before the manifest was asked for: null, taken as different)
	const file = path.join( dist, '.vite', 'manifest.json' );
	if ( ! existsSync( file ) ) return { all: list( files ), page: null };
	const manifest = JSON.parse( readFileSync( file, 'utf8' ) ), seen = new Map();
	const chunk = ( key ) => {

		if ( seen.has( key ) ) return seen.get( key );
		seen.set( key, 'cycle' );
		const c = manifest[ key ], own = [ c.file, ...c.css ?? [], ...c.assets ?? [] ].map( ( f ) => digest.get( f ) );
		seen.set( key, sha( [ ...own, ...[ ...c.imports ?? [], ...( c.dynamicImports ?? [] ).filter( ( k ) => ! FINISH.apart.includes( k ) ) ].map( chunk ) ].join( '\n' ) ) );
		return seen.get( key );

	};
	const owned = new Set( Object.values( manifest ).flatMap( ( c ) => [ c.file, ...c.css ?? [], ...c.assets ?? [] ] ) );
	const loose = files.filter( ( f ) => ! owned.has( f ) && ( ! f.endsWith( '.html' ) || f === FINISH.page ) );
	return { all: list( files ), page: sha( chunk( FINISH.page ) + list( loose ) ) };

}

// ------------------------------------------------------------------ the parts that render

// the views a changed folder keeps of its own, when the base has them too
const inBase = ( file ) => spawnSync( 'git', [ 'cat-file', '-e', `${ base }:${ file }` ], { cwd: ROOT } ).status === 0;
const ownViews = [ ...new Set( ( FINISH.ownViews ? changed : [] ).map( ( f ) => f.match( FINISH.ownViews )?.[ 0 ] ).filter( Boolean ) ) ].map( ( dir ) => `${ dir }views.json` )
	.filter( ( f ) => existsSync( path.join( ROOT, f ) ) && inBase( f ) ).flatMap( ( f ) => JSON.parse( readFileSync( path.join( ROOT, f ), 'utf8' ) ) );
const handName = ( view ) => view.split( ':' )[ 0 ];

/** Captures and compares the views on both builds at a size, all or the named ones of them, into
 * the folder `name`: { result, views }, largest difference first; `views` is null when it failed. */
async function captureViews( name, size, before, after, only = null ) {

	const has = ( view ) => ! only || only.includes( view );
	const own = ownViews.filter( ( v ) => has( v.name ) ), hand = options.view.filter( ( v ) => has( handName( v ) ) );
	const loose = [ ...own.map( ( v ) => v.name ), ...hand.map( handName ) ];
	const listed = only ? only.filter( ( v ) => ! loose.includes( v ) ).join( ',' ) : same ? '' : options.views ?? FINISH.views;
	const dir = path.join( out, name ), file = path.join( out, `${ name }.json` );
	if ( own.length ) writeFileSync( file, JSON.stringify( own ) );
	const result = await run( name, node( 'tools/kit/parity/capture-set.mjs', after.url, dir, '--check', path.join( store, `finish-${ name }` ), '--ref-url', before.url, '--size', size,
		...( listed ? [ '--views', listed ] : [] ), ...( own.length ? [ '--views-file', file ] : [] ), ...hand.flatMap( ( v ) => [ '--view', v ] ) ) );
	const report = path.join( dir, 'diff', 'report.json' );
	if ( ! existsSync( report ) ) return { result, views: null };
	return { result, views: Object.entries( JSON.parse( readFileSync( report, 'utf8' ) ) ).map( ( [ view, r ] ) => ( { name: view, lost: Boolean( r.missing || r.sizeMismatch ), pass: r.pass,
		share: r.temporal?.measure?.frame.off ?? 0, files: [ ...r.temporal?.files ?? [], path.join( dir, 'diff', `${ view }.diff.png` ) ], box: r.crops?.[ 0 ]?.box } ) ).sort( ( a, b ) => b.share - a.share ) };

}

/** The views before and after: { state, why, views }. All are compared at the tools' default size,
 * enough to find what changed; the ones the sheet shows are then taken again at `finish.shownSize`. */
async function compareViews( before, after ) {

	const { result, views } = await captureViews( 'views', PROJECT.size, before, after );
	if ( ! views ) return verdict( { ...result, code: result.code || 1 }, 'the views were not captured' );
	const lost = views.filter( ( v ) => v.lost ), differ = views.filter( ( v ) => ! v.lost && ! v.pass ), shown = differ.slice( 0, SHOWN );
	const again = shown.length ? await captureViews( 'views-shown', FINISH.shownSize, before, after, shown.map( ( v ) => v.name ) ) : null;
	const missed = shown.filter( ( v ) => {

		const large = again.views?.find( ( w ) => w.name === v.name && ! w.lost );
		if ( large ) Object.assign( v, { files: large.files, box: large.box } );
		return ! large;

	} );
	const list = ( of ) => of.map( ( v ) => v.name ).join( ', ' );
	const why = `${ differ.length } of ${ views.length } views differ${ lost.length ? `; not captured: ${ list( lost ) }` : '' }${ missed.length ? `; not captured again at ${ FINISH.shownSize } for the sheet: ${ list( missed ) }` : '' }`;
	return { ...verdict( { ...( missed.length ? again.result : result ), code: lost.length + missed.length ? 1 : 0 }, why ), views };

}

/** The checks that render which the change asks for (`finish.checks`), `apart` for a build whose
 * views' page is the same: only those of the parts it does not load. */
function chosenChecks( apart ) {

	const code = changed.filter( ( f ) => FINISH.code.test( f ) );
	const text = ( f ) => existsSync( path.join( ROOT, f ) ) ? readFileSync( path.join( ROOT, f ), 'utf8' ) : git( 'show', `${ base }:${ f }` );
	const edits = code.length ? lines( git( 'diff', '-U0', '--no-renames', base, head, '--', ...code ) ).filter( ( l ) => /^[+-](?![+-]{2} )/.test( l ) ).join( '\n' ) : '';
	return FINISH.checks.filter( ( c ) => ( ! apart || c.apart ) && ( code.some( ( f ) => c.files?.test( f ) || c.text?.test( text( f ) ) ) || c.lines?.test( edits ) ) );

}

/** The frame's time, one build against the other: { state, why, times: [ line ] }. */
async function compareTime( before, after ) {

	const dir = path.join( out, 'time' );
	const result = await run( 'time', node( ...FINISH.profiler, '--compare', before.url, after.url, '--scenes', options.scenes ?? FINISH.scenes.join( ',' ), '--out', dir ) );
	const file = path.join( dir, 'profile.json' ), busy = result.code === 3;
	if ( ! existsSync( file ) ) return busy ? { state: 'unsure', why: `something else kept the GPU busy; ${ result.log }` } : verdict( { ...result, code: result.code || 1 } );
	if ( result.code !== 0 && ! busy ) return verdict( result );
	const { meta, reports } = JSON.parse( readFileSync( file, 'utf8' ) ), seen = new Set(), times = [];
	for ( const [ scene, r ] of Object.entries( reports[ 0 ].report ) ) {

		const figures = [ [ 'GPU', r.gpu ], [ 'main thread', r.js ] ].map( ( [ name, m ] ) => {

			const change = 100 * m.delta / m.a, noise = 100 * m.ci / m.a;
			// (a run holds six figures, so one of them passes its own noise by a hair now and then: a
			// difference counts once the least it can be is worth naming)
			const least = Math.abs( change ) - noise;
			const say = r.contended || ! Number.isFinite( noise ) ? 'cannot tell' : least >= FINISH.tell / 3 ? change > 0 ? 'SLOWER' : 'faster' : noise > FINISH.tell ? 'cannot tell' : 'the same';
			// (the main thread's time is noisy where other work runs: its doubt stays on its line)
			if ( say !== 'cannot tell' || name === 'GPU' ) seen.add( say );
			return `${ name } ${ m.a } -> ${ m.b } ms (${ change > 0 ? '+' : '' }${ change.toFixed( 1 ) } % ± ${ noise.toFixed( 1 ) }): ${ say }`;

		} );
		times.push( `${ scene }: ${ figures.join( '; ' ) }${ r.contended ? ' (something else used the GPU)' : '' }` );

	}
	// (a scene whose page hung is not in the report; a run that found the GPU busy between two scenes
	// stops there: both leave the scenes before measured)
	const lost = ( meta.hung ?? [] ).map( ( h ) => `; ${ h.scene } was not measured: it stopped at ${ h.step ?? 'its start' }` ).join( '' );
	const why = [ 'SLOWER', 'faster', 'cannot tell' ].filter( ( s ) => seen.has( s ) ).join( ', ' ) || ( times.length ? `no change over ${ FINISH.tell } %` : 'nothing measured' );
	return { state: lost ? 'failed' : busy || seen.has( 'cannot tell' ) ? 'unsure' : 'passed', why: `${ why }${ lost }${ busy ? '; the other scenes were not measured: something else kept the GPU busy' : '' }`, times };

}

// ------------------------------------------------------------------ the sheet and the page

const img = ( ...args ) => execFileSync( 'uv', [ 'run', 'tools/kit/img.py', ...args ], { cwd: ROOT, stdio: [ 'ignore', 'ignore', 'pipe' ] } );

/** Writes sheet.png from the compared views (largest difference first); null when there are none. */
function writeSheet( views ) {

	const differ = views.filter( ( v ) => ! v.pass && ! v.lost ).slice( 0, SHOWN ), same = views.find( ( v ) => v.pass );
	const files = [], labels = [];
	const row = ( name, three, note ) => { files.push( ...three ); labels.push( `${ name }: before`, 'after', note ); };
	for ( const v of [ ...differ, ...( same ? [ same ] : [] ) ] ) {

		const three = v.files;
		// (an identical view has no picture of its difference)
		if ( ! existsSync( three[ 2 ] ) ) writeFileSync( three[ 2 ], encodePng( { width: 16, height: 9, data: Buffer.alloc( 16 * 9 * 3 ) } ) );
		row( v.name, three, v.pass ? 'no visible difference' : `difference x8 - ${ ( 100 * v.share ).toFixed( 2 ) } % of the pixels` );
		if ( v.pass || ! v.box ) continue;
		const image = readFileSync( v.files[ 0 ] ), size = [ image.readUInt32BE( 16 ), image.readUInt32BE( 20 ) ];
		const at = [ 0, 1 ].map( ( i ) => Math.max( 0, Math.min( size[ i ] - CLOSE[ i ], Math.round( ( v.box[ i ] + v.box[ i + 2 ] - CLOSE[ i ] ) / 2 ) ) ) );
		row( `${ v.name }, close`, three.map( ( from, i ) => {

			const dir = path.join( out, 'views', 'close', String( i ) );
			img( 'crop', from, '--box', `close=${ [ ...at, ...CLOSE ].join( ',' ) }`, '--out', dir );
			return path.join( dir, `${ path.basename( from, '.png' ) }.close.png` );

		} ), `difference x8 at ${ at.join( ' ' ) }` );

	}
	if ( ! files.length ) return null;
	const sheet = path.join( out, 'sheet.png' );
	img( 'sheet', ...files, '--labels', labels.map( ( l ) => l.replaceAll( ',', ';' ) ).join( ',' ), '--cols', '3', '--width', String( TILE ), '--text', String( TEXT ), '--out', sheet );
	return sheet;

}

/** Writes page.md and prints it; `going`: what still runs. */
function writePage( sheet, going = [] ) {

	const of = ( state ) => parts.filter( ( p ) => p.state === state );
	const failed = of( 'failed' ), unsure = of( 'unsure' ), pending = of( 'pending' );
	const section = ( title, list ) => list.length ? [ '', `${ title }:`, ...list.map( ( l ) => `- ${ l }` ) ] : [];
	const say = ( p ) => `${ p.name }${ p.why ? `: ${ p.why }` : '' }`;
	const views = parts.flatMap( ( p ) => p.views ?? [] ).filter( ( v ) => ! v.pass && ! v.lost );
	const unseen = changed.filter( ( f ) => FINISH.unseen.test( f ) );
	const page = [
		`# ${ branch } ${ head.slice( 0, 8 ) } against ${ FINISH.main } at ${ base.slice( 0, 8 ) }`, '',
		`${ failed.length ? `${ failed.length } FAILED` : 'Nothing failed' }${ unsure.length ? `, ${ unsure.length } could not be judged` : '' }${ pending.length ? `, ${ pending.length } PENDING` : '' }. ${ git( 'diff', '--shortstat', base, head ) }.`,
		...( sheet ? [ `The pictures: ${ sheet }` ] : [] ),
		...section( 'Still running, for this page\'s last version; a merge does not wait for it', going ),
		...section( 'Failed', failed.map( say ) ),
		...section( 'Could not be judged', unsure.map( say ) ),
		...section( 'Pending', pending.map( say ) ),
		...section( 'Views that differ, largest first, for you to judge', views.map( ( v, i ) => `${ v.name }: ${ ( 100 * v.share ).toFixed( 2 ) } % of the pixels${ i < SHOWN ? '' : ' (not on the sheet; in views/)' }` ) ),
		...section( 'Time of a frame, before -> after', parts.flatMap( ( p ) => p.times ?? [] ) ),
		...section( 'Not shown by any view or scene, look at it yourself (--view adds one)', unseen ),
		...section( 'Passed', of( 'passed' ).map( say ) ),
		...section( 'Skipped', of( 'skipped' ).map( say ) ),
		...section( `Minutes, ${ minutes( Date.now() - started ) } in all`, parts.filter( ( p ) => p.ms > 1000 ).map( ( p ) => `${ p.name }: ${ minutes( p.ms ) }${ waited( p.name ) }` ) ),
	].join( '\n' ) + '\n';
	writeFileSync( path.join( out, 'page.md' ), page );
	console.log( `\n${ page }\n${ path.join( out, 'page.md' ) }` );
	process.exitCode = failed.length ? 1 : unsure.length || pending.length ? 3 : 0;

}

/** What a part's log says of its wait for the GPU lock, when it waited. */
function waited( name ) {

	const logs = readdirSync( path.join( out, 'logs' ) ).filter( ( f ) => f.startsWith( name ) );
	const text = logs.map( ( f ) => readFileSync( path.join( out, 'logs', f ), 'utf8' ) ).join( '' );
	const seconds = Math.max( 0, ...[ ...text.matchAll( /\+([\d.]+) s waiting for the GPU lock|waiting \(\w+, [^)]*\) (\d+) s|\((\d+) s: before the run/g ) ].map( ( m ) => Number( m[ 1 ] ?? m[ 2 ] ?? m[ 3 ] ) ) );
	return seconds >= 5 ? ` (waited for the GPU lock: ${ minutes( seconds * 1000 ) } at least)` : '';

}

// ------------------------------------------------------------------ the run

console.log( `[finish] ${ branch } ${ head.slice( 0, 8 ) } against ${ base.slice( 0, 8 ) }: ${ changed.length } files changed; logs in ${ path.join( out, 'logs' ) }` );
const check = skip.has( 'check' ) ? skipped( 'check', '--skip' ) : part( 'check', async () => {

	const result = await run( 'check', FINISH.check );
	return verdict( result, [ ...result.text.matchAll( /^ {2}FAIL +(.+?) {2,}/gm ) ].map( ( m ) => m[ 1 ] ).join( ', ' ) || ( /skipped: this tree/.test( result.text ) ? 'this tree passed before' : '' ) );

} );

let before = null, after = null, same = null;
const builds = await part( 'builds', async () => {

	const sides = await Promise.allSettled( [ serve( 'before', FINISH.ports[ 0 ], 'preview', '--sha', base ), serve( 'after', FINISH.ports[ 1 ], 'preview' ) ] );
	for ( const side of sides ) if ( side.reason ) throw side.reason;
	[ before, after ] = sides.map( ( s ) => s.value );
	const [ a, b ] = [ before, after ].map( ( s ) => digests( s.dir ) );
	same = a.all === b.all ? 'all' : a.page && a.page === b.page ? 'page' : null;
	return { state: 'passed', why: { all: 'the two builds are the same', page: 'the builds differ only in parts that the page of the views never loads' }[ same ] ?? 'the builds differ' };

} );

const none = builds.state === 'failed' ? 'there are not two builds to compare' : same ? `the views render the same: ${ builds.why }` : null;
const leftOut = ( name ) => skip.has( name ) ? '--skip' : none;
const wanted = before && same !== 'all' ? chosenChecks( same === 'page' ) : [];

async function checks() {

	if ( skip.has( 'checks' ) || ! wanted.length ) return skipped( 'checks that render', skip.has( 'checks' ) ? '--skip' : none ?? 'nothing changed that one of them is for' );
	const dev = wanted.some( ( c ) => c.dev ) ? serve( 'dev', FINISH.ports[ 2 ], 'dev' ) : null;
	dev?.catch( () => {} );
	// two at a time, as many as the GPU lock lets render; those that wait for the dev server last
	const queue = wanted.toSorted( ( a, b ) => Boolean( a.dev ) - Boolean( b.dev ) );
	await Promise.all( [ 0, 1 ].map( async () => {

		for ( let c; c = queue.shift(); ) await part( c.name, async () => {

			const { url } = c.dev ? await dev : after;
			return verdict( await run( c.name, node( ...c.run( { url, out: path.join( out, c.name ), head } ) ) ), `after a change to ${ c.after }` );

		} );

	} ) );

}

// (a view given by hand is captured whatever the builds say of the others)
const [ views ] = await Promise.all( [
	leftOut( 'views' ) && ! ( same && options.view.length ) ? skipped( 'views', leftOut( 'views' ) ) : part( 'views', () => compareViews( before, after ) ),
	check,
] );
let sheet = null;
if ( views.views?.length ) await part( 'sheet', () => { sheet = writeSheet( views.views ); return { state: 'passed' }; } );
const going = [ ...( skip.has( 'checks' ) ? [] : wanted.map( ( c ) => c.name ) ), ...( leftOut( 'time' ) ? [] : [ 'time' ] ) ];
if ( going.length ) writePage( sheet, going );
await checks();
if ( leftOut( 'time' ) ) await skipped( 'time', leftOut( 'time' ) ); else await part( 'time', () => compareTime( before, after ) );
writePage( sheet );

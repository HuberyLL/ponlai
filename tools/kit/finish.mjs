// Finishes a change: proves the branch it stands in against main, and leaves one sheet and one page to decide from.
//
// `tools/world/look.mjs` is for exploring, when only the picture counts; this is run once, when the
// change is done and committed. It puts together the tools that answer each question, and holds
// only what joins them:
// 1. The base is the commit the branch left main at, in a checkout of its own that every branch from it
//    shares (tools/kit/serve.mjs `--sha`), so only the first run from it pays for its build.
// 2. The checks of a merge (the configuration's `finish.check`).
// 3. Whether the open world can look or run any different: the two production builds are compared, the
//    hashes in the files' names left out. The same build, or one that differs only in what that page
//    never loads, renders the same: the views and the timing are then skipped, and the page says so.
// 4. The views before and after: the picture tool (`finish.pictures`) takes the configuration's views
//    (`finish.views`) from each checkout. Two runs of one build are never quite the same picture, so a
//    view counts as different when more than `finish.off.share` of its pixels are off by more than
//    `finish.off.levels`.
// 5. The time the graphics card takes for a picture, the two builds in turn and back again, so that what
//    each build differs from itself by is known beside what they differ by.
// The checks and the builds run together, then the views. The page and the sheet are then written: what
// a merge is decided from. The timing goes on after it, and the page is written again at the end. A part
// that fails stops only what needs it.
//
// Usage:
//   node tools/kit/finish.mjs [options]
//
// Options:
//   --skip a,b     leaves out parts: check, views, time
//   --views file   the views compared, a list of the picture tool's jobs (default the configuration's)
//
// Output: a line on stdout as each part ends, and the page, twice when something goes on after the
// views (`Still running`). Files, in artifacts/finish/<branch>/
// (the configuration's `output.finish`; the last run's are replaced):
//   page.md     what passed, failed and was skipped, with why; the views that differ, largest
//               first; the time before and after; where the minutes went
//   sheet.png   before, after and their difference: the views that differ most, each whole and its
//               most changed place at 1:1, then one that does not differ
//   logs/, before/, after/, difference/   each part's log, and the pictures
// A view that differs, or a picture that takes longer, is no failure: the page reports it and the
// user judges. `cannot tell` in a time means that a build differed from itself by more than
// `finish.tell`; the part then counts as not judged.
//
// GPU lock and browser: it takes no lock itself; the picture tool takes its own
// (docs/reference/gpu-lock.md), and nothing of it runs beside the timing. Every part is a job
// (tools/kit/job.mjs), and the servers are its own: all are stopped on every way out, Ctrl-C and an
// error included, and by a guard process a moment later when the run itself was killed.
//
// Cost: under a minute for a change that renders the same; else a few minutes to the first page, and
// some more for the timing. The page says where they went.
//
// Exit codes: 0 nothing failed; 1 a part failed; 2 nothing to prove (bad usage, uncommitted changes,
// no commit since main, another run in this checkout); 3 nothing failed, but a part could not judge
// or is pending (the user is playing, so nothing is timed:
// docs/reference/gpu-lock.md, While the user plays).
import './help.mjs';
import './qos.mjs';
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import PROJECT from '../project.mjs';
import { ROOT, outputDir } from './root.mjs';
import { EXIT_PLAYING } from './playing.mjs';

const FINISH = PROJECT.finish;
const PARTS = [ 'check', 'views', 'time' ];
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

const options = { skip: '', views: FINISH?.views };
for ( let i = 2; i < process.argv.length; i += 2 ) {

	const name = process.argv[ i ].replace( /^--/, '' ), value = process.argv[ i + 1 ];
	if ( ! process.argv[ i ].startsWith( '--' ) || ! ( name in options ) || value === undefined ) stop( `bad option ${ process.argv[ i ] } (--help)` );
	options[ name ] = value;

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
process.on( 'exit', () => stopJobs( out, started ) );
const guard = spawn( process.execPath, [ fileURLToPath( import.meta.url ), '--guard', String( process.pid ), out, String( started ) ], { detached: true, stdio: 'ignore' } );
guard.unref();
writeFileSync( GUARD, String( guard.pid ) );
for ( const signal of [ 'SIGINT', 'SIGTERM', 'SIGHUP' ] ) process.on( signal, () => process.exit( 130 ) );

/** Runs a command to its end, in the checkout `cwd`, as a job with a log of its own: { code, text, log }. */
function run( name, command, cwd = ROOT ) {

	const log = path.join( out, 'logs', `${ name }.log` );
	return new Promise( ( resolve ) => {

		const child = spawn( process.execPath, [ JOB, 'run', '--log', log, '--', ...command ], { cwd, stdio: 'ignore' } );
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
 * loads (`page`): its own chunks followed through Vite's manifest, and every file that belongs to no
 * chunk (the workers, the textures). */
function digests( dir ) {

	const dist = path.join( dir, 'dist' );
	const files = readdirSync( dist, { recursive: true, withFileTypes: true } ).filter( ( e ) => e.isFile() )
		.map( ( e ) => path.relative( dist, path.join( e.parentPath, e.name ) ) ).filter( ( f ) => ! /(^|\/)\./.test( f ) && ! FINISH.ignore.test( f ) );
	const names = new Set( files.map( ( f ) => path.basename( f ) ) );
	const sha = ( data ) => createHash( 'sha256' ).update( data ).digest( 'hex' );
	const digest = new Map( files.map( ( file ) => {

		let data = readFileSync( path.join( dist, file ) );
		if ( /\.(js|css|html)$/.test( file ) ) {

			data = data.toString().replace( /[\w.-]+-[\w-]{8}\.(?:js|css|woff2?)/g, ( name ) => names.has( name ) ? name.replace( HASHED, '$1' ) : name );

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
		seen.set( key, sha( [ ...own, ...[ ...c.imports ?? [], ...c.dynamicImports ?? [] ].map( chunk ) ].join( '\n' ) ) );
		return seen.get( key );

	};
	const owned = new Set( Object.values( manifest ).flatMap( ( c ) => [ c.file, ...c.css ?? [], ...c.assets ?? [] ] ) );
	const loose = files.filter( ( f ) => ! owned.has( f ) && ( ! f.endsWith( '.html' ) || f === FINISH.page ) );
	return { all: list( files ), page: sha( chunk( FINISH.page ) + list( loose ) ) };

}

// ------------------------------------------------------------------ the parts that render

const img = ( ...args ) => execFileSync( 'uv', [ 'run', 'tools/kit/img.py', ...args ], { cwd: ROOT, encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'pipe' ] } );

/** Runs the picture tool of a checkout on a list of jobs, from what this checkout has cooked. */
function pictures( name, { dir }, jobs, to ) {

	for ( const data of FINISH.data ) if ( ! existsSync( path.join( dir, data ) ) ) {

		mkdirSync( path.dirname( path.join( dir, data ) ), { recursive: true } );
		symlinkSync( path.join( ROOT, data ), path.join( dir, data ) );

	}
	const file = path.join( out, `${ name }.json` );
	writeFileSync( file, JSON.stringify( jobs ) );
	// (its dev server gives out only what lies in the checkout it is started in)
	return run( name, node( path.join( dir, FINISH.pictures ), `--out=${ to }`, `@${ file }` ), dir );

}

const missingData = FINISH.data.filter( ( data ) => ! existsSync( path.join( ROOT, data ) ) );
const VIEWS = () => JSON.parse( readFileSync( path.resolve( ROOT, options.views ), 'utf8' ) );

/** The views before and after: { state, why, views }, the largest difference first. */
async function compareViews( before, after ) {

	const jobs = VIEWS(), [ a, b, d ] = [ 'before', 'after', 'difference' ].map( ( n ) => path.join( out, n ) );
	for ( const [ name, side, to ] of [ [ 'views-before', before, a ], [ 'views-after', after, b ] ] ) {

		const result = await pictures( name, side, jobs, to );
		if ( result.code !== 0 || ! jobs.every( ( j ) => existsSync( path.join( to, `${ j.name }.png` ) ) ) ) return verdict( { ...result, code: result.code || 1 }, 'the views were not taken' );

	}
	mkdirSync( d, { recursive: true } );
	const { levels, share } = FINISH.off;
	const views = JSON.parse( img( 'diff', a, b, '--thr', String( levels ), '--bbox-thr', String( levels ), '--heat', d, '--json' ) ).pairs.map( ( r ) => {

		const name = r.name.replace( /\.png$/, '' ), size = readFileSync( path.join( b, `${ name }.png` ) ), off = r.over[ levels ] / ( size.readUInt32BE( 16 ) * size.readUInt32BE( 20 ) );
		return { name, share: off, pass: off <= share, box: r.bbox, files: [ path.join( a, `${ name }.png` ), path.join( b, `${ name }.png` ), r.heat ] };

	} ).sort( ( x, y ) => y.share - x.share );
	return { state: 'passed', why: `${ views.filter( ( v ) => ! v.pass ).length } of ${ views.length } views differ`, views };

}

/** The time of a picture, one build against the other: { state, why, times: [ line ] }. */
async function compareTime( before, after ) {

	const jobs = VIEWS().slice( 0, FINISH.timed ).map( ( j ) => ( { ...j, clock: true } ) ), rounds = [];
	for ( const [ k, side ] of [ before, after, after, before ].entries() ) {

		const result = await pictures( `time-${ k }`, side, jobs, path.join( out, 'time' ) );
		if ( result.code !== 0 ) return verdict( result );
		// (a job's line: its name, then `pass milliseconds; pass milliseconds; ...`)
		rounds.push( jobs.map( ( { name } ) => Number( result.text.match( new RegExp( `^${ name } .*\\btogether ([\\d.]+)`, 'm' ) )?.[ 1 ] ) ) );

	}
	const says = new Set(), times = jobs.map( ( { name }, i ) => {

		const [ a, b, b2, a2 ] = rounds.map( ( r ) => r[ i ] ), was = ( a + a2 ) / 2, is = ( b + b2 ) / 2, change = 100 * ( is - was ) / was, noise = 100 * Math.max( Math.abs( a - a2 ), Math.abs( b - b2 ) ) / was;
		const say = Number.isNaN( change ) || noise > FINISH.tell ? 'cannot tell' : Math.abs( change ) < FINISH.tell ? 'the same' : change > 0 ? 'SLOWER' : 'faster';
		says.add( say );
		return `${ name }: ${ was.toFixed( 2 ) } -> ${ is.toFixed( 2 ) } ms (${ change > 0 ? '+' : '' }${ change.toFixed( 1 ) } %, a build from itself ${ noise.toFixed( 1 ) } %): ${ say }`;

	} );
	return { state: says.has( 'cannot tell' ) ? 'unsure' : 'passed', why: [ 'SLOWER', 'faster', 'cannot tell' ].filter( ( s ) => says.has( s ) ).join( ', ' ) || `no change over ${ FINISH.tell } %`, times };

}

// ------------------------------------------------------------------ the sheet and the page

/** Writes sheet.png from the compared views (largest difference first); null when there are none. */
function writeSheet( views ) {

	const differ = views.filter( ( v ) => ! v.pass ).slice( 0, SHOWN ), same = views.find( ( v ) => v.pass );
	const files = [], labels = [];
	const row = ( name, three, note ) => { files.push( ...three ); labels.push( `${ name }: before`, 'after', note ); };
	for ( const v of [ ...differ, ...( same ? [ same ] : [] ) ] ) {

		const three = v.files;
		row( v.name, three, v.pass ? 'no visible difference' : `difference x8 - ${ ( 100 * v.share ).toFixed( 2 ) } % of the pixels` );
		if ( v.pass || ! v.box ) continue;
		const image = readFileSync( v.files[ 0 ] ), size = [ image.readUInt32BE( 16 ), image.readUInt32BE( 20 ) ];
		const at = [ 0, 1 ].map( ( i ) => Math.max( 0, Math.min( size[ i ] - CLOSE[ i ], Math.round( ( v.box[ i ] + v.box[ i + 2 ] - CLOSE[ i ] ) / 2 ) ) ) );
		row( `${ v.name }, close`, three.map( ( from, i ) => {

			const dir = path.join( out, 'close', String( i ) );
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
	const views = parts.flatMap( ( p ) => p.views ?? [] ).filter( ( v ) => ! v.pass );
	const unseen = changed.filter( ( f ) => FINISH.unseen.test( f ) );
	const page = [
		`# ${ branch } ${ head.slice( 0, 8 ) } against ${ FINISH.main } at ${ base.slice( 0, 8 ) }`, '',
		`${ failed.length ? `${ failed.length } FAILED` : 'Nothing failed' }${ unsure.length ? `, ${ unsure.length } could not be judged` : '' }${ pending.length ? `, ${ pending.length } PENDING` : '' }. ${ git( 'diff', '--shortstat', base, head ) }.`,
		...( sheet ? [ `The pictures: ${ sheet }` ] : [] ),
		...section( 'Still running, for this page\'s last version; a merge does not wait for it', going ),
		...section( 'Failed', failed.map( say ) ),
		...section( 'Could not be judged', unsure.map( say ) ),
		...section( 'Pending', pending.map( say ) ),
		...section( 'Views that differ, largest first, for you to judge', views.map( ( v, i ) => `${ v.name }: ${ ( 100 * v.share ).toFixed( 2 ) } % of the pixels${ i < SHOWN ? '' : ' (not on the sheet)' }` ) ),
		...section( 'The graphics card\'s time for a picture, before -> after', parts.flatMap( ( p ) => p.times ?? [] ) ),
		...section( 'Not shown by any view, look at it yourself', unseen ),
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
	return { state: 'passed', why: { all: 'the two builds are the same', page: 'the builds differ only in what the page of the views never loads' }[ same ] ?? 'the builds differ' };

} );

const none = builds.state === 'failed' ? 'there are not two builds to compare' : same ? `the views render the same: ${ builds.why }` : missingData.length ? `nothing is cooked here: ${ missingData.join( ', ' ) } (tools/world/)` : null;
const leftOut = ( name ) => skip.has( name ) ? '--skip' : none;
const [ views ] = await Promise.all( [ leftOut( 'views' ) ? skipped( 'views', leftOut( 'views' ) ) : part( 'views', () => compareViews( before, after ) ), check ] );
let sheet = null;
if ( views.views?.length ) await part( 'sheet', () => { sheet = writeSheet( views.views ); return { state: 'passed' }; } );
if ( leftOut( 'time' ) ) await skipped( 'time', leftOut( 'time' ) );
else {

	writePage( sheet, [ 'time' ] );
	await part( 'time', () => compareTime( before, after ) );

}
writePage( sheet );

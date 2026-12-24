// Shows what a change does to the picture: before beside after, on a page of the scene kept open.
//
// It is for tuning a look: edit a material or try a number, look, judge, edit again. `start` opens
// a bench: one page with three or four views, whose pictures are the first "before". Each `look`
// captures the views again and prints the path of one sheet, before beside after. It works out what
// the change needs: numbers are set on the live page (packages/render/debug/Tune.ts), and changed
// source files, or a number read only as the page loads, reload it, except the files the open page
// can take (the configuration's `rebuild`). For a gate or a stored reference use
// tools/kit/parity/capture-set.mjs; for one picture, tools/kit/capture.mjs.
//
// Usage:
//   node tools/kit/look.mjs start --views <a,b,c> [--view "name:query[::js]"]... [options]
//   node tools/kit/look.mjs look [--set name=value]... [--variant "label: name=value ..."]... [--with <look>]... [--name <label>] [--crop <c>]...
//   node tools/kit/look.mjs keep [<look>]
//   node tools/kit/look.mjs values [text]
//   node tools/kit/look.mjs clip <view> [--set name=value]... [--frames 48] [--every 4]
//   node tools/kit/look.mjs stop
//   node tools/kit/look.mjs look --variant "soft: post.tone.toe=0.2" --variant "hard: post.tone.toe=0.4"
//
// Options:
//   --views a,b          start: views of the views table (tools/kit/parity/tables.mjs), up to 6 in all
//   --view, --views-file start: ad-hoc views (tools/kit/parity/adhoc.mjs)
//   --url u              start: a running dev server of this checkout (default: one of its own)
//   --aa mode            start: the anti-aliasing mode (off); `taa` for what the player sees
//   --quality tier, --q "extra&query"   start: the reference tier, none
//   --size WxH@dpr       start: 1920x1080@1; 1920x1080@2, 4K, for the last look at a change
//   --idle min           start: closes the bench after so long without a command (45)
//   --crop c             start, look: a 1:1 crop, repeatable: `<anchor>` or `all` (the views' named crop
//                        anchors), `<view>:<anchor>`, or `<view>:x,y[,size]` (the centre as
//                        fractions of the frame, the size in pixels, 384). look's replace start's
//   --set name=value     look, clip: a tunable number, repeatable; `values` lists them
//   --variant "l: n=v"   look: one more picture with its own numbers, repeatable
//   --with look          look: an earlier look's pictures as one more column, repeatable
//   --name label         look: the look's name (default look-1, look-2, ...)
//   --frames n, --every k   clip: frames of a sixtieth of a second stepped (48), every k-th shown (4)
//
// Numbers. A look shows the kept numbers and its own --set (each variant: its own too); nothing
// else carries over from one look to the next. `keep` makes the last look (or the one named) the new
// "before": its pictures and its numbers. It does not write numbers into the source: do that, then
// look with no --set. Code cannot be varied within one look: edit, look, edit, look, then lay the
// earlier one beside with `--with look-1`.
//
// Old code is an error, never an old picture. Before a reload the bench fetches each changed file
// from the server and compares the text it was compiled from with the disk (tools/kit/look-page.mjs).
// Its own server, when behind, is restarted once and says so; with --url, or if that does not help,
// the look fails (exit 3). To see it fail, start from a server that watches nothing:
//   node --input-type=module -e "import { createServer } from 'vite'; await ( await createServer( { server: { host: '127.0.0.1', port: 6490, watch: { ignored: [ '**' ] } } } ) ).listen()"
//   then `start --url http://127.0.0.1:6490/ --views <v>`, edit a material, `look`.
//
// The pictures are paused frames (docs/reference/test-mode.md), captured as tools/kit/capture.mjs
// captures them: the pixels capture-set.mjs draws for the same views and size, but for a few pixels
// of what was edited after an edit the open page took. They have no anti-aliasing, because a rest
// of `taa` takes several times as long as the settled frame, and a whole view is averaged down on
// the sheet anyway. Crops show the raw pixels: judge fine edges and thin foliage with `--aa taa`,
// whose looks repeat only within the temporal tolerance. An ad-hoc view's js runs again at each
// visit and should only place the camera: no jump undoes anything else.
// `clip` shows motion: a sheet of frames of one view as the clock runs, stepped by
// tools/kit/parity/capture-clip.mjs on a page of its own.
//
// Output: `start` and `look` print what was done (numbers set live, or a reload and the files that
// caused it), the seconds and where they went, whether the world was generated again (a look edit
// that reached the generator's sources, or a browser profile with no cache of it for this server's
// address: tens of seconds), per view how much of the picture changed, then the sheet's path. A
// sheet is at most 2000 px on its long side, about what a model sees of an image: whole views
// reduced, a row per view. Crops go on a second sheet at 1:1.
// Files: artifacts/look/<start time>/ (the configuration's `output.look`), a folder of full-size
// PNGs per look beside the sheets, and bench.json in artifacts/look/ while a bench is open, readable
// by its user alone: it holds the token without which the bench refuses a command. A checkout (the
// one the working directory is in) has one bench at a time.
//
// GPU lock and browser: a headless page in a profile slot, run as a job (tools/kit/job.mjs; its log
// is artifacts/jobs/look.log). It takes a shared slot of the GPU lock per look and frees it; between looks
// the page's loop is stopped, so it draws nothing. `stop` ends the page and its server. A bench idle for
// more than ten seconds closes its page when another tool waits for a place among the open pages
// (tools/kit/capture-browser.mjs); the next look loads it again.
//
// Cost: `start` a page load and the views; a look with numbers about two seconds a view; a look with
// changed code a page load more (unless the open page takes it), and the compile of a large shader
// the browser has not seen (seconds); a clip a page load of its own.
//
// Exit codes: 0 done; 1 a look failed (the code does not compile, the page threw or logged an error,
// a wait ran out); 2 bad usage, no bench open, or one open already; 3 the server serves old code.
import './help.mjs';
import './qos.mjs';
import { randomBytes } from 'node:crypto';
import http from 'node:http';
import { execFile, execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import PROJECT from '../project.mjs';
import { ROOT, TOOLS, outputDir } from './root.mjs';

const SELF = fileURLToPath( import.meta.url );
const JOB = path.join( TOOLS, 'kit', 'job.mjs' );
// px
const SHEET = 2000, TEXT = 18;
// what tools/kit/img.py's sheet puts between tiles, and the label's row over each (its gap with it)
const GAP = 4, BAR = TEXT + 12;
const MAX_VIEWS = 6;
// ms: a bench without a command for so long gives its page's place to a tool that waits for one
const SPARE = 10000;
// carries the bench's token (bench.json)
const TOKEN = 'x-look-token';

class Usage extends Error {}

const checkout = ( () => {

	try { return execFileSync( 'git', [ 'rev-parse', '--show-toplevel' ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'ignore' ] } ).trim(); } catch { return ROOT; }

} )();
const HOME = outputDir( checkout, 'look' ), STATE = path.join( HOME, 'bench.json' ), LOG = path.join( outputDir( checkout, 'jobs' ), 'look.log' );

const LISTS = new Set( [ 'view', 'crop', 'set', 'variant', 'with' ] );
const OPTIONS = {
	start: [ 'views', 'view', 'views-file', 'url', 'aa', 'quality', 'q', 'size', 'idle', 'crop' ],
	look: [ 'set', 'variant', 'with', 'name', 'crop' ], keep: [], values: [], clip: [ 'set', 'frames', 'every' ], stop: [],
};

function parse( argv ) {

	const [ command, ...rest ] = argv;
	if ( ! OPTIONS[ command ] ) throw new Usage( `usage: look.mjs ${ Object.keys( OPTIONS ).join( '|' ) } (--help)` );
	const o = { _: [] };
	for ( let i = 0; i < rest.length; i ++ ) {

		if ( ! rest[ i ].startsWith( '--' ) ) { o._.push( rest[ i ] ); continue; }
		const k = rest[ i ].slice( 2 ), v = rest[ ++ i ];
		if ( ! OPTIONS[ command ].includes( k ) ) throw new Usage( `${ command }: unknown option --${ k } (--help)` );
		if ( v === undefined ) throw new Usage( `--${ k } needs a value` );
		if ( LISTS.has( k ) ) ( o[ k ] ??= [] ).push( v ); else o[ k ] = v;

	}
	if ( o._.length > ( { keep: 1, values: 1, clip: 1 }[ command ] ?? 0 ) ) throw new Usage( `${ command }: what is "${ o._.at( - 1 ) }"? (--help)` );
	return { command, o };

}

/** as { name: number } */
function numbers( list ) {

	return Object.fromEntries( list.map( ( text ) => {

		const cut = text.lastIndexOf( '=' ), value = Number( text.slice( cut + 1 ) );
		if ( cut < 1 || cut === text.length - 1 || ! Number.isFinite( value ) ) throw new Usage( `"${ text }": expected name=number` );
		return [ text.slice( 0, cut ), value ];

	} ) );

}

function variant( text ) {

	const cut = text.indexOf( ':' );
	if ( cut < 1 ) throw new Usage( `--variant "${ text }": expected "label: name=value ..."` );
	return { label: label( text.slice( 0, cut ).trim() ), values: numbers( text.slice( cut + 1 ).split( /[\s,]+/ ).filter( Boolean ) ) };

}

function label( text ) {

	if ( ! /^[\w.+-]+$/.test( text ) ) throw new Usage( `"${ text }": a look's name is letters, digits and . + - _` );
	return text;

}

const count = ( text, name ) => {

	if ( ! ( Number( text ) > 0 ) ) throw new Usage( `--${ name } ${ text }: a number over 0` );
	return Number( text );

};

// ------------------------------------------------------------------ the command's side

const readState = () => { try { return JSON.parse( readFileSync( STATE, 'utf8' ) ); } catch { return null; } };
const alive = ( pid ) => { try { process.kill( pid, 0 ); return true; } catch { return false; } };

/** Whether a bench's job runs that does not answer yet: one that loads, or waits for a place among the open pages. */
function starting() {

	if ( ! existsSync( LOG ) ) return false;
	const last = readFileSync( LOG, 'utf8' ).split( /^(?=\[job\] start )/m ).at( - 1 ), pid = Number( last.match( /^\[job\] start \S+ pid (\d+)/ )?.[ 1 ] );
	return pid > 0 && ! /^\[done\] /m.test( last ) && alive( pid );

}

/** Prints the lines the bench answers with; returns its exit code. */
function ask( state, command, o ) {

	return new Promise( ( resolve, reject ) => {

		const request = http.request( { host: '127.0.0.1', port: state.port, method: 'POST', path: `/${ command }`, headers: { [ TOKEN ]: state.token } }, ( response ) => {

			let text = '', code = 1;
			response.setEncoding( 'utf8' );
			response.on( 'data', ( chunk ) => {

				text += chunk;
				const lines = text.split( '\n' );
				text = lines.pop();
				for ( const line of lines ) { const m = JSON.parse( line ); if ( 'exit' in m ) code = m.exit; else console.log( m.say ); }

			} );
			response.on( 'end', () => resolve( code ) );
			response.on( 'error', () => reject( new Error( `the bench ended; its log: ${ LOG }` ) ) );

		} );
		request.on( 'error', () => reject( new Error( `the bench does not answer; its log: ${ LOG }` ) ) );
		request.end( JSON.stringify( o ) );

	} );

}

async function client( { command, o } ) {

	const state = readState(), open = state && alive( state.pid );
	if ( command === 'stop' ) {

		if ( ! open && ! starting() ) { console.log( 'no bench is open' ); return 0; }
		return spawnSync( process.execPath, [ JOB, 'stop', LOG ], { stdio: 'inherit' } ).status ?? 1;

	}
	if ( command !== 'start' ) {

		if ( ! open ) throw new Usage( `no bench is open in ${ checkout }: look.mjs start --views <a,b,c>` );
		numbers( o.set ?? [] );
		( o.variant ?? [] ).forEach( variant );
		return ask( state, command, o );

	}
	if ( open ) throw new Usage( `a bench is open here (views ${ state.views.join( ', ' ) }): use it, or look.mjs stop` );
	if ( starting() ) throw new Usage( `a bench of this checkout is starting, or waits for a place among the open pages (${ LOG }): wait for it, or look.mjs stop` );
	// checked here, so that a wrong option costs no page
	const { selectViews } = await import( './parity/adhoc.mjs' );
	if ( ! o.views && ! o.view && ! o[ 'views-file' ] ) throw new Usage( 'start needs --views <a,b,c>, --view or --views-file' );
	if ( o[ 'views-file' ] ) o[ 'views-file' ] = path.resolve( o[ 'views-file' ] );
	let views;
	try { views = selectViews( o ); } catch ( error ) { throw new Usage( error.message ); }
	if ( views.length > MAX_VIEWS ) throw new Usage( `${ views.length } views: a sheet shows at most ${ MAX_VIEWS }, three or four well` );
	if ( ! /^\d+x\d+(@[\d.]+)?$/.test( o.size ??= PROJECT.size ) ) throw new Usage( `bad --size ${ o.size }` );
	count( o.idle ??= '45', 'idle' );
	rmSync( STATE, { force: true } );
	const started = spawnSync( process.execPath, [ JOB, 'start', '--log', LOG, '--', process.execPath, SELF, 'bench', JSON.stringify( o ) ], { cwd: checkout, encoding: 'utf8' } );
	if ( started.status !== 0 ) throw new Error( `the bench's job did not start:\n${ started.stderr }${ started.stdout }` );
	for ( let deadline = Date.now() + 90000; ! readState(); ) {

		// (the wait for a place among the open pages may last many minutes and is no failure)
		if ( /waiting for a place\s*$/.test( readFileSync( LOG, 'utf8' ) ) ) deadline = Date.now() + 90000;
		if ( Date.now() > deadline || /^\[done\] /m.test( readFileSync( LOG, 'utf8' ) ) ) throw new Error( `the bench did not start; its log ends:\n${ readFileSync( LOG, 'utf8' ).split( '\n' ).slice( - 12 ).join( '\n' ) }` );
		await new Promise( ( r ) => setTimeout( r, 100 ) );

	}
	const code = await ask( readState(), 'first', {} );
	if ( code !== 0 ) spawnSync( process.execPath, [ JOB, 'stop', LOG ], { stdio: 'ignore' } );
	return code;

}

// ------------------------------------------------------------------ the bench's side

async function bench( o ) {

	const { selectViews, viewQuery, loadSignature } = await import( './parity/adhoc.mjs' );
	const { viewTable } = await import( './parity/tables.mjs' );
	const { LookPage, StaleError } = await import( './look-page.mjs' );
	const { leaseGpuLock, releaseGpuLock } = await import( './gpu-lock.mjs' );
	const { decodePng, compareFrames, pageWanted } = await import( './capture-browser.mjs' );
	const { encodePng } = await import( './png.mjs' );
	const { requireDevServer } = await import( './dev-server.mjs' );

	const dir = path.join( HOME, new Date().toISOString().slice( 0, 19 ).replace( /:/g, '-' ) );
	mkdirSync( dir, { recursive: true } );
	const views = selectViews( o );
	const [ , W, H, scale = 1 ] = o.size.match( /^(\d+)x(\d+)(?:@([\d.]+))?$/ ).map( Number ).map( ( v ) => v || undefined );
	const common = `debug&paused&t=12&quality=${ o.quality ?? PROJECT.quality }&aa=${ o.aa ?? 'off' }${ o.q ? `&${ o.q }` : '' }`;
	const signatures = new Set( views.map( ( v ) => loadSignature( viewQuery( v, common ) ) ) );
	if ( signatures.size > 1 ) throw new Usage( `the views need pages of their own (${ [ ...signatures ].join( ' | ' ) }): one bench, one set of load-time options` );

	// the server: its own, on a port it keeps, or the one given
	let server = null;
	const serve = ( port ) => {

		const r = spawnSync( process.execPath, [ path.join( TOOLS, 'kit', 'serve.mjs' ), 'dev', ...( port ? [ '--port', String( port ) ] : [] ) ], { cwd: checkout, encoding: 'utf8' } );
		const m = /^(http:\/\/[^\s]+:(\d+)\/)\s+log (.+?)\s+\(stop/m.exec( r.stdout );
		if ( ! m ) throw new Error( `the dev server did not start:\n${ r.stderr }${ r.stdout }` );
		server = { url: m[ 1 ], port: Number( m[ 2 ] ), log: m[ 3 ] };

	};
	const stopServer = () => { if ( server ) spawnSync( process.execPath, [ JOB, 'stop', server.log ], { stdio: 'ignore' } ); server = null; };
	// on every way out, a signal's included: capture-browser.mjs exits on one
	process.on( 'exit', () => { stopServer(); rmSync( STATE, { force: true } ); } );
	if ( o.url ) await requireDevServer( o.url, 'look.mjs' ); else serve();
	const base = ( o.url ?? server.url ).replace( /\/*$/, '/' );

	let say = console.log, waited = 0;
	const slot = async () => {

		const note = setTimeout( () => say( 'waiting for the GPU lock' ), 3000 );
		const { waitMs } = await leaseGpuLock( `look ${ path.basename( checkout ) }`, { shared: true, budget: 20000 } );
		clearTimeout( note );
		waited += waitMs;
		return waitMs;

	};
	const page = new LookPage( { base, checkout, width: W, height: H, scale, timeout: 60000, slot } );
	await page.open();

	// the looks by name: { label, values, files: { view: png }, crops: { view: anchors } }; `kept` is
	// the "before", `last` the names of the last look
	const looks = new Map();
	let kept = null, last = [], number = 0, sheets = 0;
	// the page's state: the view it stands at, the numbers it was loaded with and those read at load
	let at = null, loadedWith = {}, atLoad = new Set();
	const pictures = new Map();
	const pixels = ( look, view ) => {

		const file = look.files[ view ];
		if ( ! pictures.has( file ) ) pictures.set( file, decodePng( readFileSync( file ) ) );
		return pictures.get( file );

	};

	const tuneQuery = ( values ) => Object.keys( values ).length ? `&tune=${ Buffer.from( JSON.stringify( values ) ).toString( 'base64url' ) }` : '';
	const loadSet = ( values ) => JSON.stringify( Object.entries( values ).filter( ( [ n ] ) => atLoad.has( n ) ).sort() );
	const seconds = ( ms ) => `${ ( ms / 1000 ).toFixed( 1 ) } s`;

	/** Restarts its own server once when it serves old files. */
	async function prove( files ) {

		try { await page.sources.prove( files ); } catch ( error ) {

			if ( ! ( error instanceof StaleError ) || ! server ) throw error;
			say( `${ error.message }\nrestarting the dev server (it missed the edit: the system's file events may hang)` );
			const { port } = server;
			stopServer();
			serve( port );
			await page.sources.prove( files );

		}

	}

	/** returns what it did */
	async function capture( variants, folder ) {

		page.begin();
		waited = 0;
		const started = Date.now(), done = { live: 0, loads: [], why: null, files: [] };
		done.files = page.sources.changed();
		let reload = ! page.loaded ? 'the page was not up' : null;
		if ( done.files.length ) await prove( done.files );
		if ( ! reload && done.files.length && ! ( done.rebuilt = await page.rebuild( done.files ) ) ) reload = 'code changed';
		const names = new Set( ( page.loaded ? await page.tunables() : [] ).map( ( t ) => t.name ) );
		const check = () => {

			for ( const { values } of variants ) for ( const name of Object.keys( values ) ) if ( ! names.has( name ) ) {

				const like = [ ...names ].filter( ( n ) => n.includes( name ) || n.split( /[.@]/ ).pop() === name.split( /[.@]/ ).pop() ).slice( 0, 8 );
				throw new Usage( `no tunable number ${ name }${ like.length ? `; near it: ${ like.join( ', ' ) }` : '' } (look.mjs values <text>)` );

			}

		};
		// a changed file may bring a new name: then checked after the load
		if ( ! reload ) check();
		const load = async ( view, values ) => {

			done.loads.push( await page.load( viewQuery( view, common ) + tuneQuery( values ), viewTable.viewEval( view ) ) );
			await prove( page.sources.unproven() );
			loadedWith = values;
			at = view;
			names.clear();
			atLoad = new Set();
			for ( const t of await page.tunables() ) { names.add( t.name ); if ( t.load ) atLoad.add( t.name ); }
			check();

		};
		const results = variants.map( ( v ) => ( { ...v, files: {}, crops: {} } ) );
		// variants that differ in numbers read at load take a load each; the rest share the page, view by view
		let left = results.slice(), readyMs = 0;
		while ( left.length ) {

			if ( ! reload && ! left.some( ( v ) => loadSet( v.values ) === loadSet( loadedWith ) ) ) reload = 'a number read as the page loads';
			if ( reload ) {

				done.why ??= reload;
				await load( views[ 0 ], left[ 0 ].values );
				reload = null;

			}
			const group = left.filter( ( v ) => loadSet( v.values ) === loadSet( loadedWith ) );
			left = left.filter( ( v ) => ! group.includes( v ) );
			const from = Date.now(), lock = waited;
			// the view the page stands at first: it needs no jump
			for ( const view of [ ...views ].sort( ( a, b ) => ( b === at ) - ( a === at ) ) ) {

				await slot();
				if ( view !== at ) {

					// the tunables stay through a jump; the page's own `tune` must be named, as any
					// load-time option
					await page.jump( viewQuery( view, common ) + tuneQuery( loadedWith ), viewTable.viewEval( view ) );
					at = view;

				}
				for ( const v of group ) {

					const invalid = await page.tune( v.values );
					if ( invalid.length ) throw new Error( `${ v.label }: the page cannot use these numbers together: ${ invalid.map( ( i ) => `${ i.names.join( ', ' ) }: ${ i.why }` ).join( '; ' ) }` );
					const shot = await page.shoot();
					if ( shot.doubt ) say( `${ view } ${ v.label }: ${ shot.doubt }; take its picture with care` );
					mkdirSync( path.join( dir, folder( v ) ), { recursive: true } );
					writeFileSync( v.files[ view ] = path.join( dir, folder( v ), `${ view }.png` ), shot.png );
					v.crops[ view ] = shot.crops;

				}

			}
			readyMs += Date.now() - from - ( waited - lock );

		}
		return { ...done, results, readyMs, ms: Date.now() - started - waited, waitedMs: waited };

	}

	/** The change from `a` to `b` in a view, in words. */
	function change( a, b, view ) {

		const x = pixels( a, view ), { over: [ any,, over ] } = compareFrames( x, pixels( b, view ) );
		if ( ! any ) return 'identical';
		const share = 100 * over / ( x.width * x.height );
		return over ? `${ share.toFixed( share < 0.1 ? 3 : 1 ) } % of its pixels moved more than 2 levels` : `no pixel moved more than 2 levels (${ any } moved)`;

	}

	const img = async ( files, labels, out, ...rest ) => {

		// its packages from uv's cache, so that a look does not hang on the network; fetched when
		// they are not in it
		const run = ( ...offline ) => promisify( execFile )( 'uv', [ 'run', ...offline, path.join( TOOLS, 'kit', 'img.py' ), 'sheet', ...files, '--labels', labels.join( ',' ), '--text', String( TEXT ), '--out', out, ...rest ] );
		await run( '--offline' ).catch( () => run() );

	};
	const title = ( look ) => {

		const values = Object.entries( look.values ).map( ( [ n, v ] ) => `${ n }=${ v }` ).join( ' ' );
		return `${ look === kept && look.label !== 'before' ? `before (${ look.label })` : look.label }${ values ? `  ${ values }` : '' }`;

	};
	// a label ends before its picture does: a letter is about half as wide as it is high
	const fit = ( text, width ) => { const n = Math.floor( width / ( TEXT * 0.5 ) ); return ( text.length > n ? `${ text.slice( 0, n - 2 ) }..` : text ).replaceAll( ',', ';' ); };

	/** The grid of `n` views, its columns a divisor of `columns` when given, whose tiles are the
	 * widest on a sheet: { tile, cols }. */
	function grid( n, columns = null ) {

		let best = { tile: 0 };
		for ( let cols = 1; cols <= ( columns ?? n ); cols ++ ) {

			if ( columns && columns % cols ) continue;
			const tile = Math.floor( Math.min( ( SHEET - GAP * ( cols - 1 ) ) / cols, ( SHEET / Math.ceil( n / cols ) - BAR ) * W / H ) );
			if ( tile > best.tile ) best = { tile, cols };

		}
		return best;

	}

	/** `columns` are looks; returns the paths of their sheet and the crops'. */
	async function sheet( columns, crops ) {

		const id = ++ sheets;
		// a row per view; the columns of a single view, or a single column's views, wrap to fill the sheet
		const cells = views.flatMap( ( view ) => columns.map( ( look ) => ( { view, look } ) ) );
		const best = grid( cells.length, views.length === 1 || columns.length === 1 ? null : columns.length );
		const main = path.join( dir, `sheet-${ id }.png` );
		await img( cells.map( ( c ) => c.look.files[ c.view ] ), cells.map( ( c ) => fit( `${ c.view }: ${ title( c.look ) }`, best.tile ) ), main, '--cols', String( best.cols ), '--width', String( best.tile ) );
		const out = [ main ];
		if ( ! crops.length ) return out;

		// the crops: the same box from every column, side by side, as many groups across as fit
		const groups = boxes( crops, columns );
		if ( ! groups.length ) return out;
		const width = Math.max( ...groups.map( ( g ) => g.box.w ) ), height = Math.max( ...groups.map( ( g ) => g.box.h ) );
		const across = Math.max( 1, Math.floor( SHEET / ( ( width + GAP ) * columns.length ) ) ), down = Math.max( 1, Math.floor( SHEET / ( height + BAR ) ) );
		const shown = groups.slice( 0, across * down );
		if ( shown.length < groups.length ) say( `${ groups.length } crops do not fit on one sheet at 1:1: the first ${ shown.length } are shown (left out: ${ groups.slice( shown.length ).map( ( g ) => g.name ).join( ', ' ) })` );
		if ( ( width + GAP ) * columns.length > SHEET ) say( `the crops' sheet is wider than ${ SHEET } px: ask for smaller crops or fewer columns` );
		const cut = path.join( dir, `crops-${ id }` );
		mkdirSync( cut, { recursive: true } );
		const files = [], labels = [];
		shown.forEach( ( g, i ) => columns.forEach( ( look, j ) => {

			const { width: iw, data } = pixels( look, g.view ), { x, y, w, h } = g.box, part = Buffer.alloc( w * h * 3 );
			for ( let r = 0; r < h; r ++ ) part.set( data.subarray( ( ( y + r ) * iw + x ) * 3, ( ( y + r ) * iw + x + w ) * 3 ), r * w * 3 );
			writeFileSync( files[ files.length ] = path.join( cut, `${ i }-${ j }.png` ), encodePng( { width: w, height: h, data: part }, 1 ) );
			labels.push( fit( j ? title( look ) : `${ g.name }: ${ title( look ) }`, w ) );

		} ) );
		const second = path.join( dir, `crops-${ id }.png` );
		await img( files, labels, second, '--cols', String( Math.min( across, shown.length ) * columns.length ), '--scale', '1' );
		return [ ...out, second ];

	}

	/** The crops asked for as [ { name, view, box } ], the boxes in pixels of the capture. */
	function boxes( crops, columns ) {

		const FW = Math.round( W * scale ), FH = Math.round( H * scale ), out = [], unknown = [];
		const place = ( name, view, x, y, w, h ) => out.push( { name, view, box: { x: Math.max( 0, Math.min( Math.round( x ), FW - w ) ), y: Math.max( 0, Math.min( Math.round( y ), FH - h ) ), w, h } } );
		for ( const text of crops ) {

			const cut = text.indexOf( ':' ), view = cut > 0 ? text.slice( 0, cut ) : null, what = text.slice( cut + 1 );
			if ( view && ! views.includes( view ) ) throw new Usage( `--crop ${ text }: ${ view } is not a view of this bench (${ views.join( ', ' ) })` );
			const spot = /^([\d.]+),([\d.]+)(?:,(\d+))?$/.exec( what );
			if ( spot ) {

				if ( ! view ) throw new Usage( `--crop ${ text }: name the view, <view>:x,y[,size]` );
				const size = Math.min( Number( spot[ 3 ] ?? 384 ), FH, SHEET >> 1 );
				place( `${ view } ${ spot[ 1 ] };${ spot[ 2 ] }`, view, spot[ 1 ] * FW - size / 2, spot[ 2 ] * FH - size / 2, size, size );
				continue;

			}
			let found = 0;
			for ( const v of view ? [ view ] : views ) for ( const [ name, a ] of Object.entries( columns.at( - 1 ).crops[ v ] ?? {} ) ) {

				if ( what !== 'all' && name !== what ) continue;
				found ++;
				if ( a.missing ) say( `crop ${ v } ${ name }: ${ a.missing }` ); else place( `${ v } ${ name }`, v, a.x, a.y, a.w, a.h );

			}
			if ( ! found ) unknown.push( text );

		}
		if ( unknown.length ) throw new Usage( `no crop anchor ${ unknown.join( ', ' ) }; the views' own: ${ views.map( ( v ) => `${ v } (${ Object.keys( columns.at( - 1 ).crops[ v ] ?? {} ).join( ', ' ) || 'none' })` ).join( ', ' ) }` );
		return out;

	}

	function report( did, sheetMs, head ) {

		const how = did.why === 'first' ? 'the first load' : did.why ? `reloaded: ${ did.why === 'code changed' ? `${ did.files.length } file${ did.files.length > 1 ? 's' : '' } changed (${ did.files.slice( 0, 4 ).map( ( f ) => page.sources.name( f ) ).join( ', ' ) }${ did.files.length > 4 ? ', ...' : '' })` : did.why }` : did.rebuilt ? `no reload: ${ did.files.map( ( f ) => page.sources.name( f ) ).join( ', ' ) } taken by the open page` : 'no reload: numbers set live';
		const loads = did.loads.reduce( ( s, l ) => s + l.ms, 0 ), world = did.loads.reduce( ( s, l ) => s + l.worldMs, 0 );
		say( `${ head }: ${ how }; ${ seconds( did.ms + sheetMs ) } (${ did.loads.length ? `load ${ seconds( loads ) }, of it to the world ${ seconds( world ) }; ` : '' }pictures ${ seconds( did.readyMs ) }; sheet ${ seconds( sheetMs ) })${ did.waitedMs > 500 ? `, and ${ seconds( did.waitedMs ) } waiting for the GPU lock` : '' }` );
		if ( did.loads.some( ( l ) => l.generated ) ) say( 'the world was generated again: the change reached its generator, or no cache held it' );

	}

	// what the page logged as errors fails the look, whose pictures are still shown
	const verdict = () => {

		if ( ! page.errors.length ) return 0;
		// one fault met on several paths differs in its stack alone
		const errors = new Map( page.errors.map( ( e ) => [ e.split( '\n' )[ 0 ], e ] ) );
		say( `the page logged errors:\n${ [ ...errors.values() ].slice( 0, 8 ).map( ( e ) => `  ${ e.slice( 0, 600 ) }` ).join( '\n' ) }` );
		return 1;

	};
	const named = ( name ) => looks.get( name ) ?? ( () => { throw new Usage( `no look ${ name }; there are: ${ [ ...looks.keys() ].join( ', ' ) }` ); } )();

	const commands = {

		async first() {

			const did = await capture( [ { label: 'before', values: {} } ], () => 'before' );
			kept = did.results[ 0 ];
			looks.set( 'before', kept );
			last = [ 'before' ];
			releaseGpuLock();
			const t = Date.now(), files = await sheet( [ kept ], o.crop ?? [] );
			report( { ...did, why: 'first' }, Date.now() - t, `bench open at ${ base }, views ${ views.join( ', ' ) }` );
			say( files.join( '\n' ) );
			return verdict();

		},

		async look( a ) {

			if ( ! kept ) throw new Usage( 'the bench has no "before": its start failed; stop it and start again' );
			const own = numbers( a.set ?? [] );
			const list = ( a.variant ?? [] ).map( variant ).map( ( v ) => ( { label: v.label, values: { ...kept.values, ...own, ...v.values } } ) );
			if ( list.length && a.name ) throw new Usage( '--name names a look without variants: each variant has its label' );
			const beside = ( a.with ?? [] ).map( named );
			if ( ! list.length ) list.push( { label: a.name ? label( a.name ) : `look-${ ++ number }`, values: { ...kept.values, ...own } } );
			const labels = list.map( ( v ) => v.label );
			if ( new Set( labels ).size < labels.length ) throw new Usage( 'two variants have the same label' );
			for ( const l of labels ) if ( looks.has( l ) ) throw new Usage( `there is a look ${ l } already: give another name` );
			// a value equal to the page's default is still told apart: the numbers are the look's
			// own
			const did = await capture( list, ( v ) => v.label );
			releaseGpuLock();
			for ( const r of did.results ) looks.set( r.label, r );
			last = labels;
			const t = Date.now(), columns = [ kept, ...beside, ...did.results ], writing = sheet( columns, a.crop ?? o.crop ?? [] );
			// counted while the sheet is written
			const changes = did.results.flatMap( ( r ) => views.map( ( v ) => `  ${ list.length > 1 ? `${ r.label }, ` : '' }${ v }: ${ change( kept, r, v ) }` ) );
			const files = await writing;
			report( did, Date.now() - t, labels.join( ', ' ) );
			say( `against ${ title( kept ) }:\n${ changes.join( '\n' ) }` );
			const late = page.sources.changed();
			if ( late.length ) say( `saved during the look, so its pictures may not show it: ${ late.map( ( f ) => page.sources.name( f ) ).join( ', ' ) }; look again` );
			say( files.join( '\n' ) );
			// only the "before" is compared again and again
			for ( const file of pictures.keys() ) if ( ! Object.values( kept.files ).includes( file ) ) pictures.delete( file );
			return verdict();

		},

		async keep( a ) {

			if ( ! a._.length && last.length > 1 ) throw new Usage( `the last look had variants: keep one of ${ last.join( ', ' ) }` );
			const look = named( a._[ 0 ] ?? last[ 0 ] );
			const changed = page.sources.changed();
			if ( ! a._.length && changed.length ) throw new Usage( `${ changed.map( ( f ) => page.sources.name( f ) ).join( ', ' ) } changed since the last look: look first, or name the look to keep` );
			kept = look;
			pictures.clear();
			const values = Object.entries( look.values ).map( ( [ n, v ] ) => `${ n }=${ v }` );
			say( `${ look.label } is the new "before"${ values.length ? `; every look now starts from ${ values.join( ', ' ) }` : '' }` );
			return 0;

		},

		async values( a ) {

			if ( ! page.loaded ) throw new Error( 'the page is not up: look once first' );
			const all = await page.tunables(), text = a._[ 0 ] ?? '', found = all.filter( ( t ) => t.name.includes( text ) );
			if ( ! text ) {

				const groups = {};
				for ( const t of all ) { const g = t.name.split( '.' ).slice( 0, 2 ).join( '.' ); groups[ g ] = ( groups[ g ] ?? 0 ) + 1; }
				say( `${ all.length } tunable numbers; look.mjs values <text> lists those whose name holds it:\n${ Object.entries( groups ).map( ( [ g, n ] ) => `  ${ g } (${ n })` ).join( '\n' ) }` );

			} else say( found.map( ( t ) => `${ t.name } = ${ kept?.values[ t.name ] ?? t.default }${ t.min !== null || t.max !== null ? `  [${ t.min ?? '' }..${ t.max ?? '' }]` : '' }${ t.load ? '  (reloads the page)' : '' }` ).join( '\n' ) || `no tunable number's name holds "${ text }"` );
			return 0;

		},

		async clip( a ) {

			const view = a._[ 0 ];
			if ( ! views.includes( view ) ) throw new Usage( `clip <view>: one of ${ views.join( ', ' ) }` );
			const frames = count( a.frames ?? 48, 'frames' ), every = count( a.every ?? 4, 'every' );
			const values = { ...kept?.values, ...numbers( a.set ?? [] ) }, started = Date.now(), out = path.join( dir, `clip-${ ++ sheets }` );
			await prove( page.sources.changed() );
			const extra = [ o.q, tuneQuery( values ).slice( 1 ) ].filter( Boolean ).join( '&' );
			// (the clip's page needs a place among the open ones, which this one may be holding)
			await page.park();
			// its table's clip for footage: the view's own pose, the scene running
			const r = spawnSync( process.execPath, [ path.join( TOOLS, 'kit', 'parity', 'capture-clip.mjs' ), 'look', '--url', base, '--clip', 'shot', '--view', view, '--crops', '', '--full', 'all',
				'--frames', String( frames ), '--every', String( every ), '--aa', o.aa ?? 'taa', '--quality', o.quality ?? PROJECT.quality, '--size', o.size, '--out', out, ...( extra ? [ '--q', extra ] : [] ) ], { cwd: checkout, encoding: 'utf8' } );
			if ( r.status !== 0 ) throw new Error( `capture-clip.mjs failed:\n${ r.stderr }${ r.stdout }` );
			const shown = Array.from( { length: Math.ceil( frames / every ) }, ( _, i ) => i * every );
			const best = grid( shown.length );
			await img( shown.map( ( i ) => path.join( out, 'full', `${ i }.png` ) ), shown.map( ( i ) => `${ view } ${ ( i / 60 ).toFixed( 2 ) } s` ), `${ out }.png`, '--cols', String( best.cols ), '--width', String( best.tile ) );
			say( `${ shown.length } frames over ${ ( frames / 60 ).toFixed( 2 ) } s of the scene's time, in ${ seconds( Date.now() - started ) }\n${ out }.png` );
			return 0;

		},

	};

	// one command at a time, each keeping the bench open for another --idle minutes
	let queue = Promise.resolve(), idle = null, since = Date.now();
	// an idle bench still holds its page's gigabytes: it closes the page when another tool waits for one
	setInterval( () => {

		const waited = () => page.browser && Date.now() - since > SPARE && pageWanted();
		if ( waited() ) queue = queue.then( async () => { if ( waited() ) { console.log( 'idle: the page gives its place to another tool' ); await page.park(); } } );

	}, 2000 );
	const rearm = () => {

		since = Date.now();
		clearTimeout( idle );
		idle = setTimeout( async () => { console.log( `closed after ${ o.idle } min without a command` ); await page.park(); process.exit( 0 ); }, Number( o.idle ) * 60000 );

	};
	const token = randomBytes( 32 ).toString( 'hex' );
	const listener = http.createServer( ( request, response ) => {

		// any page in a browser on this machine can post here; only a reader of bench.json has the
		// token
		if ( request.headers[ TOKEN ] !== token || request.headers.origin !== undefined ) { response.writeHead( 403, { connection: 'close' } ).end(); return; }

		let body = '';
		request.setEncoding( 'utf8' );
		request.on( 'data', ( d ) => { body += d; } );
		request.on( 'end', () => { queue = queue.then( async () => {

			clearTimeout( idle );
			since = Infinity;
			const command = commands[ request.url.slice( 1 ) ];
			say = ( text ) => { console.log( text ); response.write( JSON.stringify( { say: text } ) + '\n' ); };
			let exit = 2;
			try {

				if ( ! page.browser && request.url === '/look' ) await page.open();
				exit = command ? await command( JSON.parse( body ) ) : 2;

			} catch ( error ) {

				exit = error instanceof StaleError ? 3 : error instanceof Usage ? 2 : 1;
				say( error.message );
				// a page that failed half way is loaded afresh by the next look
				if ( exit !== 2 ) page.loaded = false;

			}
			await page.rest();
			releaseGpuLock();
			response.end( JSON.stringify( { exit } ) + '\n' );
			rearm();

		} ); } );

	} );
	listener.listen( 0, '127.0.0.1', () => {

		writeFileSync( STATE, JSON.stringify( { pid: process.pid, port: listener.address().port, token, url: base, views, dir } ) + '\n', { mode: 0o600 } );
		rearm();

	} );

}

try {

	if ( process.argv[ 2 ] === 'bench' ) await bench( JSON.parse( process.argv[ 3 ] ) );
	else process.exitCode = await client( parse( process.argv.slice( 2 ) ) );

} catch ( error ) {

	console.error( error.message );
	process.exit( error instanceof Usage ? 2 : 1 );

}

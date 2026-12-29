// The browser of the tools that take pictures of a page: a profile that keeps its caches, and a place among the open pages.
//
// Profile slots. Each capture runs in a persistent browser profile instead of a fresh one, so the
// page's own caches (IndexedDB) and the browser's GPU shader cache hit
// from the second load on: a cache miss compiles every shader again. A
// profile serves one browser at a time, so the profiles are slots, `<root>/<browser build>/<n>`, each
// taken with its own lock: the directory `<n>.lock` (mkdir is atomic) holding owner.json (pid), stale
// once that process is gone. The slots are independent of tools/kit/gpu-lock.mjs (taken after it,
// held only while the browser runs).
// - Affinity: a slot is warm for the pages it has served, not for every page (what is stored is per
//   origin, so per preview port). A caller that names its page (`url`) takes the slots that page used
//   last first: `<root>/<browser build>/affinity.json` maps the page's origin plus its build's id (a
//   hash of the page's HTML without the query: a production build's names its hashed bundles; the URL
//   alone when it cannot be read) to the slots it ran in, most recent first. The capture takes the
//   first of them that is free, else the lowest free slot, and moves the slot it took to the front. A
//   list rather than one slot, so that n jobs at once on one page find their n warm slots again. The
//   file is rewritten whole (by rename) on each launch; a lost race between two launches only drops
//   one record, which costs a cold slot, never a wrong capture.
// - Open pages are limited (`pageLimit`), because each holds gigabytes from its load to its close,
//   drawing or not: more of them than fit in memory make the machine swap, and then every page waits
//   for the disk with the CPU and the GPU half idle. The GPU lock cannot see this, since it counts
//   the pages that draw. A profile slot is a place among them: a page past the limit waits its turn,
//   first come, first served, before its browser starts. The limit is a page per PAGE_MEMORY of this
//   machine's memory, or the number in the file `<root>/<browser build>/limit`, read at every look,
//   and one while the user plays. What else runs on the machine counts too: a page beside another waits
//   until PAGE_NEEDS of memory is left. Where the graphics card runs out of it, work can go on there
//   without end, which no kill stops and which takes the whole machine down.
// - Take the place before the GPU lock (`reservePage`, then acquireGpuLock, then launchCapture): the
//   other way round, two tools that hold the GPU would wait for the pages of two that wait for the
//   GPU. A process that holds the lock all the same, itself or through the process that started it,
//   does not wait, and the lock bounds how many of those there are.
// - The browser build is in the path because a profile does not move between browser versions:
//   Playwright's Chromium is named by its install folder (`chromium-1243`), a CHROME_PATH browser
//   by its `--version` output.
// - The root is `artifacts/.capture-profiles` of the main checkout (git's common directory; the
//   configuration's `output.profiles`), so every worktree shares the warm slots;
//   <prefix>CAPTURE_PROFILES (the configuration's `machine.envPrefix`, then the name) moves it. Safe to delete.
// - What the profile keeps cannot change a capture: the shader cache is keyed on the
//   shader, and each preview port is its own origin. The HTTP cache
//   revalidates (Vite's dev and preview servers send `no-cache`). localStorage and sessionStorage
//   (whatever a page remembers) are cleared before every page's scripts run.
//
// `pngCapturer` takes a page's picture through CDP, from Chrome's fast PNG encoder. Its session drops the
// page's device metrics: a clipped `Page.captureScreenshot` emulates the clip on its own session and then
// restores that session's emulation, which is none, so Playwright's override (its deviceScaleFactor) is
// gone and `window.devicePixelRatio` reads 1. So the capturer's close() takes a Playwright screenshot of
// one pixel (whose own clip emulation is restored to Playwright's metrics) and waits until the page reads
// the ratio it had before.
import './qos.mjs';
import { chromium } from './gentle-pages.mjs';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import PROJECT from '../project.mjs';
import { lockState } from './gpu-lock.mjs';
import { patient, playing } from './playing.mjs';
import { takeTurn } from './turn.mjs';
import { ROOT as REPO, outputDir } from './root.mjs';

// as the project's configuration names them; passed in, since a closure run in the page sees
// nothing of node's scope
const PAGE = PROJECT.page;

/** Rendered frames a scene is waited for. */
const READY_FRAMES = 60;

export const LAUNCH_ARGS = [ '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-webgpu', '--disable-gpu-vsync', '--disable-frame-rate-limit' ];

/** Bytes of memory for each open page (see the header): the machine has more to hold than pages. */
const PAGE_MEMORY = 18 * 1024 ** 3;
/** What a page of the open world takes, with its browser. */
const PAGE_NEEDS = 11 * 1024 ** 3;
/** The cores a page is told it has. A page starts a worker for nearly each one, and with all of the machine's, two pages at once leave
 * nothing for the rest of it. */
const PAGE_CORES = 8;

function profileRoot() {

	const profiles = process.env[ `${ PROJECT.machine.envPrefix }CAPTURE_PROFILES` ];
	if ( profiles ) return path.resolve( profiles );
	let main = REPO;
	try {

		const common = execFileSync( 'git', [ 'rev-parse', '--path-format=absolute', '--git-common-dir' ], { cwd: REPO, encoding: 'utf8', timeout: 5000 } ).trim();
		if ( path.basename( common ) === '.git' ) main = path.dirname( common );

	} catch { /* not a git checkout: this one */ }
	return outputDir( main, 'profiles' );

}

// profiles do not move between versions
function browserBuild() {

	const exe = process.env.CHROME_PATH || chromium.executablePath();
	if ( ! process.env.CHROME_PATH ) {

		const install = exe.split( path.sep ).find( ( part ) => /^chromium[-_]\d+$/.test( part ) );
		if ( install ) return install;

	}
	let version = '';
	try { version = execFileSync( exe, [ '--version' ], { encoding: 'utf8', timeout: 10000 } ).trim(); } catch { /* named by its path alone */ }
	return ( version || exe ).replace( /[^A-Za-z0-9.]+/g, '-' ).replace( /^-|-$/g, '' ).slice( 0, 80 );

}

function alive( pid ) {

	if ( ! ( pid > 0 ) ) return false;
	try { process.kill( pid, 0 ); return true; } catch ( error ) { return error.code === 'EPERM'; }

}

const readJson = ( file ) => {

	try { return JSON.parse( readFileSync( file, 'utf8' ) ); } catch { return null; }

};

// false when another live process holds it
function tryTake( lock ) {

	try {

		mkdirSync( lock );

	} catch ( error ) {

		if ( error.code !== 'EEXIST' ) throw error;
		const owner = readJson( path.join( lock, 'owner.json' ) );
		// a lock without its owner file yet is being taken; after 10 s it was abandoned
		let age = 0;
		try { age = Date.now() - statSync( lock ).mtimeMs; } catch { return false; }
		if ( owner ? alive( owner.pid ) : age < 10000 ) return false;
		// move the stale lock aside, then check it is still the one judged stale (two processes may
		// both find it stale, and the slower must not delete the faster one's fresh lock)
		const aside = `${ lock }.stale-${ process.pid }-${ Date.now() }`;
		try { renameSync( lock, aside ); } catch { return false; }
		const moved = readJson( path.join( aside, 'owner.json' ) );
		if ( moved && moved.pid !== owner?.pid && alive( moved.pid ) ) {

			try { renameSync( aside, lock ); } catch { /* its place was taken meanwhile */ }
			return false;

		}
		rmSync( aside, { recursive: true, force: true } );
		return tryTake( lock );

	}
	writeFileSync( path.join( lock, 'owner.json' ), JSON.stringify( { pid: process.pid, label: path.basename( process.argv[ 1 ] ?? 'node' ), start: new Date().toISOString(), place: true } ) );
	return true;

}

async function affinityKey( url ) {

	const page = new URL( url );
	page.search = '';
	page.hash = '';
	try {

		const response = await fetch( page, { signal: AbortSignal.timeout( 5000 ) } );
		if ( response.ok ) return `${ page.origin } ${ createHash( 'sha1' ).update( await response.text() ).digest( 'hex' ).slice( 0, 12 ) }`;

	} catch { /* unreadable: keyed by the URL */ }
	return page.href;

}

// the page's recent slots first, then the lowest free one; records the one taken
async function takeSlot( dir, url ) {

	const file = path.join( dir, 'affinity.json' );
	const key = url ? await affinityKey( url ) : null;
	const recent = key ? readJson( file )?.[ key ] ?? [] : [];
	let slot = recent.find( ( n ) => tryTake( path.join( dir, `${ n }.lock` ) ) );
	if ( slot === undefined ) {

		slot = 0;
		while ( ! tryTake( path.join( dir, `${ slot }.lock` ) ) ) slot ++;

	}
	if ( key ) {

		const map = readJson( file ) ?? {};
		map[ key ] = [ slot, ...( map[ key ] ?? [] ).filter( ( n ) => n !== slot ) ];
		const tmp = `${ file }.${ process.pid }`;
		writeFileSync( tmp, JSON.stringify( map, null, '\t' ) + '\n' );
		renameSync( tmp, file );

	}
	return slot;

}

const profileDir = () => path.join( profileRoot(), browserBuild() );
const list = ( dir ) => { try { return readdirSync( dir ); } catch { return []; } };

/** How many pages may be open at once on this machine (see the header). */
function pageLimit( dir = profileDir() ) {

	if ( playing() ) return 1;
	let set = NaN;
	try { set = Number( readFileSync( path.join( dir, 'limit' ), 'utf8' ) ); } catch { /* the machine's own */ }
	return Number.isInteger( set ) && set > 0 ? set : Math.max( 1, Math.floor( os.totalmem() / PAGE_MEMORY ) );

}

// (a slot without `place` is an older copy's, which waits for nobody: waiting for it could be for ever)
const openPages = ( dir ) => list( dir ).filter( ( f ) => f.endsWith( '.lock' ) ).map( ( f ) => readJson( path.join( dir, f, 'owner.json' ) ) ).filter( ( o ) => o?.place && alive( o.pid ) ).length;

const queueOf = ( dir ) => path.join( dir, 'waiting' );

function holdsGpuLock() {

	const holders = new Set( lockState().holders.map( ( h ) => h.pid ) );
	if ( ! holders.size ) return false;
	let parents = new Map();
	try { parents = new Map( execFileSync( 'ps', [ '-axo', 'pid=,ppid=' ], { encoding: 'utf8', timeout: 5000 } ).trim().split( '\n' ).map( ( l ) => l.trim().split( /\s+/ ).map( Number ) ) ); } catch { /* this process alone */ }
	for ( let pid = process.pid, n = 0; pid > 1 && n < 64; pid = parents.get( pid ), n ++ ) if ( holders.has( pid ) ) return true;
	return false;

}

// Resolves to a function that lets the next one look for a place, once this one's slot is taken.
/** How much memory a new page can have without anything being pushed out to the disk. */
function memoryLeft() {

	if ( process.platform !== 'darwin' ) return os.freemem();
	// ( what macOS calls free is next to nothing: it keeps what it has read until somebody asks for the room )
	const said = execFileSync( '/usr/bin/vm_stat', { encoding: 'utf8' } ), pages = ( name ) => Number( new RegExp( `^Pages ${ name }:\\s+(\\d+)`, 'm' ).exec( said )?.[ 1 ] ?? 0 );
	return [ 'free', 'inactive', 'speculative', 'purgeable' ].reduce( ( sum, name ) => sum + pages( name ), 0 ) * Number( /page size of (\d+)/.exec( said )?.[ 1 ] ?? 16384 );

}

const waitForPlace = async ( dir ) => holdsGpuLock() ? () => {} : takeTurn( queueOf( dir ), {
	free: () => openPages( dir ) < pageLimit( dir ) && ( openPages( dir ) === 0 || memoryLeft() >= PAGE_NEEDS ),
	onWait: () => console.error( `[pages] ${ openPages( dir ) } of ${ pageLimit( dir ) } pages open, ${ ( memoryLeft() / 1024 ** 3 ).toFixed( 0 ) } GB of memory left: waiting for a place` ),
} );

let held = null;
function release() {

	if ( held ) rmSync( held, { recursive: true, force: true } );
	held = null;

}
let installed = false;
function installRelease() {

	if ( installed ) return;
	installed = true;
	process.on( 'exit', release );
	for ( const [ signal, code ] of [ [ 'SIGINT', 130 ], [ 'SIGTERM', 143 ], [ 'SIGHUP', 129 ] ] ) {

		process.on( signal, () => { release(); process.exit( code ); } );

	}

}

let reserved = null;
/** Takes this process's place among the open pages, before it asks for the GPU lock (see the header);
 * the next launchCapture opens its page there. `url`: as launchCapture's. */
export async function reservePage( { url = null } = {} ) {

	const dir = profileDir();
	mkdirSync( dir, { recursive: true } );
	installRelease();
	const next = await waitForPlace( dir );
	const slot = await takeSlot( dir, url );
	held = path.join( dir, `${ slot }.lock` );
	next();
	reserved = { dir, slot };

}

/** Launches the capture browser in a free profile slot (that of `url`'s page first: see the header),
 * with one page of the given viewport and device scale factor. `args` are its switches
 * ; `headless: false` opens a window on the real
 * display. Returns { context, page, version, slot, profile, close }: `version` as Playwright's
 * browser.version() reports it, `close()` closes the
 * browser and frees the slot. Waits for a place among the open pages (reservePage). */
export async function launchCapture( { viewport, deviceScaleFactor = 1, args = LAUNCH_ARGS, url = null, headless = true } ) {

	if ( ! reserved ) await reservePage( { url } );
	const { dir, slot } = reserved;
	reserved = null;
	const profile = path.join( dir, String( slot ) );
	let context;
	try {

		// Playwright's full Chromium (`npx playwright install chromium`; the headless shell may lack
		// WebGPU), or another build through CHROME_PATH; no vsync, so frame times measure the GPU
		context = await chromium.launchPersistentContext( profile, {
			headless,
			...( process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chromium' } ),
			args, viewport, deviceScaleFactor,
		} );

	} catch ( error ) {

		release();
		throw error;

	}
	await context.addInitScript( ( cores ) => {

		const own = navigator.hardwareConcurrency;
		Object.defineProperty( navigator, 'hardwareConcurrency', { get: () => Math.min( own, cores ) } );
		if ( window !== window.top ) return;
		try { localStorage.clear(); sessionStorage.clear(); } catch { /* storage unavailable */ }

	}, PAGE_CORES );
	const page = context.pages()[ 0 ] ?? await context.newPage();
	// a persistent context has no Browser object to ask: the same string through the protocol
	const cdp = await context.newCDPSession( page );
	const { product } = await cdp.send( 'Browser.getVersion' );
	await cdp.detach();
	const version = product.slice( product.indexOf( '/' ) + 1 );
	return {
		context, page, version, slot, profile,
		async close() {

			try { await context.close(); } finally { release(); }

		},
	};

}

/** Waits for `frames` frames rendered since this call and for the loading screen gone (see the
 * header). */
export async function waitForScene( page, { frames = READY_FRAMES, wait = 0, settle = 0, timeout = 60000 } = {} ) {

	const from = await page.evaluate( ( n ) => window[ n.handle ]?.renderer.info.frame ?? window[ n.diagnostics ]?.frame ?? 0, PAGE );
	if ( wait > 0 ) await page.waitForTimeout( wait );
	await page.waitForFunction( ( { f, n } ) => {

		if ( ( window[ n.handle ]?.renderer.info.frame ?? window[ n.diagnostics ]?.frame ?? 0 ) < f ) return false;
		const loading = document.getElementById( n.loading );
		return ! loading || getComputedStyle( loading ).opacity === '0';

	}, { f: from + frames, n: PAGE }, { timeout, polling: 'raf' } );
	if ( settle > 0 ) await page.waitForTimeout( settle );

}

/** On a CDP session of its own: `capture( clip )` returns the PNG of the viewport, or of `clip` ({
 * x, y, width, height } in CSS px, trimmed to the viewport as Playwright trims it), at the page's
 * pixel ratio. `close()` detaches and gives the page its device metrics back (see the header); call
 * it before anything reads `devicePixelRatio`. */
export async function pngCapturer( page, { timeout = 60000 } = {} ) {

	const cdp = await page.context().newCDPSession( page );
	// a CDP session of its own has no device metrics override: its scale 1 is CSS pixels, so the
	// clip's scale is the page's ratio
	const { width, height } = page.viewportSize();
	const scale = await page.evaluate( () => devicePixelRatio );
	return {
		scale,
		async capture( clip = null ) {

			let c = { x: 0, y: 0, width, height };
			if ( clip ) {

				const x = Math.max( 0, Math.min( clip.x, width ) ), y = Math.max( 0, Math.min( clip.y, height ) );
				const x2 = Math.max( 0, Math.min( clip.x + clip.width, width ) ), y2 = Math.max( 0, Math.min( clip.y + clip.height, height ) );
				c = { x, y, width: Math.floor( x2 - x + 1e-3 ), height: Math.floor( y2 - y + 1e-3 ) };

			}
			const { data } = await cdp.send( 'Page.captureScreenshot', { format: 'png', optimizeForSpeed: true, clip: { ...c, scale }, captureBeyondViewport: false } );
			return Buffer.from( data, 'base64' );

		},
		async close() {

			await cdp.detach().catch( () => {} );
			// a screenshot of one pixel through Playwright's own session applies its metrics again
			await page.screenshot( { clip: { x: 0, y: 0, width: 1, height: 1 }, timeout } );
			await page.waitForFunction( ( ratio ) => devicePixelRatio === ratio, scale, { timeout } );

		},
	};

}

// when `orLost` gives a page up: ms, and `frames` rendered frames
const LOST = { boot: 20000, up: 150000, still: 60000, frames: 400 };

/** What `work` (a promise that waits for the page) resolves to, unless the page shows first that it
 * will not get there: then a rejection that says why, instead of a GPU slot held to the end of the
 * timeout by a page that draws nothing. `errors` is the page's list, its lines `pageerror: ...` and
 * `error: ...`.
 * An error alone gives no page up, since many a page with one still makes its picture:
 * - before the scene is up: the page says that its start failed (the configuration's `page.failed`),
 *   an uncaught error LOST.boot ago, or LOST.up gone (a load that compiles every shader on a busy
 *   machine takes under two thirds of it);
 * - after it, while the loop runs: no new frame for LOST.still, or LOST.frames frames since an error. */
export async function orLost( page, errors, work ) {

	let over = false, lose;
	const lost = new Promise( ( resolve, reject ) => { lose = reject; } );
	const watch = async () => {

		const since = performance.now();
		let frame = null, moved = since, errorAt = null, errorFrame = null;
		while ( ! over ) {

			await new Promise( ( resolve ) => setTimeout( resolve, 1000 ) );
			const asked = performance.now();
			const state = await page.evaluate( ( n ) => {

				const s = window[ n.handle ];
				if ( s && window[ n.diagnostics ] ) return { frame: s.renderer.info.frame, running: s.loop?.running === true };
				return { frame: null, failed: !! ( n.failed && document.querySelector( n.failed ) ) };

			}, PAGE ).catch( () => undefined );
			if ( over || state === undefined ) continue;
			// a page that answers late was at work (it builds its shaders in one go), not hanging
			const now = performance.now(), busy = now - asked > 2000 ? now - asked : 0;
			moved += busy;
			if ( errorAt !== null ) errorAt += busy;
			const error = errors.find( ( e ) => e.startsWith( 'pageerror:' ) ) ?? ( state.frame !== null ? errors.find( ( e ) => e.startsWith( 'error:' ) ) : undefined );
			if ( error ) errorAt ??= now;
			if ( state.frame === null ) {

				if ( state.failed ) return lose( new Error( `the page's start failed${ error ? `: ${ error }` : '' }` ) );
				if ( errorAt !== null && now - errorAt > patient( LOST.boot ) ) return lose( new Error( `the page did not come up after an error: ${ error }` ) );
				if ( now - since > patient( LOST.up ) ) return lose( new Error( `the page did not come up within ${ Math.round( ( now - since ) / 1000 ) } s` ) );
				continue;

			}
			if ( state.frame !== frame || ! state.running ) { frame = state.frame; moved = now; }
			if ( error ) errorFrame ??= frame;
			if ( now - moved > patient( LOST.still ) ) return lose( new Error( `the page stopped rendering at frame ${ frame }${ error ? `, after an error: ${ error }` : '' }` ) );
			if ( errorFrame !== null && frame - errorFrame > LOST.frames ) return lose( new Error( `the page was not ready ${ frame - errorFrame } frames after an error: ${ error }` ) );

		}

	};
	watch();
	try { return await Promise.race( [ work, lost ] ); } finally { over = true; }

}

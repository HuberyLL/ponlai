// The browser and the readiness that tools/kit/capture.mjs and tools/kit/parity/capture-clip.mjs share.
//
// Profile slots. Each capture runs in a persistent browser profile instead of a fresh one, so the
// page's world cache (IndexedDB, packages/island/world/WorldCache.ts) and the browser's GPU shader cache hit
// from the second load on: a cache miss generates the island again and compiles every shader again. A
// profile serves one browser at a time, so the profiles are slots, `<root>/<browser build>/<n>`, each
// taken with its own lock: the directory `<n>.lock` (mkdir is atomic) holding owner.json (pid), stale
// once that process is gone. The slots are independent of tools/kit/gpu-lock.mjs (taken after it,
// held only while the browser runs).
// - Affinity: a slot is warm for the pages it has served, not for every page (the world cache is per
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
//   and one while the user plays.
// - Who has a place gives way: a set ends its page after PAGE_LEASE when another waits
//   (tools/kit/capture.mjs) and goes on with a new one, a bench closes its page when it stands idle
//   (tools/kit/look.mjs). Both ask `pageWanted`.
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
// - What the profile keeps cannot change a capture: the world cache is keyed on the generator's
//   sources, options and browser (a hit is byte-identical to a miss), and each preview port is its
//   own origin with its own entry; the shader cache is keyed on the shader. The HTTP cache
//   revalidates (Vite's dev and preview servers send `no-cache`). localStorage and sessionStorage
//   (the remembered quality tier, a saved game) are cleared before every page's scripts run.
//
// Readiness by stability. A paused page (aa=off; the temporal modes wait for their rest, below)
// is ready when its image stops changing, however many frames that takes. It first waits for its own
// settled signal (waitForSettled; docs/reference/test-mode.md): stability alone can be met by frames
// drawn while a pipeline compiles, which are identical to each other (three skips the draw). Then the
// capture stops the loop, grabs the image, and repeatedly runs `every` frames, stops and grabs again
// (waitForStable). It captures once `repeats` comparisons in a row found the image unchanged, on the
// frame grabbed last ("exact"). A paused page still differs from frame to frame on a few views
// (single frames that leave the settled image and come back to it; the source is not yet found), so
// after `patience` frames a comparison within the tolerance also counts ("tolerance"); a page still
// changing after `cap` frames is captured anyway and marked "capped". The capture's JSON keeps the
// record (`ready`: status, frames waited, comparisons, the largest difference seen, per comparison
// its pixel counts). The defaults are STABLE's.
// - Change is any pixel by default because no two frames carry the same noise: two equal grabs are
//   the settled image, the frame most loads agree on. The tolerance counts pixels that differ at all,
//   not levels: a settling close view of flowers differed by 1 level over 5.1 M pixels. The smallest
//   settling step seen was 45 k pixels, the noise between consecutive frames 1 pixel to 0.9 M, so
//   5000 accepts much of the noise and no settling step.
// - The defaults come from traces of the 24 parity views, two loads each, every frame grabbed for 150
//   frames: every page was on its settled image within 1-11 frames, and one equal pair already means
//   the settled image. The floor only skips grabs that would differ anyway.
// - The grab is the compositor's image through CDP (pngCapturer): its pixels are those of Playwright's
//   screenshot, whose PNG encoder takes several times as long, and taking it does not change the next
//   grab. Reading the canvas in the page (drawImage) gives a blank image once the frame is presented:
//   WebGPU drops its drawing buffer.
// - The grab's CDP session drops the page's device metrics: a clipped `Page.captureScreenshot`
//   emulates the clip on its own session and then restores that session's emulation, which is
//   none, so Playwright's override (its deviceScaleFactor) is gone and `window.devicePixelRatio`
//   reads 1. The frames drawn stay the same (the page follows the ratio only on a resize, and
//   none fires), but anything reading the ratio afterwards is wrong, such as views.mjs's crop
//   anchors in capture-clip. So the capturer's close() (waitForStable ends with it) takes a
//   Playwright screenshot of one pixel (whose own clip emulation is restored to Playwright's
//   metrics) and waits until the page reads the ratio it had before the grabs. Sending the same
//   metrics again (`setViewportSize` with the same size) does nothing, since Chrome sees no change on
//   Playwright's session; a grab without a clip keeps the metrics but is taken at CSS pixels.
// - Stopping the loop for each grab also waits for a sky bake in flight and drains the GPU queue,
//   so work landing late on a busy GPU is in the next grab rather than frames later.
// - A paused page of the temporal modes (taa, gt) is ready once its rest has converged
//   (packages/render/post/TemporalRest.ts), so it is not compared at all: the loop is stopped on the
//   held rest and captured ("converged"), the way engines test a temporal image (a deterministic
//   convergence, then a tolerance in the comparison: diff-set --temporal). Comparing grabs could not
//   help: the loop's start restarts the rest, so each grab would be a new rest that only samples the
//   frame noise again.
// - "The loading screen gone" is its computed opacity at 0, not its `done` class: the class only
//   starts its fade (index.html: 0.8 s after a 0.2 s delay), and a capture during the fade carries
//   the screen over the whole frame, 0.3-1.9 levels darker over millions of pixels even in its last
//   percent.
// - A running (not paused) capture, or one given --ready-frames n, waits for that fixed count of
//   rendered frames instead (READY_FRAMES for a running one). `wait` and `settle` (ms) add
//   fixed delays before and after the floor.
//
// The screenshot. The PNGs a capture writes (capture.mjs's frames, capture-clip's crops and full
// frames) are taken by the same capturer as the grab, so they come from Chrome's fast PNG encoder: the
// files are 8-57 % larger than Playwright's, their pixels the same. Every comparison in the tools
// decodes (samePixels, diff-set.py), so references written with either encoder stay comparable.
//
// Stopping the loop. `stopLoop` stops the frame loop (`__PONLAI__.loop.stop()`: no more frames, then
// the queue drained) before the screenshot: the pixels are the same frame's, the screenshot waits for
// no queued frames, and the GPU is free for other captures meanwhile. Builds without `loop` are
// captured with the loop running.
import './qos.mjs'; // first: the decode and compare below run with the application policy
import { chromium } from './gentle-pages.mjs';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { createHash } from 'node:crypto';
import PROJECT from '../project.mjs';
import { lockState } from './gpu-lock.mjs';
import { patient, playing } from './playing.mjs';
import { ROOT as REPO, outputDir } from './root.mjs';

// as the project's configuration names them; passed in, since a closure run in the page sees
// nothing of node's scope
const PAGE = PROJECT.page;

/** Rendered frames after the evals, for a running capture. */
export const READY_FRAMES = 60;

/** `min`: the frames before the first grab; `tolerance`: { level, pixels }, or null for none (see
 * the header). */
export const STABLE = { min: 1, every: 2, repeats: 1, tolerance: { level: 0, pixels: 5000 }, patience: 40, cap: 120 };
export const LAUNCH_ARGS = [ '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-webgpu', '--disable-gpu-vsync', '--disable-frame-rate-limit' ];

/** Bytes of memory for each open page (see the header): a page of the island at ultra takes 13 to 15 GB
 * of them, and the machine has more to hold than pages. */
const PAGE_MEMORY = 18 * 1024 ** 3;
/** ms: how long a set keeps its page when another tool waits for a place. A new page of a world in
 * the store costs under a minute. */
export const PAGE_LEASE = 4 * 60000;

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
export function pageLimit( dir = profileDir() ) {

	if ( playing() ) return 1;
	let set = NaN;
	try { set = Number( readFileSync( path.join( dir, 'limit' ), 'utf8' ) ); } catch { /* the machine's own */ }
	return Number.isInteger( set ) && set > 0 ? set : Math.max( 1, Math.floor( os.totalmem() / PAGE_MEMORY ) );

}

// (a slot without `place` is an older copy's, which waits for nobody: waiting for it could be for ever)
const openPages = ( dir ) => list( dir ).filter( ( f ) => f.endsWith( '.lock' ) ).map( ( f ) => readJson( path.join( dir, f, 'owner.json' ) ) ).filter( ( o ) => o?.place && alive( o.pid ) ).length;

// the live requests, oldest first: `<time>-<pid>`; those of processes gone are removed
function waiting( dir ) {

	const queue = path.join( dir, 'waiting' ), live = [];
	for ( const name of list( queue ).sort() ) {

		if ( alive( Number( name.split( '-' )[ 1 ] ) ) ) live.push( name );
		else rmSync( path.join( queue, name ), { force: true } );

	}
	return live;

}

/** Whether another tool waits for a place that this process's page could free. */
export const pageWanted = () => waiting( profileDir() ).some( ( name ) => Number( name.split( '-' )[ 1 ] ) !== process.pid );

function holdsGpuLock() {

	const holders = new Set( lockState().holders.map( ( h ) => h.pid ) );
	if ( ! holders.size ) return false;
	let parents = new Map();
	try { parents = new Map( execFileSync( 'ps', [ '-axo', 'pid=,ppid=' ], { encoding: 'utf8', timeout: 5000 } ).trim().split( '\n' ).map( ( l ) => l.trim().split( /\s+/ ).map( Number ) ) ); } catch { /* this process alone */ }
	for ( let pid = process.pid, n = 0; pid > 1 && n < 64; pid = parents.get( pid ), n ++ ) if ( holders.has( pid ) ) return true;
	return false;

}

let ticket = null;
async function waitForPlace( dir ) {

	if ( holdsGpuLock() ) return;
	const queue = path.join( dir, 'waiting' ), name = `${ Date.now() }-${ process.pid }`;
	mkdirSync( queue, { recursive: true } );
	ticket = path.join( queue, name );
	writeFileSync( ticket, '' );
	const started = Date.now();
	let said = false;
	for ( ;; ) {

		if ( waiting( dir )[ 0 ] === name && openPages( dir ) < pageLimit( dir ) ) return;
		if ( ! said && Date.now() - started > 3000 ) { said = true; console.error( `[pages] ${ openPages( dir ) } of ${ pageLimit( dir ) } pages open: waiting for a place` ); }
		await new Promise( ( resolve ) => setTimeout( resolve, 400 ) );

	}

}

let held = null;
function release() {

	if ( ticket ) rmSync( ticket, { force: true } );
	if ( held ) rmSync( held, { recursive: true, force: true } );
	held = ticket = null;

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
	await waitForPlace( dir );
	const slot = await takeSlot( dir, url );
	held = path.join( dir, `${ slot }.lock` );
	// (the ticket goes once the slot is seen to be taken)
	if ( ticket ) rmSync( ticket, { force: true } );
	ticket = null;
	reserved = { dir, slot };

}

/** Launches the capture browser in a free profile slot (that of `url`'s page first: see the header),
 * with one page of the given viewport and device scale factor. `args` are its switches
 * (verify-first-use passes its own, vsync on); `headless: false` opens a window on the real
 * display. Returns { context, page, version, slot, profile, close }: `version` as Playwright's
 * browser.version() reports it (the parity tools compare it between sets), `close()` closes the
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
	await context.addInitScript( () => {

		if ( window !== window.top ) return;
		try { localStorage.clear(); sessionStorage.clear(); } catch { /* storage unavailable */ }

	} );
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
 * header), with the optional fixed delays `wait` (before) and `settle` (after), in ms. Call it
 * right after the evals. */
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

/** `--stable-tolerance`: `exact` (or `0`) for none, else `<level>:<pixels>`. */
export function parseTolerance( text ) {

	if ( text === undefined ) return STABLE.tolerance;
	if ( text === 'exact' || text === '0' ) return null;
	const m = /^(\d+):(\d+)$/.exec( text );
	if ( ! m ) throw new Error( `bad --stable-tolerance ${ text } (exact, or <level>:<pixels>)` );
	return { level: Number( m[ 1 ] ), pixels: Number( m[ 2 ] ) };

}

/** `opt( k )` returns the option's text or undefined. */
export function stableOptions( opt ) {

	const num = ( k, d ) => {

		const t = opt( k );
		if ( t === undefined ) return d;
		const v = Number( t );
		if ( ! Number.isInteger( v ) || v < 0 ) throw new Error( `bad --${ k } ${ t }` );
		return v;

	};
	return {
		min: num( 'stable-min', STABLE.min ), every: Math.max( 1, num( 'stable-every', STABLE.every ) ),
		repeats: Math.max( 1, num( 'stable-repeats', STABLE.repeats ) ),
		tolerance: parseTolerance( opt( 'stable-tolerance' ) ), patience: num( 'stable-patience', STABLE.patience ), cap: num( 'stable-cap', STABLE.cap ),
		trace: opt( 'stable-trace' ) !== undefined,
	};

}

// ------------------------------------------------------------------ PNG decoding (8-bit RGB or RGBA,
// non-interlaced: what Chrome's screenshots are)

/** { width, height, data }, `data` RGB, 3 bytes per pixel */
export function decodePng( buffer ) {

	let pos = 8, width = 0, height = 0, colorType = 0, depth = 0;
	const idat = [];
	while ( pos < buffer.length ) {

		const length = buffer.readUInt32BE( pos ), type = buffer.toString( 'latin1', pos + 4, pos + 8 );
		const data = buffer.subarray( pos + 8, pos + 8 + length );
		if ( type === 'IHDR' ) {

			width = data.readUInt32BE( 0 ); height = data.readUInt32BE( 4 ); depth = data[ 8 ]; colorType = data[ 9 ];
			if ( depth !== 8 || data[ 12 ] !== 0 || ( colorType !== 2 && colorType !== 6 ) ) throw new Error( `unsupported PNG (depth ${ depth }, colour type ${ colorType }, interlace ${ data[ 12 ] })` );

		} else if ( type === 'IDAT' ) idat.push( data );
		else if ( type === 'IEND' ) break;
		pos += 12 + length;

	}
	const channels = colorType === 6 ? 4 : 3, stride = width * channels;
	const raw = zlib.inflateSync( Buffer.concat( idat ) );
	const out = new Uint8Array( width * height * 3 );
	const prev = new Uint8Array( stride ), line = new Uint8Array( stride );
	for ( let y = 0; y < height; y ++ ) {

		const filter = raw[ y * ( stride + 1 ) ], src = raw.subarray( y * ( stride + 1 ) + 1, ( y + 1 ) * ( stride + 1 ) );
		for ( let x = 0; x < stride; x ++ ) {

			const a = x >= channels ? line[ x - channels ] : 0, b = prev[ x ], c = x >= channels ? prev[ x - channels ] : 0;
			let v = src[ x ];
			if ( filter === 1 ) v += a;
			else if ( filter === 2 ) v += b;
			else if ( filter === 3 ) v += ( a + b ) >> 1;
			else if ( filter === 4 ) { const p = a + b - c, pa = Math.abs( p - a ), pb = Math.abs( p - b ), pc = Math.abs( p - c ); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
			line[ x ] = v & 255;

		}
		for ( let x = 0, o = y * width * 3; x < width; x ++ ) for ( let k = 0; k < 3; k ++ ) out[ o ++ ] = line[ x * channels + k ];
		prev.set( line );

	}
	return { width, height, data: out };

}

// the steps of a comparison's histogram: pixels whose largest channel difference exceeds each
const STEPS = [ 0, 1, 2, 4, 8, 16, 32 ];

/** Two decoded frames: the largest channel difference, the pixels above each of STEPS' levels, and
 * the pixels above `level`. */
export function compareFrames( a, b, level = 0 ) {

	if ( a.width !== b.width || a.height !== b.height ) return { max: 255, over: STEPS.map( () => a.width * a.height ), overLevel: a.width * a.height };
	const x = a.data, y = b.data, over = new Array( STEPS.length ).fill( 0 );
	let max = 0, overLevel = 0;
	for ( let i = 0; i < x.length; i += 3 ) {

		const d = Math.max( Math.abs( x[ i ] - y[ i ] ), Math.abs( x[ i + 1 ] - y[ i + 1 ] ), Math.abs( x[ i + 2 ] - y[ i + 2 ] ) );
		if ( d === 0 ) continue;
		if ( d > max ) max = d;
		if ( d > level ) overLevel ++;
		for ( let j = 0; j < STEPS.length && d > STEPS[ j ]; j ++ ) over[ j ] ++;

	}
	return { max, over, overLevel };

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

/** Equal bytes, or equal once decoded: the bytes depend on the encoder. */
export function samePixels( a, b ) {

	if ( a.equals( b ) ) return true;
	const x = decodePng( a ), y = decodePng( b );
	return x.width === y.width && x.height === y.height && Buffer.compare( x.data, y.data ) === 0;

}

/** Waits, with the frame loop running, until the page's settled signal holds and returns the record
 * a capture's JSON keeps as `ready.settled`: { settled, framesWaited, wallMs }, with the signal's
 * `settle` block when it did not hold within `timeout` (ms; no error: the stability wait follows
 * and the screenshot is still taken), or { signal: false } on a page that has no signal to wait for
 * (an older build, or a temporal page without a rest, which never settles). Call it before
 * waitForStable: its grabs restart the loop, a scene event that starts the signal's run over, so
 * the signal cannot hold during them. */
export async function waitForSettled( page, { timeout = 60000 } = {} ) {

	return page.evaluate( async ( { timeout, n } ) => {

		const s = window[ n.handle ], diag = () => window[ n.diagnostics ];
		if ( typeof diag()?.settled !== 'boolean' || diag().taa?.restTarget === 0 ) return { signal: false };
		s.loop?.start();
		const from = s.renderer.info.frame, start = performance.now();
		const settled = await new Promise( ( resolve ) => {

			const tick = () => {

				if ( diag().settled === true ) resolve( true );
				else if ( performance.now() - start > timeout ) resolve( false );
				else {

					// a temporal rest that converged before the page was quiet starts over (Settled.ts `stale`),
					// not as a scene bump, which would restart the haze's rest as well
					if ( diag().settle?.stale ) s.taa?.epoch.bump( 'settle', false );
					requestAnimationFrame( tick );

				}

			};
			tick();

		} );
		return { settled, framesWaited: s.renderer.info.frame - from, wallMs: Math.round( performance.now() - start ), ...( settled ? {} : { settle: diag().settle } ) };

	}, { timeout: patient( timeout ), n: PAGE } );

}

/** The header's readiness by stability; returns the record a capture's JSON keeps. The loop is
 * stopped on return, on the frame compared last. A paused page of the temporal modes waits for its
 * converged rest instead (waitForRest). Call it once the page is up (waitForScene). */
export async function waitForStable( page, { every = STABLE.every, repeats = STABLE.repeats, tolerance = STABLE.tolerance,
	patience = STABLE.patience, cap = STABLE.cap, trace = false, timeout = 60000 } = {} ) {

	const temporal = await page.evaluate( ( n ) => {

		const t = window[ n.diagnostics ]?.taa;
		return !! ( t && t.restTarget > 0 && window[ n.handle ].taa );

	}, PAGE );
	if ( temporal ) return waitForRest( page, { timeout } );
	const capturer = await pngCapturer( page, { timeout } );
	const ms = { cycle: 0, grab: 0, decode: 0, compare: 0 };
	let decodes = 0;
	// the loop is stopped, so this is the frame a screenshot takes next; equal bytes are equal
	// pixels, so only a frame that changed is decoded
	const grab = async () => {

		const t = performance.now();
		const png = await capturer.capture();
		ms.grab += performance.now() - t;
		return { png, pixels: null };

	};
	const pixels = ( shot ) => {

		if ( ! shot.pixels ) {

			const t = performance.now();
			shot.pixels = decodePng( shot.png );
			ms.decode += performance.now() - t;
			decodes ++;

		}
		return shot.pixels;

	};
	// returns the frame count
	const advance = ( every ) => page.evaluate( async ( { every, timeout, handle } ) => {

		const s = window[ handle ], frameNow = () => s.renderer.info.frame;
		const target = frameNow() + every, deadline = performance.now() + timeout;
		s.loop.start();
		await new Promise( ( resolve, reject ) => {

			const tick = () => {

				if ( frameNow() >= target ) resolve();
				else if ( performance.now() > deadline ) reject( new Error( `waitForStable: no frame ${ target } within ${ timeout } ms (at ${ frameNow() })` ) );
				else requestAnimationFrame( tick );

			};
			tick();

		} );
		await s.loop.stop();
		return frameNow();

	}, { every, timeout: patient( timeout ), handle: PAGE.handle } );
	try {

		const start = performance.now();
		const first = await page.evaluate( async ( handle ) => {

			const s = window[ handle ];
			await s.loop.stop();
			return s.renderer.info.frame;

		}, PAGE.handle );
		let previous = await grab();
		const history = [];
		let inExact = 0, inTolerance = 0, status = null, maxSeen = 0, waited = 0;
		while ( status === null ) {

			let t = performance.now();
			waited = ( await advance( every ) ) - first;
			ms.cycle += performance.now() - t;
			const current = await grab();
			let c = { max: 0, over: STEPS.map( () => 0 ), overLevel: 0 };
			if ( ! current.png.equals( previous.png ) ) {

				const a = pixels( previous ), b = pixels( current );
				t = performance.now();
				c = compareFrames( a, b, tolerance ? tolerance.level : 0 );
				ms.compare += performance.now() - t;

			}
			previous.pixels = null;
			previous = current;
			history.push( [ waited, c.max, ...c.over, ...( trace ? [ createHash( 'sha1' ).update( current.png ).digest( 'hex' ).slice( 0, 8 ) ] : [] ) ] );
			maxSeen = Math.max( maxSeen, c.max );
			const exact = c.max === 0, within = tolerance !== null && c.overLevel <= tolerance.pixels;
			inExact = exact ? inExact + 1 : 0;
			inTolerance = exact || within ? inTolerance + 1 : 0;
			if ( inExact >= repeats ) status = 'exact';
			else if ( inTolerance >= repeats && waited >= patience ) status = 'tolerance';
			else if ( waited >= cap ) status = 'capped';
			else if ( performance.now() - start > patient( timeout ) ) throw new Error( `waitForStable: not stable within ${ timeout } ms (${ waited } frames)` );

		}
		const n = history.length;
		return {
			rule: 'stable', status, every, repeats, tolerance, patience, cap,
			framesWaited: waited, comparisons: n, maxSeen, wallMs: Math.round( performance.now() - start ),
			ms: { cycle: + ( ms.cycle / n ).toFixed( 1 ), grab: + ( ms.grab / ( n + 1 ) ).toFixed( 1 ), decode: decodes ? + ( ms.decode / decodes ).toFixed( 1 ) : 0, compare: + ( ms.compare / n ).toFixed( 1 ) },
			// per comparison: [ frames waited, largest channel difference, pixels above each of
			// STEPS' levels, with `trace` the grab's PNG hash ]
			history,
		};

	} finally {

		// the grabs dropped Playwright's device metrics: see the header
		await capturer.close();

	}

}

/** Waits until a paused temporal page's rest has converged under the current epoch, then stops the
 * loop with the rest's image held. Returns the record a capture's JSON keeps: frames rendered while
 * waiting (0 when the caller already waited), the rest's epoch, restarts and completed rests, wall
 * ms. */
export async function waitForRest( page, { timeout = 60000 } = {} ) {

	const start = performance.now();
	const record = await page.evaluate( async ( { timeout, n } ) => {

		const s = window[ n.handle ], diag = () => window[ n.diagnostics ].taa;
		const converged = () => diag().converged && diag().restEpoch === s.taa.epoch.value;
		const from = s.renderer.info.frame, deadline = performance.now() + timeout;
		await new Promise( ( resolve, reject ) => {

			const tick = () => {

				if ( converged() ) resolve();
				else if ( performance.now() > deadline ) reject( new Error( `waitForRest: no converged rest within ${ timeout } ms (rest ${ diag().restFrames } of ${ diag().restTarget } frames, epoch ${ diag().restEpoch })` ) );
				else requestAnimationFrame( tick );

			};
			tick();

		} );
		await s.loop.stop();
		return { framesWaited: s.renderer.info.frame - from, restEpoch: s.taa.epoch.value, restTarget: diag().restTarget,
			restCompleted: s.taa.rest.completed, restRestarts: s.taa.rest.restarts };

	}, { timeout: patient( timeout ), n: PAGE } );
	return { rule: 'rest', status: 'converged', temporal: true, ...record, wallMs: Math.round( performance.now() - start ) };

}

// when `orLost` gives a page up: ms, and `frames` rendered frames
const LOST = { boot: 20000, up: 150000, still: 60000, frames: 400 };

/** What `work` (a promise that waits for the page) resolves to, unless the page shows first that it
 * will not get there: then a rejection that says why, instead of a GPU slot held to the end of the
 * timeout by a page that draws nothing. `errors` is the page's list, its lines `pageerror: ...` and
 * `error: ...`.
 * An error alone gives no page up, since many a page with one still makes its picture:
 * - before the scene is up: the page says that its start failed (the configuration's `page.failed`),
 *   an uncaught error LOST.boot ago, or LOST.up gone since its world was in
 *   (a load that compiles every shader on a busy machine takes under two thirds of it);
 * - after it, while the loop runs: no new frame for LOST.still, or LOST.frames frames since an error
 *   (a rest takes a third of them). */
export async function orLost( page, errors, work ) {

	let over = false, lose;
	const lost = new Promise( ( resolve, reject ) => { lose = reject; } );
	const watch = async () => {

		let since = performance.now(), frame = null, moved = since, errorAt = null, errorFrame = null;
		while ( ! over ) {

			await new Promise( ( resolve ) => setTimeout( resolve, 1000 ) );
			const asked = performance.now();
			const state = await page.evaluate( ( n ) => {

				const s = window[ n.handle ];
				if ( s && window[ n.diagnostics ] ) return { frame: s.renderer.info.frame, running: s.loop?.running === true };
				return { frame: null, world: window[ n.world ] ? !! window[ n.world ].ready : true, failed: !! ( n.failed && document.querySelector( n.failed ) ) };

			}, PAGE ).catch( () => undefined );
			if ( over || state === undefined ) continue;
			// a page that answers late was at work (it builds its shaders in one go), not hanging
			const now = performance.now(), busy = now - asked > 2000 ? now - asked : 0;
			moved += busy;
			if ( errorAt !== null ) errorAt += busy;
			const error = errors.find( ( e ) => e.startsWith( 'pageerror:' ) ) ?? ( state.frame !== null ? errors.find( ( e ) => e.startsWith( 'error:' ) ) : undefined );
			if ( error ) errorAt ??= now;
			if ( state.frame === null ) {

				if ( ! state.world ) since = now;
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

/** False when the build has no `loop` (see the header). */
export function stopLoop( page ) {

	return page.evaluate( async ( handle ) => {

		const loop = window[ handle ]?.loop;
		if ( ! loop ) return false;
		await loop.stop();
		return true;

	}, PAGE.handle );

}

export function startLoop( page ) {

	return page.evaluate( ( handle ) => window[ handle ]?.loop?.start(), PAGE.handle );

}

// tools/render/profile-frame.mjs's browser: Chrome's launch and close on the profile kept between
// runs, and the preload of a build under a shared slot of the GPU lock.

import { chromium } from 'playwright';
import { readlinkSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { withGpuLock } from '../../kit/gpu-lock.mjs';
import { reviewUrl } from '../../kit/page-query.mjs';
import { CHROME_ARGS, COMPARE, DISPLAY, H, PRELOAD_WAIT, PROFILE_DIR, SCALE, SCALES, SCENES, TIMESTAMP_MODE, TOGGLE, URL_A, W, WORLD_CACHE, executablePath, sceneNames } from './options.mjs';
import { state } from './state.mjs';
import { sleep } from './machine.mjs';
import { pageUrl } from './page.mjs';
import { pageNames } from './runs.mjs';

// ------------------------------------------------------------------ the browser

// Chrome with a profile kept between runs (the world cache lives in its IndexedDB, the shader cache
// beside it); a profile still in use by another run falls back to a temporary one. One in use is not
// launched on at all: a headed Chrome holding it takes the launch over and opens a blank window of
// its own (a measuring run's, while its lock is away between scenes and another run preloads, in
// front of its page), and the launch fails anyway.
async function launch() {

	const options = {
		headless: ! DISPLAY, ...( executablePath ? { executablePath } : { channel: 'chromium' } ), args: CHROME_ARGS,
		// on the display the page takes the screen's size and pixel ratio, and Chrome its field trials
		...( DISPLAY ? { viewport: null, ignoreDefaultArgs: [ '--disable-field-trial-config' ] } : { viewport: { width: W, height: H }, deviceScaleFactor: SCALE } ),
	};
	let browser;
	const holder = profileHolder( PROFILE_DIR );
	try {

		if ( holder ) throw new Error( `in use by Chrome pid ${ holder }` );
		await mkdir( PROFILE_DIR, { recursive: true } );
		browser = { context: await chromium.launchPersistentContext( PROFILE_DIR, options ), dir: PROFILE_DIR, temporary: false };

	} catch ( error ) {

		console.error( `[profile] the Chrome profile ${ PROFILE_DIR } is unavailable (${ error.message.split( '\n' )[ 0 ] }); using a temporary one, without the world cache of earlier runs` );
		const dir = await mkdtemp( path.join( os.tmpdir(), 'ponlai-profile-frame-' ) );
		browser = { context: await chromium.launchPersistentContext( dir, options ), dir, temporary: true };

	}
	// the browser's process, for close (Playwright does not give a persistent context's)
	const cdp = await browser.context.browser().newBrowserCDPSession();
	browser.pid = ( await cdp.send( 'SystemInfo.getProcessInfo' ) ).processInfo.find( ( p ) => p.type === 'browser' )?.id ?? null;
	await cdp.detach();
	return browser;

}

// The browser launched with its pages' errors collected into `errors` (named by the page, A or B,
// in an A/B), and its first page.
export async function open( errors ) {

	const browser = await launch();
	const watch = ( p ) => {

		const name = () => pageNames.has( p ) ? ` (page ${ pageNames.get( p ) })` : '';
		p.on( 'pageerror', ( e ) => errors.push( `pageerror${ name() }: ${ e.message }` ) );
		p.on( 'console', ( m ) => { if ( m.type() === 'error' ) errors.push( `${ name() ? `console${ name() }: ` : '' }${ m.text() }` ); } );

	};
	browser.context.pages().forEach( watch );
	browser.context.on( 'page', watch );
	// --display: bringToFront gives Chrome the keyboard focus, so keys typed for another window
	// reach the page (a Space paused it, spoiling the scenes after it). The tool sends no keys: every
	// key event is stopped on the window before the page's own listeners see it. Pointer and wheel
	// stay open, since the player's drags go through page.mouse.
	if ( DISPLAY ) await browser.context.addInitScript( () => {

		for ( const type of [ 'keydown', 'keyup', 'keypress' ] ) window.addEventListener( type, ( e ) => {

			e.stopImmediatePropagation();
			e.preventDefault();

		}, { capture: true } );

	} );
	browser.page = browser.context.pages()[ 0 ] ?? await browser.context.newPage();
	return browser;

}

// The live Chrome that holds a profile, from the profile's SingletonLock ("host-pid"), or null
function profileHolder( dir ) {

	let target;
	try { target = readlinkSync( path.join( dir, 'SingletonLock' ) ); } catch { return null; }
	const pid = Number( target.match( /-(\d+)$/ )?.[ 1 ] );
	return pid && alive( pid ) ? pid : null;

}

// Closes the browser. A hung page can keep it from closing: one still open after 30 s is killed and
// waited for, so that it neither runs on beside the browser opened after it (the runner given up at
// a hang would go on driving it) nor holds the profile, which would send the next browser to a
// temporary one with cold caches.
export async function close( browser ) {

	const closed = await Promise.race( [ browser.context.close().then( () => true, () => true ), sleep( 30000 ).then( () => false ) ] );
	if ( ! closed && browser.pid ) {

		console.error( `[profile] Chrome (pid ${ browser.pid }) did not close within 30 s: killed` );
		try { process.kill( browser.pid, 'SIGKILL' ); } catch { /* gone meanwhile */ }
		const until = Date.now() + 10000;
		while ( Date.now() < until && alive( browser.pid ) ) await sleep( 100 );

	}
	if ( browser.temporary ) await rm( browser.dir, { recursive: true, force: true } );

}
const alive = ( pid ) => {

	try { process.kill( pid, 0 ); return true; } catch { return false; }

};

// The browser's version, from its executable, before any browser opens (the preload's marker, the
// profile's meta)
export function chromeVersion() {

	try {

		return execFileSync( executablePath ?? chromium.executablePath(), [ '--version' ], { encoding: 'utf8', timeout: 30000 } ).match( /(\d+(?:\.\d+)+)/ )?.[ 1 ] ?? '?';

	} catch {

		return '?';

	}

}

// The preload: the run's first page loaded once under a shared GPU slot, before the exclusive lock,
// so that the loads under the lock find the profile's world cache and shader cache warm. A load that
// misses the world cache generates the island inside the exclusive hold (seconds alone, a minute
// under a busy CPU) and compiles every shader cold; a load that hits is what every run but a build's
// first already measured, so the preload changes no measured window, only which loads hit. The
// browser opens once the slot is held and closes before it is released (the measuring run opens
// its own once it holds the exclusive lock). It is skipped when the profile
// already preloaded this build in this browser (`profile-frame-preloaded.json` in the profile, per
// origin, as the world cache keeps one world per origin: a hash of the served index.html, whose
// asset names carry the bundle's content hashes, and the Chrome version its executable gives (the
// world cache is keyed by the browser); the world's options do not depend on the url), always on a dev server (its
// index does not change with its sources), and never with `--world-cache off` (the island is then
// generated as on a first visit by design). The url is the first load's with `drsStore=off`, so
// the preload neither restores nor stores a dynamic scale.
export async function preload( label, chrome ) {

	if ( ! WORLD_CACHE ) return null;
	const markerFile = path.join( PROFILE_DIR, 'profile-frame-preloaded.json' );
	let marker = {};
	try { marker = JSON.parse( await readFile( markerFile, 'utf8' ) ); } catch { /* none yet */ }
	state.renderScale = SCALES[ 0 ] ?? null;
	// (as the run's first load: profile runs in both and auto start without timestamps)
	const timestamps = TIMESTAMP_MODE === 'on' || ( TIMESTAMP_MODE === 'both' && Boolean( COMPARE || TOGGLE ) );
	const entries = [];
	for ( const base of COMPARE ?? [ URL_A ] ) {

		const url = new URL( pageUrl( base, SCENES[ sceneNames[ 0 ] ].q, timestamps ) );
		url.search = [ ...url.search.slice( 1 ).split( '&' ).filter( ( o ) => ! o.startsWith( 'drsStore=' ) ), 'drsStore=off' ].join( '&' );
		let build = null;
		try {

			const html = await ( await fetch( base ) ).text();
			if ( ! html.includes( '/@vite/client' ) ) build = createHash( 'sha1' ).update( html ).digest( 'hex' ).slice( 0, 16 );

		} catch { /* unknown: preload */ }
		const last = marker[ url.origin ];
		entries.push( { url: url.href, build, cached: build !== null && last?.build === build && last?.chrome === chrome } );

	}
	state.renderScale = null;
	const todo = entries.filter( ( e ) => ! e.cached );
	if ( todo.length === 0 ) return { skipped: 'this build was preloaded before', entries };
	// a slot waits behind every exclusive request queued: after PRELOAD_WAIT the build loads under the
	// exclusive lock as before, rather than queueing twice
	const requested = Date.now();
	let lockWaitMs = 0;
	const load = async () => {

		lockWaitMs = Date.now() - requested;
		const errors = [];
		const browser = await open( errors );
		const page = browser.page;
		try {

			await preloadPages( page, todo );

		} finally {

			// (the preload's page errors are not the run's)
			if ( errors.length ) console.error( `[profile] the preload logged: ${ errors.slice( 0, 5 ).join( ' | ' ) }` );
			await close( browser );

		}

	};
	const preloadPages = async ( page, todo ) => {

		for ( const e of todo ) {

			const started = Date.now();
			await page.goto( reviewUrl( e.url ) );
			await page.waitForFunction( () => window.__PONLAI__ && window.__THREE_GAME_DIAGNOSTICS__?.frame > 30 &&
				document.getElementById( 'loading' )?.classList.contains( 'done' ), null, { timeout: 180000, polling: 'raf' } );
			e.worldCache = await page.evaluate( () => window.__THREE_GAME_DIAGNOSTICS__.worldCache ?? 'unsupported' );
			e.ms = Date.now() - started;
			console.error( `[profile] preloaded ${ e.url } in ${ ( e.ms / 1000 ).toFixed( 1 ) } s (world cache ${ JSON.stringify( e.worldCache ) })` );

		}
		await page.goto( 'about:blank' );

	};
	try {

		await withGpuLock( `${ label } preload`, load, { shared: true, timeout: PRELOAD_WAIT } );

	} catch ( error ) {

		if ( lockWaitMs > 0 || ! /still held/.test( error.message ) ) throw error;
		console.error( `[profile] no GPU slot for the preload within ${ PRELOAD_WAIT } s: the first load runs under the exclusive lock` );
		return { skipped: `no GPU slot within ${ PRELOAD_WAIT } s`, entries };

	}
	for ( const e of todo ) marker[ new URL( e.url ).origin ] = { build: e.build, chrome, url: e.url };
	await writeFile( markerFile, JSON.stringify( marker, null, 1 ) );
	return { lockWaitMs, entries };

}

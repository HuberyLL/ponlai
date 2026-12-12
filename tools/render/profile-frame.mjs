// Measures the frame time of named scenes on a build of the page, per pass, in Chrome.
//
// It answers what a frame costs and where the time goes: the frame interval (median, p95, p99), the
// GPU time per pass (timestamp queries, labelled by `packages/render/debug/FrameProfiler.ts` through
// `?profile`), the tick's JavaScript time, hitches with their cause, under vsync the stutters (frames
// that missed a display refresh their pace made) with their cause, and the startup. It also
// measures an A/B between two builds (`--compare`) or two states of one page (`--toggle`), what
// removing each kind of the scene's content saves per pass, with its counts (`--content`), judges
// whether a chosen frame rate holds (`--accept`), counts the stutters of a window played as a player
// plays it (`--play`), and measures pacing on the real display (`--display`). A
// performance change is measured with it on a production build, before and after. The scenes, the
// modes, how a run holds the GPU lock and how to read the results: docs/reference/profile-frame.md.
// The steps for a change: skills/measuring-performance-changes/SKILL.md.
// This file holds the manual and the run (main); its parts are modules of tools/render/profile-frame/
// (the options and scenes, the statistics, the machine and the lock, the guards, the page, the
// display mode, the runners, the reports and the browser), each described in its header.
//
// Usage:
//   node tools/render/profile-frame.mjs [url] [options]
//   node tools/render/profile-frame.mjs --compare urlA urlB [--eval-a js] [--eval-b js] [options]
//   node tools/render/profile-frame.mjs [url] --toggle "js using s and on" [options]
//   node tools/render/profile-frame.mjs [url] --content [--kinds grass,terrain] [options]
//   node tools/render/profile-frame.mjs [url] --accept [--strict]
//   node tools/render/profile-frame.mjs [url] --play --scenes island-fair-noon [--q game] [--unpinned]
//   node tools/render/profile-frame.mjs [url] --instruments metal --scenes island-fair-noon --seconds 5
//   node tools/render/profile-frame.mjs --display [--window WxH] [--compare urlA urlB]
//   node tools/render/profile-frame.mjs --report <dir> | <dir>/profile.json | <dir>/scenes.jsonl
//   node tools/render/profile-frame.mjs --list
//   node tools/render/profile-frame.mjs --compare http://127.0.0.1:5191/ http://127.0.0.1:5192/ --scenes sky-fair
//
// Options:
//   url                    the page (default http://127.0.0.1:5191/, `npm run preview`)
//   --scenes a,b, --scene a  the scenes (default: all but the parked and by-name ones; --list)
//   --w, --h, --scale      viewport in CSS pixels and its pixel ratio (default 1920, 1080, 2)
//   --quality name         the tier (default the reference tier, ultra)
//   --unpinned             leave the tier's dynamic render scale unpinned (default: pinned at its baseline)
//   --timestamps mode      on | off | both | auto (default on; off with --display; auto with --accept)
//   --warmup s             warm-up per scene (default 1.5; 3 in reload mode)
//   --seconds s            measured window per scene (default 7; 20 with --display; 180 with --play)
//   --orbit deg/s          the camera's orbit speed (default 3)
//   --motion kind          user | orbit | none (default user with --display or --play, else orbit)
//   --mode page|reload     scenes switched in one page, or a page load per scene group (default page)
//   --fresh                in reload mode, a fresh page load per scene
//   --vsync                keep Chrome's vsync and 60 Hz limit (implied by --accept, --display, --play)
//   --play                 each window played: camera dragged, weather, wind and preset changed, a
//                          building placed on the game's page (`--q game`); stutters by cause
//   --instruments t        metal | hitches: an Xcode Instruments trace of each window (Metal System
//                          Trace or Animation Hitches), the GPU's encoders named by our passes
//   --cpu-profile          sample the page's main thread over each window: a .cpuprofile and the
//                          functions with the most self and total time per frame
//   --accept               whether a frame interval holds, per scene; --target ms (default 16.7)
//   --strict               with --accept, exit 1 on a FAIL
//   --compare urlA urlB    A/B in alternating slices of two pages
//   --slices n, --slice s, --settle s  slices per scene, seconds each, settle at a switch (8, 1.5, 1)
//   --min-slices n         adaptive stop from n slices (default 4 with --display, else --slices: off)
//   --stop-margin, --stop-width  adaptive stop thresholds (0.1, 0.02 with --display; else 0.2, 0.05)
//   --toggle js            A/B inside one page; --block, --blocks, --lag (default 60, 8, 30)
//   --content              the toggle's A/B once per kind of the page's content list, hidden in B
//   --kinds a,b            with --content, those kinds only (default every kind)
//   --eval js              run in the page per scene; --eval-a, --eval-b on one page of a compare
//   --q query              extra URL options for every page
//   --scales a,b,c         repeat the run at each render scale
//   --scale-settle s       wait for a dynamic scale to hold (default 2 with --display --compare, else 0)
//   --scale-log            log each dynamic-scale change
//   --drs-store            load compares and --accept with the remembered scale on (default off)
//   --frame-fallback       keep the frame pacer's fallback on in compares and --accept (default off)
//   --display              headed, on the real display, full screen; --window WxH for a window
//   --gpu-done             with --display: the shown frames by refreshes taken, with each group's
//                          time to the GPU's completion and from it to the presentation
//   --contended            measure even when another client keeps the GPU busy
//   --idle-threshold %     the other clients' share of the GPU's time that is idle (default 15)
//   --idle-wait s          how long to wait for an idle GPU (default 20; 60 in reload mode)
//   --load-timeline off    no machine-load timeline (default on)
//   --preload-wait s       the longest wait for a shared slot to preload in (default 60)
//   --hang s               a scene with no progress for s seconds is lost (default 180)
//   --hooks off            leave out ?profile: frame intervals only (default on)
//   --world-cache off      generate the island as on a first visit (default on)
//   --profile-dir dir      Chrome's profile (default <os tmpdir>/ponlai-profile-frame-chrome)
//   --repeat n             run the whole set n times (default 1)
//   --detail, --raw        each pass's own time, every frame
//   --screenshots          a JPEG per scene
//   --out dir, --label name   the output folder (default artifacts/perf/<label>; label: kind + time)
//   --report path          render summary.md again from a run's files: no browser, no lock
//   --list                 print the scenes and exit
//
// By default the tier's render scale is pinned at its baseline for the viewport (`dpr` added to the
// query; ultra's native 4K at the default viewport, high's 1440p's pixel count). `--accept`,
// `--display`, `--scales` and a `dpr` in the url or `--q` are never pinned. `--compare` and
// `--accept` load their pages with `drsStore=off` and `frameFallback=0`, so both sides start alike
// and hold one rate. A/B decisions rest on GPU time; frame rates for final numbers come from a run
// with `--timestamps off` or `both`, since timestamp queries change Chrome's pacing.
//
// Output:
//   stdout: the path of summary.md. stderr: the `[profile]` log of the run.
//   <out>/profile.json (every figure, with `meta`), <out>/summary.md (the tables and verdicts),
//   <out>/meta.json and <out>/scenes.jsonl (written as the run goes, for `--report` on an
//   unfinished run), <out>/load.jsonl (the machine's load once a second, macOS), and with `--screenshots`
//   a JPEG per scene.
//
// GPU lock and browser:
//   Takes the GPU lock (docs/reference/gpu-lock.md) alone for what it measures, one scene at a time
//   (a lease that keeps its place); a build not loaded before is first preloaded under a shared
//   slot. No browser is open while it queues. It opens Chrome headless, or headed with `--display`,
//   which needs the display gate. `--report` and `--list` take no lock and open no browser.
//
// Cost:
//   A page load, then per scene a warm-up and the measured window: a default run of six scenes takes
//   about a minute under the lock; a compare about twice its slices' time per scene.
//
// Exit codes:
//   0  the run finished (acceptance verdicts are written either way without `--strict`)
//   1  a bad option, a spoiled run (a page paused or pinned during it), `--strict` with a FAIL, no
//      progress outside a scene, or an unhandled error
//   3  another client kept the GPU busy past `--idle-wait` (without `--contended`): nothing measured
//      or the run stopped with the finished scenes written

import '../kit/help.mjs';
import { existsSync } from 'node:fs';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { withGpuLock } from '../kit/gpu-lock.mjs';
import { announceHeadedRun } from '../kit/display-gate.mjs';
import { startLoadTimeline } from '../kit/load-timeline.mjs';
import { ACCEPT, ACCEPT_MAX, BLOCK, BLOCKS, CHROME_ARGS, COMPARE, CONTENDED_OK, DISPLAY, EXIT_CONTENDED, EXTRA_Q, FRESH, H, HANG_SECONDS, HOOKS, IDLE_THRESHOLD, IDLE_WAIT, LABEL, LAG, LOAD_TIMELINE, MIN_SLICES, MODE, MOTION, ORBIT, PLAY, OUT, QUALITY, REPEAT, SCALE, SCALES, SECONDS, SETTLE, SLICE, SLICES, STOP_MARGIN, STOP_WIDTH, STRICT, TARGET, TARGET_SLACK, TIMESTAMP_MODE, TOGGLE, CONTENT, KINDS, URL_A, VSYNC, W, WARMUP, WORLD_CACHE, executablePath, flags, opt, sceneNames } from './profile-frame/options.mjs';
import { state } from './profile-frame/state.mjs';
import { acceptance, r2 } from './profile-frame/stats.mjs';
import { guarded, hung, newRun, progress, progressAt, spoiled } from './profile-frame/guard.mjs';
import { FULL_SCREEN, annotateLoads, holds, idleCheck, idleText, loadMarkdown, loadRows, lockStop, releasedMs, stopPages } from './profile-frame/machine.mjs';
import { gpuInfo } from './profile-frame/page.mjs';
import { pct } from './profile-frame/display.mjs';
import { pageNames, plan, runPage, runPair, runToggle, runVariant, scaleText } from './profile-frame/runs.mjs';
import { compareMarkdown, compareReport, hungMarkdown, markdownProfile, mergeModes, sliceMarkdown, sliceReport, unfinishedReport } from './profile-frame/report.mjs';
import { chromeVersion, close, open, preload } from './profile-frame/browser.mjs';
import { contentMarkdown, contentReports, contentToggles } from './profile-frame/content.mjs';

async function main() {

	await mkdir( OUT, { recursive: true } );
	state.scenesFile = path.join( OUT, 'scenes.jsonl' );
	await writeFile( state.scenesFile, '' );
	// a profile.json or meta.json left by an earlier run into this folder would be read with this
	// run's scenes by --report
	for ( const name of [ 'profile.json', 'meta.json' ] ) await rm( path.join( OUT, name ), { force: true } );
	const label = `profile-frame ${ LABEL }`;
	const begun = Date.now();
	// Setup outside the exclusive lock: when the profile's caches may not hold this build yet, the
	// preload under a shared GPU slot (see preload). No browser is open while a request queues: the
	// preload opens its own inside its slot, and the run's opens once the exclusive lock is held and
	// the GPU found idle (two headed runs died queued with their window already open).
	const version = chromeVersion();
	const errors = [];
	// the run's browser, its first page and context (reopened after a hang)
	let browser = null, page = null, context = null;
	const temporaries = [];
	const openRun = async () => {

		browser = await open( errors );
		( { page, context } = browser );
		state.runChromePid = browser.pid;
		if ( browser.temporary ) temporaries.push( browser.dir );

	};
	state.reopen = async () => {

		await close( browser );
		await openRun();
		console.error( `[profile] Chrome opened again, ${ browser.temporary ? 'on a temporary profile (cold world and shader caches)' : 'on its profile' }` );
		progress();

	};
	state.openPages = () => browser?.context.pages() ?? [];
	// a runner abandoned at a hang fails at its next call into the closed browser
	process.on( 'unhandledRejection', ( error ) => {

		if ( hung.length && /closed|Target/.test( String( error?.message ) ) ) return;
		console.error( error );
		process.exit( 1 );

	} );
	let started = 0, held = 0, waitedMs = 0, result = null, preloaded = null, refused = null;
	try {

		preloaded = await preload( label, version );
		const requested = Date.now();
		await withGpuLock( label, async () => {

			// the run's time from here on: the lock's wait is someone else's run
			started = Date.now();
			state.holdStart = started;
			state.lockLabel = label;
			state.freshHold = true;
			waitedMs = started - requested;
			if ( waitedMs > 1000 ) console.error( `[profile] GPU lock acquired after ${ ( waitedMs / 1000 ).toFixed( 0 ) } s` );
			// the machine's load from here to the end of the run (see annotateLoads)
			if ( LOAD_TIMELINE && ! state.timeline ) state.timeline = startLoadTimeline( { file: path.join( OUT, 'load.jsonl' ), runPid: () => state.runChromePid } );
			// the opening check: before the browser opens, or in full-screen display mode once its
			// window is up, on its blank page (see idleCheck: full screen removes the other windows' load)
			// the user is told before the window takes the screen (a full-screen run opens it
			// for its idle check), once per run (not on a reopen)
			if ( DISPLAY && ! state.headedAnnounced ) {

				state.headedAnnounced = true;
				const minutes = Math.ceil( sceneNames.length * SLICES * SLICE * ( COMPARE ? 2 : 1 ) / 60 ) + 1;
				await announceHeadedRun( { label: LABEL, scenes: sceneNames.length, minutes } );

			}
			const opening = () => idleCheck( { seconds: 3, wait: IDLE_WAIT } );
			const gpuIdle = FULL_SCREEN ? ( await openRun(), await opening() ) : await opening();
			// another client keeps the GPU busy: a run measured now is marked contended and its
			// verdicts are inconclusive, so it stops here (releasing the lock) unless asked to go on
			if ( gpuIdle.contended && ! CONTENDED_OK ) {

				refused = gpuIdle;
				return;

			}
			if ( gpuIdle.contended ) state.idleWaitLoad = 0;
			state.startIdle = gpuIdle;
			// the browser opens now (its blank page draws nothing: the idle check stands for the first
			// load's, as before)
			if ( ! FULL_SCREEN ) await openRun();
			console.error( `[profile] ${ idleText( gpuIdle ) } (max ${ gpuIdle.idle?.max ?? '?' } %)${ gpuIdle.contended ? ', CONTENDED' : '' }; Chrome: ${ executablePath ?? 'Playwright Chromium' }; mode ${ CONTENT ? 'content' : TOGGLE ? 'toggle' : MODE }${ VSYNC ? ', vsync' : ', uncapped' }${ ACCEPT ? `, accept at ${ TARGET } ms` : '' }` );
			// a run that stops making progress outside a scene (a scene's hang is `guarded`'s) fails
			// rather than holding the lock
			progress();
			const watchdog = setInterval( () => {

				if ( Date.now() - progressAt < HANG_SECONDS * 1000 + 60000 ) return;
				console.error( `[profile] no progress for ${ Math.round( HANG_SECONDS / 60 + 1 ) } minutes: giving up (the GPU lock is released; finished scenes are in ${ state.scenesFile })` );
				process.exit( 1 );

			}, 5000 );
			watchdog.unref();
			const log = ( line ) => { progress(); console.error( `[profile] ${ line }` ); };
			const meta = {
				label: LABEL, url: URL_A, viewport: { width: W, height: H, scale: SCALE }, quality: QUALITY, warmup: WARMUP, seconds: SECONDS, orbit: ORBIT,
				chrome: version, args: CHROME_ARGS, gpuIdle, started: new Date().toISOString(), fresh: FRESH, eval: opt( 'eval', '' ), extraQuery: EXTRA_Q,
				mode: CONTENT ? 'content' : TOGGLE ? 'toggle' : MODE, worldCache: WORLD_CACHE, vsync: VSYNC, timestampMode: TIMESTAMP_MODE, hooks: HOOKS, display: DISPLAY, motion: MOTION, play: PLAY, preload: preloaded,
			};
			const evals = [ opt( 'eval-a', opt( 'eval', '' ) ), opt( 'eval-b', opt( 'eval', '' ) ) ];
			const tsModes = TIMESTAMP_MODE === 'both' ? [ true, false ] : [ TIMESTAMP_MODE !== 'off' ];
			if ( CONTENT ) meta.compare = { A: 'each kind shown', B: 'each kind hidden', kinds: KINDS, block: BLOCK, blocks: BLOCKS, lag: LAG };
			else if ( TOGGLE ) meta.compare = { A: `${ URL_A } with on = false`, B: `${ URL_A } with on = true`, toggle: TOGGLE, block: BLOCK, blocks: BLOCKS, lag: LAG };
			else if ( COMPARE && MODE === 'page' ) meta.compare = { A: COMPARE[ 0 ], B: COMPARE[ 1 ], evalA: evals[ 0 ], evalB: evals[ 1 ], slices: SLICES, minSlices: MIN_SLICES, stopMargin: STOP_MARGIN, stopWidth: STOP_WIDTH, slice: SLICE, settle: SETTLE, front: true };
			else if ( COMPARE ) meta.compare = { A: COMPARE[ 0 ], B: COMPARE[ 1 ], evalA: evals[ 0 ], evalB: evals[ 1 ] };
			if ( SCALES.length ) meta.scales = SCALES;
			if ( ACCEPT ) meta.accept = { target: TARGET, limit: r2( TARGET + TARGET_SLACK ), maxFrame: ACCEPT_MAX };
			// the meta known at the start, for --report on a run that does not finish
			await writeFile( path.join( OUT, 'meta.json' ), JSON.stringify( meta, null, 1 ) );
			if ( CONTENT ) {

				// each kind of the content list hidden in turn, in one page load (content.mjs)
				const pairs = {}, info = {};
				await guarded( sceneNames, ( scene ) => Object.keys( pairs ).length > 0 && Object.values( pairs ).every( ( p ) => p[ 0 ].scenes[ scene ] ),
					( left ) => runToggle( page, URL_A, opt( 'eval', '' ), contentToggles( KINDS, info, log ), log, left, true, pairs ) );
				for ( const [ name, pair ] of Object.entries( pairs ) ) await annotateLoads( pair, name );
				const content = { ...info, reports: contentReports( pairs ) };
				meta.timestamps = true;
				const s = Object.values( pairs )[ 0 ]?.[ 0 ].loads[ 0 ]?.startup;
				meta.render = s?.diagnostics ? `${ s.diagnostics.render.join( 'x' ) } -> ${ s.diagnostics.canvas.join( 'x' ) }${ s.diagnostics.upscaled ? ' (FSR)' : '' }` : null;
				result = { meta, json: () => ( { meta, content, runs: pairs, errors } ), markdown: () => contentMarkdown( meta, content ) };

			} else if ( TOGGLE || ( COMPARE && MODE === 'page' ) ) {

				// A/B in page mode: GPU time first (timestamps on), the frame rate without them
				const reports = [];
				let runs = null;
				for ( const timestamps of tsModes ) {

					if ( tsModes.length > 1 ) log( timestamps ? 'with timestamps (GPU time per pass)' : 'without timestamps (frame intervals)' );
					const pair = [ newRun(), newRun() ];
					await guarded( sceneNames, ( scene ) => Boolean( pair[ 0 ].scenes[ scene ] ), ( left ) => TOGGLE ? runToggle( page, URL_A, opt( 'eval', '' ), [ { name: 'toggle', js: TOGGLE } ], log, left, timestamps, { toggle: pair } ) :
						runPair( context, COMPARE, evals, log, left, timestamps, pair ), tsModes.length > 1 ? `timestamps ${ timestamps ? 'on' : 'off' }` : '' );
					const [ A, B ] = pair;
					await annotateLoads( pair, tsModes.length > 1 ? `timestamps ${ timestamps ? 'on' : 'off' }` : '' );
					runs ??= { A: [ A ], B: [ B ] };
					reports.push( { timestamps, report: sliceReport( A, B ), strayFrames: [ A.strayFrames, B.strayFrames ] } );
					if ( ! TOGGLE ) for ( const [ scene, r ] of Object.entries( reports[ reports.length - 1 ].report ) ) log( `${ scene.padEnd( 20 ) } scale A ${ scaleText( r.scale[ 0 ] ) }, B ${ scaleText( r.scale[ 1 ] ) }${ r.late ? `; late frames ${ pct( r.late.a ) } -> ${ pct( r.late.b ) }, ${ r.fps?.a ?? '–' } -> ${ r.fps?.b ?? '–' } fps (fallback ${ pct( r.fallback?.a ) } -> ${ pct( r.fallback?.b ) })` : '' }` );
					if ( A.strayFrames || B.strayFrames ) log( `WARNING: a stopped page drew ${ A.strayFrames } / ${ B.strayFrames } frames` );

				}
				meta.timestamps = TIMESTAMP_MODE === 'both' ? 'both' : tsModes[ 0 ];
				const renderAt = ( s ) => s?.diagnostics ? `${ s.diagnostics.render.join( 'x' ) } -> ${ s.diagnostics.canvas.join( 'x' ) }${ s.diagnostics.upscaled ? ' (FSR)' : '' }` : null;
				meta.render = renderAt( runs.A[ 0 ].loads[ 0 ]?.startup );
				// each page's render at its load (a dynamic scale moves it afterwards: see each scene's scale)
				meta.renderB = renderAt( runs.B[ 0 ].loads[ 0 ]?.startup );
				if ( DISPLAY ) meta.viewport = await page.evaluate( () => ( { width: innerWidth, height: innerHeight, scale: devicePixelRatio } ) );
				result = { meta, json: () => ( { meta, runs, reports, errors } ), markdown: () => sliceMarkdown( meta, reports ) };

			} else if ( ! COMPARE ) {

				const run = async ( timestamps, suffix, names = sceneNames ) => {

					const out = newRun();
					const record = { mode: MODE, timestamps, scale: state.renderScale, run: suffix || null };
					await guarded( names, ( scene ) => Boolean( out.scenes[ scene ] ), ( left ) => MODE === 'reload' ? runVariant( page, URL_A, opt( 'eval', '' ), log, plan( left ), suffix, timestamps, out, record ) :
						runPage( page, URL_A, opt( 'eval', '' ), log, left, suffix, timestamps, out, record ), [ suffix, `timestamps ${ timestamps ? 'on' : 'off' }` ].filter( Boolean ).join( ', ' ) );
					await annotateLoads( [ out ], [ suffix.replace( /^-/, '' ), `timestamps ${ timestamps ? 'on' : 'off' }` ].filter( Boolean ).join( ', ' ) );
					return out;

				};
				const runs = [];
				for ( const scale of SCALES.length ? SCALES : [ null ] ) {

					state.renderScale = scale;
					if ( scale !== null ) log( `render scale ${ scale } (dpr=${ scale })` );
					for ( let k = 0; k < REPEAT; k ++ ) {

						if ( REPEAT > 1 ) log( `run ${ k + 1 } / ${ REPEAT }` );
						const suffix = ( scale !== null ? `-dpr${ scale }` : '' ) + ( REPEAT > 1 ? `-run${ k + 1 }` : '' );
						let result;
						if ( TIMESTAMP_MODE === 'both' ) {

							log( 'without timestamps (frame intervals)' );
							const off = await run( false, suffix );
							log( 'with timestamps (GPU time per pass)' );
							const on = await run( true, suffix );
							result = mergeModes( off, on );

						} else if ( TIMESTAMP_MODE === 'auto' ) {

							// the verdict rests on the frames without timestamps; the GPU busy time
							// only explains a scene that did not pass (and tells a contended failure
							// that no idle GPU would fix), so only those scenes run again with them
							log( 'without timestamps (frame intervals)' );
							const off = await run( false, suffix );
							const again = Object.keys( off.scenes ).filter( ( scene ) => ! acceptance( off.scenes[ scene ] ).pass );
							if ( again.length ) log( `with timestamps (GPU time per pass), the scenes that did not pass: ${ again.join( ', ' ) }` );
							else log( 'every scene passed: no run with timestamps' );
							result = mergeModes( off, again.length ? await run( true, suffix, again ) : { scenes: {}, loads: [] } );

						} else {

							result = await run( TIMESTAMP_MODE !== 'off', suffix );

						}
						const d = result.loads[ 0 ]?.startup?.diagnostics;
						result.scale = scale;
						result.render = d ? `${ d.render.join( 'x' ) } -> ${ d.canvas.join( 'x' ) }${ d.upscaled ? ' (FSR)' : '' }` : null;
						// the page caps the render's ratio at the display's (and a quality's budget may lower it)
						if ( scale !== null && d && Math.abs( d.dpr - scale ) > 0.01 ) log( `WARNING: render scale ${ scale } asked, the page renders at ${ d.dpr } (${ d.render.join( 'x' ) })` );
						if ( ACCEPT ) for ( const [ scene, r ] of Object.entries( result.scenes ) ) {

							r.accept = acceptance( r );
							const a = r.accept;
							log( `accept ${ scale !== null ? `dpr ${ scale } ` : '' }${ scene.padEnd( 20 ) } ${ a.verdict }  median ${ a.median } p95 ${ a.p95 } p99 ${ a.p99 } max ${ a.max } ms, ${ a.framesOver25 } of ${ a.frames } frames over ${ ACCEPT_MAX } ms, gpu busy ${ a.gpuBusy ?? '–' } (p95 ${ a.gpuBusyP95 ?? '–' }), scale ${ scaleText( a.scale ) } (${ scaleText( a.scaleWithTimestamps ) })${ a.pass ? '' : ` (${ a.reasons.join( ', ' ) })` }` );

						}
						runs.push( result );

					}

				}
				state.renderScale = null;
				if ( DISPLAY ) meta.viewport = await page.evaluate( () => ( { width: innerWidth, height: innerHeight, scale: devicePixelRatio } ) );
				if ( ACCEPT ) {

					const verdicts = runs.flatMap( ( run ) => Object.values( run.scenes ).map( ( r ) => r.accept.verdict ) );
					const tally = {};
					for ( const v of verdicts ) tally[ v ] = ( tally[ v ] ?? 0 ) + 1;
					log( `accept: ${ verdicts.length } scene runs: ${ Object.entries( tally ).map( ( [ v, n ] ) => `${ n } ${ v }` ).join( ', ' ) }` );
					if ( STRICT && tally.FAIL ) process.exitCode = 1;

				}
				const s = runs[ 0 ].loads.find( ( l ) => l.startup?.timestamps )?.startup ?? runs[ 0 ].loads[ 0 ]?.startup;
				meta.timestamps = TIMESTAMP_MODE === 'both' || TIMESTAMP_MODE === 'auto' ? TIMESTAMP_MODE : s?.timestamps;
				meta.render = s?.diagnostics ? `${ s.diagnostics.render.join( 'x' ) } -> ${ s.diagnostics.canvas.join( 'x' ) }${ s.diagnostics.upscaled ? ' (FSR)' : '' }` : null;
				result = { meta, json: () => ( { meta, runs, errors } ), markdown: () => markdownProfile( meta, runs ) };

			} else {

				if ( TIMESTAMP_MODE === 'both' ) log( '--compare --mode reload runs one mode: timestamps on' );
				// A B B A for each page load's scenes, so a drift of the machine over the run cancels
				const runs = { A: [], B: [] };
				for ( let k = 0; k < REPEAT; k ++ ) for ( const group of plan( sceneNames ) ) {

					for ( const v of [ 0, 1, 1, 0 ] ) {

						log( `variant ${ 'AB'[ v ] }: ${ COMPARE[ v ] }${ evals[ v ] ? ` eval ${ evals[ v ] }` : '' }` );
						pageNames.set( page, 'AB'[ v ] );
						const run = newRun();
						const record = { mode: 'reload compare', variant: 'AB'[ v ] };
						await guarded( group.scenes, ( scene ) => Boolean( run.scenes[ scene ] ), ( left ) => runVariant( page, COMPARE[ v ], evals[ v ], log, [ { ...group, scenes: left } ], `-${ 'AB'[ v ] }`, undefined, run, record ), `variant ${ 'AB'[ v ] }` );
						await annotateLoads( [ run ], `variant ${ 'AB'[ v ] }` );
						// one entry per repetition, holding every scene
						const list = runs[ 'AB'[ v ] ];
						const slot = list.find( ( r ) => ! Object.keys( r.scenes ).some( ( s ) => group.scenes.includes( s ) ) );
						if ( slot ) { Object.assign( slot.scenes, run.scenes ); slot.loads.push( ...run.loads ); } else list.push( run );

					}

				}
				const report = compareReport( runs );
				result = { meta, json: () => ( { meta, runs, report, errors } ), markdown: () => compareMarkdown( meta, report ) };

			}
			// a page paused or pinned during the run: in the results and the summary
			if ( spoiled ) meta.spoiled = spoiled;
			// scenes that hung: in the results, the summary and the run's output
			if ( hung.length ) {

				meta.hung = hung;
				log( `LOST: ${ hung.map( ( h ) => `${ h.scene }${ h.run ? ` (${ h.run })` : '' } ${ h.failed ? 'failed' : h.closed ? 'closed' : 'hung' }` ).join( ', ' ) }${ hung.length >= 2 ? '; the run stopped at the second' : '' }` );

			}
			// the measurements are done: once every page's loop stood still (no frame, its queue
			// drained), nothing of this run renders and the lock goes to the next run
			await stopPages( context.pages() );
			held = Date.now() - started - releasedMs;
			meta.holds = { releases: holds.length, awaySeconds: r2( releasedMs / 1000 ), taken: holds };
			if ( lockStop ) meta.contendedStop = { scene: lockStop.scene, idle: lockStop.idle.idle?.mean ?? null, clients: lockStop.idle.clients ?? [] };
			meta.load = ! LOAD_TIMELINE ? { skipped: 'off (--load-timeline off)' } : ! state.timeline ? { skipped: 'not sampled on this platform' } :
				{ file: state.timeline.file, threshold: IDLE_THRESHOLD, rows: loadRows };
			clearInterval( watchdog );

		} );
		if ( refused ) {

			const busy = refused.clients?.length ? `: ${ refused.clients.map( ( c ) => `${ c.name } ${ c.percent } %` ).join( ', ' ) }` : '';
			console.error( `[profile] CONTENDED: ${ refused.by === 'clients' ? 'the GPU\'s other clients (this run\'s Chrome and WindowServer left out) still took' : 'the GPU was still' } ${ refused.idle?.mean } % ${ refused.by === 'clients' ? 'of its time' : 'busy outside the lock' } after ${ Math.round( refused.waitedMs / 1000 ) } s${ busy }. ` +
				`Nothing was measured (exit ${ EXIT_CONTENDED }): stop that client and run again, wait longer with --idle-wait s, or measure anyway with --contended (results marked contended).` );
			process.exitCode = EXIT_CONTENDED;
			return;

		}
		const { meta } = result;
		meta.gpu = await gpuInfo( page );
		meta.finished = new Date().toISOString();
		// wallSeconds: the run under the exclusive lock (as before: from taking it to the results);
		// the setup before it (launch, preload and its shared slot) and the wait for the lock apart
		meta.wallSeconds = r2( held / 1000 );
		meta.lockWaitSeconds = r2( waitedMs / 1000 );
		meta.totalSeconds = r2( ( Date.now() - begun ) / 1000 );
		await writeFile( path.join( OUT, 'profile.json' ), JSON.stringify( result.json(), null, 1 ) );
		await writeFile( path.join( OUT, 'summary.md' ), result.markdown() + loadMarkdown( meta ) + hungMarkdown( meta ) );
		if ( errors.length ) console.error( errors.slice( 0, 10 ).join( '\n' ) );
		if ( lockStop ) {

			console.error( `[profile] CONTENDED at ${ lockStop.scene }: ${ lockStop.idle.by === 'clients' ? 'the GPU\'s other clients still took' : 'the GPU was still' } ${ lockStop.idle.idle?.mean } % ${ lockStop.idle.by === 'clients' ? 'of its time' : 'busy' } after the lock came back. The run stopped there with the finished scenes written (exit ${ EXIT_CONTENDED }); --contended measures anyway.` );
			process.exitCode = EXIT_CONTENDED;

		}

	} finally {

		await state.timeline?.stop();
		if ( browser ) await close( browser );
		for ( const dir of temporaries ) await rm( dir, { recursive: true, force: true } );

	}
	// the waits for the GPU lock: the opening one, the preload's for its shared slot, and the lock's
	// time away between scenes (see holdScene)
	const waits = waitedMs + ( preloaded?.lockWaitMs ?? 0 ) + releasedMs;
	console.error( `[profile] done: ${ ( held / 1000 ).toFixed( 0 ) } s under the exclusive lock${ holds.length ? ` (given up ${ holds.length } times between scenes, ${ ( releasedMs / 1000 ).toFixed( 0 ) } s away)` : '' }` );
	console.error( `[profile] ${ ( ( Date.now() - begun - waits ) / 1000 ).toFixed( 0 ) } s in all without the waits for the GPU lock (${ ( waits / 1000 ).toFixed( 0 ) } s: before the run, for the preload's slot and between scenes)` );
	console.log( path.join( OUT, 'summary.md' ) );
	if ( spoiled ) {

		console.error( `[profile] STOPPED: ${ spoiled.message }. Finished scenes are in ${ OUT }.` );
		process.exitCode = 1;

	}

}

if ( flags.has( '--report' ) ) {

	// re-render summary.md from a profile.json written earlier (after a change to the report), or
	// rebuild it from the scenes.jsonl of a run that did not finish (see unfinishedReport)
	const file = opt( 'report' );
	const dir = file.endsWith( '.json' ) || file.endsWith( '.jsonl' ) ? path.dirname( file ) : file;
	if ( file.endsWith( 'scenes.jsonl' ) || ( ! file.endsWith( '.json' ) && ! existsSync( path.join( dir, 'profile.json' ) ) ) ) {

		await unfinishedReport( dir );

	} else {

		const data = JSON.parse( await readFile( file.endsWith( '.json' ) ? file : path.join( dir, 'profile.json' ), 'utf8' ) );
		const out = path.join( dir, 'summary.md' );
		await writeFile( out, ( data.content ? contentMarkdown( data.meta, data.content ) : data.reports ? sliceMarkdown( data.meta, data.reports ) : data.report ? compareMarkdown( data.meta, data.report ) : markdownProfile( data.meta, data.runs ) ) + loadMarkdown( data.meta ) + hungMarkdown( data.meta ) );
		console.log( out );

	}

} else {

	await main();

}

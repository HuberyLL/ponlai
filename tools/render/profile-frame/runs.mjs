// tools/render/profile-frame.mjs's runners: a profile's scenes in one page or a load per group,
// an A/B in alternating slices of two pages (--compare), and an A/B inside one page (--toggle).

import path from 'node:path';
import { sampleGpuUtilisation } from '../../kit/gpu-lock.mjs';
import { BLOCK, BLOCKS, CPU_PROFILE, DISPLAY, GAME_PAGE, GPU_DONE, INSTRUMENTS, PLAY, QUALITY, FRESH, LAG, MIN_SLICES, MOTION, ORDER, OUT, RAW, REPEAT, SCALE_LOG, SCALE_SETTLE, SCENES, SCREENSHOTS, SECONDS, SETTLE, SLICE, SLICES, STOP_MARGIN, STOP_WIDTH, TIMESTAMP_MODE, VSYNC, WARMUP, sceneNames } from './options.mjs';
import { state } from './state.mjs';
import { r2, sliceStats, summarise, welch } from './stats.mjs';
import { beginScene, checkState, newRun, progress, sceneDone, step } from './guard.mjs';
import { holdScene, loadIdle, nextScene, sleep, stopPages } from './machine.mjs';
import { Frames, expired, load, measure, prepare, scaleChanges, scaleLogText, scaleState, settleScale, warm } from './page.mjs';
import { displayLog, displayStats, driveUser, lateShare, poolDisplay, r3, startSamples, startTrace } from './display.mjs';
import { topGroups } from './report.mjs';
import { play } from './play.mjs';
import { recordTrace, tracePasses } from './instruments.mjs';
import { startCpuProfile } from '../../kit/cpuprofile.mjs';

// headless Chrome's refresh under vsync (ms)
const HEADLESS_REFRESH = 1000 / 60;

export function plan( names ) {

	// page loads: scenes sharing a query share a load (a weather change last), unless --fresh
	const loads = [];
	for ( const name of names ) {

		const q = SCENES[ name ].q;
		const load = ! FRESH && loads.find( ( l ) => l.q === q && ! l.scenes.some( ( s ) => SCENES[ s ].change ) );
		if ( load ) load.scenes.push( name );
		else loads.push( { q, scenes: [ name ] } );

	}
	for ( const l of loads ) l.scenes.sort( ( a, b ) => ( SCENES[ a ].change ? 1 : 0 ) - ( SCENES[ b ].change ? 1 : 0 ) );
	return loads;

}

export const scaleText = ( s ) => s ? s.min === s.max ? `${ s.median }` : `${ s.median } (${ s.min }-${ s.max }, ${ s.changes } changes)` : '–';
const sceneLog = ( scene, r, extra = '' ) => `${ scene.padEnd( 20 ) } ${ extra }scale ${ scaleText( r.renderScale ) }  ${ VSYNC ? `>25 ms ${ r.over25Count }  max ${ r.interval.max }  ` : '' }median ${ r.interval.median } p95 ${ r.interval.p95 } p99 ${ r.interval.p99 } ms  gpu busy ${ r.gpu.median } (gpu interval ${ r.gpuInterval.median } p95 ${ r.gpuInterval.p95 })  js ${ r.js.median } (+ ${ r.submitWait.median } blocked)  frames ${ r.frames }  hitches ${ r.hitches.count } / gpu ${ r.gpuHitches.count }${ r.stutters ? `  stutters ${ r.stutters.count } (${ r.stutters.missed } refreshes missed)` : '' }  missing ${ r.missingPasses }  top ${ topGroups( r, 3 ) }`;

// reload mode: a fresh page load per group of scenes
export async function runVariant( page, base, evalJs, log, groups = plan( sceneNames ), shotSuffix = '', timestamps = TIMESTAMP_MODE !== 'off', out = newRun(), record = {} ) {

	const results = out.scenes;
	const loads = out.loads;
	for ( const group of groups ) {

		beginScene( group.scenes[ 0 ] );
		step( 'the halt before the scene' );
		await stopPages( [ page ] );
		if ( await holdScene( group.scenes[ 0 ], log, true ) === false ) break;
		// between page loads the GPU should be idle: anything rendering now is outside this run (the
		// first load's page is blank already)
		if ( ! state.startIdle ) {

			await page.goto( 'about:blank' );
			await page.waitForTimeout( 1000 );

		}
		const gpuIdle = await loadIdle( log );
		const loaded = await load( page, base, SCENES[ group.scenes[ 0 ] ].q, timestamps );
		loads.push( { scenes: group.scenes, loadMs: loaded.loadMs, url: loaded.url, gpuIdle, startup: loaded.startup } );
		const entry = loads[ loads.length - 1 ];
		if ( SCALE_LOG ) await scaleChanges( page );
		let sceneIdle = gpuIdle;
		for ( const scene of group.scenes ) {

			beginScene( scene );
			if ( scene !== group.scenes[ 0 ] ) {

				const held = await nextScene( page, scene, log );
				if ( held === false ) break;
				sceneIdle = held ?? sceneIdle;

			}
			await prepare( page, scene, evalJs, false );
			const { frames, info, at } = await measure( page, scene );
			await checkState( page, scene );
			if ( SCREENSHOTS ) await page.screenshot( { path: path.join( OUT, `${ scene }${ shotSuffix }.jpg` ), type: 'jpeg', quality: 70, scale: 'css' } );
			const r = { ...summarise( frames, { refresh: VSYNC ? HEADLESS_REFRESH : null } ), profiler: info, gpuIdle: sceneIdle.idle?.mean ?? null, contended: sceneIdle.contended, window: { at } };
			if ( RAW ) r.raw = frames;
			if ( SCALE_LOG ) r.scaleLog = await scaleChanges( page );
			results[ scene ] = r;
			log( sceneLog( scene, r, `[gpu ${ info.utilisation?.mean ?? '?' } %] ` ) );
			if ( SCALE_LOG ) log( `${ scene.padEnd( 20 ) } scale changes: ${ scaleLogText( r.scaleLog ) }` );
			await sceneDone( { ...record, timestamps, scene, result: r } );

		}
		// the startup frames' GPU completions arrive late with a deep queue: read them again now
		if ( entry.startup ) entry.startup.startup = await page.evaluate( () => window.__PONLAI_PROFILE__.info().startup );
		if ( state.stopRun ) break;

	}
	return out;

}

// page mode: one load, every scene switched at runtime. Each scene's results are summarised as its
// window ends (once its frames' GPU times are in), so a later hang loses none of them.
export async function runPage( page, base, evalJs, log, names = sceneNames, shotSuffix = '', timestamps = TIMESTAMP_MODE !== 'off', out = newRun(), record = {} ) {

	beginScene( names[ 0 ] );
	step( 'the halt before the scene' );
	await stopPages( [ page ] );
	if ( await holdScene( names[ 0 ], log, true ) === false ) return out;
	await page.goto( 'about:blank' );
	const gpuIdle = await loadIdle( log );
	const loaded = await load( page, base, SCENES[ names[ 0 ] ].q, timestamps );
	log( `loaded ${ loaded.url } in ${ ( loaded.loadMs / 1000 ).toFixed( 1 ) } s (world cache ${ JSON.stringify( loaded.startup.diagnostics.worldCache ) })` );
	const entry = { scenes: names, loadMs: loaded.loadMs, url: loaded.url, gpuIdle, startup: loaded.startup, hooks: loaded.hooks };
	out.loads.push( entry );
	if ( SCALE_LOG ) await scaleChanges( page );
	const frames = new Frames( page );
	let sceneIdle = gpuIdle;
	for ( const scene of names ) {

		beginScene( scene );
		if ( scene !== names[ 0 ] ) {

			const held = await nextScene( page, scene, log );
			if ( held === false ) break;
			sceneIdle = held ?? sceneIdle;

		}
		const def = SCENES[ scene ];
		const { switchMs, t } = await prepare( page, scene, evalJs, true );
		const compile = ( await warm( frames, [ t ], WARMUP ) )[ 0 ];
		if ( SCALE_SETTLE > 0 ) compile.scaleSettle = await settleScale( page );
		const trace = DISPLAY ? await startTrace( page, { stages: GPU_DONE } ) : null;
		const sampler = DISPLAY ? await startSamples( page, { gpuDone: GPU_DONE } ) : null;
		const t0 = await page.evaluate( ( { change } ) => {

			if ( change ) window.__PONLAI__.setWeather( change.weather, change.seconds );
			return performance.now();

		}, { change: def.change ?? null } );
		const recording = INSTRUMENTS ? recordTrace( INSTRUMENTS, OUT, scene, SECONDS, shotSuffix ) : null;
		const cpu = CPU_PROFILE ? await startCpuProfile( page ) : null;
		const [ utilisation, regained, marks ] = await Promise.all( [ sampleGpuUtilisation( Math.max( SECONDS - 0.5, 0.5 ) ), MOTION === 'user' ? driveUser( page, SECONDS ) : sleep( SECONDS * 1000 ),
			PLAY ? play( page, SECONDS, { quality: QUALITY, game: GAME_PAGE } ) : [] ] );
		if ( marks.length ) log( `${ scene.padEnd( 20 ) } played: ${ marks.map( ( m ) => `${ m.name }${ m.result ? ` (${ m.result })` : '' } at ${ ( ( m.at - t0 ) / 1000 ).toFixed( 1 ) } s` ).join( ', ' ) }` );
		if ( regained ) log( `${ scene.padEnd( 20 ) } a drag lost its pointer to an event the run did not send (the system cursor's?) ${ regained } time(s); pressed again` );
		const t1 = await frames.now();
		const cpuProfile = cpu ? await cpu.stop() : null;
		const sampled = sampler ? await sampler.stop() : null;
		const displayed = trace ? displayStats( await trace.end(), sampled, t0, t1 ) : undefined;
		await checkState( page, scene );
		if ( SCREENSHOTS ) await page.screenshot( { path: path.join( OUT, `${ scene }${ shotSuffix }.jpg` ), type: 'jpeg', quality: 70, scale: 'css' } );
		const sw = { ms: r2( switchMs ), ...compile };
		log( `${ scene.padEnd( 20 ) } switched in ${ Math.round( switchMs ) } ms, warmed ${ compile.seconds } s (${ compile.pipelines } pipelines, ${ compile.pipelineMs } ms JS, last ${ compile.lastCompileMs } ms after the switch)${ compile.scaleSettle ? `, scale settled at ${ compile.scaleSettle.scale } after ${ compile.scaleSettle.seconds } s more` : '' }` );
		// the window's last frames' timestamps arrive a few frames later (the next scene waits for them)
		await frames.settle( t1 );
		const info = await page.evaluate( () => {

			const { lostPasses, failedPasses, readbackMs } = window.__PONLAI_PROFILE__.info();
			return { lostPasses, failedPasses, readbackMs };

		} );
		const list = frames.in( t0, t1 );
		const origin = await frames.origin();
		const r = { ...summarise( list, { refresh: displayed?.refresh ?? ( VSYNC ? HEADLESS_REFRESH : null ), marks } ), profiler: { ...info, utilisation }, switch: sw, gpuIdle: sceneIdle.idle?.mean ?? null, contended: sceneIdle.contended, window: { at: [ origin + t0, origin + t1 ] } };
		if ( displayed ) r.display = displayed;
		if ( cpuProfile ) r.cpuProfile = cpuProfile.write( path.join( OUT, `${ scene }${ shotSuffix }.cpuprofile` ), r.frames );
		if ( marks.length ) r.play = marks.map( ( m ) => ( { ...m, t: r2( ( m.at - t0 ) / 1000 ) } ) );
		if ( recording ) {

			// xctrace ends its recording at its time limit and then writes the file; only a Metal
			// System Trace has the GPU's tables
			r.instruments = await recording;
			if ( r.instruments.file && INSTRUMENTS === 'metal' ) r.instruments.passes = await tracePasses( r.instruments.file, r.frames / SECONDS );
			log( `${ scene.padEnd( 20 ) } instruments: ${ r.instruments.error ?? `${ path.basename( r.instruments.file ) }${ r.instruments.passes?.error ? ` (not read: ${ r.instruments.passes.error })` : '' }` }` );

		}
		if ( RAW ) r.raw = list;
		if ( SCALE_LOG ) r.scaleLog = await scaleChanges( page );
		out.scenes[ scene ] = r;
		log( sceneLog( scene, r, `[gpu ${ utilisation?.mean ?? '?' } %] ` ) );
		if ( displayed ) log( displayLog( scene, displayed ) );
		if ( SCALE_LOG ) log( `${ scene.padEnd( 20 ) } scale changes: ${ scaleLogText( r.scaleLog ) }` );
		await sceneDone( { ...record, timestamps, scene, result: r } );

	}
	await page.evaluate( () => window.__profileTools.stopMotion() );
	entry.startup.startup = await page.evaluate( () => window.__PONLAI_PROFILE__.info().startup );
	return out;

}

// The page (A or B) each browser page of an A/B shows, to name it on its errors
export const pageNames = new WeakMap();

// The primary delta of a compare (the one the summary leads with) in one slice's stats
const primaryMetric = ( timestamps ) => DISPLAY ? { name: 'late frames', of: ( s ) => lateShare( s.display ) } :
	timestamps ? { name: 'GPU busy', of: ( s ) => s.gpu } : { name: 'frame interval median', of: ( s ) => s.interval };

// Adaptive slices (see MIN_SLICES): after a balanced block, whether the scene has its answer. Returns
// the stop ({ slices, reason: 'clear' | 'narrow', delta, ci }) or null to go on.
async function stopCheck( scene, timestamps, windows, frames, n ) {

	const metric = primaryMetric( timestamps );
	const values = [];
	for ( const v of [ 0, 1 ] ) {

		const mine = windows[ v ].filter( ( w ) => w.scene === scene );
		// the display's figures are in the windows; frame stats need the slices' frames in
		if ( ! DISPLAY ) await frames[ v ].settle( Math.max( ...mine.map( ( w ) => w.t1 ) ) );
		values.push( mine.map( ( w ) => metric.of( w.display ? { display: w.display } : sliceStats( frames[ v ].in( w.t0, w.t1 ) ) ) ) );

	}
	const [ a, b ] = values.map( ( list ) => list.filter( Number.isFinite ) );
	if ( ! a.length || ! b.length ) return null;
	const { d, ci } = welch( a, b );
	if ( ! Number.isFinite( ci ) ) return null;
	const found = { slices: n, delta: r3( d ), ci: r3( ci ), metric: metric.name };
	if ( Math.abs( d ) - ci >= STOP_MARGIN ) return { ...found, reason: 'clear' };
	if ( Math.min( a.length, b.length ) >= 4 && ci <= STOP_WIDTH ) return { ...found, reason: 'narrow' };
	return null;

}

const stopText = ( stop ) => ! stop ? '' : stop.reason === 'max' ? `${ stop.slices } slices` :
	`${ stop.slices } of ${ SLICES } slices (${ stop.metric } ${ stop.delta > 0 ? '+' : '' }${ stop.delta } ± ${ stop.ci }: ${ stop.reason === 'clear' ? `clears zero by ${ STOP_MARGIN } or more` : `within ± ${ STOP_WIDTH }` })`;

// compare in page mode: A and B in two pages of one browser, measured in alternating slices with
// the other page stopped. Fills `outs` (A's and B's runs: each scene's slices and its frames pooled)
// as each scene finishes. While a page stands stopped its dynamic scale's clock stands still too
// (packages/render/assemble/SceneHandles.ts `dynamicClock`, where the build has it), so its holds and bars do not run out during the
// other page's slices.
export async function runPair( context, bases, evals, log, names = sceneNames, timestamps = TIMESTAMP_MODE !== 'off', outs = [ newRun(), newRun() ] ) {

	beginScene( names[ 0 ] );
	step( 'the halt before the scene' );
	await stopPages( context.pages() );
	if ( await holdScene( names[ 0 ], log, true ) === false ) return outs;
	const pages = [ context.pages()[ 0 ] ?? await context.newPage() ];
	pages.push( await context.newPage() );
	pages.forEach( ( p, v ) => pageNames.set( p, 'AB'[ v ] ) );
	for ( const p of pages ) await p.goto( 'about:blank' );
	const gpuIdle = await loadIdle( log );
	// one after the other (a page running starves the other's queue), each stopped once loaded and
	// in front while it runs: the two pages are tabs of one window, and a tab behind runs frames
	// that are not presented, at another pace (docs/reference/profile-frame.md, A/B comparisons)
	const loaded = [];
	for ( const v of [ 0, 1 ] ) {

		step( `page ${ 'AB'[ v ] }'s load` );
		await pages[ v ].bringToFront();
		loaded[ v ] = await load( pages[ v ], bases[ v ], SCENES[ names[ 0 ] ].q, timestamps );
		log( `${ 'AB'[ v ] } loaded ${ loaded[ v ].url } in ${ ( loaded[ v ].loadMs / 1000 ).toFixed( 1 ) } s (world cache ${ JSON.stringify( loaded[ v ].startup.diagnostics.worldCache ) }; runtime hooks ${ JSON.stringify( loaded[ v ].hooks ) })` );
		if ( v === 0 ) await pages[ 0 ].evaluate( async () => {

			window.__PONLAI__.dynamicClock?.suspend();
			await window.__profileTools.loop.stop();

		} );
		outs[ v ].loads.push( { scenes: names, loadMs: loaded[ v ].loadMs, url: loaded[ v ].url, gpuIdle, startup: loaded[ v ].startup, hooks: loaded[ v ].hooks } );

	}
	const frames = pages.map( ( p ) => new Frames( p ) );
	// the page's time the loop stood still from (after a stop drained) or until (before a start,
	// which runs its first frame at once); the dynamic scale's clock stops with the loop and runs
	// again with it
	const loop = ( v, action ) => pages[ v ].evaluate( async ( action ) => {

		const before = performance.now();
		if ( action === 'stop' ) window.__PONLAI__.dynamicClock?.suspend();
		else window.__PONLAI__.dynamicClock?.resume();
		await window.__profileTools.loop[ action ]();
		return action === 'start' ? before : performance.now();

	}, action );
	// per variant: its slices' windows, and the times it stood stopped (to check it drew nothing).
	// One page runs at a time: Chrome let one page's frames starve the other's queue, so a page is
	// stopped and drained before the other starts.
	const windows = [ [], [] ], stopped = [ [], [] ], switches = {};
	// --scale-log: each page's dynamic scale at its last stop, and per slice what ran out meanwhile
	const atStop = [ null, null ], offSlices = [ [], [] ];
	let active = null;
	const halt = async () => {

		if ( active === null ) return;
		stopped[ active ].push( { from: await loop( active, 'stop' ) } );
		if ( SCALE_LOG ) atStop[ active ] = await scaleState( pages[ active ] );
		active = null;

	};
	// --display: a page that comes to the front shows, for about a frame, the surface Chrome kept
	// when it last went to the background, before its own frames (drawn while hidden or just after)
	// reach the screen. So a page leaves the front for the last time in a scene under a cover (opaque,
	// the loading screen's colour), and that is what it shows when it comes back with the next scene;
	// the cover goes once the page has drawn under it in front. It goes up and down outside the
	// measured windows, with the loop stopped (up) or running (down): no stray frame.
	const covered = [ false, false ];
	const cover = async ( v, on ) => {

		await pages[ v ].evaluate( async ( on ) => {

			// until a frame with (or under) the cover has reached the page's compositor
			const frames = ( n ) => new Promise( ( r ) => { const f = () => -- n ? requestAnimationFrame( f ) : r(); requestAnimationFrame( f ); } );
			let el = document.getElementById( 'profile-cover' );
			if ( on ) {

				if ( ! el ) {

					el = document.createElement( 'div' );
					el.id = 'profile-cover';
					el.style.cssText = 'position: fixed; inset: 0; z-index: 2147483647; background: #0b1a1f; pointer-events: none';
					document.body.appendChild( el );

				}
				await frames( 2 );

			} else {

				// the page has just come to the front: its new frames go to the screen under the cover
				await frames( 3 );
				el?.remove();

			}

		}, on );
		covered[ v ] = on;

	};
	// the page that may have run its last slice of the scene before slice `i` (run by the other
	// page): it does not run again up to the next point where the scene may stop, and another scene
	// follows
	const leavesScene = ( u, i, last ) => {

		if ( last ) return false;
		let end = i + 1;
		while ( end < SLICES && ! ( end % 4 === 0 && end >= MIN_SLICES ) ) end ++;
		for ( let j = i + 1; j < end; j ++ ) if ( 1 - ORDER[ j % ORDER.length ] === u ) return false;
		return true;

	};
	let front = null;
	// `drawn`: the page has just switched scene while stopped; it starts before it comes to the
	// front, so the start's first frame (drawn at once) is on its canvas when it shows. Brought to
	// the front first, it showed its last frame of the scene before until it drew.
	const run = async ( v, scene, slice, drawn = false ) => {

		if ( active === v ) return;
		await halt();
		// the running page is the one in front: headed, a background tab gets no animation frames
		// (the page hides and shows itself without restarting a loop stopped here); headless, its
		// frames are not presented (see the loads above)
		if ( ! ( DISPLAY && drawn ) ) {

			await pages[ v ].bringToFront();
			front = v;

		}
		if ( SCALE_LOG && atStop[ v ] && slice !== undefined ) {

			// the controller's clock and timers just before the page runs again: unchanged since its
			// stop when its clock stood still
			const now = await scaleState( pages[ v ] );
			if ( now ) offSlices[ v ].push( { scene, slice, stoppedSeconds: r2( now.page - atStop[ v ].page ), clockAdvance: r2( now.clock - atStop[ v ].clock ),
				sinceChange: [ r2( atStop[ v ].sinceChange ), r2( now.sinceChange ) ], expired: expired( atStop[ v ], now ), suspended: now.suspended } );

		}
		const started = await loop( v, 'start' );
		if ( DISPLAY && drawn ) {

			await pages[ v ].bringToFront();
			front = v;

		}
		const last = stopped[ v ][ stopped[ v ].length - 1 ];
		if ( last && last.to === undefined ) last.to = started;
		active = v;
		if ( covered[ v ] ) await cover( v, false );

	};
	// frames the page drew while it should have stood still (more than the one in flight), added to
	// those of an attempt before a hang
	const strayBase = outs.map( ( o ) => o.strayFrames ?? 0 );
	const strays = ( v ) => strayBase[ v ] + stopped[ v ].reduce( ( a, s ) => a + frames[ v ].in( s.from + 1, s.to ?? Infinity ).length, 0 );
	// A stood stopped while B loaded
	stopped[ 0 ].push( { from: await frames[ 0 ].now() } );
	active = 1;
	front = 1;
	if ( SCALE_LOG ) {

		atStop[ 0 ] = await scaleState( pages[ 0 ] );
		for ( const p of pages ) await scaleChanges( p );

	}
	let sceneIdle = gpuIdle;
	for ( let k = 0; k < REPEAT && ! state.stopRun; k ++ ) for ( const scene of names ) {

		beginScene( scene );
		if ( k > 0 || scene !== names[ 0 ] ) {

			// both pages stand still while the lock is away (see holdScene), the one in front covered
			step( 'the halt before the scene' );
			await halt();
			step( 'the cover before the scene' );
			if ( DISPLAY && ! covered[ front ] ) await cover( front, true );
			const held = await holdScene( scene, log );
			if ( held === false ) break;
			sceneIdle = held ?? sceneIdle;

		}
		const def = SCENES[ scene ];
		// each page switches and warms (compiles included) alone; the slices start with the page
		// warmed last, B, so the order is B A A B A B B A
		const compile = [];
		for ( const v of [ 0, 1 ] ) {

			step( `page ${ 'AB'[ v ] }'s switch and warm-up` );
			// the page switches stopped and out of sight (the other one stopped too), then starts
			// and comes to the front with the new scene drawn (see `run`)
			await halt();
			const prepared = await prepare( pages[ v ], scene, evals[ v ], true );
			await run( v, undefined, undefined, true );
			compile[ v ] = { ms: r2( prepared.switchMs ), ...( await warm( frames[ v ], [ prepared.t ], WARMUP ) )[ 0 ] };
			if ( SCALE_SETTLE > 0 ) compile[ v ].scaleSettle = await settleScale( pages[ v ] );
			if ( def.change ) await pages[ v ].evaluate( ( c ) => window.__PONLAI__.setWeather( c.weather, c.seconds ), def.change );

		}
		if ( k === 0 ) switches[ scene ] = compile;
		// the display's trace runs from the scene's first slice (both pages) until the figures are
		// needed: at an adaptive stop's check, else after the scene's last slice
		let trace = null, measured = 0;
		const slicesFrom = Date.now();
		const traced = [];
		const endTrace = async () => {

			if ( ! trace ) return;
			step( 'the display trace\'s end' );
			const events = await trace.end();
			trace = null;
			for ( const w of traced.splice( 0 ) ) {

				w.display = displayStats( events, w.sampled, w.t0, w.t1 );
				delete w.sampled;

			}

		};
		// each page's drags so far in this scene (s): its next slice plays them on from there
		const dragged = [ 0, 0 ];
		let stop = null;
		for ( let i = 0; i < SLICES && ! stop; i ++ ) {

			const v = 1 - ORDER[ i % ORDER.length ];
			const switched = active !== v;
			step( `slice ${ i + 1 } (page ${ 'AB'[ v ] })` );
			if ( switched && DISPLAY && active !== null && leavesScene( active, i, k === REPEAT - 1 && scene === names[ names.length - 1 ] ) ) {

				const u = active;
				await halt();
				await cover( u, true );

			}
			if ( switched ) await run( v, scene, i );
			// on the display: the slice's sampler in the scene's trace
			if ( DISPLAY && ! trace ) trace = await startTrace( pages[ v ], { stages: GPU_DONE } );
			const sampler = DISPLAY ? await startSamples( pages[ v ], { gpuDone: GPU_DONE } ) : null;
			// the measured slice starts once this page has run alone a little (its queue fills)
			if ( switched ) await sleep( SETTLE * 1000 );
			const t0 = await frames[ v ].now();
			// the camera dragged through the slice alone, on from the page's last slice: whether a
			// slice follows a switch (and so a settle) or not, A's k-th slice and B's see the same
			// drags from the same view (the drags through the settle as well gave the two pages
			// other views, by the order's switches)
			const motion = MOTION === 'user' ? driveUser( pages[ v ], SLICE, dragged[ v ] ) : null;
			dragged[ v ] += SLICE;
			// (a hang closes the browser under the drags: their failure is the hang's)
			motion?.catch( () => {} );
			await sleep( SLICE * 1000 );
			const t1 = await frames[ v ].now();
			const regained = await motion;
			if ( regained ) log( `${ scene.padEnd( 20 ) } ${ 'AB'[ v ] } slice ${ i }: a drag lost its pointer to an event the run did not send (the system cursor's?) ${ regained } time(s); pressed again` );
			const w = { scene, slice: i, t0, t1 };
			if ( sampler ) traced.push( Object.assign( w, { sampled: await sampler.stop() } ) );
			windows[ v ].push( w );
			measured += ( switched ? SETTLE : 0 ) + SLICE;
			await checkState( pages[ v ], scene, i );
			progress();
			if ( i + 1 === SLICES ) stop = { slices: i + 1, reason: 'max' };
			else if ( ( i + 1 ) % 4 === 0 && i + 1 >= MIN_SLICES ) {

				await endTrace();
				stop = await stopCheck( scene, timestamps, windows, frames, i + 1 );

			}

		}
		await endTrace();
		// the time the slices took beyond their settles and measuring windows (switching pages,
		// the display's samplers and traces)
		stop.overhead = r2( ( Date.now() - slicesFrom ) / 1000 - measured );
		log( `${ scene.padEnd( 20 ) } A switched in ${ compile[ 0 ].ms } ms, warmed ${ compile[ 0 ].seconds } s (${ compile[ 0 ].pipelines } pipelines); B ${ compile[ 1 ].ms } ms, ${ compile[ 1 ].seconds } s (${ compile[ 1 ].pipelines } pipelines); ${ stopText( stop ) }, ${ stop.overhead } s over the settles and slices${ compile[ 0 ].scaleSettle ? `; scale settled at ${ compile[ 0 ].scaleSettle.scale } / ${ compile[ 1 ].scaleSettle?.scale } after ${ compile[ 0 ].scaleSettle.seconds } / ${ compile[ 1 ].scaleSettle?.seconds } s more` : '' }` );
		if ( k < REPEAT - 1 ) continue;
		// the scene's last repetition is done: its results, once both pages' frames are in
		step( 'the results' );
		const scaleLogs = SCALE_LOG ? [ await scaleChanges( pages[ 0 ] ), await scaleChanges( pages[ 1 ] ) ] : null;
		for ( const v of [ 0, 1 ] ) {

			const mine = windows[ v ].filter( ( w ) => w.scene === scene );
			await frames[ v ].settle( Math.max( ...mine.map( ( w ) => w.t1 ) ) );
			const pooled = mine.flatMap( ( w ) => frames[ v ].in( w.t0, w.t1 ) );
			const origin = await frames[ v ].origin();
			const r = { ...summarise( pooled ), switch: switches[ scene ][ v ], gpuIdle: sceneIdle.idle?.mean ?? null, contended: sceneIdle.contended,
				slices: mine.map( ( w ) => ( { ...sliceStats( frames[ v ].in( w.t0, w.t1 ) ), ...( w.display ? { display: w.display } : {} ), at: [ origin + w.t0, origin + w.t1 ] } ) ) };
			if ( DISPLAY ) r.display = poolDisplay( mine.map( ( w ) => w.display ) );
			r.stop = stop;
			if ( RAW ) r.raw = pooled;
			if ( SCALE_LOG ) r.scaleLog = { changes: scaleLogs[ v ], offSlices: offSlices[ v ].filter( ( o ) => o.scene === scene ) };
			outs[ v ].scenes[ scene ] = r;
			outs[ v ].strayFrames = strays( v );
			if ( SCALE_LOG ) {

				const off = r.scaleLog.offSlices;
				const ran = off.filter( ( o ) => o.expired.length );
				log( `${ scene.padEnd( 20 ) } ${ 'AB'[ v ] } scale changes: ${ scaleLogText( r.scaleLog.changes ) }` );
				log( `${ scene.padEnd( 20 ) } ${ 'AB'[ v ] } stopped ${ off.length } times (${ off.map( ( o ) => o.stoppedSeconds ).join( ', ' ) } s), its clock advancing ${ off.map( ( o ) => o.clockAdvance ).join( ', ' ) } s meanwhile; ` +
					( ran.length ? `timers ran out while stopped: ${ ran.map( ( o ) => `slice ${ o.slice } ${ o.expired.join( ' + ' ) }` ).join( ', ' ) }` : 'no timer ran out while stopped' ) );

			}
			await sceneDone( { mode: 'compare', variant: 'AB'[ v ], timestamps, scene, result: r } );

		}

	}
	if ( active !== null ) stopped[ active ].push( { from: await loop( active, 'stop' ) } );
	for ( const v of [ 0, 1 ] ) {

		const last = stopped[ v ][ stopped[ v ].length - 1 ];
		if ( last && last.to === undefined ) last.to = await frames[ v ].now();
		await frames[ v ].pull();
		outs[ v ].strayFrames = strays( v );

	}
	for ( const p of pages.slice( 1 ) ) await p.close();
	return outs;

}

// toggle: one page, an expression flipped every BLOCK frames. `toggles` lists the expressions, each
// `{ name, js }` (--toggle's one, named 'toggle'), or is a function of the loaded page that gives
// them (--content: one per kind of the page's content list); each scene runs them one after
// another, each warmed in both states and measured in its own blocks. `runs` holds each toggle's
// pair of results ([ A, B ], by name), made as the toggles are known.
export async function runToggle( page, base, evalJs, toggles, log, names = sceneNames, timestamps = TIMESTAMP_MODE !== 'off', runs = {} ) {

	beginScene( names[ 0 ] );
	step( 'the halt before the scene' );
	await stopPages( [ page ] );
	if ( await holdScene( names[ 0 ], log, true ) === false ) return runs;
	await page.goto( 'about:blank' );
	const gpuIdle = await loadIdle( log );
	const loaded = await load( page, base, SCENES[ names[ 0 ] ].q, timestamps );
	log( `loaded ${ loaded.url } in ${ ( loaded.loadMs / 1000 ).toFixed( 1 ) } s (world cache ${ JSON.stringify( loaded.startup.diagnostics.worldCache ) })` );
	const list = typeof toggles === 'function' ? await toggles( page ) : toggles;
	for ( const t of list ) {

		runs[ t.name ] ??= [ newRun(), newRun() ];
		for ( const run of runs[ t.name ] ) run.loads.push( { scenes: names, loadMs: loaded.loadMs, url: loaded.url, gpuIdle, startup: loaded.startup, hooks: loaded.hooks } );

	}
	if ( SCALE_LOG ) await scaleChanges( page );
	const frames = new Frames( page );
	const apply = ( js, on ) => page.evaluate( ( { js, on } ) => {

		( 0, eval )( `( ( s, on ) => { ${ js } } )` )( window.__PONLAI__, on );
		return performance.now();

	}, { js, on } );
	const scenes = [];
	let sceneIdle = gpuIdle;
	for ( let k = 0; k < REPEAT && ! state.stopRun; k ++ ) for ( const scene of names ) {

		beginScene( scene );
		if ( k > 0 || scene !== names[ 0 ] ) {

			const held = await nextScene( page, scene, log );
			if ( held === false ) break;
			sceneIdle = held ?? sceneIdle;

		}
		const def = SCENES[ scene ];
		const { switchMs } = await prepare( page, scene, evalJs, true );
		for ( const t of list ) {

			step( list.length > 1 ? `the toggle '${ t.name }'` : 'the toggle' );
			// both states warmed (B, then A, which the blocks start with)
			const warmed = [];
			for ( const on of [ true, false ] ) warmed.push( ( await warm( frames, [ await apply( t.js, on ) ], on ? WARMUP : 1 ) )[ 0 ] );
			if ( def.change ) await page.evaluate( ( c ) => window.__PONLAI__.setWeather( c.weather, c.seconds ), def.change );
			const marks = await page.evaluate( ( { js, block, blocks, order } ) => new Promise( ( resolve ) => {

				const s = window.__PONLAI__;
				const set = ( 0, eval )( `( ( s, on ) => { ${ js } } )` );
				const marks = [];
				let n = 0, k = 0;
				const mark = () => {

					const on = order[ k % order.length ] === 1;
					set( s, on );
					marks.push( { t: performance.now(), on, k } );

				};
				mark();
				const step = () => {

					n ++;
					if ( n % block === 0 ) {

						k ++;
						if ( k >= blocks ) {

							marks.push( { t: performance.now(), end: true } );
							set( s, false );
							resolve( marks );
							return;

						}
						mark();

					}
					requestAnimationFrame( step );

				};
				requestAnimationFrame( step );

			} ), { js: t.js, block: BLOCK, blocks: BLOCKS, order: ORDER } );
			if ( k === 0 ) log( `${ scene.padEnd( 20 ) } ${ list.length > 1 ? `${ t.name }: ` : '' }switched in ${ Math.round( switchMs ) } ms; warmed B ${ warmed[ 0 ].seconds } s (${ warmed[ 0 ].pipelines } pipelines), A ${ warmed[ 1 ].seconds } s (${ warmed[ 1 ].pipelines }); ${ BLOCKS } blocks of ${ BLOCK } frames in ${ ( ( marks[ marks.length - 1 ].t - marks[ 0 ].t ) / 1000 ).toFixed( 1 ) } s` );
			await checkState( page, scene );
			scenes.push( { scene, toggle: t.name, marks, switch: { ms: r2( switchMs ), warmB: warmed[ 0 ], warmA: warmed[ 1 ] } } );
			progress();

		}
		if ( k < REPEAT - 1 ) continue;
		// the scene's last repetition is done: sort each block's frames (GPU figures drop the first 2
		// after a change, intervals the first LAG) once their GPU times are in
		await frames.settle( scenes[ scenes.length - 1 ].marks.at( -1 ).t );
		const origin = await frames.origin();
		const scaleLog = SCALE_LOG ? await scaleChanges( page ) : undefined;
		if ( SCALE_LOG ) log( `${ scene.padEnd( 20 ) } scale changes: ${ scaleLogText( scaleLog ) }` );
		for ( const t of list ) {

			const mine = scenes.filter( ( x ) => x.scene === scene && x.toggle === t.name );
			const pooled = [ [], [] ], slices = [ [], [] ];
			for ( const { marks } of mine ) {

				for ( let i = 0; i + 1 < marks.length; i ++ ) {

					const v = marks[ i ].on ? 1 : 0;
					const changed = i === 0 ? false : marks[ i - 1 ].on !== marks[ i ].on;
					const list = frames.in( marks[ i ].t, marks[ i + 1 ].t );
					const gpuFrames = changed ? list.slice( 2 ) : list;
					const intervalFrames = changed ? list.slice( LAG ) : list;
					slices[ v ].push( { ...sliceStats( gpuFrames, intervalFrames ), at: [ origin + marks[ i ].t, origin + marks[ i + 1 ].t ] } );
					pooled[ v ].push( ...gpuFrames );

				}

			}
			for ( const v of [ 0, 1 ] ) {

				runs[ t.name ][ v ].scenes[ scene ] = { ...summarise( pooled[ v ] ), switch: mine[ 0 ].switch, gpuIdle: sceneIdle.idle?.mean ?? null, contended: sceneIdle.contended, slices: slices[ v ], ...( SCALE_LOG ? { scaleLog } : {} ) };
				await sceneDone( { ...( typeof toggles === 'function' ? { mode: 'content', kind: t.name } : { mode: 'toggle' } ), variant: 'AB'[ v ], timestamps, scene, result: runs[ t.name ][ v ].scenes[ scene ] } );

			}

		}

	}
	await page.evaluate( () => window.__profileTools.stopMotion() );
	return runs;

}

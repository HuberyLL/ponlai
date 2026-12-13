// tools/render/profile-frame.mjs's display mode: the trace of Chrome's frame pipeline, a player's
// camera drags, and the cadence and late frames read from them (docs/reference/profile-frame.md,
// Display mode).

import { quantile, r2, stutterEvents } from './stats.mjs';
import { sleep } from './machine.mjs';

// ------------------------------------------------------------------ display mode

// The real display (--display): the frames the compositor presented, from a trace of Chrome's
// frame pipeline (each PipelineReporter frame a page's renderer presented, at its presentation
// time), and an in-page sampler of every animation frame (its vblank time, whether the scene
// rendered in it, the camera's heading), started for one measuring window.
//
// Chrome runs one trace at a time, and a trace started from one page holds every page's
// renderer: one trace spans a scene's slices of both pages of a compare (ended early only where
// an adaptive stop needs the figures so far), and each slice's sampler places a performance mark
// of its own in it. The mark maps the page's clock to the trace's and names the slice's renderer
// (its pid), so the trace is split by the slices' windows (t0, t1) afterwards. A trace started and
// ended in every slice nearly doubled the time a slice took beyond its settle and window.
export async function startTrace( page, { stages = false } = {} ) {

	const cdp = await page.context().newCDPSession( page );
	const events = [];
	// (--gpu-done: the stages each PipelineReporter frame is split into too, nested events of its id,
	// and the renderers' garbage collections of a millisecond or more, V8's and Blink's)
	const keep = stages ? ( x ) => x.name === 'PipelineReporter' || x.name.startsWith( 'ponlai-display-sync' ) || ( ( x.ph === 'b' || x.ph === 'e' ) && x.id2?.local !== undefined && /(^|,)(cc|benchmark)(,|$)/.test( x.cat ) ) || isCollection( x )
		: ( x ) => x.name === 'PipelineReporter' || x.name.startsWith( 'ponlai-display-sync' );
	cdp.on( 'Tracing.dataCollected', ( e ) => { for ( const x of e.value ) if ( keep( x ) ) events.push( x ); } );
	const done = new Promise( ( resolve ) => cdp.once( 'Tracing.tracingComplete', resolve ) );
	// (V8's own category carries its collections; `devtools.timeline`, which has them too, filled the
	// trace's buffer within a minute and lost presented frames)
	await cdp.send( 'Tracing.start', { traceConfig: { recordMode: 'recordAsMuchAsPossible', includedCategories: [ 'cc', 'benchmark', 'disabled-by-default-devtools.timeline.frame', 'blink.user_timing', ...stages ? [ 'v8' ] : [] ] } } );
	return {
		// the trace's events, once it has ended
		async end() {

			await cdp.send( 'Tracing.end' );
			const complete = await done;
			await cdp.detach();
			if ( complete?.dataLossOccurred ) console.error( '[profile] the display trace lost data (its buffer filled): the presented figures miss frames' );
			return events;

		},
	};

}

// A garbage collection in the trace: V8's major and minor collections and Blink's (complete events of
// a millisecond or more).
const isCollection = ( x ) => x.ph === 'X' && x.dur >= 1000 && /^(MajorGC|MinorGC|V8\.GC_|BlinkGC\.AtomicPhase)/.test( x.name );

let displaySlice = 0;

// One slice's sampler on `page` (inside a running trace); its stop returns what displayStats needs
// besides the trace
export async function startSamples( page, { gpuDone = false } = {} ) {

	const mark = `ponlai-display-sync-${ displaySlice ++ }`;
	const sync = await page.evaluate( ( { mark, gpuDone } ) => {

		const s = window.__PONLAI__;
		const dir = s.camera.getWorldDirection( s.camera.position.clone() );
		const samples = window.__displaySamples = [];
		const done = gpuDone ? s.gpuDone : null;
		let on = true, frame = s.renderer.info.frame;
		window.__displayStop = () => { on = false; return samples; };
		// registered after the page's loop, so it runs after the tick in each frame
		const step = ( time ) => {

			if ( ! on ) return;
			s.camera.getWorldDirection( dir );
			// the pacer's refreshes per frame now and at its held rate (the fallback renders at one more)
			const sample = [ time, s.renderer.info.render.calls, Math.atan2( dir.x, dir.z ), s.camera.position.x, s.camera.position.z, s.pacer?.divisor ?? 1, s.pacer?.base ?? s.pacer?.divisor ?? 1 ];
			samples.push( sample );
			// --gpu-done: when the frame the tick rendered finished on the GPU (the page's `gpuDone`
			// handle), in the page's clock
			if ( done && s.renderer.info.frame !== frame ) done().then( () => { sample[ 7 ] = performance.now(); } );
			frame = s.renderer.info.frame;
			requestAnimationFrame( step );

		};
		requestAnimationFrame( step );
		// the trace's clock against the page's: a mark seen by both
		performance.mark( mark );
		return performance.now();

	}, { mark, gpuDone } );
	return {
		async stop() {

			const samples = await page.evaluate( () => window.__displayStop() );
			const pacing = await page.evaluate( () => window.__THREE_GAME_DIAGNOSTICS__?.pacing ?? null );
			return { mark, sync, samples, pacing };

		},
	};

}

// The camera dragged as a player drags it: through Chrome's input (CDP mouse events, dispatched
// once per display refresh as real ones are), turning drags of 30 to 200 degrees a second with
// pauses, a wheel zoom in and out and a flick it glides on from, repeated, for `seconds` from
// `from` seconds into the sequence (an A/B plays each page's slices on from where its last one
// stopped, so the k-th slice of A and of B see the same drags from the same view). A drag cut at
// the end rests before its release, so it leaves no glide to turn the camera after the window.
// The macOS cursor's own events reach a headed page too: one (with the cursor resting, no hand
// on it) cancelled a drag mid-slice, and the camera stood still for the rest of it. A drag whose
// pointer capture is lost without its release is pressed again where it was; returns how many
// times that happened.
export async function driveUser( page, seconds, from = 0 ) {

	// the island camera turns with the right button, by its turn per window height dragged, and
	// zooms by its own step a wheel notch; older builds' OrbitControls with the left, a full circle
	// per window height, 5 % a notch. The zoom takes the notches that make the same 0.95^8.
	const view = await page.evaluate( () => {

		const c = window.__PONLAI__.controls, island = c.isIslandCamera === true;
		// a pointer capture lost while the button is held: the drag ended without the tool's release
		window.__pfInput ??= ( () => {

			const state = { down: false, lost: 0 };
			addEventListener( 'pointerdown', () => { state.down = true; }, true );
			addEventListener( 'pointerup', () => { state.down = false; }, true );
			addEventListener( 'lostpointercapture', () => { if ( state.down ) { state.down = false; state.lost ++; } }, true );
			return state;

		} )();
		return { w: innerWidth, h: innerHeight, button: island ? 'right' : 'left', perHeight: island ? c.turnPerHeight * 180 / Math.PI : 360,
			notches: island ? Math.max( 1, Math.round( - 8 * Math.log( 0.95 ) / c.wheelZoom ) ) : 8, lost: window.__pfInput.lost };

	} );
	const cx = view.w * 0.45, cy = view.h / 2;
	const pxPerDeg = view.h / view.perHeight;
	const end = Date.now() + seconds * 1000;
	const left = () => end - Date.now();
	let lost = view.lost, regained = 0;
	// the sequence, by step: its kind, its length (s) and what it does
	const steps = [
		[ 'pause', 0.6 ], [ 'drag', 2, - 60, 0 ], [ 'pause', 0.6 ], [ 'drag', 1.5, 120, 0 ], [ 'pause', 0.5 ], [ 'drag', 1, 0, 30 ], [ 'drag', 1.5, - 90, - 10 ],
		[ 'pause', 0.8 ], [ 'wheel', 1, - 1 ], [ 'pause', 0.4 ], [ 'wheel', 1, 1 ], [ 'drag', 2, 90, 0 ], [ 'pause', 0.8 ], [ 'drag', 0.4, - 200, 0 ], [ 'pause', 1.5 ],
	];
	const cycle = steps.reduce( ( a, s ) => a + s[ 1 ], 0 );
	const pause = ( s ) => sleep( Math.max( Math.min( s * 1000, left() ), 0 ) );
	const drag = async ( degX, degY, s ) => {

		if ( left() <= 0 ) return;
		const cut = s > left() / 1000;
		s = Math.min( s, left() / 1000 );
		const dx = degX * pxPerDeg * s, dy = degY * pxPerDeg * s;
		// starting where the whole drag fits, clear of the GUI's corner
		const x0 = Math.min( Math.max( cx - dx / 2, 40 ), view.w * 0.75 ), y0 = Math.min( Math.max( cy - dy / 2, 40 ), view.h - 40 );
		await page.mouse.move( x0, y0 );
		await page.mouse.down( { button: view.button } );
		const started = Date.now();
		let checked = started;
		for ( ;; ) {

			const f = Math.min( ( Date.now() - started ) / 1000 / s, 1 );
			await page.mouse.move( x0 + dx * f, y0 + dy * f );
			if ( f >= 1 ) break;
			if ( Date.now() - checked >= 100 ) {

				checked = Date.now();
				const now = await page.evaluate( () => window.__pfInput.lost );
				if ( now !== lost ) {

					lost = now;
					regained ++;
					await page.mouse.up( { button: view.button } );
					await page.mouse.down( { button: view.button } );

				}

			}
			await sleep( 4 );

		}
		// at rest before the release (IslandCameraControls' RELEASE_STILL), so a cut drag does not glide
		if ( cut ) await sleep( 60 );
		await page.mouse.up( { button: view.button } );

	};
	const wheel = async ( notches, s, dir ) => {

		await page.mouse.move( cx, cy );
		for ( let i = 0; i < notches && left() > 0; i ++ ) {

			await page.mouse.wheel( 0, dir * 100 );
			await sleep( s * 1000 / notches );

		}

	};
	// the step `from` falls in, and how far into it (the rest of a step an earlier slice began)
	let k = 0, skip = from % cycle;
	while ( skip >= steps[ k ][ 1 ] ) skip -= steps[ k ++ ][ 1 ];
	while ( left() > 0 ) {

		const [ kind, s, a, b ] = steps[ k ];
		const notches = kind === 'wheel' ? Math.round( view.notches * ( s - skip ) / s ) : 0;
		if ( kind === 'pause' || ( kind === 'wheel' && notches === 0 ) ) await pause( s - skip );
		else if ( kind === 'drag' ) await drag( a, b, s - skip );
		else await wheel( notches, s - skip, a );
		skip = 0;
		k = ( k + 1 ) % steps.length;

	}
	return regained;

}

export const r3 = ( x ) => Number.isFinite( x ) ? Math.round( x * 1000 ) / 1000 : null;

// Intervals by display refreshes (1, 2, 3, 4 or more), as shares; and the share of intervals that
// differ from the one before by half a refresh or more (the cadence changing: judder)
function cadence( intervals, refresh ) {

	const counts = { 1: 0, 2: 0, 3: 0, '4+': 0 };
	for ( const x of intervals ) {

		const n = Math.max( 1, Math.round( x / refresh ) );
		counts[ n >= 4 ? '4+' : n ] ++;

	}
	let changes = 0;
	for ( let i = 1; i < intervals.length; i ++ ) if ( Math.abs( intervals[ i ] - intervals[ i - 1 ] ) >= refresh * 0.5 ) changes ++;
	return {
		frames: intervals.length + 1, refreshes: Object.fromEntries( Object.entries( counts ).map( ( [ k, v ] ) => [ k, r3( v / Math.max( intervals.length, 1 ) ) ] ) ),
		cadenceChanges: r3( changes / Math.max( intervals.length - 1, 1 ) ), median: r2( quantile( intervals, 0.5 ) ), max: r2( intervals.length ? Math.max( ...intervals ) : NaN ),
	};

}

// How long after its animation frame a rendered frame may reach the display (the compositor's
// frames in flight): a presented stutter this soon after a late rendered frame is that frame's.
const PRESENT_LAG = 100;

export function displayStats( events, { mark: name, sync, samples, pacing }, t0, t1 ) {

	// the refresh period: the pacer's measure, else the median of the shortest vblank intervals
	const vblanks = samples.slice( 1 ).map( ( k, i ) => k[ 0 ] - samples[ i ][ 0 ] ).filter( ( x ) => x > 2 && x < 50 );
	const low = quantile( vblanks, 0.05 );
	const refresh = pacing?.refreshMs ?? quantile( vblanks.filter( ( x ) => x < low * 1.5 ), 0.5 );
	// rendered frames: the animation frames in which the scene drew
	const rendered = samples.filter( ( k, i ) => i > 0 && k[ 1 ] !== samples[ i - 1 ][ 1 ] && k[ 0 ] >= t0 && k[ 0 ] < t1 );
	const renderedIntervals = rendered.slice( 1 ).map( ( k, i ) => k[ 0 ] - rendered[ i ][ 0 ] );
	// the camera's turning speed from one rendered frame to the next (frames turning at 20 deg/s or
	// more): a steady drag should turn it by the same amount per unit of time
	const speeds = [];
	for ( let i = 1; i < rendered.length; i ++ ) {

		let d = rendered[ i ][ 2 ] - rendered[ i - 1 ][ 2 ];
		if ( d > Math.PI ) d -= 2 * Math.PI;
		if ( d < - Math.PI ) d += 2 * Math.PI;
		speeds.push( d * 180 / Math.PI / ( ( rendered[ i ][ 0 ] - rendered[ i - 1 ][ 0 ] ) / 1000 ) );

	}
	const changes = [];
	for ( let i = 1; i < speeds.length; i ++ ) {

		const a = speeds[ i - 1 ], b = speeds[ i ];
		if ( Math.abs( a ) < 20 || Math.abs( b ) < 20 || Math.sign( a ) !== Math.sign( b ) ) continue;
		changes.push( Math.abs( b - a ) / ( ( Math.abs( a ) + Math.abs( b ) ) / 2 ) );

	}
	// presented frames: the slice's renderer's (the process of its mark) presented ones, at their
	// presentation, within the window (by the mark)
	const mark = events.find( ( e ) => e.name === name );
	const offset = mark ? mark.ts / 1000 - sync : NaN;
	const begins = new Map(), frames = [];
	// (--gpu-done: each reporter's stages, name -> ms: the stage events nested in it, by its id while
	// it is open; Chrome reuses an id for a later frame, so in time order)
	const stageBegins = new Map(), open = new Map();
	for ( const e of events.slice().sort( ( a, b ) => a.ts - b.ts ) ) {

		const key = `${ e.pid }:${ e.id2?.local ?? e.id }`;
		if ( e.name !== 'PipelineReporter' ) {

			if ( e.name.startsWith( 'ponlai-display-sync' ) || ! open.has( key ) ) continue;
			const k = `${ key }:${ e.name }`;
			if ( e.ph === 'b' ) stageBegins.set( k, e.ts );
			else if ( e.ph === 'e' && stageBegins.has( k ) ) {

				open.get( key ).stages[ e.name ] = ( e.ts - stageBegins.get( k ) ) / 1000;
				stageBegins.delete( k );

			}
			continue;

		}
		if ( e.ph === 'b' ) {

			begins.set( key, e );
			open.set( key, { stages: {} } );

		} else if ( e.ph === 'e' && begins.has( key ) ) {

			const b = begins.get( key );
			begins.delete( key );
			frames.push( { pid: e.pid, end: e.ts / 1000 - offset, fr: b.args?.frame_reporter ?? {}, stages: open.get( key ).stages } );
			open.delete( key );

		}

	}
	const pid = mark?.pid;
	// (--gpu-done: the slice's renderer's garbage collections, as [ start, end, name ] in the page's clock)
	const collections = events.filter( ( e ) => e.pid === pid && isCollection( e ) ).map( ( e ) => [ e.ts / 1000 - offset, ( e.ts + e.dur ) / 1000 - offset, e.name ] );
	// a collection under a presented frame's interval names it (`, after MajorGC`)
	const collected = ( f ) => {

		const c = collections.find( ( [ a, b ] ) => b > f.t - f.interval - PRESENT_LAG && a < f.t );
		return c ? `, after ${ c[ 2 ] }` : '';

	};
	// a shown time's stages (the first reporter presented then)
	const stagesAt = new Map();
	for ( const f of frames ) if ( f.pid === pid && Object.keys( f.stages ).length ) { const t = Math.round( f.end * 10 ) / 10; if ( ! stagesAt.has( t ) ) stagesAt.set( t, f.stages ); }
	const shown = [ ...new Set( frames.filter( ( f ) => f.pid === pid && f.fr.has_main_animation && /PRESENTED/.test( f.fr.state ?? '' ) && f.end >= t0 && f.end < t1 )
		.map( ( f ) => Math.round( f.end * 10 ) / 10 ) ) ].sort( ( a, b ) => a - b );
	const presentedIntervals = shown.slice( 1 ).map( ( t, i ) => t - shown[ i ] ).filter( ( x ) => x > 1 );
	// Late frames against each frame's own pace (the pacer's divisor when it was rendered: the fallback
	// paces at one refresh more): the presented intervals, else the rendered ones, by refreshes. The
	// pace of a presented frame is the divisor read before the last animation frame at or before it
	// (each sample reads the divisor after its own tick, which may have changed it for the frames
	// after).
	const paceAt = ( t ) => {

		let lo = 0, hi = samples.length - 1;
		if ( hi < 0 || t < samples[ 0 ][ 0 ] ) return samples[ 0 ]?.[ 5 ] ?? 1;
		while ( lo < hi ) {

			const mid = ( lo + hi + 1 ) >> 1;
			if ( samples[ mid ][ 0 ] <= t ) lo = mid;
			else hi = mid - 1;

		}
		return samples[ Math.max( lo - 1, 0 ) ][ 5 ] ?? 1;

	};
	const presentedOk = Number.isFinite( offset ) && shown.length > 1;
	const judged = presentedOk ? shown.slice( 1 ).map( ( t, i ) => [ t - shown[ i ], paceAt( t ) ] ).filter( ( [ x ] ) => x > 1 ) : rendered.slice( 1 ).map( ( k, i ) => [ k[ 0 ] - rendered[ i ][ 0 ], rendered[ i ][ 5 ] ?? 1 ] );
	const late = judged.length ? judged.filter( ( [ x, pace ] ) => Math.max( 1, Math.round( x / refresh ) ) > pace ).length / judged.length : NaN;
	// Stutters as the display showed them: the presented frames judged as the rendered ones are
	// (stats.mjs stutterEvents). Rendered frames fall on vblanks however late the GPU finishes them,
	// so a frame rendered on pace and presented a refresh late is seen only here: with a 40 fps cap at
	// 120 Hz, ultra's frames (about 33 ms of GPU time each) were rendered every 4 refreshes while a
	// fifth of them were shown after 3 and others after 5. A presented stutter is `rendered late`
	// when a rendered frame missed its pace in the PRESENT_LAG before it (the run's stutters give
	// that frame's cause), else `shown late`.
	const renderedLate = rendered.slice( 1 ).filter( ( k, i ) => Math.round( ( k[ 0 ] - rendered[ i ][ 0 ] ) / refresh ) > ( rendered[ i ][ 5 ] ?? 1 ) ).map( ( k ) => k[ 0 ] );
	const stutters = presentedOk ? stutterEvents( shown.slice( 1 ).map( ( t, i ) => ( { t, interval: t - shown[ i ] } ) ).filter( ( f ) => f.interval > 1 ), refresh,
		( f ) => ( renderedLate.some( ( t ) => t <= f.t && t > f.t - PRESENT_LAG ) ? 'rendered late' : 'shown late' ) + collected( f ) ) : null;
	// the effective rate: rendered frames per second over the window, and the share at the fallback
	const span = rendered.length > 1 ? ( rendered[ rendered.length - 1 ][ 0 ] - rendered[ 0 ][ 0 ] ) / 1000 : NaN;
	const rate = span > 0 ? ( rendered.length - 1 ) / span : NaN;
	const fallback = rendered.length ? rendered.filter( ( k ) => ( k[ 5 ] ?? 1 ) > ( k[ 6 ] ?? 1 ) ).length / rendered.length : NaN;
	// --gpu-done: each rendered frame matched to the first presentation at or after its GPU
	// completion (in order, one each), and the frames grouped by the refreshes from their animation
	// frame to their presentation, with each group's time from the animation frame to the GPU's
	// completion and from that to the presentation (ms: 10th, 50th and 90th percentiles)
	let gpuDone = null;
	if ( presentedOk && rendered.some( ( k ) => k[ 7 ] !== undefined ) ) {

		const groups = new Map();
		let j = 0, unmatched = 0;
		for ( const k of rendered ) {

			if ( k[ 7 ] === undefined ) continue;
			while ( j < shown.length && shown[ j ] < k[ 7 ] - 0.5 ) j ++;
			if ( j >= shown.length ) { unmatched ++; continue; }
			const lag = Math.round( ( shown[ j ] - k[ 0 ] ) / refresh );
			if ( ! groups.has( lag ) ) groups.set( lag, { gpu: [], wait: [], stages: {} } );
			const g = groups.get( lag );
			g.gpu.push( k[ 7 ] - k[ 0 ] );
			g.wait.push( shown[ j ] - k[ 7 ] );
			const st = stagesAt.get( shown[ j ] );
			if ( st ) ( g.distinct ??= new Set() ).add( st );
			for ( const [ name, ms ] of Object.entries( st ?? {} ) ) ( g.stages[ name ] ??= [] ).push( ms );
			j ++;

		}
		const q3 = ( a ) => [ 0.1, 0.5, 0.9 ].map( ( q ) => r2( quantile( a, q ) ) );
		gpuDone = { unmatched, byRefreshes: Object.fromEntries( [ ...groups ].sort( ( a, b ) => a[ 0 ] - b[ 0 ] ).map( ( [ lag, g ] ) => [ lag, { frames: g.gpu.length, staged: g.distinct?.size ?? 0, gpu: q3( g.gpu ), wait: q3( g.wait ), stages: Object.fromEntries( Object.entries( g.stages ).map( ( [ n, a ] ) => [ n, q3( a ) ] ) ) } ] ) ) };

	}
	return {
		...( gpuDone ? { gpuDone, collections: collections.filter( ( [ a, b ] ) => b >= t0 && a < t1 ).map( ( [ a, b, n ] ) => ( { t: r2( ( a - t0 ) / 1000 ), ms: r2( b - a ), name: n } ) ) } : {} ),
		refresh: r2( refresh ), pacing, late: r3( late ), rate: r2( rate ), fallback: r3( fallback ),
		rendered: cadence( renderedIntervals, refresh ),
		presented: presentedOk ? cadence( presentedIntervals, refresh ) : null,
		...( stutters ? { stutters } : {} ),
		camera: { frames: changes.length, median: r3( quantile( changes, 0.5 ) ), p90: r3( quantile( changes, 0.9 ) ), p99: r3( quantile( changes, 0.99 ) ), over25: r3( changes.filter( ( x ) => x > 0.25 ).length / Math.max( changes.length, 1 ) ) },
	};

}

// One page's display figures over its slices of a scene (--display --compare): the shares weighted
// by each slice's intervals, the longest interval of any
export function poolDisplay( list ) {

	const pool = ( key ) => {

		const parts = list.map( ( d ) => d[ key ] ).filter( Boolean );
		if ( ! parts.length ) return null;
		const n = parts.reduce( ( a, c ) => a + Math.max( c.frames - 1, 0 ), 0 ) || 1;
		const share = ( f ) => r3( parts.reduce( ( a, c ) => a + f( c ) * Math.max( c.frames - 1, 0 ), 0 ) / n );
		return {
			frames: parts.reduce( ( a, c ) => a + c.frames, 0 ), refreshes: Object.fromEntries( Object.keys( parts[ 0 ].refreshes ).map( ( k ) => [ k, share( ( c ) => c.refreshes[ k ] ?? 0 ) ] ) ),
			cadenceChanges: share( ( c ) => c.cadenceChanges ?? 0 ), median: r2( quantile( parts.map( ( c ) => c.median ), 0.5 ) ), max: r2( Math.max( ...parts.map( ( c ) => c.max ) ) ),
		};

	};
	const cams = list.map( ( d ) => d.camera ).filter( ( c ) => c.frames > 0 );
	const camN = cams.reduce( ( a, c ) => a + c.frames, 0 ) || 1;
	const cam = ( k ) => r3( cams.reduce( ( a, c ) => a + ( c[ k ] ?? 0 ) * c.frames, 0 ) / camN );
	// late frames and the fallback's share weighted by each slice's frames, the rate by its frames too
	const weigh = ( key ) => {

		const parts = list.filter( ( d ) => Number.isFinite( d[ key ] ) );
		const n = parts.reduce( ( a, d ) => a + ( d.rendered?.frames ?? 0 ), 0 );
		return n ? parts.reduce( ( a, d ) => a + d[ key ] * ( d.rendered?.frames ?? 0 ), 0 ) / n : NaN;

	};
	return {
		refresh: r2( quantile( list.map( ( d ) => d.refresh ), 0.5 ) ), pacing: list[ list.length - 1 ].pacing, slices: list.length,
		late: r3( weigh( 'late' ) ), rate: r2( weigh( 'rate' ) ), fallback: r3( weigh( 'fallback' ) ),
		rendered: pool( 'rendered' ), presented: pool( 'presented' ),
		camera: { frames: cams.reduce( ( a, c ) => a + c.frames, 0 ), median: cam( 'median' ), p90: cam( 'p90' ), over25: cam( 'over25' ) },
	};

}

// The share of a display slice's intervals longer than the pace (the compositor's presented
// frames, else the rendered ones): the late frames. The pace is the frame pacer's divisor of the
// refresh (2 for 60 fps on a 120 Hz display), one refresh without a pacer.
export const lateShare = ( d ) => {

	// judged per frame against its own pace (a build with the fallback's diagnostics)
	if ( Number.isFinite( d?.late ) ) return d.late;
	const c = d?.presented ?? d?.rendered;
	if ( ! c ) return NaN;
	const pace = d.pacing?.divisor ?? 1;
	return Object.entries( c.refreshes ).reduce( ( a, [ k, v ] ) => a + ( ( k === '4+' ? 4 : Number( k ) ) > pace ? v : 0 ), 0 );

};

// the effective rate (rendered frames per second), with the share at the pacer's fallback
export const fpsText = ( d ) => Number.isFinite( d?.rate ) ? `${ d.rate } fps${ d.fallback > 0 ? ` (${ pct( d.fallback ) } at the fallback)` : '' }` : '–';
export const pct = ( x ) => Number.isFinite( x ) ? `${ Math.round( x * 1000 ) / 10 } %` : '–';
const refreshText = ( c ) => c ? Object.entries( c.refreshes ).map( ( [ k, v ] ) => `${ k }: ${ pct( v ) }` ).join( ', ' ) : '–';
export const displayLog = ( scene, d ) => `${ scene.padEnd( 20 ) } display ${ d.refresh } ms refresh${ d.pacing ? `, paced to ${ d.pacing.divisor } (target ${ d.pacing.target }${ d.pacing.mode ? `, ${ d.pacing.mode }, ${ d.pacing.falls } falls, ${ d.pacing.returns } returns` : '' })` : '' }: ${ fpsText( d ) }; rendered ${ refreshText( d.rendered ) } (cadence changes ${ pct( d.rendered.cadenceChanges ) }); ` +
	`presented ${ refreshText( d.presented ) } (cadence changes ${ pct( d.presented?.cadenceChanges ) }, max ${ d.presented?.max ?? '–' } ms${ d.stutters ? `, ${ d.stutters.count } stutters shown` : '' }); camera speed change per frame median ${ pct( d.camera.median ) }, p90 ${ pct( d.camera.p90 ) }, over 25 % ${ pct( d.camera.over25 ) }`;

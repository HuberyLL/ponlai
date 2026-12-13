// tools/render/profile-frame.mjs's statistics: a scene's frames summarised, the deltas of an A/B
// with their 95 % interval, and the verdict of --accept.

import { ACCEPT_MAX, TARGET, TARGET_SLACK } from './options.mjs';

// ------------------------------------------------------------------ statistics

const sorted = ( values ) => [ ...values ].sort( ( a, b ) => a - b );
export function quantile( values, q ) {

	if ( values.length === 0 ) return NaN;
	const s = sorted( values );
	const i = ( s.length - 1 ) * q, lo = Math.floor( i ), hi = Math.ceil( i );
	return s[ lo ] + ( s[ hi ] - s[ lo ] ) * ( i - lo );

}
export const mean = ( values ) => values.length ? values.reduce( ( a, b ) => a + b, 0 ) / values.length : NaN;
export const r2 = ( x ) => Number.isFinite( x ) ? Math.round( x * 100 ) / 100 : null;

// `refresh`: the display's refresh period (ms) when the frames were paced by vsync, so stutters can
// be counted (see stutters below); null when uncapped. `marks`: what the run did during the window
// ({ at: page ms, name }), each stutter in the 1.5 s after one named beside it.
export function summarise( frames, { refresh = null, marks = [] } = {} ) {

	const intervals = frames.map( ( f ) => f.interval );
	const of = ( key ) => frames.map( ( f ) => f[ key ] ).filter( Number.isFinite );
	const stats = ( values ) => ( { median: r2( quantile( values, 0.5 ) ), mean: r2( mean( values ) ), p95: r2( quantile( values, 0.95 ) ), p99: r2( quantile( values, 0.99 ) ), max: r2( values.length ? Math.max( ...values ) : NaN ) } );
	const groups = new Set( frames.flatMap( ( f ) => Object.keys( f.groups ) ) );
	const timed = frames.filter( ( f ) => f.missing === 0 && f.passes > 0 && Object.keys( f.groups ).length );
	const gpuGroups = {};
	for ( const g of groups ) {

		const all = timed.map( ( f ) => f.groups[ g ] ?? 0 );
		const present = timed.filter( ( f ) => g in f.groups ).map( ( f ) => f.groups[ g ] );
		gpuGroups[ g ] = {
			mean: r2( mean( all ) ), p95: r2( quantile( all, 0.95 ) ), max: r2( Math.max( ...all ) ),
			// work that runs on some frames only (bakes, shadow steps): how often, and its cost then
			share: r2( present.length / timed.length ), perRun: r2( mean( present ) ),
		};

	}
	const order = Object.entries( gpuGroups ).sort( ( a, b ) => b[ 1 ].mean - a[ 1 ].mean );
	const detail = {};
	if ( frames.some( ( f ) => f.detail ) ) {

		const keys = new Set( timed.flatMap( ( f ) => Object.keys( f.detail ?? {} ) ) );
		for ( const k of keys ) detail[ k ] = r2( mean( timed.map( ( f ) => f.detail?.[ k ] ?? 0 ) ) );

	}
	const medians = Object.fromEntries( [ ...groups ].map( ( g ) => [ g, quantile( timed.map( ( f ) => f.groups[ g ] ?? 0 ), 0.5 ) ] ) );
	const jsMedian = quantile( of( 'js' ), 0.5 );
	const intervalMedian = quantile( intervals, 0.5 );
	const gpuIntervals = of( 'gpuInterval' );
	const gpuIntervalMedian = quantile( gpuIntervals, 0.5 );
	// A hitch is a frame over 25 ms that also stands out from its neighbours (1.5 times the median),
	// so a scene that is slow throughout reports its slowness, not every frame as a hitch.
	const HITCH = Math.max( 25, intervalMedian * 1.5 ), GPU_HITCH = Math.max( 25, gpuIntervalMedian * 1.5 );
	// GPU hitches, on the GPU's own timeline: a frame whose work finished long after the previous
	// frame's, by the passes that rose most above their medians in that frame. Exact whatever the
	// queue depth (headless Chrome queues about two dozen frames, so a GPU spike reaches the frame
	// interval that much later).
	// A new pipeline compiles in Chrome's GPU process when first used, not in the JS call that
	// creates it: the GPU then idles until the compile is done.
	const gpuHitches = [];
	frames.forEach( ( f, i ) => {

		if ( ! ( f.gpuInterval > GPU_HITCH ) ) return;
		const rises = Object.entries( f.groups ).map( ( [ g, ms ] ) => [ g, ms - medians[ g ] ] ).filter( ( [ , d ] ) => d > 1 ).sort( ( a, b ) => b[ 1 ] - a[ 1 ] );
		const compiled = frames.slice( Math.max( 0, i - 3 ), i + 1 ).reduce( ( a, w ) => a + w.pipelines, 0 );
		const idle = f.gpu < gpuIntervalMedian * 1.2;
		const cause = idle && compiled > 0 ? 'pipeline compile' : idle ? 'gpu idle (waiting for work)' : rises[ 0 ]?.[ 0 ] ?? 'spread over passes';
		gpuHitches.push( { t: r2( ( f.t - frames[ 0 ].t ) / 1000 ), at: f.t, gpuInterval: r2( f.gpuInterval ), gpu: r2( f.gpu ), cause, pipelines: compiled, rises: rises.slice( 0, 3 ).map( ( [ g, d ] ) => `${ g } +${ r2( d ) }` ) } );

	} );
	// Frame hitches: long rAF intervals. The tick's own work shows in its own frame (new pipelines,
	// a long JS tick), work issued after the previous tick (async bakes) in the next interval; a GPU
	// hitch reaches the interval through the queue up to a few seconds later (the largest one in
	// the 2.5 s before is taken as the cause). A tick held up in one of the queue calls or in an
	// encoding call that blocked (their time is not JS: a large upload's copy counts there too)
	// names the call; the rest is the browser's pacing.
	const outsideMedian = quantile( of( 'outsideJs' ), 0.5 );
	const CALLS = { submit: 'queue.submit', write: 'queue writes', texture: 'getCurrentTexture', encode: 'an encoding call' };
	const waitMedians = Object.fromEntries( Object.keys( CALLS ).map( ( k ) => [ k, quantile( frames.map( ( f ) => f.waits?.[ k ] ).filter( Number.isFinite ), 0.5 ) || 0 ] ) );
	const causeOf = ( f, i ) => {

		const before = frames[ i - 1 ];
		const outside = before ? before.outsideJs : 0;
		const queued = gpuHitches.filter( ( h ) => h.at <= f.t && h.at > f.t - 2500 ).sort( ( a, b ) => b.gpuInterval - a.gpuInterval )[ 0 ];
		const blocked = Object.keys( CALLS ).map( ( k ) => [ k, ( f.waits?.[ k ] ?? 0 ) - waitMedians[ k ] ] ).sort( ( a, b ) => b[ 1 ] - a[ 1 ] )[ 0 ];
		return f.pipelines > 0 && f.js > jsMedian + 4 ? 'pipeline compile' : f.js > jsMedian + 4 ? 'js tick' :
			outside > outsideMedian + 4 ? 'js after the tick (bakes)' : queued ? `${ queued.cause } (via the queue)` :
				blocked[ 1 ] > 4 ? `blocked in ${ CALLS[ blocked[ 0 ] ] }` : 'pacing';

	};
	const hitches = [];
	frames.forEach( ( f, i ) => {

		if ( f.interval <= HITCH ) return;
		const before = frames[ i - 1 ];
		hitches.push( { t: r2( ( f.t - frames[ 0 ].t ) / 1000 ), interval: r2( f.interval ), cause: causeOf( f, i ), js: r2( f.js ), wait: r2( f.submitWait ), outsideJs: r2( before ? before.outsideJs : 0 ), gap: r2( f.gap ), pipelines: f.pipelines, pipelineMs: r2( f.pipelineMs ) } );

	} );
	// Stutters: frames shown later than the pace around them, in display refreshes. Under vsync a
	// frame lasts a whole number of refreshes; the pace is the median of that number over the 2 s
	// around the frame (1 at a steady 60 Hz, 2 at 30, the pacer's divisor under a frame cap), so a
	// scene slow throughout is not a stutter, and one refresh missed is, whatever the pace. The
	// hitch rule above (an interval over 1.5 times the median) misses a refresh missed at a pace of
	// 2 (33.3 -> 50 ms) and anything under 25 ms. Late frames at most two frames apart are one stutter.
	const stutters = refresh ? stutterEvents( frames, refresh, causeOf, marks ) : null;
	const tally = ( list ) => {

		const causes = {};
		for ( const h of list ) causes[ h.cause ] = ( causes[ h.cause ] ?? 0 ) + 1;
		return causes;

	};
	// the render scale the frames were drawn at (a dynamic resolution moves it): its median, range
	// and the changes within the window
	const scales = frames.map( ( f ) => f.scale ).filter( Number.isFinite );
	const renderScale = scales.length ? { median: r2( quantile( scales, 0.5 ) ), min: r2( Math.min( ...scales ) ), max: r2( Math.max( ...scales ) ),
		changes: scales.filter( ( x, i ) => i > 0 && x !== scales[ i - 1 ] ).length } : null;
	return {
		frames: frames.length,
		fps: r2( 1000 / mean( intervals ) ),
		renderScale,
		interval: stats( intervals ),
		over16: r2( intervals.filter( ( x ) => x > 16.7 ).length / intervals.length ),
		over25: r2( intervals.filter( ( x ) => x > 25 ).length / intervals.length ),
		over25Count: intervals.filter( ( x ) => x > 25 ).length,
		// GPU busy time per frame (the passes' charges) and the GPU's own frame-to-frame interval
		gpu: stats( timed.map( ( f ) => f.gpu ) ),
		// the part of it in passes that follow the render's pixel count (the dynamic resolution's
		// split: `PassScaling`)
		...( timed.some( ( f ) => Number.isFinite( f.pixel ) ) ? { gpuPixel: stats( timed.map( ( f ) => f.pixel ).filter( Number.isFinite ) ) } : {} ),
		gpuInterval: stats( gpuIntervals ),
		// the GPU's share of the frame: near 1 the frame is GPU-bound
		gpuShare: r2( mean( timed.map( ( f ) => f.gpu ) ) / mean( intervals ) ),
		span: stats( timed.map( ( f ) => f.span ) ),
		// the tick's own JS work, its wall time and the part of it spent blocked in the queue calls
		// (submit, writeBuffer, getCurrentTexture) and the encoding calls' blocks (by call in `waits`)
		js: stats( of( 'js' ) ),
		jsWall: stats( of( 'jsWall' ) ),
		submitWait: stats( of( 'submitWait' ) ),
		...( frames.some( ( f ) => f.waits ) ? { waits: Object.fromEntries( Object.keys( CALLS ).map( ( k ) => [ k, stats( frames.map( ( f ) => f.waits?.[ k ] ).filter( Number.isFinite ) ) ] ) ) } : {} ),
		// JS of the render and compute calls issued after the tick (the sky's bakes), less their
		// waits (`outsideWait`), and the gap between ticks
		outsideJs: stats( of( 'outsideJs' ) ),
		outsideWait: stats( of( 'outsideWait' ) ),
		gap: stats( of( 'gap' ) ),
		calls: Math.round( mean( frames.map( ( f ) => f.calls ) ) ), triangles: Math.round( mean( frames.map( ( f ) => f.triangles ) ) ),
		// the counts of a typical frame: work that runs on some frames only (bakes, a shadow map's steps)
		// moves the means above by where it falls, not by what the frame draws
		counts: { calls: quantile( frames.map( ( f ) => f.calls ), 0.5 ), triangles: quantile( frames.map( ( f ) => f.triangles ), 0.5 ) },
		passes: Math.round( mean( frames.map( ( f ) => f.passes ) ) ),
		timedFrames: timed.length,
		missingPasses: frames.reduce( ( a, f ) => a + f.missing, 0 ),
		pipelinesCreated: frames.reduce( ( a, f ) => a + f.pipelines, 0 ),
		groups: Object.fromEntries( order ),
		...( Object.keys( detail ).length ? { detail: Object.fromEntries( Object.entries( detail ).sort( ( a, b ) => b[ 1 ] - a[ 1 ] ) ) } : {} ),
		hitchThreshold: r2( HITCH ),
		hitches: { count: hitches.length, causes: tally( hitches ), list: hitches.slice( 0, 30 ) },
		...( stutters ? { stutters } : {} ),
		gpuHitchThreshold: r2( GPU_HITCH ),
		gpuHitches: { count: gpuHitches.length, causes: tally( gpuHitches ), list: gpuHitches.slice( 0, 30 ).map( ( { at, ...h } ) => h ) },
	};

}

// The stutters of frames paced at `refresh` ms (see summarise): the late frames merged into events
// (late frames up to 2 frames apart), each with its time (s from the first frame), its frames, the
// refreshes it missed, its longest interval, the cause of that frame (`causeOf`) and the marks in
// the 1.5 s before it (what an action costs can reach the display that much later: a pipeline
// compiled in the GPU process, a queue of frames, work resumed after a read-back).
const STUTTER_WINDOW = 1000, MARK_AFTER = 1500, LIST_MAX = 60;
export function stutterEvents( frames, refresh, causeOf, marks = [] ) {

	const n = frames.map( ( f ) => Math.max( 1, Math.round( f.interval / refresh ) ) );
	const events = [];
	let lo = 0, hi = 0, last = - Infinity;
	frames.forEach( ( f, i ) => {

		while ( frames[ lo ].t < f.t - STUTTER_WINDOW ) lo ++;
		while ( hi + 1 < frames.length && frames[ hi + 1 ].t <= f.t + STUTTER_WINDOW ) hi ++;
		const pace = quantile( n.slice( lo, hi + 1 ), 0.5 );
		const missed = n[ i ] - Math.round( pace );
		if ( missed < 1 ) return;
		const e = i - last <= 2 ? events[ events.length - 1 ] : null;
		last = i;
		if ( e ) {

			e.frames ++;
			e.missed += missed;
			if ( f.interval > e.worst ) Object.assign( e, { worst: r2( f.interval ), cause: causeOf( f, i ) } );
			return;

		}
		events.push( { t: r2( ( f.t - frames[ 0 ].t ) / 1000 ), at: f.t, frames: 1, missed, pace: Math.round( pace ), worst: r2( f.interval ), cause: causeOf( f, i ) } );

	} );
	for ( const e of events ) {

		const near = marks.filter( ( m ) => e.at >= m.at && e.at - m.at <= MARK_AFTER ).map( ( m ) => m.name );
		if ( near.length ) e.near = near;

	}
	const seconds = frames.length > 1 ? ( frames[ frames.length - 1 ].t - frames[ 0 ].t ) / 1000 : NaN;
	const causes = {};
	for ( const e of events ) causes[ e.cause ] = ( causes[ e.cause ] ?? 0 ) + 1;
	// a play run's window split at its marks: each stretch named by the action that began it, so a
	// stretch at another preset or weather reads apart from the rest (the list keeps only LIST_MAX)
	const phases = [];
	if ( marks.length && frames.length > 1 ) {

		const end = frames[ frames.length - 1 ].t;
		const bounds = [ { name: 'start', at: frames[ 0 ].t }, ...marks.filter( ( m ) => m.at > frames[ 0 ].t && m.at < end ).sort( ( a, b ) => a.at - b.at ) ];
		bounds.forEach( ( b, i ) => {

			const to = bounds[ i + 1 ]?.at ?? end;
			const inside = events.filter( ( e ) => e.at >= b.at && e.at < to );
			phases.push( { from: b.name, t: r2( ( b.at - frames[ 0 ].t ) / 1000 ), seconds: r2( ( to - b.at ) / 1000 ), count: inside.length, missed: inside.reduce( ( a, e ) => a + e.missed, 0 ), perMinute: r2( inside.length / ( to - b.at ) * 60000 ) } );

		} );

	}
	return {
		refresh: r2( refresh ), count: events.length, missed: events.reduce( ( a, e ) => a + e.missed, 0 ),
		lateFrames: events.reduce( ( a, e ) => a + e.frames, 0 ), perMinute: r2( events.length / seconds * 60 ), causes,
		...( phases.length ? { phases } : {} ),
		// every event up to LIST_MAX; past that the LIST_MAX that missed the most, in time order (the
		// long freezes of a play run's actions among a minute's single refreshes)
		list: ( events.length <= LIST_MAX ? events : [ ...events ].sort( ( a, b ) => b.missed - a.missed || a.at - b.at ).slice( 0, LIST_MAX ).sort( ( a, b ) => a.at - b.at ) ).map( ( { at, ...e } ) => e ),
	};

}

// One slice of a page-mode compare, or one toggle block: GPU figures from `gpuFrames`, frame
// intervals from `intervalFrames` (a toggle drops more of a block's first frames from those).
export function sliceStats( gpuFrames, intervalFrames = gpuFrames ) {

	const timed = gpuFrames.filter( ( f ) => f.missing === 0 && f.passes > 0 && Object.keys( f.groups ).length );
	const intervals = intervalFrames.map( ( f ) => f.interval );
	const groups = {};
	for ( const g of new Set( timed.flatMap( ( f ) => Object.keys( f.groups ) ) ) ) groups[ g ] = r2( mean( timed.map( ( f ) => f.groups[ g ] ?? 0 ) ) );
	return {
		frames: intervalFrames.length, gpuFrames: timed.length,
		interval: r2( quantile( intervals, 0.5 ) ), p95: r2( quantile( intervals, 0.95 ) ),
		gpu: r2( mean( timed.map( ( f ) => f.gpu ) ) ), gpuInterval: r2( quantile( timed.map( ( f ) => f.gpuInterval ).filter( Number.isFinite ), 0.5 ) ),
		js: r2( quantile( gpuFrames.map( ( f ) => f.js ).filter( Number.isFinite ), 0.5 ) ), groups,
	};

}

// Student's t at 97.5 % for a 95 % interval
function t95( df ) {

	const table = [ 12.71, 4.3, 3.18, 2.78, 2.57, 2.45, 2.36, 2.31, 2.26, 2.23, 2.2, 2.18, 2.16, 2.14, 2.13 ];
	return df < 1 ? NaN : df <= table.length ? table[ df - 1 ] : df <= 30 ? 2.09 : 1.98;

}

// B / A, to three places (null when A is zero)
export const ratio = ( a, b ) => Number.isFinite( a ) && Number.isFinite( b ) && a !== 0 ? Math.round( b / a * 1000 ) / 1000 : null;

// Whether --target holds for one scene's results (frame intervals from the run without timestamps
// when there was one): median and p95 within TARGET_SLACK of TARGET, no frame over ACCEPT_MAX.
// (`target`: a run's own, when --report rebuilds an unfinished run's verdicts)
export function acceptance( r, target = TARGET ) {

	const limit = target + TARGET_SLACK;
	const reasons = [];
	if ( ! ( r.interval.median <= limit ) ) reasons.push( `median ${ r.interval.median }` );
	if ( ! ( r.interval.p95 <= limit ) ) reasons.push( `p95 ${ r.interval.p95 }` );
	if ( r.over25Count > 0 ) reasons.push( `${ r.over25Count } frames over ${ ACCEPT_MAX } ms` );
	const pass = reasons.length === 0, contended = Boolean( r.contended );
	// a contended run's failure proves nothing (docs/reference/profile-frame.md, Acceptance) unless the scene's own GPU
	// work already takes longer than a frame
	const overBudget = r.gpu?.median > target;
	if ( ! pass && overBudget ) reasons.push( `gpu busy ${ r.gpu.median } over ${ target }` );
	return {
		pass, verdict: pass ? contended ? 'PASS (contended)' : 'PASS' : contended && ! overBudget ? 'INCONCLUSIVE (contended)' : 'FAIL', reasons, target, limit: r2( limit ),
		median: r.interval.median, p95: r.interval.p95, p99: r.interval.p99, max: r.interval.max, framesOver25: r.over25Count, frames: r.frames,
		// the GPU's busy time per frame, from the run with timestamps (null without one)
		gpuBusy: r.gpu?.median ?? null, gpuBusyP95: r.gpu?.p95 ?? null, contended,
		// the render scale of the measured frames (and of the run with timestamps), where it moves
		scale: r.renderScale ?? null, scaleWithTimestamps: r.withTimestamps?.renderScale ?? null,
	};

}

// B - A over slices (or blocks): the mean difference and its 95 % interval (Welch), unrounded
export function welch( a, b ) {

	const variance = ( v ) => v.length > 1 ? v.reduce( ( s, x ) => s + ( x - mean( v ) ) ** 2, 0 ) / ( v.length - 1 ) : NaN;
	const va = variance( a ) / a.length, vb = variance( b ) / b.length;
	const se = Math.sqrt( va + vb );
	const df = se > 0 ? Math.round( ( va + vb ) ** 2 / ( ( a.length > 1 ? va * va / ( a.length - 1 ) : 0 ) + ( b.length > 1 ? vb * vb / ( b.length - 1 ) : 0 ) ) ) : a.length + b.length - 2;
	const d = mean( b ) - mean( a );
	return { d, ci: t95( Math.max( 1, df ) ) * se };

}

// B - A over slices (or blocks): the mean difference, its 95 % interval and the larger range of
// either side (the old mode's noise)
export function delta( a, b ) {

	a = a.filter( ( x ) => Number.isFinite( x ) );
	b = b.filter( ( x ) => Number.isFinite( x ) );
	if ( ! a.length || ! b.length ) return { a: null, b: null, delta: null, ci: null, noise: null, significant: false };
	const { d, ci } = welch( a, b );
	const noise = Math.max( Math.max( ...a ) - Math.min( ...a ), Math.max( ...b ) - Math.min( ...b ) );
	return { a: r2( mean( a ) ), b: r2( mean( b ) ), delta: r2( d ), ratio: ratio( mean( a ), mean( b ) ), ci: r2( ci ), noise: r2( noise ), significant: Number.isFinite( ci ) && Math.abs( d ) > ci };

}

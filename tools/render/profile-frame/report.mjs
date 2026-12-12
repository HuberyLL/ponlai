// tools/render/profile-frame.mjs's reports: summary.md for a profile, a compare or a toggle, and the
// rebuild of an unfinished run's summary from its scenes.jsonl (--report).

import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { IDLE_THRESHOLD } from './options.mjs';
import { acceptance, delta, mean, quantile, r2, ratio } from './stats.mjs';
import { newRun, pagesText } from './guard.mjs';
import { loadMarkdown, markLoads } from './machine.mjs';
import { fpsText, lateShare, pct } from './display.mjs';
import { scaleText } from './runs.mjs';
import { contentMarkdown, contentReports } from './content.mjs';

// ------------------------------------------------------------------ reports

// B / A in a cell: x0.912 (a report re-rendered from an older profile.json has no ratio)
const ratioText = ( x ) => x === null || x === undefined ? 'x –' : `x${ x.toFixed( 3 ) }`;
export const fmt = ( x ) => x === null || x === undefined ? '–' : typeof x === 'number' ? x.toFixed( 2 ).replace( /\.?0+$/, '' ) || '0' : x;

export function topGroups( r, n = 5 ) {

	return Object.entries( r.groups ).slice( 0, n ).map( ( [ g, v ] ) => `${ g } ${ fmt( v.mean ) }` ).join( ', ' );

}

// The stutters' section (stats.mjs stutterEvents): per scene, then each scene's events with what the
// play run did near them.
function stutterLines( scenes ) {

	const lines = [ '### Stutters', '',
		'A stutter is a run of frames shown at least one display refresh later than the pace of the 2 s around them (the median number of refreshes a frame lasts). ' +
		'Missed: the refreshes those frames missed. Cause: of each event\'s longest frame, as for the hitches. ' +
		'On the display, the rows marked shown judge the frames the compositor presented: `rendered late` is a rendered stutter reaching the screen, `shown late` a frame rendered on pace and presented late.', '',
		'| scene | refresh | stutters | per minute | late frames | refreshes missed | causes |', '|---|---|---|---|---|---|---|' ];
	for ( const [ scene, r ] of Object.entries( scenes ) ) {

		for ( const [ label, st ] of [ [ '', r.stutters ], [ ' (shown)', r.display?.stutters ] ] ) {

			if ( st ) lines.push( `| ${ scene }${ label }${ r.contended ? ' (contended)' : '' } | ${ fmt( st.refresh ) } ms | ${ st.count } | ${ fmt( st.perMinute ) } | ${ st.lateFrames } | ${ st.missed } | ${ Object.entries( st.causes ).sort( ( a, b ) => b[ 1 ] - a[ 1 ] ).map( ( [ c, n ] ) => `${ c } ${ n }` ).join( ', ' ) || '–' } |` );

		}

	}
	lines.push( '' );
	for ( const [ scene, r ] of Object.entries( scenes ) ) {

		for ( const [ label, st ] of [ [ '', r.stutters ], [ ' (shown)', r.display?.stutters ] ] ) {

			if ( ! st?.list.length ) continue;
			lines.push( `${ scene }${ label }${ st.list.length < st.count ? ` (the ${ st.list.length } that missed the most)` : '' }: ` + st.list.map( ( e ) => `${ e.t } s ${ e.worst } ms (${ e.missed } missed at pace ${ e.pace }, ${ e.cause }${ e.near ? `; near ${ e.near.join( ', ' ) }` : '' })` ).join( '; ' ), '' );

		}

	}
	if ( Object.values( scenes ).some( ( r ) => r.play ) ) {

		for ( const [ scene, r ] of Object.entries( scenes ) ) if ( r.play ) lines.push( `${ scene } played: ${ r.play.map( ( m ) => `${ m.name }${ m.result ? ` (${ m.result })` : '' } at ${ m.t } s` ).join( ', ' ) }`, '' );
		for ( const [ scene, r ] of Object.entries( scenes ) ) {

			for ( const [ label, st ] of [ [ '', r.stutters ], [ ' (shown)', r.display?.stutters ] ] ) {

				if ( st?.phases ) lines.push( `${ scene }${ label } by stretch (from the action that began it: stutters, per minute): ${ st.phases.map( ( p ) => `${ p.from } at ${ p.t } s for ${ p.seconds } s: ${ p.count }, ${ fmt( p.perMinute ) }` ).join( '; ' ) }`, '' );

			}

		}

	}
	return lines;

}

// The CPU profile's section (cpuprofile.mjs): per scene, its file and the functions with the most
// self and total time per frame.
function cpuProfileLines( scenes ) {

	const lines = [ '### CPU profile', '',
		'The page\'s main thread sampled over each window (V8\'s profiler; open the .cpuprofile in DevTools or speedscope). ms per frame of the window: busy, the samples in JavaScript, the engine and the browser\'s work on the thread; self, in the function itself; total, with it on the stack. Sampling slows the page a little: read frame times from a run without it.', '' ];
	for ( const [ scene, r ] of Object.entries( scenes ) ) {

		const c = r.cpuProfile;
		if ( ! c ) continue;
		lines.push( `${ scene }: ${ c.file }, ${ c.frames } frames, busy ${ fmt( c.busy ) } ms, idle ${ fmt( c.idle ) } ms per frame`, '',
			'| self | ms | total | ms |', '|---|---|---|---|',
			...c.self.map( ( x, i ) => `| ${ x.name } | ${ fmt( x.ms ) } | ${ c.total[ i ]?.name ?? '' } | ${ fmt( c.total[ i ]?.ms ) } |` ), '' );

	}
	return lines;

}

// The Instruments section (instruments.mjs): per scene, its trace and the GPU's time by pass and
// channel, as the trace measured it.
function instrumentsLines( scenes ) {

	const lines = [ '### Instruments', '',
		'Each scene\'s trace, recorded by xctrace during its window, and the GPU\'s time per frame by pass as the trace measured it (ms; the encoders named by our passes, ' +
		'`?profile=labels`). On a tile-based GPU a pass\'s vertex and fragment work overlap, so they do not add up to its time. Not matched: GPU work of other processes, or of submissions the trace did not name.', '' ];
	for ( const [ scene, r ] of Object.entries( scenes ) ) {

		const t = r.instruments;
		if ( ! t ) continue;
		if ( t.error ) {

			lines.push( `${ scene }: no trace (${ t.error })`, '' );
			continue;

		}
		const p = t.passes;
		lines.push( `${ scene }: ${ path.basename( t.file ) }${ p?.error ? `, not read: ${ p.error }` : `, ${ p.seconds } s, ${ p.frames } frames, not matched ${ fmt( p.unmatched ) } ms per frame` }`, '' );
		if ( ! p?.passes ) continue;
		lines.push( '| pass | vertex | fragment | compute | encoders per frame |', '|---|---|---|---|---|',
			...p.passes.slice( 0, 25 ).map( ( x ) => `| ${ x.pass } | ${ fmt( x.vertex ) } | ${ fmt( x.fragment ) } | ${ fmt( x.compute ) } | ${ fmt( x.encoders ) } |` ), '' );

	}
	return lines;

}

export function markdownProfile( meta, runs ) {

	const lines = [ `# Frame profile: ${ meta.label }`, '', `${ meta.url } at ${ meta.viewport.width }x${ meta.viewport.height } CSS, DPR ${ meta.viewport.scale }, quality ${ meta.quality }; ` +
		`render ${ meta.render ?? '?' }; warm-up ${ meta.warmup } s, ${ meta.seconds } s measured per scene, ${ meta.motion === 'user' ? 'the camera dragged like a player\'s' : meta.motion === 'none' ? 'the camera still' : `orbit ${ meta.orbit } deg/s` }${ meta.play ? ', played (wind, weather and preset changed; play.mjs)' : '' }${ meta.display ? ', headed on the real display at its own refresh' : '' }; ` +
		`${ idleLine( meta.gpuIdle ) }; GPU timestamps ${ meta.timestamps === 'both' ? 'both (frame intervals without them, passes with them)' : meta.timestamps === 'auto' ? 'auto (frame intervals without them; passes with them for the scenes that did not pass, – for the others)' : meta.timestamps ? 'on' : 'off' }.`, '',
		`Frame interval in ms (rAF to rAF, ${ meta.display ? 'at the display\'s refresh' : meta.vsync ? 'under vsync at 60 Hz' : 'uncapped' }). ` +
		'GPU busy: the time the frame\'s passes add to the GPU\'s timeline (median); ' +
		'GPU p95: the 95th percentile of the GPU\'s own frame-to-frame interval. JS: the tick\'s own work (median), without the time it was ' +
		'blocked in queue.submit, writeBuffer, getCurrentTexture or an encoding call while the GPU caught up. Passes: mean GPU ms per frame. Hitches: frames over 25 ms and over 1.5 times the ' +
		'median, as frame intervals (cause: pipeline compile, JS tick, or GPU work through the queue) / on the GPU\'s timeline (cause: the pass ' +
		'that rose most above its median).' + ( meta.vsync ? ' Under vsync the intervals quantise to vblanks (16.7, 33.3 ms) and a GPU-bound frame waits for the display in getCurrentTexture.' : '' ), '' ];
	runs.forEach( ( run, k ) => {

		const repeat = runs.filter( ( r ) => r.scale === run.scale ).indexOf( run );
		if ( run.scale !== undefined && run.scale !== null ) lines.push( `## Render scale ${ run.scale }${ run.render ? ` (render ${ run.render })` : '' }${ runs.length > ( meta.scales?.length ?? 1 ) ? `, run ${ repeat + 1 }` : '' }`, '' );
		else if ( runs.length > 1 ) lines.push( `## Run ${ k + 1 }`, '' );
		const both = meta.timestamps === 'both' || meta.timestamps === 'auto';
		lines.push( `| scene | median | p95 | p99 | max | >16.7 | >25 |${ both ? ' median (timestamps on) |' : '' } GPU busy | GPU p95 | JS | hitches frame / GPU | top passes (mean GPU ms) |`, `|---|---|---|---|---|---|---|${ both ? '---|' : '' }---|---|---|---|---|` );
		for ( const [ scene, r ] of Object.entries( run.scenes ) ) {

			const causes = ( h ) => {

				const list = Object.entries( h.causes ).sort( ( a, b ) => b[ 1 ] - a[ 1 ] ).map( ( [ c, n ] ) => `${ c } ${ n }` ).join( ', ' );
				return `${ h.count }${ list ? ` (${ list })` : '' }`;

			};
			lines.push( `| ${ scene }${ r.contended ? ' (contended)' : '' } | ${ fmt( r.interval.median ) } | ${ fmt( r.interval.p95 ) } | ${ fmt( r.interval.p99 ) } | ${ fmt( r.interval.max ) } | ${ Math.round( r.over16 * 100 ) } % | ${ Math.round( r.over25 * 100 ) } % |${ both ? ` ${ fmt( r.withTimestamps?.interval.median ) } |` : '' } ${ fmt( r.gpu.median ) } | ${ fmt( r.gpuInterval.p95 ) } | ${ fmt( r.js.median ) } | ${ causes( r.hitches ) } / ${ causes( r.gpuHitches ) } | ${ topGroups( r ) } |` );

		}
		lines.push( '' );
		if ( Object.values( run.scenes ).some( ( r ) => r.display ) ) {

			lines.push( 'On the display: the intervals between the frames the scene rendered and between the frames the compositor presented, by display refreshes ' +
				'(their shares), and the share of intervals that differ from the one before by half a refresh or more (cadence changes: judder at a steady pace). ' +
				'Camera: how much the camera\'s turning speed changes from one rendered frame to the next while it turns (median, p90, share over 25 %).', '',
				'| scene | refresh | effective rate | late (off its pace) | rendered (1 / 2 / 3 / 4+) | cadence changes | presented (1 / 2 / 3 / 4+) | cadence changes | presented max | camera speed change | scale |', '|---|---|---|---|---|---|---|---|---|---|---|' );
			const shares = ( c ) => c ? [ 1, 2, 3, '4+' ].map( ( n ) => pct( c.refreshes[ n ] ) ).join( ' / ' ) : '–';
			for ( const [ scene, r ] of Object.entries( run.scenes ) ) {

				const d = r.display;
				if ( ! d ) continue;
				lines.push( `| ${ scene } | ${ fmt( d.refresh ) } ms${ d.pacing ? `, paced ${ d.pacing.divisor }` : '' } | ${ fpsText( d ) } | ${ pct( lateShare( d ) ) } | ${ shares( d.rendered ) } | ${ pct( d.rendered.cadenceChanges ) } | ${ shares( d.presented ) } | ${ pct( d.presented?.cadenceChanges ) } | ${ fmt( d.presented?.max ) } | ${ pct( d.camera.median ) } / ${ pct( d.camera.p90 ) } / ${ pct( d.camera.over25 ) } | ${ scaleText( r.renderScale ) } |` );

			}
			lines.push( '' );

		}
		if ( Object.values( run.scenes ).some( ( r ) => r.stutters || r.display?.stutters ) ) lines.push( ...stutterLines( run.scenes ) );
		if ( Object.values( run.scenes ).some( ( r ) => r.instruments ) ) lines.push( ...instrumentsLines( run.scenes ) );
		if ( Object.values( run.scenes ).some( ( r ) => r.cpuProfile ) ) lines.push( ...cpuProfileLines( run.scenes ) );
		const s = run.loads[ 0 ]?.startup;
		if ( s ) lines.push( `Startup (${ k === 0 ? 'first load, cold shader cache' : 'first load of this run' }): ${ startupLine( s ) }`, '' );
		const warm = run.loads.slice( 1 ).map( ( l ) => l.startup ).filter( Boolean );
		if ( warm.length ) lines.push( `Startup (later loads, median of ${ warm.length }): ${ startupLine( medianStartup( warm ) ) }`, '' );

	} );
	// repeated runs at one render scale: their spread
	for ( const scale of [ ...new Set( runs.map( ( r ) => r.scale ) ) ] ) {

		const same = runs.filter( ( r ) => r.scale === scale );
		if ( same.length < 2 ) continue;
		lines.push( `## Spread between runs${ scale !== undefined && scale !== null ? ` at render scale ${ scale }` : '' } (max - min of the run medians)`, '', '| scene | median | p95 | p99 | GPU busy |', '|---|---|---|---|---|' );
		for ( const scene of Object.keys( same[ 0 ].scenes ) ) {

			const spread = ( f ) => {

				const v = same.map( ( run ) => f( run.scenes[ scene ] ) );
				return `${ fmt( Math.max( ...v ) - Math.min( ...v ) ) } (${ v.map( fmt ).join( ' / ' ) })`;

			};
			lines.push( `| ${ scene } | ${ spread( ( r ) => r.interval.median ) } | ${ spread( ( r ) => r.interval.p95 ) } | ${ spread( ( r ) => r.interval.p99 ) } | ${ spread( ( r ) => r.gpu.median ) } |` );

		}
		lines.push( '' );

	}
	if ( meta.accept ) {

		const a = meta.accept;
		lines.push( `## Acceptance (${ a.target } ms)`, '', `Pass: frame interval median and p95 at most ${ a.limit } ms (${ a.target } plus vblank jitter) and no frame over ${ a.maxFrame } ms in the ${ meta.seconds } s measured, ` +
			`from the run ${ meta.timestampMode === 'on' && meta.hooks !== false ? 'with' : 'without' } GPU timestamps under vsync; p99, the maximum and the GPU busy time (median / p95, from the run with timestamps${ meta.timestamps === 'auto' ? ', which only the scenes that did not pass ran: – for a scene that passed' : '' }) are reported. ` +
			'Headless 60 Hz shows whether the GPU holds that rate, not how a faster display paces the frames: check that with --display. ' +
			'A contended scene (something else kept the GPU busy) that fails is INCONCLUSIVE, not FAIL, unless its GPU busy median is over the target: run it again on an idle GPU.', '',
			`| ${ meta.scales ? 'render scale | ' : '' }scene | verdict | median | p95 | p99 | max | frames over ${ a.maxFrame } ms | GPU busy | frames' scale (with timestamps) | why |`, `|${ meta.scales ? '---|' : '' }---|---|---|---|---|---|---|---|---|---|` );
		for ( const run of runs ) for ( const [ scene, r ] of Object.entries( run.scenes ) ) {

			const v = r.accept;
			if ( ! v ) continue;
			const verdict = v.verdict ?? ( v.pass ? 'PASS' : 'FAIL' );
			lines.push( `| ${ meta.scales ? `${ run.scale } | ` : '' }${ scene } | ${ verdict === 'FAIL' ? '**FAIL**' : verdict } | ${ fmt( v.median ) } | ${ fmt( v.p95 ) } | ${ fmt( v.p99 ) } | ${ fmt( v.max ) } | ${ v.framesOver25 } of ${ v.frames } | ${ fmt( v.gpuBusy ) } / ${ fmt( v.gpuBusyP95 ) } | ${ scaleText( v.scale ) } (${ scaleText( v.scaleWithTimestamps ) }) | ${ v.reasons.join( ', ' ) } |` );

		}
		lines.push( '' );

	}
	if ( ( meta.scales?.length ?? 0 ) > 1 ) {

		// every scene at every scale (the first run at each): where it holds the frame rate
		const first = meta.scales.map( ( scale ) => runs.find( ( r ) => r.scale === scale ) );
		lines.push( '## Scenes by render scale', '', 'Each cell: frame interval median / p95 (ms), frames over 25 ms, GPU busy median' + ( meta.accept ? ', and the verdict' : '' ) + '.', '',
			`| scene | ${ meta.scales.join( ' | ' ) } |`, `|---|${ meta.scales.map( () => '---|' ).join( '' ) }` );
		for ( const scene of Object.keys( first[ 0 ].scenes ) ) {

			const cells = first.map( ( run ) => {

				const r = run?.scenes[ scene ];
				return r ? `${ fmt( r.interval.median ) } / ${ fmt( r.interval.p95 ) }, ${ r.over25Count ?? '–' }, ${ fmt( r.gpu.median ) }${ r.accept ? ` ${ r.accept.verdict ?? ( r.accept.pass ? 'PASS' : 'FAIL' ) }` : '' }` : '–';

			} );
			lines.push( `| ${ scene } | ${ cells.join( ' | ' ) } |` );

		}
		lines.push( '' );

	}
	return lines.join( '\n' );

}

// the median of several loads' startups, field by field
function medianStartup( list ) {

	const pick = ( f ) => quantile( list.map( f ).filter( Number.isFinite ), 0.5 );
	const frames = Array.from( { length: 12 }, ( _, i ) => ( {
		interval: pick( ( s ) => s.startup?.frames?.[ i ]?.interval ), wait: pick( ( s ) => s.startup?.frames?.[ i ]?.wait ), done: pick( ( s ) => s.startup?.frames?.[ i ]?.done ),
	} ) );
	return {
		marks: Object.fromEntries( [ 'renderer', 'sky', 'world', 'meshes', 'villagers', 'loop' ].map( ( k ) => [ k, pick( ( s ) => s.marks?.[ k ] ) ] ) ),
		diagnostics: { timings: { total: pick( ( s ) => s.diagnostics?.timings?.total ) } },
		startup: {
			firstFrame: Object.fromEntries( [ 'at', 'js', 'wait', 'pipelines', 'pipelineMs', 'done' ].map( ( k ) => [ k, pick( ( s ) => s.startup?.firstFrame?.[ k ] ) ] ) ),
			frames,
		},
	};

}

function startupLine( s ) {

	const m = s.marks ?? {};
	const f = s.startup?.firstFrame;
	const frames = s.startup?.frames ?? [];
	// frames[ i ].interval: from tick i - 1's start to tick i's
	const next10 = frames.slice( 2, 12 ).reduce( ( a, x ) => a + x.interval, 0 );
	const tickEnd = ( f?.at ?? NaN ) + ( f?.js ?? 0 ) + ( f?.wait ?? 0 );
	return `since navigation: renderer ${ fmt( m.renderer ) } ms, sky lit ${ fmt( m.sky ) }, world ${ fmt( m.world ) } (generation ${ fmt( s.diagnostics?.timings?.total ) } in the worker), ` +
		`meshes ${ fmt( m.meshes ) }, villagers ${ fmt( m.villagers ) }, first tick ${ fmt( f?.at ) }, first frame done on the GPU ${ fmt( f?.done ) }, tenth ${ fmt( frames[ 9 ]?.done ) }. ` +
		`The first tick took ${ fmt( ( f?.js ?? 0 ) + ( f?.wait ?? 0 ) ) } ms (building the materials' shaders; ${ f?.pipelines ?? '?' } pipelines, ${ fmt( f?.pipelineMs ) } ms of it in createRenderPipeline), ` +
		`then the GPU process compiled and ran it for ${ fmt( f?.done - tickEnd ) } ms; the next 10 ticks ${ fmt( next10 ) } ms`;

}

// The opening idle check, for a summary's header: the GPU's other clients' share (see idleCheck;
// runs from before it read the GPU's utilisation), and what kept it busy when contended
function idleLine( gpuIdle ) {

	const what = gpuIdle?.by === 'clients' ? 'The GPU\'s other clients before the run (this run\'s Chrome and WindowServer left out)' : 'GPU utilisation before the run';
	const clients = gpuIdle?.clients?.length ? `: ${ gpuIdle.clients.map( ( c ) => `${ c.name.replace( / \(pid \d+\)/, '' ) } ${ c.percent } %` ).join( ', ' ) }` : '';
	return `${ what } ${ gpuIdle?.idle?.mean ?? '?' } %${ gpuIdle?.contended ? ` (CONTENDED: something else was rendering${ clients })` : '' }`;

}
// a scene's name in a compare's table, marked as a single profile's table marks it when either
// page or load of it was measured contended
const sceneCell = ( scene, r ) => `${ scene }${ r.contended ? ' (contended)' : '' }`;
const contendedNote = ( rows ) => rows.some( ( r ) => r.contended ) ? ' A scene marked (contended) was measured while something else kept the GPU busy (with --contended, or found when the lock came back between scenes): its figures carry that load.' : '';

// page-mode compare and toggle: deltas over the slices or blocks
export function sliceReport( A, B ) {

	const report = {};
	// (a scene lost to a hang between its two pages' results has A's only: it is in the hung list)
	for ( const scene of Object.keys( A.scenes ).filter( ( s ) => B.scenes[ s ] ) ) {

		const a = A.scenes[ scene ].slices, b = B.scenes[ scene ].slices;
		const metric = ( f ) => delta( a.map( f ), b.map( f ) );
		const groups = new Set( [ ...a, ...b ].flatMap( ( s ) => Object.keys( s.groups ) ) );
		report[ scene ] = {
			slices: [ a.length, b.length ], frames: [ A.scenes[ scene ].frames, B.scenes[ scene ].frames ],
			contended: Boolean( A.scenes[ scene ].contended || B.scenes[ scene ].contended ),
			// adaptive slices: the slices the scene took and why it stopped
			...( A.scenes[ scene ].stop ? { stop: A.scenes[ scene ].stop } : {} ),
			gpu: metric( ( s ) => s.gpu ), gpuInterval: metric( ( s ) => s.gpuInterval ),
			median: metric( ( s ) => s.interval ), p95: metric( ( s ) => s.p95 ), js: metric( ( s ) => s.js ),
			// on the display: the share of late frames (intervals longer than the pace) per slice
			...( a.some( ( s ) => s.display ) ? { late: metric( ( s ) => lateShare( s.display ) ), fps: metric( ( s ) => s.display?.rate ), fallback: metric( ( s ) => s.display?.fallback ) } : {} ),
			// each page's render scale over its slices (a dynamic scale settles where its GPU time puts it)
			scale: [ A.scenes[ scene ].renderScale ?? null, B.scenes[ scene ].renderScale ?? null ],
			over25: [ A.scenes[ scene ].over25Count, B.scenes[ scene ].over25Count ],
			// pooled over every slice, for the scene's level
			pooled: { a: { median: A.scenes[ scene ].interval.median, p95: A.scenes[ scene ].interval.p95, gpu: A.scenes[ scene ].gpu.mean }, b: { median: B.scenes[ scene ].interval.median, p95: B.scenes[ scene ].interval.p95, gpu: B.scenes[ scene ].gpu.mean } },
			groups: Object.fromEntries( [ ...groups ].map( ( g ) => [ g, metric( ( s ) => s.groups[ g ] ?? 0 ) ] ).sort( ( x, y ) => Math.abs( y[ 1 ].delta ) - Math.abs( x[ 1 ].delta ) ) ),
			switch: [ A.scenes[ scene ].switch, B.scenes[ scene ].switch ],
		};

	}
	return report;

}

export function sliceMarkdown( meta, reports ) {

	const c = meta.compare;
	const how = meta.mode === 'toggle' ? `in one page: \`${ c.toggle }\` applied every ${ c.block } frames, ${ c.blocks } blocks per scene (A B B A B A A B); GPU figures drop 2 frames after a change, frame intervals ${ c.lag }` :
		`two pages in one browser, ${ c.minSlices < c.slices ? `${ c.minSlices } to ${ c.slices }` : c.slices } slices of ${ c.slice } s per scene (B A A B A B B A), each after the other page stopped and drained and this one ran ${ c.settle } s${ c.front ? ' in front' : '' }` +
		( c.minSlices < c.slices ? ` (adaptive: after each block of 4 from ${ c.minSlices } slices on, a scene stopped once its leading delta's interval cleared zero by ${ c.stopMargin } or was within ± ${ c.stopWidth }, the latter with 4 slices a side)` : '' );
	const lines = [ `# Frame profile ${ meta.mode === 'toggle' ? 'toggle' : 'compare' }: ${ meta.label }`, '',
		`A: ${ c.A }${ c.evalA ? ` (eval ${ c.evalA })` : '' }`, `B: ${ c.B }${ c.evalB ? ` (eval ${ c.evalB })` : '' }`, '',
		`${ meta.viewport.width }x${ meta.viewport.height } CSS, DPR ${ meta.viewport.scale }, quality ${ meta.quality }; render at load ${ meta.renderB && meta.renderB !== meta.render ? `A ${ meta.render ?? '?' }, B ${ meta.renderB }` : meta.render ?? '?' }; ${ how }` +
		`${ meta.display ? `, headed on the real display at its own refresh, ${ meta.motion === 'user' ? 'the camera dragged like a player\'s in each slice' : meta.motion === 'none' ? 'the camera still' : `orbit ${ meta.orbit } deg/s` }` : '' }. ` +
		`Scenes are switched at runtime and warmed ${ meta.warmup } s and until no pipeline compiled for a second. Each cell: A -> B (B - A ± its 95 % interval over the slices); * marks a delta beyond it. ` +
		`B/A follows each delta as a ratio (x0.9: B takes 10 % less). Decide on GPU busy and the passes (GPU time per frame); take frame rates from the run without timestamps. ${ meta.wallSeconds ? `Wall time ${ Math.round( meta.wallSeconds ) } s.` : '' }`, '',
		`${ idleLine( meta.gpuIdle ) }.${ contendedNote( reports.flatMap( ( x ) => Object.values( x.report ) ) ) }`, '' ];
	const cell = ( m ) => m.delta === null ? '–' : `${ fmt( m.a ) } -> ${ fmt( m.b ) } (${ m.delta > 0 ? '+' : '' }${ fmt( m.delta ) } ± ${ fmt( m.ci ) }; ${ ratioText( m.ratio ) })${ m.significant ? ' *' : '' }`;
	for ( const { timestamps, report, strayFrames } of reports ) {

		lines.push( `## ${ timestamps ? 'With GPU timestamps (GPU time per pass)' : 'Without timestamps (the frame rate a player sees)' }`, '' );
		const late = Object.values( report ).some( ( r ) => r.late );
		// each page's render scale over the scene's slices: median (range, changes)
		const scales = ( r ) => r.scale ? `${ scaleText( r.scale[ 0 ] ) } / ${ scaleText( r.scale[ 1 ] ) }` : '–';
		if ( timestamps ) lines.push( '| scene | scale A / B | GPU busy | GPU frame interval | frame interval median | p95 | JS tick | largest pass deltas |', '|---|---|---|---|---|---|---|---|' );
		else lines.push( `| scene | scale A / B | frame interval median | p95 | JS tick |${ late ? ' late frames (share over the pace) | frames over 25 ms A / B | effective fps | share at the fallback |' : '' }`, `|---|---|---|---|---|${ late ? '---|---|---|---|' : '' }` );
		for ( const [ scene, r ] of Object.entries( report ) ) {

			const passes = Object.entries( r.groups ).slice( 0, 3 ).map( ( [ g, m ] ) => `${ g } ${ m.delta > 0 ? '+' : '' }${ fmt( m.delta ) }${ m.significant ? '*' : '' }` ).join( ', ' );
			if ( timestamps ) lines.push( `| ${ sceneCell( scene, r ) } | ${ scales( r ) } | ${ cell( r.gpu ) } | ${ cell( r.gpuInterval ) } | ${ cell( r.median ) } | ${ cell( r.p95 ) } | ${ cell( r.js ) } | ${ passes } |` );
			else lines.push( `| ${ sceneCell( scene, r ) } | ${ scales( r ) } | ${ cell( r.median ) } | ${ cell( r.p95 ) } | ${ cell( r.js ) } |${ late ? ` ${ r.late ? cell( r.late ) : '–' } | ${ r.over25?.join( ' / ' ) ?? '–' } | ${ r.fps ? cell( r.fps ) : '–' } | ${ r.fallback ? cell( r.fallback ) : '–' } |` : '' }` );

		}
		lines.push( '' );
		const stops = Object.entries( report ).filter( ( [ , r ] ) => r.stop );
		if ( stops.length && c.minSlices < c.slices ) lines.push( `Slices per scene: ${ stops.map( ( [ scene, r ] ) => `${ scene } ${ r.stop.slices }${ r.stop.reason === 'max' ? ' (all)' : ` (${ r.stop.metric } ${ r.stop.delta > 0 ? '+' : '' }${ fmt( r.stop.delta ) } ± ${ fmt( r.stop.ci ) }: ${ r.stop.reason === 'clear' ? 'cleared zero' : 'narrow' })` }` ).join( '; ' ) }.`, '' );
		if ( late ) lines.push( 'Late frames: the share of the intervals between the frames the compositor presented (else those the scene rendered) longer than the pace each frame was rendered at (the frame pacer\'s refreshes per frame then, one without it), per slice. Effective fps: rendered frames per second; the fallback\'s share: rendered frames at the pacer\'s slower rate.', '' );
		const compiles = Object.entries( report ).map( ( [ scene, r ] ) => {

			const w = ( x ) => x ? `${ x.pipelines ?? x.warmB?.pipelines ?? 0 } pipelines${ x.pipelineMs ? ` (${ fmt( x.pipelineMs ) } ms JS)` : '' }` : '?';
			return meta.mode === 'toggle' ? `${ scene } ${ fmt( r.switch[ 0 ]?.ms ) } ms, B ${ w( r.switch[ 0 ]?.warmB ) }, A ${ w( r.switch[ 0 ]?.warmA ) }` : `${ scene } A ${ fmt( r.switch[ 0 ]?.ms ) } ms ${ w( r.switch[ 0 ] ) }, B ${ fmt( r.switch[ 1 ]?.ms ) } ms ${ w( r.switch[ 1 ] ) }`;

		} );
		lines.push( `Scene switches and the compiles after them (outside the measured slices): ${ compiles.join( '; ' ) }.`, '' );
		if ( strayFrames && ( strayFrames[ 0 ] || strayFrames[ 1 ] ) ) lines.push( `WARNING: a stopped page drew frames (A ${ strayFrames[ 0 ] }, B ${ strayFrames[ 1 ] }).`, '' );
		else if ( meta.mode !== 'toggle' ) lines.push( 'The stopped page drew no frame during the other\'s slices.', '' );

	}
	return lines.join( '\n' );

}

// --timestamps both: a scene's frame intervals (and frame hitches) from the run without timestamps,
// everything else from the run with them, which keeps its own intervals under `withTimestamps`.
// `contended` is the run without timestamps' (the frames a verdict judges). --timestamps auto: a
// scene the run with timestamps left out keeps the run without them as it is (no GPU times).
export function mergeModes( off, on ) {

	const scenes = {};
	for ( const [ scene, o ] of Object.entries( off.scenes ) ) {

		const r = on.scenes[ scene ];
		scenes[ scene ] = ! r ? o : {
			...r, frames: o.frames, fps: o.fps, interval: o.interval, over16: o.over16, over25: o.over25, over25Count: o.over25Count, hitchThreshold: o.hitchThreshold, hitches: o.hitches,
			js: o.js, jsWall: o.jsWall, submitWait: o.submitWait, waits: o.waits, outsideJs: o.outsideJs, outsideWait: o.outsideWait, contended: o.contended, renderScale: o.renderScale,
			...( o.display ? { display: o.display, displayWithTimestamps: r.display } : {} ),
			withTimestamps: { frames: r.frames, fps: r.fps, interval: r.interval, over16: r.over16, over25: r.over25, over25Count: r.over25Count, hitches: r.hitches, js: r.js, renderScale: r.renderScale, contended: r.contended },
			...( r.raw ? { raw: r.raw, rawWithoutTimestamps: o.raw } : {} ),
		};

	}
	return { scenes, loads: [ ...off.loads.map( ( l ) => ( { ...l, timestamps: false } ) ), ...on.loads.map( ( l ) => ( { ...l, timestamps: true } ) ) ] };

}

export function compareReport( runs ) {

	const report = {};
	// (a scene that hung in one variant's load has no A/B)
	for ( const scene of Object.keys( runs.A[ 0 ]?.scenes ?? {} ).filter( ( s ) => [ ...runs.A, ...runs.B ].every( ( r ) => r.scenes[ s ] ) ) ) {

		const metric = ( f ) => {

			const a = runs.A.map( ( r ) => f( r.scenes[ scene ] ) ), b = runs.B.map( ( r ) => f( r.scenes[ scene ] ) );
			const noise = Math.max( Math.max( ...a ) - Math.min( ...a ), Math.max( ...b ) - Math.min( ...b ) );
			const delta = mean( b ) - mean( a );
			return { a: r2( mean( a ) ), b: r2( mean( b ) ), delta: r2( delta ), ratio: ratio( mean( a ), mean( b ) ), noise: r2( noise ), significant: Math.abs( delta ) > noise };

		};
		const groups = new Set( [ ...runs.A, ...runs.B ].flatMap( ( r ) => Object.keys( r.scenes[ scene ].groups ) ) );
		report[ scene ] = {
			contended: [ ...runs.A, ...runs.B ].some( ( r ) => r.scenes[ scene ].contended ),
			median: metric( ( r ) => r.interval.median ), p95: metric( ( r ) => r.interval.p95 ), p99: metric( ( r ) => r.interval.p99 ),
			gpu: metric( ( r ) => r.gpu.median ), js: metric( ( r ) => r.js.median ),
			groups: Object.fromEntries( [ ...groups ].map( ( g ) => [ g, metric( ( r ) => r.groups[ g ]?.mean ?? 0 ) ] ).sort( ( x, y ) => Math.abs( y[ 1 ].delta ) - Math.abs( x[ 1 ].delta ) ) ),
			// each load's render scale (a dynamic scale settles where its GPU time puts it)
			scale: [ runs.A.map( ( r ) => r.scenes[ scene ].renderScale ?? null ), runs.B.map( ( r ) => r.scenes[ scene ].renderScale ?? null ) ],
		};

	}
	return report;

}

export function compareMarkdown( meta, report ) {

	const lines = [ `# Frame profile compare: ${ meta.label }`, '', `A: ${ meta.compare.A }${ meta.compare.evalA ? ` (eval ${ meta.compare.evalA })` : '' }`, `B: ${ meta.compare.B }${ meta.compare.evalB ? ` (eval ${ meta.compare.evalB })` : '' }`, '',
		`${ meta.viewport.width }x${ meta.viewport.height } CSS, DPR ${ meta.viewport.scale }, quality ${ meta.quality }; A B B A per load; noise = the larger run-to-run spread of A or B; * marks a delta beyond it; B/A follows as a ratio.`, '',
		`${ idleLine( meta.gpuIdle ) }.${ contendedNote( Object.values( report ) ) }`, '',
		'| scene | scale A / B (each load) | median A -> B (delta, noise) | p95 | p99 | GPU busy | JS tick | largest pass deltas |', '|---|---|---|---|---|---|---|---|' ];
	const cell = ( m ) => `${ fmt( m.a ) } -> ${ fmt( m.b ) } (${ m.delta > 0 ? '+' : '' }${ fmt( m.delta ) }, ±${ fmt( m.noise ) }; ${ ratioText( m.ratio ) })${ m.significant ? ' *' : '' }`;
	for ( const [ scene, r ] of Object.entries( report ) ) {

		const passes = Object.entries( r.groups ).slice( 0, 3 ).map( ( [ g, m ] ) => `${ g } ${ m.delta > 0 ? '+' : '' }${ fmt( m.delta ) }${ m.significant ? '*' : '' }` ).join( ', ' );
		const scales = r.scale ? r.scale.map( ( list ) => list.map( scaleText ).join( ', ' ) ).join( ' / ' ) : '–';
		lines.push( `| ${ sceneCell( scene, r ) } | ${ scales } | ${ cell( r.median ) } | ${ cell( r.p95 ) } | ${ cell( r.p99 ) } | ${ cell( r.gpu ) } | ${ cell( r.js ) } | ${ passes } |` );

	}
	return lines.join( '\n' ) + '\n';

}

// after the summary: the lock's releases, a contended stop, a page found paused or pinned (see
// checkState) and the scenes that hung (see guarded)
export function hungMarkdown( meta ) {

	const stopped = meta.spoiled ? `\n## Stopped\n\n${ meta.spoiled.message }. Scenes after it were not measured.\n` : '';
	return stopMarkdown( meta ) + stopped + ( meta.hung?.length ? hungList( meta ) : '' );

}

// a run stopped at a scene's idle check (see holdScene), and the lock's releases between scenes
function stopMarkdown( meta ) {

	const h = meta.holds;
	const lines = [];
	if ( h?.releases ) lines.push( `The exclusive lock went to others' work ${ h.releases } times between scenes (${ h.awaySeconds } s in all, not in the held time): ${ h.taken.map( ( t ) => `before ${ t.scene } ${ t.waitSeconds } s, GPU idle ${ t.idle ?? '?' } %` ).join( '; ' ) }.` );
	const c = meta.contendedStop;
	if ( c ) lines.push( `CONTENDED at ${ c.scene }: the GPU was still ${ c.idle } % busy when the lock came back${ c.clients.length ? ` (${ c.clients.map( ( x ) => `${ x.name } ${ x.percent } %` ).join( ', ' ) })` : '' }; the run stopped there, and the scenes after it were not measured (exit 3).` );
	return lines.length ? `\n## Lock\n\n${ lines.map( ( l ) => `- ${ l }` ).join( '\n' ) }\n` : '';

}

function hungList( meta ) {

	const why = ( h ) => ( h.failed ? h.failed : h.closed ? `its browser closed under it (${ h.closed })` : `no progress for ${ h.seconds } s` ) + ( h.step ? ` at ${ h.step }` : '' ) + '.' +
		( h.pages?.length ? ` ${ pagesText( h.pages ) }` : '' );
	return `\n## Hung or lost scenes\n\n${ meta.hung.map( ( h ) => `- ${ h.scene }${ h.run ? ` (${ h.run })` : '' }: ${ why( h ) } The browser was reopened for the scenes after it.` ).join( '\n' ) }\n` +
		( meta.hung.length >= 2 ? '\nThe second lost scene stopped the run: scenes after it were not measured.\n' : '' );

}

// --report on a run that did not finish (crashed, stopped, or handed back at a budget): its
// scenes.jsonl holds each scene as it finished, meta.json the meta known at its start. The summary
// is rebuilt with the reports a finished run uses; a scene without both variants (or, with
// --timestamps both or auto, without the pass it still needed) is listed and left out. Writes
// summary.md only: no profile.json, so nothing takes it for a finished run.
export async function unfinishedReport( dir ) {

	const read = async ( name ) => existsSync( path.join( dir, name ) ) ? ( await readFile( path.join( dir, name ), 'utf8' ) ).split( '\n' ).filter( Boolean ).map( ( l ) => JSON.parse( l ) ) : null;
	const lines = await read( 'scenes.jsonl' ) ?? [];
	const mode = lines[ 0 ]?.mode;
	// without meta.json (a run from before it, or one that died before the lock): what the lines tell
	const meta = existsSync( path.join( dir, 'meta.json' ) ) ? JSON.parse( await readFile( path.join( dir, 'meta.json' ), 'utf8' ) ) : {
		label: path.basename( path.resolve( dir ) ), url: '?', viewport: { width: '?', height: '?', scale: '?' }, quality: '?', warmup: '?', seconds: '?', orbit: '?',
		mode: mode === 'toggle' ? 'toggle' : mode === 'compare' ? 'page' : mode === 'reload compare' ? 'reload' : mode,
		timestampMode: new Set( lines.map( ( l ) => l.timestamps ) ).size > 1 ? 'both' : lines[ 0 ]?.timestamps === false ? 'off' : 'on',
		...( mode === 'compare' || mode === 'toggle' || mode === 'content' || mode === 'reload compare' ? { compare: { A: '?', B: '?', slices: '?', minSlices: '?', slice: '?', settle: '?', toggle: '?', block: '?', blocks: '?', lag: '?' } } : {} ),
		...( new Set( lines.map( ( l ) => l.scale ?? null ) ).size > 1 || lines[ 0 ]?.scale != null ? { scales: [ ...new Set( lines.map( ( l ) => l.scale ) ) ] } : {} ),
	};
	// the load outside the run, as a finished run marks it after each run of scenes
	const samples = await read( 'load.jsonl' );
	const rows = [];
	const mark = ( runs, label ) => { if ( samples ) rows.push( ...markLoads( runs, label, samples, meta.load?.threshold ?? IDLE_THRESHOLD ) ); };
	const missing = [];
	const group = ( list, key ) => {

		const groups = new Map();
		for ( const l of list ) {

			const k = key( l );
			if ( ! groups.has( k ) ) groups.set( k, [] );
			groups.get( k ).push( l );

		}
		return groups;

	};
	const runOf = ( list ) => ( { scenes: Object.fromEntries( list.map( ( l ) => [ l.scene, l.result ] ) ), loads: [] } );
	let body;
	if ( mode === 'content' ) {

		// each kind's pair, as a finished run reports them (content.mjs)
		const pairs = {};
		for ( const [ kind, list ] of group( lines, ( l ) => l.kind ) ) {

			pairs[ kind ] = [ 'A', 'B' ].map( ( v ) => runOf( list.filter( ( l ) => l.variant === v ) ) );
			for ( const scene of new Set( list.map( ( l ) => l.scene ) ) ) for ( const v of [ 0, 1 ] ) if ( ! pairs[ kind ][ v ].scenes[ scene ] ) missing.push( `${ kind } in ${ scene }: no ${ 'AB'[ v ] }` );

		}
		for ( const [ kind, pair ] of Object.entries( pairs ) ) mark( pair, kind );
		body = contentMarkdown( meta, { reports: contentReports( pairs ) } );

	} else if ( mode === 'compare' || mode === 'toggle' ) {

		// one report per timestamps pass, in the order the run took them
		const passes = group( lines, ( l ) => l.timestamps );
		const reports = [];
		for ( const [ timestamps, list ] of passes ) {

			const pair = [ 'A', 'B' ].map( ( v ) => runOf( list.filter( ( l ) => l.variant === v ) ) );
			mark( pair, meta.timestampMode === 'both' ? `timestamps ${ timestamps ? 'on' : 'off' }` : '' );
			const pass = passes.size > 1 || meta.timestampMode === 'both' ? ` (timestamps ${ timestamps ? 'on' : 'off' })` : '';
			for ( const scene of new Set( list.map( ( l ) => l.scene ) ) ) for ( const v of [ 0, 1 ] ) if ( ! pair[ v ].scenes[ scene ] ) missing.push( `${ scene }: no ${ 'AB'[ v ] }${ pass }` );
			reports.push( { timestamps, report: sliceReport( ...pair ) } );

		}
		if ( meta.timestampMode === 'both' ) for ( const timestamps of [ true, false ] ) if ( ! passes.has( timestamps ) ) missing.push( `every scene: no pass with timestamps ${ timestamps ? 'on' : 'off' }` );
		body = sliceMarkdown( meta, reports );

	} else if ( mode === 'reload compare' ) {

		// one entry per repetition, holding every scene (as the run fills them)
		const runs = { A: [], B: [] };
		for ( const l of lines ) {

			const list = runs[ l.variant ];
			const slot = list.find( ( r ) => ! r.scenes[ l.scene ] );
			if ( slot ) slot.scenes[ l.scene ] = l.result;
			else list.push( runOf( [ l ] ) );
			mark( [ { scenes: { [ l.scene ]: l.result } } ], `variant ${ l.variant }` );

		}
		// compareReport takes a scene that every load of both variants holds
		const report = compareReport( runs.A.length && runs.B.length ? runs : { A: [], B: [] } );
		for ( const scene of new Set( lines.map( ( l ) => l.scene ) ) ) if ( ! report[ scene ] ) missing.push( `${ scene }: not in every load of A and B` );
		body = compareMarkdown( meta, report );

	} else {

		// a profile: one run per render scale and repetition, each from its timestamps passes
		const runs = [];
		const both = meta.timestampMode === 'both' || meta.timestampMode === 'auto';
		for ( const list of group( lines, ( l ) => `${ l.scale ?? '' } ${ l.run ?? '' }` ).values() ) {

			const suffix = list[ 0 ].run ?? '';
			const label = ( timestamps ) => [ suffix.replace( /^-/, '' ), `timestamps ${ timestamps ? 'on' : 'off' }` ].filter( Boolean ).join( ', ' );
			let result;
			if ( both ) {

				const off = runOf( list.filter( ( l ) => ! l.timestamps ) ), on = runOf( list.filter( ( l ) => l.timestamps ) );
				mark( [ off ], label( false ) );
				mark( [ on ], label( true ) );
				// --timestamps both: every scene in both passes; auto: a scene that did not pass also
				// with timestamps
				for ( const scene of Object.keys( off.scenes ) ) {

					const needed = meta.timestampMode === 'both' || ! acceptance( off.scenes[ scene ], meta.accept?.target ).pass;
					if ( needed && ! on.scenes[ scene ] ) {

						missing.push( `${ scene }${ suffix ? ` (${ suffix.replace( /^-/, '' ) })` : '' }: no pass with timestamps` );
						delete off.scenes[ scene ];

					}

				}
				result = mergeModes( off, on );

			} else {

				result = runOf( list );
				mark( [ result ], label( list[ 0 ].timestamps ) );

			}
			result.scale = list[ 0 ].scale ?? null;
			result.render = null;
			if ( meta.accept ) for ( const r of Object.values( result.scenes ) ) r.accept = acceptance( r, meta.accept.target );
			runs.push( result );

		}
		meta.timestamps ??= both ? meta.timestampMode : lines.some( ( l ) => l.timestamps );
		body = markdownProfile( meta, runs.length ? runs : [ newRun() ] );

	}
	meta.load = samples ? { file: 'load.jsonl', threshold: meta.load?.threshold ?? IDLE_THRESHOLD, rows } : { skipped: 'no load.jsonl' };
	const note = `**Unfinished run**: rebuilt by --report from scenes.jsonl (${ lines.length } scenes finished${ existsSync( path.join( dir, 'meta.json' ) ) ? '' : '; no meta.json: what the scenes do not tell is ?' }). ` +
		( missing.length ? `Left out, with a variant or pass missing:\n\n${ missing.map( ( m ) => `- ${ m }` ).join( '\n' ) }` : 'Every scene it holds has all its variants and passes.' );
	const out = path.join( dir, 'summary.md' );
	await writeFile( out, body.replace( '\n\n', `\n\n${ note }\n\n` ) + loadMarkdown( meta ) + hungMarkdown( meta ) );
	console.log( out );

}

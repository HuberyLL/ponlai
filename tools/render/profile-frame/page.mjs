// tools/render/profile-frame.mjs's work in one page: the dynamic scale's log, the page's load and
// helpers, a scene's setup, and its warm-up, scale settle and measured window.

import { sampleGpuUtilisation } from '../../kit/gpu-lock.mjs';
import { reviewUrl } from '../../kit/page-query.mjs';
import { BASELINE_DPR, DETAIL, INSTRUMENTS, DRS_STORE, EXTRA_Q, FRAME_FALLBACK, HOOKS, MOTION, ORBIT, QUALITY, RAW, SCALE_SETTLE, SCENES, SECONDS, VSYNC, WARMUP, WORLD_CACHE } from './options.mjs';
import { state } from './state.mjs';
import { r2 } from './stats.mjs';
import { Abandoned, SceneFailed, baselines, browserGone, pageState } from './guard.mjs';
import { sleep } from './machine.mjs';

// ------------------------------------------------------------------ the scale log (--scale-log)

// The page's dynamic scale now: the controller's clock (s; it stands still while profile-frame
// keeps the page stopped, on builds with the `dynamicClock` hook), the scale, the seconds since its
// last change and what its timers have left (null when none runs): the failed step's bar and the
// contention hold. Null without a dynamic scale.
export function scaleState( page ) {

	return page.evaluate( () => {

		const d = window.__PONLAI__?.dynamicResolution;
		if ( ! d ) return null;
		const clock = d.clock ? d.clock() : performance.now() / 1000;
		const left = ( until ) => until > clock ? until - clock : null;
		return { clock, page: performance.now() / 1000, scale: d.scale, sinceChange: clock - d.lastChange, bar: left( d.bar?.until ?? - Infinity ), contended: left( d.contendedUntil ),
			suspended: window.__PONLAI__.dynamicClock?.suspended ?? null };

	} );

}
// the controller's holds that count from its last change, in seconds (DynamicResolution.ts: HOLD
// between steps down, UP_HOLD before a step up, PROBE for a step up's failure to bar it)
const SCALE_HOLDS = { hold: 1.5, 'up hold': 3, probe: 8 };
// The timers that ran out between two states of one page (its stop and its next start): what the
// other page's slice cost this page's controller while it drew nothing.
export function expired( a, b ) {

	const out = Object.entries( SCALE_HOLDS ).filter( ( [ , s ] ) => a.sinceChange < s && b.sinceChange >= s ).map( ( [ name ] ) => name );
	if ( a.bar !== null && b.bar === null ) out.push( 'bar' );
	if ( a.contended !== null && b.contended === null ) out.push( 'contention hold' );
	return out;

}
// the scale changes since the last read of this page (seconds of the controller's clock)
const scaleRead = new WeakMap();
export async function scaleChanges( page ) {

	const since = scaleRead.get( page ) ?? - 1e9;
	const read = await page.evaluate( ( since ) => {

		const d = window.__PONLAI__?.dynamicResolution;
		if ( ! d ) return null;
		return { clock: d.clock ? d.clock() : performance.now() / 1000, changes: d.changes.filter( ( c ) => c.at > since ) };

	}, since );
	if ( ! read ) return null;
	scaleRead.set( page, read.clock );
	return read.changes;

}
const changeText = ( c ) => `${ c.at.toFixed( 2 ) } ${ c.from ?? '?' }->${ c.scale } ${ c.why }${ Number.isFinite( c.predicted ) ? ` p${ c.predicted.toFixed( 2 ) }` : '' }${ Number.isFinite( c.measured ) ? ` m${ c.measured.toFixed( 2 ) }` : '' }`;
export const scaleLogText = ( changes ) => changes === null ? 'no dynamic scale' : changes.length ? changes.map( changeText ).join( ', ' ) : 'no change';

export function pageUrl( base, q, timestamps ) {

	const url = new URL( base );
	// the url's own options first (the page reads the first of a repeated option), then the
	// scene's; `debug` too, so a build without the profiler still exposes its handles
	// uncapped, the frame pacer would read the work's own intervals as a display's refresh
	url.search = [ url.search.slice( 1 ), HOOKS ? timestamps ? INSTRUMENTS ? 'profile=labels' : 'profile' : 'profile=frames' : '', 'debug', MOTION === 'user' ? 'cameraInput' : '', WORLD_CACHE ? 'worldCache' : 'worldCache=off', `quality=${ QUALITY }`, q, EXTRA_Q, DRS_STORE, FRAME_FALLBACK, state.renderScale ? `dpr=${ state.renderScale }` : BASELINE_DPR ? `dpr=${ BASELINE_DPR }` : '', VSYNC ? '' : 'frameRate=0' ].filter( Boolean ).join( '&' );
	return url.href;

}

export async function load( page, base, q, timestamps ) {

	const url = pageUrl( base, q, timestamps );
	const started = Date.now();
	await page.goto( reviewUrl( url ) );
	await page.waitForFunction( () => window.__PONLAI__ && window.__THREE_GAME_DIAGNOSTICS__?.frame > 30 &&
		document.getElementById( 'loading' )?.classList.contains( 'done' ), null, { timeout: 180000, polling: 250 } );
	const startup = await page.evaluate( () => {

		if ( ! window.__PONLAI_PROFILE__ ) {

			// A build without the profiler: frame intervals only, from a rAF callback of our own (it
			// runs in the same frames as the page's, so it sees the same intervals; it stops with the
			// page's loop).
			let done = [], last = 0;
			const step = ( time ) => {

				const running = window.__profileTools?.loop.running ?? true;
				if ( last && running ) done.push( { id: 0, t: performance.now(), interval: time - last, js: NaN, jsWall: NaN, submitWait: NaN, outsideJs: NaN, gap: NaN, gpu: NaN, gpuInterval: NaN, span: 0, passes: 0, missing: 0, pipelines: 0, pipelineMs: 0, calls: 0, triangles: 0, groups: {} } );
				last = running ? time : 0;
				requestAnimationFrame( step );

			};
			requestAnimationFrame( step );
			window.__PONLAI_PROFILE__ = {
				reset: () => { done = []; }, take: () => done.splice( 0, done.length ), setDetail: () => {}, setRaw: () => {}, pending: () => 0,
				info: () => ( { timestamps: false, profiler: false, lostPasses: 0, failedPasses: {}, readbackMs: [], marks: {}, startup: { frames: [] } } ),
			};

		}
		const info = window.__PONLAI_PROFILE__.info();
		const d = window.__THREE_GAME_DIAGNOSTICS__;
		return { ...info, diagnostics: { canvas: d.canvas, render: d.render, upscaled: d.upscaled, dpr: d.dpr, canvasDpr: d.canvasDpr, quality: d.quality, timings: d.timings, worldTriangles: d.worldTriangles, worldCache: d.worldCache ?? 'unsupported' } };

	} );
	if ( startup.profiler === false ) console.error( `[profile] ${ base } has no ?profile hooks: frame intervals only` );
	const hooks = await page.evaluate( pageHelpers );
	await page.evaluate( ( { detail, raw } ) => {

		window.__PONLAI_PROFILE__.setDetail( detail );
		window.__PONLAI_PROFILE__.setRaw( raw );

	}, { detail: DETAIL, raw: RAW } );
	baselines.set( page, await pageState( page ) );
	return { url, loadMs: Date.now() - started, startup, hooks };

}

// Installed in each page as window.__profileTools: the loop's stop and start, the runtime scene
// switch, the camera views and their motion. Builds without the runtime hooks (establishScene,
// loop) are driven through the handles they do have.
function pageHelpers() {

	const s = window.__PONLAI__;
	const wait = ( ms ) => new Promise( ( resolve ) => setTimeout( resolve, ms ) );
	const animation = s.renderer._animation;
	const loop = s.loop ?? {
		running: true,
		async stop() {

			if ( ! loop.running ) return;
			loop.running = false;
			animation.stop();
			const until = performance.now() + 2000;
			while ( s.sky.busy && performance.now() < until ) await wait( 10 );
			await s.renderer.backend.device.queue.onSubmittedWorkDone();

		},
		start() {

			if ( loop.running ) return;
			loop.running = true;
			animation.start();

		},
	};
	let motion = null;
	const tools = {
		loop,
		// the scene's URL options at runtime: the weather established at once (as weather= loads
		// it: no front, the ground wet in rain), the time preset or hour, the clock from 0
		async establish( q ) {

			const p = new URLSearchParams( q );
			const t0 = performance.now();
			const name = p.get( 'weather' ) ?? undefined, preset = p.get( 'preset' ) ?? undefined;
			const hour = p.has( 'hour' ) ? Number( p.get( 'hour' ) ) : undefined;
			if ( s.establishScene ) {

				await s.establishScene( { weather: name, preset, hour, time: 0 } );

			} else {

				// older builds: the same through their handles, also with one bake
				const w = s.weather;
				if ( name ) {

					w.auto = false;
					w.setWeather( name, 0 );
					w.from = { ...w.destination };
					w.dwell = 0;
					const state = w.state;
					state.wetness = state.rain * 0.8;
					state.showers = state.rain;

				}
				if ( preset ) s.dayCycle.setPreset( preset );
				else if ( hour !== undefined ) s.dayCycle.setHour( hour );
				await s.setTime( 0 );
				// setTime integrated the wind at the previous sky's speed
				s.wind.reset( { speed: s.sky.weather.windSpeed, heading: s.sky.weather.windDirection, time: s.wind.time } );

			}
			return performance.now() - t0;

		},
		place( def ) {

			if ( def.view === 'meadow' ) {

				// a point on the meadow 5.5 m inside the rim, out from the land's centroid (so any land
				// works), the eye 1.6 m up, looking out over the lip and down a little. The heights are
				// the camera's ground (IslandGround.heightAt: the highest point of the island's chunks per
				// 0.5 m cell of the world's lattice, the sea elsewhere), made in the workers from the
				// chunks' meshes: the page's meshes are not read, so a build that draws them simplified
				// takes the same view.
				s.setCameraView( 'island' );
				s.setCameraMode( 'free' );
				const ground = s.controls.ground;
				if ( ground.bounds.isEmpty() ) throw new Error( `${ def.name }: no island ground to place the meadow view on (controls.ground is empty)` );
				const heightAt = ( x, z ) => ground.heightAt( x, z );
				const { x: cx, z: cz } = s.land.centroid, dir = { x: Math.cos( 0.7 ), z: Math.sin( 0.7 ) };
				const top = ( t ) => heightAt( cx + dir.x * t, cz + dir.z * t ) > 1;
				let t = 0;
				while ( ! top( t ) && t < 200 ) t += 0.25;
				if ( ! top( t ) ) throw new Error( `${ def.name }: no land along the meadow direction from the centroid` );
				while ( top( t ) ) t += 0.25;
				const x = cx + dir.x * ( t - 5.5 ), z = cz + dir.z * ( t - 5.5 );
				s.camera.position.set( x, heightAt( x, z ) + 1.6, z );
				s.camera.lookAt( s.camera.position.x + dir.x * 10, s.camera.position.y - 2.2, s.camera.position.z + dir.z * 10 );
				s.camera.fov = 55;
				s.camera.updateProjectionMatrix();

			} else {

				if ( s.cameraSettings.mode !== 'orbit' ) s.setCameraMode( 'orbit' );
				s.setCameraView( def.view );
				if ( def.faceSun ) {

					// orbit to the island's far side from the sun: the view looks into the low sun
					const t = s.controls.target, p = s.camera.position, sun = s.sky.sunDir;
					const dx = p.x - t.x, dz = p.z - t.z, r = Math.hypot( dx, dz ), len = Math.hypot( sun.x, sun.z ) || 1;
					p.x = t.x - sun.x / len * r;
					p.z = t.z - sun.z / len * r;
					s.camera.lookAt( t );
					s.controls.update();

				}

			}

		},
		// the slow orbit of play: about the target, or in place for the sky and meadow views; it
		// waits while the loop is stopped, so two pages see the same views in their slices
		startMotion( def, orbit ) {

			tools.stopMotion();
			let last = performance.now(), on = true;
			const inPlace = def.view === 'sky' || def.view === 'meadow';
			const step = ( now ) => {

				if ( ! on ) return;
				const a = loop.running ? orbit * Math.PI / 180 * Math.min( ( now - last ) / 1000, 0.1 ) : 0;
				last = now;
				const c = Math.cos( a ), si = Math.sin( a );
				if ( inPlace && s.cameraSettings.mode === 'free' ) {

					s.camera.rotateOnWorldAxis( s.camera.up.clone().set( 0, 1, 0 ), a );

				} else {

					const pivot = inPlace ? s.camera.position : s.controls.target;
					const moved = inPlace ? s.controls.target : s.camera.position;
					const x = moved.x - pivot.x, z = moved.z - pivot.z;
					moved.x = pivot.x + x * c - z * si;
					moved.z = pivot.z + x * si + z * c;

				}
				requestAnimationFrame( step );

			};
			requestAnimationFrame( step );
			motion = { stop: () => { on = false; } };

		},
		stopMotion() {

			motion?.stop();
			motion = null;

		},
	};
	window.__profileTools = tools;
	return { establishScene: Boolean( s.establishScene ), loop: Boolean( s.loop ), flags: Boolean( s.flags ) };

}

export async function gpuInfo( page ) {

	return page.evaluate( async () => {

		const a = await navigator.gpu?.requestAdapter( { powerPreference: 'high-performance' } );
		if ( ! a ) return null;
		const { vendor, architecture, device, description } = a.info ?? {};
		return { vendor, architecture, device, description, timestampQuery: a.features.has( 'timestamp-query' ) };

	} );

}

// Sets a scene up: (page modes) its weather, time and clock at runtime, then the camera, the
// ablation and the motion. Returns the switch's time and the page time it was done.
// The page draws no frame meanwhile: a running loop stops for the switch (and its dynamic scale's
// clock with it) and starts again after it, a stopped one stays stopped (--compare starts it).
// Drawn while the switch ran, the frames between the jump's start and the camera's placing showed
// the scene before (its view, under the new light while the sky baked): on the display, the
// screen went back to the previous scene for a moment after the next one began.
export async function prepare( page, scene, evalJs, establish ) {

	return page.evaluate( async ( { def, orbit, evalJs, establish } ) => {

		const T = window.__profileTools, s = window.__PONLAI__;
		T.stopMotion();
		const running = T.loop.running;
		if ( running ) {

			s.dynamicClock?.suspend();
			await T.loop.stop();

		}
		const switchMs = establish ? await T.establish( def.q ) : 0;
		T.place( def );
		if ( evalJs ) ( 0, eval )( `( ( s ) => { ${ evalJs } } )` )( s );
		T.startMotion( def, orbit );
		const t = performance.now();
		if ( running ) {

			s.dynamicClock?.resume();
			T.loop.start();

		}
		return { switchMs, t };

	}, { def: { ...SCENES[ scene ], name: scene }, orbit: MOTION === 'orbit' ? ORBIT : 0, evalJs, establish } ).catch( ( error ) => {

		// a scene that cannot be set up or placed is lost alone (see guarded); a closed browser
		// stays a closed browser
		if ( error instanceof Abandoned || browserGone( error ) ) throw error;
		throw new SceneFailed( `the scene's setup or placement threw: ${ String( error?.message ?? error ).split( '\n' )[ 0 ] }` );

	} );

}

// How long a window's last frames may take to get their GPU timestamps (ms). Uncapped, the page
// runs as far ahead of the GPU as Chrome lets it (about 120 frames: 3.5 s on the island at noon,
// more for slower frames), and a frame is pending until its own read-back returns
// (packages/render/debug/FrameProfiler.ts `settle`), so this only guards against a page that stopped
// answering. A 6 s wait, with the profiler's own 4 s cutoff, left A/B runs without timed frames.
const READBACK_WAIT_MS = 30000;

// Every finished frame of a page, pulled as it arrives (the GPU timestamps read back as many
// frames late as the GPU runs behind) and sorted into measuring windows afterwards by the page's
// own clock.
export class Frames {

	constructor( page ) {

		this.page = page;
		this.all = [];

	}

	async pull() {

		const fresh = await this.page.evaluate( () => window.__PONLAI_PROFILE__.take() );
		for ( const f of fresh ) this.all.push( f );
		return fresh;

	}

	// waits until every frame started before `t1` has its timestamps, then pulls them
	async settle( t1 ) {

		await this.page.waitForFunction( ( t1 ) => window.__PONLAI_PROFILE__.pending( t1 ) === 0, t1, { timeout: READBACK_WAIT_MS, polling: 50 } ).catch( () => {} );
		await this.pull();

	}

	in( t0, t1 ) {

		return this.all.filter( ( f ) => f.t >= t0 && f.t < t1 );

	}

	now() {

		return this.page.evaluate( () => performance.now() );

	}

	// the page's clock origin (ms since the epoch): a window in page time plus it is on the load
	// timeline's clock
	async origin() {

		this.timeOrigin ??= await this.page.evaluate( () => performance.timeOrigin );
		return this.timeOrigin;

	}

}

// Warm-up after a switch: at least `seconds`, then until a second of frames passed without a new
// pipeline (at most 20 s). Reports what compiled: pipelines, their JS time, when the last one was
// created and the longest frame meanwhile.
export async function warm( frames, since, seconds ) {

	const list = Array.isArray( frames ) ? frames : [ frames ];
	const started = Date.now();
	for ( ;; ) {

		await sleep( 250 );
		await Promise.all( list.map( ( f ) => f.pull() ) );
		const elapsed = ( Date.now() - started ) / 1000;
		const quiet = list.every( ( f, i ) => {

			const after = f.all.filter( ( x ) => x.t >= since[ i ] );
			const latest = after.length ? after[ after.length - 1 ].t : - Infinity;
			const compiled = after.filter( ( x ) => x.pipelines > 0 );
			const last = compiled.length ? compiled[ compiled.length - 1 ].t : since[ i ];
			return latest - last >= 1000;

		} );
		if ( elapsed >= 20 || ( elapsed >= seconds && quiet ) ) break;

	}
	return list.map( ( f, i ) => {

		const after = f.all.filter( ( x ) => x.t >= since[ i ] );
		const compiled = after.filter( ( x ) => x.pipelines > 0 );
		return {
			seconds: r2( ( Date.now() - started ) / 1000 ), pipelines: compiled.reduce( ( a, x ) => a + x.pipelines, 0 ), pipelineMs: r2( compiled.reduce( ( a, x ) => a + x.pipelineMs, 0 ) ),
			lastCompileMs: compiled.length ? r2( compiled[ compiled.length - 1 ].t - since[ i ] ) : 0, worstFrameMs: r2( Math.max( 0, ...after.map( ( x ) => x.interval ) ) ),
		};

	} );

}

// Waits until the page's dynamic render scale has held for SCALE_SETTLE seconds; returns the
// seconds waited and the scale it holds (null without a dynamic scale).
export async function settleScale( page ) {

	// (the quiet time counts from the switch at the earliest: the scale may not have moved yet)
	const started = Date.now();
	for ( ;; ) {

		const state = await page.evaluate( () => {

			const d = window.__PONLAI__?.dynamicResolution;
			if ( ! d ) return null;
			// (on the controller's clock, which stands still while --compare keeps the page stopped)
			const last = d.changes.length ? d.changes[ d.changes.length - 1 ].at : - Infinity;
			return { scale: d.scale, quiet: ( d.clock ? d.clock() : performance.now() / 1000 ) - last };

		} );
		const waited = ( Date.now() - started ) / 1000;
		if ( ! state ) return null;
		if ( Math.min( state.quiet, waited ) >= SCALE_SETTLE || waited >= 60 ) return { seconds: r2( waited ), scale: state.scale };
		await sleep( 250 );

	}

}

export async function measure( page, scene ) {

	const def = SCENES[ scene ];
	await page.waitForTimeout( WARMUP * 1000 );
	const t0 = await page.evaluate( ( { change } ) => {

		window.__PONLAI_PROFILE__.reset();
		if ( change ) window.__PONLAI__.setWeather( change.weather, change.seconds );
		return performance.now();

	}, { change: def.change ?? null } );
	// the GPU's utilisation while measuring: near 100 % the scene keeps it saturated
	const [ utilisation ] = await Promise.all( [ sampleGpuUtilisation( Math.max( SECONDS - 0.5, 0.5 ) ), page.waitForTimeout( SECONDS * 1000 ) ] );
	const t1 = await page.evaluate( () => performance.now() );
	// the last frames' timestamps arrive a few frames later
	await page.waitForFunction( ( t1 ) => window.__PONLAI_PROFILE__.pending( t1 ) === 0, t1, { timeout: READBACK_WAIT_MS, polling: 50 } ).catch( () => {} );
	const frames = ( await page.evaluate( () => window.__PONLAI_PROFILE__.take() ) ).filter( ( f ) => f.t >= t0 && f.t < t1 );
	const info = await page.evaluate( () => {

		window.__profileTools.stopMotion();
		const { lostPasses, failedPasses, readbackMs, origin } = { ...window.__PONLAI_PROFILE__.info(), origin: performance.timeOrigin };
		return { lostPasses, failedPasses, readbackMs, origin };

	} );
	const { origin, ...rest } = info;
	return { frames, info: { ...rest, utilisation }, at: [ origin + t0, origin + t1 ] };

}

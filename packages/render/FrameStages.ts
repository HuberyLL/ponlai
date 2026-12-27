// The render pipeline's frame stages: its work in a frame, in the order a frame's tick calls it.
//
// The frame's tick (assemble/SceneFrame.ts) calls each stage once, in the order `FrameStages` lists
// them, with the scene's own work between them (the island's: IslandStages.ts `createIslandFrame`).
// - The order of the statements inside a frame stage, and of the stages, is part of the rendered
//   image and of what a stepped clip reproduces: a statement reads what the ones before it wrote in the same
//   frame (the sky's state, the wind, the scene clock). New per-frame work goes into the stage
//   whose statements it follows, or into the scene's own between two stages.
//
// - The cadences that count wall-clock seconds (the sky's periodic bake, the refracted sun's map)
//   and the hold of a still scene are the stages' own state; a tool that steps the frames restarts
//   or holds them through `restartCadences` and `holdStill`.
// - The shared uniforms the stages write each frame (shared.ts) come as an argument from the frame
//   (assemble/SceneFrame.ts), the object the build installed: this file does not import them.
import * as THREE from 'three/webgpu';
import { duskForce, nightAmbientShare } from './sky/DayCycle.ts';
import { cloudedShare } from './sky/Weather.ts';
import type { Shared } from './shared.ts';
import { TEMPORAL } from './post/Antialiasing.ts';
import { preExposure, PRE_EXPOSURE_PENDING } from './post/PreExposure.ts';
import { updateLeafLight } from './vegetation/LeafLight.ts';
import { prepassScene } from './vegetation/VegetationPrepass.ts';
import { opaquePrepassScene } from './post/OpaquePrepass.ts';
import { PeriodicWork } from './post/DynamicResolution.ts';
import type { TemporalFrame } from './post/TemporalRest.ts';
import type { SettleFrame } from './post/Settled.ts';
import type { HazeFrame } from './weather/HazeInputs.ts';
import type { RenderParts } from './RenderStages.ts';

/** What only the app knows. Each is read in the frame, at the stage named with it. */
export interface FrameHost {
	/** the app's switches for the rain and the wet surfaces (`advanceWeatherAndSea`) */
	weatherEffects: { readonly rain: boolean; readonly wetness: boolean };
	/** whether the exposure follows the sky's grade (`advanceWeatherAndSea`) */
	environmentLook: { readonly exposure: boolean };
	/** the paced frame's interval (ms): the temporal resolve's nominal frame time (`draw`) */
	interval(): number;
	/** adds the app's own reasons the frame will still change without a change of its key, for the
	 * settled signal (`draw`; debug pages) */
	pending( reasons: string[] ): void;
	/** whether the canvas shows, with nothing of the page's over it (`draw`; debug pages) */
	shown(): boolean;
}

export interface FrameStages {
	/** True while the frame must not be drawn and no clock may move: an explicit bake of the sky is
	 * in flight (`bakeExplicitly`), or a retune just started one (`retuneSky`). */
	held(): boolean;
	/** The scene clock by `dt` (s), unless it is paused. */
	advanceClock( dt: number ): void;
	/**
	 * The day clock by `clockDt` (s) and the weather with it; `hour`, when given, then sets the
	 * hour the sky shows, for a host whose own clock keeps it.
	 */
	advanceDay( clockDt: number, hour: ( () => number ) | null ): void;
	/** The sky at the day's and the weather's state, the lighting it publishes and the ambient
	 * grade; `environmentDt` (s) is the wall clock's step, which the sky's cross-fades follow.
	 * Returns the night ambient's share. */
	trackSky( environmentDt: number ): number;
	/** The local lights at `lights` (their strength, 0..1) and what the leaves pass on of the key. */
	lightNight( lights: number, nightAmbient: number ): void;
	/** The haze, the wind, the lightning, the clouds, the rain, the exposure's grade, the sky's
	 * periodic bake, the sun's maps and the sea. `dt` is the scene clock's step (s) before the pause. */
	advanceWeatherAndSea( dt: number, environmentDt: number ): void;
	relight(): void;
	/** Draws the frame. `rawDt` is the wall clock's step (s), `dt` the scene clock's before the pause. */
	draw( rawDt: number, dt: number ): void;
	/** The periodic work in the frame just drawn (PeriodicWork bits), for a dynamic render scale:
	 * asked once a frame, after `draw`. */
	periodicWork(): number;
	submit(): void;
	/** Restarts what counts frames or wall-clock seconds since the load, as after a seek: the
	 * clouds' trace slot, the sky's periodic bake and the refracted sun's map. */
	restartCadences(): void;
	/** Holds the scene still for the frames that follow (both clocks paused, a sky transition
	 * allowed to rest). Returns the release, which puts the clocks and the cadences back as they were. */
	holdStill(): () => void;
}

export function createFrameStages( render: RenderParts, host: FrameHost, shared: Shared ): FrameStages {

	const { DEBUG, renderer, submitBatch, scene, waterScene, rainScene, camera, sky, dayCycle, weather, wind, lighting, applyEnvironmentFill, sun, sunShadow, shadowDirection, prepareHaze, prepareSkyState, publishLighting, retuneSky, fft, waveMaps, pipeline, shoreWaves, ambientRelight, ambientGrade, refractedSun, stormSea } = render;
	const S = pipeline.settings;
	render.shadowElapsed = 0;
	// The temporal resolve's per-frame inputs (post/TemporalRest.ts): `signature`, what besides the
	// camera, the clock and the sizes keys a paused scene's rest (a forced strike: a review sets
	// one while paused, and the rest starts over for it); `stable`, whether the frame may rest (not
	// while a sky bake is in flight or a sky transition runs, unless the frame is held still: see
	// `holding`).
	let strikeKey = 'null', strikeVersion = 0;
	// set while the scene is held still for the rest to converge (nothing advances, a transition included)
	let holding = false;
	function strikeSignature(): number {

		const forced = JSON.stringify( ( sky.lightning as unknown as { forced: unknown } ).forced ?? null );
		if ( forced !== strikeKey ) {

			strikeKey = forced;
			strikeVersion ++;

		}
		return strikeVersion;

	}
	const restStable = () => ! sky.busy && ( ! sky.transitioning || holding );
	function temporalFrame( step: number ): TemporalFrame | undefined {

		if ( ! pipeline.resolver ) return undefined;
		// The temporal rest starts once the haze's has ended, so it averages frames of the finished
		// haze.
		return { signature: [ strikeSignature() ], stable: restStable() && ! pipeline.air.pending, step, interval: host.interval() };

	}
	// The haze's rest (weather/VolumetricHaze.ts) also keys on the sun maps' redraw counts: a
	// redraw changes its shadow without changing the key.
	function hazeFrame(): HazeFrame {

		return { time: render.simTime, signature: [ strikeSignature(), sunShadow.draws, refractedSun.draws ], stable: restStable() };

	}
	// The settled signal's inputs (post/Settled.ts; debug builds).
	function settleFrame( bakeDue: boolean ): SettleFrame | undefined {

		if ( ! DEBUG ) return undefined;
		const pending: string[] = [];
		if ( bakeDue ) pending.push( 'sky bake due' );
		if ( sky.readbacks > 0 ) pending.push( 'sky irradiance' );
		if ( refractedSun.pending ) pending.push( 'refracted sun' );
		host.pending( pending );
		if ( sunShadow.pending ) pending.push( 'sun shadow' );
		if ( pipeline.air.pending ) pending.push( 'haze rest' );
		if ( pipeline.exposurePending ) pending.push( 'exposure' );
		if ( preExposure.pending ) pending.push( PRE_EXPOSURE_PENDING );
		if ( ! ambientRelight.ready ) pending.push( 'ambient relight' );
		if ( render.ambient.fading ) pending.push( 'ambient fade' );
		if ( render.campfires.pending ) pending.push( 'campfire asset' );
		return { signature: [ strikeSignature(), sunShadow.draws, refractedSun.draws ], stable: restStable(), pending, shown: host.shown() };

	}
	// whether a periodic bake of the sky waits for its interval
	let bakeDue = false;
	// The periodic work in a frame (PeriodicWork bits): its frames stay out of the dynamic scale's
	// quantiles. A periodic sky bake runs its slices in the ticks while the sky is busy, from the one
	// that starts it to the one that publishes it.
	let skyWasBusy = false;
	const periodicCounts = { sunShadow: 0, refractedSun: 0 };

	return {

		// `retuneSky` starts a bake
		held: () => render.jumpsInFlight > 0 || retuneSky(),

		advanceClock( dt ) {

			if ( ! render.paused ) render.simTime += dt;

		},

		advanceDay( clockDt, hour ) {

			dayCycle.advance( clockDt );
			if ( hour ) dayCycle.setHour( hour() );
			weather.update( render.paused ? 0 : clockDt );

		},

		trackSky( environmentDt ) {

			renderer.info.reset();
			// Sun, moon, key light and grade follow the clock every frame; only the baked reflection,
			// environment and cloud products cross-fade between bakes.
			sky.track( render.manualSun ? null : dayCycle.snapshot(), weather.state, render.cloudOverride, weather.skyMix );
			sky.advance( environmentDt );
			publishLighting();
			ambientGrade.update( sky.elevation, weather.skyMix, sky.rising, sky.moonElevation, sky.moonKeyShare );
			shared.clouded.value = cloudedShare( weather.skyMix );
			// the leaves' night key and the sward's go by the night ambient's share, the local
			// lights by a share of the scene's own (`lightNight`)
			return nightAmbientShare( sky.dayWindows, sky.elevation, sky.rising, shared.clouded.value );

		},

		lightNight( lights, nightAmbient ) {

			// before the local lights, whose fires read the moment in the loop
			render.campfires.update( render.simTime, camera, sky.grade.exposure );
			render.localLights.update( duskForce( 'localLights', lights ) );
			// the bounce of the lamps' light, which the ambient probes baked
			render.ambient.lampScale.value = render.localLights.scale;
			updateLeafLight( sky.elevation, duskForce( 'nightAmbient', nightAmbient ), shared.clouded.value );

		},

		advanceWeatherAndSea( dt, environmentDt ) {

			prepareHaze( weather.state );
			pipeline.air.keyDir.value.copy( sky.keyDir );
			pipeline.air.keyColor.value.copy( sky.keyColor ).multiplyScalar( 1 - THREE.MathUtils.smoothstep( sky.clouds.coverage.value, 0.7, 0.97 ) );
			pipeline.flare.setSun( sky.sunDir, sky.sunColor );
			pipeline.flare.setMoon( sky.moonDir, sky.keyColor, sky.keyIsMoon );
			wind.update( render.paused ? 0 : dt, weather.state.windSpeed, weather.state.windDirection, weather.state.gustiness );
			render.ambient.advance( render.paused ? 0 : dt );
			// Lightning follows the scene clock, so a paused frame holds its strike; it lights the
			// clouds' march below, so it goes first. The size is the scene's render size: the
			// canvas is larger while the frame is upscaled.
			sky.lightning.update( render.simTime, weather.state.storm, camera, pipeline.height, sky.clouds );
			sky.updateClouds( camera, pipeline.width, pipeline.height, shared.wind.direction.value, render.simTime );
			shared.rain.value = host.weatherEffects.rain ? sky.weather.rain : 0;
			shared.storm.value = weather.state.storm;
			// A strike lights the scene for an instant through the sky's fill: the lit cloud deck
			// adds its radiance to the sky's, so a flash that barely shows by day floods a dark
			// night.
			const skyLuma = sky.skyIrradiance.r * 0.2126 + sky.skyIrradiance.g * 0.7152 + sky.skyIrradiance.b * 0.0722;
			const strikeFill = lighting.skyFill * Math.min( 1 + sky.lightning.fill / Math.max( skyLuma, 1e-5 ), 60 );
			applyEnvironmentFill( strikeFill );
			shared.skyFill.value = strikeFill;
			shared.skyIrradiance.value.set( sky.skyIrradiance.r, sky.skyIrradiance.g, sky.skyIrradiance.b ).multiplyScalar( strikeFill );
			// the app's own wetness, in the game too (soaking and drying on the day clock)
			shared.wetness.value = host.weatherEffects.wetness ? weather.state.wetness : 0;
			fft.setWind( wind.speed, wind.heading );
			render.rain!.uniforms.rain.value = shared.rain.value;
			render.rain!.uniforms.wind.value.copy( shared.wind.velocity.value );
			render.rain!.uniforms.waterLevel.value = shared.waterLevel.value;
			render.rain!.update( renderer, camera, render.simTime, shared.wind.displacement.value, pipeline.height );
			if ( ! render.manualSun && host.environmentLook.exposure ) {

				S.exposure = sky.grade.exposure;
				S.night = sky.grade.night;
				S.exposureNight = sky.grade.exposureNight;

			}
			const skyMix = weather.skyMix;
			for ( let i = 0; i < skyMix.length; i ++ ) S.skyMix[ i ] = skyMix[ i ];
			render.skyElapsed += environmentDt;
			const skyInterval = render.runtimeQuality.skyUpdateInterval;
			const ws = weather.state;
			const weatherSignature = `${ render.cloudOverride ?? ws.coverage },${ ws.density },${ ws.directVisibility },${ ws.ambientGain },${ ws.daySky },${ ws.daySkyExponent },${ ws.haze }`;
			if ( ! sky.busy && render.skyElapsed >= skyInterval &&
				( render.simTime !== render.lastSkyTime || weatherSignature !== render.lastWeatherSignature || ( ! render.manualSun && dayCycle.hour !== render.lastSkyHour ) ) ) {

				render.skyElapsed = 0;
				render.lastSkyTime = render.simTime;
				render.lastSkyHour = dayCycle.hour;
				prepareSkyState();
				void sky.update( skyInterval ).catch( ( error: unknown ) => console.error( error ) );

			}
			// the settled signal waits for it too
			bakeDue = ! sky.busy && ( render.simTime !== render.lastSkyTime || weatherSignature !== render.lastWeatherSignature || ( ! render.manualSun && dayCycle.hour !== render.lastSkyHour ) );
			// The sun's map steps with the key light and cross-fades between steps, so its shadows move
			// smoothly without re-rasterising sub-texel casters every frame; it is drawn along the lifted
			// key. The underwater map keeps the quality cadence.
			sunShadow.update( renderer, scene, camera, shadowDirection );
			render.shadowElapsed += environmentDt;
			if ( render.shadowElapsed >= render.runtimeQuality.refractedSun.interval && refractedSun.update() ) render.shadowElapsed = 0;
			shared.time.value = render.simTime;
			fft.update( render.paused ? 0 : dt, render.simTime );
			stormSea.update( render.simTime, weather.state.storm, camera );
			shoreWaves.update( fft, render.simTime );
			// Whitewater is disabled in this scene; leave its history idle. The caustics are drawn
			// only while the sun is the key and gives light, and when the sea's time or the key
			// moved.
			waveMaps.prepare( camera, sky.keyDir, ! sky.keyIsMoon && Math.max( shared.sunColor.value.x, shared.sunColor.value.y, shared.sunColor.value.z ) > 0, render.simTime, fft.spectrumRevision );
			shared.swimmerShadows.fit( camera, shared.waterLevel.value, shared.sunDir.value );

		},

		relight() {

			ambientRelight.update();

		},

		draw( _rawDt, dt ) {

			// the temporal modes draw the storm's spray with the rain, in the overlay pass
			const spray = stormSea.spray.mesh.visible;
			const overlay = render.rain!.mesh.visible || ( TEMPORAL && spray ) || render.campfires.visible;
			pipeline.render( { scene, prepassScene, opaquePrepassScene, waterScene, rainScene: overlay ? rainScene : undefined, overlay, camera, water: render.water!, sun, keyDirection: shadowDirection, time: render.simTime, temporal: temporalFrame( render.paused ? 0 : dt ), settle: settleFrame( bakeDue ), haze: hazeFrame(), focusTarget: render.focusTarget?.(), lensOpening: render.lensOpening?.(), shutter: render.shutter?.(), turnedFrom: render.turnedFrom?.() } );

		},

		periodicWork() {

			let heavy = 0;
			if ( sky.busy || skyWasBusy ) heavy |= PeriodicWork.skyBake;
			skyWasBusy = sky.busy;
			if ( sunShadow.draws !== periodicCounts.sunShadow ) heavy |= PeriodicWork.sunShadow;
			if ( refractedSun.draws !== periodicCounts.refractedSun ) heavy |= PeriodicWork.refractedSun;
			periodicCounts.sunShadow = sunShadow.draws;
			periodicCounts.refractedSun = refractedSun.draws;
			return heavy;

		},

		submit() {

			submitBatch.flush();

		},

		restartCadences() {

			( sky.clouds as unknown as { frame: number } ).frame = 0;
			render.skyElapsed = 0;
			render.shadowElapsed = 0;

		},

		holdStill() {

			const was = { paused: render.paused, day: dayCycle.paused, skyElapsed: render.skyElapsed, shadowElapsed: render.shadowElapsed };
			render.paused = true;
			dayCycle.paused = true;
			holding = true;
			return () => {

				holding = false;
				render.paused = was.paused;
				dayCycle.paused = was.day;
				render.skyElapsed = was.skyElapsed;
				render.shadowElapsed = was.shadowElapsed;

			};

		},

	};

}

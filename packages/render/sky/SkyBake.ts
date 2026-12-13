/*!
 * Portions adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater).
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import * as THREE from 'three/webgpu';
import { cubeTexture, vec4, mix, uniform, positionWorldDirection, pmremTexture } from 'three/tsl';
import { SCENE_RADIANCE_SCALE } from '../lighting/Radiometry.ts';
import { storePress } from '../post/PreExposure.ts';
import type { WeatherState } from './Weather.ts';
import { luma } from '../look/SkyLook.ts';
import type { Sky, SkyEndpoint } from './Sky.ts';
import type { FaceDraw } from './Prefilter.ts';
import { HAZE_PROBE, HAZE_SEEN, HAZE_SOURCE } from './SkyDome.ts';

// The sky's bakes: reflection panorama, environment and irradiance, spread over frames.
//
// The sky's bakes (Sky.ts, whose header says what they hold), each a function of the sky; a name in
// backticks with no file is this file's or Sky.ts's.
//
// Only the reflection panorama, environment and irradiance cross-fade between bakes. A periodic
// bake on a running clock spreads over its fade's length (the bake interval), as engines time-slice
// a probe's refresh, so every frame takes about the same share of the sky's work: a frame runs the
// steps whose share of the bake's cost (`Slice.cost`) the time since the bake began (the
// cross-fade's clock, the wall clock's step) has reached. Its steps: the cloud layer, the haze's
// tables (SkyDome.ts `HAZE_TABLE`), the panoramas, the source's harmonics, then the environment's
// PMREM conversion and its levels' filters one face (one render pass) a step. The panoramas read
// the haze from the tables: marched toward each pixel, a panorama's draw took about 1.4 ms on high
// whatever its size, so no step of it was small. The bake writes the endpoint and the environment
// atlas the fade under way leaves free (Sky.ts ENVIRONMENT_ATLASES), so it runs while the bake
// before it fades in, and it shows (with the same products as a whole bake) once that fade has
// ended, about one interval after it began. Explicit bakes (presets, seeks, weather jumps, the
// first bake) and any bake while the scene clock is paused run whole, so paused frames stay exact. A paused page keeps its last explicit bake's products, and
// every explicit bake (the load's, a scene jump's, a seek's, a retune's) starts from the state
// before a fresh load's first bake, the clouds set to the scene clock (`reset`), so each makes the ones
// a fresh load of its scene makes. A bake waits for the warm-up's
// pipelines (`warm`) before it draws: three r187 skips a draw whose pipeline an asynchronous
// compile is still creating, so a bake drawn meanwhile left its products empty (the irradiance
// probe at 0: no sky light, and the exposure about five stops off at noon), and a paused page,
// which bakes no more, kept them. The environment's prefilter is our own (Prefilter.ts), so a
// spread bake runs its steps one face at a time.

// what a panorama that lends the land no light takes for its tint (`bakeLandTint`)
const NEUTRAL_TINT = new THREE.Vector4( 1, 1, 1, 0 );

// One bake: its endpoint, whether it is explicit (reads its irradiance back and shows at once),
// and the environment atlas it refreshes (null: it keeps the one shown).
interface Bake {
	version: number;
	readback: boolean;
	transitionSeconds: number;
	next: number;
	state: SkyEndpoint;
	environment: number | null;
}

// A step of a periodic bake spread over frames; `cost`, its GPU time in tenths of a millisecond on
// high at about the measured rate (the steps' sum paces the bake: `runSlices`).
export interface Slice {
	cost: number;
	run: () => void;
}

// The steps' costs (`Slice.cost`, tenths of a millisecond on high): a table of the haze (about 0.4
// ms), a panorama read from it and the probe's with its integrals (about 0.02 ms), the cloud layer,
// the source's harmonics, a face of the PMREM's conversion and of its filter (a face of a cube took
// 0.01 to 0.6 ms, the sharp levels the most), and the publication (it draws the displayed PMREM).
const COST = { hazeTable: 4, panorama: 1, probe: 1, clouds: 1, harmonics: 1, convertFace: 1, face: 3, publish: 3 };

// A periodic bake whose frames stop coming (a stopped loop, a hidden page) completes after this
// long, so it never holds the sky busy.
const SLICE_TIMEOUT_MS = 250;

export async function bake( sky: Sky, transitionSeconds: number ): Promise<void> {

	// eslint-disable-next-line ponlai/scene-clock -- the bake's time, a readout
	const started = performance.now();
	const version = ++ sky.bakeVersion;
	const readback = transitionSeconds === 0 || ! sky.initialized;
	const weather = sky.weatherState ? { ...sky.weatherState } : null;
	await sky.renderer.init();
	// the warm-up's pipelines first: r187 skips a draw whose pipeline is still being created
	// (see the header)
	await sky.warmed;
	if ( ! sky.clouds.ready ) await sky.clouds.init( sky.renderer );
	await sky.night.load();
	if ( ! sky.night.ready ) await sky.night.init();
	// An explicit jump (preset, seek, weather change) refreshes the whole cloud map now.
	if ( readback ) {

		sky.clouds.invalidate();
		sky.clouds.update( sky.renderer, sky.viewCamera, sky.viewWidth, sky.viewHeight, sky.cloudTime );

	}
	const bake = beginBake( sky, version, readback, transitionSeconds, weather );
	renderPanoramas( sky, bake );
	const r = sky.renderer;
	if ( readback ) {

		const W = sky.small.width, H = sky.small.height;
		const px = await r.readRenderTargetPixelsAsync( sky.small, 0, 0, W, H ) as Float32Array;
		const E = [ 0, 0, 0 ];
		const dOmegaLon = 2 * Math.PI / W, dTh = Math.PI / H;
		for ( let k = 0; k < W * H; k ++ ) {

			const sinTh = px[ k * 4 + 3 ];
			if ( sinTh <= 0 ) continue;
			const dOmega = dOmegaLon * dTh * Math.sqrt( Math.max( 0, 1 - sinTh * sinTh ) );
			for ( let c = 0; c < 3; c ++ ) E[ c ] += px[ k * 4 + c ] * sinTh * dOmega;

		}
		bake.state.irradiance.setRGB( E[ 0 ] / Math.PI, E[ 1 ] / Math.PI, E[ 2 ] / Math.PI );
		sky.landSea( bake.state, version, await r.readRenderTargetPixelsAsync( bake.state.deckIrradianceMap, 0, 0, 1, 1 ) as Float32Array );

	} else sky.readIrradiance( bake.state, version );
	if ( bake.environment !== null ) filterEnvironment( sky, bake.environment );
	if ( ! sky.initialized ) {

		// The first bake fills the first two atlases from the same source (the third waits for a
		// periodic bake).
		sky.front = bake.next;
		filterEnvironment( sky, 1 );

	}
	publishBake( sky, bake );
	// eslint-disable-next-line ponlai/scene-clock -- the bake's time, a readout
	sky.lastBakeMs = performance.now() - started;

}

// Pick the endpoint a bake writes and capture the state it bakes: the live state from
// track() (the atmosphere LUT, key light, clouds and stars already describe this frame's sun
// and moon) and the weather it was requested with.
export function beginBake( sky: Sky, version: number, readback: boolean, transitionSeconds: number, weather: WeatherState | null ): Bake {

	const illuminance = sky.sunIlluminance * SCENE_RADIANCE_SCALE;
	// the endpoint no fade shows (`ENVIRONMENT_ATLASES`)
	const next = sky.initialized ? free( sky.endpoints.length, [ sky.front, sky.destination ] ) : 0;
	const state = sky.endpoints[ next ];
	state.version = version;
	// the weather's sky light; its day sky (`daySky`, from track) is on the sun's light alone: the
	// deck's irradiance takes it through the sky and the clouds, the sun's direct light on the
	// level water here (`sea.sun`), while the body's colour, its knee and the night's share keep
	// the weather's gain alone, so below the knee the body follows the day sky and at night it is
	// as it was
	const ambientGain = weather?.ambientGain ?? 1;
	sky.ambientGain.value = ambientGain;
	// the distant sea's body (`look.seaKnee`): the body is written as it stood before it followed the
	// light, the colour times the illuminance times the gain, so a body at the knee is that value
	const sea = state.sea;
	sea.body.copy( sky.seaColor ).multiplyScalar( illuminance ).multiplyScalar( ambientGain );
	sea.night.copy( sky.displayNightAmbient.value ).multiplyScalar( ambientGain );
	sea.sun = luma( sky.sunColor ) * Math.max( sky.sunDir.y, 0 ) / Math.PI * ambientGain * sky.daySky;
	sea.knee = sky.look.seaKnee() * illuminance * ambientGain;
	sky.seaBody.value.copy( sea.body );
	sky.seaNight.value.copy( sea.night );
	sky.seaSun.value = sea.sun;
	sky.seaKnee.value = sea.knee;
	// The environment refreshes on explicit bakes and on every environmentEvery-th periodic one,
	// into an atlas the displayed environment neither shows nor fades from or to.
	let environment: number | null = 0;
	if ( sky.initialized ) {

		const refresh = readback || ++ sky.bakesSinceEnvironment >= sky.environmentEvery;
		environment = refresh ? free( sky.environments.length, [ sky.environmentFront, ...sky.environmentPair ] ) : null;

	}
	if ( environment !== null ) sky.bakesSinceEnvironment = 0;
	return { version, readback, transitionSeconds, next, state, environment };

}

// The first of `count` slots not in `taken`.
function free( count: number, taken: readonly number[] ): number {

	for ( let i = 0; i < count; i ++ ) if ( ! taken.includes( i ) ) return i;
	throw new Error( 'Sky: no endpoint free for a bake' );

}

// The cloud layer, the panoramas (seen, the environment's source, irradiance probe) and the
// irradiance integral, whole.
export function renderPanoramas( sky: Sky, bake: Bake ): void {

	for ( const step of panoramaSteps( sky, bake ) ) step.run();

}

// The draws of renderPanoramas as steps, in its order: the cloud layer and the deck's irradiance;
// the haze's tables; each panorama, the two large ones (seen, the environment's source); the
// irradiance probe's panorama with its integrals; the environment source's harmonics. A bake that
// keeps the environment shown draws no source: only the environment's filter and the harmonics
// read it. Each step sets the uniforms its draws read and restores the renderer's target, so the
// steps of a periodic bake can run in separate frames.
function panoramaSteps( sky: Sky, bake: Bake ): Slice[] {

	const { state } = bake;
	// The bake's powers of two, the layer's and the panoramas' at this moment (trackClouds, see
	// the stores above): the layer is written and read within the bake, the panoramas keep
	// theirs with them.
	const layer = sky.layerStops, stops = sky.panoramaStops;
	sky.layerStore.value = 2 ** layer * storePress.store.value;
	sky.layerRead.value = 2 ** - layer * storePress.read.value;
	state.stops = stops;
	if ( ! sky.initialized ) sky.endpoints[ 1 ].stops = stops;
	sky.sourceStops = stops;
	const atlases = sky.initialized ? bake.environment !== null ? [ bake.environment ] : [] : [ 0, 1 ];
	for ( const atlas of atlases ) sky.environmentStops[ atlas ] = stops;
	const r = sky.renderer;
	const step = ( cost: number, work: () => void ): Slice => ( { cost, run: () => {

		const previous = r.getRenderTarget();
		try {

			work();

		} finally {

			r.setRenderTarget( previous );

		}

	} } );
	const steps = [ step( COST.clouds, () => {

		r.setRenderTarget( state.clouds );
		sky.upperQuad.render( r );
		sky.cloudLayer.value = state.clouds.texture;
		// the sky's light without its haze, which the panoramas' haze takes under a deck
		// (VolumetricHaze.ts `openSky`)
		for ( const deck of sky.initialized ? [ state.deckIrradianceMap ] : [ state.deckIrradianceMap, sky.endpoints[ 1 ].deckIrradianceMap ] ) {

			r.setRenderTarget( deck );
			sky.deckIrradianceQuad.render( r );

		}
		sky.bakeDeckIrradiance.value = state.deckIrradianceMap.texture;

	} ) ];
	// The haze's tables the panoramas read (Sky.ts `hazeTables`), from this bake's deck light: the
	// seen panorama's and the probe's always, the environment's source's when it is drawn.
	const tables = [ HAZE_SEEN, ...atlases.length > 0 ? [ HAZE_SOURCE ] : [], HAZE_PROBE ];
	for ( const k of tables ) {

		const quad = k === HAZE_SOURCE ? sky.landHazeTableQuad : sky.hazeTableQuad;
		if ( quad ) steps.push( step( COST.hazeTable, () => {

			sky.bakeKeyFloor.value = k === HAZE_SEEN ? 1 : 0;
			sky.hazeTableStore.value = 2 ** stops * storePress.store.value;
			r.setRenderTarget( sky.hazeTables[ k ] );
			quad.render( r );

		} ) );

	}
	// The uniforms of the panorama `rt`'s draw.
	const panoramaUniforms = ( rt: THREE.RenderTarget ) => {

		sky.irradiancePass.value = rt === sky.small ? 1 : 0;
		sky.bakeStore.value = rt === sky.small ? 1 : 2 ** stops * storePress.store.value;
		// Only the environment's source takes the island's light after sunset (`look.landSky`).
		const lends = rt === sky.reflectionSource;
		sky.bakeLandTint.value.copy( lends ? sky.landTint.value : NEUTRAL_TINT );
		sky.bakeLandGain.value = lends ? sky.landGain.value : 1;
		sky.bakeHaze.value = lends || rt === sky.small ? 1 : 0;
		sky.bakeGlow.value = lends || rt === sky.small ? 0 : 1;
		const table = sky.hazeTables[ lends ? HAZE_SOURCE : rt === sky.small ? HAZE_PROBE : HAZE_SEEN ];
		sky.bakeHazeTable.value = table.textures[ 0 ];
		sky.bakeHazeTransmittance.value = table.textures[ 1 ];
		sky.hazeTableRead.value = 2 ** - stops * storePress.read.value;
		return lends ? sky.landQuad : sky.quad;

	};
	// Both samplers must have distinct textures at the first material compilation:
	// Three deduplicates texture uniforms by UUID, even for separate TextureNodes.
	const large = sky.initialized ? [ state.equirect, ...atlases.length > 0 ? [ sky.reflectionSource ] : [] ] :
		[ state.equirect, sky.endpoints[ 1 ].equirect, sky.reflectionSource ];
	for ( const rt of large ) steps.push( step( COST.panorama, () => {

		const quad = panoramaUniforms( rt );
		r.setRenderTarget( rt );
		quad.render( r );

	} ) );
	steps.push( step( COST.probe, () => {

		const quad = panoramaUniforms( sky.small );
		r.setRenderTarget( sky.small );
		quad.render( r );
		for ( const irradiance of sky.initialized ? [ state.irradianceMap ] : [ state.irradianceMap, sky.endpoints[ 1 ].irradianceMap ] ) {

			r.setRenderTarget( irradiance );
			sky.irradianceQuad.render( r );

		}
		// (after the probe's panorama, so the bake's uniforms are the probe's)
		for ( const irradiance of sky.initialized ? [ state.clearIrradianceMap ] : [ state.clearIrradianceMap, sky.endpoints[ 1 ].clearIrradianceMap ] ) {

			r.setRenderTarget( irradiance );
			sky.clearIrradianceQuad.render( r );

		}

	} ) );
	steps.push( { cost: COST.harmonics, run: () => sky.onEnvironmentSource?.( sky.reflectionSource.texture, atlases, 2 ** - stops * storePress.read.value ) } );
	return steps;

}

// The environment of the source in atlas `index`, whole.
export function filterEnvironment( sky: Sky, index: number ): void {

	sky.environments[ index ] = sky.prefilter.run( sky.reflectionSource.texture, sky.environments[ index ] );

}

// The same as filterEnvironment, as steps of one face each: the source drawn into the prefilter's
// source cube, then each level of the PMREM filtered from it (Prefilter.ts), the atlas allocated
// if no bake has filled it yet. Each step restores the renderer's target as a whole bake leaves it.
// The levels read the prefilter's source cube, which no other bake touches meanwhile: a bake
// finishes the one under way before it starts (Sky.ts `update`).
export function environmentSlices( sky: Sky, index: number ): Slice[] {

	const pmrem = sky.prefilter;
	const r = sky.renderer, source = sky.reflectionSource.texture;
	const target = sky.environments[ index ] ??= pmrem.allocate( source );
	const step = ( cost: number, work: () => void ): Slice => ( { cost, run: () => {

		const previous = r.getRenderTarget(), face = r.getActiveCubeFace(), level = r.getActiveMipmapLevel();
		try {

			work();

		} finally {

			r.setRenderTarget( previous, face, level );

		}

	} } );
	const slices: Slice[] = [];
	for ( let face = 0; face < 6; face ++ ) slices.push( step( COST.convertFace, () => drawFace( r, pmrem.convertFace( source, face ) ) ) );
	for ( let i = 0; i < pmrem.levels( target ); i ++ ) {

		for ( let face = 0; face < 6; face ++ ) slices.push( step( COST.face, () => drawFace( r, pmrem.filterFace( target, i, face ) ) ) );

	}
	return slices;

}

// One face of a prefilter's draw, as three's CubeCamera.update draws it: the target's mip chain
// (the source cube's) is made with the last face, once every face holds its part.
function drawFace( r: THREE.WebGPURenderer, { target, lod, face, box, camera }: FaceDraw ): void {

	if ( camera.parent === null ) camera.updateMatrixWorld();
	if ( camera.coordinateSystem !== r.coordinateSystem ) {

		camera.coordinateSystem = r.coordinateSystem;
		camera.updateCoordinateSystem();

	}
	const map = target.texture, auto = map.mipmapsAutoUpdate;
	if ( face < 5 ) map.mipmapsAutoUpdate = false;
	try {

		r.setRenderTarget( target, face, lod );
		if ( r.reversedDepthBuffer && r.autoClear === false ) r.clearDepth();
		r.render( box, camera.children[ face ] as THREE.Camera );

	} finally {

		map.mipmapsAutoUpdate = auto;

	}
	if ( face === 5 ) map.needsPMREMUpdate = true;

}

// Start a periodic bake over frames, its steps spread over `transitionSeconds` of the cross-fade's time from
// advance() (`runSlices`).
export function startSlices( sky: Sky, transitionSeconds: number ): void {

	const weather = sky.weatherState ? { ...sky.weatherState } : null;
	const bake = beginBake( sky, ++ sky.bakeVersion, false, transitionSeconds, weather );
	const panoramas = panoramaSteps( sky, bake );
	// the probe's irradiance is read back once its step has drawn it (the step before the harmonics)
	const probe = panoramas[ panoramas.length - 2 ];
	panoramas[ panoramas.length - 2 ] = { cost: probe.cost, run: () => {

		probe.run();
		sky.readIrradiance( bake.state, bake.version );

	} };
	sky.slices = [ ...panoramas, ...bake.environment === null ? [] : environmentSlices( sky, bake.environment ) ];
	// shown once the fade before it has ended (`runSlices`)
	sky.slices.push( { cost: COST.publish, run: () => publishBake( sky, bake ) } );
	sky.sliceCost = sky.slices.reduce( ( sum, slice ) => sum + slice.cost, 0 );
	sky.sliceSpent = 0;
	sky.sliceSpread = transitionSeconds;
	sky.sliceElapsed = 0;
	sky.sliceMs = 0;
	// A paused scene does it whole, so a paused frame never depends on how many frames ran.
	if ( sky.clockStill ) finishSlices( sky );
	else runSlices( sky );

}

// Run the steps of the bake under way that its share of the cross-fade's time since it began has reached
// (at least its first in the frame that starts it), or all of them (`finish`): a step runs while the
// cost run so far is below the bake's cost times that share. Its publication, the last step, waits
// for the fade under way to end, unless the bake is finished at once, which ends the fade first.
// The publication ends the bake. An error ends the bake and rejects its promise, as a whole bake's
// would, so the sky is free for the next one.
export function runSlices( sky: Sky, finish = false ): void {

	// eslint-disable-next-line ponlai/scene-clock -- the bake's time, a readout
	const started = performance.now();
	const due = finish ? Infinity : sky.sliceCost * Math.min( sky.sliceElapsed / sky.sliceSpread, 1 );
	try {

		while ( sky.slices.length > 0 && ( sky.sliceSpent === 0 || sky.sliceSpent < due ) ) {

			if ( sky.slices.length === 1 && sky.transitioning && ! finish ) break;
			const slice = sky.slices.shift()!;
			sky.sliceSpent += slice.cost;
			slice.run();

		}

	} catch ( error ) {

		abortSlices( sky, error );
		return;

	}
	// eslint-disable-next-line ponlai/scene-clock -- the bake's time, a readout
	sky.sliceMs += performance.now() - started;
	if ( sky.slices.length > 0 ) {

		armSliceTimer( sky );
		return;

	}
	if ( sky.sliceTimer !== null ) clearTimeout( sky.sliceTimer );
	sky.sliceTimer = null;
	sky.lastBakeMs = sky.sliceMs;
	sky.busy = false;
	sky.pendingUpdate = null;
	const done = sky.sliceDone;
	sky.sliceDone = null;
	done?.resolve();

}

// End the bake under way unfinished: `error` rejects its promise, none resolves it (dispose).
export function abortSlices( sky: Sky, error?: unknown ): void {

	if ( sky.sliceTimer !== null ) clearTimeout( sky.sliceTimer );
	sky.sliceTimer = null;
	sky.slices = [];
	sky.busy = false;
	sky.pendingUpdate = null;
	const done = sky.sliceDone;
	sky.sliceDone = null;
	if ( error === undefined ) done?.resolve();
	else done?.reject( error );

}

export function finishSlices( sky: Sky ): void {

	runSlices( sky, true );

}

export function armSliceTimer( sky: Sky ): void {

	if ( sky.sliceTimer !== null ) clearTimeout( sky.sliceTimer );
	sky.sliceTimer = setTimeout( () => {

		sky.sliceTimer = null;
		if ( sky.slices.length > 0 ) finishSlices( sky );

	}, SLICE_TIMEOUT_MS );

}

// Show a finished bake: an explicit one at once, a periodic one by cross-fading to it.
export function publishBake( sky: Sky, bake: Bake ): void {

	// (a bake that shows while the fade before it runs, explicit or finished at once, ends it first)
	sky.endTransition();
	const { state, transitionSeconds } = bake;
	const r = sky.renderer;
	const previous = sky.endpoints[ sky.front ];
	const displayedNext = sky.initialized ? state : sky.endpoints[ 1 ];
	if ( ! sky.initialized ) {

		// Both endpoints start from this bake's cloud layer.
		const prev = r.getRenderTarget();
		r.setRenderTarget( sky.endpoints[ 1 ].clouds );
		sky.upperQuad.render( r );
		r.setRenderTarget( prev );

	}
	sky.panoramaA.value = previous.equirect.texture;
	sky.panoramaB.value = displayedNext.equirect.texture;
	sky.panoramaReadA.value = 2 ** - previous.stops * storePress.read.value;
	sky.panoramaReadB.value = 2 ** - displayedNext.stops * storePress.read.value;
	sky.irradianceA.value = previous.irradianceMap.texture;
	sky.irradianceB.value = displayedNext.irradianceMap.texture;
	sky.clearIrradianceA.value = previous.clearIrradianceMap.texture;
	sky.clearIrradianceB.value = displayedNext.clearIrradianceMap.texture;
	sky.deckIrradianceA.value = previous.deckIrradianceMap.texture;
	sky.deckIrradianceB.value = displayedNext.deckIrradianceMap.texture;
	// The environment cross-fades from the atlas shown to the one this bake filtered (the
	// first bake filled the first two); a bake that kept it fades it to itself.
	const shown = sky.environments[ sky.environmentFront ]!;
	const nextEnvironment = ! sky.initialized ? sky.environments[ 1 ]! : bake.environment !== null ? sky.environments[ bake.environment ]! : shown;
	sky.environmentPair = [ sky.environmentFront, ! sky.initialized ? 1 : bake.environment ?? sky.environmentFront ];
	// the displayed environment at the second atlas's power of two (measured at most two stops
	// over the first, in a front between the kept skies through the twilight, and never apart
	// over a jump of the clock from noon to midnight: so a store's brightest, under 2^13, stays
	// in half float through the fade)
	const [ stopsA, stopsB ] = sky.environmentPair.map( ( atlas ) => sky.environmentStops[ atlas ] );
	sky.environmentGainA.value = 2 ** ( stopsB - stopsA );
	sky.environmentReadValue = 2 ** - stopsB * storePress.read.value;
	if ( sky.initialized && bake.environment !== null ) sky.environmentFront = bake.environment;
	if ( ! sky.environmentA || ! sky.environmentB ) {

		sky.environmentA = cubeTexture( shown.texture );
		sky.environmentB = cubeTexture( nextEnvironment.texture );
		// the displayed PMREM: a cube with the atlases' size and levels, drawn level by level
		sky.envMap = shown.clone();
		sky.envMap.texture.generateMipmaps = false;
		( sky.envMap.texture as THREE.Texture & { isPMREMTexture: boolean } ).isPMREMTexture = true;
		sky.envMap.texture.name = 'skyDisplayedPMREM';
		const blendMat = new THREE.NodeMaterial();
		blendMat.name = 'PMREM_skyBlend';
		blendMat.side = THREE.BackSide;
		blendMat.blending = THREE.NoBlending;
		blendMat.depthTest = false;
		blendMat.depthWrite = false;
		blendMat.toneMapped = false;
		// Convolution is linear. Blending the already filtered PMREMs once keeps terrain within
		// WebGPU's portable 16-texture limit instead of doubling every IBL sample. (The first PMREM
		// taken to the second's power of two first: both stored as powers of two, the gain loses no
		// bits.) Each level is drawn as the prefilter draws one: a box around a cube camera.
		const level = uniform( 0 );
		const a = sky.environmentA.sample( positionWorldDirection ).level( level ), b = sky.environmentB.sample( positionWorldDirection ).level( level );
		blendMat.fragmentNode = vec4( mix( a.rgb.mul( sky.environmentGainA ), b.rgb, sky.environmentBlendValue ), mix( a.a, b.a, sky.environmentBlendValue ) );
		sky.environmentBlend = { mesh: new THREE.Mesh( new THREE.BoxGeometry( 5, 5, 5 ), blendMat ), camera: new THREE.CubeCamera( 1, 10, sky.envMap ), level };
		sky.environment = pmremTexture( sky.envMap.texture );

	} else {

		sky.environmentA.value = shown.texture;
		sky.environmentB.value = nextEnvironment.texture;

	}
	sky.destination = bake.next;
	sky.transitionElapsed = 0;
	sky.transitionDuration = sky.initialized ? transitionSeconds : 0;
	sky.blend.value = ! sky.initialized || sky.transitionDuration > 0 ? 0 : 1;
	sky.equirect = state.equirect;
	sky.initialized = true;
	sky.publish( sky.blend.value, true );
	if ( sky.transitionDuration === 0 ) sky.front = sky.destination;
	sky.onEnvironmentStore?.();

}

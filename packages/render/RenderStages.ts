// The render pipeline's stages: the pipeline built a stage at a time, in the assembly's order.
//
// The render pipeline's stages: the app's render pipeline built a stage at a time, in the order
// the render pipeline's assembly (assemble/StartScene.ts `startScene`) calls them. Each stage is a plain function that puts what it builds on the
// one RenderParts object, which the later stages, the island's stages (IslandStages.ts) and the
// app read. The stages come in three groups: those that need no land (the render pipeline, the
// scenes, the sky, the sun's light, the environment, the sea's waves and the frame's passes), those
// the island's data builds (the shore's waves, the ambient light's probes,
// the water) and those that close the build (the haze's bake, the warm-up, the shared builds).
// - The order of the statements inside a stage and of the stages is part of the rendered image: the order
//   materials first build in decides their shader code (docs/reference/three-behaviour.md, Build order). A new
//   statement goes where its build belongs, never at the end by habit.
// - A stage that ends in a wait returns its promise, which the assembly awaits before the next
//   stage: a stage holds no await of its own, so the frames and microtasks between two stages stay
//   the assembly's to order.
// - What the island gives a stage comes as an argument typed by the render pipeline's own types:
//   this file names none of the island's things.
// - The registered plant kinds are placed by a stage too (`placeVegetation`: the scene, the
//   wind's motion flag, the two depth prepasses), which closes their registry; the sun's caster box
//   and the rain's collision bake read the same registry (`vegetationCasters`,
//   `bakeRainCollision`), each called where the scene's order has it.
// The frame's stages, which run on what these build, are FrameStages.ts's.
import { settings as params, numberSetting, type SettingsQuery } from './Settings.ts';
import * as THREE from 'three/webgpu';
import { Sky } from './sky/Sky.ts';
import { createExposure, type ExposureTables } from './look/ExposureLook.ts';
import { createDayWindows, type DayWindowTable } from './look/DayLook.ts';
import { createAmbientTables, createKeyLift } from './look/AmbientLook.ts';
import { createHazeTables, type HazeTables } from './look/HazeLook.ts';
import { createSkyTables } from './look/SkyLook.ts';
import { createDisplayTables } from './look/DisplayLook.ts';
import type { Look } from './look/Look.ts';
import { DAY_PRESETS, type DayPreset, DayCycle, sunRising } from './sky/DayCycle.ts';
import { isParkedWeather, WEATHER_PRESETS, type WeatherName, isWindLevel, type WindLevel, Weather, type TunedField, type WeatherState, cloudedShare, type WindChoice } from './sky/Weather.ts';
import type { QualityProfile, QualityTier, RUNTIME_PARTS } from './Quality.ts';
import { RENDER_GRAPHICS } from './GraphicsOptions.ts';
import { QualityParts, type LayerParts } from './QualityParts.ts';
import { Wind, weatherWind } from './weather/Wind.ts';
import { Rain, setRainShading } from './weather/Rain.ts';
import { Campfires } from './fire/Campfires.ts';
import { OceanFFT } from './ocean/OceanFFT.ts';
import { seaState } from './ocean/OceanSpectrum.ts';
import { ShoreWaves } from './ocean/ShoreWaves.ts';
import { WaveMaps } from './ocean/WaveMaps.ts';
import { SeaDetail } from './ocean/SeaDetail.ts';
import { keyChroma, Water } from './ocean/Water.ts';
import { StormSea } from './ocean/StormSea.ts';
import type { SprayLight } from './ocean/Spray.ts';
import { setSharpening } from './post/FSR.ts';
import { Pipeline } from './post/Pipeline.ts';
import { postOptionsFromURL } from './post/PostOptions.ts';
import { hazeKeyAt, type HazeKey } from './weather/HazeKeys.ts';
import { OUTPUT_PIXEL_RATIO_CAP, outputPixelRatio } from './post/RenderScale.ts';
import { SubmitBatch, type SubmitDevice } from './post/SubmitBatch.ts';
import { installBindingPatches, primeSharedNodes } from './three/ThreePatches.ts';
import { installDrawTests } from './three/DrawingPipeline.ts';
import { checkRenderer } from './three/Internals.ts';
import { isWebGPU, gpuDevice } from './three/Backend.ts';
import { shared } from './shared.ts';
import { ContentList } from './ContentList.ts';
import { installOpenShadow, setSunShadowFilter } from './lighting/SolarShadow.ts';
import { createLocalLights, type LocalLights, type LocalLightsTables } from './lighting/LocalLights.ts';
import { SunShadow } from './lighting/SunShadow.ts';
import { MovingShadows } from './lighting/MovingShadows.ts';
import { RefractedSun } from './lighting/RefractedSun.ts';
import { updateKeyLift, liftedKeyDirection, liftedKeyHeight } from './lighting/KeyLift.ts';
import { keyGlint } from './lighting/SurfaceBRDF.ts';
import { AmbientVolume, type AmbientView } from './lighting/AmbientVolume.ts';
import { installAmbientVolume, installEnvironmentHarmonics } from './lighting/AmbientSample.ts';
import { lowSunSkyLift, AmbientSky, AmbientRelight } from './lighting/AmbientRelight.ts';
import { type TuneOptions, tune, tuneApply } from './debug/Tune.ts';
import { markSkyRetune, skyRetune } from './sky/SkyRetune.ts';
import { TEMPORAL } from './post/Antialiasing.ts';
import type { ExtraPass, SceneLatents } from './post/ExtraPass.ts';
import type { AmbientLattice } from './lighting/ProbeFormat.ts';
import type { SubmergedSubset } from './lighting/CasterFormat.ts';
import type { Bounds, ShoreField } from './RenderTypes.ts';
import type { SurfCoast } from './ocean/ShoreWaveField.ts';
import type { FrameProfiler } from './debug/FrameProfiler.ts';
import { motionUniforms, MOTION_CLASS, motionCheck } from './post/Motion.ts';
import { SceneHistory } from './post/SceneHistory.ts';
import { jitter } from './post/Jitter.ts';
import { preExposure } from './post/PreExposure.ts';
import { renderEvent } from './post/SceneEvents.ts';
import { watchPipelines } from './post/Settled.ts';
import { MOON_GLINT_RADIUS, SCENE_RADIANCE_SCALE } from './lighting/Radiometry.ts';
import { SUN_GLINT_DISC } from './lighting/SunDisc.ts';
import { debugViewFromURL, installDebugView } from './post/graph/DebugView.ts';
import { createAmbientGrade, type AmbientGrade } from './lighting/AmbientGrade.ts';
import { installVegetationPrepass, prepassScene } from './vegetation/VegetationPrepass.ts';
import { installOpaquePrepass, opaquePrepassScene } from './post/OpaquePrepass.ts';
import { installWindMotionFlag } from './vegetation/WindMotion.ts';
import { GTAO, applyScreenAO, setGtaoSteps } from './post/GTAO.ts';
import { setDetailDistance } from './vegetation/Lod.ts';
import { setMaterialQuality } from './materials/MaterialQuality.ts';
import { SS_SHADOW, setScreenShade } from './post/MeadowShadows.ts';
import { setTextureFiltering } from './materials/TextureFiltering.ts';
import { HDR } from './post/HdrOutput.ts';
import type { Vegetation } from './vegetation/Registry.ts';

/** A scene as the query names it: what a load and a scene jump both establish (`sceneOptions`). */
export interface SceneOptions {
	weather: WeatherName;
	wind: { level: WindLevel | undefined; heading: number | undefined };
	/** the weather evolves on its own (the query names neither the weather nor its wind) */
	autoWeather: boolean;
	day: { hour: number; dayLength: number; paused: boolean; moonPhase: number };
	preset: DayPreset | null;
	/** the scene clock held */
	paused: boolean;
	/** the scene clock (s) */
	time: number;
	/** the clouds' coverage, over the weather's (0..1), or null */
	clouds: number | null;
}

/** What a query leaves to the app: the day clock's hour and length (s) where it names none, the
 * weather held where it names none (none: the weather evolves on its own), and whether a parked
 * weather may load (Weather.ts `PARKED_WEATHER`: debug pages only). */
export interface SceneDefaults { hour: number; dayLength: number; weather?: WeatherName; parkedWeather: boolean }

/**
 * The scene a query's options set: the weather (held when one is asked for, else evolving on its
 * own), the day clock and its preset, the scene clock and the cloud override. The load reads its
 * own query with it, and a scene jump (`establishScene`) the query it is given, with the same
 * defaults, so the two agree. The moon (a full one by default) and the stars stand fixed in the
 * sky (DayCycle.ts MOON, STARS); the phase shapes only the drawn moon. A parked weather
 * (Weather.ts `PARKED_WEATHER`) is refused unless the defaults allow it and falls back to fair. The
 * wind (Weather.ts) takes `wind` (a level) and `windDir` (a heading, degrees in WeatherState's
 * convention), each over the sky's own wind; naming the weather or either of them holds the
 * weather, its wind included.
 */
export function sceneOptions( options: SettingsQuery, defaults: SceneDefaults ): SceneOptions {

	let weather = options.get( 'weather' ) ?? defaults.weather ?? 'fair';
	const preset = options.get( 'preset' );
	if ( ! defaults.parkedWeather && isParkedWeather( weather ) ) {

		console.warn( `weather=${ weather } is parked (debug builds only, ?debug): showing fair` );
		weather = 'fair';

	}
	return {
		weather: Object.hasOwn( WEATHER_PRESETS, weather ) ? weather as WeatherName : 'fair',
		wind: {
			level: isWindLevel( options.get( 'wind' ) ) ? options.get( 'wind' ) as WindLevel : undefined,
			heading: options.has( 'windDir' ) && Number.isFinite( Number( options.get( 'windDir' ) ) ) ? Number( options.get( 'windDir' ) ) : undefined,
		},
		autoWeather: ! options.has( 'weather' ) && defaults.weather === undefined && ! options.has( 'wind' ) && ! options.has( 'windDir' ),
		day: { hour: numberSetting( 'hour', defaults.hour, options ),
			dayLength: Math.max( 30, numberSetting( 'dayLength', defaults.dayLength, options ) ),
			paused: options.has( 'paused' ) || options.get( 'clock' ) === 'paused', moonPhase: numberSetting( 'moon', 0.5, options ) },
		preset: preset && Object.hasOwn( DAY_PRESETS, preset ) ? preset as DayPreset : null,
		paused: options.has( 'paused' ),
		time: Math.max( 0, numberSetting( 't', 0, options ) ),
		// Explicit cloud tuning is a review override; selecting a weather preset restores authored coverage.
		clouds: options.has( 'clouds' ) ? THREE.MathUtils.clamp( numberSetting( 'clouds', 0.32, options ), 0, 1 ) : null,
	};

}

/** What the app hands the render pipeline as it creates it (`createRenderer`), which the later stages
 * and the app read on RenderParts. */
export interface RenderHost {
	/** the frame profiler (?profile), loaded only then */
	profiler: FrameProfiler | null;
	/** marks a step of the load for the profiler (nothing without one) */
	mark: ( name: string ) => void;
	/** a debug page: the dev server, ?debug or ?profile */
	DEBUG: boolean;
	qualityTier: QualityTier;
	quality: Readonly<QualityProfile>;
	/** shows a line on the loading screen */
	setStatus: ( s: string ) => void;
}

export interface RenderParts extends RenderHost {
	gpuTiming: boolean;
	renderer: THREE.WebGPURenderer;
	submitBatch: SubmitBatch;
	DPR_CAP: number;
	resolution: { full: boolean; render: string; scale: string; gpu: string };
	scene: THREE.Scene;
	waterScene: THREE.Scene;
	rainScene: THREE.Scene;
	camera: THREE.PerspectiveCamera;
	sky: Sky;
	dayCycle: DayCycle;
	weather: Weather;
	/** the scene's content by kind, for the profiler (ContentList.ts) */
	content: ContentList;
	seaFogView: { on: boolean };
	dayFogView: { on: boolean };
	manualSun: boolean;
	paused: boolean;
	simTime: number;
	wind: Wind;
	/** the rain, made with the frame's passes (`createSeaAndPipeline`) */
	rain?: Rain;
	/** the campfires, made with the rain (`createSeaAndPipeline`); the app places them (`add`) */
	campfires: Campfires;
	skyElapsed: number;
	/** the wall-clock seconds since the refracted sun's map last redrew (FrameStages.ts `createFrameStages`) */
	shadowElapsed: number;
	lastSkyTime: number;
	lastSkyHour: number;
	lastWeatherSignature: string;
	cloudOverride: number | null;
	skyQuality: { value: QualityTier };
	/** the runtime parts' registry (QualityParts.ts), which upper layers register theirs on too */
	qualityParts: QualityParts;
	/** Applies any layers' runtime settings through their parts and announces it (a scene event). */
	applyQuality: ( q: object ) => void;
	/** the render pipeline's runtime settings as last applied (the loaded ones until then) */
	readonly runtimeQuality: Readonly<QualityProfile>;
	lighting: { skyFill: number };
	applyEnvironmentFill: ( fill: number ) => void;
	sun: THREE.DirectionalLight;
	sunShadow: SunShadow;
	/** the shadow map of what moves, where the page builds one (`createMovingShadows`) */
	movingShadows?: MovingShadows;
	/** the point the camera looks at, which the depth of field focuses on (post/LensEffects.ts), from
	 * the layer that owns the camera's controls (the island's: its orbit's target, none in free
	 * flight); without one the screen centre's depth */
	focusTarget?: () => THREE.Vector3 | undefined;
	localLights: LocalLights;
	/** the ambient grade's controller, made from the look's tables (`createLight`) */
	ambientGrade: AmbientGrade;
	history: SceneHistory;
	invalidateSunShadow: () => void;
	shadowDirection: THREE.Vector3;
	sunUpdates: Promise<void>;
	prepareHaze: ( state: Readonly<WeatherState> ) => void;
	prepareSkyState: () => void;
	publishLighting: () => void;
	jumpsInFlight: number;
	bakeExplicitly: () => Promise<void>;
	retuneSky: () => boolean;
	refreshEnvironment: () => Promise<void>;
	applySun: () => Promise<void>;
	setHour: ( hour: number ) => Promise<void>;
	setPreset: ( preset: DayPreset ) => Promise<void>;
	setWeather: ( name: WeatherName, seconds?: number ) => Promise<void>;
	setWind: ( choice: WindChoice, seconds?: number ) => Promise<void>;
	applySkyFill: () => void;
	/** the sea's surface, made once the island's data exists (`createWater`) */
	water?: Water;
	fft: OceanFFT;
	waveMaps: WaveMaps;
	seaDetail: SeaDetail;
	fgview: string | null;
	pipeline: Pipeline;
	latents: SceneLatents;
	shoreWaves: ShoreWaves;
	ambient: AmbientVolume;
	ambientRelight: AmbientRelight;
	ambientView: { mode: AmbientView };
	refractedSun: RefractedSun;
	stormSea: StormSea;
	/** the light spray is drawn in (ocean/Spray.ts `sprayMesh`), from `createWater` on: the storm's,
	 * and any other spray a scene draws */
	sprayLight: SprayLight;
	hazeKey: HazeKey;
	motionPasses: () => { pass: string; scene: THREE.Scene; keeps: boolean }[];
}

/** The scene's fields the sea reads, over the bounds of shared.shoreXform: the shore's sea-level distance (m, negative over the land) and the sea floor's height (m). */
export interface SceneFields { shore: THREE.TextureNode; floor: THREE.TextureNode }

/** What lies under the sea for the refracted sun: the group it draws, the triangles of each mesh
 * that lie under the water (the rest are left out), and the meshes whose materials place their
 * instances, each with its position at rest and its instances' world bounds (RefractedSun.ts
 * `addPlaced`). */
export interface SubmergedWorld {
	group: THREE.Group;
	subsets?: ReadonlyMap<THREE.Object3D, SubmergedSubset>;
	placed?: readonly { geometry: THREE.BufferGeometry; position: THREE.Node<'vec3'>; name: string; bounds: THREE.Box3 }[];
}

/** What the render pipeline's stages hand one another and nothing else reads: on the same object, off the
 * RenderParts the island and the app see. */
interface StageParts {
	/** the scene the app loaded */
	loaded: SceneOptions;
	/** the render pipeline's layer of the runtime parts, which its stages register on */
	qualityLayer: LayerParts<QualityProfile, typeof RUNTIME_PARTS>;
	/** the haze's tables, made from the look (`createSky`), which `prepareHaze` reads */
	hazeTables: HazeTables;
	hazeReady: boolean;
	bakeEnvironment: () => Promise<void>;
	ambientSky: AmbientSky;
	overlayLatents: SceneLatents;
	/** the pipeline precompilation before the first frame, which `awaitWarmUp` waits for */
	warming: Promise<unknown>;
	/** its parts besides the graph's own compiles, the graph's whole warm-up last */
	warmParts: Promise<unknown>[];
	hazeShadowCompiled: Promise<void>;
}

/** The render pipeline's parts as its own stages see them. */
function staged( render: RenderParts ): RenderParts & StageParts {

	return render as RenderParts & StageParts;

}

/** The render pipeline itself, with what the app hands it. Returns its init, which the assembly awaits. */
export function createRenderer( render: RenderParts, host: RenderHost ) {

	const { profiler, mark, DEBUG, qualityTier, quality, setStatus } = host;
	Object.assign( render, { profiler, mark, DEBUG, qualityTier, quality, setStatus } );

	// ------------------------------------------------------------------ renderer

	// A dynamic render scale steers by the GPU's frame time, read from timestamp queries
	// (`gpuTimer=off` leaves them out: it then steers by the frame intervals, as where they are missing).
	const gpuTiming = ( profiler?.timestamps ?? false ) || ( 'dynamic' in quality.render && params.get( 'gpuTimer' ) !== 'off' );
	render.gpuTiming = gpuTiming;
	// (an HDR load's canvas is half float, which three configures with the extended tone mapping:
	// post/HdrOutput.ts)
	// eslint-disable-next-line ponlai/timestamp-owner -- the renderer is created here: the option only turns the queries on, and DynamicResolution.ts reads them
	const renderer = new THREE.WebGPURenderer( { antialias: false, powerPreference: 'high-performance', trackTimestamp: gpuTiming, ...( HDR ? { outputType: THREE.HalfFloatType } : {} ) } );
	render.renderer = renderer;
	if ( profiler ) renderer.inspector = profiler;
	return renderer.init();

}

/** What must hold before any material builds: WebGPU, three's patches, the submit batching. */
export function setUpRenderer( render: RenderParts ) {

	const { mark, DEBUG, setStatus, renderer } = render;
	mark( 'renderer' );
	if ( ! isWebGPU( renderer ) ) {

		setStatus( 'This scene needs WebGPU (Chrome / Edge 113+, Safari 26+).' );
		throw new Error( 'WebGPU is not available' );

	}
	// the three.js internals of the renderer the app uses beyond its public interface: a three.js
	// without one stops the app here, naming it (three/Internals.ts)
	checkRenderer( renderer );
	// a new render object's texture bindings start at their node's current texture, so a texture
	// replaced and disposed is not uploaded again (three/ThreePatches.ts)
	installBindingPatches( renderer );
	// a draw whose own culling would draw nothing for a camera is not listed for it
	// (three/DrawingPipeline.ts: the plants' levels)
	installDrawTests( renderer );
	// three submits every pass on its own; the frame reaches the GPU in a few submits instead
	// (SubmitBatch.ts: a submit per pass kept Chrome's GPU process from presenting the page on time)
	render.submitBatch = new SubmitBatch( gpuDevice<SubmitDevice>( renderer ), { debug: DEBUG } );
	// the settled signal counts the async pipeline compiles in flight (post/Settled.ts; debug only)
	if ( DEBUG ) watchPipelines( gpuDevice( renderer ) );
	// The runtime quality's registry (QualityParts.ts): its parts registered by the stages that build them.
	const qualityParts = new QualityParts();
	render.qualityParts = qualityParts;
	const qualityLayer = qualityParts.layer( RENDER_GRAPHICS, render.quality );
	staged( render ).qualityLayer = qualityLayer;
	Object.defineProperty( render, 'runtimeQuality', { get: () => qualityLayer.current, enumerable: true } );
	render.applyQuality = ( q ) => {

		qualityParts.apply( q );
		renderEvent( 'apply quality' );

	};

}

/** The canvas at its starting size, the scenes the frame draws and the camera. */
export function createScenes( render: RenderParts, { viewport, dpr }: { viewport: { host: HTMLElement; width: number; height: number }; dpr: number | null } ) {

	const { renderer } = render;
	// the table of what a cut or a scene jump clears, which every owner of a history joins
	render.history = new SceneHistory();
	// The scene renders at a pixel ratio set by the quality tier (see RenderScale.ts), at most the
	// display's and DPR_CAP (the canvas's cap: native 4K on a 2x display, ultra's, or `dpr`,
	// the app's explicit ratio); the canvas matches the display and the frame graph upscales to it.
	// Explicit DPR captures and the full-resolution control lift the tier's pixel budget and pin a
	// dynamic scale at its nominal.
	render.DPR_CAP = dpr ?? OUTPUT_PIXEL_RATIO_CAP;
	render.resolution = { full: dpr !== null, render: '', scale: '', gpu: '–' };
	renderer.setPixelRatio( outputPixelRatio( 1 ) );
	renderer.setSize( viewport.width, viewport.height );
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = THREE.PCFShadowMap;
	renderer.info.autoReset = false;
	viewport.host.appendChild( renderer.domElement );

	render.scene = new THREE.Scene();
	render.waterScene = new THREE.Scene();
	render.rainScene = new THREE.Scene();
	render.content = new ContentList();

	// The far plane reaches past the horizon so the sea's skirt meets the sky (the resolved sky
	// depth, -1e5, and the passes' sky threshold, -9e4, stay beyond it).
	render.camera = new THREE.PerspectiveCamera( 27, viewport.width / viewport.height, 1, 60000 );

}

/**
 * The scene the app loads (`sceneOptions`), the sky, the day and the weather, the wind, the rain
 * and the sky's quality settings. `seaFog` and `dayFog` start the deep sea fog and the day's fog layer
 * on. `look`: the look's tables the exposure, the day's windows, the low key's lift and the sky's
 * tables are made from (look/ExposureLook.ts `createExposure`, look/DayLook.ts `createDayWindows`,
 * look/AmbientLook.ts `createKeyLift`, look/SkyLook.ts `createSkyTables`), which the sky carries to
 * the day, the grade, the frame's passes, the night's readers, the key's lifted direction and its
 * own state, bakes and the haze's key (`sky.exposure`, `sky.dayWindows`, `sky.keyLift`,
 * `sky.look`), and the haze's (look/HazeLook.ts `createHazeTables`), which the haze's key reads
 * by the hour and the weather (`createEnvironment`'s `prepareHaze`).
 */
export function createSky( render: RenderParts, { scene: loaded, seaFog, dayFog, look }: { scene: SceneOptions; seaFog: boolean; dayFog: boolean; look: ExposureTables & { day: DayWindowTable } & Pick<Look, 'ambient' | 'haze' | 'sky'> } ) {

	const { renderer } = render;

	// ------------------------------------------------------------------ sky, light, water optics

	const exposure = createExposure( look );
	const dayWindows = createDayWindows( look.day );
	const keyLift = createKeyLift( look.ambient.keyLift );
	const sky = new Sky( renderer, { exposure, dayWindows, keyLift, look: createSkyTables( look.sky ), elevation: 32, azimuth: - 8 } );
	render.sky = sky;
	staged( render ).loaded = loaded;
	const dayCycle = new DayCycle( exposure, dayWindows, loaded.day );
	render.dayCycle = dayCycle;
	const weather = new Weather( loaded.weather, loaded.wind );
	render.weather = weather;
	// the haze's tables, which the haze's key eases by the hour and the weather (`prepareHaze`)
	staged( render ).hazeTables = createHazeTables( look.haze );
	// The deep sea fog (look/HazeLook.ts `seaFog`): a switch beside the weather, off unless
	// `seaFog` or the GUI turns it on, whatever the sky.
	render.seaFogView = { on: seaFog };
	// The day's fog layer under a clear or fair sky (weather/HazeKeys.ts `fogLayer`): a switch, off
	// unless `dayFog` or the GUI turns it on.
	render.dayFogView = { on: dayFog };
	weather.auto = loaded.autoWeather;
	// The day sky's level and exponent per clouded sky (Weather.ts `daySky`, `daySkyExponent`),
	// tunable on debug pages
	// without a reload: the presets the weather moves between take them, and the state that stands on
	// that sky follows (`setPresetValue`); the sky rebakes. A `?tune=` value is the start, applied
	// here as a load would.
	const PRESET_TUNABLES: ReadonlyArray<readonly [ TunedField, TuneOptions ]> = [
		[ 'daySky', { min: 0.005, max: 2, scale: 'log' } ],
		[ 'daySkyExponent', { min: 0, max: 3 } ],
	];
	for ( const name of [ 'cloudy', 'overcast' ] as const ) for ( const [ field, range ] of PRESET_TUNABLES ) {

		const value = tune( `sky.${ field }@${ name }`, WEATHER_PRESETS[ name ][ field ], { ...range, onChange: ( next ) => {

			weather.setPresetValue( name, field, next );
			markSkyRetune();

		} } );
		weather.setPresetValue( name, field, value() );

	}
	if ( loaded.preset ) dayCycle.setPreset( loaded.preset );
	render.manualSun = false;
	render.paused = loaded.paused;
	render.simTime = loaded.time;
	const wind = new Wind( shared.wind, { ...weatherWind( weather.state ), time: render.simTime } );
	render.wind = wind;
	// Across a cut of the temporal modes' history (Motion.ts) the vegetation's wind has no motion either:
	// its previous state becomes the current one.
	render.history.onCut( 'wind', () => wind.cut() );

}

/** The sky's runtime quality, the environment's fill, the sun's light and its shadow map. `look`:
 * the look's tables the local lights and the ambient grade take (lighting/LocalLights.ts
 * `createLocalLights`; look/AmbientLook.ts `createAmbientTables`, lighting/AmbientGrade.ts
 * `createAmbientGrade`, whose tables the ambient light's relight reads too: `createAmbient`). */
export function createLight( render: RenderParts, { look }: { look: LocalLightsTables & Pick<Look, 'ambient'> } ) {

	const { qualityTier, quality, scene, sky, dayCycle } = render;
	const { loaded, qualityLayer } = staged( render );
	render.applyEnvironmentFill = applyEnvironmentFill;
	// the local lights' registry, which the island's kinds of light join (LocalLights.ts)
	render.localLights = createLocalLights( look );
	// the ambient grade's controller, which the frame writes into the lighting models' uniforms
	// (lighting/AmbientGrade.ts)
	render.ambientGrade = createAmbientGrade( createAmbientTables( look.ambient ) );

	render.skyElapsed = 0;
	render.lastSkyTime = render.simTime;
	render.lastSkyHour = dayCycle.hour;
	render.lastWeatherSignature = '';
	render.cloudOverride = loaded.clouds;
	render.skyQuality = { value: qualityTier };
	// The tier's runtime settings, each applied by its part (Quality.ts RUNTIME_PARTS, QualityParts.ts).
	// The parts that exist by now register and apply once here, where a load applies them; the others
	// register where they are made, which reads the loaded values. A new map size or new samplers draw
	// the sun's map again from scratch (SunShadow `invalidate`, which the settled signal waits for) and
	// restart the haze's shadow, which accumulates its reads of the map (VolumetricHaze `invalidate`).
	const redrawSunShadow = () => { render.sunShadow?.invalidate(); render.pipeline?.air.invalidate(); };
	qualityLayer.add( 'sky', ( q ) => sky.applyQuality( q ) );
	// the veil's shells and the ripples' layers: uniforms the rain's branches read (weather/Rain.ts)
	qualityLayer.add( 'rainShading', ( q ) => setRainShading( q.rainShading ) );
	qualityLayer.add( 'sharpening', ( q ) => setSharpening( q.sharpening ) );
	// which built screen-space shades run (post/MeadowShadows.ts): their passes skipped, their
	// receivers taking what a page built without them takes, from the next draw on
	qualityLayer.add( 'screenShade', ( q ) => { setScreenShade( q.meadowShadows, q.contactShadows, q.ao ); setGtaoSteps( q.aoSteps ); applyScreenAO(); } );
	// the surfaces' anisotropic filtering (materials/TextureFiltering.ts): their samplers made again,
	// and the sun's map drawn again from scratch, as it holds the leaves' shapes their alpha tests cut
	// through those samplers
	qualityLayer.add( 'textureFiltering', ( q ) => { if ( setTextureFiltering( render.renderer, q.textureFiltering ) ) redrawSunShadow(); } );
	// the plants' detail distance (vegetation/Lod.ts): their switches and thinning from the next draw on
	qualityLayer.add( 'detail', ( q ) => setDetailDistance( q.detailDistance ) );
	// the materials' quality (materials/MaterialQuality.ts): a uniform their branches read
	qualityLayer.add( 'materials', ( q ) => setMaterialQuality( q.materialQuality ) );
	render.applyQuality( quality );
	scene.add( sky.dome, sky.lightning.group );
	render.lighting = { skyFill: 1 };
	// The environment's intensity: the fill times what takes the displayed environment's texels to
	// scene units (its atlases store the sky's radiance at a power of two, under the debug press:
	// Sky.ts `environmentRead`), so a fill of 1 lights as the sky stands. A bake that publishes after
	// the frame set it sets it again, before the frame renders (`onEnvironmentStore`).
	let environmentFill = 1;
	function applyEnvironmentFill( fill: number ): void {

		environmentFill = fill;
		scene.environmentIntensity = fill * sky.environmentRead;

	}
	applyEnvironmentFill( 1 );
	sky.onEnvironmentStore = () => applyEnvironmentFill( environmentFill );

	const sun = new THREE.DirectionalLight( 0xffffff, 1 );
	render.sun = sun;
	sun.castShadow = true;
	sun.shadow.mapSize.set( quality.sunShadowMap, quality.sunShadowMap );
	// The map is fitted to the island's casters once the world exists, and redrawn in small steps of
	// the key light with a cross-fade (SunShadow). Its bias, 1 cm along the light ray, follows each
	// fit's depth range; receiver-plane correction in the shared filter keeps contacts sharp without
	// a wide blur. The normal offset is SunShadow's (in texels, growing with view depth): three's
	// own stays 0.
	sun.shadow.normalBias = 0;
	const sunShadow = new SunShadow( sun, { bias: 0.01 } );
	render.sunShadow = sunShadow;
	sunShadow.install();
	// the map's size: three's shadow pass draws at the new size, from scratch
	qualityLayer.add( 'sunShadowMap', ( q ) => { if ( sunShadow.setMapSize( q.sunShadowMap ) ) redrawSunShadow(); } );
	// the plants' pose in it: the map reads it every frame and redraws from scratch on a change
	sunShadow.swaying = quality.shadowWind;
	qualityLayer.add( 'shadowWind', ( q ) => { sunShadow.swaying = q.shadowWind; } );
	// the sun's disk's points: a uniform its filter branches on (the load's set here, as the map's
	// size is by its construction)
	setSunShadowFilter( quality.shadowFilter );
	qualityLayer.add( 'shadowFilter', ( q ) => setSunShadowFilter( q.shadowFilter ) );
	// the map of what moves, on a page that builds one (`createMovingShadows`): its size, 0 off
	qualityLayer.add( 'movingShadows', ( q ) => render.movingShadows?.setSize( q.movingShadowMap ) );
	// Cloud shadowing shares the density field in the visible/reflected sky. Bake its long solar
	// path once at low resolution, then sample the same transmission on every receiver, including
	// those beyond the island's shadow map (the sea floor seen through the water).
	installOpenShadow( sun, ( position ) => sky.keyDirectVisibility( position ), sky.castShadow );

}

/** The shadow map of what moves (lighting/MovingShadows.ts), on a page whose content casts into it,
 * over the heights it hands in (m): `low` and `high` the ground's lowest and highest, `top` the
 * highest a caster goes. It multiplies itself into the sun's shadow filter, so it is made after the
 * light and before any material that receives the sun's shadow is built. */
export function createMovingShadows( render: RenderParts, { low, high, top }: { low: number; high: number; top: number } ) {

	const movingShadows = new MovingShadows( { size: render.quality.movingShadowMap, low, high, top } );
	render.movingShadows = movingShadows;
	movingShadows.install( render.sun );

}

/** The sun in the scene, and the direction the sun's map and the map of what moves are drawn along. */
export function createKey( render: RenderParts ) {

	const { scene, sun, sunShadow } = render;
	render.invalidateSunShadow = invalidateSunShadow;
	// Vegetation casts its rest pose; wind only changes the visible mesh. The key light's steps
	// redraw the map; a jump of the light or an edit to the casters redraws it from scratch.
	function invalidateSunShadow(): void { sunShadow.invalidate(); }
	scene.add( sun, sun.target );
	// the direction the sun's map and the map of what moves are drawn along: the key's, lifted under
	// a low key (lighting/KeyLift.ts)
	render.shadowDirection = new THREE.Vector3( 0, 1, 0 );
	if ( render.movingShadows ) render.movingShadows.along = render.shadowDirection;

}

/**
 * The sky's bakes and the lighting they publish, and the operations that change the hour, the
 * weather and the wind. Returns the first refresh, which the assembly awaits.
 */
export function createEnvironment( render: RenderParts ) {

	const { setStatus, renderer, scene, sky, dayCycle, weather, seaFogView, dayFogView, lighting, applyEnvironmentFill, sun, invalidateSunShadow, shadowDirection } = render;
	const stage = staged( render );
	render.prepareHaze = prepareHaze;
	render.prepareSkyState = prepareSkyState;
	render.publishLighting = publishLighting;
	stage.bakeEnvironment = bakeEnvironment;
	render.bakeExplicitly = bakeExplicitly;
	render.retuneSky = retuneSky;
	render.refreshEnvironment = refreshEnvironment;
	render.applySun = applySun;
	render.applySkyFill = applySkyFill;

	function fresnel( cosI: number, eta: number ): number {

		const g = Math.sqrt( eta * eta - 1 + cosI * cosI );
		const a = ( g - cosI ) / ( g + cosI ), b = ( cosI * ( g + cosI ) - 1 ) / ( cosI * ( g - cosI ) + 1 );
		return 0.5 * a * a * ( b * b + 1 );

	}

	render.sunUpdates = Promise.resolve();
	// The haze by the hour and the weather (weather/HazeKeys.ts): its amount over the weather's, the
	// morning mist beside the weather's sea fog, its spectral extinction and its light, set on the
	// medium the frame and the environment's bake read (the bake lays it over its source: Sky.ts
	// `fogEnvironment`), so a bake sees the haze of the state it bakes.
	// (the first bake runs before the pipeline holds the haze: `hazeReady` below)
	stage.hazeReady = false;
	function prepareHaze( state: Readonly<WeatherState> ): void {

		if ( ! stage.hazeReady ) return;
		const rising = sunRising( sky.sunDir );
		// the parked fog weather's share of the sky, by the front's smoothstep as `skyMix` blends: exact
		// at rest and, for the sun's Rayleigh beam, on a front between the fog and the overcast sky, for
		// the fog layer's droplets on one between the fog and the cloudy or overcast sky
		// (weather/HazeKeys.ts `hazeKeyAt`)
		const progress = weather.progress, blend = progress * progress * ( 3 - 2 * progress );
		const fogWeather = ( weather.origin === 'fog' ? 1 - blend : 0 ) + ( weather.target === 'fog' ? blend : 0 );
		hazeKeyAt( stage.hazeTables, sky.dayWindows, sky.look, sky.elevation, rising, weather.skyMix, sky.weather.windSpeed, sky.weather.rain, dayFogView.on ? 1 : 0, seaFogView.on ? 1 : 0, fogWeather, render.hazeKey );
		render.pipeline.air.haze.value = sky.weather.haze * render.hazeKey.amount;
		render.pipeline.air.fog.value = Math.max( sky.weather.fog, render.hazeKey.mist );
		render.pipeline.air.setLook( render.hazeKey );
		// the air's sunlit haze takes the key the land does, through the clouds' shadow (its own read),
		// and its sky light the weather's sky as the sky takes it; the weather's day sky comes in with
		// the sun's light the sky lends the air (sky/SkyTrack.ts `skyGain`)
		render.pipeline.air.weatherLight.direct = state.directVisibility;
		render.pipeline.air.weatherLight.ambient = state.ambientGain;
		// the floor of the key under a closed deck (Sky.ts `deckKeyFloor`), which the seen panorama's
		// bake reads as the frame's air does: set with the medium, so a bake takes its own scene's
		render.pipeline.air.keyFloor.value = sky.deckKeyFloor;
		render.pipeline.air.prepareMedium();

	}

	function prepareSkyState(): void {

		const celestial = render.manualSun ? null : dayCycle.snapshot();
		const state = weather.snapshot();
		if ( render.cloudOverride !== null ) state.coverage = render.cloudOverride;
		sky.setWeather( state );
		keyGlint.spread.value = state.glintSpread ?? 0;
		sky.track( celestial, state, render.cloudOverride, weather.skyMix );
		prepareHaze( state );
		render.lastWeatherSignature = `${ state.coverage },${ state.density },${ state.directVisibility },${ state.ambientGain },${ state.daySky },${ state.daySkyExponent },${ state.haze }`;

	}

	function publishLighting(): void {

		// three's sun: the direct key, the sky's, which the clouds' shadow cuts per point over the land's
		// floor, the share of the key a cloud passes on (Sky.ts `keyDirectVisibility`, `look.keyThroughCloud`); the
		// land's key (shared.landKey) and the sea's (shared.sunColor): both the sky's key, the sea's cut
		// by the clouds' own transmittance over the land's floor (Sky.ts `seaKeyVisibility`)
		sun.color.copy( sky.keyColor );
		shared.landKey.value.set( sun.color.r, sun.color.g, sun.color.b );
		// a low sun's lift of the sky's light on the water: the sea's bounce onto the land, the water's
		// sky light and the sea's reflection (lighting/AmbientRelight.ts `lowSunSkyLift`)
		shared.skyLift.value = lowSunSkyLift( sky.elevation, cloudedShare( weather.skyMix ) );
		sun.intensity = 1;
		sun.position.copy( sky.keyDir ).multiplyScalar( 120 ).add( sun.target.position );
		shared.sunDir.value.copy( sky.keyDir );
		updateKeyLift( sky.keyLift, sky.keyDir, sky.keyIsMoon );
		keyGlint.radius.value = sky.keyIsMoon ? MOON_GLINT_RADIUS : SUN_GLINT_DISC;
		liftedKeyDirection( sky.keyLift, sky.keyDir, sky.keyIsMoon, shadowDirection );
		shared.sunColor.value.set( sun.color.r, sun.color.g, sun.color.b );
		keyChroma.value = sky.keyIsMoon ? 0 : 1;
		const cosI = Math.max( sky.keyDir.y, 0 );
		shared.sunIntoWater.value = sky.keyDir.y > 0 ? 1 - fresnel( cosI, 1.333 ) : 0;
		const eta = 1 / 1.333;
		shared.muSun.value = Math.sqrt( 1 - eta * eta * ( 1 - cosI * cosI ) );
		applySkyFill();

	}

	async function bakeEnvironment(): Promise<void> {

		// Explicit preset changes settle any in-flight bake first. The running clock uses a single
		// coalesced request below, never a growing async queue or a suspended animation loop.
		if ( sky.busy ) await sky.update();
		// Every explicit bake bakes as a fresh load's first bake does, the clouds at the scene clock (Sky.reset):
		// a paused page keeps its products, so the load, a jump, a seek, a new hour or weather and a
		// retune each make the ones a fresh load of the same scene makes, whatever the frames before
		// left in the sky. It takes every value as it stands (`retuneSky`).
		sky.reset( shared.wind.direction.value, render.simTime );
		skyRetune.dirty = false;
		if ( stage.hazeReady ) render.pipeline.air.noteBake();
		prepareSkyState();
		await sky.update();
		scene.environment = sky.envMap!.texture;
		( scene as unknown as { environmentNode: THREE.Node<'vec3'> | null } ).environmentNode = sky.environmentNode;
		publishLighting();
		invalidateSunShadow();
		render.lastSkyHour = dayCycle.hour;
		render.lastSkyTime = render.simTime;
		render.skyElapsed = 0;

	}

	// An explicit bake (a jump of the hour, the weather or the whole scene, a seek, a retune of what the
	// bake depends on) shows at once, its sky's light read back before it publishes (sky/SkyBake.ts `bake`).
	// The state it bakes changes before it is called and the readback takes a frame or two, so the loop
	// draws no frame from that change until the bake has published (`tick`): the frame on screen holds
	// the old state, and the first frame drawn after it shows the new weather or hour in its own light.
	// (a count: the requests queue on `sunUpdates`, and a scene jump holds from its first change.) A
	// held tick still advances three's frame count (`renderer.info.frame`, which probe.mjs `--frames`
	// counts as drawn frames), and the first frame drawn after a hold records the whole hold as one
	// interval in the frame statistics.
	render.jumpsInFlight = 0;
	function bakeExplicitly(): Promise<void> {

		render.jumpsInFlight ++;
		render.sunUpdates = render.sunUpdates.catch( ( error: unknown ) => console.error( error ) ).then( () => bakeEnvironment() )
			.finally( () => { render.jumpsInFlight --; } );
		return render.sunUpdates;

	}

	// A value the environment's bakes depend on has changed since they ran (sky/SkyRetune.ts: a
	// tunable's mark, or a haze setting the bake reads: VolumetricHaze.ts `bakeStale`): bake again
	// explicitly, as the load does, and raise the `retune` event. Run by the `tune` handle's `set` and
	// before each frame (`tick`, `loop.step`), so the GUI and scripts take the same path; true when it
	// started a bake.
	function retuneSky(): boolean {

		if ( stage.hazeReady && render.pipeline.air.bakeStale ) markSkyRetune();
		if ( ! skyRetune.dirty ) return false;
		skyRetune.dirty = false;
		renderEvent( 'retune' );
		void bakeExplicitly();
		return true;

	}

	function refreshEnvironment(): Promise<void> {

		render.manualSun = false;
		return bakeExplicitly();

	}

	function applySun(): Promise<void> {

		render.manualSun = true;
		return bakeExplicitly();

	}

	render.setHour = async ( hour: number ) => { dayCycle.setHour( hour ); renderEvent( 'set hour' ); await refreshEnvironment(); };
	render.setPreset = async ( preset: DayPreset ) => { dayCycle.setPreset( preset ); renderEvent( 'set preset' ); await refreshEnvironment(); };
	render.setWeather = async ( name: WeatherName, seconds = 20 ) => {

		render.cloudOverride = null;
		weather.auto = false;
		weather.setWeather( name, seconds );
		renderEvent( seconds === 0 ? 'weather jump' : 'weather front' );
		if ( seconds === 0 ) await refreshEnvironment();

	};
	// The wind alone (its level, its heading or both), the sky keeping its course; as setWeather, it
	// holds the weather.
	render.setWind = async ( choice: WindChoice, seconds = 20 ) => {

		weather.auto = false;
		weather.setWind( choice, seconds );
		renderEvent( seconds === 0 ? 'weather jump' : 'weather front' );
		if ( seconds === 0 ) await refreshEnvironment();

	};
	// (a whole scene at once, as a query loads it: `establishScene`, below the frame loop)

	function applySkyFill(): void {

		// One artistic fill gain drives PBR ambient, water scattering and sky reflections alike.
		applyEnvironmentFill( lighting.skyFill );
		shared.skyFill.value = lighting.skyFill;
		shared.skyIrradiance.value.set( sky.skyIrradiance.r, sky.skyIrradiance.g, sky.skyIrradiance.b ).multiplyScalar( lighting.skyFill );
		if ( render.water ) render.water.uniforms.reflection.value = lighting.skyFill;

	}



	// the sky's harmonics for the ambient light's relight (lighting/AmbientRelight.ts), projected from
	// every bake's environment source from the first on
	const ambientSky = new AmbientSky( renderer );
	stage.ambientSky = ambientSky;
	sky.onEnvironmentSource = ( source, atlases, read ) => ambientSky.project( source, atlases, read );

	setStatus( 'Lighting the sky…' );
	return refreshEnvironment();

}

/** The sky's light as the nodes every material reads. */
export function publishSkyLight( render: RenderParts ) {

	const { mark, sky } = render;
	mark( 'sky' );
	// (the sky's light on what it lights takes a low sun's lift, shared.ts `skyLift`; the sky drawn and
	// its meter never do)
	shared.skyIrradianceSource = sky.irradianceNode.mul( shared.skyFill ).mul( shared.skyLift );
	shared.skyFillIrradiance = sky.landIrradianceNode.mul( shared.skyFill );
	shared.skyMeterLog2 = sky.meterLog2Node;

}

/** The sea's waves and detail, then the frame's passes with the passes the assembly's caller adds. `look`: the
 * look's tables the sea takes, its detail's strengths and its distant swell (look/Look.ts
 * `SeaLook`), and the display's, which the frame's passes take (look/DisplayLook.ts). */
export function createSeaAndPipeline( render: RenderParts, { rainCeiling, extraPasses, look }: { rainCeiling: number; extraPasses: readonly ExtraPass[]; look: Pick<Look, 'sea' | 'display'> } ) {

	const { profiler, DEBUG, quality, renderer, scene, waterScene, rainScene, camera, sky, wind, sun, sunShadow } = render;
	const { qualityLayer } = staged( render );
	// tidewater's two wave systems at the prevailing heading (Wind.ts `spectrumWind`) and tidewater's
	// sea state for the wind (OceanSpectrum.ts `seaState`: its fetch, choppiness and swell), rebuilt
	// whenever the weather's wind speed or heading changes (`setWind`, below in the frame loop: the
	// wind sea turns with the heading, the swell keeps the prevailing one).
	const sea = seaState( wind.spectrumWind.windSpeed );
	// (a debug page's `?waves` scales their height)
	const waves = DEBUG ? THREE.MathUtils.clamp( numberSetting( 'waves', 1 ), 0, 3 ) : 1;
	const fft = new OceanFFT( renderer, {
		...wind.spectrumWind, amplitude: waves, fetch: sea.fetch, choppiness: sea.choppiness, distantSwell: { ...look.sea.swell, scale: sea.swell },
		anisotropy: quality.water.fftAnisotropy, subPixelShare: look.sea.subPixelSlope,
	} );
	// (a debug page's `?tune=` value applies here, before the first update builds the spectrum)
	tuneApply( 'sea.slopes.subPixelShare', look.sea.subPixelSlope, { min: 0, max: 0.9 }, ( share ) => fft.setSubPixelShare( share ) );
	render.fft = fft;
	const waveMaps = new WaveMaps( renderer, fft );
	render.waveMaps = waveMaps;
	// the sea's gusts, slicks and windrows (the water's roughness)
	render.seaDetail = new SeaDetail( shared, look.sea.detail );
	const rain = new Rain( { count: render.runtimeQuality.rainDrops, ceiling: rainCeiling } );
	render.rain = rain;
	qualityLayer.add( 'rainDrops', ( q ) => rain.setQuality( q.rainDrops ) );
	// Drops scatter the same linear environment and key light as the island, without an emissive
	// floor. Using the GPU integral keeps their light in step with the displayed sky transition.
	// A strike's fill lights the ground they show in full; the sky they show and reflect takes it
	// damped (like the storm spray's), since the displayed deck brightens far less than the fill.
	render.rain.setLightNode( shared.skyIrradianceSource, shared.sunDir, shared.sunColor, shared.skyIrradianceSource.div( shared.skyFill.max( 1 ).pow( 0.35 ) ) );
	// The campfires draw where the rain does; their smoke takes the sky's light and the key on the land,
	// and their light is a kind of local light lit at every hour (fire/Campfires.ts).
	const campfires = new Campfires( { steps: render.runtimeQuality.campfireSteps, nightMeterLift: sky.exposure.nightMeterLift, nightExposure: sky.exposure.night, upload: ( texture ) => render.renderer.initTexture( texture ) } );
	render.campfires = campfires;
	qualityLayer.add( 'campfires', ( q ) => campfires.setSteps( q.campfireSteps ) );
	campfires.setLight( shared.skyIrradianceSource, shared.sunDir, shared.landKey );
	render.localLights.add( campfires.lights );
	// `fgview=<resource>[.<output>]` (debug builds): the frame graph's debug view shows one of its
	// resources on the canvas (packages/render/post/graph/DebugView.ts): only then it appends its pass to the graph
	// before the pipeline compiles it.
	const fgview = DEBUG ? debugViewFromURL() : null;
	render.fgview = fgview;
	if ( fgview ) installDebugView( fgview, {
		// (the targets hold scene radiance pre-exposed: PreExposure.ts)
		exposure: () => pipeline.settings.exposure / SCENE_RADIANCE_SCALE * preExposure.inverse.value,
		motion: {
			previousViewProjection: motionUniforms.previousViewProjection, projectionInverse: jitter.uniforms.unjitteredProjectionInverse,
			jitterNdc: jitter.uniforms.ndc, opaqueBelow: ( MOTION_CLASS.opaque + MOTION_CLASS.vegetation ) / 2, classes: MOTION_CLASS,
		},
	} );
	// (a copy of the tier's temporal settings: the resolver's are live, and the rest's length is a
	// runtime setting, `temporalRest`)
	const pipeline = new Pipeline( renderer, sky, createDisplayTables( look.display ), sunShadow, render.rain, postOptionsFromURL( params, quality.post ), { ...quality.taa }, extraPasses, quality.water.mirrorScale, render.movingShadows ?? null );
	render.pipeline = pipeline;
	pipeline.setEffects( quality.effects );
	qualityLayer.add( 'effects', ( q ) => pipeline.setEffects( q.effects ) );
	pipeline.seaMirror.setContent( quality.water.mirrorContent );
	qualityLayer.add( 'seaMirror', ( q ) => {

		pipeline.seaMirror.setScale( q.water.mirrorScale );
		pipeline.seaMirror.setContent( q.water.mirrorContent );

	} );
	// the rest's jitter sequence: a change starts the rest over (the rest's key holds the settings)
	qualityLayer.add( 'temporalRest', ( q ) => { if ( pipeline.resolver ) pipeline.resolver.settings.restSequence = q.taa.restSequence; } );
	// the haze's froxel grid (weather/VolumetricHaze.ts `setGrid`): its volumes resized, its kernels
	// built again and its shadow's history dropped
	qualityLayer.add( 'hazeGrid', ( q ) => pipeline.air.setGrid( q.post.hazeGrid ) );
	pipeline.air.setShadowSamples( quality.hazeShadowSamples );
	qualityLayer.add( 'hazeShadow', ( q ) => pipeline.air.setShadowSamples( q.hazeShadowSamples ) );
	// the sun's light in the sea's mirror, sharing the scene's shadow map (ocean/SeaMirror.ts)
	pipeline.seaMirror.key = render.sun;
	// the pipeline's scene passes by their typed names, for what registers a draw for later
	render.latents = pipeline.graph;
	// The profiler labels each pass the graph runs by the pass's label (its groups), unless a
	// target or object it knows labels it otherwise (the passes inside the display chain).
	if ( profiler ) {

		const hooks = pipeline.graph.hooks, begin = hooks.onPassBegin, end = hooks.onPassEnd;
		hooks.onPassBegin = ( pass, f ) => {

			begin?.( pass, f );
			profiler.graphPass( pass.label );

		};
		hooks.onPassEnd = ( pass, f ) => {

			profiler.graphPass( null );
			end?.( pass, f );

		};

	}
	render.rain.bindOpaqueDepth( pipeline.depthRT.texture, pipeline.surfaceRT.texture );
	rainScene.add( render.rain.group );
	render.campfires.bindDepth( pipeline.surfaceRT.texture );
	rainScene.add( render.campfires.group );
	// Under the temporal modes the rain and the storm's spray draw in the overlay pass (rainScene,
	// Pipeline.ts), which keeps the motion vectors of the surfaces under them. Their owners register
	// their latent draws for that pass.
	const overlayLatents: SceneLatents = TEMPORAL
		? { latent: ( _pass, objects, kernels ) => pipeline.graph.latent( 'overlay', objects, kernels ) }
		: pipeline.graph;
	staged( render ).overlayLatents = overlayLatents;

	// ------------------------------------------------------------------ first-use pipelines

	// A weather change, the first bolt and the sky's first periodic bake used to build their
	// pipelines in the frame they first drew (rain's drops and splashes, the bolt's two passes, the
	// sky's blends and filters, the fog's passes: a dropped frame each). They are precompiled
	// instead, through the async pipeline calls, so the GPU process builds them off the main thread
	// while the world is generated and built; the loop starts once they are ready. The frame graph's
	// warm-up compiles every pass the frame may run, those that run only at times included (fog, rain,
	// the view distance, either output), each under its own binding (its target and MRT are part of
	// its pipelines' keys), with the objects their owners register as drawn only at times; the sky
	// and the caustics' splats (drawn only while the sun lights them) compile their own renders. The
	// storm's foam and spray need the world's shore fields and register with it.
	const own = [
		sky.warm( renderer ),
		waveMaps.warm(),
		render.fft.warm(),
		// the drops and splashes, and the bolts, registered with the passes they draw in before the
		// graph's warm-up starts, which compiles them with every pass (graph/FrameGraph.ts `warm`)
		render.rain.registerLatent( overlayLatents ),
		render.campfires.registerLatent( overlayLatents ),
		sky.lightning.registerLatent( pipeline.graph ),
	];
	const graphWarm = pipeline.graph.warm( { scene, waterScene, rainScene, camera, water: null, sun, time: render.simTime } ).then( () => pipeline.resolver?.warm() );
	const warming = Promise.all( [ ...own, graphWarm ] );
	staged( render ).warming = warming;
	// (counted one by one besides the graph's own compiles: `awaitWarmUp`)
	staged( render ).warmParts = [ ...own, graphWarm ];
	warming.catch( () => undefined ); // reported where it is awaited, before the loop

}

/** What the island's fields build first: the shore's waves. */
// `coast`: the beaches and the floor's heights the shore's surf reads (ocean/ShoreWaves.ts); none, no surf
// `swellHeading`: the heading (degrees) of the swell that shaped the scene's coast, which the sea's
// swell takes (ocean/OceanFFT.ts `setSwellDirection`); none, the look's
export function createShore( render: RenderParts, { fields, shoreData, coast, swellHeading }: { fields: SceneFields; shoreData: ShoreField; coast?: SurfCoast; swellHeading?: number } ) {

	const { renderer, fft } = render;
	// (ahead of the shore's waves, which read the swell's heading as they are built)
	if ( swellHeading !== undefined ) fft.setSwellDirection( swellHeading );
	render.shoreWaves = new ShoreWaves( renderer, shoreData, shared, fields.shore, fft, fields.floor, coast );
	// its surface field is baked by its pass on the frame graph (post/PipelinePasses.ts)
	render.pipeline.shoreWaves = render.shoreWaves;

}

/** Starts the wave maps' bake in the frame's passes (post/PipelinePasses.ts), once the world's
 * meshes that read them are built. */
export function startWaveMaps( render: RenderParts ) {

	const { pipeline, waveMaps } = render;
	pipeline.waveMaps = waveMaps;

}

/**
 * The ambient light's probes and their relight, the refracted sun and the storm sea. Returns the
 * refracted sun's first map, which the assembly awaits.
 */
export function createAmbient( render: RenderParts, { ambientData, world }: { ambientData: AmbientLattice; world: SubmergedWorld } ) {

	const { DEBUG, renderer, scene, sky, weather, waveMaps, pipeline } = render;
	const { qualityLayer, ambientSky } = staged( render );
	// The ambient light's probes on the GPU (lighting/AmbientVolume.ts), relit every frame into their
	// irradiance (lighting/AmbientRelight.ts), which every lit island material reads for its ambient
	// diffuse (lighting/AmbientSample.ts: installed before any of them builds), and their debug view
	// (`ambientProbes=sky|bounce|irradiance` on a debug page, the GUI's Ground folder), built on first
	// show.
	const ambient = new AmbientVolume( ambientData );
	render.ambient = ambient;
	installAmbientVolume( ambient );
	const ambientRelight = new AmbientRelight( { renderer, volume: ambient, shared, sky: ambientSky, weights: () => sky.environmentWeights(), cloud: ( position ) => sky.keyDirectVisibility( position ), seaCloud: ( position ) => sky.cloudVisibility( position ), keyHeight: () => liftedKeyHeight( sky.keyLift, sky.keyDir, sky.keyIsMoon ), dayWindows: sky.dayWindows, grade: render.ambientGrade.tables, sunElevation: () => sky.elevation, rising: () => sky.rising, clouded: () => cloudedShare( weather.skyMix ), overcast: () => weather.skyMix[ 3 ] ?? 0, moon: () => ( { elevation: sky.moonElevation, skyShare: sky.moonSkyShare } ) } );
	render.ambientRelight = ambientRelight;
	// the environment's own harmonics, which the specular's relight divides by (AmbientSample.ts)
	installEnvironmentHarmonics( ambientRelight );
	// the haze's shadow kernels read the probes' sky visibility, so they compile now (Pipeline.ts)
	staged( render ).hazeShadowCompiled = pipeline.compileHazeShadow();
	const ambientView = { mode: ( DEBUG && params.get( 'ambientProbes' ) || 'off' ) as AmbientView };
	render.ambientView = ambientView;
	ambient.show( ambientView.mode, scene );
	const refractedSun = new RefractedSun( renderer, shared );
	render.refractedSun = refractedSun;
	refractedSun.angleGate = THREE.MathUtils.degToRad( render.runtimeQuality.refractedSun.angleGate );
	// (its redraw interval is the frame's: FrameStages.ts `createFrameStages`)
	qualityLayer.add( 'refractedSun', ( q ) => { refractedSun.angleGate = THREE.MathUtils.degToRad( q.refractedSun.angleGate ); } );
	// whether what swims casts its shadow (lighting/SwimmerShadows.ts): off, its map is not drawn
	shared.swimmerShadows.enabled = render.runtimeQuality.swimmerShadows;
	qualityLayer.add( 'swimmerShadows', ( q ) => { shared.swimmerShadows.enabled = q.swimmerShadows; } );
	// the stones', floor's and island parts' triangles under the water come with the chunks (World.ts)
	refractedSun.setCasters( world.group, world.subsets );
	for ( const { geometry, position, name, bounds } of world.placed ?? [] ) refractedSun.addPlaced( geometry, position, name, bounds );
	refractedSun.bindTerrain( world.group, waveMaps );
	// the swimmers' shadow casters are in by now (the island's world: life/SeaLife.ts); one compile
	// after the other, as three's renderer holds one precompilation at a time
	return refractedSun.prepare().then( () => shared.swimmerShadows.prepare( renderer, waveMaps ) );

}

/**
 * Places the registered plant kinds in the frame, in registry order: their roots in the scene, the
 * wind's motion flag on the scene's materials, the depth prepass of the kinds that take one, the
 * opaque scene's prepass over `ground` and the kinds that take none, and the refracted sun's
 * shadows on the plants that receive them. It closes the registry:
 * a kind registered afterwards would be in none of them (Registry.ts `close`). The sun's caster
 * box and the rain's collision bake read the same registry (`vegetationCasters`,
 * `bakeRainCollision`), which the scene calls where its own order has them.
 */
export function placeVegetation( render: RenderParts, vegetation: Vegetation, { ground }: { ground: THREE.Object3D[] } ) {

	const { scene } = render;
	// (a registry without kinds, a scene with no plants, has no roots to add)
	const roots = vegetation.roots();
	if ( roots.length ) scene.add( ...roots );
	for ( const kind of vegetation.kinds ) render.content.add( kind.name, [ kind.root ], { cost: kind.cost } );
	installWindMotionFlag( scene );
	installVegetationPrepass( scene, vegetation.roots( ( kind ) => kind.prepass ) );
	// the opaque scene's depth for the ambient occlusion (post/GTAO.ts, built on every tier)
	// and the screen-space shadows over the whole scene (post/MeadowShadows.ts `SS_SHADOW`): the ground, and the
	// plants without a prepass of their own
	if ( GTAO || SS_SHADOW ) installOpaquePrepass( [ ...ground, ...vegetation.roots( ( kind ) => ! kind.prepass ) ] );
	// the sea's mirror: the scene's meshes above the sea, but the sky's (the mirror draws its own) and
	// the plants (ocean/SeaMirror.ts)
	render.pipeline.seaMirror.install( scene, [ render.sky.dome, render.sky.lightning.group, ...roots ] );
	// the plants under the water take the refracted sun's shadows as the floor does: only the
	// materials that receive them change (lighting/RefractedSun.ts `bindTerrain`; the sea floor's
	// plants, life/FloorLife.ts); their shadows are their own casters (`addPlaced`)
	if ( render.refractedSun ) for ( const root of roots ) render.refractedSun.bindTerrain( root, render.waveMaps );
	vegetation.close( 'placeVegetation has placed the kinds in the scene and its prepasses' );

}

/** The box of everything that casts into the sun's map, into `box`: the meshes that cast a shadow
 * under `ground` and under the roots of the kinds registered as casters. */
export function vegetationCasters( vegetation: Vegetation, { ground, box }: { ground: THREE.Object3D[]; box: THREE.Box3 } ): THREE.Box3 {

	box.makeEmpty();
	for ( const root of [ ...ground, ...vegetation.roots( ( kind ) => kind.sunCaster ) ] ) {

		root.updateWorldMatrix( true, true );
		root.traverse( ( object ) => { if ( ( object as THREE.Mesh ).isMesh && object.castShadow ) box.expandByObject( object ); } );

	}
	return box;

}

/** Bakes the rain's collision map over `area`: drops stop on the first surface they meet, `ground`
 * and the kinds registered for the bake. */
export function bakeRainCollision( render: RenderParts, vegetation: Vegetation, { ground, area }: { ground: THREE.Object3D[]; area: Bounds } ) {

	const { renderer } = render;
	render.rain!.collision.setArea( area );
	render.rain!.bakeCollision( renderer, [ ...ground, ...vegetation.roots( ( kind ) => kind.rainBake ) ] );

}

/** The water's surface, over the land's box. */
export function createWater( render: RenderParts, { fields, landBox }: { fields: SceneFields; landBox: Bounds } ) {

	const { quality, renderer, waterScene, rainScene, sky, sunShadow, applySkyFill, fft, waveMaps, seaDetail, pipeline, shoreWaves } = render;

	// Storm whitecap foam with a memory, and the spray torn off breaking crests (idle in calm weather).
	const sprayLight: SprayLight = {
		sunDir: shared.sunDir, sunColor: shared.sunColor,
		sky: shared.skyIrradianceSource.div( shared.skyFill.max( 1 ).sqrt() ),
		sunVisibility: ( p ) => sky.seaKeyVisibility( p ), opaqueDepth: pipeline.depthRT.texture,
	};
	render.sprayLight = sprayLight;
	const stormSea = new StormSea( renderer, fft, shared, fields.shore, shoreWaves, sprayLight );
	render.stormSea = stormSea;
	render.water = new Water( {
		fft, sky, shared, shore: fields.shore, seabedHeight: fields.floor, shoreWaves,
		land: landBox, sunShadow, movingShadows: render.movingShadows ?? null, storm: stormSea, detail: seaDetail,
		sceneColor: pipeline.opaqueRT.texture, linearDepth: pipeline.depthRT.texture, mirror: pipeline.seaMirror.read(), quality: quality.water,
	} );
	// the light under the water follows the long waves the sea's surface shows (WaveMaps.ts)
	waveMaps.attachWaves( { fft, shared, shore: fields.shore, seabedHeight: fields.floor, shoreWaves, detail: seaDetail } );
	applySkyFill();
	waterScene.add( render.water.mesh );
	render.content.add( 'water', [ render.water.mesh ] );
	// (the spray draws where the rain does, by the anti-aliasing mode)
	const sprayScene = TEMPORAL ? rainScene : waterScene;
	sprayScene.add( stormSea.spray.mesh );

}

/**
 * The haze's key for the scene, then the environment's bake with it. Returns the bake, which the
 * entry awaits.
 */
export function bakeWithHaze( render: RenderParts ) {

	const stage = staged( render );
	const { bakeEnvironment } = stage;
	// the hour's and the weather's key, written each frame (weather/HazeKeys.ts)
	render.hazeKey = { deck: 0, overcastDeck: 0, amount: 1, sigmaRed: 1, sigmaGreen: 1, sigmaBlue: 1, desaturate: 0, gain: 1, mist: 0, sunRayleigh: 0, rayleighWeight: 1, mieWeight: 1,
		top: 10, width: 50, aerosolShare: 0.035, aerosolHeight: 1400, aerosolTop: Infinity, skyDepth: 0, groundLight: 1 };
	// the haze exists now: bake the environment again, so it holds the haze every later bake lays over
	// it (Sky.ts `fogEnvironment`) and a fresh load equals a jump
	stage.hazeReady = true;
	return bakeEnvironment();

}

/** Returns the warm-up of every pipeline the frame draws with, which the assembly awaits. `count` hears
 * its compiles as they finish (done of total: the frame graph's compiles one by one, each other
 * part of the warm-up as one), from the call on. */
export function awaitWarmUp( render: RenderParts, count?: ( done: number, total: number ) => void ) {

	const { stormSea, pipeline, shoreWaves, waveMaps, ambientRelight } = render;
	const { overlayLatents, warming, warmParts, hazeShadowCompiled } = staged( render );

	// The storm's foam and spray need the world's shore fields, so they register (and compile) last;
	// the loop then waits for every first-use pipeline (see "first-use pipelines"), the haze's shadow
	// kernels' included.
	// What the frame's owners dispatch and bake by themselves, outside the graph's compiles, comes here
	// too: the shore's surface, the wave maps and the ambient light's relight.
	const late = [ hazeShadowCompiled, stormSea.registerLatent( overlayLatents ), shoreWaves.warm(), waveMaps.warmBakes(), ambientRelight.warm() ];
	if ( count ) {

		const { graph } = pipeline;
		// (the graph's whole warm-up, the last of warmParts, is counted by its compiles instead)
		const parts = [ ...warmParts.slice( 0, - 1 ), ...late ];
		let partsDone = 0;
		const tell = () => count( graph.warmCount.done + partsDone, graph.warmCount.total + parts.length );
		const counted = () => {

			partsDone ++;
			tell();

		};
		for ( const p of parts ) Promise.resolve( p ).then( counted, counted );
		graph.warmCount.heard = tell;
		tell();

	}
	return Promise.all( [ warming, ...late ] ).finally( () => {

		pipeline.graph.warmCount.heard = null;

	} );

}

/** Compiles what the loop's first frame draws, once the scene holds it: the scene passes, whose
 * warm-up ran before there was a world (post/graph/FrameGraph.ts `warmScenes`). The assembly starts it
 * after the shared builds and awaits it before the loop. `count` hears its compiles after the warm-up's. */
export function compileScenes( render: RenderParts, count?: ( done: number, total: number ) => void ): Promise<void> {

	const { pipeline, scene, waterScene, rainScene, camera, water, sun } = render;
	const { warmCount } = pipeline.graph;
	warmCount.heard = count ? () => count( warmCount.done, warmCount.total ) : null;
	return pipeline.graph.warmScenes( { scene, prepassScene, opaquePrepassScene, waterScene, rainScene, overlay: true, camera, water: water!, sun, time: render.simTime } )
		.finally( () => { warmCount.heard = null; } );

}

/** Checks that every scene material writes its velocity (the temporal modes, debug only). */
export function checkMotion( render: RenderParts ) {

	const { DEBUG, scene, waterScene, rainScene } = render;

	// The temporal modes' debug check (Motion.ts): the materials whose velocity is missing or partial,
	// for the movers' motion vectors still to come.
	const motionPasses = () => [ { pass: 'opaque', scene, keeps: false }, { pass: 'water', scene: waterScene, keeps: false }, { pass: 'overlay', scene: rainScene, keeps: true } ];
	render.motionPasses = motionPasses;
	if ( DEBUG && TEMPORAL ) console.info( 'motion check', motionCheck( motionPasses() ) );

}

/** Builds the nodes every lit receiver shares, ahead of the first frame. */
export function primeSharedBuilds( render: RenderParts ) {

	const { renderer, scene, camera } = render;
	// the nodes r187 makes inside the first lit build, made by a throwaway one, so the frame's receivers
	// build the same code whichever comes first (three/ThreePatches.ts)
	primeSharedNodes( renderer, scene, camera );

}

/** Registers what a scene jump clears of the render pipeline's, ahead of the island's: the wind's
 * integrated state, the storm's strikes and its sea's foam window (post/SceneHistory.ts; the
 * order registered is the order cleared). */
export function registerSceneHistories( render: RenderParts ) {

	const { history, wind, weather, sky, stormSea } = render;
	history.onJump( 'wind', () => wind.reset( { ...weatherWind( weather.state ), time: render.simTime } ) );
	history.onJump( 'lightning', () => sky.lightning.reset() );
	history.onJump( 'storm sea', () => stormSea.reset() );

}

/** Registers what a scene jump clears of the render pipeline's, after the island's: the fog's bank, the
 * underwater map's cadence, and after the jump's bake the underwater map, at its constructed size and
 * drawn at once for the jump's light (published by the bake), as the load's `prepare` draws it
 * before the first frame: left to the loop's cadence (wall time), a capture ready within a few
 * frames captured the cleared map, the sea without its refracted sun. */
export function registerLightHistories( render: RenderParts ) {

	const { history, pipeline, refractedSun } = render;
	history.onJump( 'haze', () => pipeline.air.invalidate() );
	history.onJump( 'refracted sun', () => {

		refractedSun.reset();
		refractedSun.update();

	}, 'after bake' );
	history.onJump( 'shadow cadence', () => { render.shadowElapsed = 0; } );

}

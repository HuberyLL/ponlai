/*!
 * Portions adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater).
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import * as THREE from 'three/webgpu';
import {
	Fn, If, texture, textureLoad, uniform, screenCoordinate, ivec2, int, vec4, float, exp2,
} from 'three/tsl';
import { VolumetricHaze } from '../weather/VolumetricHaze.ts';
import type { HazeFrame } from '../weather/HazeInputs.ts';
import { Flare } from './Flare.ts';
import { FSR } from './FSR.ts';
import type { PhysicalBloom } from './PhysicalBloom.ts';
import type { Metering } from './Metering.ts';
import { cloudedShare } from '../sky/Weather.ts';
import { FSR3, TEMPORAL } from './Antialiasing.ts';
import { beginMotionFrame, METER_LIGHT, type Heading } from './Motion.ts';
import { preExposure } from './PreExposure.ts';
import { jitter } from './Jitter.ts';
import { MEADOW_SHADOWS, SS_SHADOW, contactShadowsOn, meadowDepthMap, meadowDepthMaterial, meadowGroundView, meadowShadows, meadowShadowsOn, meadowShadowMaterial, screenShadowView } from './MeadowShadows.ts';
import { GTAO, gtaoBlurMaterial, gtaoDepthMaterial, gtaoMap, gtaoMaterial, gtaoOn, gtaoProjection, gtaoView } from './GTAO.ts';
import { Settled, type SettleFrame } from './Settled.ts';
import type { Fsr3Upscaler } from './fsr3/Fsr3Upscaler.ts';
import type { GroundTruth } from './GroundTruth.ts';
import { DEFAULT_QUALITY, QUALITY, type QualityProfile, type TemporalSettings } from '../Quality.ts';
import { FrameGraph, type ResourceHandle, type SizeClass } from './graph/FrameGraph.ts';
import type { Sky } from '../sky/Sky.ts';
import type { SunShadow } from '../lighting/SunShadow.ts';
import { ambientSkyVisibility } from '../lighting/AmbientSample.ts';
import { liftedKeyHeight } from '../lighting/KeyLift.ts';
import { duskForce } from '../sky/DayCycle.ts';
import type { Rain } from '../weather/Rain.ts';
import { whiteBalance } from './ToneSpace.ts';
import { checkToneCurve, solveToneCurve, type ToneCurve } from './ToneCurve.ts';
import { HDR, gradedPeak, kneeOf } from './HdrOutput.ts';
import { canvasExtended } from '../three/Backend.ts';
import { fillGradeLut, gradeOf, lutNodes, mergeGrade, type GradeChanges, type GradeParams } from './GradeLut.ts';
import { LocalTone } from './LocalTone.ts';
import { keyed } from './DayKeys.ts';
import type { ExposureKey } from '../look/ExposureLook.ts';
import { restEpoch, restKey, type TemporalFrame } from './TemporalRest.ts';
import { tuneCheck, tuneObject } from '../debug/Tune.ts';
import type { ExtraPass } from './ExtraPass.ts';
import type { WaveMaps } from '../ocean/WaveMaps.ts';
import type { ShoreWaves } from '../ocean/ShoreWaves.ts';
import type { MovingShadows } from '../lighting/MovingShadows.ts';
import { HAZE_SLICES, MIRROR_SCALE, SeaMirror } from '../ocean/SeaMirror.ts';
import { settings } from '../Settings.ts';
import { DEFAULT_POST_OPTIONS, postOptionsFromURL, type PostOptions } from './PostOptions.ts';
import type { DisplayTables } from '../look/DisplayLook.ts';
import { declarePasses } from './PipelinePasses.ts';
import { buildDisplay, TONE_SPACE } from './PipelineDisplay.ts';
import { LensEffects } from './LensEffects.ts';

// The frame's pipeline: the frame graph of its targets and passes, from scene to canvas.
//
// The passes in order (PipelinePasses.ts declares them):
//   moving shadows (lighting/MovingShadows.ts, on a page that has the map): what moves, drawn along
//     the key over the ground the camera sees into a target of its own outside the graph's
//     resources, which every shadow receiver reads through the sun's filter
//   haze (weather/VolumetricHaze.ts): its froxel grid's shadow kernel (skipped while a rest holds
//     it) and its light kernel, which integrates each column into the light volume
//   sky constants: the clouds' mean transmittance over the sun's and the moon's discs, which the
//     flare's visibility reads
//   displacement field (vegetation/Displacement.ts), which the passes that draw the meadow read
//   the scene's extra passes (`ExtraPass`, the constructor's list): passes the pipeline does not
//     know, ahead of the scene passes that draw what they prepare. The island gives the falling
//     leaves' births and fixed steps (world/FallingLeaves.ts)
//   shore surface (ocean/ShoreWaves.ts): the shore's surface field, baked once per change of the
//     scene clock into its own target, which the wave maps and the water read
//   wave maps (ocean/WaveMaps.ts): the long waves' maps round the camera and the caustics (while
//     the sun lights them) into one array target outside the graph's resources, which the materials
//     lit under the water read
//   swimmer shadows (lighting/SwimmerShadows.ts): the swimmers that cast, drawn along the refracted
//     sun over the water the camera sees into a target of its own outside the graph's resources,
//     which the same materials read (none drawn while nothing casts)
//   local lights' clusters (lighting/LocalLights.ts), by night
//   sea mirror (ocean/SeaMirror.ts; in a frame with water seen from above the sea, unjittered in
//     every mode) ── the haze's table along the mirror's rays, the sky and clouds seen in the sea's
//     mirror (seaMirrorSky), and the scene above the sea drawn by the mirror camera (seaMirror,
//     with mips, and seaMirrorDistance): the water's reflection
//   the vegetation's depth, the opaque scene's copies, the meadow's screen-space shadows and the
//     ambient occlusion (MeadowShadows.ts, GTAO.ts), which the opaque scene's receivers load
//   opaque scene ── sceneRT (one sample, half float, depth): the colour and the metering
//     illuminance (meterLight, an MRT: Motion.ts's sceneMRT)
//   depth resolve ── depthRT (view-space z of the opaque pass, twice)
//   opaque copy ── opaqueRT (the opaque colour: what the water shows below its surface)
//   water ── back into sceneRT, depth-tested against the opaque depth; it reads the sea mirror's
//     images
//   surface resolve ── surfaceRT (view-space z of the nearest surface, the sea's included)
//   rain ── the rain and the campfires (fire/Campfires.ts) into sceneRT (its colour and depth are
//     then discarded)
//   constants: what the post passes take that is the same for every pixel (the flare's visibility,
//     the rods' colour's retinal scale), evaluated once into a texel
//   composite (haze, rain veil, the rods' colour by night: Purkinje.ts) ── hdr
//   metering: the histograms of hdr's luminance and of meterLight (Metering.ts), before the bloom,
//     which reads this frame's exposure
//   meter: the exposure state (Metering.ts, Exposure.ts), one texel, adapted from the previous
//     frame's over the scene clock's step, copied at the frame's end for the next frame's meter,
//     and read back (one reading in flight) for the next pre-exposure (PreExposure.ts)
//   bloom, with the flare joining its first level (PhysicalBloom.ts, Flare.ts)
//   sharp (hdr + the bloom at its strength)
//   depth of field, motion blur (LensEffects.ts, while the player's options turn them on; the
//     motion blur under the temporal modes only); the display pass reads the last one drawn
//   local tone: the sharp image's log luminance, its bilateral grid and the grid blurred across
//     (LocalTone.ts), at fixed sizes
//   display (PipelineDisplay.ts): the chromatic aberration, the exposure and the grade, the film
//     grain, dither ── the display target
//   ── copied to the screen
//
// Under the temporal modes (Antialiasing.ts) the scene half is jittered (the sky dome too, with its
// motion: Sky.ts), and writes the motion vectors beside the colour:
//   opaque scene ── sceneColor, velocity and meterLight (sceneMRT), sceneDepth
//   depth resolve ── depthRT
//   (under FSR 3) velocity copy ── opaqueVelocity, the motion under the water (Motion.ts, Clear
//     water)
//   water ── sceneColor and velocity (sceneMRT), depth-tested against the opaque depth
//   surface resolve ── surfaceRT
//   overlay ── the rain, the storm's spray (moved from the water's scene) and the campfires over
//     the scene, with Motion.ts's overlayMRT: the velocity under them kept
//
// The composite writes veilReactive beside hdr (under FSR 3), and the resolve runs after the
// composite, before the rest of the post chain:
//   FSR 3 (taa: fsr3/Fsr3Upscaler.ts) ── its compute passes on hdr, the nearest surface's depth,
//     the velocity and veilReactive, into its output: scene radiance at the canvas's size (an
//     import written through storage); the rest's held copy of the last running output (fsr3Held)
//     is read instead while the rest's sequence runs
//   or the ground truth (gt: GroundTruth.ts) ── gtImage: the running mean of hdr over the rest's
//     jitter sequence, kept for the next frame in gtPrevious
//   bloom ── from the resolve's image, its levels at their render-relative sizes
//   sharp, depth of field, motion blur, display ── at the canvas's size
//
// The rain veil's per-pixel reactive weight (veilReactive) is a resource of its own FSR reads, so
// FSR trusts its history less only where the veil is dense, and the meadow beside it keeps its
// history. Outside the temporal modes every pass runs at the scene's render size or a share of it.
// When the canvas is larger (a quality preset below the display's resolution), it goes
// through FSR 1 to the screen instead, and the dither is added there, at display pixels.
//
// Every pass but the scene passes and the canvas passes is a full-screen quad of its own, and no
// pass renders another inside it (but three's FSR1Node, `post=three-fsr`, in its canvas pass). A
// pass that runs only now and then says when by a predicate the graph evaluates at the frame's
// start. A pass whose output weighs nothing in what reads it is skipped rather than drawn and
// multiplied by 0; its reader reads it optionally and gets what it last held, finite, times 0. At
// startup the graph's warm-up (`graph.warm`, from RenderStages.ts `createSeaAndPipeline`) compiles
// every pass, so one that first runs later (the rain, the upscale) builds nothing then.
//
// The graph's structural choices (`?post=`) are in PostOptions.ts, the display chain's materials in
// PipelineDisplay.ts, their numbers chosen for the look in look/DisplayLook.ts
// `createDisplayTables`. This file keeps the targets, the constructor's steps, the sizes and the
// per-frame updates.

// Rules:
// - Sizes are owned by the graph (graph/FrameGraph.ts): it sizes every target by its size class
//   from `setSize`, and every pass reads its sizes from the graph's shared extent uniforms
//   (`graph.extent( cls )`, `graph.texel( cls )` for one over it), never from a copy of its own.
//   Declare a new target on the graph with its class, and new post work as a pass of its own, not
//   as an rtt() inside another pass's material (three sizes an rtt() to the canvas, not the render,
//   and runs it out of the graph's sight). A target three makes itself (a bloom chain's) is
//   imported into the graph and follows the render through `graph.onResize`.
// - The graph's attachment ops are derived each frame from the passes that run and the reads they
//   declare (graph/AttachmentOps.ts): with rain the water stores `sceneRT` for the rain; without it
//   the water discards the colour and keeps the depth the surface resolve reads. So every texture a
//   pass binds from the scene target (colour, depth) must be declared (`read`, `readOptional`): an
//   undeclared read of a discarded attachment shows garbage, and one between the water and the rain
//   sees the scene without the sea.
// - `render` is `graph.execute`: the haze's kernels and the
//   output and FSR passes are graph passes too (the `post=` switches choose which are declared at
//   load), so new frame work goes in as a pass, not as a call around the graph. A pass that
//   declares no depth clears whatever depth its target holds outside the graph (the canvas's, and
//   the targets three's nodes draw into inside a pass), as three's defaults do; declare the depth
//   to keep it.
// - The water cannot sample the target it draws into: it reads `opaqueRT` and `depthRT`. Post
//   passes read `surfaceRT`, the nearest surface's depth with the sea's included (the surface
//   resolve). The scene's depth is read with `textureLoad` at mip level 0. View z below -9e4 is sky.
// - The metering illuminance (`meterLight`, METER_LIGHT: R16F at the render's size, the scene
//   target's attachment after the colour and, under the temporal modes, the velocity) holds per
//   pixel M = Y( E ) / pi in scene units of luminance, unexposed: the luminance a white Lambertian
//   surface would show there under the pixel's incident light E (the key with its shadow and
//   cosine, the sky's and the ambient volume's diffuse light with its occlusion; no albedo,
//   specular, emission or air in front). Who writes it: every lit material its own M, gathered from
//   its lighting model's terms (lighting/MeterLight.ts, marked by `writeMeter`, its MRT node merged
//   through Motion.ts `meterOutput`), and the water the M of its surface (its `outputStruct`'s
//   meter: the sky's upper hemisphere and the sun on it), and the sky dome one value on all its
//   pixels, the sky's geometric-mean luminance times METER_SKY (Sky.ts, the same log the exposure's
//   sky term reads: shared.ts `skyMeterLog2`); every pixel nothing draws keeps the clear value 0.
//   Only an exact 0 is no reading, which the readers skip. Transparent draws write 0 there or leave
//   it as it is (Motion.ts). Its reader is the metering histograms (Metering.ts), whose read keeps
//   it stored. Like the colour it is stored pre-exposed (PreExposure.ts); `__PONLAI__.radiance`
//   with `range` (debug/Radiance.ts) reads the share of either outside half float's normal range
//   over the non-sky pixels.
// - The display chain is tidewater's with our tone curve (ToneCurve.ts) and, over it, the local
//   tone mapping, curve space and white balance after Patry, "Real-Time Samurai Cinema" (SIGGRAPH
//   2021), in this order: the desaturation (`desaturation`) and the local tone mapping first
//   (LocalTone.ts), one curve and grade (the shadows' contrast, `shadowContrast`), then the grade's
//   tables (GradeLut.ts: the first generated from the grade's parameters, `grade` and `setGrade`,
//   the second the identity), then overcast's highlights toward grey (`highlightGrey`). The curve
//   maps each channel in the space of ToneSpace.ts, AP1 with its red primary moved out, and the
//   white balance is folded into its input matrix (`whiteBalance`, keyed by the sun and the
//   weather; rebuilt only when it changes). Every pass after the meter loads the exposure from the
//   exposure state's texel (`exposure`, 2^( EV - P ) for the pre-exposed hdr; each declares the
//   state as a read) (the composite, before the meter, reads none: the rods' colour takes its
//   retinal scale from the night's light, Purkinje.ts); the clock's and the weather's exposure
//   (`settings.exposure`, DayCycle and Sky) is not the frame's: it is the level the night sky's own
//   light is tuned against.

const DEV = import.meta.env.DEV || settings.has( 'debug' );
// The graph's warm-up renders the passes it cannot compile once at startup (`fgPrime=0` turns that
// off, for the check that priming changes no frame).
const PRIME = settings.get( 'fgPrime' ) !== '0';
const RENDER: SizeClass = { of: 'render' };
const EXPOSURE_TEXEL: SizeClass = { of: 'fixed', width: 1, height: 1 };
const CANVAS: SizeClass = { of: 'canvas' };

/**
 * What a frame draws. `rainScene`: the rain and the campfires, while either shows (under the
 * temporal modes with the storm's spray in it). `overlay`: whether the temporal modes' overlay pass
 * draws `rainScene` this frame.
 */
export interface PipelineFrame {
	scene: THREE.Scene; waterScene: THREE.Scene; rainScene?: THREE.Scene; overlay?: boolean; camera: THREE.Camera;
	// (VegetationPrepass.ts `prepassScene`)
	prepassScene?: THREE.Scene;
	// (post/OpaquePrepass.ts)
	opaquePrepassScene?: THREE.Scene;
	water: { prepare( sun: THREE.DirectionalLight ): void } | null; sun: THREE.DirectionalLight; time: number;
	// the key's shading direction (world, toward the light: lighting/KeyLift.ts), which the
	// meadow's screen-space shadows march along; left out, the light's own
	keyDirection?: THREE.Vector3;
	// the temporal resolve's per-frame inputs from the app (the rest's signature and stability, the
	// scene clock's step)
	temporal?: TemporalFrame;
	// the settled signal's per-frame inputs (Settled.ts; debug builds)
	settle?: SettleFrame;
	// the haze's rest inputs (VolumetricHaze.ts: the app's signature and stability); left out, the
	// haze never rests
	haze?: HazeFrame;
	// the point the camera looks at, which the depth of field focuses on (LensEffects.ts); left out,
	// the screen centre's depth
	focusTarget?: THREE.Vector3;
	// how wide the lens is open (m); left out, the depth of field option's own aperture
	lensOpening?: number;
	// the share of a frame's time the shutter is open; left out, the motion blur option's own
	shutter?: number;
	// which way the camera looked a frame ago, where the last frame does not say it (Motion.ts)
	turnedFrom?: Heading;
}

type F = THREE.Node<'float'>;
type V2 = THREE.Node<'vec2'>;
type V4 = THREE.Node<'vec4'>;
export type PassBuilder = Parameters<Parameters<FrameGraph<PipelineFrame>[ 'addPass' ]>[ 2 ]>[ 0 ];

export interface PipelineSettings {
	// the clock's and the weather's exposure (DayCycle, Sky): the level the night sky's own light
	// is tuned against, not the frame's (Exposure.ts)
	exposure: number;
	// stops over the exposure's target
	exposureOffset: number;
	// the tone curve's slope at black, the mid grey it shows and the input that shows white
	// (look/DisplayLook.ts `toneCurve`)
	curve: ToneCurve;
	// the grade's two tables: 0 the first, 1 the second
	lut: number;
	bloom: number; vignette: number;
	// 0 by day, 1 at night (from the clock, FrameStages.ts): how far the display's night keys have
	// come in
	night: number;
	// 0 by day, 1 at night: how far the exposure's night key has come in (sky/DayCycle.ts
	// `exposureNight`, apart from the display's)
	exposureNight: number;
	// the four skies' shares in the sky as it stands (Weather.ts `skyMix`)
	skyMix: number[];
}

export class Pipeline {

	renderer: THREE.WebGPURenderer;
	width = 1;
	height = 1;
	// (from the display's tables: the constructor makes them)
	settings: PipelineSettings;

	// The canvas's size; larger than width x height while the frame is upscaled.
	outputWidth = 1;
	outputHeight = 1;
	// RCAS sharpening after the upscale, in stops (0 the strongest, 2 none). AMD's default 0.2
	// sharpened the meadow past the native render's detail; at 0.6 the upscaled cliff matches
	// native and the meadow keeps most of it, without ringing.
	readonly sharpness = uniform( 0.6 );

	readonly graph: FrameGraph<PipelineFrame>;
	/** The graph's textures that materials outside the pipeline read: the resolved opaque colour
	 * and linear depth (the water, the spray, the rain) and the nearest surface's depth. */
	readonly textures: {
		readonly opaqueColor: THREE.Texture; readonly linearDepth: THREE.Texture; readonly surfaceDepth: THREE.Texture;
	};
	/** The sea's mirror: the sky and the scene above the sea seen in it, the water's reflection
	 * (ocean/SeaMirror.ts), drawn at WaterQuality `mirrorScale` of the render's size. */
	readonly seaMirror: SeaMirror;
	readonly resources: {
		sceneColor: ResourceHandle; sceneDepth: ResourceHandle; linearDepth: ResourceHandle; opaqueColor: ResourceHandle;
		meadowCoverage: ResourceHandle | null; meadowDepth: ResourceHandle | null; meadowShadows: ResourceHandle | null;
		gtaoOpaque: ResourceHandle | null; gtaoOpaqueDepth: ResourceHandle | null; gtaoDepth: ResourceHandle | null; gtaoRaw: ResourceHandle | null; gtaoBlur: ResourceHandle | null; gtao: ResourceHandle | null;
		surfaceDepth: ResourceHandle; velocity: ResourceHandle | null; opaqueVelocity: ResourceHandle | null; meterLight: ResourceHandle; exposureState: ResourceHandle; exposureStatePrev: ResourceHandle; veilReactive: ResourceHandle | null;
		hdr: ResourceHandle | null; sharp: ResourceHandle; display: ResourceHandle;
		easu: ResourceHandle | null; canvas: ResourceHandle;
	};
	readonly air: VolumetricHaze;
	/** The sun's flare, or the moon's, which joins the bloom. */
	readonly flare = new Flare();
	readonly options: Readonly<PostOptions>;
	readonly fsr3: Fsr3Upscaler | null = null;
	readonly groundTruth: GroundTruth | null = null;
	/** Whether the paused page will draw the same frame from now on (Settled.ts). */
	readonly settled = new Settled();

	depthQuad: THREE.QuadMesh;
	// (off: under the temporal modes the opaque copy is a texture copy)
	copyQuad: THREE.QuadMesh | null = null;
	surfaceQuad: THREE.QuadMesh;
	meadowDepthQuad: THREE.QuadMesh | null = null;
	meadowShadowQuad: THREE.QuadMesh | null = null;
	gtaoQuads: { depth: THREE.QuadMesh; slices: THREE.QuadMesh; blurX: THREE.QuadMesh; blurY: THREE.QuadMesh } | null = null;
	// the copy of the display pass to the canvas (but while upscaling)
	output: THREE.RenderPipeline | null = null;
	// FSR.ts's sharpening canvas pass after EASU, or three's FSR1Node (post=three-fsr)
	upscaledOutput: THREE.RenderPipeline | null = null;
	upscaledOutputThree: THREE.RenderPipeline | null = null;
	fsr: FSR | null = null;
	// the composite of the haze and the rain veil over the scene, into hdr (the
	// compositeOnce option)
	compositeQuad: THREE.QuadMesh | null = null;
	// the post passes' per-frame constants, into a texel (`postConstants`)
	constants = {} as { quad: THREE.QuadMesh; output: ResourceHandle };
	// the sky's per-frame constants (the discs' cloud transmittance), into a texel before the scene
	// (`skyConstants`)
	skyConstants = {} as { quad: THREE.QuadMesh; output: ResourceHandle };
	readonly rain: Rain | undefined;
	sharpQuad!: THREE.QuadMesh;
	displayQuad!: THREE.QuadMesh;
	bloom!: PhysicalBloom;
	private readonly exposureKeys: ExposureKey = { key: 0, highlight: 0, sky: 0, adaptUp: 0.05, adaptDown: 0.05 };
	// the adaptation is reset at the next frame
	exposureReset = true;
	private exposureTime: number | null = null;
	/**
	 * Debug builds: the exposure, as last read back, has not yet reached its target, which keeps
	 * the page's settled signal false (assemble/SceneFrame.ts `pending`).
	 */
	exposurePending = false;
	private exposureReading = false;
	// what the frame draws from, for the pre-exposure's readings (PreExposure.ts `viewFrame`)
	private readonly viewKey: number[] = [];
	metering!: Metering;
	// null with `flags=localTone:false`
	readonly localTone: LocalTone | null = null;
	/** The grade's two tables' base nodes (GradeLut.ts): a table of LUT_SIZE^3 set as a node's
	 * `value` replaces it; `settings.lut` blends from the first to the second. */
	readonly luts = lutNodes();
	/** The first table's grade: change it through `setGrade`. */
	readonly grade: GradeParams;
	private readonly shade = { pivot: 0, slope: 0 };
	private readonly desaturation = { amount: 0, cool: 0 };
	private readonly white = { r: 1, g: 1, b: 1 };
	// the white the tone curve's input matrix was last built for
	private toneWhite = [ NaN, NaN, NaN ];
	// the tone curve whose coefficients were last solved (ToneCurve.ts)
	private toneCurveKey = '';
	u = {
		bloom: uniform( 0 ),
		vignette: uniform( 1 ),
		// the shadows' contrast: its pivot as an exposed luminance, and its slope
		shadePivot: uniform( 0.8 ), shadeSlope: uniform( 0 ),
		desaturate: uniform( 0 ), desaturateCool: uniform( 0 ),
		// overcast's share by day
		highlightShare: uniform( 0 ),
		// the white balance alone, through which the desaturation's cool share reads its colours
		balance: uniform( new THREE.Matrix3() ),
		// the Purkinje shift's weight: the night's times its strength, the key's share of the light
		// its retinal scale is taken from and the retinal illuminance that light is taken to
		// (Purkinje.ts `purkinjeScale`)
		purkinje: uniform( 0 ), purkinjeKey: uniform( 0 ), purkinjeRetina: uniform( 1 ),
		// the tone curve's input matrix, the white balance in it, and its output matrix
		toneIn: uniform( new THREE.Matrix3() ), toneOut: uniform( TONE_SPACE.output ),
		// the tone curve's numerator's a, b, c and its denominator's d, e, f (ToneCurve.ts)
		toneNum: uniform( new THREE.Vector3() ), toneDen: uniform( new THREE.Vector3() ),
		lut: uniform( 0 ),
		// the scene camera's (inside a full-screen pass the camera nodes refer to the pass's own camera)
		projInv: uniform( new THREE.Matrix4() ), cameraWorld: uniform( new THREE.Matrix4() ),
		proj: uniform( new THREE.Matrix4() ), view: uniform( new THREE.Matrix4() ),
		// the key light's direction in the scene camera's view space
		keyView: uniform( new THREE.Vector3( 0, 1, 0 ) ),
		// 1 where the display pass adds the dither (drawn at the canvas's size, not upscaled after)
		ditherOn: uniform( 1 ),
		// the player's brightness: the exponent on the canvas's display values (1 the image as graded)
		gamma: uniform( 1 ),
		// an HDR load's (HdrOutput.ts): the SDR tone curve's value and slope at an exposed input of 1
		// and the peak in the grade's units; the paper white, a multiple of SDR white
		hdrKnee: uniform( new THREE.Vector3( 0.666, 1, gradedPeak( 4 ) ) ), paperWhite: uniform( 1 ),
		// the brightness calibration's screen (`setCalibration`): 0 the image, 1 the dark mark, 2 the
		// mark at the HDR peak `calibrationLevel` (a multiple of SDR white)
		calibration: uniform( 0 ), calibrationLevel: uniform( 4 ),
	};
	private hdrPeak = 4;
	/** `hdr=on` and the browser kept the extended tone mapping (HdrOutput.ts). */
	readonly hdr: boolean;


	private effects: QualityProfile[ 'effects' ] = { ...QUALITY[ DEFAULT_QUALITY ].effects };
	readonly lens = new LensEffects();

	/** Turns the lens's effects on or off on a running page. */
	setEffects( effects: QualityProfile[ 'effects' ] ): void {

		this.effects = { ...effects };
		this.bloom.on = effects.bloom;
		this.flare.on = effects.flare;
		this.lens.set( effects );

	}

	/** The player's brightness: the exponent on the canvas's display values (1 the image as graded,
	 * below 1 brighter). It is a calibration of the display, after the grade, the meter and the
	 * temporal resolve, so nothing in the scene depends on it. */
	setGamma( exponent: number ): void {

		this.u.gamma.value = exponent;

	}

	/**
	 * The player's HDR display: the peak the highlights rise to and the paper white (SDR white's
	 * level), both multiples of the system's SDR white (nothing on an SDR load).
	 */
	setHdr( peak: number, paperWhite: number ): void {

		this.hdrPeak = peak;
		// (the highlights never pass the peak, so the paper white is at most it)
		const top = this.hdr ? Math.max( peak, 1 ) : 1, paper = Math.min( this.hdr ? paperWhite : 1, top );
		this.u.paperWhite.value = paper;
		this.u.hdrKnee.value.z = gradedPeak( top / paper );

	}

	/** The brightness calibration's screen in place of the image: `dark` the mark just above black,
	 * which the brightness bends; `peak` (HDR) the mark at `level` times SDR white over a background
	 * past the display's peak; null the image. */
	setCalibration( mode: 'dark' | 'peak' | null, level = this.hdrPeak ): void {

		this.u.calibration.value = mode === 'dark' ? 1 : mode === 'peak' && this.hdr ? 2 : 0;
		this.u.calibrationLevel.value = level;

	}

	/**
	 * `temporal`: the tier's resolve settings (Quality.ts `taa`); `movingShadows`: the shadow map
	 * of what moves, where a page has one.
	 */
	constructor( renderer: THREE.WebGPURenderer, readonly sky: Sky, readonly look: DisplayTables, sunShadow: SunShadow, rain?: Rain, options: Partial<PostOptions> = postOptionsFromURL(), temporal?: TemporalSettings, readonly extraPasses: readonly ExtraPass[] = [], mirrorScale = MIRROR_SCALE, readonly movingShadows: MovingShadows | null = null ) {

		this.hdr = HDR && canvasExtended( renderer );
		this.setHdr( this.hdrPeak, 1 );

		this.settings = tuneObject( {
			// (the exposure starts at the sky's exposure by day)
			exposure: sky.exposure.day, exposureOffset: 0,
			curve: tuneObject( { ...look.toneCurve }, { toe: 'post.tone.blackSlope', mid: 'post.tone.midGrey', white: 'post.tone.white' },
				{ toe: { min: 1.5, max: 3 }, mid: { min: 0.12, max: 0.22 }, white: { min: 8, max: 32, scale: 'log' } } ),
			lut: 0, ...look.strengths, night: 0, exposureNight: 0, skyMix: [ 0, 1, 0, 0 ],
		} as PipelineSettings, { bloom: 'post.bloom.strength', vignette: 'post.vignette.strength' },
		{ bloom: { min: 0, max: 2 }, vignette: { min: 0, max: 1.5 } } );
		this.u.bloom.value = look.strengths.bloom;
		this.grade = gradeOf( {}, look.baseGrade );
		this.renderer = renderer;
		this.rain = rain;
		// (a tone curve the solve cannot meet keeps the last good one and reports it)
		const curve = this.settings.curve;
		tuneCheck( [ 'post.tone.blackSlope', 'post.tone.midGrey', 'post.tone.white' ], () => checkToneCurve( solveToneCurve( curve ), curve.white ) );
		// (the exposed mid grey as the default curve shows it, in linear display values: the
		// grade's contrast pivots there)
		fillGradeLut( this.grade, look.toneCurve.mid, this.luts[ 0 ].value as THREE.Data3DTexture );
		this.options = { ...DEFAULT_POST_OPTIONS, ...options };
		this.settled.settle = ( temporal ?? QUALITY[ DEFAULT_QUALITY ].taa ).restSettle;
		const O = this.options;
		this.air = new VolumetricHaze( sunShadow, sky.atmosphere, O.hazeGrid, sky.sunBeamIlluminance, sky.moonBeamIlluminance );
		// the clouds' march ends where this haze closes (sky/CloudKernels.ts `makeMarch`): it reads the medium
		// from uniforms of its own, built before the haze, which the haze writes with its own
		this.air.cloudMedium = sky.clouds.haze;
		// the island's cover hides the haze from the open sky: the rain's collision map (its top,
		// drawn once at load, in every weather), times the ambient probes' sky
		// visibility, which exists only once the ambient stage installs the volume with the world, so the
		// shadow kernels that read it compile then (`compileHazeShadow`), not in the warm-up (the
		// probes baked again round what people built raise a scene event: AmbientVolume.ts)
		if ( rain ) {

			const collision = rain.collision;
			this.air.setCover( { topAt: collision.topAt, seaLevel: collision.waterLevel, get version() { return collision.version; }, skyVisibility: ambientSkyVisibility, late: true } );

		}
		// the sky fogs itself (the composite leaves its pixels), its own ray with the dome's thin haze,
		sky.fogDome( ( d, distance ) => this.air.skyHaze( d, distance, undefined, true ) );
		// and its panoramas from the sea's level: the seen one and the probe's as the dome takes the
		// haze, the land's light without the fog layer (Sky.ts `fogEnvironment`)
		sky.fogEnvironment( ( d, distance ) => this.air.openSky( d, 0, sky, distance ), ( d, distance ) => this.air.openSky( d, 0, sky, distance, false ) );
		const g = this.graph = new FrameGraph<PipelineFrame>( renderer, { sceneSamples: 1, legacyDiscard: [], dev: DEV, prime: PRIME } );
		const sceneColor = g.color( 'sceneColor', { size: RENDER, format: THREE.RGBAFormat, type: THREE.HalfFloatType } );
		const sceneDepth = g.depth( 'sceneDepth', { size: RENDER, type: THREE.FloatType } );
		const linearDepth = g.color( 'linearDepth', { size: RENDER, format: THREE.RGFormat, type: THREE.FloatType } );
		const opaqueColor = g.color( 'opaqueColor', { size: RENDER, format: THREE.RGBAFormat, type: THREE.HalfFloatType } );
		const surfaceDepth = g.color( 'surfaceDepth', { size: RENDER, format: THREE.RedFormat, type: THREE.FloatType } );
		const velocity = TEMPORAL ? g.color( 'velocity', { size: RENDER, format: THREE.RGBAFormat, type: THREE.HalfFloatType } ) : null;
		const opaqueVelocity = FSR3 ? g.color( 'opaqueVelocity', { size: RENDER, format: THREE.RGBAFormat, type: THREE.HalfFloatType } ) : null;
		const meterLight = g.color( METER_LIGHT, { size: RENDER, format: THREE.RedFormat, type: THREE.HalfFloatType } );
		const exposureState = g.color( 'exposureState', { size: EXPOSURE_TEXEL, format: THREE.RGBAFormat, type: THREE.FloatType } );
		const exposureStatePrev = g.color( 'exposureStatePrev', { size: EXPOSURE_TEXEL, format: THREE.RGBAFormat, type: THREE.FloatType }, true );
		// (persistent: zero until it is written, so FSR's binding never changes)
		const veilReactive = FSR3 ? g.color( 'veilReactive', { size: RENDER, format: THREE.RedFormat, type: THREE.HalfFloatType }, true ) : null;
		const hdr = O.compositeOnce ? g.color( 'hdr', { size: RENDER, format: THREE.RGBAFormat, type: THREE.HalfFloatType } ) : null;
		// (under the temporal modes the sharp image and the display pass run on the resolve's image,
		// at the canvas's size)
		const sharp = g.color( 'sharp', { size: TEMPORAL ? CANVAS : RENDER, format: THREE.RGBAFormat, type: THREE.HalfFloatType } );
		// (under the temporal modes in half float: display values, which the copy to the canvas
		// rounds to 8 bits; a float target there would take twice the memory)
		const display = g.color( 'display', { size: TEMPORAL ? CANVAS : RENDER, format: THREE.RGBAFormat, type: TEMPORAL ? THREE.HalfFloatType : THREE.FloatType } );
		const easu = O.fsrPort && ! TEMPORAL ? g.color( 'FSR.easu', { size: { of: 'canvas' }, format: THREE.RGBAFormat, type: THREE.HalfFloatType } ) : null;
		const canvas = g.import( 'canvas', null, { of: 'canvas' } );
		// `meadowCoverage` is the colour the vegetation's depth pass draws beside the scene's depth
		// (three's targets carry one; never read).
		const meadowCoverage = MEADOW_SHADOWS ? g.color( 'meadowCoverage', { size: RENDER, format: THREE.RGBAFormat, type: THREE.UnsignedByteType } ) : null;
		const meadowDepth = MEADOW_SHADOWS ? g.color( 'meadowDepth', { size: RENDER, format: SS_SHADOW ? THREE.RGFormat : THREE.RedFormat, type: THREE.FloatType } ) : null;
		// (over the whole scene the shadow has the nearest view z and its surface's thickness
		// beside it, which the ground marches over)
		const meadowShadowMap = MEADOW_SHADOWS ? g.color( 'meadowShadows', SS_SHADOW ? { size: RENDER, format: THREE.RGBAFormat, type: THREE.HalfFloatType, filter: 'nearest' } : { size: RENDER, format: THREE.RedFormat, type: THREE.UnsignedByteType, filter: 'nearest' } ) : null;
		// The ambient occlusion's targets (GTAO.ts); the meadow's screen-space shadows read the
		// opaque copies too over the whole scene.
		const half: SizeClass = { of: 'render', divisor: 2 };
		const OPAQUE_PREPASS = GTAO || SS_SHADOW;
		const gtaoOpaque = OPAQUE_PREPASS ? g.color( 'gtaoOpaque', { size: half, format: SS_SHADOW ? THREE.RGFormat : THREE.RedFormat, type: THREE.FloatType, filter: 'nearest' } ) : null;
		const gtaoOpaqueDepth = OPAQUE_PREPASS ? g.depth( 'gtaoOpaqueDepth', { size: half, type: THREE.FloatType } ) : null;
		const gtaoDepth = GTAO ? g.color( 'gtaoDepth', { size: half, format: THREE.RedFormat, type: THREE.FloatType, filter: 'nearest' } ) : null;
		const gtaoRaw = GTAO ? g.color( 'gtaoRaw', { size: half, format: THREE.RGFormat, type: THREE.HalfFloatType, filter: 'nearest' } ) : null;
		const gtaoBlur = GTAO ? g.color( 'gtaoBlur', { size: half, format: THREE.RGFormat, type: THREE.HalfFloatType, filter: 'nearest' } ) : null;
		const gtao = GTAO ? g.color( 'gtao', { size: half, format: THREE.RGFormat, type: THREE.HalfFloatType, filter: 'nearest' } ) : null;
		this.resources = { meadowCoverage, meadowDepth, meadowShadows: meadowShadowMap, gtaoOpaque, gtaoOpaqueDepth, gtaoDepth, gtaoRaw, gtaoBlur, gtao, sceneColor, sceneDepth, linearDepth, opaqueColor, surfaceDepth, velocity, opaqueVelocity, meterLight, exposureState, exposureStatePrev, veilReactive, hdr, sharp, display, easu, canvas };
		// made now, as the probes, the warm-ups and the water's textures need them before the first
		// frame
		g.renderTarget( velocity ? [ sceneColor, velocity, meterLight ] : [ sceneColor, meterLight ], sceneDepth );
		for ( const h of [ linearDepth, opaqueColor, display ] ) g.renderTarget( [ h ] );
		if ( opaqueVelocity ) g.renderTarget( [ opaqueVelocity ] );
		g.renderTarget( [ surfaceDepth ] );
		if ( meadowCoverage && meadowDepth && meadowShadowMap ) {

			g.renderTarget( [ meadowCoverage ], sceneDepth );
			g.renderTarget( [ meadowDepth ] );
			g.renderTarget( [ meadowShadowMap ] );
			meadowShadows.value = g.texture( meadowShadowMap );
			meadowDepthMap.value = g.texture( meadowDepth );

		}
		if ( gtaoOpaque && gtaoOpaqueDepth ) g.renderTarget( [ gtaoOpaque ], gtaoOpaqueDepth );
		if ( gtaoDepth && gtaoRaw && gtaoBlur && gtao ) {

			for ( const h of [ gtaoDepth, gtaoRaw, gtaoBlur, gtao ] ) g.renderTarget( [ h ] );
			gtaoMap.value = g.texture( gtao );

		}
		// (the sky's haze toward the mirror's sky as the seen panorama's, with the displayed deck's
		// light: VolumetricHaze.ts `openSky`)
		this.seaMirror = new SeaMirror( g as unknown as FrameGraph<unknown>, sky, ( d, distance ) => this.air.openSky( d, 0, sky, distance, true, true, HAZE_SLICES ), mirrorScale );
		this.textures = {
			opaqueColor: g.texture( opaqueColor ), linearDepth: g.texture( linearDepth ), surfaceDepth: g.texture( surfaceDepth ),
		};
		// the graph's shared extent uniforms (set with the targets' own sizes)
		const renderSize = g.extent( RENDER );
		const u = this.u;
		// the frame's exposure of what hdr holds: 2^EV, the state's x, over the pre-exposure 2^P
		// hdr already carries (PreExposure.ts). Each call makes a new read: FSR 3's accessors take
		// it so (Bindings.ts)
		const exposureRead = () => exp2( ( textureLoad( texture( g.texture( exposureState ) ), ivec2( 0 ) ) as unknown as V4 ).x ).mul( preExposure.inverse );
		const exposure = exposureRead();
		// The depth's view z. The sky stays far away (-1e5).
		const viewZ = ( coord: V2, d: F ) => {

			const z = float( - 1e5 ).toVar();
			If( d.lessThan( 0.999999 ), () => {

				const q = coord.div( renderSize );
				const v = u.projInv.mul( vec4( q.x.mul( 2 ).sub( 1 ), float( 1 ).sub( q.y ).mul( 2 ).sub( 1 ), d, 1 ) ).toVar();
				z.assign( v.z.div( v.w ) );

			} );
			return z;

		};
		const depthMap = texture( g.texture( sceneDepth ) );
		// (the third argument is the mip level)
		const depthAt = ( coord: V2 ) => textureLoad( depthMap, ivec2( coord ), int( 0 ) ) as unknown as F;
		// The opaque pass's view z, in both channels: what reads the depth at a point (the water's
		// traces, rain, spray and the haze) reads r, the water's view of what lies behind it g.
		const resolveMat = new THREE.NodeMaterial();
		resolveMat.fragmentNode = Fn( () => {

			const coord = screenCoordinate.xy;
			const z = viewZ( coord, depthAt( coord ).toVar() );
			return vec4( z, z, 0, 0 );

		} )();
		this.depthQuad = new THREE.QuadMesh( resolveMat );
		if ( meadowDepth ) {

			const opaque = SS_SHADOW && gtaoOpaque ? { map: g.texture( gtaoOpaque ), halfSize: g.extent( half ) } : undefined;
			this.meadowDepthQuad = new THREE.QuadMesh( meadowDepthMaterial( g.texture( sceneDepth ), renderSize, u.projInv, opaque ) );
			this.meadowShadowQuad = new THREE.QuadMesh( meadowShadowMaterial( g.texture( meadowDepth ), renderSize, u.proj, u.projInv, u.keyView ) );
			meadowGroundView.size.value = renderSize.value;
			meadowGroundView.proj.value = u.proj.value;
			meadowGroundView.key.value = u.keyView.value;

		}
		if ( gtaoOpaque && gtaoDepth && gtaoRaw && gtaoBlur ) {

			gtaoView.size.value = g.extent( half ).value;
			gtaoView.render.value = renderSize.value;
			this.gtaoQuads = {
				depth: new THREE.QuadMesh( gtaoDepthMaterial( g.texture( sceneDepth ), g.texture( gtaoOpaque ), u.projInv ) ),
				slices: new THREE.QuadMesh( gtaoMaterial( g.texture( gtaoDepth ) ) ),
				blurX: new THREE.QuadMesh( gtaoBlurMaterial( g.texture( gtaoRaw ), g.texture( gtaoDepth ), 1, 0 ) ),
				blurY: new THREE.QuadMesh( gtaoBlurMaterial( g.texture( gtaoBlur ), g.texture( gtaoDepth ), 0, 1 ) ),
			};

		}
		if ( ! TEMPORAL ) {

			const copyMat = new THREE.NodeMaterial();
			copyMat.fragmentNode = textureLoad( texture( g.texture( sceneColor ) ), ivec2( screenCoordinate.xy ) );
			this.copyQuad = new THREE.QuadMesh( copyMat );

		}
		const surfaceMat = new THREE.NodeMaterial();
		surfaceMat.fragmentNode = Fn( () => {

			const coord = screenCoordinate.xy;
			return vec4( viewZ( coord, depthAt( coord ).toVar() ) );

		} )();
		this.surfaceQuad = new THREE.QuadMesh( surfaceMat );

		buildDisplay( this, { temporal, renderSize, exposureRead, exposure, dev: DEV } );
		declarePasses( this );
		if ( TEMPORAL ) {

			// The jitter shifts the camera's projection through the scene half (the graph's
			// jittered span) and is undone after it; the post passes reconstruct positions with the
			// inverse the frame was drawn with, set once the jitter is on: the composite's own and
			// the haze's rays (the froxel grid itself stays unjittered).
			jitter.mode = FSR3 ? 'fsr3' : 'gt';
			g.hooks.jitterBegin = ( f ) => {

				jitter.begin( f.camera );
				const inverse = f.camera.projectionMatrixInverse;
				this.u.projInv.value.copy( inverse );
				this.u.proj.value.copy( f.camera.projectionMatrix );
				if ( GTAO ) gtaoProjection( f.camera, gtaoView.proj.value );
				this.air.setProjectionInverse( inverse );

			};
			g.hooks.jitterEnd = ( f ) => jitter.end( f.camera );

		}
		g.compile();
		// What nothing reads later is discarded: the graph's attachment ops discard an attachment in
		// the last pass that draws into it, derived per frame from the passes that run (the legacy
		// table, `fgOps=legacy`, stores everything). WebGPU lets a pass load its attachments and
		// still discard them, which three r187 offers only together with a clear, so AttachmentOps
		// rewrites the stores as three hands each pass's descriptor to WebGPU.
		g.attachmentOps.install();

	}

	waveMaps: WaveMaps | null = null;
	shoreWaves: ShoreWaves | null = null;

	// null without a field
	displacement: { field: ResourceHandle; previous: ResourceHandle | null } | null = null;

	/**
	 * Whether the clip tools step a clip (assemble/StartScene.ts): the exposure then snaps every
	 * frame.
	 */
	clipping: () => boolean = () => false;

	setSize( w: number, h: number, outputWidth = w, outputHeight = h ): void {

		this.width = w; this.height = h;
		this.outputWidth = Math.max( outputWidth, w ); this.outputHeight = Math.max( outputHeight, h );
		this.graph.setExtents( { render: { width: w, height: h }, canvas: { width: outputWidth, height: outputHeight } } );

	}

	get sceneRT(): THREE.RenderTarget {

		return this.graph.target( this.resources.sceneColor );

	}

	get depthRT(): THREE.RenderTarget {

		return this.graph.target( this.resources.linearDepth );

	}

	get opaqueRT(): THREE.RenderTarget {

		return this.graph.target( this.resources.opaqueColor );

	}

	get surfaceRT(): THREE.RenderTarget {

		return this.graph.target( this.resources.surfaceDepth );

	}

	/** What resolves the frame against its history and owns its rest: FSR 3 or the ground truth
	 * (null under off). */
	get resolver(): Fsr3Upscaler | GroundTruth | null {

		return this.fsr3 ?? this.groundTruth;

	}

	/**
	 * Whether the frame is rendered below the canvas's resolution and upscaled by the output
	 * passes, never under the temporal modes.
	 */
	get upscaling(): boolean {

		return ! TEMPORAL && ( this.outputWidth !== this.width || this.outputHeight !== this.height );

	}

	render( frame: PipelineFrame ): void {

		const camera = frame.camera;
		const u = this.u;
		// the P the last reading asks for, before the rests read the epoch it may bump
		preExposure.beginFrame();
		camera.updateMatrixWorld();
		u.projInv.value.copy( ( camera as THREE.PerspectiveCamera ).projectionMatrixInverse );
		u.cameraWorld.value.copy( camera.matrixWorld );
		u.proj.value.copy( camera.projectionMatrix );
		u.view.value.copy( camera.matrixWorldInverse );
		// which screen-space shades run (MeadowShadows.ts `setScreenShade`)
		screenShadowView.meadow.value = meadowShadowsOn() ? 1 : 0;
		screenShadowView.opaque.value = contactShadowsOn() ? 1 : 0;
		gtaoView.enabled.value = gtaoOn() ? 1 : 0;
		if ( frame.keyDirection ) u.keyView.value.copy( frame.keyDirection );
		else u.keyView.value.copy( frame.sun.position ).sub( frame.sun.target.position );
		u.keyView.value.transformDirection( camera.matrixWorldInverse );
		if ( GTAO ) gtaoProjection( camera, gtaoView.proj.value );
		if ( TEMPORAL ) {

			// in this order: the rest picks the jitter; all from the camera unjittered
			this.resolver?.beginFrame( camera, this.width, this.height, this.outputWidth, this.outputHeight, frame.time, frame.temporal );
			jitter.prepare( camera, this.width, this.height, this.outputWidth / this.width, this.outputWidth );
			beginMotionFrame( camera, frame.turnedFrom );
			// (FSR's plan after the cuts, from this frame's jitter)
			this.fsr3?.prepareFrame( camera as THREE.PerspectiveCamera, this.width, this.height, this.outputWidth, this.outputHeight );

		}
		if ( frame.settle ) this.settled.observe( camera, this.width, this.height, this.outputWidth, this.outputHeight, frame.time, frame.settle, this.resolver?.rest ?? null );
		// (the epoch without the pre-exposure's own bumps: PreExposure.ts)
		preExposure.viewFrame( restKey( this.viewKey, camera, this.width, this.height, this.outputWidth, this.outputHeight, frame.time, frame.settle?.signature ?? [], restEpoch.value - preExposure.changes ),
			frame.settle !== undefined && this.settled.sceneQuiet, this.settled.settle );
		const projection = TEMPORAL ? jitter.uniforms.unjitteredProjection.value : camera.projectionMatrix;
		const haze = frame.haze ?? { time: frame.time, signature: [], stable: false };
		this.air.update( camera, projection, this.width, this.height, this.outputWidth, this.outputHeight, haze );
		this.flare.update( camera as THREE.PerspectiveCamera, this.air.transmittance( camera.position.y, this.flare.direction ), projection );
		this.updateDisplay( frame );
		this.lens.beginFrame( frame, camera as THREE.PerspectiveCamera, this.outputHeight );
		this.graph.execute( frame );
		// The exposure this frame ended with, read back for the next pre-exposure, and in debug
		// builds whether it has reached its target, for the settled signal. The copy is queued
		// after this frame's passes, so the reading is this frame's, made at its P.
		if ( ! this.exposureReading ) {

			this.exposureReading = true;
			const ticket = preExposure.ticket( this.resolver?.rest ?? null ), settle = frame.settle !== undefined;
			this.readExposure().then( ( e ) => {

				preExposure.observe( ticket, e.ev );
				if ( settle ) this.exposurePending = Math.abs( e.ev - e.target ) > 0.01;

			}, () => {} ).finally( () => { this.exposureReading = false; } );

		}

	}

	/**
	 * Sets `changes` over the first table's grade and fills the table anew; the caller raises the
	 * scene event (assemble/SceneHandles.ts `setGrade`, the GUI's).
	 */
	setGrade( changes: GradeChanges = {} ): void {

		mergeGrade( this.grade, changes );
		fillGradeLut( this.grade, this.look.toneCurve.mid, this.luts[ 0 ].value as THREE.Data3DTexture );

	}

	/**
	 * Compiles the haze's shadow kernels, which read the ambient probes' sky visibility:
	 * RenderStages.ts `createAmbient` calls it once it has installed the ambient volume, and the
	 * loop waits for it with the warm-up. Registered as kernels of the opaque pass, they compile at
	 * once (the warm-up has started by then).
	 */
	compileHazeShadow(): Promise<void> {

		return this.graph.latent( 'opaque', [], this.air.shadowKernels );

	}

	/** Where the frame's linear scene radiance lies, for its readout (debug/Radiance.ts): `opaque`,
	 * the resolved opaque colour (the lit surfaces and the sky before the sea, the haze and the post
	 * chain), or `hdr`, the composite's output (the sea and the air
	 * over them, before the bloom and the display chain; null where the composite does not run once,
	 * `post=legacy`). Both are stored to the frame's end, which their later readers need. Also
	 * `meterLight`, the metering illuminance (stored while a pass reads it:
	 * the metering histograms, or the debug view, `fgview=meterLight`), and `surfaceDepth`, the nearest surface's view z
	 * (below -9e4: sky), which tells the sky's pixels apart, and `sharp`, the composite with the
	 * bloom added (before the local tone, the tone curve and the grade). */
	radianceSource( source: 'opaque' | 'hdr' | 'sharp' | 'meterLight' | 'surfaceDepth' ): { target: THREE.RenderTarget; index: number } | null {

		const r = this.resources;
		const h = source === 'opaque' ? r.opaqueColor : source === 'hdr' ? r.hdr : source === 'sharp' ? r.sharp : source === 'meterLight' ? r.meterLight : r.surfaceDepth;
		if ( ! h ) return null;
		const target = this.graph.target( h );
		return { target, index: target.textures.indexOf( this.graph.texture( h ) ) };

	}

	/**
	 * The exposure state as the last frame left it, read back: the exposure EV and the target EV_t
	 * (stops), EV's velocity (stops per second), `moved` (1 where that frame's EV differed from the
	 * frame's before), and the factor 2^EV that brings scene radiance to the exposed image.
	 */
	async readExposure(): Promise<{ ev: number; velocity: number; target: number; moved: number; exposure: number }> {

		const target = this.graph.target( this.resources.exposureState );
		const index = target.textures.indexOf( this.graph.texture( this.resources.exposureState ) );
		const px = await this.renderer.readRenderTargetPixelsAsync( target, 0, 0, 1, 1, index ) as Float32Array;
		return { ev: px[ 0 ], velocity: px[ 1 ], target: px[ 2 ], moved: px[ 3 ], exposure: 2 ** px[ 0 ] };

	}

	private updateDisplay( { time }: PipelineFrame ): void {

		const S = this.settings;
		const u = this.u;
		// a debug page may force either (`duskForce`)
		const night = duskForce( 'displayNight', S.night ), exposureNight = duskForce( 'exposureNight', S.exposureNight );
		u.lut.value = S.lut;
		u.vignette.value = this.effects.vignette ? S.vignette : 0;
		u.ditherOn.value = this.upscaling ? 0 : 1;
		const cloud = cloudedShare( S.skyMix );
		this.localTone?.update( this.sky.elevation, night, cloud );
		this.bloom.update( this.sky.elevation, night, cloud );
		const ex = this.sky.exposure.keysAt( this.sky.elevation, exposureNight, S.skyMix, this.exposureKeys, this.sky.rising ), mu = this.metering.uniforms;
		mu.key.value = ex.key; mu.highlight.value = ex.highlight; mu.skyShare.value = ex.sky; mu.offset.value = S.exposureOffset;
		// a paused clock (and the test mode, a paused page), a reset or a lost history take the
		// target at once
		const dt = this.exposureTime === null ? 0 : time - this.exposureTime;
		this.exposureTime = time;
		// (a stepped clip snaps every frame: Exposure.ts)
		const clip = this.clipping();
		const reset = this.exposureReset || clip || dt <= 0 || ! this.graph.historyValid( this.resources.exposureStatePrev );
		this.exposureReset = false;
		mu.snap.value = reset ? 1 : 0;
		mu.dt.value = reset ? 0 : dt;
		mu.up.value = ex.adaptUp; mu.down.value = ex.adaptDown;
		u.bloom.value = this.effects.bloom === false ? 0 : S.bloom;
		const D = this.look;
		const shade = keyed( D.shadowContrast, this.sky.elevation, night, this.shade, cloud );
		u.shadePivot.value = 0.18 * 2 ** shade.pivot; u.shadeSlope.value = shade.slope;
		const desaturation = keyed( D.desaturation, this.sky.elevation, night, this.desaturation, cloud, this.sky.rising );
		u.desaturate.value = desaturation.amount; u.desaturateCool.value = desaturation.cool;
		u.purkinje.value = night * D.purkinje.strength;
		u.purkinjeRetina.value = D.purkinje.retina;
		const keyColor = this.sky.keyColor;
		u.purkinjeKey.value = ( 0.2126 * keyColor.r + 0.7152 * keyColor.g + 0.0722 * keyColor.b ) * liftedKeyHeight( this.sky.keyLift, this.sky.keyDir, this.sky.keyIsMoon ) / Math.PI;
		// the day's and the clouded white (DayKeys.ts `keyed`, without the night), overcast's
		// (`whiteOvercast`) over them by overcast's share, then the night's over all by the night's
		// weight, as `keyed` blends it: under no overcast the white is `keyed`'s to the bit
		const white = keyed( D.whiteBalance, this.sky.elevation, 0, this.white, cloud, this.sky.rising );
		const overcast = S.skyMix[ 3 ] ?? 0, atNight = D.whiteBalance.night!;
		for ( const k of [ 'r', 'g', 'b' ] as const ) {

			const v = white[ k ] + ( D.whiteOvercast[ k ] - white[ k ] ) * overcast;
			white[ k ] = v + ( atNight[ k ] - v ) * night;

		}
		u.highlightShare.value = overcast * ( 1 - night );
		const { r, g, b } = white;
		if ( r !== this.toneWhite[ 0 ] || g !== this.toneWhite[ 1 ] || b !== this.toneWhite[ 2 ] ) {

			this.toneWhite = [ r, g, b ];
			u.balance.value.copy( whiteBalance( [ r, g, b ] ) );
			u.toneIn.value.copy( TONE_SPACE.input ).multiply( u.balance.value );

		}
		const C = S.curve;
		const key = `${ C.toe } ${ C.mid } ${ C.white }`;
		if ( key !== this.toneCurveKey ) {

			this.toneCurveKey = key;
			const k = solveToneCurve( C );
			// a set the solve cannot meet (a pole or a fold in range: settings far from the
			// default, as the GUI can reach) keeps the last good curve; the default must pass
			const failed = checkToneCurve( k, C.white );
			if ( failed && DEV && key === `${ D.toneCurve.toe } ${ D.toneCurve.mid } ${ D.toneCurve.white }` ) throw new Error( `tone curve ${ key }: ${ failed }` );
			if ( failed ) console.warn( `tone curve ${ key }: ${ failed }; the last good curve stays` );
			else {

				u.toneNum.value.set( k[ 0 ], k[ 1 ], k[ 2 ] );
				u.toneDen.value.set( k[ 3 ], k[ 4 ], k[ 5 ] );
				const knee = kneeOf( k );
				u.hdrKnee.value.x = knee.y1;
				u.hdrKnee.value.y = knee.slope;

			}

		}

	}

}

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
import { LightShafts } from './LightShafts.ts';
import { FSR } from './FSR.ts';
import type { PhysicalBloom } from './PhysicalBloom.ts';
import type { Metering } from './Metering.ts';
import { cloudedShare } from '../sky/Weather.ts';
import { FSR3, FSR3_SPECIALISED, TEMPORAL } from './Antialiasing.ts';
import { beginMotionFrame, METER_LIGHT, onTaaCut } from './Motion.ts';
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
import { ambientSkyVisibility, ambientVersion } from '../lighting/AmbientSample.ts';
import { liftedKeyHeight } from '../lighting/KeyLift.ts';
import { duskForce } from '../sky/DayCycle.ts';
import type { Rain } from '../weather/Rain.ts';
import { debugFlags } from '../debug/DebugFlags.ts';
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
import { buildDisplay, NIGHT, TONE_SPACE } from './PipelineDisplay.ts';
import { LensEffects } from './LensEffects.ts';

// The frame's pipeline: the frame graph of its targets and passes, from scene to canvas.
//
// Frame graph:
//   moving shadows (lighting/MovingShadows.ts; the first pass, on a page that has the map): what
//     moves, drawn along the key over the ground the camera sees into a target of its own outside
//     the graph's resources, which every shadow receiver reads through the sun's filter
//   sea mirror (ocean/SeaMirror.ts; in a frame with water seen from above the sea, unjittered in
//     every mode, after the local lights' clusters) ── the haze's table along the mirror's rays, the
//     sky and clouds seen in the sea's mirror (seaMirrorSky), and the scene above the sea drawn by the
//     mirror camera (seaMirror, with mips, and seaMirrorDistance): the water's reflection
//   opaque scene ── sceneRT (one sample, half float, depth): the colour and
//     the metering illuminance (meterLight, an MRT: Motion.ts's sceneMRT)
//   depth resolve ── depthRT (view-space z of the opaque pass, twice)
//   opaque copy ── opaqueRT (the opaque colour: what the water shows below its surface)
//   water ── back into sceneRT, depth-tested against the opaque depth; it reads the
//     sea mirror's images
//   surface resolve ── surfaceRT (view-space z of the nearest surface, the sea's included)
//   rain ── into sceneRT (its colour and depth are then discarded: nothing reads them;
//     without rain the water discards the colour and the surface resolve's read keeps the depth)
//   haze (weather/VolumetricHaze.ts): its froxel grid's shadow kernel (skipped while a rest holds it)
//   and its light kernel, which integrates each column into the light volume
//   sky constants: the clouds' mean transmittance over the sun's and the moon's discs, which the
//   flare's visibility reads (Sky.ts discCloudTransmittance, LightShafts.ts `occlusion`), evaluated
//   once into a texel ahead of the scene
//   the scene's extra passes (`ExtraPass`, the constructor's list): passes the pipeline does not
//   know, declared here in the list's order, ahead of the scene passes that draw what they
//   prepare. The island gives the falling leaves' births and fixed steps (world/FallingLeaves.ts:
//   one compute pass over its fixed ring, its own buffers only; a reset's frame prewarms it
//   instead; idle in the test mode)
//   shore surface (ocean/ShoreWaves.ts): the shore's surface field, baked once per change of the
//   scene clock into its own target, which the wave maps and the water read
//   wave maps (ocean/WaveMaps.ts): the long waves' maps round the camera and the caustics (while the
//   sun lights them) into one array target outside the graph's resources, which the materials lit
//   under the water read, its mip chain after the last layer drawn
//   swimmer shadows (lighting/SwimmerShadows.ts): the swimmers that cast, drawn along the refracted
//   sun over the water the camera sees into a target of its own outside the graph's resources,
//   resolved with its mip chain, which the same materials read (none drawn while nothing casts)
//   light shafts: the open sky near the sun, the rays marched toward it (half resolution, while the
//   sun faces the view): the crepuscular rays through the clouds' gaps until the haze reaches them
//   constants: what the post passes take that is the same for every pixel (the flare's visibility,
//   the sun's or the moon's while it is the key: depth taps over its disk times the sky constants'
//   cloud transmittance over it; the rods' colour's retinal scale, Purkinje.ts `purkinjeScale`),
//   evaluated once into a texel
//   composite (haze, rain veil, shafts, the rods' colour by night: Purkinje.ts)
//   ── hdr, once
//   metering: the histograms of hdr's luminance and of meterLight (Metering.ts: one compute pass at
//   a fixed 32 x 16 tiles, its buffer cleared by a small pass before the composite), before the
//   bloom, which reads this frame's exposure
//   meter: the exposure state from the histograms and the sky (Metering.ts, Exposure.ts), one texel,
//   adapted from the previous frame's over the scene clock's step (reset by every cut, in every
//   mode: SceneEvents.ts `onSceneCut`; taken at once on a paused clock), copied at the frame's end
//   for the next frame's meter, and read back (one reading in flight) for the next
//   pre-exposure (PreExposure.ts); while it has not reached its target (debug builds) the page is
//   not settled (`exposurePending`)
//   bloom: the bloom from hdr over its threshold (PhysicalBloom.ts: eight 13-tap downsamples from
//   half the render to 1/256 of it, the first through the threshold, then seven tent upsamples
//   adding each level back at its weight), the flare (the sun's, or the moon's while it is the
//   key) joining its first level (LightShafts.ts flare)
//   sharp (hdr + the bloom at its strength)
//   depth of field, motion blur (LensEffects.ts, while the player's options turn them on; the motion
//   blur under the temporal modes only): the sharp image blurred into lensFocus, then the last of
//   the two into lensMotion; the display pass reads the last one drawn
//   local tone: the sharp image's log luminance (localTone.luma), its bilateral grid and the grid
//   blurred across (localTone.grid, gridX, gridXY: LocalTone.ts), at fixed sizes
//   display: the chromatic aberration (LensEffects.ts), the exposure, the local tone mapping,
//   tidewater's grade (the night's grade, the tone, the vignette), the white balance and the tone curve in their
//   curve space (ToneSpace.ts), the grade's two tables (GradeLut.ts, indexed by the square root of linear light),
//   overcast's highlights toward grey (`highlightGrey`), the BT.709 OETF, the film grain
//   (LensEffects.ts), dither ── displayRT
//   ── copied to the screen
// Under the temporal modes (Antialiasing.ts: aa=taa, the game's TAA, which is FSR 3 specialised for
// this renderer; aa=fsr3, FSR 3 as AMD ships it; aa=gt, the ground truth) the scene half is
// jittered (the sky dome too, with its motion: Sky.ts), and writes the motion
// vectors beside the colour:
//   opaque scene ── sceneColor, velocity and meterLight (an MRT: Motion.ts's sceneMRT), sceneDepth
//   depth resolve ── depthRT
//   water ── sceneColor and velocity (sceneMRT), depth-tested against the opaque depth
//   surface resolve ── surfaceRT (under taa copied at the frame's end into surfaceDepthPrev, the
//     next frame's view of the previous surface for FSR's disocclusion test: fsr3/Specialised.ts)
//   overlay ── the rain and the storm's spray (moved from the water's scene) over the scene, with
//     Motion.ts's overlayMRT: the velocity under them kept
// The composite writes veilReactive beside hdr (under FSR 3), and the resolve runs after the
// composite, before the rest of the post chain:
//   FSR 3 (taa and fsr3: fsr3/Fsr3Upscaler.ts) ── its compute passes (the clears, prepare inputs,
//     the luma and shading-change pyramids, shading change, prepare reactivity, luma instability,
//     accumulate, RCAS) on hdr, the nearest surface's depth, the velocity and veilReactive, into its
//     output: scene radiance at the canvas's size (an import written through storage); the rest's
//     held copy of the last running output (fsr3Held) is read instead while the rest's sequence runs
//   or the ground truth (gt: GroundTruth.ts) ── gtImage: the running mean of hdr over the rest's
//     jitter sequence, kept for the next frame in gtPrevious
//   bloom ── from the resolve's image, its levels at their render-relative sizes
//   sharp (the resolve's image + the bloom) ── at the canvas's size
//   depth of field, motion blur ── at the canvas's size
//   display ── at the canvas's size, the full grade with vignette, tone curve, BT.709 OETF and dither
//     (half float), copied to the canvas by the output pass
// The rain veil's per-pixel reactive weight (veilReactive, R16F at the render's size) is a resource
// of its own FSR reads: the composite pass writes it as a second target beside hdr, the veil's
// opacity at the pixel (Rain.veil) x 1.5, at most 0.6, so FSR trusts its history less only where
// the veil is dense, and the meadow beside it keeps its history.
// Outside the temporal modes every pass runs at the scene's render size or a share of it. When the canvas is larger (a quality
// preset below the display's resolution), displayRT goes through FSR 1 (edge-adaptive upsampling,
// then contrast-adaptive sharpening) to the screen instead, and the dither is added there, at
// display pixels.
// The targets are the frame graph's (graph/FrameGraph.ts): each is declared with its format and
// size class (the render, a share of it, the canvas or fixed), and the graph sizes
// them all from `setSize`'s render and canvas sizes. The passes read their sizes from the graph's
// extent uniforms.
// The graph runs the whole frame as passes that declare what they read and write: the scene half
// (with the meadow's screen-space shadows first the vegetation's depth, its resolve and the
// shadows, MeadowShadows.ts; then opaque over that depth, the depth and copy resolves, water, the
// surface resolve, rain), the haze's two kernels, the light shafts' two passes, the composite's
// constants, the
// composite, the metering histograms (and their clear before the composite), the meter, the bloom (PhysicalBloom.ts: a pass per level), the sharp image, the display pass,
// and the canvas pass, or EASU and the sharpening canvas pass while upscaling. Every pass but the
// scene passes and the canvas passes is a full-screen quad of its own, and no pass renders another
// inside it (but three's FSR1Node, `post=three-fsr`, in its canvas pass). Each pass that runs only
// now and then (rain, the haze's shadow, the light shafts, either output) says when by a predicate
// the graph evaluates at the frame's start. A pass whose output weighs nothing in what reads it (the
// shafts without the sun toward the view) is skipped rather than drawn and multiplied by 0; its
// reader reads it optionally and gets what it last held, finite, times 0. The
// `post=` legacy switches are variants of the graph, chosen as it is built.
// At startup the graph's warm-up (`graph.warm`, from RenderStages.ts `createSeaAndPipeline`) compiles every pass, so one that
// first runs later (the rain, the upscale) builds nothing then.
// Where the parts are: the graph's structural choices (`PostOptions`, `?post=`) in PostOptions.ts;
// the display chain's materials, built in the constructor's place for them, in PipelineDisplay.ts
// (`buildDisplay`), and their numbers chosen for the look in the display's tables the pipeline is
// made with (`look`: look/DisplayLook.ts `createDisplayTables`); the passes above,
// declared in order once the materials are built, in PipelinePasses.ts (`declarePasses`). This file
// keeps the targets, the constructor's steps, the sizes and the per-frame updates.

//
// Rules (the look itself is in docs/design/art-direction.md):
// - Sizes are owned by the graph (graph/FrameGraph.ts): it sizes every target by its size class
//   from `setSize` (the render; a share of it: the shafts' halves, the bloom's levels; the canvas: FSR's EASU target; fixed: the haze's volumes), and every pass reads
//   its sizes from the graph's shared extent uniforms (`graph.extent( cls )`, `graph.texel( cls )`
//   for one over it), never from a copy of its own. Declare a new target on the graph with its
//   class, and new post work as a pass of its own drawing into it, not as an rtt() inside another
//   pass's material (three sizes an rtt() to the canvas, not the render, and runs it out of the
//   graph's sight). A target three makes itself (a bloom chain's) is imported into the graph and
//   follows the render through `graph.onResize`.
// - The graph's attachment ops are derived each frame from the passes that run and the reads they
//   declare (graph/AttachmentOps.ts): with rain the water stores `sceneRT` for the rain, which
//   then discards colour and depth; without it the water discards the
//   colour and keeps the depth the surface resolve reads. So every texture a pass
//   binds from the scene target (colour, depth) must be declared (`read`,
//   `readOptional`): an undeclared read of a discarded attachment shows garbage, and one between
//   the water and the rain sees the scene without the sea.
// - `render` is `graph.execute`: the haze's kernels and the
//   output and FSR passes are graph passes too (the `post=` switches choose which are declared at
//   load), so new frame work goes in as a pass, not as a call around the graph. A pass that
//   declares no depth clears whatever depth its target holds outside the graph (the canvas's, and
//   the targets three's nodes draw into inside a pass), as three's defaults do; declare the depth
//   to keep it.
// - The water cannot sample the target it draws into: it reads `opaqueRT` and `depthRT`. Post
//   passes read `surfaceRT`, the nearest surface's depth with the sea's included (the surface
//   resolve). The scene's depth is read with `textureLoad` at mip level 0. View z below -9e4 is sky.
// - In a full-screen pass the camera nodes are the pass's own camera: the scene camera's matrices
//   come in as uniforms.
// - The metering illuminance (`meterLight`, METER_LIGHT: R16F at the render's size, the scene
//   target's attachment after the colour and, under the temporal modes, the velocity) holds per
//   pixel M = Y( E ) / pi in scene units of luminance, unexposed: the luminance a white Lambertian
//   surface would show there under the pixel's incident light E (the key with its shadow and
//   cosine, the sky's and the ambient volume's diffuse light with its occlusion, the ground bounce;
//   no albedo, specular, emission or air in front). Who writes it: every lit material its own M,
//   gathered from its lighting model's terms (lighting/MeterLight.ts, marked by `writeMeter`, its
//   MRT node merged through Motion.ts `meterOutput`), and the water the M of its surface (its
//   `outputStruct`'s meter: the sky's upper hemisphere and the sun on it), and the sky dome one
//   value on all its pixels, the sky's geometric-mean luminance times METER_SKY (Sky.ts, the same
//   log the exposure's sky term reads: shared.ts `skyMeterLog2`); every pixel nothing draws keeps
//   the clear value 0. Only an exact 0 is no reading, which the readers skip. The rain and the overlay pass leave it as it
//   is; a transparent draw in the opaque or the water pass (the lightning's bolt, the spray in
//   aa=off's water pass) writes 0 there, accepted: a one-channel attachment cannot blend (Motion.ts),
//   and those few pixels drop out of the meter. Its reader is the metering histograms
//   (Metering.ts), whose read keeps it stored. Like the colour it is stored pre-exposed (PreExposure.ts: every writer multiplies by
//   2^P, one uniform per frame, P a whole number of stops from the last exposure read back), and
//   the meter divides 2^P back out, so it works in absolute log2 of these units. Half float is
//   normal from 2^-14 and at most 65504 (`__PONLAI__.radiance` with `range`, debug/Radiance.ts,
//   reads the share outside over the non-sky pixels). Unscaled, on a clear night 62 % of `hdr`'s
//   non-sky pixels fell below 2^-14 in the island view and 45 % in the horizon view, and 2.3 % and
//   0.6 % of meterLight's (the night's M runs about 2^-16 to 2^-7), and they were stored a little
//   dark: the night's and the dusk's images came out up to about 0.8 of an 8-bit level brighter
//   once pre-exposed. With pre-exposure none of either falls below 2^-14 there (the night's
//   smallest stored values sit about 3.5 stops above it in hdr, 7 in meterLight), and at noon the
//   largest non-sky hdr value is stored about 2.5 stops below the top; the sun's disc is held at
//   65504.
// - The display chain is tidewater's with our tone curve (ToneCurve.ts) and, over it, the local
//   tone mapping, curve space and white balance after Patry, "Real-Time Samurai Cinema" (SIGGRAPH
//   2021), in this order: the desaturation (`desaturation`) and the local tone mapping first
//   (LocalTone.ts: a function of the frame, nothing kept between frames), one
//   curve and grade (the shadows' contrast, `shadowContrast`; the tone, TONE, and the night's grade, NIGHT, over it are off by default), then
//   the grade's tables (GradeLut.ts, indexed by the square root of the curve's linear output: the first generated from the grade's parameters, `grade` and
//   `setGrade`, the second the identity), then overcast's highlights toward grey (`highlightGrey`).
//   The curve maps each channel in the
//   space of ToneSpace.ts, AP1 with its red primary moved out, and the white balance is folded
//   into its input matrix (`whiteBalance`, keyed by the sun and the weather; rebuilt only when it changes). The exposure is metered
//   from the frame by the meter pass (Metering.ts, Exposure.ts: the metering illuminance's and the
//   luminance's histograms and the sky's mean luminance, against keyed targets) into the exposure
//   state's texel, which every pass after it loads (`exposure`, 2^( EV - P ) for the pre-exposed
//   hdr; each declares the state as a read), so they all read the same value in the same frame (the composite, before the meter, reads none:
//   the rods' colour takes its retinal scale from the night's light, Purkinje.ts); the clock's and the weather's
//   exposure (`settings.exposure`, DayCycle and Sky) no longer sets the frame's: it stays the
//   level the night sky's own light is tuned against.

// The graph's dev checks (every target at its class's size, the attachment ops that reached
// WebGPU): on the dev server and with `?debug`.
const DEV = import.meta.env.DEV || settings.has( 'debug' );
// The graph's warm-up renders the passes it cannot compile once at startup (`fgPrime=0`: not, for
// the check that priming changes no frame).
const PRIME = settings.get( 'fgPrime' ) !== '0';
const RENDER: SizeClass = { of: 'render' };
// the exposure state's one texel (Metering.ts)
const EXPOSURE_TEXEL: SizeClass = { of: 'fixed', width: 1, height: 1 };
const CANVAS: SizeClass = { of: 'canvas' };

/** What a frame draws (`Pipeline.render`'s argument). `rainScene`: the rain, while it shows (under the
 * temporal modes with the storm's spray in it). `overlay`: whether the temporal modes' overlay pass
 * draws `rainScene` this frame (rain or spray showing). */
export interface PipelineFrame {
	scene: THREE.Scene; waterScene: THREE.Scene; rainScene?: THREE.Scene; overlay?: boolean; camera: THREE.Camera;
	// the vegetation's depth copies with the meadow's screen-space shadows (VegetationPrepass.ts
	// `prepassScene`)
	prepassScene?: THREE.Scene;
	// the opaque scene's depth copies with the ambient occlusion or the screen-space shadows over the
	// whole scene (post/OpaquePrepass.ts)
	opaquePrepassScene?: THREE.Scene;
	water: { prepare( sun: THREE.DirectionalLight ): void } | null; sun: THREE.DirectionalLight; time: number;
	// the key's shading direction (world, toward the light: lighting/KeyLift.ts), which the
	// meadow's screen-space shadows march along; left out, the light's own
	keyDirection?: THREE.Vector3;
	// the temporal resolve's per-frame inputs from the app (the rest's signature and stability, the
	// scene clock's step)
	temporal?: TemporalFrame;
	// the settled signal's per-frame inputs (Settled.ts; debug builds): left out, it is not observed
	settle?: SettleFrame;
	// the haze's rest inputs (VolumetricHaze.ts: the app's signature and stability); left out, the
	// haze never rests
	haze?: HazeFrame;
	// the point the camera looks at, which the depth of field focuses on (LensEffects.ts); left out,
	// the screen centre's depth
	focusTarget?: THREE.Vector3;
}

type F = THREE.Node<'float'>;
type V2 = THREE.Node<'vec2'>;
type V4 = THREE.Node<'vec4'>;
// what a pass's setup declares its reads and writes on
export type PassBuilder = Parameters<Parameters<FrameGraph<PipelineFrame>[ 'addPass' ]>[ 2 ]>[ 0 ];

export interface PipelineSettings {
	// the clock's and the weather's exposure (DayCycle, Sky): the level the night sky's own light
	// is tuned against, no longer the frame's (Exposure.ts meters that)
	exposure: number;
	// stops over the exposure's target (the GUI's)
	exposureOffset: number;
	// the tone curve's slope at black, the mid grey it shows and the input that shows white
	// (look/DisplayLook.ts `toneCurve`)
	curve: ToneCurve;
	// the grade's two tables (GradeLut.ts, `Pipeline.luts`): 0 the first, 1 the second
	lut: number;
	// tidewater's grade: the bloom's strength and the vignette's
	bloom: number; vignette: number;
	// the lighting's tone over tidewater's grade (0 none, 1 full): highlights a touch golden,
	// shadows a touch teal, the contrast round mid grey softer and the bloom a little stronger
	tone: number;
	// 0 by day, 1 at night (from the clock, FrameStages.ts): how far the night's grade has come in (NIGHT)
	night: number;
	// 0 by day, 1 at night: how far the exposure's night key has come in (sky/DayCycle.ts
	// `exposureNight`, apart from the display's)
	exposureNight: number;
	// the four skies' shares in the sky as it stands (Weather.ts `skyMix`, FrameStages.ts): the clouded
	// day's keys (DayKeys.ts `cloudy`, the cloudy and overcast skies' share)
	skyMix: number[];
}

// The lighting's tone over tidewater's grade (docs/design/art-direction.md, Lighting): a
// photographic image pushed a little toward a painted one. Highlights turn a touch golden and
// shadows a touch teal (by the exposed luminance, so the night takes it as the day), the contrast
// round mid grey softens by a tenth and the bloom strengthens by a quarter. It lifts no black: a
// constant fill in the grade greyed everything below mid grey alike and veiled the frame; the
// shadows' openness comes from the sky light the island takes instead (look/SkyLook.ts
// `clearSkyFill`). 0.5 of the full step was chosen over 0 and 1 by eye. It is off by default
// (docs/design/art-direction.md, Lighting: the lighting keeps the sun's and the sky's own
// balance): with the clear-sky fill light (`clearSkyFill`) it took the light's direction out of the
// meadow. `flags=tone:<t>` sets it at load for A/Bs.
const TONE = Number( debugFlags.tone ?? 0 );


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

	/** The frame graph: it owns the targets below and sizes them. */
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
		surfaceDepth: ResourceHandle; velocity: ResourceHandle | null; meterLight: ResourceHandle; exposureState: ResourceHandle; exposureStatePrev: ResourceHandle; surfaceDepthPrev: ResourceHandle | null; veilReactive: ResourceHandle | null;
		hdr: ResourceHandle | null; sharp: ResourceHandle; display: ResourceHandle;
		easu: ResourceHandle | null; canvas: ResourceHandle;
	};
	readonly air: VolumetricHaze;
	readonly shafts = new LightShafts();
	readonly options: Readonly<PostOptions>;
	/** FSR 3 under taa and fsr3 (Fsr3Upscaler.ts), else null. */
	readonly fsr3: Fsr3Upscaler | null = null;
	/** The ground truth under gt (GroundTruth.ts), else null. */
	readonly groundTruth: GroundTruth | null = null;
	/** Whether the paused page will draw the same frame from now on (Settled.ts). */
	readonly settled = new Settled();

	depthQuad: THREE.QuadMesh;
	// (off: under the temporal modes the opaque copy is a texture copy)
	copyQuad: THREE.QuadMesh | null = null;
	surfaceQuad: THREE.QuadMesh;
	// the meadow's screen-space shadows: the depth's nearest view z and the march (MeadowShadows.ts)
	meadowDepthQuad: THREE.QuadMesh | null = null;
	meadowShadowQuad: THREE.QuadMesh | null = null;
	// the ambient occlusion: the half-resolution view z, the slices and the blur (GTAO.ts)
	gtaoQuads: { depth: THREE.QuadMesh; slices: THREE.QuadMesh; blurX: THREE.QuadMesh; blurY: THREE.QuadMesh } | null = null;
	// the copy of the display pass to the canvas (but while upscaling)
	output: THREE.RenderPipeline | null = null;
	// FSR.ts's sharpening canvas pass after EASU (the fsrPort option), or three's FSR1Node (post=three-fsr)
	upscaledOutput: THREE.RenderPipeline | null = null;
	upscaledOutputThree: THREE.RenderPipeline | null = null;
	fsr: FSR | null = null;
	// the composite of the haze, the rain veil and the shafts over the scene, into hdr (the
	// compositeOnce option)
	compositeQuad: THREE.QuadMesh | null = null;
	// the post passes' per-frame constants, into a texel (`postConstants`)
	constants = {} as { quad: THREE.QuadMesh; output: ResourceHandle };
	// the sky's per-frame constants (the discs' cloud transmittance), into a texel before the scene
	// (`skyConstants`)
	skyConstants = {} as { quad: THREE.QuadMesh; output: ResourceHandle };
	readonly rain: Rain | undefined;
	// the composite and the bloom (the sharp image)
	sharpQuad!: THREE.QuadMesh;
	// the graded image at the render's size, before the copy or upscale to the canvas
	displayQuad!: THREE.QuadMesh;
	// tidewater's physical bloom (PhysicalBloom.ts)
	bloom!: PhysicalBloom;
	private readonly exposureKeys: ExposureKey = { key: 0, highlight: 0, sky: 0, adaptUp: 0.05, adaptDown: 0.05 };
	// the adaptation: reset at the next frame (a cut), the scene clock at the last frame
	exposureReset = true;
	private exposureTime: number | null = null;
	/** Debug builds: the exposure has not yet reached its target (more than 0.01 stop off, as last
	 * read back), which keeps the page's settled signal false (assemble/SceneFrame.ts `pending`). */
	exposurePending = false;
	// a readback of the exposure state is in flight (one at a time)
	private exposureReading = false;
	// what the frame draws from, for the pre-exposure's readings (PreExposure.ts `viewFrame`)
	private readonly viewKey: number[] = [];
	/** The metering histograms and the meter (Metering.ts); without the composite pass
	 * (`post=inline-composite`) no histogram is taken and the meter reads none. */
	metering!: Metering;
	// the local tone mapping (LocalTone.ts; null with `flags=localTone:false`)
	readonly localTone: LocalTone | null = null;
	/** The grade's two tables' base nodes (GradeLut.ts): a table of LUT_SIZE^3 set as a node's
	 * `value` replaces it; `settings.lut` blends from the first to the second. */
	readonly luts = lutNodes();
	/** The first table's grade (GradeLut.ts): `setGrade` changes it and fills the table anew. */
	readonly grade: GradeParams;
	// the shadows' contrast this frame (`shadowContrast`)
	private readonly shade = { pivot: 0, slope: 0 };
	private readonly desaturation = { amount: 0, cool: 0 };
	private readonly white = { r: 1, g: 1, b: 1 };
	// the white the tone curve's input matrix was last built for
	private toneWhite = [ NaN, NaN, NaN ];
	// the tone curve whose coefficients were last solved (ToneCurve.ts)
	private toneCurveKey = '';
	u = {
		// tidewater's grade (the bloom's strength the display's: the constructor sets it)
		bloom: uniform( 0 ), tone: uniform( 0 ), night: uniform( 0 ),
		vignette: uniform( 1 ),
		// the shadows' contrast (`shadowContrast`): its pivot as an exposed luminance, and its slope
		shadePivot: uniform( 0.8 ), shadeSlope: uniform( 0 ),
		// the desaturation before the local gain (`desaturation`)
		desaturate: uniform( 0 ), desaturateCool: uniform( 0 ),
		// overcast's highlights toward grey (`highlightGrey`): overcast's share by day
		highlightShare: uniform( 0 ),
		// the white balance alone (`whiteBalance`), through which the desaturation's cool share reads
		// its colours
		balance: uniform( new THREE.Matrix3() ),
		// the Purkinje shift's weight: the night's times its strength, the key's share of the light
		// its retinal scale is taken from and the retinal illuminance that light is taken to
		// (Purkinje.ts `purkinjeScale`)
		purkinje: uniform( 0 ), purkinjeKey: uniform( 0 ), purkinjeRetina: uniform( 1 ),
		// the tone curve's input matrix (the white balance in it) and output matrix
		toneIn: uniform( new THREE.Matrix3() ), toneOut: uniform( TONE_SPACE.output ),
		// the tone curve's numerator's a, b, c and its denominator's d, e, f (ToneCurve.ts)
		toneNum: uniform( new THREE.Vector3() ), toneDen: uniform( new THREE.Vector3() ),
		// the blend toward the grade's second table
		lut: uniform( 0 ),
		// the scene camera's (inside a full-screen pass the camera nodes refer to the pass's own camera)
		projInv: uniform( new THREE.Matrix4() ), cameraWorld: uniform( new THREE.Matrix4() ),
		proj: uniform( new THREE.Matrix4() ), view: uniform( new THREE.Matrix4() ),
		// the key light's direction in the scene camera's view space (the meadow's screen-space shadows)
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
	// the HDR peak the player set, a multiple of SDR white (`setHdr`)
	private hdrPeak = 4;
	/** Whether this load draws to an HDR canvas the display shows past SDR white: `hdr=on` and the
	 * browser kept the extended tone mapping (HdrOutput.ts). */
	readonly hdr: boolean;


	// the lens's effects the player's options leave on (Quality.ts `effects`)
	private effects: QualityProfile[ 'effects' ] = { ...QUALITY[ DEFAULT_QUALITY ].effects };
	/** The depth of field, the motion blur, the film grain and the chromatic aberration
	 * (LensEffects.ts). */
	readonly lens = new LensEffects();

	/** Turns the lens's effects on or off on a running page: the bloom's passes are skipped and its
	 * strength is 0, the flare joins the bloom with a weight of 0, the vignette's strength is 0; the
	 * depth of field's and the motion blur's passes are skipped, the grain's and the aberration's
	 * strengths are 0 (LensEffects.ts). */
	setEffects( effects: QualityProfile[ 'effects' ] ): void {

		this.effects = { ...effects };
		this.bloom.on = effects.bloom;
		this.shafts.flareOn = effects.flare;
		this.lens.set( effects );

	}

	/** The player's brightness: the exponent on the canvas's display values (1 the image as graded,
	 * below 1 brighter). It is a calibration of the display, after the grade, the meter and the
	 * temporal resolve, so nothing in the scene depends on it. */
	setGamma( exponent: number ): void {

		this.u.gamma.value = exponent;

	}

	/** The player's HDR display: the peak the highlights rise to and the paper white (SDR white's
	 * level), both multiples of the system's SDR white (HdrOutput.ts; nothing on an SDR load). */
	setHdr( peak: number, paperWhite: number ): void {

		this.hdrPeak = peak;
		// (a canvas the browser shows only to 1 takes the shoulder into SDR white; the paper white is
		// at most the peak, which the highlights never pass)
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

	/** `look`: the display's tables (look/DisplayLook.ts `createDisplayTables`); `temporal`: the
	 * tier's resolve settings (Quality.ts `taa`); `extraPasses`: ExtraPass.ts; `movingShadows`: the
	 * shadow map of what moves, drawn by its pass where a page has one (lighting/MovingShadows.ts). */
	constructor( renderer: THREE.WebGPURenderer, readonly sky: Sky, readonly look: DisplayTables, sunShadow: SunShadow, rain?: Rain, options: Partial<PostOptions> = postOptionsFromURL(), temporal?: TemporalSettings, readonly extraPasses: readonly ExtraPass[] = [], mirrorScale = MIRROR_SCALE, readonly movingShadows: MovingShadows | null = null ) {

		this.hdr = HDR && canvasExtended( renderer );
		this.setHdr( this.hdrPeak, 1 );

		// (the bloom's and the vignette's strengths tunable on debug pages, debug/Tune.ts:
		// `post.bloom.strength`, `post.vignette.strength`)
		this.settings = tuneObject( {
			// (the exposure starts at the sky's exposure by day)
			exposure: sky.exposure.day, exposureOffset: 0,
			// (tunable on debug pages, debug/Tune.ts: `post.tone.blackSlope`, `midGrey`, `white`)
			curve: tuneObject( { ...look.toneCurve }, { toe: 'post.tone.blackSlope', mid: 'post.tone.midGrey', white: 'post.tone.white' },
				{ toe: { min: 1.5, max: 3 }, mid: { min: 0.12, max: 0.22 }, white: { min: 8, max: 32, scale: 'log' } } ),
			lut: 0, ...look.strengths, tone: TONE, night: 0, exposureNight: 0, skyMix: [ 0, 1, 0, 0 ],
		} as PipelineSettings, { bloom: 'post.bloom.strength', vignette: 'post.vignette.strength' },
		{ bloom: { min: 0, max: 2 }, vignette: { min: 0, max: 1.5 } } );
		this.u.bloom.value = look.strengths.bloom;
		this.grade = gradeOf( {}, look.baseGrade );
		this.renderer = renderer;
		this.rain = rain;
		// (a tone curve the solve cannot meet keeps the last good one and reports it, debug/Tune.ts)
		const curve = this.settings.curve;
		tuneCheck( [ 'post.tone.blackSlope', 'post.tone.midGrey', 'post.tone.white' ], () => checkToneCurve( solveToneCurve( curve ), curve.white ) );
		// (the exposed mid grey as the default curve shows it, in linear display values: the grade's
		// contrast pivots there, GradeLut.ts)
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
		// shadow kernels that read it compile then (`compileHazeShadow`), not in the warm-up; its
		// version rises with either's (both only rise), so the haze's rest starts again when the
		// probes are baked again round what people built
		if ( rain ) {

			const collision = rain.collision;
			this.air.setCover( { topAt: collision.topAt, seaLevel: collision.waterLevel, get version() { return collision.version + ambientVersion(); }, skyVisibility: ambientSkyVisibility, late: true } );

		}
		// the sky fogs itself (the composite leaves its pixels), its own ray with the dome's thin haze,
		sky.fogDome( ( d, distance ) => this.air.skyHaze( d, distance, undefined, true ) );
		// and its panoramas from the sea's level: the seen one and the probe's as the dome takes the
		// haze, the land's light without the fog layer (Sky.ts `fogEnvironment`)
		sky.fogEnvironment( ( d, distance ) => this.air.openSky( d, 0, sky, distance ), ( d, distance ) => this.air.openSky( d, 0, sky, distance, false ) );
		// The scene's target: half-float colour and float depth, one sample, then the resolves the
		// water and the post passes read.
		const g = this.graph = new FrameGraph<PipelineFrame>( renderer, { sceneSamples: 1, legacyDiscard: [], dev: DEV, prime: PRIME } );
		const sceneColor = g.color( 'sceneColor', { size: RENDER, format: THREE.RGBAFormat, type: THREE.HalfFloatType } );
		const sceneDepth = g.depth( 'sceneDepth', { size: RENDER, type: THREE.FloatType } );
		const linearDepth = g.color( 'linearDepth', { size: RENDER, format: THREE.RGFormat, type: THREE.FloatType } );
		const opaqueColor = g.color( 'opaqueColor', { size: RENDER, format: THREE.RGBAFormat, type: THREE.HalfFloatType } );
		const surfaceDepth = g.color( 'surfaceDepth', { size: RENDER, format: THREE.RedFormat, type: THREE.FloatType } );
		// The temporal modes' motion vectors (rg: the NDC motion since the previous frame, b: the
		// surface's class, a: its reactive weight; Motion.ts), and the nearest surface's depth of the
		// previous frame, for the resolve's disocclusion test (a copy at the frame's end).
		const velocity = TEMPORAL ? g.color( 'velocity', { size: RENDER, format: THREE.RGBAFormat, type: THREE.HalfFloatType } ) : null;
		// The metering illuminance M (the header's rules), the scene target's last attachment.
		const meterLight = g.color( METER_LIGHT, { size: RENDER, format: THREE.RedFormat, type: THREE.HalfFloatType } );
		// The exposure state ( EV, its velocity, EV_t, moved: Exposure.ts ), one texel the meter writes,
		// and the previous frame's, copied at the frame's end
		const exposureState = g.color( 'exposureState', { size: EXPOSURE_TEXEL, format: THREE.RGBAFormat, type: THREE.FloatType } );
		const exposureStatePrev = g.color( 'exposureStatePrev', { size: EXPOSURE_TEXEL, format: THREE.RGBAFormat, type: THREE.FloatType }, true );
		// (only for the game's TAA, FSR specialised: its disocclusion test, fsr3/Specialised.ts)
		const surfaceDepthPrev = FSR3_SPECIALISED ? g.color( 'surfaceDepthPrev', { size: RENDER, format: THREE.RedFormat, type: THREE.FloatType }, true ) : null;
		// the rain veil's reactive weight per pixel, for FSR, written by the composite (persistent:
		// zero until it is written, so FSR's binding never changes)
		const veilReactive = FSR3 ? g.color( 'veilReactive', { size: RENDER, format: THREE.RedFormat, type: THREE.HalfFloatType }, true ) : null;
		// the composite and the sharp image (half float, as three's rtt() made them)
		const hdr = O.compositeOnce ? g.color( 'hdr', { size: RENDER, format: THREE.RGBAFormat, type: THREE.HalfFloatType } ) : null;
		// (under the temporal modes the sharp image and the display pass run on the resolve's image,
		// at the canvas's size)
		const sharp = g.color( 'sharp', { size: TEMPORAL ? CANVAS : RENDER, format: THREE.RGBAFormat, type: THREE.HalfFloatType } );
		// (under the temporal modes at the canvas's size in half float: display values, which the copy
		// to the canvas rounds to 8 bits; a float target there would take twice the memory)
		const display = g.color( 'display', { size: TEMPORAL ? CANVAS : RENDER, format: THREE.RGBAFormat, type: TEMPORAL ? THREE.HalfFloatType : THREE.FloatType } );
		// the upscale's EASU image (the canvas's size) and the canvas
		const easu = O.fsrPort && ! TEMPORAL ? g.color( 'FSR.easu', { size: { of: 'canvas' }, format: THREE.RGBAFormat, type: THREE.HalfFloatType } ) : null;
		const canvas = g.import( 'canvas', null, { of: 'canvas' } );
		// The meadow's screen-space shadows (MeadowShadows.ts): the colour the vegetation's depth pass
		// draws beside the scene's depth (three's targets carry one; never read), the depth's view z
		// and the shadow.
		const meadowCoverage = MEADOW_SHADOWS ? g.color( 'meadowCoverage', { size: RENDER, format: THREE.RGBAFormat, type: THREE.UnsignedByteType } ) : null;
		const meadowDepth = MEADOW_SHADOWS ? g.color( 'meadowDepth', { size: RENDER, format: SS_SHADOW ? THREE.RGFormat : THREE.RedFormat, type: THREE.FloatType } ) : null;
		// (over the whole scene the depth's nearest view z and its surface's thickness, and the shadow
		// with both beside it, which the ground marches over: MeadowShadows.ts)
		const meadowShadowMap = MEADOW_SHADOWS ? g.color( 'meadowShadows', SS_SHADOW ? { size: RENDER, format: THREE.RGBAFormat, type: THREE.HalfFloatType, filter: 'nearest' } : { size: RENDER, format: THREE.RedFormat, type: THREE.UnsignedByteType, filter: 'nearest' } ) : null;
		// The ambient occlusion (GTAO.ts): at half the render's size, the opaque copies' distance (and
		// over the whole scene their surfaces' thickness, post/OpaquePrepass.ts) and
		// their depth (post/OpaquePrepass.ts; the meadow's screen-space shadows read them too over the whole scene,
		// MeadowShadows.ts `SS_SHADOW`), the view z, the slices' and the blur's ( occlusion, view z )
		const half: SizeClass = { of: 'render', divisor: 2 };
		const OPAQUE_PREPASS = GTAO || SS_SHADOW;
		const gtaoOpaque = OPAQUE_PREPASS ? g.color( 'gtaoOpaque', { size: half, format: SS_SHADOW ? THREE.RGFormat : THREE.RedFormat, type: THREE.FloatType, filter: 'nearest' } ) : null;
		const gtaoOpaqueDepth = OPAQUE_PREPASS ? g.depth( 'gtaoOpaqueDepth', { size: half, type: THREE.FloatType } ) : null;
		const gtaoDepth = GTAO ? g.color( 'gtaoDepth', { size: half, format: THREE.RedFormat, type: THREE.FloatType, filter: 'nearest' } ) : null;
		const gtaoRaw = GTAO ? g.color( 'gtaoRaw', { size: half, format: THREE.RGFormat, type: THREE.HalfFloatType, filter: 'nearest' } ) : null;
		const gtaoBlur = GTAO ? g.color( 'gtaoBlur', { size: half, format: THREE.RGFormat, type: THREE.HalfFloatType, filter: 'nearest' } ) : null;
		const gtao = GTAO ? g.color( 'gtao', { size: half, format: THREE.RGFormat, type: THREE.HalfFloatType, filter: 'nearest' } ) : null;
		this.resources = { meadowCoverage, meadowDepth, meadowShadows: meadowShadowMap, gtaoOpaque, gtaoOpaqueDepth, gtaoDepth, gtaoRaw, gtaoBlur, gtao, sceneColor, sceneDepth, linearDepth, opaqueColor, surfaceDepth, velocity, meterLight, exposureState, exposureStatePrev, surfaceDepthPrev, veilReactive, hdr, sharp, display, easu, canvas };
		// the targets the frame draws into, made now (the probes, the warm-ups and the water's
		// textures need them before the first frame)
		g.renderTarget( velocity ? [ sceneColor, velocity, meterLight ] : [ sceneColor, meterLight ], sceneDepth );
		for ( const h of [ linearDepth, opaqueColor, display ] ) g.renderTarget( [ h ] );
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
		// the sizes the passes read, the graph's shared extent uniforms (set with the targets' own
		// sizes): the render's and the canvas's
		const renderSize = g.extent( RENDER );
		const u = this.u;
		// the frame's exposure of what hdr holds: 2^EV from the exposure state the meter writes
		// (Metering.ts) over the pre-exposure 2^P hdr already carries (PreExposure.ts), read by every
		// pass after the meter (a new read at each call: FSR 3's accessors take it so, Bindings.ts)
		// (the state's x: its EV, Exposure.ts)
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

			// (over the whole scene with the opaque copies' distance, MeadowShadows.ts `SS_SHADOW`)
			const opaque = SS_SHADOW && gtaoOpaque ? { map: g.texture( gtaoOpaque ), halfSize: g.extent( half ) } : undefined;
			this.meadowDepthQuad = new THREE.QuadMesh( meadowDepthMaterial( g.texture( sceneDepth ), renderSize, u.projInv, opaque ) );
			this.meadowShadowQuad = new THREE.QuadMesh( meadowShadowMaterial( g.texture( meadowDepth ), renderSize, u.proj, u.projInv, u.keyView ) );
			// the ground's march (TerrainMaterial.ts) reads the same values
			meadowGroundView.size.value = renderSize.value;
			meadowGroundView.proj.value = u.proj.value;
			meadowGroundView.key.value = u.keyView.value;

		}
		if ( gtaoOpaque && gtaoDepth && gtaoRaw && gtaoBlur ) {

			// (the passes and the receivers read the graph's own extents)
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
		// The nearest surface's view z, the sea's included.
		const surfaceMat = new THREE.NodeMaterial();
		surfaceMat.fragmentNode = Fn( () => {

			const coord = screenCoordinate.xy;
			return vec4( viewZ( coord, depthAt( coord ).toVar() ) );

		} )();
		this.surfaceQuad = new THREE.QuadMesh( surfaceMat );

		buildDisplay( this, { temporal, renderSize, exposureRead, exposure, dev: DEV } );
		declarePasses( this );
		if ( TEMPORAL ) {

			// The jitter shifts the camera's projection through the scene half (the graph's jittered
			// span) and is undone after it; the post passes reconstruct positions with the inverse
			// the frame was drawn with, set once the jitter is on (Jitter.ts): the composite's own, the
			// haze's rays (its composite: the froxel grid itself stays unjittered) and the shafts' (only
			// the sun's position on screen stays unjittered, from `update`).
			jitter.mode = FSR3 ? 'fsr3' : 'gt';
			g.hooks.jitterBegin = ( f ) => {

				jitter.begin( f.camera );
				const inverse = f.camera.projectionMatrixInverse;
				this.u.projInv.value.copy( inverse );
				this.u.proj.value.copy( f.camera.projectionMatrix );
				if ( GTAO ) gtaoProjection( f.camera, gtaoView.proj.value );
				this.air.setProjectionInverse( inverse );
				this.shafts.setProjectionInverse( inverse );

			};
			g.hooks.jitterEnd = ( f ) => jitter.end( f.camera );
			// across a cut the nearest surface's history is no longer the previous frame's
			const surfaceDepthPrev = this.resources.surfaceDepthPrev;
			if ( surfaceDepthPrev ) onTaaCut( () => g.resetHistory( surfaceDepthPrev ) );

		}
		g.compile();
		// What nothing reads later is discarded: the graph's attachment ops discard an attachment in
		// the last pass that draws into it, derived per frame from the passes that run (the legacy
		// table, `fgOps=legacy`, stores everything). WebGPU lets a pass load its attachments and
		// still discard them, which three r187 offers only together with a clear, so AttachmentOps
		// rewrites the stores as three hands each pass's descriptor to WebGPU.
		g.attachmentOps.install();

	}

	/** The wave maps and the caustics (ocean/WaveMaps.ts), baked by their pass while they are set. */
	waveMaps: WaveMaps | null = null;
	/** The shore's waves (ocean/ShoreWaves.ts), whose surface field their pass bakes while they are set. */
	shoreWaves: ShoreWaves | null = null;

	// the displacement field as its pass leaves it, and the previous frame's (null without one)
	displacement: { field: ResourceHandle; previous: ResourceHandle | null } | null = null;

	/** Whether the clip tools step a clip (their global is set: assemble/StartScene.ts): the
	 * exposure then snaps every frame. */
	clipping: () => boolean = () => false;

	/** The scene's render size, and the canvas's when it is larger (the frame is then upscaled). */
	setSize( w: number, h: number, outputWidth = w, outputHeight = h ): void {

		this.width = w; this.height = h;
		this.outputWidth = Math.max( outputWidth, w ); this.outputHeight = Math.max( outputHeight, h );
		// every target by its size class (the bloom's levels, the fixed constants', the upscale's at
		// the canvas), the extent uniforms the passes read their sizes from, and the chain's own
		// passes through their resize hook
		this.graph.setExtents( { render: { width: w, height: h }, canvas: { width: outputWidth, height: outputHeight } } );

	}

	/** The scene's colour and depth (the opaque scene, the water and the rain draw into it). */
	get sceneRT(): THREE.RenderTarget {

		return this.graph.target( this.resources.sceneColor );

	}

	/** The opaque pass's linear view z (r, and the same in g). */
	get depthRT(): THREE.RenderTarget {

		return this.graph.target( this.resources.linearDepth );

	}

	/** The resolved opaque colour (what the water reflects and refracts). */
	get opaqueRT(): THREE.RenderTarget {

		return this.graph.target( this.resources.opaqueColor );

	}

	/** The nearest surface's linear view z, the sea's included. */
	get surfaceRT(): THREE.RenderTarget {

		return this.graph.target( this.resources.surfaceDepth );

	}

	/** The graded image at the render's size (the profiler labels its pass by it). */
	get displayRT(): THREE.RenderTarget {

		return this.graph.target( this.resources.display );

	}

	/** What resolves the frame against its history and owns its rest: FSR 3 or the ground truth
	 * (null under off). */
	get resolver(): Fsr3Upscaler | GroundTruth | null {

		return this.fsr3 ?? this.groundTruth;

	}

	/** Whether the frame is rendered below the canvas's resolution and upscaled by the output passes
	 * (never under the temporal modes: FSR's output already has the canvas's size, and the ground
	 * truth renders at it). */
	get upscaling(): boolean {

		return ! TEMPORAL && ( this.outputWidth !== this.width || this.outputHeight !== this.height );

	}

	/** Renders the frame: its uniforms from the camera and the settings, then the frame graph's
	 * passes (`graph.execute`). */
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
		// which screen-space shades run (MeadowShadows.ts `setScreenShade`): the blades and the ground
		// read the meadow's shadows while they run, the resolve takes the opaque scene's depth while
		// the shadows over the whole scene run, and the occlusion's receivers take it while it runs
		screenShadowView.meadow.value = meadowShadowsOn() ? 1 : 0;
		screenShadowView.opaque.value = contactShadowsOn() ? 1 : 0;
		gtaoView.enabled.value = gtaoOn() ? 1 : 0;
		if ( frame.keyDirection ) u.keyView.value.copy( frame.keyDirection );
		else u.keyView.value.copy( frame.sun.position ).sub( frame.sun.target.position );
		u.keyView.value.transformDirection( camera.matrixWorldInverse );
		if ( GTAO ) gtaoProjection( camera, gtaoView.proj.value );
		if ( TEMPORAL ) {

			// this frame's rest (which picks the rest's jitter), jitter and motion, from the camera as
			// it is (unjittered)
			this.resolver?.beginFrame( camera, this.width, this.height, this.outputWidth, this.outputHeight, frame.time, frame.temporal );
			jitter.prepare( camera, this.width, this.height, this.outputWidth / this.width, this.outputWidth );
			beginMotionFrame( camera );
			// (FSR's plan after the cuts, from this frame's jitter)
			this.fsr3?.prepareFrame( camera as THREE.PerspectiveCamera, this.width, this.height, this.outputWidth, this.outputHeight );

		}
		if ( frame.settle ) this.settled.observe( camera, this.width, this.height, this.outputWidth, this.outputHeight, frame.time, frame.settle, this.resolver?.rest ?? null );
		// (what the frame draws from, its epoch without the pre-exposure's own bumps, and whether the
		// page waits for nothing but the pre-exposure: its readings end `pending` only from a frame of
		// the settled view, PreExposure.ts)
		preExposure.viewFrame( restKey( this.viewKey, camera, this.width, this.height, this.outputWidth, this.outputHeight, frame.time, frame.settle?.signature ?? [], restEpoch.value - preExposure.changes ),
			frame.settle !== undefined && this.settled.sceneQuiet, this.settled.settle );
		const projection = TEMPORAL ? jitter.uniforms.unjitteredProjection.value : camera.projectionMatrix;
		const haze = frame.haze ?? { time: frame.time, signature: [], stable: false };
		this.air.update( camera, projection, this.width, this.height, this.outputWidth, this.outputHeight, haze );
		this.shafts.update( camera as THREE.PerspectiveCamera, this.air.seaLevelExtinction, this.air.transmittance( camera.position.y, this.shafts.flareDirection ), projection );
		this.updateDisplay( frame );
		this.lens.beginFrame( frame, camera as THREE.PerspectiveCamera, this.outputHeight );
		this.graph.execute( frame );
		// The exposure this frame ended with, read back for the next pre-exposure (PreExposure.ts),
		// and in debug builds whether it has reached its target, for the settled signal. (The copy is
		// queued after this frame's passes, so the reading is this frame's, made at its P.)
		if ( ! this.exposureReading ) {

			this.exposureReading = true;
			const ticket = preExposure.ticket( this.resolver?.rest ?? null ), settle = frame.settle !== undefined;
			this.readExposure().then( ( e ) => {

				preExposure.observe( ticket, e.ev );
				if ( settle ) this.exposurePending = Math.abs( e.ev - e.target ) > 0.01;

			}, () => {} ).finally( () => { this.exposureReading = false; } );

		}

	}

	/** Sets `changes` over the first table's grade and fills the table anew (GradeLut.ts); the
	 * caller raises the scene event (assemble/SceneHandles.ts `setGrade`, the GUI's). */
	setGrade( changes: GradeChanges = {} ): void {

		mergeGrade( this.grade, changes );
		fillGradeLut( this.grade, this.look.toneCurve.mid, this.luts[ 0 ].value as THREE.Data3DTexture );

	}

	/** Compiles the haze's shadow kernels, which read the ambient probes' sky visibility: RenderStages.ts
	 * `createAmbient` calls it once it has installed the ambient volume (lighting/AmbientSample.ts), and the loop
	 * waits for it with the warm-up. Registered as kernels of the opaque pass, they compile at once
	 * (the warm-up has started by then). */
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

	/** The exposure state as the last frame left it (Metering.ts, Exposure.ts), read back: the
	 * exposure EV and the target EV_t (stops), EV's velocity (stops per second), `moved` (1 where
	 * that frame's EV differed from the frame's before), and the factor 2^EV that brings scene
	 * radiance to the exposed image (hdr, pre-exposed, takes 2^( EV - P ): PreExposure.ts). */
	async readExposure(): Promise<{ ev: number; velocity: number; target: number; moved: number; exposure: number }> {

		const target = this.graph.target( this.resources.exposureState );
		const index = target.textures.indexOf( this.graph.texture( this.resources.exposureState ) );
		const px = await this.renderer.readRenderTargetPixelsAsync( target, 0, 0, 1, 1, index ) as Float32Array;
		return { ev: px[ 0 ], velocity: px[ 1 ], target: px[ 2 ], moved: px[ 3 ], exposure: 2 ** px[ 0 ] };

	}

	// The display chain's and the canvas pass's uniforms from the settings (the exposure's keys and
	// offset, the grade, the dither).
	private updateDisplay( { time }: PipelineFrame ): void {

		const S = this.settings;
		const u = this.u;
		// the night's weight for the display (the tone, the grade, the bloom) and the exposure's own
		// for its keys (sky/DayCycle.ts `displayNight`, `exposureNight`), each of which a debug page
		// may force (`duskForce`)
		const night = duskForce( 'displayNight', S.night ), exposureNight = duskForce( 'exposureNight', S.exposureNight );
		u.tone.value = S.tone; u.night.value = night; u.lut.value = S.lut;
		u.vignette.value = this.effects.vignette ? S.vignette : 0;
		u.ditherOn.value = this.upscaling ? 0 : 1;
		// the clouded day's share: the cloudy and overcast skies' (DayKeys.ts `cloudy`)
		const cloud = cloudedShare( S.skyMix );
		this.localTone?.update( this.sky.elevation, night, cloud );
		this.bloom.update( this.sky.elevation, night, cloud );
		const ex = this.sky.exposure.keysAt( this.sky.elevation, exposureNight, S.skyMix, this.exposureKeys, this.sky.rising ), mu = this.metering.uniforms;
		mu.key.value = ex.key; mu.highlight.value = ex.highlight; mu.skyShare.value = ex.sky; mu.offset.value = S.exposureOffset;
		// the adaptation's step: the scene clock's, once per rendered frame; a paused clock (and the
		// test mode, a paused page), a reset or a lost history take the target at once
		const dt = this.exposureTime === null ? 0 : time - this.exposureTime;
		this.exposureTime = time;
		// (a stepped clip snaps every frame: Exposure.ts, capture-clip.mjs)
		const clip = this.clipping();
		const reset = this.exposureReset || clip || dt <= 0 || ! this.graph.historyValid( this.resources.exposureStatePrev );
		this.exposureReset = false;
		mu.snap.value = reset ? 1 : 0;
		mu.dt.value = reset ? 0 : dt;
		mu.up.value = ex.adaptUp; mu.down.value = ex.adaptDown;
		u.bloom.value = this.effects.bloom === false ? 0 : S.bloom * ( 1 + S.tone * 0.5 ) * ( 1 + night * NIGHT.bloom );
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

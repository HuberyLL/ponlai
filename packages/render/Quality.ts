// The quality tiers: every setting the frame's cost depends on, per tier, in one table.
//
// The tiers are the settings menu's presets (低, 中, 高, 极高; GraphicsOptions.ts maps the menu's
// options onto these fields: each option a preset sets has one choice per tier). `?quality` picks
// the tier at load; without it the app loads the player's stored choice, else a first visit's GPU
// timing's (app/QualityDetect.ts), else the reference, ultra. The tiers differ only in runtime
// settings, so the settings menu changes the tier on a running page (app/GraphicsControl.ts); the
// load's tier stays what was built (its load-time settings, which every tier shares). The debug
// GUI's tier control and a first visit's measurement still reload.
//
// Ultra is the reference image and the top preset: native resolution and every setting at its most
// (the lens's tastes, which no preset sets, at their defaults). Every trade-off of image quality
// against time is judged on it, at native 4K output (1920x1080 at a device pixel ratio of 2) with
// temporal anti-aliasing (`aa`). There is no frame-rate target: each tier's frame time, per pass,
// and its stutters are measured on one machine as a yardstick and reported
// (docs/reference/profile-frame.md), and steady pacing counts for more than a higher rate. Each tier renders the output's resolution
// over its upscale per axis (`render`; ultra natively, high at the upscalers' quality ratio, 1440p
// at 4K output) and the dynamic render scale (post/DynamicResolution.ts) goes below that when busy;
// a load starts there and a paused page renders there. The anti-aliasing is
// temporal (`aa=taa`: FSR 3.1 specialised to this renderer, post/fsr3/), as most large games' is: it
// holds still what moves by less than a pixel and upscales as it resolves; it costs some sharpness in
// motion, and where surfaces without motion vectors glint (the sea) some ghosting. The test mode is
// measured without anti-aliasing (`aa=off`, no history), which draws the same content
// (post/Antialiasing.ts).
//
// High, medium and low (their rows say how they were chosen) hold the same paused-page rules as
// ultra: the test mode's frames are bit-identical between runs and equal a fresh load's; the default
// checks name ultra alone, and a preset's own checks name it (`--quality`, `--tiers`). Every tier
// runs the dynamic render scale, so the menu's resolution and dynamic resolution apply on any of
// them.
//
// Each tier picks its anti-aliasing (the `aa` setting, post/Antialiasing.ts; `?aa` or the GUI choose
// any mode over it). Without a temporal resolve geometric edges alias by a pixel's
// step and the meadow's widened blades are kept whole or dropped by their hash (Grass.ts), so no
// tier runs `off`.
//
// A lower tier may draw with a cheaper method, not only fewer samples. The method lives in the
// shared code that draws every piece of content of its kind (the materials' tiling, the plants'
// instancing and levels, a pass, the meadow, the sea's floor), as an engine's scalability settings
// do, so new content follows every tier with no version of its own: a plant kind or a pass names
// only the setting that governs its cost (docs/reference/extension-points.md). A method that would
// need each piece of content made again per tier is not a tier's method.
//
// Two kinds of setting:
// - load-time: compiled into materials or the frame graph (shader loops, pass structure, map
//   sizes), read once while they are built, so they change only with a reload;
// - runtime: applied at load and on a running page by the part of the scene that owns each one,
//   as `RUNTIME_PARTS` declares and the stage that builds the part registers (QualityParts.ts),
//   or read by the frame (`RUNTIME_READ`); debug code can override them
//   (`s.applyQuality( { ... } )`) to time one at a time.
// Load-time settings reach their modules as `water` (Water.ts; its `fftAnisotropy` goes to OceanFFT's
// fields; its `mirrorScale` and `mirrorContent` are runtime ones), `post` (`PostOptions` for `new Pipeline`; its
// `hazeGrid` is a runtime one), `aa` (the anti-aliasing mode, post/Antialiasing.ts, which also
// chooses the tier, since the vegetation's modules read the mode as they load), `taa` (the temporal
// modes' settings, fsr3/Fsr3Upscaler.ts) and `render` (RenderScale.ts; its `dynamic` rule's rows, upscale and pin are runtime
// ones); every tier holds the same values of them (tools/render/verify-graphics-options.mjs). Runtime ones: the cloud view
// (`Sky.setCloudView`), the clouds' `setDome`, `setMarch` and `setShadowRefresh`,
// `Sky.setEnvironmentCadence`, the environment's source (`Sky.setEnvironmentSource`), the sky bake
// interval, the refracted sun's interval and `angleGate`, the rain's drop count and shading
// (`setRainShading`), the sun's shadow map's size, its filter's disk and the plants' pose in it, the size of the map of what moves, which screen-space shades run (the ambient
// occlusion, the meadow's shadows and the contact shadows), the surfaces' anisotropic filtering, the
// haze's grid's width and height, the lens effects (`Pipeline.setEffects`), the frame rate
// (FramePacer). A module's own defaults are its construction's start (most of them high's): every
// page applies its tier's values before it draws.
// `?tier.<setting>=<value>` overrides one setting for an A/B.
//
// The table is the render pipeline's part of the quality. A layer above declares its own part
// beside its code in the same form (a table per tier, its runtime parts, its options:
// GraphicsOptions.ts `QualityLayer`), as it declares its URL options (Settings.ts), and the app
// merges the parts (GraphicsOptions.ts `createGraphics`), refusing a name two layers declare. The
// generic pieces every layer's table uses are here: `QualityTable`, `RuntimeParts` and `profileOf`,
// which reads a layer's row with the `tier.*` overrides of its own fields.
//
// This module imports types only, so the CPU-only tools can read the table under plain node.
import type { WaterQuality } from './ocean/Water.ts';
import type { CloudMarch, CloudViewScale } from './sky/CloudModel.ts';
import type { PostOptions } from './post/PostOptions.ts';
import type { AAMode } from './post/Antialiasing.ts';
import { settings } from './Settings.ts';
import { DEFAULT_QUALITY, isQualityTier, type QualityTier } from './QualityTiers.ts';
export { ACTIVE_QUALITY, DEFAULT_QUALITY, PARKED_QUALITY, QUALITY_TIERS, isParkedQuality, isQualityTier } from './QualityTiers.ts';
export type { QualityTier } from './QualityTiers.ts';

/** How the scene's render scale (its pixel ratio relative to CSS pixels) is chosen. */
export type RenderScaleRule =
	// a fixed budget of rendered pixels (the scale follows the window's size)
	| { budget: number }
	// dynamic resolution: the output's resolution over `upscale` per axis is the baseline and the
	// most it renders (1 native, 1.5 the upscalers' quality ratio, 2 their performance one); a load, a
	// paused page and a pinned one render there, and the scale, steered by the GPU's frame time
	// (post/DynamicResolution.ts), goes from there down to `floorShare` of it per axis in `step`s.
	// The output is the display's own ratio up to `max` and the canvas's cap, or, when `rows` is not 0,
	// that height in device pixels (the width follows the view's aspect; the settings menu's
	// resolution). Shares of the output rather than pixel counts, as the upscalers' ratios are: a
	// preset renders the same share of any display. `pinned` holds the render at the baseline, the
	// dynamic scale off (the menu's dynamic resolution). The resolution, the upscale and the pin may
	// change on a running page (assemble/SceneFrame.ts `setResolution`).
	| { dynamic: { max: number; floorShare: number; step: number; rows: number; upscale: number; pinned: boolean } };

/** The temporal modes' settings (`aa=taa`, `fsr3` and `gt`; post/fsr3/Fsr3Upscaler.ts,
 * post/GroundTruth.ts). */
export interface TemporalSettings {
	// the sea's glints' reactive weight (Water.ts): from 0 at `from` to `max` at `to` times the
	// luminance of a white diffuse surface under the same light
	glintReactive: { from: number; to: number; max: number };
	// a resting scene (paused clock, still camera): frames rendered before the rest's jitter sequence
	// starts (TemporalRest.ts)
	restSettle: number;
	// the rest's jitter sequence: frames from FSR's reset at the rest's start, repeating FSR's phase
	// sequence. Per tier (a runtime setting, since the phase count follows the render's ratio to the
	// output): the shortest multiple of the paused page's phase count after which a rest of twice its
	// length differs from it by more than one level in under 0.1 % of the pixels on three close views
	// (meadow-24, low-36, flowers-close). High, 18 phases (4K output rendered at 1440p): 126 (7
	// phases; 108 left 0.16 % on the meadow, 126 0.075 %). Ultra, 8 phases (native): 128 (96 left
	// 0.73 % on low-36, 112 0.17 %, 128 0.031 %; the odd multiples of 8, 56, 104 and 120, left 2.5 to
	// 9.5 % there). FSR blends each frame into a running history rather than averaging the sequence,
	// so its rest needs far more frames than a box filter's (measured at 4K output; a 1600x900 page
	// has high's 18 phases too).
	restSequence: number;
	// FSR's RCAS sharpness (0 the least, RCAS at two stops of attenuation, 1 the most). 0, not AMD's
	// sample's 0.8: against the ground truth's rest on twelve crops of three views (4K output), 0.8
	// sharpened past it (its mean gradient 1.11-1.29 times the ground truth's on the meadow) and
	// raised the error by 15 % (1 by 35 %); 0 lands within 5 % of the ground truth's gradient and is
	// as close as RCAS turned off, and it lowered the cliff edge's flicker against the sky by about a
	// fifth.
	sharpness: number;
	// whether FSR's reactive-mask generator runs (read at load)
	autoReactive: boolean;
	// the ground truth's jitter count (`aa=gt`, debug builds: the rest's sequence at the canvas's
	// resolution, box-filtered): 64 for a still image, 32 (`tier.taa.gtJitters=32`) per frame of a clip
	gtJitters: number;
}

// Each setting names who reads it. A new setting of the render pipeline's is a new field here, and a
// registered definition (a plant kind, a light source, a pass of the frame) names the field of its
// layer's table that governs its cost, or that it has none (Extensions.ts `cost`).
export interface QualityProfile {

	// ---- load
	// the scene's anti-aliasing (post/Antialiasing.ts; `?aa` overrides it) and the temporal modes'
	// resolve
	// read by: post/Antialiasing.ts as it loads (`AA_MODE`, and from it `TEMPORAL`)
	aa: AAMode;
	// read by: RenderStages.ts createSeaAndPipeline, which hands a copy to the Pipeline
	// (fsr3/Fsr3Upscaler.ts, GroundTruth.ts, TemporalRest.ts); the rest's length, `restSequence`, is a
	// runtime setting (the `temporalRest` part: the resolver's live settings)
	taa: TemporalSettings;
	// read by: RenderStages.ts setUpRenderer (whether the GPU is timed), the app's frame sizing
	// (post/RenderScale.ts `renderPixelRatio`, post/DynamicResolution.ts) and the tier's detection;
	// the dynamic rule's rows, upscale and pin are runtime settings
	// (assemble/SceneFrame.ts `setResolution`)
	render: RenderScaleRule;
	// read by: RenderStages.ts createSeaAndPipeline (`fftAnisotropy`, the ocean FFT's fields) and
	// createWater (ocean/Water.ts: the storm foam); `mirrorScale`, the sea's mirror's images, and
	// `mirrorContent`, what it draws, are runtime settings (the `seaMirror` part: ocean/SeaMirror.ts
	// `setScale`, `setContent`)
	water: WaterQuality;
	// the frame graph's structural options (the haze's froxel grid); the rest keep their defaults
	// read by: RenderStages.ts createSeaAndPipeline (`postOptionsFromURL`, post/Pipeline.ts); the
	// grid's width and height are a runtime setting (the `hazeGrid` part: weather/VolumetricHaze.ts
	// `setGrid`)
	post: Pick<PostOptions, 'hazeGrid'>;
	// the haze's shadow sub-samples per froxel (1 to 8): the shafts the casters cut out of the air,
	// smoother with more
	// runtime: the `hazeShadow` part (weather/VolumetricHaze.ts `setShadowSamples`: a uniform loop count)
	hazeShadowSamples: number;
	// the screen-space ambient occlusion and the opaque depth prepass it reads (post/GTAO.ts; runs
	// only with the meadow's screen-space shadows; `flags.gtao` overrides it; the screen-space shadows
	// over the whole scene run that prepass too, post/MeadowShadows.ts)
	// runtime: the `screenShade` part (post/MeadowShadows.ts `setScreenShade`)
	ao: boolean;
	// its most depth steps on each side of a slice (1 to 6), over the same reach
	// runtime: the `screenShade` part (post/GTAO.ts `setGtaoSteps`: a uniform)
	aoSteps: number;
	// the meadow's screen-space shadows over the vegetation's depth (post/MeadowShadows.ts): without
	// them the blades take the coarse shadow of their heights alone, and the ambient occlusion, which
	// reads the same depth, is off too; `flags.meadowShadows` overrides it
	// runtime: the `screenShade` part (post/MeadowShadows.ts `setScreenShade`)
	meadowShadows: boolean;
	// whether those shadows reach the whole scene (the ground, the stones and the bamboo, from the
	// opaque depth prepass); only with them; `flags.ssShadow` overrides it
	// runtime: the `screenShade` part (post/MeadowShadows.ts `setScreenShade`)
	contactShadows: boolean;
	// the side of the sun's shadow map in texels: the shadows' penumbra is measured in texels, so a
	// larger map draws sharper ones
	// runtime: the `sunShadowMap` part (lighting/SunShadow.ts `setMapSize`, the map drawn again from
	// scratch)
	sunShadowMap: number;
	// whether the plants cast their shadows in their swayed pose, the sun's map redrawn every frame,
	// or in their rest pose, the map redrawn only as the sun turns (lighting/SunShadow.ts): the
	// shadows then stand still while the plants sway. Off saves the map's redraw (0.6 to 0.8 ms on
	// every tier at 4K output); off on low alone
	// runtime: the `shadowWind` part (lighting/SunShadow.ts `swaying`, read every frame; one pipeline
	// draws both poses)
	shadowWind: boolean;
	// the points of the sun's soft shadow's disk (4, 8 or 16): the penumbra keeps its width, its grain
	// is finer with more
	// runtime: the `shadowFilter` part (lighting/SolarShadow.ts `setSunShadowFilter`: a uniform)
	shadowFilter: number;
	// the side of the shadow map of what moves in texels (lighting/MovingShadows.ts), drawn every
	// frame over the view, or 0 for none (the birds, the crabs and the islanders cast no shadow)
	// runtime: the `movingShadows` part (lighting/MovingShadows.ts `setSize`: its filter reads the
	// size from a uniform)
	movingShadowMap: number;
	// the detail distance: the plants' level switches and the thinning's start (the plants' and the
	// meadow's) at this share of the design's distances (vegetation/Lod.ts)
	// runtime: the `detail` part (vegetation/Lod.ts `setDetailDistance`)
	detailDistance: number;
	// the materials' quality: which of their costly parts the surfaces draw, 0 to 3 (from 2, all of
	// them; materials/MaterialQuality.ts)
	// runtime: the `materials` part (materials/MaterialQuality.ts `setMaterialQuality`: a uniform)
	materialQuality: number;
	// the anisotropic filtering of the surfaces' textures (ground, stone, bark, leaves), as the
	// highest ratio a surface takes; each texture's own ratio is scaled to it (high's is 8)
	// runtime: the `textureFiltering` part (materials/TextureFiltering.ts `setTextureFiltering`: the
	// textures' samplers made again)
	textureFiltering: number;
	// the rain veil's shells and the sea's ripple layers
	// runtime: the `rainShading` part (weather/Rain.ts `setRainShading`: the uniforms its branches
	// read)
	rainShading: { veilShells: number; rippleLayers: number };
	// the environment's PMREM source width (the atlases filtered from it keep their size)
	// runtime: the `sky` part (`Sky.setEnvironmentSource`: a new width bakes the sky again as a load
	// does)
	environmentSource: number;
	// the frame rate the loop holds on a display faster than that (post/FramePacer.ts: 60 renders on
	// every second refresh at 120 Hz), or 0 to render on every refresh
	// read by: the app's frame loop (post/FramePacer.ts)
	frameRate: number;
	// the player's frame rate as a share of the display's refresh (post/FramePacer.ts `setDivisor`):
	// 0 holds the tier's `frameRate`, n renders on every n-th refresh (a tier's row
	// is 0: a preset never sets it)
	// read by: the app's frame loop (post/FramePacer.ts)
	frameDivisor: number;
	// the output's sharpening over each mode's own (RCAS's weight times this; 0 none, 1 the look's):
	// the temporal modes' and the upscale's (native `aa=off` has none to scale)
	// applied to: post/FSR.ts `setSharpening`
	sharpening: number;

	// ---- runtime: each applied by its part (`RUNTIME_PARTS`) to the setter named below, or read by
	// the frame from the runtime quality as last applied (RenderStages.ts `runtimeQuality`)
	// applied to: `Sky.setCloudView`
	cloudView: CloudViewScale;
	// the cloud panorama's size and its refresh pattern (one texel of every strideX x strideY per frame)
	// applied to: sky/Clouds.ts `setDome`
	cloudDome: { width: number; height: number; strideX: number; strideY: number };
	// applied to: sky/Clouds.ts `setMarch`
	cloudMarch: CloudMarch;
	// the share of the cloud shadow map's rows refreshed per frame
	// applied to: sky/Clouds.ts `setShadowRefresh`
	cloudShadowRows: number;
	// seconds of wall time between periodic sky bakes (each spread over one interval and faded in
	// over the next: sky/SkyBake.ts), and the environment's PMREM on every nth one
	// read by: the app's frame (the bakes' cadence); applied to: `Sky.setEnvironmentCadence`
	skyUpdateInterval: number;
	environmentEvery: number;
	// the refracted sun's map: the least interval between redraws (s) and the key light's turn (deg)
	// that redraws it
	// read by: the app's frame (the interval); applied to: lighting/RefractedSun.ts `angleGate`
	refractedSun: { interval: number; angleGate: number };
	// whether what swims casts its shadow on what lies under the water (lighting/SwimmerShadows.ts:
	// its map drawn every frame)
	// applied to: lighting/SwimmerShadows.ts `enabled`
	swimmerShadows: boolean;
	// applied to: weather/Rain.ts `setQuality` (the drops drawn)
	rainDrops: number;
	// the samples along each ray through a campfire's box
	// applied to: fire/Campfires.ts `setSteps`
	campfireSteps: number;
	// the lens's effects: the bloom, the sun's and the moon's flare (which shows only through the
	// bloom) and the vignette; the depth of field and the motion blur (0 off, 1 on, 2 high), the film
	// grain (0 off to 3 high) and the chromatic aberration (post/LensEffects.ts `LENS`), off on every
	// tier (the player's tastes)
	// applied to: post/Pipeline.ts `setEffects`
	effects: LensSettings;

}

/** A layer's quality table: its profile's row per tier (the render pipeline's `QUALITY`; a layer
 * above declares its own beside its code, GraphicsOptions.ts `QualityLayer`). */
export type QualityTable<P> = Readonly<Record<QualityTier, Readonly<P>>>;

/** A layer's runtime parts: each part of the scene that applies runtime settings, by name, with the
 * paths of the settings it applies, in the order the parts apply. The stage that builds a part
 * registers its function (QualityParts.ts). */
export type RuntimeParts = Readonly<Record<string, readonly string[]>>;

/** The render pipeline's runtime parts, in the order they apply. */
export const RUNTIME_PARTS = {
	sky: [ 'cloudView', 'cloudDome', 'cloudMarch', 'cloudShadowRows', 'environmentEvery', 'environmentSource' ],
	rainDrops: [ 'rainDrops' ],
	campfires: [ 'campfireSteps' ],
	rainShading: [ 'rainShading' ],
	sharpening: [ 'sharpening' ],
	effects: [ 'effects' ],
	// the angle gate; the frame reads the interval
	refractedSun: [ 'refractedSun' ],
	swimmerShadows: [ 'swimmerShadows' ],
	sunShadowMap: [ 'sunShadowMap' ],
	shadowWind: [ 'shadowWind' ],
	shadowFilter: [ 'shadowFilter' ],
	movingShadows: [ 'movingShadowMap' ],
	seaMirror: [ 'water.mirrorScale', 'water.mirrorContent' ],
	hazeGrid: [ 'post.hazeGrid' ],
	hazeShadow: [ 'hazeShadowSamples' ],
	screenShade: [ 'meadowShadows', 'contactShadows', 'ao', 'aoSteps' ],
	textureFiltering: [ 'textureFiltering' ],
	materials: [ 'materialQuality' ],
	detail: [ 'detailDistance' ],
	temporalRest: [ 'taa.restSequence' ],
} as const satisfies RuntimeParts;

/** The render pipeline's runtime settings no part applies, and who reads them: the frame each frame
 * (`frame`: the sky's bake interval), the frame's sizing (`sizing`: assemble/SceneFrame.ts
 * `setResolution`) and the pacer (`pacer`: its `setRate` and `setDivisor`). */
export const RUNTIME_READ: Readonly<Record<string, 'frame' | 'sizing' | 'pacer'>> = {
	skyUpdateInterval: 'frame',
	'render.dynamic.rows': 'sizing', 'render.dynamic.upscale': 'sizing', 'render.dynamic.pinned': 'sizing',
	frameRate: 'pacer', frameDivisor: 'pacer',
};

/** The lens's effects (QualityProfile `effects`): the bloom, the flare and the vignette, on or off;
 * the depth of field and the motion blur (0 off, 1 on, 2 high), the film grain (0 off, 1 low, 2
 * medium, 3 high) and the chromatic aberration, whose values per level are post/LensEffects.ts
 * `LENS`. */
export interface LensSettings {
	bloom: boolean; flare: boolean; vignette: boolean;
	depthOfField: 0 | 1 | 2; motionBlur: 0 | 1 | 2; filmGrain: 0 | 1 | 2 | 3; chromaticAberration: boolean;
}

// every tier's: the player's tastes, which no preset sets (the bloom, the flare and the vignette on,
// the rest off: docs/design/art-direction.md, Post-processing)
const LENS_DEFAULTS: Readonly<LensSettings> = {
	bloom: true, flare: true, vignette: true, depthOfField: 0, motionBlur: 0, filmGrain: 0, chromaticAberration: false,
};

const TAA: TemporalSettings = {
	glintReactive: { from: 2, to: 8, max: 1 }, restSettle: 8, restSequence: 126, sharpness: 0, autoReactive: false, gtJitters: 64,
};

export const QUALITY: QualityTable<QualityProfile> = {
	// Ultra: native resolution and every setting at its most, the image at its best (the temporal
	// resolve only anti-aliases); high's row with the larger maps, finer clouds and haze and the
	// sharper sky. Native 4K takes about 1.67 times high's GPU time; of that, each larger value costs
	// 0.1 to 1.4 ms over high's (the clouds most, then the sun's shadow map and the mirror), measured
	// on ultra with high's value toggled in.
	ultra: {
		aa: 'taa',
		// the rest's length at native resolution (TemporalSettings `restSequence`)
		taa: { ...TAA, restSequence: 128 },
		render: { dynamic: { max: 2, floorShare: 0.75, step: 0.05, rows: 0, upscale: 1, pinned: false } },
		water: { mirrorScale: 0.75, mirrorContent: 'scene', stormFoam: 'full', fftAnisotropy: 4 },
		post: { hazeGrid: { width: 192, height: 108, depth: 64 } },
		hazeShadowSamples: 8,
		ao: true,
		aoSteps: 6,
		meadowShadows: true,
		contactShadows: true,
		sunShadowMap: 4096,
		shadowWind: true,
		shadowFilter: 16,
		movingShadowMap: 4096,
		textureFiltering: 16,
		materialQuality: 3,
		detailDistance: 1.5,
		rainShading: { veilShells: 3, rippleLayers: 2 },
		environmentSource: 1024,
		frameRate: 60,
		frameDivisor: 0,
		sharpening: 1,
		cloudView: { display: 0.6 },
		cloudDome: { width: 2048, height: 512, strideX: 4, strideY: 8 },
		cloudMarch: { viewSteps: 320, panoramaSteps: 160, lightTaps: 6, rainSteps: 20 },
		cloudShadowRows: 1 / 4,
		skyUpdateInterval: 0.7,
		environmentEvery: 1,
		refractedSun: { interval: 0.05, angleGate: 0.02 },
		swimmerShadows: true,
		rainDrops: 49152,
		campfireSteps: 96,
		effects: { ...LENS_DEFAULTS },
	},
	high: {
		aa: 'taa',
		taa: { ...TAA },
		// the upscalers' quality ratio: 1440p at 4K output
		render: { dynamic: { max: 2, floorShare: 0.75, step: 0.05, rows: 0, upscale: 1.5, pinned: false } },
		water: { mirrorScale: 0.5, mirrorContent: 'scene', stormFoam: 'full', fftAnisotropy: 4 },
		post: { hazeGrid: { width: 160, height: 90, depth: 64 } },
		hazeShadowSamples: 4,
		ao: true,
		aoSteps: 4,
		meadowShadows: true,
		contactShadows: true,
		sunShadowMap: 2048,
		shadowWind: true,
		shadowFilter: 8,
		movingShadowMap: 2048,
		textureFiltering: 8,
		materialQuality: 2,
		detailDistance: 1,
		rainShading: { veilShells: 3, rippleLayers: 2 },
		environmentSource: 512,
		frameRate: 60,
		frameDivisor: 0,
		sharpening: 1,
		cloudView: { display: 0.45 },
		cloudDome: { width: 1024, height: 256, strideX: 4, strideY: 8 },
		cloudMarch: { viewSteps: 256, panoramaSteps: 128, lightTaps: 6, rainSteps: 16 },
		cloudShadowRows: 1 / 8,
		skyUpdateInterval: 0.7,
		environmentEvery: 1,
		refractedSun: { interval: 0.08, angleGate: 0.03 },
		swimmerShadows: true,
		rainDrops: 49152,
		campfireSteps: 64,
		effects: { ...LENS_DEFAULTS },
	},
	// Medium and low: each a step down every preset option takes (GraphicsOptions.ts `levels`),
	// chosen from a sweep of each setting against high at 4K output (profile-frame toggles;
	// docs/reference/profile-frame.md, Presets). The switches (the ambient occlusion, the meadow's
	// shadows, the contact shadows, the plants' swaying shadows) are off on low alone; the multi-level settings take a cheaper
	// value per step. With the upscalers' ratios
	// (1.7 and 2) and those switches, medium takes about 0.83 of high's GPU time and low about 0.57:
	// about two thirds of high's frame does not follow the pixel count, and the settings that are left save
	// 0.1 to 0.5 ms each.
	medium: {
		aa: 'taa',
		taa: { ...TAA },
		// the upscalers' balanced ratio: about 1270p at 4K output
		render: { dynamic: { max: 2, floorShare: 0.75, step: 0.05, rows: 0, upscale: 1.7, pinned: false } },
		water: { mirrorScale: 0.35, mirrorContent: 'scene', stormFoam: 'full', fftAnisotropy: 4 },
		post: { hazeGrid: { width: 128, height: 72, depth: 64 } },
		hazeShadowSamples: 2,
		ao: true,
		aoSteps: 2,
		meadowShadows: true,
		contactShadows: true,
		sunShadowMap: 1536,
		shadowWind: true,
		shadowFilter: 8,
		movingShadowMap: 1024,
		textureFiltering: 4,
		materialQuality: 1,
		detailDistance: 0.75,
		rainShading: { veilShells: 3, rippleLayers: 2 },
		environmentSource: 256,
		frameRate: 60,
		frameDivisor: 0,
		sharpening: 1,
		cloudView: { display: 0.36 },
		cloudDome: { width: 1024, height: 256, strideX: 8, strideY: 8 },
		cloudMarch: { viewSteps: 192, panoramaSteps: 128, lightTaps: 5, rainSteps: 16 },
		cloudShadowRows: 1 / 8,
		skyUpdateInterval: 1.2,
		environmentEvery: 2,
		refractedSun: { interval: 0.12, angleGate: 0.05 },
		swimmerShadows: true,
		rainDrops: 32768,
		campfireSteps: 48,
		effects: { ...LENS_DEFAULTS },
	},
	low: {
		aa: 'taa',
		taa: { ...TAA },
		// the upscalers' performance ratio: 1080p at 4K output
		render: { dynamic: { max: 2, floorShare: 0.75, step: 0.05, rows: 0, upscale: 2, pinned: false } },
		// (the merged storm foam turned the crests' streaks into scattered lace: kept as on high)
		water: { mirrorScale: 0.25, mirrorContent: 'sky', stormFoam: 'full', fftAnisotropy: 4 },
		post: { hazeGrid: { width: 96, height: 54, depth: 64 } },
		hazeShadowSamples: 1,
		ao: false,
		aoSteps: 2,
		// the blades take the coarse shadow of their heights alone (its prepass and march cost 0.6 to
		// 1.2 ms over the ambient occlusion's)
		meadowShadows: false,
		contactShadows: false,
		sunShadowMap: 1024,
		// the shadows stand still while the plants sway (the map redrawn as the sun turns)
		shadowWind: false,
		shadowFilter: 4,
		movingShadowMap: 0,
		textureFiltering: 2,
		materialQuality: 0,
		detailDistance: 0.5,
		rainShading: { veilShells: 2, rippleLayers: 1 },
		environmentSource: 256,
		// light enough to render on most refreshes of a fast display: held to 60 Hz there, its
		// frames finished right at the compositor's deadline and were shown one or three refreshes
		// apart in turn (a quarter of them), where unpaced they keep the refresh's own steps
		frameRate: 0,
		frameDivisor: 0,
		sharpening: 1,
		cloudView: { display: 0.3 },
		cloudDome: { width: 768, height: 192, strideX: 8, strideY: 8 },
		cloudMarch: { viewSteps: 128, panoramaSteps: 96, lightTaps: 3, rainSteps: 10 },
		cloudShadowRows: 1 / 8,
		skyUpdateInterval: 2,
		environmentEvery: 2,
		refractedSun: { interval: 0.2, angleGate: 0.1 },
		swimmerShadows: false,
		rainDrops: 16384,
		campfireSteps: 32,
		effects: { ...LENS_DEFAULTS },
	},
};

/** The tier this page builds: the one its entry chose (PageSettings.ts), else the `quality` option's
 * (a tool's installed settings), else high. */
export function loadTier(): QualityTier {

	const tier = settings.tier ?? settings.get( 'quality' );
	return isQualityTier( tier ) ? tier : DEFAULT_QUALITY;

}

/** A layer's profile at a tier with `tier.<setting path>=<value>` overrides over it, for A/B
 * captures of one setting (`tier.post.hazeGrid.width=128`, `tier.water.mirrorScale=0.75`) and for
 * the player's graphics options (GraphicsOptions.ts, which the app installs as these options),
 * applied in order, so a later one wins. An override whose first name is not a field of this table
 * is another layer's and is skipped (the entry checks that each names some layer's field:
 * GraphicsOptions.ts `unknownOverrides`); one that names a field of this table must name an
 * existing setting under it. Numbers, booleans and comma lists are parsed, and a value that opens
 * with `{` or `[` is JSON that replaces the whole setting (`tier.cloudView={"render":0.5}`). */
export function profileOf<P extends object>( table: QualityTable<P>, tier: QualityTier, overrides: ReadonlyArray<readonly [ string, string ]> ): P {

	// a JSON copy, not structuredClone: that keeps the table's shared objects shared (the tiers'
	// `taa` copies share TAA's nested arrays), so an override of one setting would change its siblings too
	const profile = JSON.parse( JSON.stringify( table[ tier ] ) ) as P;
	for ( const [ key, raw ] of overrides ) {

		const path = key.slice( 5 ).split( '.' );
		if ( ! ( path[ 0 ] in profile ) ) continue;
		let node = profile as unknown as Record<string, unknown>;
		for ( const name of path.slice( 0, - 1 ) ) node = node?.[ name ] as Record<string, unknown>;
		const last = path[ path.length - 1 ];
		if ( ! node || typeof node !== 'object' || ! ( last in node ) ) throw new RangeError( `Unknown quality setting: ${ key }` );
		const parse = ( v: string ): unknown => v === 'true' ? true : v === 'false' ? false : v !== '' && Number.isFinite( Number( v ) ) ? Number( v ) : v;
		if ( raw.startsWith( '{' ) || raw.startsWith( '[' ) ) node[ last ] = JSON.parse( raw ) as unknown;
		else node[ last ] = Array.isArray( node[ last ] ) ? raw.split( ',' ).map( parse ) : parse( raw );

	}
	return profile;

}

/** The render pipeline's profile at a tier, with the installed `tier.*` options over it (or
 * `overrides`): `profileOf` on its table. */
export function qualityProfile( tier: QualityTier, overrides: ReadonlyArray<readonly [ string, string ]> = settings.prefixed( 'tier.' ) ): QualityProfile {

	return profileOf( QUALITY, tier, overrides );

}

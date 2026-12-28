// The frame graph's graphics options: each choice of them mapped onto the quality table (Quality.ts).
// How a choice becomes a setting is GraphicsOptions.ts's.
import { RESOLUTION_ROWS, choices, levels, on, option, type GraphicsOption, type QualityLayer } from '../GraphicsOptions.ts';
import { QUALITY, RUNTIME_PARTS, RUNTIME_READ, type QualityProfile } from '../Quality.ts';

const CLOUDS = [ 'cloudView', 'cloudDome', 'cloudMarch', 'cloudShadowRows' ];
const WATER = [ 'refractedSun', 'swimmerShadows' ];
const MIRROR = [ 'water.mirrorScale', 'water.mirrorContent' ];
// the rain's drops and its veil's and ripples' shading
const PARTICLES = [ 'rainDrops', 'rainShading' ];
const GI = [ 'environmentSource', 'skyUpdateInterval', 'environmentEvery' ];

/** In the menu's order; an option's choices from the least to the most. */
const RENDER_OPTIONS: readonly GraphicsOption[] = [
	// the output's height in device pixels, its width by the view's aspect
	option( 'resolution', 'display', [ 'render.dynamic.rows' ], choices( 'render.dynamic.rows', [ ...RESOLUTION_ROWS.map( ( r ) => [ String( r ), r ] as const ), [ 'native', 0 ] ] ), { preset: false } ),
	option( 'dynamic', 'display', [ 'render.dynamic.pinned' ], choices( 'render.dynamic.pinned', [ [ 'off', true ], [ 'on', false ] ] ), { preset: false } ),
	// the pacer's rate: auto, the tier's (`frameRate`), or every n-th refresh of the
	// player's display, so each choice is a rate the display holds evenly (a menu offers those at 30 fps
	// or above, FramePacer `choices()`, and names each by its rate: 120, 60, 40 and 30 at 120 Hz)
	option( 'frameRate', 'display', [ 'frameDivisor' ], choices( 'frameDivisor', [ [ 'auto', 0 ], [ '1', 1 ], [ '2', 2 ], [ '3', 3 ], [ '4', 4 ] ] ), { preset: false } ),
	// No anti-aliasing option: the game runs its TAA, the tier's `aa`. The resolution over the
	// render per axis, the upscalers' ratios (FSR's and DLSS's): the presets take native to
	// performance; ultra performance is the player's own
	option( 'upscale', 'image', [ 'render.dynamic.upscale' ], choices( 'render.dynamic.upscale', [ [ 'native', 1 ], [ 'quality', 1.5 ], [ 'balanced', 1.7 ], [ 'performance', 2 ], [ 'ultraPerformance', 3 ] ] ), { preset: true } ),
	option( 'sharpening', 'image', [ 'sharpening' ], choices( 'sharpening', [ [ 'off', 0 ], [ 'low', 0.5 ], [ 'medium', 1 ], [ 'high', 1.75 ] ] ), { preset: false } ),
	option( 'filtering', 'image', [ 'textureFiltering' ], levels( QUALITY, [ 'textureFiltering' ] ), { preset: true } ),
	option( 'shadowMap', 'shadows', [ 'sunShadowMap' ], levels( QUALITY, [ 'sunShadowMap' ] ), { preset: true } ),
	// the meadow's screen-space shadows; without them the ambient occlusion is off too (it reads their prepass)
	option( 'meadowShadows', 'shadows', [ 'meadowShadows' ], levels( QUALITY, [ 'meadowShadows' ] ), { preset: true } ),
	// those shadows over the whole scene: at a culm's foot, in a rock's seams
	option( 'contactShadows', 'shadows', [ 'contactShadows' ], levels( QUALITY, [ 'contactShadows' ] ), { preset: true } ),
	// the sun's soft shadow's samples: its penumbra's grain, not its width
	option( 'shadowFilter', 'shadows', [ 'shadowFilter' ], levels( QUALITY, [ 'shadowFilter' ] ), { preset: true } ),
	// the shadows of what moves (the birds, the crabs, the people): their map's size, low's none
	option( 'movingShadows', 'shadows', [ 'movingShadowMap' ], levels( QUALITY, [ 'movingShadowMap' ] ), { preset: true } ),
	option( 'ao', 'lighting', [ 'ao', 'aoSteps' ], levels( QUALITY, [ 'ao', 'aoSteps' ] ), { preset: true } ),
	// the sky's light as the scene takes it: the environment's source, how often the sky is baked
	// again and the environment filtered from it (a bake's cost comes in one frame every interval)
	option( 'globalIllumination', 'lighting', GI, levels( QUALITY, GI ), { preset: true } ),
	// with the share of the clouds' shadow map refreshed a frame
	option( 'clouds', 'lighting', CLOUDS, levels( QUALITY, CLOUDS ), { preset: true } ),
	option( 'haze', 'lighting', [ 'post.hazeGrid' ], levels( QUALITY, [ 'post.hazeGrid' ] ), { preset: true } ),
	// the sun's shafts through the haze: its shadow's samples per cell of its grid
	option( 'volumetricLight', 'lighting', [ 'hazeShadowSamples' ], levels( QUALITY, [ 'hazeShadowSamples' ] ), { preset: true } ),
	// the distance at which the plants take their far level and thin out, the meadow's thinning too
	option( 'detail', 'world', [ 'detailDistance' ], levels( QUALITY, [ 'detailDistance' ] ), { preset: true } ),
	// the water's own work: how often the sun's map under the water is drawn again as the sun
	// turns, and whether what swims casts its shadow on the floor
	option( 'water', 'world', WATER, levels( QUALITY, WATER ), { preset: true } ),
	// what the sea's mirror draws, and its size over the render's, per axis; low's is the sky alone
	option( 'reflections', 'world', MIRROR, levels( QUALITY, MIRROR ), { preset: true } ),
	option( 'particles', 'world', PARTICLES, levels( QUALITY, PARTICLES ), { preset: true } ),
	option( 'bloom', 'effects', [ 'effects.bloom' ], on( 'effects.bloom' ), { preset: false } ),
	option( 'flare', 'effects', [ 'effects.flare' ], on( 'effects.flare' ), { preset: false } ),
	option( 'vignette', 'effects', [ 'effects.vignette' ], on( 'effects.vignette' ), { preset: false } ),
	// post/LensEffects.ts
	option( 'depthOfField', 'effects', [ 'effects.depthOfField' ], choices( 'effects.depthOfField', [ [ 'off', 0 ], [ 'on', 1 ], [ 'high', 2 ] ] ), { preset: false } ),
	// under the temporal anti-aliasing only: it reads the velocity
	option( 'motionBlur', 'effects', [ 'effects.motionBlur' ], choices( 'effects.motionBlur', [ [ 'off', 0 ], [ 'low', 1 ], [ 'high', 2 ] ] ), { preset: false } ),
	option( 'filmGrain', 'effects', [ 'effects.filmGrain' ], choices( 'effects.filmGrain', [ [ 'off', 0 ], [ 'low', 1 ], [ 'medium', 2 ], [ 'high', 3 ] ] ), { preset: false } ),
	option( 'chromaticAberration', 'effects', [ 'effects.chromaticAberration' ], on( 'effects.chromaticAberration' ), { preset: false } ),
];

/** The frame graph's part of the quality, for the pages that it draws. */
export const RENDER_GRAPHICS: QualityLayer<QualityProfile, typeof RUNTIME_PARTS> = { name: 'render', table: QUALITY, parts: RUNTIME_PARTS, read: RUNTIME_READ, options: RENDER_OPTIONS };

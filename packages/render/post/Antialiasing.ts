// The scene's anti-aliasing mode, chosen once at load, that materials and the graph are built for.
//
// The choice is compiled into materials (a dither that steps from frame to frame or stays fixed)
// and into the frame graph (its temporal passes), so it changes only with a reload. The scene has
// one sample in every mode, and the image's content is the same: only how the edges are resolved
// differs.
//
// Modes:
// - `taa`: the game's temporal anti-aliasing and every tier's default: AMD's FSR 3.1 upscaler
//   specialised to this renderer (post/fsr3/), jittered with FSR's sequence (Jitter.ts), with
//   motion vectors (Motion.ts), resolved and brought to the canvas's size on the composite's HDR
//   image, before the bloom and the grade, which run on its output (Pipeline.ts);
// - `off`: no jitter and no history, the vegetation's dither fixed per pixel, upscaled by FSR 1
//   when the render is below the canvas;
// - `gt` (debug builds only): the ground truth the temporal modes are measured against, the
//   temporal graph rendered at the canvas's resolution whose image at rest averages many jittered
//   frames with a box filter, in the resolve's place (GroundTruth.ts, TemporalRest.ts): 64 by
//   default, `tier.taa.gtJitters`.
// The temporal modes resolve on the composite pass's HDR image, so `post=inline-composite` and
// `post=legacy` turn them off with a warning.
//
// The tier is the one the app's entry module chose (PageSettings.ts, Quality.ts `loadTier`),
// installed before any module loads, so modules that read the mode when they load
// (vegetation/Coverage.ts, Grass.ts) take the app's. Code that differs by mode reads this module's
// exports (`TEMPORAL`, `FSR3`, ...), never the tier: `aa=` picks any mode on any tier.
import { loadTier, qualityProfile, type QualityProfile } from '../Quality.ts';
import { settings, type SettingsQuery } from '../Settings.ts';

export const AA_MODES = [ 'taa', 'off', 'gt' ] as const;
export type AAMode = typeof AA_MODES[ number ];
export type AASource = 'url' | 'test' | 'tier' | 'default';

export interface AAPlan {
	mode: AAMode;
	// whether the frame is resolved against a history (jitter, motion vectors, the resolve)
	temporal: boolean;
	// how a render below the canvas reaches it
	upscale: 'fsr1' | 'fsr3' | 'none';
}

export function isAAMode( value: unknown ): value is AAMode {

	return typeof value === 'string' && ( AA_MODES as readonly string[] ).includes( value );

}

/**
 * The mode requested by an app's options, and where it came from: the URL's `aa`, else `off` on a
 * paused page, else the tier's `aa` setting (`tier.aa=` over it), else `taa`. An unknown value
 * warns and falls through to the next source; so does `gt` outside a debug build (`debug`), and
 * `gt` from a tier (the ground truth is a measuring tool).
 */
export function requestedAAMode( params: SettingsQuery, profile: Pick<QualityProfile, 'aa'> | null, debug = false ): { mode: AAMode; source: AASource } {

	const aa = params.get( 'aa' );
	if ( aa !== null ) {

		if ( aa === 'gt' && ! debug ) console.warn( 'aa=gt (the ground truth) exists in debug builds only (?debug)' );
		else if ( isAAMode( aa ) ) return { mode: aa, source: 'url' };
		else console.warn( `Unknown aa=${ aa }: expected one of ${ AA_MODES.join( ', ' ) }` );

	}
	// The test mode (ARCHITECTURE.md, rule 4) is a paused page without anti-aliasing, whatever the
	// tier runs: every capture, parity and verify tool loads its pages paused, and their
	// byte-for-byte checks need a frame without history.
	if ( params.has( 'paused' ) || params.get( 'clock' ) === 'paused' ) return { mode: 'off', source: 'test' };
	const tier = profile?.aa;
	if ( tier !== undefined ) {

		if ( tier === 'gt' ) console.warn( 'The quality tier\'s aa setting asks for gt: the ground truth is chosen by the URL only (aa=gt, debug builds); running taa' );
		else if ( isAAMode( tier ) ) return { mode: tier, source: 'tier' };
		else console.warn( `Unknown quality aa setting ${ String( tier ) }: expected one of ${ AA_MODES.join( ', ' ) }` );

	}
	return { mode: 'taa', source: 'default' };

}

export function aaPlan( requested: AAMode ): AAPlan {

	let mode: AAMode = requested;
	let temporal = mode === 'taa' || mode === 'gt';
	if ( temporal && settings.get( 'post' )?.split( ',' ).some( ( s ) => s === 'legacy' || s === 'inline-composite' ) ) {

		console.warn( `aa=${ mode } takes the composite pass's HDR image, which post=inline-composite (and post=legacy) leave out: running off` );
		mode = 'off';
		temporal = false;

	}
	return {
		mode,
		temporal,
		// (the ground truth renders at the canvas's resolution: nothing to upscale)
		upscale: mode === 'taa' ? 'fsr3' : mode === 'gt' ? 'none' : 'fsr1',
	};

}

const params = settings;
const REQUEST = requestedAAMode( params, qualityProfile( loadTier() ), import.meta.env.DEV || params.has( 'debug' ) || params.has( 'profile' ) );
/** The mode asked for, before a refused one falls back. */
export const AA_REQUESTED: AAMode = REQUEST.mode;
export const AA_SOURCE: AASource = REQUEST.source;
export const AA_PLAN: Readonly<AAPlan> = Object.freeze( aaPlan( AA_REQUESTED ) );
export const AA_MODE: AAMode = AA_PLAN.mode;
export const TEMPORAL: boolean = AA_PLAN.temporal;
export const FSR3: boolean = AA_MODE === 'taa';
export const GROUND_TRUTH: boolean = AA_MODE === 'gt';

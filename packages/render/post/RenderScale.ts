import type { RenderScaleRule } from '../Quality.ts';

// Render scale per quality tier: the scene's pixel ratio, upscaled to the canvas.
//
// Render scale per quality tier (`QualityProfile.render` in Quality.ts). The scene renders at a
// pixel ratio of its own and the frame graph upscales the graded image to the canvas, which always
// matches the display: a smaller canvas stretched by the browser (bilinear) lost a third of the
// meadow's, cliff's and ivy's fine detail at 1.5 DPR.
//
// Pixel ratios of the scene's render, relative to CSS pixels, never above the display's or the
// cap (ocean optics, clouds and the post passes scale with the pixel count):
// - every tier: dynamic, steered by the GPU's frame time (DynamicResolution.ts), from a baseline
//   down to a floor. The baseline is the output's resolution over the tier's upscale per axis (the
//   upscalers' ratios: 1 native on ultra, 1.5 quality on high, 1.7 balanced on medium, 2
//   performance on low), so a preset renders the same share of any display, as a game's upscaler
//   does: the standard, 4K output (1920x1080 CSS at 2x), renders 1440p on high (scale 4/3) and
//   native 4K on ultra, and a 2K display (2560x1440 at 1x) renders 960p on high. The baseline is also
//   the most it renders: a load starts there, a paused or pinned page holds it, and the scale only
//   goes below it, to `floorShare` of it per axis. The output is the display's own ratio up to
//   OUTPUT_PIXEL_RATIO_CAP, or the settings menu's resolution, a height in device pixels (`rows`:
//   1080 is 1920x1080 in a 16:9 view, the width following the view's aspect; 0 the display's
//   own). The menu's upscaling sets the ratio (`upscale`: 1 native, 1.5 quality, 1.7 balanced, 2
//   performance, 3 ultra performance) and its dynamic resolution off pins the render at the baseline
//   (`pinned`). `dynamicRange` gives the three; this returns the baseline as the nominal;
// - a tier with a fixed budget of rendered pixels (none today: every tier is dynamic, with its own
//   baseline and floor, Quality.ts); `?dpr` and the GUI's full resolution lift it.
// The canvas always matches the display (up to OUTPUT_PIXEL_RATIO_CAP): a render below it is
// upscaled inside the frame graph (by the temporal resolve, or FSR 1 under aa=off) and the dither added after, never stretched by the
// browser. Every pass is sized to the render, not the canvas (the frame graph sizes each target by
// its size class). At the display's ratio nothing is upscaled, so `dpr=1` captures are unchanged. The
// tiers never save through the anti-aliasing: every one draws the same mode (Quality.ts).

// The canvas follows the display up to this ratio. Past it only the upscale and grade passes
// would grow (a phone's 3x), and the browser's stretch of a 2x canvas is no longer visible.
export const OUTPUT_PIXEL_RATIO_CAP = 2;

/** The scene's nominal render pixel ratio for a `width` x `height` CSS-pixel view: the tier's
 * budget, or a dynamic tier's baseline. `full` (an explicit `?dpr` or the GUI's full-resolution
 * control) lifts the budget and pins the ratio at the display's (or `?dpr`'s). */
export function renderPixelRatio( width: number, height: number, rule: RenderScaleRule, full: boolean, cap: number ): number {

	const requested = Math.min( devicePixelRatio, cap );
	if ( full ) return requested;
	if ( 'dynamic' in rule ) return dynamicRange( height, devicePixelRatio, rule, cap ).baseline;
	return Math.min( requested, Math.sqrt( rule.budget / Math.max( width * height, 1 ) ) );

}

/** A dynamic tier's range of render pixel ratios for a view `height` CSS pixels tall (the width
 * plays no part: the range is a share of the output per axis). */
export interface DynamicRange {
	// the output's ratio (the display's `ratio`, up to the cap and the tier's `max`, or the menu's
	// resolution) over the upscale
	max: number;
	// the output's ratio over the upscale: the most it renders (equal to the maximum)
	baseline: number;
	// `floorShare` of the baseline
	floor: number;
}

/** A dynamic tier's range for a view `height` CSS pixels tall on a display of pixel ratio `ratio` (pure: the tools compute a tier's
 * pinned scale with it). */
export function dynamicRange( height: number, ratio: number, rule: Extract<RenderScaleRule, { dynamic: unknown }>, cap: number ): DynamicRange {

	const { dynamic } = rule;
	// the settings menu's resolution (a height in device pixels), and its upscaling's share of it, is
	// the most it renders: the dynamic scale only goes below it
	const full = Math.min( ratio, cap, dynamic.max );
	const target = dynamic.rows > 0 ? Math.min( dynamic.rows / Math.max( height, 1 ), full ) : full;
	const max = target / dynamic.upscale;
	return { max, baseline: max, floor: dynamic.floorShare * max };

}

/** The canvas's pixel ratio: the display's, and never below the render's (an explicit `?dpr`
 * above the cap renders, and shows, at that ratio unscaled). */
export function outputPixelRatio( render: number ): number {

	return Math.max( Math.min( devicePixelRatio, OUTPUT_PIXEL_RATIO_CAP ), render );

}

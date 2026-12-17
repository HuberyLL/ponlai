import { If, vec2, vec4, ivec2, int, clamp, float, workgroupArray, workgroupBarrier, workgroupId, localId } from './Tsl.ts';
import type { N } from './Core.ts';
import type { Fsr3Bindings } from './Bindings.ts';
import { ClampLoad } from './Common.ts';
import type { Neighbourhood } from './PrepareReactivity.ts';

// The game's TAA: FSR 3 specialised for this renderer.
//
// Work the stock upscaler does that this renderer can skip or share. This is the game's TAA
// (Antialiasing.ts: aa=taa); under aa=fsr3 the passes run as AMD ships them.
//
// The port's own files stay as upstream's (their headers list every difference); each
// specialisation here wraps or replaces one pass's body in Passes.ts, or one accessor of the
// bindings, and is measured on its own (debug flags `fsrSpec<Name>: false` turn one off at load).
// A specialisation is judged on moving content too (an animal crossing the meadow, its shadow, a
// fish in the shallows), not on a still scene or the wind alone. FSR's shading-change estimate and
// its reconstructed previous depth stay as upstream's: a shadow that moves over still ground
// changes only its shading, which the estimate alone catches, and the reconstruction dilates the
// nearest depth, so a wing's thin edge is found where it uncovered the ground behind it. Without
// either, a moving animal left a trail of its outline and its shadow on the grass.
//
// - Sky (`fsrSpecSky`): the sky's clouds keep a history of their own (sky/Clouds.ts) and the dome
//   is smooth, so an output pixel whose whole 3 x 3 of render pixels is sky (FSR's dilated depth at
//   the far plane, 0 in reversed depth) takes the frame's colour, sampled bilinearly at the
//   pixel's unjittered position, as its output and its history, without the accumulation's
//   reprojection, upsampling, locks and clip. A pixel with any surface in its 3 x 3 (a leaf's edge
//   against the sky) accumulates as before.
// - Sharpening (`fsrSpecRcas`): FSR's RCAS pass reads the accumulation and writes FSR's output at
//   the canvas's size, which the post chain's first pass (the sharp image: Pipeline.ts) then reads
//   once per pixel. The accumulation (the ACCUMULATE permutation, without sharpening) writes the
//   output itself, and that pass runs FSR 3's RCAS on it (Fsr1Rcas.ts, its denoise on, on exposed
//   colour; Fsr3Upscaler.ts `sharpened`), so a canvas-size write and read go. The bloom and the
//   rest's held copy see the unsharpened output. At the frame's edge the cross clamps where FSR's
//   pass reads 0.
// - Shared neighbourhoods (`fsrSpecTile`): the reactivity pass reads two 3 x 3 neighbourhoods per
//   render pixel, the reactive mask (its dilation) and the exposed luma (the thin-feature test), a
//   clamped load per tap, and the 8 x 8 pixels of a workgroup share most of them. The workgroup
//   loads its 10 x 10 tile of each once into workgroup memory (`tiledReactivity`), at the same
//   clamped positions, and every pixel takes its taps from there: the same values, so the pass's
//   outputs are bit for bit the same, with 100 loads of each per workgroup instead of 576. The two
//   taps were most of the pass's time (each turned off alone took a third of it on ultra).

/** What a specialised build replaces, given to `createPassKernels`. */
export interface Fsr3Specialisation {
	/** The accumulation's body for an output pixel, around the stock one (`accumulate`). */
	accumulate?: ( b: Fsr3Bindings, iPxHrPos: N, accumulate: () => void ) => void;
	/** The neighbourhoods the reactivity pass reads (`tiledReactivity`), in place of its loads. */
	reactivityNeighbourhood?: ( b: Fsr3Bindings ) => Neighbourhood;
}

// the tile a workgroup of 8 x 8 pixels loads: its pixels and a pixel around them
const TILE = 10;

/** The reactivity pass's neighbourhoods from workgroup memory (see the header). Called once at the
 * kernel's top, in uniform control flow (it holds a barrier), for the pixel at the workgroup's
 * local id. */
export function tiledReactivity( b: Fsr3Bindings ): Neighbourhood {

	const reactive = workgroupArray( 'float', TILE * TILE );
	const luma = workgroupArray( 'float', TILE * TILE );
	const lane = int( localId.y ).mul( 8 ).add( int( localId.x ) ).toVar();
	// (the tile's first pixel: the workgroup's first, less one each way)
	const origin = ivec2( workgroupId.xy ).mul( 8 ).sub( 1 ).toVar();
	const size = ivec2( b.RenderSize() );
	for ( const from of [ 0, 64 ] ) {

		const i = lane.add( from ).toVar();
		If( i.lessThan( TILE * TILE ), () => {

			const y = i.div( TILE );
			const p = ClampLoad( origin, ivec2( i.sub( y.mul( TILE ) ), y ), size ).toVar();
			reactive.element( i ).assign( b.LoadReactiveMask( p ) );
			luma.element( i ).assign( b.LoadCurrentLuma( p ).mul( b.Exposure() ) );

		} );

	}
	workgroupBarrier();
	// a tap's place in the tile: the pixel's own, one in from the tile's corner, plus the offset
	const at = ( dx: number, dy: number ) => int( localId.y ).add( 1 + dy ).mul( TILE ).add( int( localId.x ).add( 1 + dx ) );
	return {
		reactive: ( dx, dy ) => reactive.element( at( dx, dy ) ),
		luma: ( dx, dy ) => luma.element( at( dx, dy ) ),
	};

}

/** The sky's pass-through around the accumulation (see the header). `sampleColor` samples the
 * input colour at a render uv (bilinear, level 0). */
export function skyPassThrough( sampleColor: ( uv: N ) => N ): NonNullable<Fsr3Specialisation[ 'accumulate' ]> {

	return ( b, iPxHrPos, accumulate ) => {

		const renderSize = vec2( b.RenderSize() );
		const fHrUv = vec2( iPxHrPos ).add( 0.5 ).div( vec2( b.UpscaleSize() ) ).toVar();
		// (the render pixel under the output pixel's centre, as the accumulation's own upsampling finds it)
		const fLrUvJittered = fHrUv.add( b.Jitter().div( renderSize ) ).toVar();
		const iLrPos = ivec2( fLrUvJittered.mul( renderSize ) ).toVar();
		If( b.LoadDilatedDepth( iLrPos ).equal( 0 ), () => {

			const half = float( 0.5 ).div( renderSize );
			const color = sampleColor( clamp( fLrUvJittered, half, vec2( 1 ).sub( half ) ) ).rgb.toVar();
			b.StoreInternalColorAndWeight( iPxHrPos, vec4( color, 0 ) );
			b.StoreUpscaledOutput( iPxHrPos, color );
			b.StoreNewLocks( iPxHrPos, float( 0 ) );

		} ).Else( accumulate );

	};

}

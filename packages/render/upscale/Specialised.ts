import { If, vec2, vec4, ivec2, int, ceil, clamp, float, floor, max, min, workgroupArray, workgroupBarrier, workgroupId, localId } from './Tsl.ts';
import type { N } from './Core.ts';
import type { Fsr3Bindings } from './Bindings.ts';
import { ClampLoad } from './Common.ts';
import { ClampCoord, Lanczos2ApproxNoClamp, weights4 } from './Sample.ts';
import type { Neighbourhood } from './PrepareReactivity.ts';
import { LoadPreparedColor } from './Upsample.ts';

// FSR 3 specialised for this renderer.
//
// Work the stock upscaler does that this renderer can skip or share. The
// port's own files stay as upstream's (their headers list every difference); each specialisation
// here wraps one pass's body in Passes.ts, or replaces what it reads.
// A specialisation is judged on moving content too (an animal crossing the meadow, its shadow, a
// fish in the shallows), not on a still scene or the wind alone. FSR's shading-change estimate and
// its reconstructed previous depth stay as upstream's: a shadow that moves over still ground
// changes only its shading, which the estimate alone catches, and the reconstruction dilates the
// nearest depth, so a wing's thin edge is found where it uncovered the ground behind it. Without
// either, a moving animal left a trail of its outline and its shadow on the grass.
//
// - Sky (`skyPassThrough`): the sky's clouds keep a history of their own (packages/render/clouds)
//   and the dome is smooth, so an output pixel whose whole 3 x 3 of render pixels is sky (FSR's
//   dilated depth at the far plane, 0 in reversed depth) takes the frame's colour, sampled
//   bilinearly at the pixel's unjittered position, as its output and its history, without the
//   accumulation's reprojection, upsampling, locks and clip. A pixel with any surface in its 3 x 3
//   (a leaf's edge against the sky) accumulates as before.
// - Sharpening: the accumulation (the ACCUMULATE permutation, without sharpening) writes its
//   history alone, which is the output, and whoever reads that runs FSR 3's RCAS (rcas.wgsl, its denoise on) on it, clamped at the
//   picture's edge, where FSR's pass reads 0.
// - Shared neighbourhoods (`tiledReactivity`): the reactivity pass reads two 3 x 3 neighbourhoods
//   per render pixel, the reactive mask (its dilation) and the exposed luma (the thin-feature
//   test), a clamped load per tap, and the 8 x 8 pixels of a workgroup share most of them. The
//   workgroup loads its 10 x 10 tile of each once into workgroup memory, at the same clamped
//   positions, and every pixel takes its taps from there: the same values, so the pass's outputs
//   are bit for bit the same, with 100 loads of each per workgroup instead of 576. The two taps
//   were most of the pass's time (each turned off alone took a third of it on ultra).
//   The accumulation's nine colours for each output pixel come the same way (`tiledColours`): the 64 pixels
//   of a workgroup ask for no more than 10 x 10 of the drawn picture's, and for 8 x 8 where that is drawn
//   at 5/8 of the output's size: one load for each instead of nine.
// - The history's filter (`sampleHistory`): upstream loads 4 x 4 texels for each output pixel and weighs
//   them by sines. Here the linear sampler takes the two middle texels of each axis at once, at the
//   place between them where it weighs them as the filter does, so that five samples hold twelve of
//   the sixteen; the four corners, each a few thousandths of the sum, are left out (Jimenez, Filmic
//   SMAA, 2016). The weights are FSR 1's approximation, without a sine, and the clamp to the four
//   nearest texels is upstream's.
// - What the history may differ (`STRAYS`): where nothing moved, upstream keeps a history that lies
//   up to three times as far from this frame's colour as the pixels around do. At twice as far,
//   leaves in the wind, people beside a fire and its smoke, and a quick turn of the head all come
//   out nearer to the picture that many samples give; at once as far they are nearer still, but thin
//   leaves flicker.

/** How many times as far from this frame's colour as the pixels around it a history may lie, at most (see the header). */
export const STRAYS = 2;

// the tile a workgroup of 8 x 8 pixels loads, at the most: its pixels and a pixel around them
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

/** The drawn picture's colours round the output pixels of a workgroup, as the accumulation weighs them, from workgroup memory (see the
 * header): that of the pixel an output pixel lies on and of those beside it. Called as `tiledReactivity` is. */
export function tiledColours( b: Fsr3Bindings ): ( iSamplePos: N ) => N {

	const colours = workgroupArray( 'vec3', TILE * TILE );
	const lane = int( localId.y ).mul( 8 ).add( int( localId.x ) ).toVar();
	const by = vec2( b.DownscaleFactor() ), size = ivec2( b.RenderSize() ).toVar();
	const origin = ivec2( floor( vec2( workgroupId.xy ).mul( 8 ).add( 0.5 ).mul( by ) ) ).sub( 1 ).toVar();
	// ( no output pixel lies more than seven after the first )
	const span = min( ivec2( ceil( by.mul( 7 ) ) ).add( 3 ), ivec2( TILE ) ).toVar();
	for ( const from of [ 0, 64 ] ) {

		const i = lane.add( from ).toVar();
		If( i.lessThan( span.x.mul( span.y ) ), () => {

			const y = i.div( span.x );
			colours.element( i ).assign( LoadPreparedColor( b, ClampLoad( origin, ivec2( i.sub( y.mul( span.x ) ), y ), size ) ) );

		} );

	}
	workgroupBarrier();
	return ( iSamplePos ) => {

		const p = clamp( iSamplePos.sub( origin ), ivec2( 0 ), span.sub( 1 ) );
		return colours.element( p.y.mul( span.x ).add( p.x ) );

	};

}

/** The picture before at `fUvSample`, by the samples the header tells of. */
export function sampleHistory( b: Fsr3Bindings, fUvSample: N, iTextureSize: N ): N {

	const size = vec2( iTextureSize ).toVar();
	const at = clamp( fUvSample.mul( size ).sub( 0.5 ), vec2( 0 ), size.sub( 1 ) ).toVar();
	const first = floor( at ).toVar();
	const between = at.sub( first ).toVar();
	const axis = ( t: N ): { before: N; middle: N; after: N; place: N } => {

		const [ w0, w1, w2, w3 ] = weights4( Lanczos2ApproxNoClamp, t ), middle = w1.add( w2 ).toVar();
		return { before: w0, middle, after: w3, place: w2.div( middle ).toVar() };

	};
	const x = axis( between.x ), y = axis( between.y );
	const centre = first.add( 0.5 ).add( vec2( x.place, y.place ) ).div( size ).toVar(), near = first.sub( 0.5 ).div( size ).toVar(), far = first.add( 2.5 ).div( size ).toVar();
	const taps = [ [ centre, x.middle.mul( y.middle ) ], [ vec2( near.x, centre.y ), x.before.mul( y.middle ) ], [ vec2( far.x, centre.y ), x.after.mul( y.middle ) ], [ vec2( centre.x, near.y ), x.middle.mul( y.before ) ], [ vec2( centre.x, far.y ), x.middle.mul( y.after ) ] ].map( ( [ uv, weight ] ) => ( { uv, weight: weight.toVar() } ) );
	const sum = taps.map( ( { uv, weight } ) => b.SampleHistory( uv ).mul( weight ) ).reduce( ( a, c ) => a.add( c ) ).div( taps.map( ( { weight } ) => weight ).reduce( ( a, c ) => a.add( c ) ) );
	const nearest = [ [ 0, 0 ], [ 1, 0 ], [ 0, 1 ], [ 1, 1 ] ].map( ( [ i, j ] ) => b.LoadHistory( ClampCoord( ivec2( first ), ivec2( i, j ), iTextureSize ) ).toVar() );
	return clamp( sum, nearest.reduce( ( a, c ) => min( a, c ) ), nearest.reduce( ( a, c ) => max( a, c ) ) );

}

/** The sky's pass-through around the accumulation (see the header) of the output pixel `iPxHrPos`:
 * `accumulate` runs where the pixel is no sky. `sampleColor` samples the input colour at a render uv
 * (bilinear, level 0). */
export function skyPassThrough( b: Fsr3Bindings, iPxHrPos: N, sampleColor: ( uv: N ) => N, accumulate: () => void ): void {

	const renderSize = vec2( b.RenderSize() );
	const fHrUv = vec2( iPxHrPos ).add( 0.5 ).div( vec2( b.UpscaleSize() ) ).toVar();
	// (the render pixel under the output pixel's centre, as the accumulation's own upsampling finds it)
	const fLrUvJittered = fHrUv.add( b.Jitter().div( renderSize ) ).toVar();
	const iLrPos = ivec2( fLrUvJittered.mul( renderSize ) ).toVar();
	If( b.LoadDilatedDepth( iLrPos ).equal( 0 ), () => {

		const half = float( 0.5 ).div( renderSize );
		const color = sampleColor( clamp( fLrUvJittered, half, vec2( 1 ).sub( half ) ) ).rgb.toVar();
		b.StoreInternalColorAndWeight( iPxHrPos, vec4( color, 0 ) );
		b.StoreNewLocks( iPxHrPos, float( 0 ) );

	} ).Else( accumulate );

}

import * as THREE from 'three/webgpu';
import { If, uniform, vec2, vec4, ivec2, int, clamp, float, max, min, select, workgroupArray, workgroupBarrier, workgroupId, localId } from './Tsl.ts';
import type { N } from './Core.ts';
import { Fsr3Bindings, type Fsr3BindingsDescription } from './Bindings.ts';
import type { Fsr3ShaderOptions } from './Host.ts';
import { FindDepthExtents, DilateMotionVector, GetCurrentFrameLuma } from './PrepareInputs.ts';
import { FSR3UPSCALER_FP16_MAX, GetViewSpaceDepthInMeters, ClampLoad } from './Common.ts';
import type { Neighbourhood } from './PrepareReactivity.ts';

// The game's TAA: FSR 3 specialised for this renderer.
//
// What the stock upscaler estimates, taken from what the renderer already knows. This is the game's
// TAA (Antialiasing.ts: aa=taa); under aa=fsr3 the passes run as AMD ships them.
//
// The port's own files stay as upstream's (their headers list every difference); each
// specialisation here wraps or replaces one pass's body in Passes.ts, or one accessor of the
// bindings, and is measured on its own (debug flags `fsrSpec<Name>: false` turn one off at load).
//
// - Sky (`fsrSpecSky`): the sky's clouds keep a history of their own (sky/Clouds.ts) and the dome
//   is smooth, so an output pixel whose whole 3 x 3 of render pixels is sky (FSR's dilated depth at
//   the far plane, 0 in reversed depth) takes the frame's colour, sampled bilinearly at the
//   pixel's unjittered position, as its output and its history, without the accumulation's
//   reprojection, upsampling, locks and clip. A pixel with any surface in its 3 x 3 (a leaf's edge
//   against the sky) accumulates as before.
// - Previous depth (`fsrSpecDepth`): the renderer keeps the previous frame's nearest surface
//   (Pipeline.ts `surfaceDepthPrev`, its view z), so the disocclusion test reads what the previous
//   frame showed instead of rebuilding it: the previous surface at a render pixel, put back into
//   the world with the previous camera and seen from this one, in FSR's reversed infinite device
//   depth, is what `LoadReconstructedPrevDepth` returns. The prepare-inputs pass no longer scatters
//   this frame's depth to where it was (an atomic min per tap), and the buffer it scattered into is
//   no longer cleared each frame. Where the previous frame showed sky, the point is behind the
//   camera now, or there is no previous frame (the first, a cut, a resize), it returns the far
//   plane: nothing occluded the point.
// - Sharpening (`fsrSpecRcas`): FSR's RCAS pass reads the accumulation and writes FSR's output at
//   the canvas's size, which the post chain's first pass (the sharp image: Pipeline.ts) then reads
//   once per pixel. The accumulation (the ACCUMULATE permutation, without sharpening) writes the
//   output itself, and that pass runs FSR 3's RCAS on it (Fsr1Rcas.ts, its denoise on, on exposed
//   colour; Fsr3Upscaler.ts `sharpened`), so a canvas-size write and read go. The bloom and the
//   rest's held copy see the unsharpened output. At the frame's edge the cross clamps where FSR's
//   pass reads 0.
// - Shading change (`fsrSpecShading`): FSR estimates where the lighting changed under a still
//   surface by comparing this frame's luma pyramid with the previous frame's (the shading-change
//   pyramid and pass) and shortens the history there. This renderer's light changes slowly (the
//   scene clock, the swayed shadows), what changes at once is masked as reactive (the rain's veil)
//   and a scene event clears the history (SceneEvents.ts), so the two passes go and the
//   reactivity reads a shading change of 0: the dilated reactive mask alone. Measured on clips of
//   swaying bamboo and its moving shadows on the meadow: flicker unchanged, the mean difference
//   from the ground truth 1-2 % larger (about 0.15-0.2 of a level), and 2-3 % less GPU time a
//   frame on high at 4K output. (The luma pyramid stays: the accumulation reads its farthest depth.)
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
	/** The prepare-inputs pass's body, in place of the stock one. */
	prepareInputs?: ( b: Fsr3Bindings, o: Fsr3ShaderOptions, iPxPos: N ) => void;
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

/** The bindings' class without FSR's shading-change estimate (see the header, Shading change):
 * its sample reads 0. */
export function withoutShadingChange( Base: typeof Fsr3Bindings ): typeof Fsr3Bindings {

	return class extends Base {

		SampleShadingChange(): N {

			return float( 0 );

		}

	};

}

/** The prepare-inputs pass without the scatter of this frame's depth (see the header, Previous
 * depth): the dilated motion and depth, the farthest depth and the luma, as the stock pass stores
 * them. */
export function prepareInputsWithoutScatter( b: Fsr3Bindings, o: Fsr3ShaderOptions, iPxPos: N ): void {

	const depthExtents = FindDepthExtents( b, o, iPxPos );
	const fDilatedMotionVector = vec2( DilateMotionVector( b, o, iPxPos, depthExtents ) ).toVar();
	b.StoreDilatedMotionVector( iPxPos, fDilatedMotionVector );
	b.StoreDilatedDepth( iPxPos, depthExtents.fNearest );
	b.StoreFarthestDepth( iPxPos, min( GetViewSpaceDepthInMeters( b, depthExtents.fFarthest ), float( FSR3UPSCALER_FP16_MAX ) ) );
	b.StoreCurrentLuma( iPxPos, GetCurrentFrameLuma( b, iPxPos ) );

}

/** The previous frame's nearest surface for the disocclusion test (see the header, Previous
 * depth): its camera, kept from frame to frame, and the bindings whose
 * `LoadReconstructedPrevDepth` reads it. */
export class PreviousSurface {

	// the previous camera's projection inverse (unjittered), and its view space carried into this
	// frame's (this view matrix times the previous camera's world matrix)
	private readonly projectionInverse = uniform( new THREE.Matrix4() );
	private readonly toThisView = uniform( new THREE.Matrix4() );
	// 1 while the previous frame's surface is the previous frame's (not after a cut or a resize)
	private readonly valid = uniform( 0 );
	private readonly last = { world: new THREE.Matrix4(), projectionInverse: new THREE.Matrix4(), has: false };
	private readonly view = new THREE.Matrix4();

	/** Each frame, with the camera unjittered: this frame's camera, its unjittered projection inverse,
	 * and whether the previous frame's surface is still valid. */
	update( camera: THREE.Camera, projectionInverse: THREE.Matrix4, valid: boolean ): void {

		const last = this.last;
		if ( ! last.has ) {

			last.world.copy( camera.matrixWorld );
			last.projectionInverse.copy( projectionInverse );

		}
		this.view.copy( camera.matrixWorld ).invert();
		this.toThisView.value.multiplyMatrices( this.view, last.world );
		this.projectionInverse.value.copy( last.projectionInverse );
		this.valid.value = valid && last.has ? 1 : 0;
		last.world.copy( camera.matrixWorld );
		last.projectionInverse.copy( projectionInverse );
		last.has = true;

	}

	/** The bindings whose `LoadReconstructedPrevDepth` reads the previous surface. `loadViewZ` loads
	 * its view z at a render pixel (the sky: -9e4 or below); `near` is the camera's near plane;
	 * `Base` the bindings' class it extends. */
	bindings( desc: Fsr3BindingsDescription, loadViewZ: ( p: N ) => N, near: N, Base: typeof Fsr3Bindings = Fsr3Bindings ): Fsr3Bindings {

		const surface = this;
		return new class extends Base {

			LoadReconstructedPrevDepth( iPxPos: N ): N {

				return surface.deviceDepth( this, loadViewZ, near, iPxPos );

			}

		}( desc );

	}

	// FSR's reversed infinite device depth ( near / distance ) of the previous surface at render
	// pixel p, seen from this frame's camera; 0 (the far plane) where nothing occluded the point
	private deviceDepth( b: Fsr3Bindings, loadViewZ: ( p: N ) => N, near: N, p: N ): N {

		const was = float( loadViewZ( p ) ).toVar();
		const uv = vec2( p ).add( 0.5 ).div( vec2( b.RenderSize() ) );
		const ndc = vec2( uv.x.mul( 2 ).sub( 1 ), float( 1 ).sub( uv.y.mul( 2 ) ) );
		const ray = this.projectionInverse.mul( vec4( ndc, 1, 1 ) ).toVar();
		const dir = ray.xyz.div( ray.w ).toVar();
		// (the point in the previous view, at view z `was`, then in this view: its distance is minus z)
		const distance = this.toThisView.mul( vec4( dir.mul( was.div( dir.z ) ), 1 ) ).z.negate().toVar();
		const seen = this.valid.greaterThan( 0.5 ).and( was.greaterThan( - 9e4 ) ).and( distance.greaterThan( 0 ) );
		return select( seen, near.div( max( distance, 1e-6 ) ), float( 0 ) );

	}

}

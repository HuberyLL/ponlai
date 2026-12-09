// tools/render/wgsl-build.mjs's entry for FSR 3 (packages/render/post/fsr3/): every kernel the page's upscaler builds,
// from the page's own Fsr3Upscaler (its resources, inputs, flags and clear jobs), in the order a
// frame dispatches them: the reactive-mask generator, the clears, the passes with the SPD tails
// after their pyramids. Beside what a frame dispatches it builds the generator (on as if
// `autoReactive` were), ACCUMULATE without sharpening, the shading-change pyramid's tail
// and the debug view (and under aa=taa the shading-change pyramid and pass, and RCAS: Specialised.ts). The Lanczos LUT permutation is left out: the page never builds it. The
// settings are the page's tier's, `tier.` options included (`--q`).
//
// The frame graph is a stand-in that hands each input its texture in Pipeline.ts's format, with
// the graph's linear filter. The exposure is the page's builder (Pipeline.ts `exposureRead`): a new
// load of the exposure state's texel at each call, over the pre-exposure, as Fsr3Upscaler.ts's
// `exposure` option takes it. The sizes do not reach the WGSL (the kernels read them from
// uniforms: Passes.ts).

import * as THREE from 'three/webgpu';
import { exp2, ivec2, texture, textureLoad } from 'three/tsl';
import { Fsr3Upscaler } from '../../../packages/render/post/fsr3/Fsr3Upscaler.ts';
import * as H from '../../../packages/render/post/fsr3/Host.ts';
import * as R from '../../../packages/render/post/fsr3/Resources.ts';
import { preExposure } from '../../../packages/render/post/PreExposure.ts';
import { loadTier } from '../../../packages/render/Quality.ts';
import { GRAPHICS } from '../../../app/Graphics.ts';
import { FSR3_SPECIALISED } from '../../../packages/render/post/Antialiasing.ts';

// a graph resource as Pipeline.ts declares it
function input( name, format, type ) {

	const texture = new THREE.Texture();
	texture.name = name;
	texture.isRenderTargetTexture = true;
	texture.generateMipmaps = false;
	texture.format = format;
	texture.type = type;
	texture.minFilter = texture.magFilter = THREE.LinearFilter;
	return { name, texture };

}

export default function ( { renderer } ) {

	const graph = { texture: ( h ) => h.texture, onResize: () => {} };
	const rgba16 = ( name ) => input( name, THREE.RGBAFormat, THREE.HalfFloatType );
	const inputs = {
		hdr: rgba16( 'hdr' ), velocity: rgba16( 'velocity' ), sceneColor: rgba16( 'sceneColor' ), opaqueColor: rgba16( 'opaqueColor' ),
		surfaceDepth: input( 'surfaceDepth', THREE.RedFormat, THREE.FloatType ),
		veilReactive: input( 'veilReactive', THREE.RedFormat, THREE.HalfFloatType ),
		// (read only by the specialised build, Specialised.ts)
		surfaceDepthPrev: input( 'surfaceDepthPrev', THREE.RedFormat, THREE.FloatType ),
	};
	const exposureState = input( 'exposureState', THREE.RGBAFormat, THREE.FloatType );
	const exposure = () => exp2( textureLoad( texture( graph.texture( exposureState ) ), ivec2( 0 ) ).x ).mul( preExposure.inverse );
	// (the page's tier with its `tier.` options; `--q aa=taa` builds the specialised kernels, the
	// game's TAA, Specialised.ts, and `--q aa=fsr3` the stock ones)
	const settings = { ...GRAPHICS.profile( loadTier() ).taa, autoReactive: true };
	const fsr = new Fsr3Upscaler( renderer, graph, inputs, { settings, specialised: FSR3_SPECIALISED, exposure, debugView: true } );

	// (the upscaler's private kernels, generator and clear jobs)
	const k = fsr.kernels;
	const shaders = [ [ 'generate-reactive', fsr.generator.kernel ] ];
	for ( const job of fsr.clearJobs ) {

		// (one kernel per target and values: a target cleared at the first execution and on a reset
		// has one)
		const kernel = k.clear( job );
		if ( shaders.some( ( [ , s ] ) => s === kernel ) ) continue;
		const target = R.FSR3_INTERNAL_RESOURCES.find( ( d ) => d.id === job.target );
		shaders.push( [ `clear-${ target ? target.name.replace( /^FSR3UPSCALER_/, '' ) : job.target }`, kernel ] );

	}
	const passName = ( id ) => Object.keys( H ).find( ( key ) => key.startsWith( 'FFX_FSR3UPSCALER_PASS_' ) && H[ key ] === id ).slice( 22 ).toLowerCase().replaceAll( '_', '-' );
	for ( const id of [ H.FFX_FSR3UPSCALER_PASS_PREPARE_INPUTS, H.FFX_FSR3UPSCALER_PASS_LUMA_PYRAMID, 'luma-pyramid-tail',
		H.FFX_FSR3UPSCALER_PASS_SHADING_CHANGE_PYRAMID, 'shading-change-pyramid-tail', H.FFX_FSR3UPSCALER_PASS_SHADING_CHANGE,
		H.FFX_FSR3UPSCALER_PASS_PREPARE_REACTIVITY, H.FFX_FSR3UPSCALER_PASS_LUMA_INSTABILITY, H.FFX_FSR3UPSCALER_PASS_ACCUMULATE,
		H.FFX_FSR3UPSCALER_PASS_ACCUMULATE_SHARPEN, H.FFX_FSR3UPSCALER_PASS_RCAS, H.FFX_FSR3UPSCALER_PASS_DEBUG_VIEW ] ) {

		if ( id === 'luma-pyramid-tail' ) shaders.push( [ id, k.lumaPyramidTail() ] );
		else if ( id === 'shading-change-pyramid-tail' ) shaders.push( [ id, k.shadingChangePyramidTail() ] );
		else shaders.push( [ passName( id ), k.pass( id ) ] );

	}
	return shaders;

}

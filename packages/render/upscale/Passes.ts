/*!
 * Adapted from the AMD FidelityFX SDK 2.3.0, FSR 3 upscaler 3.1.5 (upscalers/fsr3/internal/shaders/
 * ffx_fsr3upscaler_*_pass.hlsl, and the clear jobs of internal/ffx_fsr3upscaler.cpp).
 * SPDX-FileCopyrightText: Copyright (C) 2026 Advanced Micro Devices, Inc.
 * SPDX-License-Identifier: MIT
 */

import type * as THREE from 'three/webgpu';
import { Fn, If, Return, uint, vec2, vec4, ivec2, uvec2, workgroupId, localId, globalId } from './Tsl.ts';
import { ffxAsUInt32Cpu, type N } from './Core.ts';
import {
	FFX_FSR3UPSCALER_PASS_PREPARE_INPUTS, FFX_FSR3UPSCALER_PASS_LUMA_PYRAMID, FFX_FSR3UPSCALER_PASS_SHADING_CHANGE_PYRAMID,
	FFX_FSR3UPSCALER_PASS_SHADING_CHANGE, FFX_FSR3UPSCALER_PASS_PREPARE_REACTIVITY, FFX_FSR3UPSCALER_PASS_LUMA_INSTABILITY,
	FFX_FSR3UPSCALER_PASS_ACCUMULATE,
	getPassOptions, type Fsr3ClearJob,
} from './Host.ts';
import * as R from './Resources.ts';
import type { Fsr3Bindings } from './Bindings.ts';
import { PrepareInputs } from './PrepareInputs.ts';
import { FarthestDepthMip1 } from './FarthestDepth.ts';
import { ComputeShadingChangePyramid } from './ShadingChangePyramid.ts';
import { ShadingChange, s_MipLevelsToUse } from './ShadingChange.ts';
import { iShadingChangeMipStart } from './Common.ts';
import { PrepareReactivity } from './PrepareReactivity.ts';
import { LumaInstability } from './LumaInstability.ts';
import { AccumulatePixel } from './Accumulate.ts';
import { skyPassThrough, tiledColours, tiledReactivity } from './Specialised.ts';

// FSR 3's pass entry points: one compute kernel per upstream pass, with its permutation.
//
// One kernel per `*_pass.hlsl` with upstream's workgroup size (8 x 8, SPD's 256 x 1) and the
// permutation upstream builds it with (`getPipelinePermutationFlags`: HDR colour, low-resolution
// and jittered motion vectors, inverted depth), and kernels for upstream's clear jobs.
//
// How the integration dispatches them (three r187): each kernel is given its `dispatchSize`, upstream's
// workgroup counts for this frame (`Host.ts`'s plan lists them), and all of a frame are handed to one
// `renderer.compute`, so that they share a pass. An array dispatch size goes straight to `dispatchWorkgroups` and bakes no count into the shader (only
// a numeric `count` adds a bounds check). The kernels read the live sizes from the uniforms and
// skip whole workgroups past upstream's own workgroup counts for this frame (`Host.ts`'s plan
// lists them), so they write exactly the texels upstream's dispatches write; threads of a
// partial edge group run, as upstream's do, and stores outside a resource are dropped
// (Bindings.ts). Workgroup ids, the local index (SV_GroupIndex = local_invocation_id.x for the
// 1D groups) and the global id are WGSL's builtins. The skip is an early return on the workgroup
// id and uniform values, so the SPD kernels' barriers stay in uniform control flow.
//
// Per frame, in order: `Host.ts` `Fsr3UpscalerContext.dispatch` -> `Bindings.setFrame( plan )` ->
// the plan's clears (`clear( job )`) -> each job's kernel (`pass( id )`).
//
// Differences from upstream: this renderer's own versions of the reactivity pass's neighbourhoods,
// of the accumulation's and its history's filter, and of the accumulation over the sky, and no ACCUMULATE_SHARPEN nor RCAS kernel, the
// sharpening being Upscaler.ts's own; the early-outs above (upstream sizes its dispatches
// instead); what is left of the luminance pyramid and of SPD (FarthestDepth.ts, Spd.ts); the clears are
// kernels (a WebGPU clear exists only for render attachments and buffers),
// one per target, writing the values Host.ts lists; the Xbox variants (paired 16-bit accumulation,
// wave32, scheduler hints), the root signatures, the debug view and the reactive-mask generator are not
// ported.

// SPD_MIPS's levels some pass reads ( ShadingChange.ts )
const SPD_LEVELS_READ = Array.from( { length: s_MipLevelsToUse - iShadingChangeMipStart }, ( _, i ) => iShadingChangeMipStart + i );

export interface Fsr3PassKernels {
	pass( passId: number ): THREE.ComputeNode;
	clear( job: Fsr3ClearJob ): THREE.ComputeNode;
}

/**
 * `sampleColor` samples the input colour at a render uv (Specialised.ts `skyPassThrough`); null
 * accumulates the sky as all else.
 */
export function createPassKernels( b: Fsr3Bindings, sampleColor: ( ( uv: N ) => N ) | null ): Fsr3PassKernels {

	const flags = b.flags;
	const kernels = new Map<number, THREE.ComputeNode>();
	const clears = new Map<string, THREE.ComputeNode>();

	// upstream's workgroup counts for this frame, from the live sizes
	const srcGroups = () => ivec2( b.RenderSize() ).add( 7 ).div( 8 );
	const dstGroups = () => ivec2( b.UpscaleSize() ).add( 7 ).div( 8 );
	const halfGroups = () => ivec2( vec2( b.RenderSize() ).mul( 0.5 ) ).add( 7 ).div( 8 );
	const spdGroups = () => ivec2( uvec2( b.SPD_RenderSize() ).sub( 1 ).div( 64 ).add( 1 ).sub( b.WorkGroupOffset() ) );

	const skipWorkgroupsOutside = ( count: N ) => {

		const g = ivec2( workgroupId.xy );
		If( g.x.greaterThanEqual( count.x ).or( g.y.greaterThanEqual( count.y ) ), () => {

			Return();

		} );

	};

	const kernel = ( name: string, size: number[], body: () => void ): THREE.ComputeNode => Fn( body )().computeKernel( size ).setName( `FSR3.${ name }` ) as THREE.ComputeNode;

	const build = ( passId: number ): THREE.ComputeNode => {

		const o = getPassOptions( flags, passId );
		switch ( passId ) {

			case FFX_FSR3UPSCALER_PASS_PREPARE_INPUTS: return kernel( 'PrepareInputs', [ 8, 8 ], () => {

				skipWorkgroupsOutside( srcGroups() );
				PrepareInputs( b, o, ivec2( globalId.xy ) );

			} );
			case FFX_FSR3UPSCALER_PASS_LUMA_PYRAMID: return kernel( 'FarthestDepth', [ 8, 8 ], () => {

				skipWorkgroupsOutside( halfGroups() );
				FarthestDepthMip1( b, ivec2( globalId.xy ) );

			} );
			case FFX_FSR3UPSCALER_PASS_SHADING_CHANGE_PYRAMID: return kernel( 'ShadingChangePyramid', [ 256 ], () => {

				skipWorkgroupsOutside( spdGroups() );
				ComputeShadingChangePyramid( b, workgroupId, localId.x );

			} );
			case FFX_FSR3UPSCALER_PASS_SHADING_CHANGE: return kernel( 'ShadingChange', [ 8, 8 ], () => {

				skipWorkgroupsOutside( halfGroups() );
				ShadingChange( b, ivec2( globalId.xy ) );

			} );
			case FFX_FSR3UPSCALER_PASS_PREPARE_REACTIVITY: return kernel( 'PrepareReactivity', [ 8, 8 ], () => {

				skipWorkgroupsOutside( srcGroups() );
				PrepareReactivity( b, ivec2( globalId.xy ), tiledReactivity( b ) );

			} );
			case FFX_FSR3UPSCALER_PASS_LUMA_INSTABILITY: return kernel( 'LumaInstability', [ 8, 8 ], () => {

				skipWorkgroupsOutside( srcGroups() );
				LumaInstability( b, ivec2( globalId.xy ) );

			} );
			case FFX_FSR3UPSCALER_PASS_ACCUMULATE: return kernel( 'Accumulate', [ 8, 8 ], () => {

				skipWorkgroupsOutside( dstGroups() );
				const iPxHrPos = ivec2( globalId.xy ), colours = tiledColours( b );
				const accumulate = () => AccumulatePixel( b, o, iPxHrPos, colours );
				if ( sampleColor ) skyPassThrough( b, iPxHrPos, sampleColor, accumulate );
				else accumulate();

			} );
			default: throw new Error( `FSR3: no kernel for pass ${ passId }` );

		}

	};

	// a clear kernel writes `color` into every texel of a target (each mip level of SPD_MIPS)
	const buildClear = ( job: Fsr3ClearJob ): THREE.ComputeNode => {

		const [ r, g, bl, a ] = job.color;
		switch ( job.target ) {

			case R.FFX_FSR3UPSCALER_RESOURCE_IDENTIFIER_RECONSTRUCTED_PREVIOUS_NEAREST_DEPTH: {

				// the bits of the float value (Host.ts: what the backends clear this R32_UINT to)
				const bits = ffxAsUInt32Cpu( r ); // 1.0 -> 0x3f800000, or 0 when inverted
				return kernel( 'ClearReconstructedPrevNearestDepth', [ 8, 8 ], () => {

					b.SetReconstructedDepth( ivec2( globalId.xy ), uint( bits ) );

				} );

			}
			case R.FFX_FSR3UPSCALER_RESOURCE_IDENTIFIER_SPD_MIPS: {

				return kernel( 'ClearSpdMips', [ 8, 8 ], () => {

					const p = ivec2( globalId.xy );
					// (levels 3 and 4 are neither stored nor read, and a kernel binds at most four
					// storage textures by default)
					for ( const mip of SPD_LEVELS_READ ) b.storeResource( R.FFX_FSR3UPSCALER_RESOURCE_IDENTIFIER_SPD_MIPS, mip, p, vec4( r, g, bl, a ), b.spdMipSize( mip ) );

				} );

			}
			default: {

				const desc = R.FSR3_INTERNAL_RESOURCES.find( ( d ) => d.id === job.target );
				if ( desc === undefined ) throw new Error( `FSR3: no clear for resource ${ job.target }` );
				return kernel( `Clear.${ desc.name }`, [ 8, 8 ], () => {

					b.storeResource( job.target, 0, ivec2( globalId.xy ), vec4( r, g, bl, a ), b.resourceSize( desc.sizeClass ) );

				} );

			}

		}

	};

	return {

		pass( passId: number ): THREE.ComputeNode {

			let k = kernels.get( passId );
			if ( k === undefined ) {

				k = build( passId );
				kernels.set( passId, k );

			}
			return k;

		},

		clear( job: Fsr3ClearJob ): THREE.ComputeNode {

			const key = `${ job.target }:${ job.color.join( ',' ) }`;
			let k = clears.get( key );
			if ( k === undefined ) {

				k = buildClear( job );
				clears.set( key, k );

			}
			return k;

		},

	};

}

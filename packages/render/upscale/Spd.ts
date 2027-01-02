/*!
 * Adapted from the AMD FidelityFX SDK 2.3.0, FSR 3 upscaler 3.1.5 (upscalers/fsr3/include/gpu/spd/
 * ffx_spd.h).
 * SPDX-FileCopyrightText: Copyright (C) 2026 Advanced Micro Devices, Inc.
 * SPDX-License-Identifier: MIT
 */

import { If, ivec2, uint, uvec2, workgroupBarrier } from './Tsl.ts';
import { ffxRemapForWaveReduction, type N } from './Core.ts';

// The Single Pass Downsampler (SPD): a texture's mips 0..2 in one dispatch.
//
// One 256-thread workgroup reduces a 64 x 64 tile; mip 0 is half the source. The user (the shading-change
// pyramid) supplies the callbacks, as upstream's includer defines them: `SpdLoadSourceImage`, `SpdStore`,
// `SpdLoadIntermediate` / `SpdStoreIntermediate` (its workgroup memory) and `SpdReduce4`.
//
// Differences from upstream:
// - Upstream goes on to mip 11, the last ones by the last workgroup to finish. Nothing here reads a mip above 2
//   (ShadingChange.ts), so there is no mip count, no tail and no counter for it.
// - The non-packed 32-bit path with FFX_SPD_NO_WAVE_OPERATIONS (the workgroup-memory reductions:
//   `SpdDownsampleMips_0_1_LDS` and the LDS branch of mip 2); the wave-operation and FFX_HALF
//   paths are not ported (subgroups are optional in WebGPU). The upscaler's own build uses wave
//   operations where it can: the reductions add the same four values in another order, so a mip
//   may differ from upstream's in the last bit.
// - The store's mip index is a build-time number (every call site passes a constant), so a
//   callback picks its binding without a runtime switch.
// - HLSL's `[x][y]` workgroup arrays are flattened to x * 16 + y in the callbacks (ShadingChangePyramid.ts).

export interface SpdCallbacks {
	SpdLoadSourceImage: ( p: N, slice: N ) => N;
	SpdStore: ( p: N, value: N, mip: number, slice: N ) => void;
	SpdLoadIntermediate: ( x: N, y: N ) => N;
	SpdStoreIntermediate: ( x: N, y: N, value: N ) => void;
	SpdReduce4: ( v0: N, v1: N, v2: N, v3: N ) => N;
}

// ---------------------------------------------------------------------------------------------
// CPU

/** ffxSpdSetup (CPU): the workgroup counts, offset, workgroup total and mip count for a rect
 * ( left, top, width, height ); `mips` < 0 derives the count from the rect. */
export function ffxSpdSetup( rectInfo: [ number, number, number, number ], mips = - 1 ): {
	dispatchThreadGroupCountXY: [ number, number ], workGroupOffset: [ number, number ], numWorkGroupsAndMips: [ number, number ],
} {

	const workGroupOffset: [ number, number ] = [ 0, 0 ];
	const dispatchThreadGroupCountXY: [ number, number ] = [ 0, 0 ];
	const numWorkGroupsAndMips: [ number, number ] = [ 0, 0 ];

	// determines the offset of the first tile to downsample based on
	// left (rectInfo[0]) and top (rectInfo[1]) of the subregion.
	workGroupOffset[ 0 ] = Math.trunc( rectInfo[ 0 ] / 64 );
	workGroupOffset[ 1 ] = Math.trunc( rectInfo[ 1 ] / 64 );

	const endIndexX = Math.trunc( ( ( rectInfo[ 0 ] + rectInfo[ 2 ] - 1 ) >>> 0 ) / 64 ); // rectInfo[0] = left, rectInfo[2] = width
	const endIndexY = Math.trunc( ( ( rectInfo[ 1 ] + rectInfo[ 3 ] - 1 ) >>> 0 ) / 64 ); // rectInfo[1] = top, rectInfo[3] = height

	// we only need to dispatch as many thread groups as tiles we need to downsample
	// number of tiles per slice depends on the subregion to downsample
	dispatchThreadGroupCountXY[ 0 ] = ( endIndexX + 1 - workGroupOffset[ 0 ] ) >>> 0;
	dispatchThreadGroupCountXY[ 1 ] = ( endIndexY + 1 - workGroupOffset[ 1 ] ) >>> 0;

	// number of thread groups per slice
	numWorkGroupsAndMips[ 0 ] = ( dispatchThreadGroupCountXY[ 0 ] * dispatchThreadGroupCountXY[ 1 ] ) >>> 0;

	if ( mips >= 0 ) {

		numWorkGroupsAndMips[ 1 ] = mips >>> 0;

	} else {

		// calculate based on rect width and height
		const resolution = Math.max( rectInfo[ 2 ], rectInfo[ 3 ] );
		numWorkGroupsAndMips[ 1 ] = Math.trunc( Math.min( Math.floor( Math.fround( Math.log2( Math.fround( resolution ) ) ) ), 12 ) ) >>> 0;

	}

	return { dispatchThreadGroupCountXY, workGroupOffset, numWorkGroupsAndMips };

}

// ---------------------------------------------------------------------------------------------
// GPU, non-packed version

function ffxSpdWorkgroupShuffleBarrier(): void {

	workgroupBarrier();

}

function SpdReduceIntermediate( cb: SpdCallbacks, i0: N, i1: N, i2: N, i3: N ): N {

	const v0 = cb.SpdLoadIntermediate( i0.x, i0.y );
	const v1 = cb.SpdLoadIntermediate( i1.x, i1.y );
	const v2 = cb.SpdLoadIntermediate( i2.x, i2.y );
	const v3 = cb.SpdLoadIntermediate( i3.x, i3.y );
	return cb.SpdReduce4( v0, v1, v2, v3 );

}

function SpdReduceLoadSourceImage( cb: SpdCallbacks, base: N, slice: N ): N {

	// ( SPD_LINEAR_SAMPLER is not defined by the upscaler: four loads )
	const v0 = cb.SpdLoadSourceImage( ivec2( base.add( ivec2( 0, 0 ) ) ), slice );
	const v1 = cb.SpdLoadSourceImage( ivec2( base.add( ivec2( 0, 1 ) ) ), slice );
	const v2 = cb.SpdLoadSourceImage( ivec2( base.add( ivec2( 1, 0 ) ) ), slice );
	const v3 = cb.SpdLoadSourceImage( ivec2( base.add( ivec2( 1, 1 ) ) ), slice );
	return cb.SpdReduce4( v0, v1, v2, v3 );

}

function SpdDownsampleMips_0_1_LDS( cb: SpdCallbacks, x: N, y: N, workGroupID: N, localInvocationIndex: N, slice: N ): void {

	const wg64 = ivec2( workGroupID.mul( 64 ) ), wg32 = ivec2( workGroupID.mul( 32 ) );
	const ix = ivec2( x, y );
	const v: N[] = [];

	let tex = wg64.add( ix.mul( 2 ) );
	let pix = wg32.add( ix );
	v[ 0 ] = SpdReduceLoadSourceImage( cb, tex, slice ).toVar();
	cb.SpdStore( pix, v[ 0 ], 0, slice );

	tex = wg64.add( ix.mul( 2 ).add( ivec2( 32, 0 ) ) );
	pix = wg32.add( ix.add( ivec2( 16, 0 ) ) );
	v[ 1 ] = SpdReduceLoadSourceImage( cb, tex, slice ).toVar();
	cb.SpdStore( pix, v[ 1 ], 0, slice );

	tex = wg64.add( ix.mul( 2 ).add( ivec2( 0, 32 ) ) );
	pix = wg32.add( ix.add( ivec2( 0, 16 ) ) );
	v[ 2 ] = SpdReduceLoadSourceImage( cb, tex, slice ).toVar();
	cb.SpdStore( pix, v[ 2 ], 0, slice );

	tex = wg64.add( ix.mul( 2 ).add( ivec2( 32, 32 ) ) );
	pix = wg32.add( ix.add( ivec2( 16, 16 ) ) );
	v[ 3 ] = SpdReduceLoadSourceImage( cb, tex, slice ).toVar();
	cb.SpdStore( pix, v[ 3 ], 0, slice );

	for ( let i = 0; i < 4; i ++ ) {

		cb.SpdStoreIntermediate( x, y, v[ i ] );
		ffxSpdWorkgroupShuffleBarrier();
		If( localInvocationIndex.lessThan( 64 ), () => {

			v[ i ].assign( SpdReduceIntermediate( cb, uvec2( x.mul( 2 ).add( 0 ), y.mul( 2 ).add( 0 ) ), uvec2( x.mul( 2 ).add( 1 ), y.mul( 2 ).add( 0 ) ), uvec2( x.mul( 2 ).add( 0 ), y.mul( 2 ).add( 1 ) ), uvec2( x.mul( 2 ).add( 1 ), y.mul( 2 ).add( 1 ) ) ) );
			cb.SpdStore( ivec2( workGroupID.mul( 16 ) ).add( ivec2( x.add( ( i % 2 ) * 8 ), y.add( Math.trunc( i / 2 ) * 8 ) ) ), v[ i ], 1, slice );

		} );
		ffxSpdWorkgroupShuffleBarrier();

	}

	If( localInvocationIndex.lessThan( 64 ), () => {

		cb.SpdStoreIntermediate( x.add( 0 ), y.add( 0 ), v[ 0 ] );
		cb.SpdStoreIntermediate( x.add( 8 ), y.add( 0 ), v[ 1 ] );
		cb.SpdStoreIntermediate( x.add( 0 ), y.add( 8 ), v[ 2 ] );
		cb.SpdStoreIntermediate( x.add( 8 ), y.add( 8 ), v[ 3 ] );

	} );

}

function SpdDownsampleMip_2( cb: SpdCallbacks, x: N, y: N, workGroupID: N, localInvocationIndex: N, slice: N ): void {

	If( localInvocationIndex.lessThan( 64 ), () => {

		const v = SpdReduceIntermediate( cb, uvec2( x.mul( 2 ).add( 0 ), y.mul( 2 ).add( 0 ) ), uvec2( x.mul( 2 ).add( 1 ), y.mul( 2 ).add( 0 ) ), uvec2( x.mul( 2 ).add( 0 ), y.mul( 2 ).add( 1 ) ), uvec2( x.mul( 2 ).add( 1 ), y.mul( 2 ).add( 1 ) ) ).toVar();
		cb.SpdStore( ivec2( workGroupID.mul( 8 ) ).add( ivec2( x, y ) ), v, 2, slice );

	} );

}

/** The thread's x, y in its 64 x 64 tile's 16 x 16 quarter, from SV_GroupIndex. */
function SpdThreadXY( localInvocationIndex: N ): { x: N, y: N } {

	const sub_xy = ffxRemapForWaveReduction( localInvocationIndex.mod( 64 ) ).toVar();
	const x = sub_xy.x.add( uint( 8 ).mul( localInvocationIndex.shiftRight( 6 ).mod( 2 ) ) ).toVar();
	const y = sub_xy.y.add( uint( 8 ).mul( localInvocationIndex.shiftRight( 7 ) ) ).toVar();
	return { x, y };

}

/** SpdDownsample (with the work group offset): mips 0..2 of this workgroup's 64 x 64 tile. */
export function SpdDownsample( cb: SpdCallbacks, workGroupID: N, localInvocationIndex: N, slice: N, workGroupOffset: N ): void {

	const wg = uvec2( workGroupID ).add( workGroupOffset ).toVar();
	const { x, y } = SpdThreadXY( localInvocationIndex );
	SpdDownsampleMips_0_1_LDS( cb, x, y, wg, localInvocationIndex, slice );
	ffxSpdWorkgroupShuffleBarrier();
	SpdDownsampleMip_2( cb, x, y, wg, localInvocationIndex, slice );

}

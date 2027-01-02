/*!
 * Adapted from the AMD FidelityFX SDK 2.3.0, FSR 3 upscaler 3.1.5 (upscalers/fsr3/include/gpu/
 * fsr3upscaler/ffx_fsr3upscaler_sample.h).
 * SPDX-FileCopyrightText: Copyright (C) 2026 Advanced Micro Devices, Inc.
 * SPDX-License-Identifier: MIT
 */

import { Fn, float, int, abs, min, max, sin, select } from './Tsl.ts';
import type { N } from './Core.ts';
import { FSR3UPSCALER_EPSILON } from './Common.ts';
import type { Fsr3Bindings } from './Bindings.ts';

// FSR 3's resampling kernels: Lanczos 2 as the reference, a LUT and FSR 1's approximation.
//
// Differences from upstream:
// - The FFX_HALF / min16 variants are not ported.
// - Of its samplers over a 4 x 4 fetch none is: the history alone asked for one, and has its own (Specialised.ts `sampleHistory`).
// - `Lanczos2_UseLUT` reads the LUT through the bindings (`SampleLanczos2Weight`).

export const Lanczos2NoClamp = /*@__PURE__*/ Fn( ( [ x ]: N[] ) => {

	const PI = 3.141592653589793; // TODO: share SDK constants
	const px = x.mul( PI ).toVar();
	const hpx = x.mul( 0.5 * PI ).toVar();
	return select( abs( x ).lessThan( FSR3UPSCALER_EPSILON ), float( 1.0 ), sin( px ).div( px ).mul( sin( hpx ).div( hpx ) ) );

} ).setLayout( { name: 'Lanczos2NoClamp', type: 'float', inputs: [ { name: 'x', type: 'float' } ] } );

export const Lanczos2 = /*@__PURE__*/ Fn( ( [ x ]: N[] ) => {

	return Lanczos2NoClamp( min( abs( x ), float( 2.0 ) ) );

} ).setLayout( { name: 'Lanczos2', type: 'float', inputs: [ { name: 'x', type: 'float' } ] } );

// FSR1 lanczos approximation. Input is x*x and must be <= 4.
export const Lanczos2ApproxSqNoClamp = /*@__PURE__*/ Fn( ( [ x2 ]: N[] ) => {

	const a = float( 2.0 / 5.0 ).mul( x2 ).sub( 1 ).toVar();
	const b = float( 1.0 / 4.0 ).mul( x2 ).sub( 1 ).toVar();
	return float( 25.0 / 16.0 ).mul( a ).mul( a ).sub( 25.0 / 16.0 - 1 ).mul( b.mul( b ) );

} ).setLayout( { name: 'Lanczos2ApproxSqNoClamp', type: 'float', inputs: [ { name: 'x2', type: 'float' } ] } );

export const Lanczos2ApproxSq = /*@__PURE__*/ Fn( ( [ x2 ]: N[] ) => {

	return Lanczos2ApproxSqNoClamp( min( x2, float( 4.0 ) ) );

} ).setLayout( { name: 'Lanczos2ApproxSq', type: 'float', inputs: [ { name: 'x2', type: 'float' } ] } );

export const Lanczos2ApproxNoClamp = /*@__PURE__*/ Fn( ( [ x ]: N[] ) => {

	return Lanczos2ApproxSqNoClamp( x.mul( x ) );

} ).setLayout( { name: 'Lanczos2ApproxNoClamp', type: 'float', inputs: [ { name: 'x', type: 'float' } ] } );

export function Lanczos2_UseLUT( b: Fsr3Bindings, x: N ): N {

	return b.SampleLanczos2Weight( abs( x ) );

}

/**
 * The four weights of the 1D filter at t, which upstream's Lanczos2( fColor0..3, t ) computes at
 * each call.
 */
export function weights4( weight: ( x: N ) => N, t: N ): N[] {

	return [
		weight( float( - 1.0 ).sub( t ) ).toVar(),
		weight( float( - 0.0 ).sub( t ) ).toVar(),
		weight( float( + 1.0 ).sub( t ) ).toVar(),
		weight( float( + 2.0 ).sub( t ) ).toVar(),
	];

}

// Clamp by offset direction. Assuming iPxSample is already in range and iPxOffset is compile time constant.
export const ClampCoord = /*@__PURE__*/ Fn( ( [ iPxSample, iPxOffset, iTextureSize ]: N[] ) => {

	const result = iPxSample.add( iPxOffset ).toVar();
	result.x.assign( max( int( 1 ), min( result.x, iTextureSize.x.sub( 2 ) ) ) );
	result.y.assign( max( int( 1 ), min( result.y, iTextureSize.y.sub( 2 ) ) ) );
	return result;

} ).setLayout( { name: 'ClampCoord', type: 'ivec2', inputs: [ { name: 'iPxSample', type: 'ivec2' }, { name: 'iPxOffset', type: 'ivec2' }, { name: 'iTextureSize', type: 'ivec2' } ] } );

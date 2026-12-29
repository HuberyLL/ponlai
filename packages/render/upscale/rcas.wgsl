/*!
 * Adapted from the AMD FidelityFX SDK 2.3.0, FSR 3 upscaler 3.1.5 (upscalers/fsr3/include/gpu/fsr1/
 * ffx_fsr1.h, the RCAS part).
 * SPDX-FileCopyrightText: Copyright (C) 2026 Advanced Micro Devices, Inc.
 * SPDX-License-Identifier: MIT
 */
// needs: `fn tap( at: vec2i ) -> vec3f`, a pixel of the picture to be sharpened, 0 to 1, also where `at` lies outside it
// FSR 1's robust contrast-adaptive sharpening as the FSR 3 upscaler has it (`FSR_RCAS_F`, with FSR_RCAS_DENOISE), for a step that reads what was gathered anyway: a pass
// of its own would write and read the whole picture once more. It solves for the most sharpening that a cross of five pixels allows before the result clips, and
// does less of it on what looks like noise.
const RCAS_LIMIT = 0.25 - 1.0 / 16.0;
/** Two to the stops that it holds back. FSR 3 has names for 0 to 2; at 1 a picture has as much detail as the one of many samples, or a little less. */
const RCAS_STRENGTH = 0.5;

fn rcasMin( a: vec3f, b: vec3f, c: vec3f, d: vec3f ) -> vec3f { return min( min( a, b ), min( c, d ) ); }
fn rcasMax( a: vec3f, b: vec3f, c: vec3f, d: vec3f ) -> vec3f { return max( max( a, b ), max( c, d ) ); }
/** One over it, nearly ( ffxApproximateReciprocalMedium ): with a rougher one the picture's tones would shift visibly. */
fn rcasOver( x: f32 ) -> f32 { let b = bitcast<f32>( 0x7ef19fffu - bitcast<u32>( x ) ); return b * ( 2.0 - b * x ); }
/** How bright, times two. */
fn rcasLuma( c: vec3f ) -> f32 { return c.b * 0.5 + ( c.r * 0.5 + c.g ); }

fn sharpened( at: vec2i ) -> vec3f {

	//    b
	//  d e f
	//    h
	let b = tap( at + vec2i( 0, - 1 ) );
	let d = tap( at + vec2i( - 1, 0 ) );
	let e = tap( at );
	let f = tap( at + vec2i( 1, 0 ) );
	let h = tap( at + vec2i( 0, 1 ) );
	let round = vec4f( rcasLuma( b ), rcasLuma( d ), rcasLuma( f ), rcasLuma( h ) );
	let own = rcasLuma( e );
	let least = min( min( round.x, round.y ), min( round.z, round.w ) );
	let most = max( max( round.x, round.y ), max( round.z, round.w ) );
	let noise = 1.0 - 0.5 * saturate( abs( dot( round, vec4f( 0.25 ) ) - own ) * rcasOver( max( most, own ) - min( least, own ) ) );
	let low = rcasMin( b, d, f, h );
	let high = rcasMax( b, d, f, h );
	let hitLow = low / ( 4.0 * high ) * saturate( own / least );
	let hitHigh = ( 1.0 - high ) / ( 4.0 * low - 4.0 );
	let lobes = max( - hitLow, hitHigh );
	let lobe = max( - RCAS_LIMIT, min( max( lobes.r, max( lobes.g, lobes.b ) ), 0.0 ) ) * RCAS_STRENGTH * noise;
	return ( lobe * ( b + d + f + h ) + e ) * rcasOver( 4.0 * lobe + 1.0 );

}

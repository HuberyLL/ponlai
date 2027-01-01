/*!
 * Adapted from the AMD FidelityFX SDK 2.3.0, FSR 3 upscaler 3.1.5 (upscalers/fsr3/include/gpu/
 * fsr3upscaler/ffx_fsr3upscaler_luma_pyramid.h).
 * SPDX-FileCopyrightText: Copyright (C) 2026 Advanced Micro Devices, Inc.
 * SPDX-License-Identifier: MIT
 */

import { ivec2 } from './Tsl.ts';
import { ClampLoad } from './Common.ts';
import type { N } from './Core.ts';
import type { Fsr3Bindings } from './Bindings.ts';

// What FSR 3's luminance pyramid leaves to the passes after it: the farthest depth at half the render size.
//
// Differences from upstream: that is all there is of it. Upstream halves the luma of the whole picture down to
// one texel as well, for the auto exposure; here whoever draws the picture sets how it is exposed, and nothing
// else reads that.

/** One texel of the farthest depth's mip 1: the mean of the four it stands for. */
export function FarthestDepthMip1( b: Fsr3Bindings, iPxPos: N ): void {

	const first = ivec2( iPxPos ).mul( 2 ).toVar(), at = ( x: number, y: number ): N => b.LoadFarthestDepth( ClampLoad( first, ivec2( x, y ), ivec2( b.RenderSize() ) ) );
	b.StoreFarthestDepthMip1( iPxPos, at( 0, 0 ).add( at( 0, 1 ) ).add( at( 1, 0 ) ).add( at( 1, 1 ) ).mul( 0.25 ) );

}

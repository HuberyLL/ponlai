/*!
 * Adapted from the AMD FidelityFX SDK 2.3.0, FSR 3 upscaler 3.1.5 (upscalers/fsr3/include/gpu/
 * fsr3upscaler/ffx_fsr3upscaler_reproject.h).
 * SPDX-FileCopyrightText: Copyright (C) 2026 Advanced Micro Devices, Inc.
 * SPDX-License-Identifier: MIT
 */

import { vec2, ivec2 } from './Tsl.ts';
import type { N } from './Core.ts';
import { IsUvInside, RGBToYCoCg, type AccumulationPassCommonParams, type AccumulationPassData } from './Common.ts';
import { sampleHistory } from './Specialised.ts';
import type { Fsr3Bindings } from './Bindings.ts';
import type { Fsr3ShaderOptions } from './Host.ts';

// FSR 3's history reprojection: last frame's colour and lock, sampled with Lanczos.
//
// The colour is the previous frame's upscaled one, and `GetMotionVector` gives the motion vector
// the accumulation uses.
//
// Differences from upstream: the picture before is sampled by Specialised.ts `sampleHistory`, not by
// the 4 x 4 loads that upstream's macros declare.

export function GetMotionVector( b: Fsr3Bindings, o: Fsr3ShaderOptions, iPxHrPos: N, fHrUv: N ): N {

	if ( o.FFX_FSR3UPSCALER_OPTION_LOW_RESOLUTION_MOTION_VECTORS ) {

		return b.LoadDilatedMotionVector( ivec2( fHrUv.mul( vec2( b.RenderSize() ) ) ) );

	}
	return b.LoadInputMotionVector( o, iPxHrPos );

}

export function ComputeReprojectedUVs( params: AccumulationPassCommonParams ): void {

	params.fReprojectedHrUv.assign( params.fHrUv.add( params.fMotionVector ) );

	params.bIsExistingSample.assign( IsUvInside( params.fReprojectedHrUv ) );

}

export function ReprojectHistoryColor( b: Fsr3Bindings, params: AccumulationPassCommonParams, data: AccumulationPassData ): void {

	const fReprojectedHistory = sampleHistory( b, params.fReprojectedHrUv, b.PreviousFrameUpscaleSize() ).toVar();

	data.fHistoryColor.assign( fReprojectedHistory.rgb );
	data.fHistoryColor.mulAssign( b.DeltaPreExposure() );
	data.fHistoryColor.mulAssign( b.Exposure() );

	data.fHistoryColor.assign( RGBToYCoCg( data.fHistoryColor ) );

	data.fLock.assign( fReprojectedHistory.w );

}

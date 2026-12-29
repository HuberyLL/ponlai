/*!
 * Adapted from the AMD FidelityFX SDK 2.3.0, FSR 3 upscaler 3.1.5 (upscalers/fsr3/include/gpu/fsr1/
 * ffx_fsr1.h, the RCAS part).
 * SPDX-FileCopyrightText: Copyright (C) 2026 Advanced Micro Devices, Inc.
 * SPDX-License-Identifier: MIT
 */

import { ffxAsUInt32Cpu, ffxPackHalf2x16 } from './Core.ts';

// The host's constants of FSR 1's sharpening (RCAS), which the FSR 3 upscaler's host works out with the rest of a frame's.
// The sharpening itself is rcas.wgsl.

/** FsrRcasCon: the constants for a sharpness in stops ( 0 the most, N > 0 the stops of reduction ). */
export function FsrRcasCon( sharpness: number ): [ number, number, number, number ] {

	// Transform from stops to linear value.
	sharpness = Math.fround( Math.pow( 2, Math.fround( - sharpness ) ) );
	const hSharp: [ number, number ] = [ sharpness, sharpness ];
	return [ ffxAsUInt32Cpu( sharpness ), ffxPackHalf2x16( hSharp ), 0, 0 ];

}

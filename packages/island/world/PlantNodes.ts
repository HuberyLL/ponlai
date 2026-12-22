/*!
 * Adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater),
 * src/world/vegetation/VegNodes.js (vegNoise, C).
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import type * as THREE from 'three/webgpu';
import { Fn, float, floor, fract, frontFacing, mix, select, vec2, vec3 } from 'three/tsl';
import { hash12 } from '../../render/index.ts';

// The shader helpers shared by the plants adapted from tidewater.
//
// tidewater's value noise, its colours (written as sRGB, used as linear values) and a leaf's
// underside, for the herbs (HerbMaterials.ts) and the things (things/<name>/Materials.ts).

type V2 = THREE.Node<'vec2'>;
type V3 = THREE.Node<'vec3'>;

/** tidewater's value noise (VegNodes.js vegNoise): hash12 at the cell's corners, eased; 0..1. */
export const valueNoise = Fn( ( [ p ]: [ V2 ] ) => {

	const i = floor( p ), fr = fract( p );
	const u = fr.mul( fr ).mul( fr.mul( - 2 ).add( 3 ) );
	const a = hash12( i ), b = hash12( i.add( vec2( 1, 0 ) ) ), c = hash12( i.add( vec2( 0, 1 ) ) ), d = hash12( i.add( vec2( 1, 1 ) ) );
	return mix( mix( a, b, u.x ), mix( c, d, u.x ), u.y );

} ).setLayout( { name: 'plantValueNoise', type: 'float', inputs: [ { name: 'p', type: 'vec2' } ] } );

/** An sRGB colour ( 0xRRGGBB ) as its linear values. */
export const linearRgb = ( hex: number ): [ number, number, number ] => [ hex >> 16, ( hex >> 8 ) & 255, hex & 255 ].map( ( c ) => {

	const v = c / 255;
	return v <= 0.04045 ? v / 12.92 : ( ( v + 0.055 ) / 1.055 ) ** 2.4;

} ) as [ number, number, number ];

/** An sRGB colour ( 0xRRGGBB ) as a node of its linear values. */
export const linear = ( hex: number ) => vec3( ...linearRgb( hex ) );

/** `colour` on a front face, times `under` on a back face (a leaf's underside). Weighted, not
 * selected: a select by a scalar is a branch, and a colour that takes a derivative must not be
 * built inside one. */
export const facing = ( colour: V3, under: V3 ): V3 => mix( colour.mul( under ), colour, select( frontFacing, float( 1 ), float( 0 ) ) );

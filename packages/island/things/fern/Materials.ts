/*!
 * Adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater),
 * src/world/vegetation/VegMaterials.js (the fern's pinnae and colour).
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import type * as THREE from 'three/webgpu';
import { abs, attribute, float, floor, fract, frontFacing, fwidth, max, min, mix, select, smoothstep, sqrt, uv, vec2, vec3, vec4 } from 'three/tsl';
import { type Shared, branchBend, hash12, leafFlutter, placeVertex, sprayBend, vegetationMaterial, windField, type PlantInstances } from '../../../render/index.ts';

// The fern's surface (Draw.ts): its pinnae, cut from each wing in the shader, and their colour.
//
// The pinnae (`pinnaCut`), tidewater's fern pinnae on the wing's uv ( s along the frond, t across
// the wing): 26 to a wing, each rounded (half an ellipse, about two thirds of its spacing wide at
// the rachis), its own length from 0.8 to 1 of the wing's by a hash of its number and the frond's
// seed, none in the first 0.04 of the frond; the rachis a strip 6 mm wide on each wing. A pinna
// narrower than a
// pixel widens to 0.6 of its spacing a pixel of s (tidewater's fwidth widening), so a far frond
// turns solid rather than shimmering; drawn whole or not at all, as tidewater's.
// The colour (`fernColour`), tidewater's fern: from a dark to a fresh green (its sRGB values in
// linear) along the frond (0.6 of the way by the share along it, from a tenth on) and by the plant
// (0.4 of it by the plant's place on its tint, `look` w), each pinna 0.85 to 1.1 of it by its hash;
// the wing's underside duller and a little bluer than its upper side (tidewater's factors). No
// compensation for tidewater's own light was there to leave out.
// The wind (Draw.ts header): each frond's branch and spray bends from the plant's wind field
// (Deform.ts), its pinnae fluttering at FERN_FLUTTER Hz: a starting value.

/** An sRGB colour ( 0xRRGGBB ) in linear values. */
const linear = ( hex: number ) => vec3( ...[ hex >> 16, ( hex >> 8 ) & 255, hex & 255 ].map( ( c ) => {

	const v = c / 255;
	return v <= 0.04045 ? v / 12.92 : ( ( v + 0.055 ) / 1.055 ) ** 2.4;

} ) as [ number, number, number ] );

/** tidewater's pinnae a wing (VegMaterials.js vegPlantMask, its fern). */
const PINNAE = 26;

/** The pinnae's flutter rate (Hz: Deform.ts leafFlutter). */
const FERN_FLUTTER = 3;

type F = THREE.Node<'float'>;

/** The wing's cut at uv ( s, t ), the frond's pinnae length `Ll` (m) and seed: 1 on a pinna or the
 * rachis, 0 between (see the header). fwidth( s ) is taken before any branch (the cut has none). */
function pinnaCut( s: F, t: F, Ll: F, seed: F ): F {

	const fwS = fwidth( s );
	const x = s.mul( PINNAE );
	const k = floor( x );
	const r2 = hash12( vec2( k, seed.mul( 31.1 ) ) );
	const fx = fract( x ).sub( 0.5 );
	const tt = t.div( mix( 0.8, 1, r2 ) ).toVar();
	const hw = sqrt( max( float( 1 ).sub( tt.mul( tt ) ), 0 ) ).mul( 0.34 );
	const inside = tt.lessThan( 1 );
	const hwE = max( hw, min( fwS.mul( PINNAE * 0.6 ), 0.5 ).mul( select( inside, float( 1 ), float( 0 ) ) ) );
	const leaf = abs( fx ).lessThan( hwE ).and( inside ).and( s.greaterThan( 0.04 ) );
	const rachis = t.mul( Ll ).lessThan( 0.006 );
	return select( leaf.or( rachis ), float( 1 ), float( 0 ) );

}

/** The fern's albedo at the wing's s, the frond's seed and the plant's place on its tint `iv`
 * (see the header). */
function fernColour( s: F, seed: F, iv: F ): THREE.Node<'vec3'> {

	const c = mix( linear( 0x345c20 ), linear( 0x55802c ), smoothstep( 0.1, 1, s ).mul( 0.6 ).add( iv.mul( 0.4 ) ) );
	const col = c.mul( mix( 0.85, 1.1, hash12( vec2( floor( s.mul( PINNAE ) ), seed ) ) ) ).toVar();
	return select( frontFacing, col, col.mul( vec3( 0.74, 0.8, 0.84 ) ) );

}

/** The fern's material over a plant draw's prototype (PlantInstances.ts): the vegetation's leaf
 * family cut by `pinnaCut`, coloured by `fernColour`, each frond bending and its pinnae
 * fluttering in the wind. */
export function fernMaterial( shared: Shared, plants: PlantInstances ): THREE.MeshStandardNodeMaterial {

	const v = plants.vertex(), place = placeVertex( v );
	const st = uv();
	const frond = attribute<'vec2'>( 'frond', 'vec2' );
	return vegetationMaterial( shared, {
		family: 'leaf', name: 'fern', roughness: 0.7,
		cutout: pinnaCut( st.x, st.y, frond.x, frond.y ),
		wet: { tint: 0.75, roughness: 0.25 },
		color: ( tint ) => vec4( fernColour( st.x, frond.y, v.lookVarying.w ).mul( tint ).mul( shared.leafGain ), 1 ),
		rest: place.position,
		displacement: ( wind ) => {

			const field = windField( wind, place.root.xz ).toVar();
			const limbs = branchBend( wind, place.position, place.root, place.limb( 'branchFrom' ), place.limb( 'branchTo' ), field )
				.add( sprayBend( wind, place.position, place.root, place.limb( 'sprayFrom' ), place.limb( 'sprayTo' ), field ) );
			return place.position.add( limbs ).add( leafFlutter( wind, field, place.normal, place.sway.y, place.sway.z, FERN_FLUTTER, place.position ) );

		},
		beforePosition: place.before,
		light: { scale: float( 1 ), translucency: 0.5 },
	} );

}

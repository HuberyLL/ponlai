/*!
 * Adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater),
 * src/world/vegetation/VegMaterials.js (the banana's blade and pseudostem) and VegNodes.js
 * (vegNoise).
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import type * as THREE from 'three/webgpu';
import { Fn, abs, attribute, clamp, float, floor, fract, frontFacing, fwidth, max, mix, select, sin, smoothstep, step, uv, vec2, vec3, vec4 } from 'three/tsl';
import { type Shared, CROWN_DRAG, branchBend, hash12, leafFlutter, mainBend, placeVertex, sprayBend, vegetationMaterial, type PlantInstances } from '../../render/index.ts';

// The banana's surface (Banana.ts): its blades, torn and cut in the shader, and their colour.
//
// The cut (`bladeCut`), tidewater's banana: the blade whole but for its tears, along 13 lateral
// strips a leaf (their line wavering by a sine of the share along it), each strip torn or not by a
// hash of its number and the leaf's seed (more on an older leaf, most on a dead one), a tear running
// in from the margin past a share across the half blade drawn per strip, cutting the strip's edge
// off; the margin ragged by a value noise. The pseudostem (u < 0) is never cut. A tear narrower than
// a pixel closes, so a far leaf turns whole rather than shimmering (tidewater draws every tear).
// The colour (`bananaColour`), tidewater's banana (its sRGB values in linear):
// - the pseudostem: overlapping sheaths in vertical streaks, dark blotches, dry brown sheath
//   peeling low down;
// - the blade: a muted green by the clump and the leaf, yellowing with age; faint lateral veins
//   (260 a leaf, which fade to their mean where they near a pixel apart: tidewater draws them at any
//   distance), a low mottle, a pale midrib, the margin and the torn strips' edges dried brown (more
//   with age), a dead leaf brown and papery;
// - the underside of every part duller and a little bluer than its upper side (tidewater's factors).
// The clump's seed is its `look` x (Banana.ts); its place on the greens, tidewater's hash of it. No
// compensation for tidewater's own light was there to leave out.
// The wind (Banana.ts header): the clump's main bend at BANANA_WIND's rate, each leaf's branch and
// spray bends, the blade fluttering at BANANA_WIND.flutter Hz. The pseudostem lets no light
// through; the blade the fern's share.

/** An sRGB colour ( 0xRRGGBB ) in linear values. */
const linear = ( hex: number ) => vec3( ...[ hex >> 16, ( hex >> 8 ) & 255, hex & 255 ].map( ( c ) => {

	const v = c / 255;
	return v <= 0.04045 ? v / 12.92 : ( ( v + 0.055 ) / 1.055 ) ** 2.4;

} ) as [ number, number, number ] );

/** The banana's wind (Deform.ts mainBend's rate and drag exponent, a leaved crown's; leafFlutter's
 * rate in Hz): starting values. */
export const BANANA_WIND = { rate: 0.12, drag: 2 + CROWN_DRAG.v, flutter: 2.5 } as const;

type F = THREE.Node<'float'>;
type V2 = THREE.Node<'vec2'>;

/** tidewater's value noise (VegNodes.js vegNoise): hash12 at the cell's corners, eased. */
const valueNoise = Fn( ( [ p ]: [ V2 ] ) => {

	const i = floor( p ), fr = fract( p );
	const u = fr.mul( fr ).mul( fr.mul( - 2 ).add( 3 ) );
	const a = hash12( i ), b = hash12( i.add( vec2( 1, 0 ) ) ), c = hash12( i.add( vec2( 0, 1 ) ) ), d = hash12( i.add( vec2( 1, 1 ) ) );
	return mix( mix( a, b, u.x ), mix( c, d, u.x ), u.y );

} ).setLayout( { name: 'bananaValueNoise', type: 'float', inputs: [ { name: 'p', type: 'vec2' } ] } );

/** 1 on the pseudostem (its u in [ -1, -0.5 ]: vegetation/Frond.ts `addTube`), 0 on a blade (u
 * from 0). */
const onStalk = ( s: F ): F => step( s, float( - 0.25 ) );

/** The share along the leaf of its lateral strips (13 a leaf, wavering by the leaf's seed). */
const strips = ( s: F, fseed: F ): F => s.mul( 13 ).add( sin( s.mul( 31 ).add( fseed.mul( 10 ) ) ).mul( 0.35 ) );

/** The blade's cut at uv ( s, t ), its leaf's age and seed and the clump's seed: 1 on the blade or
 * the pseudostem, 0 in a tear or past the margin (see the header). fwidth is taken before any
 * branch (the cut has none). */
function bladeCut( s: F, t: F, age: F, fseed: F, seed: F ): F {

	const x = strips( s, fseed ).toVar();
	const fwX = fwidth( x );
	const k = floor( x );
	const r1 = hash12( vec2( k, fseed.mul( 7.7 ) ) );
	const r2 = hash12( vec2( k.add( 0.5 ), fseed.mul( 3.3 ).add( seed ) ) );
	const fx = abs( fract( x ).sub( 0.5 ) );
	// dead leaves are shredded
	const dead = step( 0.8, age );
	// where the tear's edge runs across the strip (0.5 its middle's line)
	const from = mix( 0.45, 0.37, r2 ).sub( dead.mul( 0.12 ) );
	const tear = r1.lessThan( mix( age.mul( 0.6 ).add( 0.45 ), 0.95, dead ) )
		.and( t.greaterThan( mix( 0.12, 0.75, r2 ).mul( mix( 1, 0.4, dead ) ) ) )
		.and( fx.greaterThan( from ) )
		// a tear narrower than a pixel closes (it cuts 0.5 - from off each of the strip's edges)
		.and( float( 0.5 ).sub( from ).greaterThan( fwX ) );
	const edge = t.lessThan( float( 0.985 ).sub( valueNoise( vec2( s.mul( 60 ), fseed.mul( 9 ) ) ).mul( 0.07 ) ) );
	return max( select( tear.not().and( edge ), float( 1 ), float( 0 ) ), onStalk( s ) );

}

/** The banana's albedo at uv ( s, t ), its leaf's age and seed and the clump's seed (see the
 * header). */
function bananaColour( s: F, t: F, age: F, fseed: F, seed: F ): THREE.Node<'vec3'> {

	const iv = hash12( vec2( seed.mul( 37.1 ), 1.7 ) );
	// the pseudostem: f along it, t round it
	const f = s.add( 1 ).mul( 2 );
	const streakS = valueNoise( vec2( t.mul( 26 ), f.mul( 3 ).add( fseed.mul( 7 ) ) ) );
	const blotch = valueNoise( vec2( t.mul( 9 ), f.mul( 6 ).add( fseed.mul( 13 ) ) ) );
	const sheath = mix( mix( linear( 0x55672e ), linear( 0x6e7d3a ), streakS.mul( 0.7 ).add( iv.mul( 0.3 ) ) ), linear( 0x3a2a28 ), smoothstep( 0.6, 0.8, blotch ).mul( 0.6 ) );
	const dry = smoothstep( 0.45, 0.7, valueNoise( vec2( t.mul( 14 ).add( 3 ), f.mul( 2.5 ).add( fseed.mul( 19 ) ) ) ) ).mul( smoothstep( 0.8, 0.2, f ) );
	const stem = mix( sheath, mix( linear( 0x6a5233 ), linear( 0x8e7a52 ), streakS ), dry.mul( 0.9 ) );
	// the blade
	const lf = hash12( vec2( fseed.mul( 23.1 ), seed.mul( 3.7 ) ) );
	const base = mix( mix( linear( 0x3f5f24 ), linear( 0x55742d ), iv.mul( 0.55 ).add( lf.mul( 0.45 ) ) ), linear( 0x7c7d35 ), smoothstep( 0.35, 0.6, age ).mul( 0.55 ) );
	// the veins: 260 a leaf, at their mean ( 0.035 ) where they near a pixel apart
	const cycles = fwidth( s ).mul( 260 / ( 2 * Math.PI ) );
	const vein = sin( s.mul( 260 ) ).mul( 0.035 ).mul( float( 1 ).sub( smoothstep( 0.25, 0.5, cycles ) ) ).add( 0.035 );
	const mott = valueNoise( vec2( s.mul( 11 ).add( fseed.mul( 3 ) ), t.mul( 4 ) ) );
	const veined = base.mul( vein.add( 0.94 ) ).mul( mott.mul( 0.14 ).add( 0.93 ) );
	const ribbed = mix( veined, linear( 0xa9b06e ), smoothstep( 0.05, 0, t ).mul( 0.75 ) );
	const stripEdge = smoothstep( 0.36, 0.47, abs( fract( strips( s, fseed ) ).sub( 0.5 ) ) ).mul( smoothstep( 0.4, 0.8, t ) ).mul( age.add( 0.3 ) );
	const dryEdge = smoothstep( 0.72, 1, t.add( valueNoise( vec2( s.mul( 25 ), fseed.mul( 4 ) ) ).sub( 0.5 ).mul( 0.3 ) ) ).mul( age.mul( 0.8 ).add( 0.45 ) );
	const browned = mix( ribbed, mix( linear( 0x6b5531 ), linear( 0x8f7a48 ), mott ), clamp( max( dryEdge, stripEdge.mul( 0.6 ) ), 0, 1 ).mul( 0.85 ) );
	const deadC = mix( linear( 0x5e4a2c ), linear( 0x86704a ), valueNoise( vec2( s.mul( 18 ), t.mul( 3 ).add( fseed.mul( 5 ) ) ) ) );
	const blade = mix( browned, deadC, smoothstep( 0.85, 0.95, age ) );
	// weighted, not selected: a select by a scalar is a branch, and the veins take a derivative
	const col = mix( blade, stem, onStalk( s ) ).toVar();
	return select( frontFacing, col, col.mul( vec3( 0.74, 0.8, 0.84 ) ) );

}

/** The banana's material over its plant draws (PlantInstances.ts): the vegetation's leaf family cut
 * by `bladeCut`, coloured by `bananaColour`, the clump bending as one plant and each leaf on it,
 * stippled across the level switch. */
export function bananaMaterial( shared: Shared, plants: PlantInstances ): THREE.MeshStandardNodeMaterial {

	const v = plants.vertex(), place = placeVertex( v );
	const st = uv();
	const blade = attribute<'vec2'>( 'blade', 'vec2' );
	const seed = v.lookVarying.x;
	let bend: V2 | undefined;
	const material = vegetationMaterial( shared, {
		family: 'leaf', name: 'banana', roughness: 0.7,
		cutout: bladeCut( st.x, st.y, blade.x, blade.y, seed ),
		wet: { tint: 0.75, roughness: 0.25 },
		color: ( tint ) => vec4( bananaColour( st.x, st.y, blade.x, blade.y, seed ).mul( tint ).mul( shared.leafGain ), 1 ),
		rest: place.position,
		displacement: ( wind ) => {

			const bent = mainBend( wind, place.position, place.root, place.sway.x, place.sway.w, place.load, BANANA_WIND );
			if ( wind === shared.wind ) bend = bent.sway;
			const limbs = branchBend( wind, place.position, place.root, place.limb( 'branchFrom' ), place.limb( 'branchTo' ), bent.field )
				.add( sprayBend( wind, place.position, place.root, place.limb( 'sprayFrom' ), place.limb( 'sprayTo' ), bent.field ) );
			return bent.position.add( limbs ).add( leafFlutter( wind, bent.field, place.normal, place.sway.y, place.sway.z, BANANA_WIND.flutter, place.position ) );

		},
		sway: () => bend,
		beforePosition: place.before,
		// the pseudostem lets no light through
		light: { scale: float( 1 ), translucency: float( 1 ).sub( onStalk( st.x ) ).mul( 0.5 ) },
	} );
	plants.useStipple( material );
	return material;

}

/*!
 * Adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater),
 * src/world/vegetation/VegMaterials.js (vegBroadShape, vegBroadAlbedo, vegBroadStem).
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import type * as THREE from 'three/webgpu';
import { abs, attribute, float, floor, fract, max, min, mix, pow, select, sin, smoothstep, sqrt, step, atan, uv, varying, vec2, vec3, vec4 } from 'three/tsl';
import { type Shared, CROWN_DRAG, branchBend, hash12, leafFlutter, mainBend, placeVertex, sprayBend, vegetationMaterial, type PlantInstances } from '../../render/index.ts';
import { facing, linear, valueNoise } from './PlantNodes.ts';
import type { HerbSpecies } from './Herbs.ts';

// The broad-leaved herbs' surface (Herbs.ts): their blades' cut outlines and their colour.
//
// The outlines, slits, holes and tears are cut in the shader.
//
// A blade's uv is ( y along it from the back of its basal lobes to its tip, x across its envelope
// from -1 to 1 ); a petiole's or a stalk's u runs below 0 (vegetation/Frond.ts) and is never cut.
// The cut (`bladeCut`), tidewater's, by the leaf's part, age, half-width W and seed and the clump's
// seed:
// - every blade's margin ragged (more on an old leaf) but the bracts' and the flower's;
// - the monstera: a heart, its basal lobes behind the petiole with a V sinus between them; a mature
//   leaf split from the margin between its primary veins (5.5 a blade's length, slanted back) to a
//   depth drawn per gap, with one or two long holes along the gap inside the slit;
// - the elephant ear: a peltate heart, rounded basal lobes, a narrow notch at the back;
// - the heliconia's and the bird of paradise's leaves: a paddle torn along its lateral veins (22 a
//   blade), more on an old leaf;
// - the heliconia's bracts and the bird of paradise's flower pieces: pointed boats;
// - the monstera and the elephant ear eaten here and there by a value noise (more with age).
// The colour (`herbColour`), tidewater's (its sRGB values in linear): each species' greens by the
// clump and the leaf, a juvenile leaf paler and an old one yellowing (less than tidewater's: `OLD`), the monstera's primary veins
// and midrib paler, the elephant ear's veins radiating from the petiole's join; then dried brown
// margins and tips, spots, soil splashed on the leaves within half a metre of the ground, a dead leaf
// brown and papery (as `OLD` again). The heliconia's bracts scarlet with a yellow lip and a green tip on the
// youngest; the bird of paradise's beak grey-green with a purple-red keel, its sepals orange and its
// tongue blue. The petioles and stalks each species' own green. The underside of every leaf duller
// and a little bluer than its upper side (tidewater's factors).
// The roughness, tidewater's: the monstera's glossy, the elephant ear's waxy and matte, the
// heliconia's and the bird of paradise's satin. Its blades let through tidewater's broadleaf share
// of the light; its stalks none.

/** The herbs' wind (Deform.ts mainBend's rate and drag exponent, a leaved crown's; leafFlutter's
 * rate in Hz): starting values. */
export const HERB_WIND = { rate: 0.15, drag: 2 + CROWN_DRAG.v, flutter: 2 } as const;

/** Each species' dry roughness (tidewater's). */
const ROUGHNESS: Record<HerbSpecies, number> = { monstera: 0.46, elephantEar: 0.58, heliconia: 0.42, strelitzia: 0.42 };

type F = THREE.Node<'float'>;
type V2 = THREE.Node<'vec2'>;
type V3 = THREE.Node<'vec3'>;
type B = THREE.Node<'bool'>;

const PI = Math.PI;
const one = float( 1 ), zero = float( 0 );
const f01 = ( b: B ): F => select( b, one, zero );

/** 1 on a stalk (u below 0: Frond.ts), 0 on a blade. */
const onStalk = ( s: F ): F => step( s, float( - 0.25 ) );

/** The leaf's values a blade's cut and colour read. */
interface Leaf { y: F; x: F; ax: F; age: F; W: F; fseed: F; seed: F }

/** The ragged margin's share of the outline (tidewater's). */
const rag = ( l: Leaf ): F => one.sub(
	valueNoise( vec2( l.y.mul( 38 ).add( select( l.x.greaterThan( 0 ), float( 17 ), zero ) ), l.fseed.mul( 31 ) ) ).mul( 0.05 )
		.add( l.age.mul( l.age ).mul( 0.12 ).mul( valueNoise( vec2( l.y.mul( 11 ), l.fseed.mul( 7 ).add( l.x ) ) ) ) ) );

/** Where the value noise eats a monstera's or an elephant ear's blade. */
const eaten = ( l: Leaf ): B => valueNoise( vec2( l.y.mul( 26 ).add( l.fseed.mul( 17 ) ), l.x.mul( 11 ).add( l.seed.mul( 9 ) ) ) ).greaterThan( float( 0.95 ).sub( l.age.mul( 0.08 ) ) );

/** The monstera's outline and cut: its half-width (x units) and 1 where it is cut. */
function monsteraShape( l: Leaf ): { w: F; cut: F } {

	const yb = 0.16;
	const g = l.y.sub( yb ).div( 1 - yb );
	const front = pow( max( sin( min( one, g.mul( 0.6 ).add( 0.4 ) ).mul( PI ) ), 0 ), 0.8 ).mul( one.sub( smoothstep( 0.8, 1, g ).mul( 0.15 ) ) );
	const q = max( float( yb ).sub( l.y ).div( yb ), 0 );
	const back = sqrt( max( one.sub( q.mul( q ).mul( q ) ), 0 ) ).mul( 0.96 );
	const behind = l.y.lessThan( yb );
	const w = select( behind, back, front ).mul( rag( l ) );
	const sinus = behind.and( l.ax.lessThan( one.sub( l.y.div( yb ) ).mul( 0.3 ) ) );
	// the slits and holes of a mature leaf between its primary veins
	const matK = smoothstep( 0.28, 0.45, l.age );
	const L = l.W.div( 0.47 );
	const p = l.y.sub( yb ).mul( L ).sub( l.ax.mul( l.W ).mul( 0.55 ) ).div( L.mul( 0.8 / 5.5 ) ).add( l.fseed.mul( 0.37 ) );
	const k = floor( p.add( 0.5 ) );
	const e = abs( p.sub( k ) );
	const hk = hash12( vec2( k.add( select( l.x.greaterThan( 0 ), float( 50 ), zero ) ), l.fseed.mul( 19.3 ) ) );
	const r = l.ax.div( max( w, 0.05 ) );
	const depth = mix( 0.42, 0.75, hk ).add( one.sub( matK ).mul( 0.4 ) );
	const slit = e.lessThan( smoothstep( depth, 1, r ).mul( 0.1 ).add( 0.035 ) ).and( r.greaterThan( depth.sub( 0.03 ) ) );
	const qh = r.sub( 0.14 ).div( max( depth.sub( 0.24 ), 0.05 ) );
	const qq = fract( qh.mul( select( hk.greaterThan( 0.45 ), float( 2 ), one ) ) );
	const hole = qh.greaterThan( 0 ).and( qh.lessThan( 1 ) ).and( e.lessThan( pow( max( sin( qq.mul( PI ) ), 0 ), 0.6 ).mul( 0.16 ).mul( matK ) ) ).and( hk.greaterThan( 0.12 ) );
	const split = matK.greaterThan( 0 ).and( l.y.greaterThan( yb * 0.4 ) ).and( l.y.lessThan( 0.93 ) ).and( slit.or( hole ) );
	return { w, cut: f01( sinus.or( split ).or( eaten( l ) ) ) };

}

/** The elephant ear's outline and cut. */
function elephantEarShape( l: Leaf ): { w: F; cut: F } {

	const yb = 0.3;
	const g = l.y.sub( yb ).div( 1 - yb );
	const front = pow( max( sin( min( one, g.mul( 0.5 ).add( 0.5 ) ).mul( PI ) ), 0 ), 0.85 );
	const q = max( float( yb ).sub( l.y ).div( yb ), 0 );
	const back = sqrt( max( one.sub( pow( q, 1.6 ) ), 0 ) ).mul( 0.98 );
	const w = select( l.y.lessThan( yb ), back, front ).mul( rag( l ) );
	const notch = l.y.lessThan( 0.1 ).and( l.ax.lessThan( one.sub( l.y.div( 0.1 ) ).mul( 0.2 ) ) );
	return { w, cut: f01( notch.or( eaten( l ) ) ) };

}

/** A heliconia's or a bird of paradise's paddle leaf, torn along its lateral veins (`more`: the
 * bird of paradise's greater share of torn strips). */
function paddleShape( l: Leaf, more: number ): { w: F; cut: F } {

	const w = pow( max( sin( min( l.y.mul( 1.02 ), 1 ).mul( PI ) ), 0 ), 0.5 ).mul( one.sub( smoothstep( 0.75, 1, l.y ).mul( 0.3 ) ) ).mul( rag( l ) );
	const xl = l.y.mul( 22 ).add( l.ax.mul( 1.2 ) ).add( sin( l.y.mul( 31 ).add( l.fseed.mul( 10 ) ) ).mul( 0.3 ) );
	const k = floor( xl );
	const r1 = hash12( vec2( k.add( select( l.x.greaterThan( 0 ), float( 40 ), zero ) ), l.fseed.mul( 7.7 ) ) );
	const r2 = hash12( vec2( k.add( 0.5 ), l.fseed.mul( 3.3 ).add( l.seed ) ) );
	const fx = abs( fract( xl ).sub( 0.5 ) );
	const tear = r1.lessThan( l.age.mul( 0.45 ).add( more ) ).and( l.ax.div( max( w, 0.05 ) ).greaterThan( mix( 0.25, 0.8, r2 ) ) ).and( fx.greaterThan( 0.44 ) );
	return { w, cut: f01( tear ) };

}

/** A pointed boat: a heliconia's bract (`tip` 0.15, `taper` 0.4) or a bird of paradise's flower
 * piece (0.1, 0.5 from 0.6). */
const boat = ( l: Leaf, tip: number, from: number, taper: number ): { w: F; cut: F } => ( {
	w: sin( min( one, l.y.mul( 0.9 ).add( tip ) ).mul( PI ) ).mul( one.sub( smoothstep( from, 1, l.y ).mul( taper ) ) ),
	cut: zero,
} );

/** The blade's outline and cut of `species`, its part `part` telling a leaf from a bract or a flower
 * piece. */
function shape( species: HerbSpecies, part: F, l: Leaf ): { w: F; cut: F } {

	if ( species === 'monstera' ) return monsteraShape( l );
	if ( species === 'elephantEar' ) return elephantEarShape( l );
	const flower = part.greaterThan( species === 'heliconia' ? 8.5 : 10.5 );
	const leaf = paddleShape( l, species === 'heliconia' ? 0.12 : 0.2 );
	const piece = species === 'heliconia' ? boat( l, 0.15, 0.7, 0.4 ) : boat( l, 0.1, 0.6, 0.5 );
	return { w: select( flower, piece.w, leaf.w ), cut: select( flower, piece.cut, leaf.cut ) };

}

/** The blade's colour of `species` (see the header). */
// How far an old leaf yellows and a dead one browns, of tidewater's (1): toned down, since under
// this island's light tidewater's full share made every clump's oldest leaf read pale khaki.
const OLD = 0.4;

function bladeColour( species: HerbSpecies, part: F, l: Leaf, hGround: F ): V3 {

	const iv = hash12( vec2( l.seed.mul( 37.1 ), 1.7 ) );
	const fr = hash12( vec2( l.fseed.mul( 51.3 ), l.seed.mul( 17.9 ) ) );
	const n1 = valueNoise( vec2( l.y.mul( 9 ).add( l.fseed.mul( 13 ) ), l.x.mul( 4 ) ) );
	const n2 = valueNoise( vec2( l.y.mul( 37 ).add( l.fseed.mul( 3 ) ), l.x.mul( 17 ).add( l.seed.mul( 5 ) ) ) );
	const pick = iv.mul( 0.6 ).add( fr.mul( 0.4 ) );
	const midrib = ( width: number ) => smoothstep( width, 0, l.ax.mul( l.W ) );
	let c: V3;
	if ( species === 'monstera' ) {

		let g = mix( linear( 0x223b15 ), linear( 0x324f1d ), pick );
		g = mix( linear( 0x4f6f28 ), g, smoothstep( 0.1, 0.35, l.age ) );
		g = mix( g, linear( 0x9a913e ), smoothstep( 0.85, 0.97, l.age ).mul( n1.mul( 0.4 ).add( 0.6 ) ).mul( OLD ) );
		const L = l.W.div( 0.47 );
		const p = l.y.sub( 0.16 ).mul( L ).sub( l.ax.mul( l.W ).mul( 0.55 ) ).div( L.mul( 0.8 / 5.5 ) ).add( l.fseed.mul( 0.37 ) );
		const rib = smoothstep( 0.1, 0, abs( fract( p ).sub( 0.5 ) ) ).mul( step( 0.16, l.y ) );
		c = mix( g.mul( n1.mul( 0.16 ).add( 0.92 ) ).mul( rib.mul( 0.12 ).add( 1 ) ), linear( 0x80994a ), midrib( 0.03 ).mul( 0.7 ) );

	} else if ( species === 'elephantEar' ) {

		const g = mix( mix( linear( 0x33581e ), linear( 0x4a7128 ), pick ), linear( 0x98913f ), smoothstep( 0.85, 0.97, l.age ).mul( n1.mul( 0.4 ).add( 0.6 ) ).mul( OLD ) );
		const ang = atan( l.ax.mul( l.W ), l.y.sub( 0.3 ).mul( l.W ).div( 0.4 ) );
		const vein = smoothstep( 0.1, 0, abs( fract( ang.mul( 2.6 ) ).sub( 0.5 ) ).sub( 0.38 ) ).mul( 0.7 );
		c = mix( g.mul( n1.mul( 0.14 ).add( 0.93 ) ), linear( 0x7f9658 ), vein.mul( 0.35 ).add( midrib( 0.025 ).mul( step( 0.3, l.y ) ).mul( 0.5 ) ) );

	} else if ( species === 'heliconia' ) {

		const g = mix( mix( linear( 0x365d20 ), linear( 0x4b7229 ), pick ), linear( 0x8f8a3a ), smoothstep( 0.8, 0.95, l.age ).mul( OLD ) );
		c = mix( g.mul( sin( l.y.mul( 180 ).add( l.ax.mul( 30 ) ) ).mul( 0.5 ).add( 0.5 ).mul( 0.06 ).add( 0.95 ) ).mul( n1.mul( 0.12 ).add( 0.94 ) ), linear( 0xaab86e ), midrib( 0.02 ).mul( 0.7 ) );

	} else {

		const g = mix( mix( linear( 0x3e5a36 ), linear( 0x4f6a43 ), pick ), linear( 0x8f8a4a ), smoothstep( 0.8, 0.95, l.age ).mul( OLD ) );
		c = mix( g.mul( n1.mul( 0.1 ).add( 0.95 ) ), linear( 0xa3a878 ), midrib( 0.015 ).mul( 0.6 ) );

	}
	// weathering: browned dry margins and tips, fungal spots, splashed soil on low leaves
	const edge = smoothstep( 0.8, 1, l.ax.add( n2.mul( 0.25 ) ).sub( 0.1 ) ).mul( l.age.mul( 0.9 ).add( 0.25 ) );
	c = mix( c, mix( linear( 0x7b6639 ), linear( 0x5a4528 ), n2 ), edge.clamp( 0, 1 ).mul( 0.85 ) );
	const spot = valueNoise( vec2( l.y.mul( 14 ).add( l.fseed.mul( 9 ) ), l.x.mul( 6 ).add( l.seed.mul( 3 ) ) ) );
	c = mix( c, linear( 0x5e5433 ), smoothstep( 0.86, 0.93, spot ).mul( 0.5 ).mul( l.age.add( 0.4 ) ) );
	c = mix( c, linear( 0x6c5c45 ), smoothstep( 0.55, 0, hGround ).mul( smoothstep( 0.5, 0.75, n2 ) ).mul( 0.5 ) );
	// dead leaves: brown and papery
	c = mix( c, mix( linear( 0x6e5634 ), linear( 0x8f7a4e ), n1 ), smoothstep( 0.93, 0.99, l.age ).mul( OLD ) );
	if ( species === 'heliconia' ) {

		// the bracts: scarlet, a yellow lip, a green tip on the youngest (top) bracts
		let bract = mix( linear( 0x8e1a12 ), linear( 0xbd2a1a ), n1.mul( 0.6 ).add( fr.mul( 0.4 ) ) );
		bract = mix( bract, linear( 0xe3bd38 ), smoothstep( 0.62, 0.9, l.ax ) );
		bract = mix( bract, linear( 0x6c8a2e ), smoothstep( 0.8, 1, l.y ).mul( smoothstep( 0.6, 1, l.age ) ).mul( 0.7 ) );
		c = select( part.greaterThan( 8.5 ), bract, c );

	} else if ( species === 'strelitzia' ) {

		// the flower: the beak grey-green with a purple-red keel, the sepals orange, the tongue blue
		const beak = mix( mix( linear( 0x5b6b4a ), linear( 0x6b2f3a ), smoothstep( 0.3, 0.9, l.ax ).mul( 0.7 ) ), linear( 0xc0703a ), smoothstep( 0.8, 1, l.y ).mul( 0.4 ) );
		const sepal = mix( linear( 0xe0741c ), linear( 0xf09a2a ), n1 );
		const tongue = mix( linear( 0x2c3f9a ), linear( 0x4058b8 ), n1 );
		const flower = select( l.age.greaterThan( 0.75 ), tongue, select( l.age.greaterThan( 0.25 ), sepal, beak ) );
		c = select( part.greaterThan( 10.5 ), flower, c );

	}
	return c;

}

/** A petiole's or a stalk's colour of `species`, at a share `a` round it and `f` along it. */
function stalkColour( species: HerbSpecies, part: F, a: F, f: F, seed: F, age: F ): V3 {

	const n = valueNoise( vec2( a.mul( 6 ), f.mul( 30 ).add( seed.mul( 11 ) ) ) );
	if ( species === 'monstera' ) return mix( linear( 0x4a6a2a ), linear( 0x5c7c33 ), n ).mul( mix( 1, 0.8, smoothstep( 0.7, 1, age ) ) );
	if ( species === 'elephantEar' ) return mix( linear( 0x566a34 ), linear( 0x5d4a3c ), n.mul( 0.5 ) );
	if ( species === 'heliconia' ) {

		const stem = mix( mix( linear( 0x4a6b2e ), linear( 0x61773a ), n ), linear( 0x5a4a30 ), smoothstep( 0.6, 0.8, valueNoise( vec2( a.mul( 3 ), f.mul( 8 ).add( seed.mul( 5 ) ) ) ) ).mul( 0.6 ) );
		// the bracts' axis scarlet
		return select( part.greaterThan( 8.5 ), linear( 0x8e1a12 ), stem );

	}
	return mix( linear( 0x55664a ), linear( 0x6d7658 ), n );

}

/** The herb material of `species` over its plant draws (PlantInstances.ts): the vegetation's leaf
 * family cut by the blade's outline, coloured by the blade's and the stalk's colours, the clump
 * bending as one plant and each leaf and blade on it, stippled across the level switch. */
export function herbMaterial( shared: Shared, plants: PlantInstances, species: HerbSpecies ): THREE.MeshStandardNodeMaterial {

	const v = plants.vertex(), place = placeVertex( v );
	const st = uv();
	const leaf = attribute<'vec4'>( 'leaf', 'vec4' );
	const part = leaf.x, age = leaf.y;
	const seed = v.lookVarying.x;
	// the height over the plant's foot, for the soil splashed on its low leaves
	const hGround = varying( place.position.y.sub( place.root.y ), 'vHerbGround' );
	const l: Leaf = { y: st.x, x: st.y, ax: abs( st.y ), age, W: leaf.z, fseed: leaf.w, seed };
	const stalk = onStalk( st.x );
	const outline = shape( species, part, l );
	const cutout = max( f01( l.ax.lessThan( outline.w ) ).mul( one.sub( outline.cut ) ), stalk );
	const blade = bladeColour( species, part, l, hGround );
	const stem = stalkColour( species, part, st.y, st.x.add( 1 ).mul( 2 ), leaf.w, age );
	let bend: V2 | undefined;
	const material = vegetationMaterial( shared, {
		family: 'leaf', name: species, roughness: ROUGHNESS[ species ],
		cutout,
		wet: { tint: 0.75, roughness: 0.25 },
		color: ( tint ) => vec4( facing( mix( blade, stem, stalk ), vec3( 0.74, 0.8, 0.84 ) ).mul( tint ).mul( shared.leafGain ), 1 ),
		rest: place.position,
		displacement: ( wind ) => {

			const bent = mainBend( wind, place.position, place.root, place.sway.x, place.sway.w, place.load, HERB_WIND );
			if ( wind === shared.wind ) bend = bent.sway;
			const limbs = branchBend( wind, place.position, place.root, place.limb( 'branchFrom' ), place.limb( 'branchTo' ), bent.field )
				.add( sprayBend( wind, place.position, place.root, place.limb( 'sprayFrom' ), place.limb( 'sprayTo' ), bent.field ) );
			return bent.position.add( limbs ).add( leafFlutter( wind, bent.field, place.normal, place.sway.y, place.sway.z, HERB_WIND.flutter, place.position ) );

		},
		sway: () => bend,
		beforePosition: place.before,
		// the stalks let no light through; the blades tidewater's broadleaf share
		light: { scale: float( 1 ), translucency: one.sub( stalk ).mul( 0.2 ) },
	} );
	plants.useStipple( material );
	return material;

}

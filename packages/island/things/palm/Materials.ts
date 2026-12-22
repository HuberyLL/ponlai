/*!
 * Adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater),
 * src/world/vegetation/VegMaterials.js (the coconut palm's fronds, coconuts and bark).
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import * as THREE from 'three/webgpu';
import { Fn, abs, attribute, clamp, float, floor, fract, fwidth, max, min, mix, mod, pow, select, sin, smoothstep, step, uv, vec2, vec3, vec4 } from 'three/tsl';
import { type Shared, CROWN_DRAG, barkMaterial, branchBend, hash12, leafFlutter, mainBend, placeVertex, receiveScreenAO, receiveScreenShadow, screenThickness, sprayBend, useVegetationMotion, vegetationMaterial, type BarkBake, type BarkColours, type BarkMaps, type PlantDraw, type PlantInstances } from '../../../render/index.ts';
import { facing, linear, linearRgb, valueNoise } from '../../world/PlantNodes.ts';

// The coconut palm's surfaces (Draw.ts): its fronds, cut in the shader, its coconuts and its bark.
//
// The fronds' cut (`frondCut`), tidewater's palm: 95 narrow leaflets a side along the frond (a real
// frond has 100 to 125), bunched and spread by a value noise, each off its line by a hash, its own
// length (0.72 to 1 of the wing's, a few short ones at 0.45) and tapering to a point; some split from
// the tip along the midvein, runs of them torn away (more on an old frond); the rachis whole. A
// leaflet narrower than a pixel widens instead, so a far frond turns solid rather than shimmering
// (tidewater's). The hanging fronds stay on 40 % of the palms (tidewater's hash of the palm's seed):
// cut away on the rest, so they leave the shadows too. The coconuts are never cut.
// The fronds' colour (`frondColour`), tidewater's (its sRGB values in linear): a light yellow green
// on the young fronds to an olive on the old, each palm yellower or bluer (its seed, `look` x) and
// each frond lighter or darker; each leaflet darker toward its tip and its own value, some with
// dry brown tips (more on an old frond); the hanging fronds green, yellowing or dead brown by a hash
// of the frond and the palm; the rachis pale yellow, straw on an old frond. The leaflets' own values
// and tips fade to their mean where the leaflets near a pixel apart (tidewater draws them at any
// distance). The underside duller and a little bluer (tidewater's factors). The coconuts green
// through yellow to brown by their age.
// The bark (`PALM_BARK`, baked once into tileable maps: vegetation/TreeSurfaces.ts bakeBarkMaps):
// tidewater's leaf-scar rings (19 to a tile, their line wavering round the trunk, each ring's width
// and depth its own, partial rings fading out round the trunk, their edges ragged), its short
// vertical fissures, plates and mottle, as heights; its weathering, from its dark grey brown to its
// silver grey, as the tone. What depends on the place on the trunk is tidewater's, in the shader
// (`trunkMaterial`, by the trunk's length, `look` y, and the palm's own value, a hash of its seed):
// - the rings' spacing: the tile read at tidewater's ring phase, 8.5 to 11 rings a metre by the
//   palm, closing up toward the crown, wandering up the trunk;
// - the weathering more silver up the trunk and on some palms (a shift of the tile's tone), warmer
//   tan on some palms and in patches, dark rain-soaked blotches, pale bleached patches (fewer up the
//   trunk), lichen low down, dark rain streaks from the crown;
// - the damp dark foot, the mass of roots at the ground with their lumps' relief, and the fibrous
//   boot of old leaf bases under the crown, its fibres' relief in place of the rings'. The relief's
//   slopes are tidewater's finite differences; the roots' and the fibres' fade to flat, and the
//   fibres' colour to its mean, where their cells near a pixel apart.
// Its noises close on themselves round the trunk (tidewater's have a seam).
// The wind (Draw.ts header): the palm's main bend at PALM_WIND's rate, each frond's branch and spray
// bends, the leaflets fluttering at PALM_WIND.flutter Hz. The fronds let light through as the fern's
// do; the coconuts none.

/** The palm's wind (Deform.ts mainBend's rate and drag exponent, a leaved crown's; leafFlutter's
 * rate in Hz): starting values, a tall palm swaying slower than a broadleaf tree. */
export const PALM_WIND = { rate: 0.025, drag: 2 + CROWN_DRAG.v, flutter: 2.5 } as const;

type F = THREE.Node<'float'>;
type V2 = THREE.Node<'vec2'>;
type V3 = THREE.Node<'vec3'>;

const TAU = 2 * Math.PI;

// the leaflets a side along a frond
const LEAFLETS = 95;

/** How far a frond's leaflets are from being a pixel apart: 0 apart, 1 where several share a
 * pixel (their own values fade to their mean). */
const crowded = ( s: F ): F => smoothstep( 0.25, 0.5, fwidth( s ).mul( LEAFLETS ) );

/** The frond's cut at uv ( s, t ), its record's `mat` ( part, age, the leaflets' length, seed ) and
 * the palm's seed: 1 on a leaflet, the rachis or a coconut, 0 between (see the header). fwidth is
 * taken before any branch (the cut has none). */
function frondCut( s: F, t: F, mat: THREE.Node<'vec4'>, seed: F ): F {

	const age = mat.y, Ll = mat.z, fseed = mat.w;
	const fwS = fwidth( s ).toVar();
	const x = s.mul( LEAFLETS ).add( valueNoise( vec2( s.mul( 7 ), fseed.mul( 23 ).add( seed.mul( 3 ) ) ) ).sub( 0.5 ).mul( 2.2 ) ).toVar();
	const k = floor( x );
	const r1 = hash12( vec2( k, fseed.mul( 91.7 ) ) );
	const r2 = hash12( vec2( k.mul( 1.37 ).add( 3.1 ), fseed.mul( 17.3 ).add( seed.mul( 5 ) ) ) );
	const fx = abs( fract( x ).sub( 0.5 ).sub( r1.sub( 0.5 ).mul( 0.35 ) ) );
	// the leaflet's length across the wing (a few short ones)
	const tEnd = mix( 0.72, 1, r2 ).mul( mix( 1, 0.45, step( r1, float( 0.06 ) ) ) );
	const tt = t.div( tEnd ).toVar();
	const inside = float( 1 ).sub( step( 1, tt ) );
	const hw = pow( max( float( 1 ).sub( tt ), 0 ), 0.6 ).mul( 0.22 ).mul( smoothstep( 0, 0.1, tt ).mul( 0.4 ).add( 0.6 ) );
	// split from the tip back along the midvein
	const split = r2.greaterThan( 0.9 ).and( tt.greaterThan( mix( 0.35, 0.7, r1 ) ) ).and( fx.lessThan( hw.mul( 0.3 ) ) );
	// torn-out runs of leaflets
	const torn = valueNoise( vec2( k.mul( 0.21 ).add( seed.mul( 17 ) ), fseed.mul( 37 ) ) ).greaterThan( float( 0.83 ).sub( age.mul( 0.2 ) ) ).and( s.greaterThan( 0.3 ) );
	// a leaflet narrower than a pixel widens instead
	const hwE = max( hw, min( fwS.mul( LEAFLETS * 0.6 ), 0.5 ).mul( inside ) );
	const leaf = fx.lessThan( hwE ).and( tt.lessThan( 1 ) ).and( s.greaterThan( 0.06 ) ).and( split.not() ).and( torn.not() );
	const rachis = t.mul( Ll ).lessThan( 0.026 );
	// the hanging fronds stay on some palms only
	const hidden = age.greaterThan( 0.95 ).and( fract( seed.mul( 13.7 ) ).greaterThan( 0.4 ) );
	const frond = select( leaf.or( rachis ).and( hidden.not() ), float( 1 ), float( 0 ) );
	return max( frond, isCoconut( mat ) );

}

/** 1 on a coconut (its record's part 5), 0 on a frond (1). */
const isCoconut = ( mat: THREE.Node<'vec4'> ): F => step( 3, mat.x );

/** A frond's albedo at uv ( s, t ), its record's `mat` and the palm's seed (see the header). */
function frondColour( s: F, t: F, mat: THREE.Node<'vec4'>, seed: F, iv: F ): V3 {

	const age = mat.y, Ll = mat.z, fseed = mat.w;
	const far = crowded( s );
	const fr = hash12( vec2( fseed.mul( 51.3 ), seed.mul( 17.9 ) ) );
	const a = clamp( age.div( 0.55 ), 0, 1 );
	const g0 = mix( mix( linear( 0x728c33 ), linear( 0x445f27 ), smoothstep( 0, 0.35, a ) ), linear( 0x69702f ), smoothstep( 0.55, 1, a ) );
	// each palm yellower or bluer, each frond lighter or darker
	const g1 = mix( g0, g0.mul( vec3( 1.12, 1.02, 0.78 ) ), iv.mul( 0.8 ) );
	const g = mix( g1, g1.mul( vec3( 0.86, 0.98, 1.08 ) ), float( 1 ).sub( iv ).mul( 0.5 ) ).mul( mix( 0.82, 1.1, fr ) );
	// each leaflet darker toward its tip and its own value
	const kL = floor( s.mul( LEAFLETS ) );
	const perLeaf = mix( hash12( vec2( kL, fseed.mul( 13.1 ) ) ), 0.5, far );
	const c0 = g.mul( mix( 1.08, 0.86, smoothstep( 0.2, 1, t ) ) ).mul( perLeaf.mul( 0.22 ).add( 0.9 ) );
	// dry brown tips on some leaflets (more on an old frond); their share where they crowd
	const tipped = mix( step( float( 0.55 ).sub( a.mul( 0.35 ) ), hash12( vec2( kL.mul( 1.7 ), fseed.mul( 5.3 ).add( seed ) ) ) ), a.mul( 0.35 ).add( 0.45 ), far );
	const c1 = mix( c0, mix( linear( 0x8c7a4a ), linear( 0x6e5b39 ), perLeaf ), smoothstep( 0.72, 0.97, t ).mul( tipped ).mul( 0.85 ) );
	// the hanging fronds: green, yellowing or dead, by the frond and the palm
	const hang = smoothstep( 0.8, 0.95, age );
	const state = hash12( vec2( fseed.mul( 7.1 ), seed.mul( 29.3 ) ) );
	const dead = step( 0.62, state );
	const hangC = mix( mix( c1.mul( 0.9 ), mix( linear( 0x8f8a3c ), linear( 0xa08a45 ), perLeaf ), step( 0.35, state ) ), mix( linear( 0x7a6440 ), linear( 0x5c4a30 ), perLeaf ), dead );
	const c2 = mix( c1, hangC, hang );
	// the rachis: pale yellow, straw on an old frond, brown when dead
	const rib = mix( mix( linear( 0xb3a660 ), linear( 0x98894e ), a ), linear( 0x6f5a3a ), hang.mul( dead ) );
	return mix( c2, rib, float( 1 ).sub( step( 0.026, t.mul( Ll ) ) ) );

}

/** A coconut's albedo by its age (its record's `mat` y): green, yellow, brown. */
const coconutColour = ( age: F ): V3 => mix( mix( linear( 0x68762a ), linear( 0x9c8a34 ), smoothstep( 0.3, 0.7, age ) ), linear( 0x5c4122 ), smoothstep( 0.82, 0.95, age ) );

/** The crowns' material over their plant draws (PlantInstances.ts): the vegetation's leaf family cut
 * by `frondCut`, coloured by `frondColour` and `coconutColour`, the palm bending as one plant and
 * each frond on it, stippled across the level switch. */
function crownMaterial( shared: Shared, plants: PlantInstances ): THREE.MeshStandardNodeMaterial {

	const v = plants.vertex(), place = placeVertex( v );
	const st = uv();
	const mat = attribute<'vec4'>( 'frond', 'vec4' );
	const seed = v.lookVarying.x;
	const iv = hash12( vec2( seed.mul( 37.1 ), 1.7 ) );
	const nut = isCoconut( mat );
	let bend: V2 | undefined;
	const material = vegetationMaterial( shared, {
		family: 'leaf', name: 'palm crown', roughness: 0.62,
		cutout: frondCut( st.x, st.y, mat, seed ),
		wet: { tint: 0.75, roughness: 0.25 },
		color: ( tint ) => {

			// weighted, not selected: a select by a scalar is a branch, and the colour takes a derivative
			const col = mix( frondColour( st.x, st.y, mat, seed, iv ), coconutColour( mat.y ), nut );
			return vec4( facing( col, mix( vec3( 0.74, 0.8, 0.84 ), vec3( 1 ), nut ) ).mul( tint ).mul( shared.leafGain ), 1 );

		},
		rest: place.position,
		displacement: ( wind ) => {

			const bent = mainBend( wind, place.position, place.root, place.sway.x, place.sway.w, place.load, PALM_WIND );
			if ( wind === shared.wind ) bend = bent.sway;
			const limbs = branchBend( wind, place.position, place.root, place.limb( 'branchFrom' ), place.limb( 'branchTo' ), bent.field )
				.add( sprayBend( wind, place.position, place.root, place.limb( 'sprayFrom' ), place.limb( 'sprayTo' ), bent.field ) );
			return bent.position.add( limbs ).add( leafFlutter( wind, bent.field, place.normal, place.sway.y, place.sway.z, PALM_WIND.flutter, place.position ) );

		},
		sway: () => bend,
		beforePosition: place.before,
		// the coconuts let no light through
		light: { scale: float( 1 ), translucency: float( 1 ).sub( nut ).mul( 0.5 ) },
	} );
	plants.useStipple( material );
	return material;

}

// ------------------------------------------------------------------------------------------- bark

/** An integer-valued x modulo `per`, exact whatever the division's rounding. */
const wrap = ( x: V2, per: V2 ): V2 => floor( mod( x.add( 0.5 ), per ) );

/** A ring's number in the tile from its integer-valued count, as `wrap`. */
const ring = ( x: F ): F => floor( mod( x.add( 0.5 ), RINGS ) );

/** tidewater's value noise (PlantNodes.ts valueNoise: the noise its bark's thresholds are set on)
 * with a period of `per` cells per axis, so the tile repeats. */
const periodicNoise = Fn( ( [ p, per ]: [ V2, V2 ] ) => {

	const i = floor( p ), fr = fract( p );
	const u = fr.mul( fr ).mul( fr.mul( - 2 ).add( 3 ) );
	const a = hash12( wrap( i, per ) ), b = hash12( wrap( i.add( vec2( 1, 0 ) ), per ) );
	const c = hash12( wrap( i.add( vec2( 0, 1 ) ), per ) ), d = hash12( wrap( i.add( vec2( 1, 1 ) ), per ) );
	return mix( mix( a, b, u.x ), mix( c, d, u.x ), u.y );

} ).setLayout( { name: 'palmBarkNoise', type: 'float', inputs: [ { name: 'p', type: 'vec2' }, { name: 'per', type: 'vec2' } ] } );

/** The periodic value noise at 0..1, `px` and `py` cells across the tile. */
const n01 = ( q: V2, px: number, py: number ): F => periodicNoise( q.mul( vec2( px, py ) ), vec2( px, py ) );

// the rings a tile
const RINGS = 19;

/** The bark's bake (TreeSurfaces.ts BarkBake): one tile once round the trunk (its uv's u) and 2 m
 * up it, so the rings and the noises' cells repeat whole: R its height (the rings' ridges and
 * grooves, the fissures, the plates, the mottle), B its tone (the weathering), A the grooves' and
 * fissures' depth. */
export const PALM_BARK: BarkBake = {
	name: 'palm bark',
	// once round a trunk of the mean radius (0.18 m) and 2 m up it
	tile: { around: 1.1, along: 2 },
	relief: { bark: 0.026, dead: 0.004 },
	bake: ( q ) => {

		// the rings' line wavers round the trunk
		const wob = n01( q, 2, 3 ).sub( 0.5 ).mul( 0.7 ).add( sin( q.x.mul( 2 * TAU ).add( q.y.mul( TAU ) ) ).mul( 0.1 ) );
		const phase = q.y.mul( RINGS ).add( wob ).toVar();
		// each ring by its number in the tile; its edge ragged round the trunk
		const k0 = ring( floor( phase ) );
		const phaseR = phase.add( periodicNoise( vec2( q.x.mul( 38 ), k0.mul( 2.3 ) ), vec2( 38, 64 ) ).sub( 0.5 ).mul( 0.22 ) ).toVar();
		const k = ring( floor( phaseR ) );
		const fr = fract( phaseR );
		const gw = mix( 0.05, 0.14, hash12( vec2( k, 13.7 ) ) );
		const groove = smoothstep( gw, 0, fr ).add( smoothstep( float( 1 ).sub( gw.mul( 0.6 ) ), 1, fr ) ).mul( mix( 0.45, 1, hash12( vec2( k.mul( 1.3 ), 3.1 ) ) ) );
		const ridge = smoothstep( 0.07, 0.15, fr ).mul( smoothstep( 0.45, 0.16, fr ) );
		// partial rings: each fades out round part of the trunk
		const amp = smoothstep( 0.28, 0.6, periodicNoise( vec2( q.x.mul( 2 ), k.mul( 1.71 ) ), vec2( 2, 64 ) ) ).mul( 0.75 ).add( 0.25 );
		// short broken vertical fissures, plates and a fine mottle
		const nf = n01( q, 54, 3 ), nf2 = n01( q, 110, 7 );
		const segA = smoothstep( 0.45, 0.62, n01( q, 30, 9 ) ), segB = smoothstep( 0.5, 0.66, n01( q, 60, 18 ) );
		const crack = max( smoothstep( 0.09, 0, abs( nf.sub( 0.5 ) ) ).mul( segA ), smoothstep( 0.06, 0, abs( nf2.sub( 0.5 ) ) ).mul( segB ).mul( 0.7 ) );
		const plate = n01( q, 24, 7 );
		const mott = n01( q, 90, 160 ).mul( 0.6 ).add( n01( q, 35, 60 ).mul( 0.4 ) );
		const blotch = n01( q, 6, 1 );
		// tidewater's relief (m), from about -0.014 to 0.012
		const relief = ridge.mul( amp ).mul( 0.004 ).sub( groove.mul( amp ).mul( 0.008 ) ).sub( crack.mul( 0.006 ) ).add( plate.mul( 0.004 ) ).add( mott.mul( 0.004 ) );
		const height = clamp( relief.add( 0.014 ).div( 0.026 ), 0, 1 );
		const tone = clamp( blotch.mul( 0.55 ).add( plate.mul( 0.25 ) ).add( mott.mul( 0.2 ) ), 0, 1 );
		return vec4( height, 0, tone, clamp( groove.mul( amp ).add( crack ), 0, 1 ) );

	},
};

/** The bark's colours (TreeSurfaces.ts BarkColours): tidewater's palm bark from its dark grey brown
 * (0x5e554a) to its silver grey (0xa49a88), the plates between them, the grooves and fissures its
 * dark darkened as its grooves and fissures darken it; no deadwood or hollow. */
const BARK_COLOURS: BarkColours = {
	plate: linearRgb( 0x8f8676 ), fissure: linearRgb( 0x4a4239 ), dead: linearRgb( 0x8f8676 ), hollow: linearRgb( 0x4a4239 ),
	tone: 0.6, fissureAo: 0.7,
};

/** tidewater's noise at a share `a` round the trunk, `k` cells round it (k whole, so it closes on
 * itself), and `along` it. */
const roundNoise = ( a: F, k: number, along: F ): F => periodicNoise( vec2( a.mul( k ), along ), vec2( k, 4096 ) );

/** What of the bark depends on the place on the trunk (see the header), at ( a round it, 0..1; y up
 * it, m) on a trunk of length H: tidewater's, its noises seamless round the trunk. */
function trunkLayers( a: F, y: F, H: F, seed: F ) {

	const round = ( k: number, along: F ) => roundNoise( a, k, along );
	const A = a.mul( TAU );
	const blotch = round( 6, y.mul( 0.4 ).add( seed.mul( 13 ) ) );
	const plate = round( 24, y.mul( 3.5 ).add( seed.mul( 17 ) ) );
	const rootN = round( 26, y.mul( 2.2 ).add( seed.mul( 19 ) ) );
	// the boot of old leaf bases under the crown: a criss-cross mat of fibres
	const boot = smoothstep( H.sub( 1 ), H.sub( 0.35 ), y.add( blotch.sub( 0.5 ).mul( 0.3 ) ) );
	const fibres = sin( A.mul( 34 ).add( y.mul( 30 ) ) ).mul( sin( A.mul( 34 ).sub( y.mul( 30 ) ) ) ).mul( 0.5 ).add( 0.5 );
	// the roots' lumps at the ground
	const roots = smoothstep( 0.42, 0.05, y ).mul( smoothstep( 0.35, 0.6, rootN ) );
	return { blotch, plate, rootN, boot, fibres, roots };

}

/** The trunk of a plant draw (PlantInstances.ts): the bark on its maps, what depends on the place
 * on the trunk in the shader (see the header), bending with the palm (Deform.ts mainBend). */
function trunkMaterial( shared: Shared, bark: BarkMaps, plants: PlantInstances ): THREE.MeshStandardNodeMaterial {

	const v = plants.vertex(), place = placeVertex( v );
	const st = uv();
	const seed = v.lookVarying.x, H = v.lookVarying.y;
	// the palm's own value (its yellower or bluer crown, its bark's rings and weathering)
	const iv = hash12( vec2( seed.mul( 37.1 ), 1.7 ) );
	// the record's uv: u round the trunk, v the share of its height
	const a = st.x, y = st.y.mul( H ).toVar();
	const yn = clamp( y.div( H ), 0, 1 );
	const at = trunkLayers( a, y, H, seed );
	// the rings, by tidewater's phase: closer for some palms and toward the crown, their spacing
	// wandering up the trunk; the tile holds RINGS of them
	const phase = y.mul( mix( 8.5, 11, iv ) ).add( pow( yn, 2.2 ).mul( H ).mul( 5.5 ) )
		.add( valueNoise( vec2( y.mul( 0.8 ), seed.mul( 7.3 ) ) ).mul( 3.2 ) ).add( valueNoise( vec2( y.mul( 3.1 ), seed.mul( 2.9 ) ) ).mul( 0.9 ) );
	// the relief the tile cannot hold: the roots' lumps and the boot's fibres (tidewater's heights,
	// m), their slopes by finite differences as tidewater's, each at its mean where its cells near a
	// pixel apart
	const fineRoots = float( 1 ).sub( smoothstep( 0.25, 0.5, max( fwidth( a ).mul( 26 ), fwidth( y ).mul( 2.2 ) ) ) );
	const fineFibres = float( 1 ).sub( smoothstep( 0.25, 0.5, max( fwidth( a ).mul( 34 ), fwidth( y ).mul( 30 / TAU ) ) ) );
	const relief = ( l: ReturnType<typeof trunkLayers> ): F => l.roots.mul( 0.01 ).mul( fineRoots ).add( l.boot.mul( l.fibres ).mul( 0.004 ).mul( fineFibres ) );
	const e = 0.004, ea = 0.0015;
	const h0 = relief( at ).toVar();
	const slope = vec2(
		relief( trunkLayers( a.add( ea ), y, H, seed ) ).sub( h0 ).div( ea * PALM_BARK.tile.around ),
		relief( trunkLayers( a, y.add( e ), H, seed ) ).sub( h0 ).div( e ) );
	const material = barkMaterial( bark, BARK_COLOURS, 'palm trunk', {
		uv: vec2( a, phase.div( RINGS ) ), wood: vec2( 0, 0 ),
		// weathering silver up the trunk and on some palms
		tone: iv.sub( 0.5 ).mul( 0.5 ).add( yn.mul( 0.15 ) ),
		// under the boot the fibres' relief, not the rings'
		flat: at.boot, slope,
	} );
	// warmer tan on some palms and in patches; dark rain-soaked blotches
	const warm = clamp( roundNoise( a, 4, y.mul( 0.25 ).add( seed.mul( 31 ) ) ).sub( 0.4 ).mul( 2 ), 0, 1 ).mul( iv );
	const soaked = smoothstep( 0.6, 0.8, roundNoise( a, 5, y.mul( 0.7 ).add( seed.mul( 43 ) ) ) );
	let barkC = ( material.colorNode as V3 ).mul( mix( vec3( 1 ), vec3( 1.12, 1, 0.82 ), warm ) ).mul( mix( 1, 0.72, soaked ) );
	// pale sun-bleached patches, fewer up the trunk
	const bleached = smoothstep( 0.55, 0.75, roundNoise( a, 8, y.mul( 1.3 ).add( seed.mul( 61 ) ) ) ).mul( 0.35 ).mul( yn.mul( - 0.5 ).add( 1 ) );
	barkC = mix( barkC, linear( 0xb3ad9f ), bleached );
	// lichen, low on the trunk: pale grey-green crusts
	const lichenN = roundNoise( a, 9, y.mul( 2.1 ).add( seed.mul( 23 ) ) ).add( roundNoise( a, 31, y.mul( 7 ) ).sub( 0.5 ).mul( 0.3 ) );
	const lichen = smoothstep( 0.6, 0.72, lichenN ).mul( smoothstep( 0.9, 0.2, yn ) );
	barkC = mix( barkC, mix( linear( 0x8e917f ), linear( 0xa9a799 ), at.plate ), lichen.mul( 0.5 ) );
	// darker rain streaks running down from the crown
	const streak = smoothstep( 0.62, 0.8, roundNoise( a, 16, y.mul( 0.12 ).add( seed.mul( 5 ) ) ) ).mul( smoothstep( 1, 0.6, yn ) );
	barkC = barkC.mul( streak.mul( - 0.28 ).add( 1 ) );
	// the damp dark foot and the mass of roots at the ground
	const foot = smoothstep( 1.4, 0.2, y.add( at.blotch.sub( 0.5 ).mul( 0.8 ) ) );
	barkC = barkC.mul( mix( vec3( 1 ), vec3( 0.62, 0.56, 0.48 ), foot ) );
	barkC = mix( barkC, mix( linear( 0x3a2e22 ), linear( 0x5e4a36 ), at.rootN ), smoothstep( 0.5, 0, y ).mul( 0.85 ) );
	// the boot, its fibres at their mean where they near a pixel apart
	const bootC = mix( linear( 0x4d3722 ), linear( 0x8a744c ), mix( at.fibres, 0.5, float( 1 ).sub( fineFibres ) ).mul( 0.6 ).add( at.plate.mul( 0.4 ) ) );
	material.colorNode = mix( barkC, bootC, at.boot );
	receiveScreenAO( material );
	receiveScreenShadow( material );
	screenThickness( material, 0.6 );
	let bend: V2 | undefined;
	useVegetationMotion( material, shared.wind, {
		rest: place.position,
		displacement: ( wind ) => {

			const bent = mainBend( wind, place.position, place.root, place.sway.x, place.sway.w, place.load, PALM_WIND );
			if ( wind === shared.wind ) bend = bent.sway;
			return bent.position;

		},
		sway: () => bend,
		beforePosition: place.before,
	} );
	return material;

}

/** The palm's parts (Draw.ts): its trunks' draws and its crowns'. */
export const PALM_PARTS = [ 'palm trunk', 'palm crown' ];

/** Each plant draw's material (PlantInstances.ts `material`): the trunk's whole draws one, its
 * fading draws one with the level stipple, the crowns one with it (all their draws fade). */
export function palmMaterials( surfaces: { shared: Shared; bark: BarkMaps } ): ( draw: PlantDraw, plants: PlantInstances ) => THREE.Material {

	let whole: THREE.Material | null = null, fading: THREE.Material | null = null, crowns: THREE.Material | null = null;
	return ( draw, plants ) => {

		if ( draw.part === 1 ) return crowns ??= crownMaterial( surfaces.shared, plants );
		if ( draw.fade === 0 ) return whole ??= trunkMaterial( surfaces.shared, surfaces.bark, plants );
		if ( ! fading ) {

			const material = trunkMaterial( surfaces.shared, surfaces.bark, plants );
			plants.useStipple( material );
			fading = material;

		}
		return fading;

	};

}

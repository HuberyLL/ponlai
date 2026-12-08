/*!
 * Adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater),
 * src/world/vegetation/LeafTextures.js (the leaf rosettes) and VegMaterials.js (the canopy's palette
 * and bark).
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import * as THREE from 'three/webgpu';
import { attribute, float, mix, smoothstep, uv, vec2, vec4 } from 'three/tsl';
import { receiveScreenAO, receiveScreenShadow, screenThickness, type Shared, CROWN_DRAG, branchBend, mainBend, sprayBend, useVegetationMotion, placeVertex, type PlantDraw, type PlantInstances, IDENTITY_COLOUR, LeafPainter, leafMaterial as treeLeaves, barkMaterial, pnoise, type BarkBake, type BarkColours, type BarkMaps, type LeafAtlas, type PlantTint } from '../../render/index.ts';
import { mulberry32 } from '../../render/data.ts';

// The broadleaf tree's and the shrub's surfaces (Broadleaf.ts, Shrub.ts): leaf clusters and bark.
//
// The shrub's are the tree's in its own palette (`SHRUB_LOOK`).
//
// Leaves: each card a cluster of leaf whorls at the twigs' ends, as tidewater's tree cards are
// (LeafTextures.js: leaves of 8 to 25 cm in whorls, a sea almond's or a sea hibiscus's): on each of
// the atlas's four tiles, two layers of a 4 x 4 grid of whorls (the second offset by half a cell and
// turned), a fifth of the cells empty so the sky shows through, each whorl of six leaves on short
// stalks at irregular angles and lengths, obovate with a short point, curving a little to one side.
// Drawn on canvases (vegetation/TreeSurfaces.ts LeafPainter: its mips keep the coverage) in greys,
// each leaf its own lightness, darker at the stalk and lighter toward the tip with a pale midrib;
// the colour is the card's (its vertex colour, `cardColour`: tidewater's fresh mid green, from its
// darker to its lighter value by the card's random) over the atlas's mean grey, and each tree's
// own (`TREE_TINT`, at its place on the tint, its instance's `look` w): tidewater's dark glossy, the
// fresh mid green and the yellow green as the gradient's keys. tidewater's compensations for its own
// light (the outer leaves' yellowing, its occlusion multiplied into the colour, its desaturation)
// are left out; its fourth species (a blue green), its dry and flowering crowns not yet taken.
// The crown's occlusion: the card's exposure (the `canopy` attribute, Broadleaf.ts) from 0.35
// inside to 1 outside on the ambient light (`aoNode`, tidewater's range), as the ambient volume
// sees only the bamboo's groves (AmbientProbes.ts).
// Bark: tidewater's grey-brown bark, lighter, its two noises baked into tileable maps once at load
// (TreeSurfaces.ts bakeBarkMaps, `BROADLEAF_BARK`): a fine one along the grain (30 cells round a
// limb, about 8 a metre along it) and a broad one (6 round, about 2 a metre), their sum the
// bark's height between its fissures' dark and its plates' grey-brown, the broad one's highs
// paler (its lichen);
// the trunk under the crown darker on the ambient light by its share of the height (tidewater's
// range, from 0.4 at the foot). Its moss on the lower trunk not yet taken.
// The wind (`BROADLEAF_WIND`): a tree's sway is slower than a culm's (a rate of 0.04 swings a metre
// of the plants' travel, about 0.4 Hz on a fair day), its crown's drag a leaved crown's, its
// leaves' flutter 2 Hz: starting values, to be set on the plant bed.
// The shrub (`SHRUB_LOOK`): the same atlas and bark (tidewater draws a shrub's cards from tiles of
// round and narrow leaves of their own: not yet taken), its cards tidewater's sea grape green from
// its darker to its lighter value, each shrub's own colour at its place on a tint whose keys are
// tidewater's three shrubs (sea grape, croton, hibiscus), its sway faster (a rate of 0.12, as the
// banana's).

/** An sRGB colour ( 0xRRGGBB ) in linear values. */
const linear = ( hex: number ) => [ hex >> 16, ( hex >> 8 ) & 255, hex & 255 ].map( ( c ) => {

	const v = c / 255;
	return v <= 0.04045 ? v / 12.92 : ( ( v + 0.055 ) / 1.055 ) ** 2.4;

} );
export const toSrgb = ( v: number ) => Math.round( 255 * ( v <= 0.0031308 ? v * 12.92 : 1.055 * v ** ( 1 / 2.4 ) - 0.055 ) );

// tidewater's tree palette (VegMaterials.js vegCanopyLeafColor), each species from its darker to
// its lighter value: dark glossy, fresh mid green, yellow green
const SPECIES = [ [ 0x283a1b, 0x364a23 ], [ 0x34491f, 0x485c27 ], [ 0x4f5a27, 0x646a31 ] ].map( ( pair ) => pair.map( linear ) );

/** The atlas's leaves: their linear grey, each leaf this times its own lightness (about 1), and
 * the mean the atlas holds where it holds leaves (this times the leaves' lightness and their
 * stalk-to-tip shading, about 0.94). */
export const ATLAS = { grey: 0.45, mean: 0.42 } as const;

// tidewater's shrub palette (vegCanopyLeafColor's s0 to s2): sea grape, croton, hibiscus
const SHRUBS = [ [ 0x3f5522, 0x52662a ], [ 0x2c421e, 0x44561f ], [ 0x34521c, 0x466624 ] ].map( ( pair ) => pair.map( linear ) );

/** Greens as pairs of their darker and lighter linear values. */
export type Palette = number[][][];

/** A card's vertex colour at its random `cr` (0..1): the palette's `k`th green (by default the
 * trees' fresh mid green) from its darker to its lighter value, over the atlas's mean, so the
 * leaves take it as their albedo. */
export function cardColour( cr: number, palette: Palette = SPECIES, k = 1 ): [ number, number, number ] {

	const [ lo, hi ] = palette[ k ];
	return [ 0, 1, 2 ].map( ( c ) => ( lo[ c ] + ( hi[ c ] - lo[ c ] ) * cr ) / ATLAS.mean ) as [ number, number, number ];

}

/** A shrub card's vertex colour at its random `cr`: the sea grape's green. */
export const shrubCardColour = ( cr: number ) => cardColour( cr, SHRUBS, 0 );

/** Each plant's colour over its cards' (TreeSurfaces.ts plantTint): the palette's middle values over
 * its `base` green's as overlay keys (an overlay on an albedo below a half multiplies it by twice
 * the key), none of the cards' colour kept. */
export const canopyTint = ( palette: Palette, base: number ): PlantTint => {

	const key = ( k: number ) => [ 0, 1, 2 ].map( ( c ) => ( palette[ k ][ 0 ][ c ] + palette[ k ][ 1 ][ c ] ) / ( palette[ base ][ 0 ][ c ] + palette[ base ][ 1 ][ c ] ) / 2 ) as [ number, number, number ];
	return { keys: palette.map( ( _, k ) => key( k ) ), keep: 0, matrix: IDENTITY_COLOUR };

};
export const TREE_TINT: PlantTint = canopyTint( SPECIES, 1 );

/** The broadleaf's wind (Deform.ts mainBend's rate and drag exponent, leafFlutter's rate). */
export const BROADLEAF_WIND = { rate: 0.04, drag: 2 + CROWN_DRAG.v, flutter: 2 } as const;

/** What tells one canopy's surfaces from another's: the draws' names, each plant's tint, the wind,
 * and the bark's colours and the metres its tile spans along a limb (by default the broadleaf's). */
export interface CanopyLook {
	name: string; tint: PlantTint; wind: { rate: number; drag: number; flutter: number };
	bark?: { colours: BarkColours; along: number };
	/** the share of its sky light the wood keeps at its foot under the crown (`woodMaterial`; 0.4
	 * if not given, a broadleaf's low round crown) */
	trunkSky?: number;
}
export const BROADLEAF_LOOK: CanopyLook = { name: 'broadleaf', tint: TREE_TINT, wind: BROADLEAF_WIND };
export const SHRUB_LOOK: CanopyLook = { name: 'shrub', tint: canopyTint( SHRUBS, 0 ), wind: { rate: 0.12, drag: 2 + CROWN_DRAG.v, flutter: 2 } };

// ----------------------------------------------------------------------------------------- leaves

/** An atlas's leaves: its stream's seed, a tile's grid of whorls, a whorl's leaves and their width
 * (of their length), and the atlas's name. */
export interface WhorlLeaves { seed: number; grid: number; leaves: number; width: number; name: string }
// tidewater's broad-leaved tree tile (LeafTextures.js LEAF_TILES[ 0 ])
const BROADLEAF_WHORLS: WhorlLeaves = { seed: 0xb40a, grid: 4, leaves: 6, width: 0.34, name: 'broadleaf leaves' };
// how far a leaf's facet tilt turns across its width (of the id map's 255)
const CURVE = 30;

const smooth01 = ( a: number, b: number, x: number ) => {

	const t = Math.min( 1, Math.max( 0, ( x - a ) / ( b - a ) ) );
	return t * t * ( 3 - 2 * t );

};

/** A leaf's blade, its stalk at the origin and its tip near ( length, 0 ): from the stalk's end at
 * 0.16 of its length, obovate (widest past its middle) with a short point, its half width `width`
 * of its length at its widest, curving `curve` to one side toward the tip (tidewater's
 * LeafTextures.js vegRosette). */
function bladePath( length: number, width: number, curve: number ): Path2D {

	const steps = 24;
	const at = ( t: number, sign: number ): [ number, number ] => {

		const x = 0.16 + 0.84 * t, bx = Math.min( 1, Math.max( 0, ( x - 0.18 ) / 0.82 ) );
		const shape = Math.max( Math.sin( bx ** 0.62 * Math.PI ), 0 ) ** 0.8 * ( smooth01( 1, 0.86, bx ) * 0.25 + 0.75 );
		const side = curve * x * x * 0.35;
		return [ x * length * Math.cos( side ), x * length * Math.sin( side ) + sign * shape * width * length ];

	};
	const path = new Path2D();
	path.moveTo( ...at( 0, 1 ) );
	for ( let i = 1; i <= steps; i ++ ) path.lineTo( ...at( i / steps, 1 ) );
	for ( let i = steps; i >= 0; i -- ) path.lineTo( ...at( i / steps, - 1 ) );
	path.closePath();
	return path;

}

/** The four tiles of leaf whorls, drawn once (a fixed seed): colour (greys), silhouette and ids. */
export function broadleafAtlas( size = 512, WHORLS: WhorlLeaves = BROADLEAF_WHORLS ): LeafAtlas {

	const rng = mulberry32( WHORLS.seed );
	const grey = toSrgb( ATLAS.grey * 0.94 );
	// on the CPU's rasteriser: the GPU's drew these leaves differently on some loads (LeafPainter)
	const paint = new LeafPainter( size, rng, CURVE, `rgb(${ grey },${ grey },${ grey })`, true );
	const tile = size / 2, cell = tile / WHORLS.grid;
	const stalk = `rgb(${ toSrgb( ATLAS.grey * 0.6 ) },${ toSrgb( ATLAS.grey * 0.55 ) },${ toSrgb( ATLAS.grey * 0.45 ) })`;

	// a whorl at ( x, y ) of radius r (px), turned by `turn`
	const whorl = ( x: number, y: number, r: number, turn: number, h1: number ) => {

		for ( let k = 0; k < WHORLS.leaves; k ++ ) {

			// irregular spacing and lengths, so a whorl does not read as a flower
			const lr = rng();
			const jit = ( lr - 0.5 ) * 0.8;
			const L = 0.5 + 0.5 * ( ( lr * 7.13 ) % 1 );
			const curve = ( ( lr * 3.31 ) % 1 - 0.5 ) * 0.9;
			const angle = ( k + jit ) * Math.PI * 2 / WHORLS.leaves + turn;
			const length = L * r;
			const g = ATLAS.grey * ( ( h1 * 0.7 + lr * 0.3 ) * 0.22 + 0.88 );
			const v = toSrgb( g * 0.95 );
			paint.twig( x, y, x + Math.cos( angle ) * length * 0.2, y + Math.sin( angle ) * length * 0.2, Math.max( 0.6, r * 0.024 ), stalk );
			const path = bladePath( length, WHORLS.width, curve );
			paint.leaf( path, x, y, angle, 2 * WHORLS.width * length, [ v, v, v ], ( gc ) => {

				// darker at its stalk, lighter toward its tip (the blade filled again with the
				// gradient); a pale midrib
				const along = gc.createLinearGradient( 0.16 * length, 0, length, 0 );
				along.addColorStop( 0, 'rgba(0,0,0,0.16)' );
				along.addColorStop( 0.5, 'rgba(0,0,0,0)' );
				along.addColorStop( 1, 'rgba(255,255,255,0.06)' );
				gc.fillStyle = along;
				gc.fill( path );
				gc.strokeStyle = 'rgba(255,255,255,0.12)';
				gc.lineWidth = Math.max( 0.5, length * 0.02 );
				gc.beginPath();
				gc.moveTo( 0.2 * length, 0 );
				for ( let s = 1; s <= 6; s ++ ) {

					const x1 = 0.2 + 0.7 * s / 6;
					gc.lineTo( x1 * length * Math.cos( curve * x1 * x1 * 0.35 ), x1 * length * Math.sin( curve * x1 * x1 * 0.35 ) );

				}
				gc.stroke();

			} );

		}

	};

	for ( let t = 0; t < 4; t ++ ) paint.tile( t, ( ox, oy ) => {

		// two layers of whorls, the second offset by half a cell and turned
		for ( const [ shift, turn ] of [ [ 0, 0 ], [ 0.5, 2.1 ] ] ) for ( let cy = 0; cy <= WHORLS.grid; cy ++ ) for ( let cx = 0; cx <= WHORLS.grid; cx ++ ) {

			const h1 = rng(), h2 = rng(), h3 = rng();
			if ( ( shift === 0 && ( cx === WHORLS.grid || cy === WHORLS.grid ) ) || h3 < 0.2 ) continue;
			// whorls of several sizes, off the cells' centres
			const sc = 0.62 + 0.43 * h2;
			const x = ox + ( cx + 0.5 - shift + ( h1 - 0.5 ) * 0.34 ) * cell, y = oy + ( cy + 0.5 - shift + ( h3 - 0.5 ) * 0.34 ) * cell;
			whorl( x, y, sc / 2 * cell, turn + h1 * Math.PI * 2, h1 );

		}

	} );
	return paint.finish( WHORLS.name );

}

/** The leaves' material: the trees' leaf material on the atlas over a plant draw's prototype
 * (PlantInstances.ts), swaying with the tree, its limbs and its clumps, fluttering, coloured by the
 * tree's place on its tint (`look` w, TREE_TINT), half translucent, the crown's occlusion its
 * cards' exposure. */
function leafMaterial( shared: Shared, atlas: LeafAtlas, plants: PlantInstances, look: CanopyLook ): THREE.MeshStandardNodeMaterial {

	const v = plants.vertex();
	const material = treeLeaves( shared, atlas, v.foot, {
		name: `${ look.name } leaves`, roughness: 0.75, wind: look.wind, branches: true, tint: look.tint, tone: 0.2, translucency: 0.5,
		place: placeVertex( v ), tintAt: v.lookVarying.w,
	} );
	material.aoNode = mix( float( 0.35 ), float( 1 ), attribute<'float'>( 'canopy', 'float' ) );
	// the screen-space ambient occlusion (post/GTAO.ts) and shade on the key (post/MeadowShadows.ts)
	receiveScreenAO( material );
	receiveScreenShadow( material );
	// what the leaves over a shaded leaf pass on of the key (vegetation/LeafLight.ts)
	material.userData.keyThrough = true;
	return material;

}

// ------------------------------------------------------------------------------------------- bark

/** The bark's bake (TreeSurfaces.ts BarkBake): one tile once round a limb (its uv's u) and 3 m
 * along it (tidewater's 10 m stretched the cells into smooth streaks), so the noises' cells repeat
 * whole: R its height (the fine noise 0.6, the broad 0.4), B
 * its tone (the broad noise's highs paler), A its fissures' depth. */
export const BROADLEAF_BARK: BarkBake = {
	name: 'broadleaf bark',
	tile: { around: 1, along: 3 },
	relief: { bark: 0.006, dead: 0.004 },
	bake: ( q ) => {

		const fine = pnoise( q.mul( vec2( 30, 25 ) ), vec2( 30, 25 ) ).mul( 0.5 ).add( 0.5 ).clamp( 0, 1 );
		const broad = pnoise( q.mul( vec2( 6, 7 ) ), vec2( 6, 7 ) ).mul( 0.5 ).add( 0.5 ).clamp( 0, 1 ).toVar();
		const height = fine.mul( 0.6 ).add( broad.mul( 0.4 ) ).toVar();
		return vec4( height, 0, smoothstep( 0.64, 0.8, broad ).mul( 0.5 ).add( 0.5 ), float( 1 ).sub( height ) );

	},
};

/** The bark's colours (TreeSurfaces.ts BarkColours): the hues of tidewater's fissure and plate
 * (VegMaterials.js vegBarkColor), raised to our own linear albedos of about 0.2 on a plate and 0.06
 * in a fissure (tidewater's 0.09 and 0.024 read nearly black under a high sun), no deadwood or
 * hollow. */
const BARK_COLOURS: BarkColours = {
	plate: linear( 0x847b6a ), fissure: linear( 0x4d4438 ), dead: linear( 0x847b6a ), hollow: linear( 0x4d4438 ),
	tone: 0.4, fissureAo: 0.7,
};

/** The wood of a plant draw (PlantInstances.ts): the bark on its maps, bending with the tree and
 * its limbs (Deform.ts mainBend, branchBend, sprayBend), darker under the crown. */
function woodMaterial( shared: Shared, bark: BarkMaps, plants: PlantInstances, look: CanopyLook ): THREE.MeshStandardNodeMaterial {

	const v = plants.vertex(), place = placeVertex( v );
	const own = look.bark ?? { colours: BARK_COLOURS, along: BROADLEAF_BARK.tile.along };
	const material = barkMaterial( bark, own.colours, `${ look.name } wood`, { uv: uv().mul( vec2( 1, 1 / own.along ) ), wood: vec2( 0, 0 ) } );
	receiveScreenAO( material );
	receiveScreenShadow( material );
	screenThickness( material, 0.6 );
	let bend: THREE.Node<'vec2'> | undefined;
	useVegetationMotion( material, shared.wind, {
		rest: place.position,
		displacement: ( wind ) => {

			const bent = mainBend( wind, place.position, place.root, place.sway.x, place.sway.w, place.load, look.wind );
			if ( wind === shared.wind ) bend = bent.sway;
			return bent.position
				.add( branchBend( wind, place.position, place.root, place.limb( 'branchFrom' ), place.limb( 'branchTo' ), bent.field ) )
				.add( sprayBend( wind, place.position, place.root, place.limb( 'sprayFrom' ), place.limb( 'sprayTo' ), bent.field ) );

		},
		sway: () => bend,
		beforePosition: place.before,
	} );
	// under the crown the trunk sees little of the sky (its share of the height, `canopy`): from
	// `trunkSky` at its foot to 0.85 three quarters up
	const foot = look.trunkSky ?? 0.4;
	material.aoNode = ( material.aoNode as THREE.Node<'float'> ).mul( smoothstep( 0, 0.75, attribute<'float'>( 'canopy', 'float' ) ).mul( 0.85 - foot ).add( foot ) );
	return material;

}

/** The broadleaf's parts (Broadleaf.ts): its wood's draws and its leaves'. */
export const BROADLEAF_PARTS = [ 'broadleaf wood', 'broadleaf leaves' ];

/** Each plant draw's material (PlantInstances.ts `material`): the wood's whole draws one, its
 * fading draws one with the level stipple, the leaves one with it (all their draws fade). */
export function broadleafMaterials( surfaces: { shared: Shared; atlas: LeafAtlas; bark: BarkMaps }, look: CanopyLook = BROADLEAF_LOOK ): ( draw: PlantDraw, plants: PlantInstances ) => THREE.Material {

	let whole: THREE.Material | null = null, fading: THREE.Material | null = null, leaves: THREE.Material | null = null;
	const stippled = ( material: THREE.MeshStandardNodeMaterial, plants: PlantInstances ) => {

		plants.useStipple( material );
		return material;

	};
	return ( draw, plants ) => {

		if ( draw.part === 1 ) return leaves ??= stippled( leafMaterial( surfaces.shared, surfaces.atlas, plants, look ), plants );
		if ( draw.fade === 0 ) return whole ??= woodMaterial( surfaces.shared, surfaces.bark, plants, look );
		return fading ??= stippled( woodMaterial( surfaces.shared, surfaces.bark, plants, look ), plants );

	};

}

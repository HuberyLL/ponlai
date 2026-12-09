import { mulberry32 } from '../../render/data.ts';

// The bamboo's colours, shared by its material and the ambient probes.
//
// The bamboo's colours, which the material draws (BambooMaterials.ts) and the ambient probes see
// (AmbientProbes.ts), so that what the groves scatter stays the bamboo the eye sees. They live here
// because BambooMaterials.ts imports three and the probes are built in the chunk workers.

/** The culms' colours (linear albedo): new green, the age's end, the brown mottle of old culms, the
 * wax under the nodes. The green is a warm olive (red about three quarters of green, blue about a
 * quarter as the leaves', a linear luminance about 0.08); an old culm keeps that lightness and turns
 * yellower and duller (red about nine tenths of green), the mottle a dull light brown of the same
 * lightness, so age and mottle change the hue, not the lightness; the wax a little paler (about 1.3
 * times). The groves' mean is about 0.08, under the leaves' 0.12 and the grove floor's 0.1. A culm
 * is kept no darker than the grove floor: one darker than the floor beside it reads near black and
 * blue-grey in shade, the sky's blue specular outweighing its olive diffuse. */
export const CULM = { green: [ 0.068, 0.092, 0.024 ], old: [ 0.08, 0.088, 0.028 ], mottle: [ 0.098, 0.082, 0.026 ], wax: [ 0.1, 0.115, 0.06 ] } as const;
/** The culms' mottle: its cover of an old culm's foot (it grows with the culm's age from none on a
 * new one), and the share of that cover left at the culm's top. */
export const MOTTLE = { cover: 0.3, top: 0.25 } as const;
/** The ring at each node: its width (of the internode), its colour over the internode's (a pale
 * yellowish band, its luminance about 1.37 times), and the darker band of the same width above it. */
export const NODE_RING = { width: 0.025, light: [ 1.45, 1.38, 1.12 ], dark: 0.85 } as const;
/** The leaves' own colours in the atlas (sRGB) and their shares: a clear green about the band's
 * middle (LEAF_BAND), a little darker and lighter ones, and a few old yellow leaves; each leaf a
 * little lighter or darker again (BambooMaterials.ts leafAtlas). A crown's colour is its plant's,
 * from the band; the atlas keeps only small changes of lightness between its leaves. */
export const LEAF_COLOURS = [ [ 74, 105, 53 ], [ 67, 98, 49 ], [ 81, 112, 57 ], [ 150, 132, 76 ] ] as const;
export const LEAF_SHARE = [ 0.45, 0.27, 0.25, 0.03 ] as const;
/** The leaves' dry tips: the `share` of the leaves whose tip has browned and dried, painted over the
 * leaf from `from` of its length, rising to `strength` at `full` and held to the tip, in a straw
 * brown between `colours` (sRGB, tidewater's palm leaflets' dry tips) by a draw per leaf. `area` is
 * the share of a leaf's area that covers, weighted by its rise (the outline's,
 * BambooMaterials.ts leafHalf, past `from`). */
export const LEAF_DRY = { share: 0.25, from: 0.8, full: 0.86, strength: 0.85, colours: [ [ 140, 122, 74 ], [ 110, 91, 57 ] ], area: 0.046 } as const;
/** The leaves' undersides over their upper faces (linear factors): duller and a little bluer, the
 * glaucous underside of a Phyllostachys leaf, about as light as the upper face. A card's front faces
 * out from the culm and up (Bamboo.ts), as a leaf's upper face does. */
export const LEAF_BACK = [ 0.84, 0.9, 1 ] as const;

/** The crowns' mean albedo (linear): red about 0.6 of green, below the meadow blades' 0.7, so the
 * crowns stay a little cooler than the meadow in every light, and blue about a quarter of it,
 * which keeps their hue on a cool green under the sun. */
const LEAF_CROWNS = [ 0.081, 0.137, 0.034 ] as const;
const LIGHT = [ 0.103, 0.148, 0.035 ] as const;

/** The band each plant's leaves take their colour from (linear albedo): a clear saturated green at
 * its dark end and a pale yellow green at its light end (a linear luminance of 0.13), hue and
 * lightness moving together along it, the plants spread evenly over it (`leafBandAt`). The dark end
 * is what makes the plants' mean the crowns' (`LEAF_CROWNS`), the light end mirrored about that
 * mean: its luminance comes out about 0.105. No darker: a dull grey green of 0.03 (below charcoal's 0.04, where
 * a leaf's is about 0.05 to 0.1), under the crown's own shade of its inner leaves (Bamboo.ts), stood
 * near black in full sun. */
export const LEAF_BAND = {
	light: LIGHT,
	// the mean over the plants is ( dark + light ) / 2
	dark: LEAF_CROWNS.map( ( m, c ) => 2 * m - LIGHT[ c ] ) as [ number, number, number ],
} as const;

/** A plant's place on the leaf band (0 the dark end, 1 the light end) from its seed
 * (BambooGroves.ts CulmSite `seed`), by a hash of its own. */
export function leafBandAt( seed: number ): number {

	return leafBandOf( mulberry32( seed ^ 0x1eafba4d )() );

}

/** The place on the leaf band at `u`, a uniform draw (0..1). */
export function leafBandOf( u: number ): number {

	return u;

}

/** The leaf band's colour at `t` (linear). */
export function leafBandColour( t: number ): [ number, number, number ] {

	const { dark, light } = LEAF_BAND;
	return [ 0, 1, 2 ].map( ( c ) => dark[ c ] + ( light[ c ] - dark[ c ] ) * t ) as [ number, number, number ];

}

/** The atlas's mean colour (linear), its leaves' colours by their shares, with the dry tips' brown
 * over their share of the leaves' area. */
const DRY_COVER = LEAF_DRY.share * LEAF_DRY.area * LEAF_DRY.strength;
export const LEAF_ATLAS_MEAN = [ 0, 1, 2 ].map( ( c ) => {

	const leaves = LEAF_COLOURS.reduce( ( sum, rgb, k ) => sum + srgbToLinear( rgb[ c ] ) * LEAF_SHARE[ k ], 0 );
	const dry = LEAF_DRY.colours.reduce( ( sum, rgb ) => sum + srgbToLinear( rgb[ c ] ), 0 ) / LEAF_DRY.colours.length;
	return leaves * ( 1 - DRY_COVER ) + dry * DRY_COVER;

} ) as [ number, number, number ];

/** Each plant's factor over the atlas at the band's two ends and its middle (linear), the plant's
 * colour over the atlas's mean, which the leaves' material lays over the atlas (BambooMaterials.ts
 * BAMBOO_TINT). */
export const LEAF_BAND_FACTORS = [ 0, 0.5, 1 ].map( ( t ) => leafBandColour( t ).map( ( v, c ) => v / LEAF_ATLAS_MEAN[ c ] ) as [ number, number, number ] );

/** The crowns' mean albedo (linear, the ambient probes', AmbientProbes.ts): the atlas's mean times
 * each plant's factor, averaged over the plants' places on the band, is `LEAF_CROWNS` by the band's
 * dark end (LEAF_BAND), whatever the atlas's mean; taken as the constant, so the probes' input does
 * not move by a rounding when the atlas changes. */
export const LEAF_MEAN = LEAF_CROWNS;

/** The atlas's ground under its leaves (sRGB): their mean colour, so its mips keep the leaves'
 * colour at their edges (vegetation/TreeSurfaces.ts LeafPainter). A card's back face takes LEAF_BACK
 * over the atlas's colour (BambooMaterials.ts leafMaterial). */
export const LEAF_UNDER = `rgb(${ LEAF_ATLAS_MEAN.map( ( v ) => Math.round( 255 * linearToSrgb( v ) ) ).join( ',' ) })`;

/** An 8-bit sRGB value in linear. */
export function srgbToLinear( v: number ): number {

	const c = v / 255;
	return c <= 0.04045 ? c / 12.92 : ( ( c + 0.055 ) / 1.055 ) ** 2.4;

}

function linearToSrgb( v: number ): number {

	return v <= 0.0031308 ? 12.92 * v : 1.055 * v ** ( 1 / 2.4 ) - 0.055;

}

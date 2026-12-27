// The stones of India and of the lands east of it, each as it is cut to a form and as a block, and what lies on them:
// lime wash, painted plaster, gold.
//
// India: a warm sandstone in the north, granite in the south, red and pale sandstone in the west, white marble. The
// east: a grey sandstone that lichen has taken, the dark lava of Java, soft grey volcanic tuff, red brick.
import type { MasonryBlock as Block, Carved, Colour, PartMaterial } from '../../../../packages/render/building.ts';
import { ANCIENT_MATERIALS, GRANITE, SANDSTONE, type Quarry } from '../ancient/Stones.ts';
import { CAST, LEAF_GOLD, METAL } from '../Making.ts';
import { TRIBE } from '../Tribe.ts';

/** the hair of the sugar palm: black, brown where the sun has been at it for years */
const PALM: PartMaterial = { ...TRIBE.materials.blade, ages: [ [ 0.05, 0.044, 0.038 ], [ 0.04, 0.035, 0.03 ], [ 0.032, 0.028, 0.025 ], [ 0.06, 0.048, 0.036 ], [ 0.026, 0.023, 0.021 ], [ 0.015, 0.013, 0.012 ] ], weathering: { ages: 0.2, bleached: [ 0.13, 0.12, 0.105 ], bleach: 0.35, mould: { colour: [ 0.06, 0.07, 0.04 ], share: 0.2, long: 0.12, wide: 0.05 }, soaked: [ 0.45, 0.42, 0.4 ], slick: 0.25, moss: 0.6 } } as PartMaterial;
export const INDIA_MATERIALS: Record<string, PartMaterial> = { ...METAL, ...ANCIENT_MATERIALS, 'palm hair': PALM };
type Look = Omit<Carved, 'form'>;
/** A stone in other colours. `coats`: what has grown or run over it: a colour from one to another, which share of the face it takes, how well it covers, metres long. */
const stoned = ( { cut, block }: Quarry, beds: readonly Colour[], coats: ReadonlyArray<readonly [ from: Colour, to: Colour, share: number, cover: number, length: number, streak?: number ]> = [], more: Partial<Block> = {} ): Quarry => {

	const skin = { ...cut.skin, beds: [ ...beds ], coats: coats.map( ( [ a, b, share, cover, length, streak ] ) => ( { colour: [ a, b ] as [ Colour, Colour ], share, cover, length, ...streak ? { streak } : {}, roughness: 0.95 } ) ) }, fresh = { colour: beds[ 0 ].map( ( v ) => Math.min( 0.9, 1.15 * v ) ) as unknown as Colour, share: 0.25 };
	return { cut: { ...cut, skin, fresh, ...more.surface ? { surface: more.surface } : {} }, block: { ...block, skin, fresh, ...more } };

};
/** Dust in the hollows and the dark that rain leaves under a ledge: on every one of them. */
const RUN = [ [ 0.19, 0.14, 0.09 ], [ 0.12, 0.09, 0.065 ], 0.3, 0.55, 0.32, 3 ] as const, GREY_RUN = [ [ 0.13, 0.125, 0.11 ], [ 0.075, 0.073, 0.068 ], 0.42, 0.62, 0.34, 3 ] as const, PALE_SPOT = [ [ 0.52, 0.5, 0.42 ], [ 0.43, 0.42, 0.35 ], 0.2, 0.55, 0.07 ] as const, GREEN_SPOT = [ [ 0.2, 0.215, 0.12 ], [ 0.15, 0.17, 0.095 ], 0.22, 0.5, 0.16 ] as const;

/** the buff and rose sandstone of the north */
export const BUFFSTONE = stoned( SANDSTONE, [ [ 0.5, 0.375, 0.245 ], [ 0.445, 0.325, 0.21 ], [ 0.54, 0.42, 0.29 ], [ 0.46, 0.31, 0.205 ] ], [ RUN, [ [ 0.6, 0.47, 0.32 ], [ 0.52, 0.39, 0.25 ], 0.22, 0.4, 0.2 ] ] );
/** the granite of the south, brown where the rain runs */
export const SOUTH_GRANITE = stoned( GRANITE, [ [ 0.46, 0.35, 0.25 ], [ 0.41, 0.305, 0.215 ], [ 0.5, 0.39, 0.285 ], [ 0.4, 0.28, 0.185 ] ], [ RUN, [ [ 0.33, 0.21, 0.125 ], [ 0.25, 0.16, 0.1 ], 0.3, 0.45, 0.6, 2 ] ] );
/** the pale stone of the mound, and the red one of the west, white where it is painted */
export const MOUNDSTONE = stoned( SANDSTONE, [ [ 0.46, 0.33, 0.215 ], [ 0.4, 0.28, 0.175 ], [ 0.51, 0.375, 0.25 ] ], [ RUN, PALE_SPOT ] ), ROSESTONE = stoned( SANDSTONE, [ [ 0.53, 0.225, 0.13 ], [ 0.48, 0.195, 0.11 ], [ 0.57, 0.26, 0.155 ] ], [ [ [ 0.42, 0.17, 0.1 ], [ 0.35, 0.14, 0.085 ], 0.25, 0.4, 0.5, 3 ], [ [ 0.62, 0.36, 0.25 ], [ 0.58, 0.31, 0.2 ], 0.2, 0.35, 0.3 ] ] ), WELLSTONE = stoned( SANDSTONE, [ [ 0.46, 0.35, 0.225 ], [ 0.41, 0.3, 0.185 ], [ 0.5, 0.39, 0.26 ], [ 0.38, 0.28, 0.18 ] ], [ RUN, GREY_RUN ] );
/** white marble: hardly a stain, a warm grey vein */
export const WHITE_MARBLE = stoned( SANDSTONE, [ [ 0.78, 0.76, 0.715 ], [ 0.74, 0.715, 0.67 ], [ 0.81, 0.79, 0.75 ] ], [ [ [ 0.66, 0.62, 0.55 ], [ 0.6, 0.56, 0.48 ], 0.18, 0.3, 0.5, 3 ] ], { surface: 'marble' } );
/** the grey sandstone of the great temples of the east, under lichen; the lava of the island; the tuff of split gates */
export const GREYSTONE = stoned( SANDSTONE, [ [ 0.315, 0.29, 0.245 ], [ 0.27, 0.25, 0.215 ], [ 0.355, 0.325, 0.265 ], [ 0.3, 0.255, 0.2 ] ], [ GREY_RUN, PALE_SPOT, GREEN_SPOT ] ), LAVA = stoned( SANDSTONE, [ [ 0.205, 0.195, 0.18 ], [ 0.17, 0.163, 0.152 ], [ 0.245, 0.232, 0.21 ], [ 0.19, 0.17, 0.148 ] ], [ GREY_RUN, [ [ 0.36, 0.35, 0.3 ], [ 0.29, 0.285, 0.24 ], 0.18, 0.5, 0.08 ], GREEN_SPOT ] ), TUFF = stoned( SANDSTONE, [ [ 0.29, 0.275, 0.245 ], [ 0.25, 0.238, 0.212 ], [ 0.33, 0.31, 0.275 ] ], [ GREY_RUN, GREEN_SPOT ] );
/** brick in the hand-made sizes of the island: orange red, soft */
export const REDBRICK = stoned( SANDSTONE, [ [ 0.42, 0.165, 0.085 ], [ 0.37, 0.14, 0.07 ], [ 0.46, 0.19, 0.1 ] ], [ [ [ 0.24, 0.12, 0.075 ], [ 0.17, 0.1, 0.07 ], 0.28, 0.5, 0.3, 3 ], GREEN_SPOT ], { surface: 'brick' } );

/** One colour laid on plaster, a little faded: what a tower's figures are painted in, and lime. */
export const painted = ( colour: Colour, worn = 0.12 ): Look => { const k = ( f: number, w = 0 ): Colour => colour.map( ( v ) => v * f + w ) as unknown as Colour; return { ...SANDSTONE.cut, surface: 'gypsum', chips: undefined, skin: { ...SANDSTONE.cut.skin, beds: [ k( 1 ), k( 0.9 ), k( 0.94, 0.03 ) ], differ: 0.05, coats: [ { colour: [ k( 0.55, 0.03 ), k( 0.4, 0.03 ) ], share: worn + 0.1, cover: 0.4, length: 0.25, streak: 3, roughness: 0.95 }, { colour: [ k( 0.7, 0.2 ), k( 0.65, 0.16 ) ], share: worn, cover: 0.45, length: 0.09, roughness: 0.95 } ] }, fresh: { colour: [ 0.6, 0.56, 0.48 ], share: 0.2 } }; };
/** The same as a thin coat, for a thing whose pieces have colours of their own ( `hue` ): what runs down it only darkens each of them. */
export const coated = ( colour: Colour ): Look => {

	const k = ( f: number ): Colour => colour.map( ( v ) => v * f ) as unknown as Colour, under = painted( [ 0.62, 0.57, 0.48 ] );
	return { ...under, layers: [ { thick: 0.0002, off: { share: 0.04, flake: 0.02, length: 0.3, ragged: 0.8, rubbed: 0.3 }, skin: { ...under.skin, beds: [ k( 1 ), k( 0.9 ), k( 1.06 ) ], coats: [ { colour: [ k( 0.62 ), k( 0.48 ) ], share: 0.24, cover: 0.5, length: 0.25, streak: 3, roughness: 0.95 }, { colour: [ k( 1.18 ), k( 1.08 ) ], share: 0.14, cover: 0.5, length: 0.09, roughness: 0.95 } ] } } ] };

};
export const PAINTS = { blue: [ 0.12, 0.33, 0.5 ], sky: [ 0.32, 0.55, 0.63 ], green: [ 0.12, 0.38, 0.24 ], leaf: [ 0.33, 0.5, 0.24 ], yellow: [ 0.72, 0.5, 0.13 ], cream: [ 0.72, 0.6, 0.4 ], rose: [ 0.65, 0.27, 0.23 ], red: [ 0.45, 0.075, 0.045 ], skin: [ 0.6, 0.36, 0.22 ], violet: [ 0.32, 0.2, 0.4 ], white: [ 0.72, 0.7, 0.63 ], pink: [ 0.72, 0.42, 0.36 ] } as const satisfies Readonly<Record<string, Colour>>;
/** Gold leaf on what lies under it: whole on a roof's ornaments, thin where hands reach. */
export const GOLD: Look = { ...CAST, layers: CAST.layers?.map( ( l ) => ( { ...l, skin: { ...LEAF_GOLD, ...l.skin }, off: l.off && { ...l.off, share: 0.03 } } ) ), chips: undefined };

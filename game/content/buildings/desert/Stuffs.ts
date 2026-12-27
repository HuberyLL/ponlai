// What the desert builds of, as numbers: glazes, burnt brick, mud and plaster, pale stone, the hard dark woods of
// lattices, lead.
//
// Colours are linear reflectances. The blues are cobalt and copper in a glaze over a pale body; brick is burnt
// buff where the clay holds lime and red where it does not.
import type { Carved, Colour, PartMaterial, ThinSheet } from '../../../../packages/render/building.ts';
import { COMMON } from '../Common.ts';
import type { CoatedTimber } from '../Laying.ts';
import { ADZED, BRASS, CAST, GLAZE, GREAT_STEM, JOINER, METAL, type Mineral, THIN, kept, plainSkin, wood } from '../Making.ts';
import type { Spread } from '../Skins.ts';
import { EUROPE_STONES } from '../europe/Stones.ts';

const clay = COMMON.materials.clay as Mineral, earth = COMMON.materials.earth as Mineral, lime = COMMON.materials.lime as Mineral, stone = COMMON.materials.stone as Mineral;
/** Dust and little else grows on a wall where it hardly rains. */
const dry = ( m: Mineral, open = 0.08 ): Mineral => ( { ...m, weathering: { ...m.weathering, grime: { ...m.weathering.grime, open }, lichen: { ...m.weathering.lichen, share: 0.01 }, moss: 0.05 } } );
const [ teak, teakEnd ] = wood( [ 0.42, 0.27, 0.15 ], [ 0.25, 0.135, 0.066 ], [ 0.36, 0.22, 0.12 ], [ 0.08, 0.04, 0.022 ], { late: 0.4, proud: 1, streaks: 0.5, fibres: 90 } ), [ palm, palmEnd ] = wood( [ 0.34, 0.25, 0.16 ], [ 0.2, 0.135, 0.085 ], [ 0.3, 0.22, 0.14 ], [ 0.07, 0.045, 0.03 ], { late: 0.3, proud: 1.6, streaks: 0.8, fibres: 40 } );
export const DESERT_MATERIALS = {
	brick: dry( clay ), glaze: { ...GLAZE, finish: { shine: 0.75, grain: 0.05 }, weathering: { ...GLAZE.weathering, grime: { colour: [ 0.3, 0.23, 0.15 ], open: 0.05, low: 0.35 }, lichen: { ...GLAZE.weathering.lichen, share: 0 }, moss: 0.05 } } as Mineral,
	/** mud with chopped straw, and gypsum */
	mud: { ...dry( earth ), weathering: { ...dry( earth ).weathering, grime: { colour: [ 0.2, 0.14, 0.09 ], open: 0.05, low: 0.3 } } } as Mineral, gypsum: dry( lime ), pale: dry( stone ), marble: { ...dry( stone ), finish: { shine: 0.45, grain: 0.14 } } as Mineral,
	/** lead long under the sky */
	leads: { ...METAL.steel, finish: { shine: 0.28, grain: 0.7, metal: false } } as Mineral,
	teak: kept( teak ), teakEnd: kept( teakEnd ), palm, palmEnd,
} as const satisfies Record<string, PartMaterial>;

// ---- colours
export const COBALT: Colour[] = [ [ 0.012, 0.036, 0.23 ], [ 0.01, 0.028, 0.19 ], [ 0.017, 0.047, 0.27 ] ], LAPIS: Colour[] = [ [ 0.009, 0.02, 0.12 ], [ 0.007, 0.016, 0.095 ], [ 0.012, 0.026, 0.145 ] ], TURQUOISE: Colour[] = [ [ 0.022, 0.29, 0.37 ], [ 0.018, 0.25, 0.33 ], [ 0.032, 0.34, 0.41 ] ], WHITE: Colour[] = [ [ 0.7, 0.67, 0.58 ], [ 0.66, 0.62, 0.53 ], [ 0.74, 0.71, 0.63 ] ], YELLOW: Colour[] = [ [ 0.6, 0.31, 0.04 ], [ 0.54, 0.26, 0.03 ], [ 0.66, 0.37, 0.06 ] ], GREEN: Colour[] = [ [ 0.03, 0.16, 0.075 ], [ 0.025, 0.13, 0.06 ] ], DARK: Colour[] = [ [ 0.018, 0.015, 0.018 ], [ 0.026, 0.02, 0.022 ] ], BUFF: Colour[] = [ [ 0.5, 0.36, 0.22 ], [ 0.46, 0.32, 0.19 ], [ 0.54, 0.4, 0.26 ], [ 0.44, 0.29, 0.16 ] ], RED: Colour[] = [ [ 0.32, 0.12, 0.06 ], [ 0.28, 0.1, 0.05 ], [ 0.37, 0.15, 0.08 ] ], TAN: Colour[] = [ [ 0.33, 0.195, 0.105 ], [ 0.28, 0.16, 0.085 ], [ 0.37, 0.225, 0.13 ], [ 0.25, 0.135, 0.07 ] ], CREAM: Colour[] = [ [ 0.6, 0.45, 0.295 ], [ 0.55, 0.405, 0.26 ], [ 0.65, 0.5, 0.34 ] ], CHALK: Colour[] = [ [ 0.74, 0.71, 0.64 ], [ 0.7, 0.67, 0.6 ], [ 0.78, 0.75, 0.69 ] ], SANDSTONE: Colour[] = [ [ 0.5, 0.41, 0.28 ], [ 0.46, 0.37, 0.25 ], [ 0.54, 0.45, 0.32 ], [ 0.43, 0.36, 0.26 ] ], LEADEN: Colour[] = [ [ 0.2, 0.215, 0.235 ], [ 0.17, 0.185, 0.205 ], [ 0.235, 0.25, 0.27 ] ], MARBLE: Colour[] = [ [ 0.66, 0.62, 0.55 ], [ 0.6, 0.57, 0.51 ], [ 0.7, 0.66, 0.6 ] ];

// ---- coats
const coat = ( surface: string, beds: Colour[], stain: readonly [ Colour, Colour ], more: Partial<ThinSheet> = {} ): ThinSheet => ( {
	...THIN, surface, face: { grain: { length: 0.09, high: 0.0022, fall: 0.8, least: 0.004 } }, marks: [ { kind: 'swept', on: [ 'top' ], wide: 0.16, long: 0.5, high: 0.0014, lines: { apart: 0.012, deep: 0.0008 } } ], waves: [ { long: 0.6, wide: 0.45, high: 0.0035 } ],
	skin: plainSkin( beds, { differ: 0.03, drift: [ 0.5, 0.09 ], mottle: [ [ 0.16, 0.05 ], [ 0.03, 0.04 ] ], coats: [ { colour: stain, share: 0.3, cover: 0.5, length: 0.4, streak: 3, roughness: 0.95 }, { colour: stain, share: 0.22, cover: 0.4, length: 0.09, streak: 7, roughness: 0.95 } ], roughness: [ 0.94, 0.1 ] } ), fine: 0.02, ...more,
} );
/** The mud of a river bank: grey buff; of the mountains' foot: red. */
export const RIVER_MUD = coat( 'mud', [ [ 0.42, 0.31, 0.2 ], [ 0.38, 0.275, 0.175 ], [ 0.46, 0.345, 0.23 ] ], [ [ 0.3, 0.21, 0.13 ], [ 0.25, 0.17, 0.105 ] ] ), RED_MUD = coat( 'mud', [ [ 0.42, 0.225, 0.125 ], [ 0.38, 0.195, 0.105 ], [ 0.46, 0.26, 0.15 ] ], [ [ 0.31, 0.155, 0.08 ], [ 0.27, 0.13, 0.068 ] ] ), STRAW_MUD = coat( 'mud', [ [ 0.48, 0.355, 0.225 ], [ 0.44, 0.32, 0.2 ], [ 0.52, 0.39, 0.255 ] ], [ [ 0.37, 0.265, 0.165 ], [ 0.32, 0.22, 0.135 ] ] );
export const GYPSUM = coat( 'gypsum', CHALK, [ [ 0.6, 0.53, 0.42 ], [ 0.52, 0.45, 0.35 ] ] ), OCHRE_WASH = coat( 'gypsum', [ [ 0.52, 0.31, 0.155 ], [ 0.48, 0.275, 0.13 ], [ 0.56, 0.35, 0.185 ] ], [ [ 0.62, 0.45, 0.29 ], [ 0.38, 0.2, 0.095 ] ] );
export const spread = ( name: string, look: ThinSheet, thick = 0.02 ): Spread => ( { as: 'spread', name, look, thick, cell: 0.022 } );

// ---- pieces cut, turned and cast
const { cut } = EUROPE_STONES;
const recoloured = ( beds: readonly Colour[], surface: string, more: Partial<Carved> = {} ): Omit<Carved, 'form'> => ( { ...cut, surface, skin: { ...cut.skin, beds: [ ...beds ], iron: undefined }, fresh: { colour: beds[ 0 ], share: 0.3 }, fine: 0.003, ...more } );
export const MARBLED = recoloured( MARBLE, 'marble' ), CUT_STONE = recoloured( SANDSTONE, 'pale' ), PLASTERED = recoloured( CHALK, 'gypsum' ), MOULDED_MUD = recoloured( [ [ 0.42, 0.225, 0.125 ], [ 0.39, 0.2, 0.11 ] ], 'mud', { edge: 0.018, wears: 0.02 } ), RIVER_LUMP = recoloured( [ [ 0.42, 0.31, 0.2 ], [ 0.38, 0.275, 0.175 ] ], 'mud', { edge: 0.03, wears: 0.02 } ), BURNT = recoloured( BUFF, 'brick' );
/** gilded copper, and brass that has been let go dull */
export const GILT: Omit<Carved, 'form'> = CAST, DULL_BRASS: Omit<Carved, 'form'> = { ...CAST, ...BRASS };
/** a glazed rope: turquoise */
export const GLAZED: Omit<Carved, 'form'> = { ...recoloured( TURQUOISE, 'glaze' ), layers: undefined };
export const TEAK: CoatedTimber = { ...JOINER, wood: 'teak', end: 'teakEnd', stem: GREAT_STEM };
/** the trunk of a palm: soft, stringy, nearly round */
export const PALM: CoatedTimber = { ...JOINER, wood: 'palm', end: 'palmEnd', size: [ 1, 0.12, 0.12 ], broad: ADZED, narrow: ADZED, edge: [ 0.03, 0.044 ], bowed: 0.012, wound: 0.01, fine: [ 0.008, 0.005 ] };
/** hardwood on a lathe */
export const TURNED: Omit<Carved, 'form'> = { ...recoloured( [ [ 0.21, 0.118, 0.06 ], [ 0.17, 0.092, 0.047 ], [ 0.25, 0.145, 0.078 ] ], 'gypsum' ), fine: 0.004 };

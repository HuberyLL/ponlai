// What the five small kinds of buildings are made of that no older age has: cloths of wool, hair and canvas, hides,
// felt; the bent rods of a folding wall; thin ropes seen from afar; earth in Africa's colours; shingles gone silver;
// iron sheet; timber painted green and red.
//
// Colours are linear reflectances.
import type { Carved, Colour, LaidRope, PartMaterial, ThinSheet } from '../../../../packages/render/building.ts';
import { COMMON } from '../Common.ts';
import type { CoatedTimber } from '../Laying.ts';
import { ADZED, GREAT_STEM, JOINER, METAL, type Mineral, SAWN, THIN, TONES, bright, enamelled, kept, plainSkin, wood } from '../Making.ts';
import type { Spread } from '../Skins.ts';
import { TRIBE } from '../Tribe.ts';
import { PAPERS } from '../china/Papers.ts';

const stone = COMMON.materials.stone as Mineral, earth = COMMON.materials.earth as Mineral, lime = COMMON.materials.lime as Mineral;
const dry = ( m: Mineral, open = 0.06 ): Mineral => ( { ...m, weathering: { ...m.weathering, grime: { ...m.weathering.grime, open }, lichen: { ...m.weathering.lichen, share: 0.01 }, moss: 0.05 } } );
/** Aspen and spruce out in the rain: silver, with a shine of satin; pine sawn thin. */
const [ aspen, aspenEnd ] = wood( [ 0.5, 0.46, 0.38 ], [ 0.46, 0.41, 0.33 ], [ 0.4, 0.35, 0.28 ], [ 0.2, 0.16, 0.12 ], { late: 0.25, proud: 0.8, streaks: 0.35, fibres: 90, gloss: 0.5 } ), [ sawn, sawnEnd ] = wood( [ 0.42, 0.3, 0.18 ], [ 0.34, 0.215, 0.115 ], [ 0.27, 0.16, 0.08 ], [ 0.1, 0.055, 0.03 ], { late: 0.4, proud: 1, streaks: 0.5, fibres: 90 } );
/** straw changed every autumn: gold still, pale where the sun got at it; paper with little of a year on it */
const NEW_STRAW = { ages: 0.12, bleached: [ 0.46, 0.38, 0.245 ], bleach: 0.6, mould: { colour: [ 0.2, 0.15, 0.09 ], share: 0.12, long: 0.14, wide: 0.05 }, soaked: [ 0.6, 0.55, 0.48 ], slick: 0.25, moss: 0 } as const;
const stalk = TRIBE.materials.stalk as Extract<PartMaterial, { kind: 'rind' }>, blade = TRIBE.materials.blade as Extract<PartMaterial, { kind: 'sheet' }>, paper = PAPERS.materials.paper as PartMaterial & { through?: unknown; weathering: Mineral[ 'weathering' ] };
const silvered = { soft: [ 0.24, 0.235, 0.225 ], hard: [ 0.42, 0.415, 0.4 ] } as const;
export const OTHERS_MATERIALS = {
	/** woven stuff: light comes through it */
	cloth: { ...dry( lime, 0.12 ), shine: 0.08, through: { colour: [ 1.04, 0.9, 0.7 ], share: 0.2 } } as Mineral, haircloth: { ...dry( earth, 0.1 ), shine: 0.12, through: { colour: [ 1, 0.8, 0.55 ], share: 0.03 } } as Mineral,
	felt: { ...dry( lime, 0.16 ), shine: 0.05 } as Mineral, hide: { ...dry( lime, 0.2 ), shine: 0.2, through: { colour: [ 1.1, 0.78, 0.42 ], share: 0.14 } } as Mineral,
	clayearth: { ...dry( earth ), shine: 0.12, weathering: { ...dry( earth ).weathering, grime: { colour: [ 0.2, 0.13, 0.08 ], open: 0.05, low: 0.3 } } } as Mineral,
	aspen: { ...aspen, weathering: { ...aspen.weathering, strips: 0.3, browned: silvered, greyed: silvered } } as PartMaterial, aspenEnd, sawn: { ...kept( sawn ), weathering: { ...kept( sawn ).weathering, greyed: { soft: [ 0.17, 0.15, 0.125 ], hard: [ 0.33, 0.3, 0.255 ] } } } as PartMaterial, sawnEnd,
	newstraw: { ...stalk, weathering: NEW_STRAW }, newstrawLeaf: { ...blade, weathering: NEW_STRAW }, whitepaper: { ...paper, through: { colour: [ 0.96, 0.88, 0.74 ], share: 0.22 }, weathering: { ...paper.weathering, grime: { colour: [ 0.36, 0.26, 0.14 ], open: 0.05, low: 0.25 } } } as PartMaterial,
	drystone: dry( stone, 0.16 ), ironsheet: METAL.steel as Mineral, paint: { ...METAL.enamel, finish: { shine: 0.35, grain: 0.35 } } as Mineral,
} as const satisfies Record<string, PartMaterial>;

// ---- cloths
const THREADS = { kind: 'swept', on: [ 'top', 'under' ], wide: 0.3, long: 1.2, high: 0.0003, lines: { apart: 0.005, deep: 0.0007 } } as const;
export const woven = ( surface: string, beds: Colour[], stain: readonly [ Colour, Colour ], more: Partial<ThinSheet> = {} ): ThinSheet => ( {
	...THIN, surface, marks: [ THREADS ], waves: [ { long: 0.7, wide: 0.24, high: 0.006 }, { long: 0.17, wide: 0.1, high: 0.0022 } ], unshut: true,
	skin: plainSkin( beds, { differ: 0.05, drift: [ 0.6, 0.08 ], mottle: [ [ 0.05, 0.05 ], [ 0.008, 0.06 ] ], coats: [ { colour: stain, share: 0.3, cover: 0.45, length: 0.35, streak: 3, roughness: 0.96 }, { colour: stain, share: 0.16, cover: 0.5, length: 0.06, roughness: 0.96 } ], roughness: [ 0.96, 0.06 ] } ), fine: 0.02, ...more,
} );
export const GOAT_HAIR = [ woven( 'haircloth', [ [ 0.022, 0.018, 0.015 ], [ 0.03, 0.024, 0.02 ], [ 0.018, 0.015, 0.013 ] ], [ [ 0.075, 0.06, 0.045 ], [ 0.05, 0.036, 0.026 ] ] ), woven( 'haircloth', [ [ 0.038, 0.029, 0.022 ], [ 0.046, 0.035, 0.027 ], [ 0.03, 0.023, 0.018 ] ], [ [ 0.085, 0.066, 0.048 ], [ 0.055, 0.04, 0.03 ] ] ) ] as const;
export const CANVAS = woven( 'cloth', [ [ 0.6, 0.52, 0.39 ], [ 0.56, 0.48, 0.35 ], [ 0.64, 0.56, 0.43 ] ], [ [ 0.42, 0.34, 0.24 ], [ 0.34, 0.27, 0.18 ] ] ), WHITE_COTTON = woven( 'cloth', [ [ 0.74, 0.7, 0.61 ], [ 0.71, 0.66, 0.57 ], [ 0.77, 0.73, 0.65 ] ], [ [ 0.55, 0.48, 0.38 ], [ 0.47, 0.4, 0.3 ] ] ), RED_CLOTH = woven( 'cloth', [ [ 0.36, 0.035, 0.022 ], [ 0.32, 0.03, 0.02 ], [ 0.4, 0.045, 0.028 ] ], [ [ 0.42, 0.12, 0.08 ], [ 0.24, 0.03, 0.02 ] ] ), BLUE_CLOTH = woven( 'cloth', [ [ 0.035, 0.06, 0.18 ], [ 0.03, 0.052, 0.155 ] ], [ [ 0.1, 0.13, 0.22 ], [ 0.03, 0.045, 0.11 ] ] ), OCHRE_CLOTH = woven( 'cloth', [ [ 0.5, 0.27, 0.07 ], [ 0.46, 0.24, 0.06 ] ], [ [ 0.5, 0.33, 0.14 ], [ 0.34, 0.17, 0.05 ] ] );
/** Felt beaten out of wool: thick, white once, its bands sewn on. */
export const WHITE_FELT = woven( 'felt', [ [ 0.64, 0.59, 0.49 ], [ 0.6, 0.55, 0.45 ], [ 0.68, 0.63, 0.53 ] ], [ [ 0.47, 0.41, 0.31 ], [ 0.4, 0.34, 0.25 ] ], { marks: [], thick: 0.012, unshut: undefined, waves: [ { long: 0.9, wide: 0.5, high: 0.014 }, { long: 0.22, wide: 0.16, high: 0.004 } ] } );
/** Hides sewn together, scraped thin and smoked: cream below, brown toward the smoke. */
export const HIDES = [ woven( 'hide', [ [ 0.55, 0.42, 0.27 ], [ 0.5, 0.375, 0.235 ], [ 0.6, 0.47, 0.31 ] ], [ [ 0.38, 0.26, 0.155 ], [ 0.3, 0.195, 0.115 ] ], { marks: [] } ), woven( 'hide', [ [ 0.6, 0.48, 0.33 ], [ 0.55, 0.43, 0.29 ] ], [ [ 0.42, 0.3, 0.19 ], [ 0.33, 0.22, 0.135 ] ], { marks: [] } ) ] as const;
export const SMOKED_HIDE = woven( 'hide', [ [ 0.27, 0.17, 0.095 ], [ 0.22, 0.135, 0.075 ], [ 0.32, 0.21, 0.12 ] ], [ [ 0.13, 0.08, 0.048 ], [ 0.09, 0.056, 0.036 ] ], { marks: [] } );

// ---- rods and ropes, drawn as round sheets: a rope from near by is laid of its yarns
const rod = ( surface: string, beds: Colour[], more: Partial<ThinSheet> = {} ): ThinSheet => ( { ...THIN, surface, waves: [], skin: plainSkin( beds, { differ: 0.09, drift: [ 0.3, 0.1 ], mottle: [ [ 0.05, 0.08 ], [ 0.012, 0.06 ] ], roughness: [ 0.8, 0.2 ] } ), fine: 0.006, along: 0.05, ...more } );
/** peeled willow; the same painted red, as roof poles are; hemp; black hair; wet grass twisted; rice straw twisted; grass twisted and gone dark */
export const WILLOW = rod( 'clayearth', [ [ 0.34, 0.2, 0.105 ], [ 0.29, 0.165, 0.085 ], [ 0.39, 0.24, 0.13 ] ] ), HEMP = rod( 'clayearth', [ [ 0.42, 0.33, 0.21 ], [ 0.36, 0.28, 0.175 ], [ 0.48, 0.385, 0.25 ] ] ), HAIR_ROPE = rod( 'haircloth', [ [ 0.05, 0.04, 0.032 ], [ 0.13, 0.105, 0.08 ] ] ), GRASS_ROPE = rod( 'clayearth', [ [ 0.33, 0.25, 0.14 ], [ 0.28, 0.21, 0.12 ], [ 0.39, 0.3, 0.175 ] ] ), STRAW_ROPE = rod( 'clayearth', [ [ 0.44, 0.36, 0.22 ], [ 0.38, 0.305, 0.18 ], [ 0.5, 0.415, 0.265 ] ] ), TWINE = rod( 'clayearth', [ [ 0.16, 0.11, 0.06 ], [ 0.13, 0.09, 0.05 ], [ 0.2, 0.14, 0.08 ] ] );
/** A rope as thick as a thumb, of few yarns, for lines of many metres. */
export const LONG_ROPE: LaidRope = { ...TRIBE.rope, thick: 0.016, yarns: 9, columns: 2, fine: 0.004, fuzz: { ...TRIBE.rope.fuzz, per: 260, length: [ 0.004, 0.02 ] } };
export const PEELED: CoatedTimber = { ...JOINER, wood: 'sawn', end: 'sawnEnd', size: [ 1, 0.07, 0.07 ], broad: ADZED, narrow: ADZED, edge: [ 0.017, 0.022 ], bowed: 0.012, wound: 0.012, fine: [ 0.009, 0.006 ] };

// ---- earth
const mud = ( beds: Colour[], stain: readonly [ Colour, Colour ], more: Partial<ThinSheet> = {} ): ThinSheet => ( {
	...THIN, surface: 'clayearth', face: { grain: { length: 0.09, high: 0.0026, fall: 0.8, least: 0.004 } }, marks: [ { kind: 'swept', on: [ 'top' ], wide: 0.14, long: 0.4, high: 0.0016, lines: { apart: 0.014, deep: 0.0009 } } ], waves: [ { long: 0.55, wide: 0.4, high: 0.005 }, { long: 1.6, wide: 1.2, high: 0.012 } ],
	skin: plainSkin( beds, { differ: 0.03, drift: [ 0.6, 0.1 ], mottle: [ [ 0.14, 0.06 ], [ 0.03, 0.05 ] ], coats: [ { colour: stain, share: 0.32, cover: 0.5, length: 0.4, streak: 3, roughness: 0.95 }, { colour: stain, share: 0.2, cover: 0.45, length: 0.08, streak: 7, roughness: 0.95 } ], roughness: [ 0.94, 0.1 ] } ), fine: 0.02, ...more,
} );
export const SAVANNA_MUD = mud( [ [ 0.33, 0.2, 0.115 ], [ 0.295, 0.175, 0.1 ], [ 0.37, 0.23, 0.135 ] ], [ [ 0.235, 0.135, 0.077 ], [ 0.42, 0.29, 0.185 ] ] ), PALE_MUD = mud( [ [ 0.44, 0.33, 0.215 ], [ 0.4, 0.295, 0.19 ], [ 0.48, 0.365, 0.245 ] ], [ [ 0.32, 0.23, 0.145 ], [ 0.52, 0.42, 0.3 ] ] ), RED_EARTH = mud( [ [ 0.31, 0.135, 0.07 ], [ 0.275, 0.115, 0.06 ], [ 0.345, 0.155, 0.083 ] ], [ [ 0.22, 0.09, 0.048 ], [ 0.38, 0.2, 0.12 ] ] ), KOREAN_CLAY = mud( [ [ 0.5, 0.36, 0.215 ], [ 0.46, 0.325, 0.19 ], [ 0.54, 0.4, 0.245 ] ], [ [ 0.38, 0.26, 0.155 ], [ 0.56, 0.45, 0.31 ] ] ), WHITE_LIME = mud( [ [ 0.7, 0.66, 0.58 ], [ 0.67, 0.63, 0.545 ], [ 0.74, 0.7, 0.62 ] ], [ [ 0.52, 0.47, 0.39 ], [ 0.46, 0.4, 0.32 ] ], { waves: [ { long: 0.8, wide: 0.6, high: 0.004 } ] } ), ADOBE_WHITE = mud( [ [ 0.72, 0.67, 0.57 ], [ 0.68, 0.63, 0.53 ], [ 0.76, 0.71, 0.61 ] ], [ [ 0.55, 0.46, 0.35 ], [ 0.47, 0.36, 0.25 ] ], { waves: [ { long: 1.3, wide: 0.9, high: 0.016 }, { long: 0.4, wide: 0.3, high: 0.006 } ] } );
/** The colours women paint a house with: burnt red, charcoal, white chalk. */
export const EARTH_PAINT = { red: [ [ 0.27, 0.08, 0.04 ], [ 0.235, 0.068, 0.035 ], [ 0.3, 0.095, 0.048 ] ], black: [ [ 0.022, 0.018, 0.016 ], [ 0.034, 0.028, 0.024 ] ], white: [ [ 0.6, 0.55, 0.47 ], [ 0.55, 0.5, 0.42 ], [ 0.65, 0.6, 0.52 ] ] } as const satisfies Record<string, readonly Colour[]>;
export const laidOn = ( name: string, look: ThinSheet, thick = 0.02, cell = 0.024 ): Spread => ( { as: 'spread', name, look, thick, cell } );

// ---- wood and iron
/** cleft from an aspen's trunk with an axe, three steps at its foot */
export const SHINGLE_WOOD: CoatedTimber = { ...JOINER, wood: 'aspen', end: 'aspenEnd', stem: { ...GREAT_STEM, radius: 0.2 }, broad: ADZED, narrow: ADZED, ends: SAWN, edge: [ 0.002, 0.005 ], bowed: 0.004, wound: 0.01, fine: [ 0.006, 0.0025 ] };
export const BOARD: CoatedTimber = { ...JOINER, wood: 'sawn', end: 'sawnEnd', size: [ 1, 0.024, 0.2 ], broad: SAWN, narrow: SAWN, bowed: 0.002, wound: 0.004, edge: [ 0.0012, 0.004 ], fine: [ 0.006, 0.003 ] };
/** Paint on boards, dull and gone in places down to the grey wood under it. */
export const painted = ( colours: readonly Colour[], gone = 0.08 ): Omit<Carved, 'form'> => ( { face: {}, torn: {}, marks: [], fresh: { colour: [ 0.3, 0.26, 0.2 ], share: 0 }, edge: 0.002, wears: 0.03, fine: 0.004, ...enamelled( colours, { gone, flake: 0.02, length: 0.22, rubbed: 0.5, rough: 0.62, under: plainSkin( [ [ 0.24, 0.2, 0.155 ], [ 0.2, 0.165, 0.125 ] ] ) } ), surface: 'paint' } );
export const HUES = { azure: [ [ 0.05, 0.16, 0.38 ], [ 0.045, 0.14, 0.34 ] ], white: [ [ 0.68, 0.66, 0.6 ], [ 0.64, 0.62, 0.56 ] ], cream: [ [ 0.62, 0.54, 0.39 ], [ 0.58, 0.5, 0.36 ] ], ochre: [ [ 0.48, 0.3, 0.11 ], [ 0.44, 0.27, 0.1 ] ], sage: [ [ 0.2, 0.26, 0.19 ], [ 0.18, 0.235, 0.17 ] ], blue: [ [ 0.11, 0.19, 0.25 ], [ 0.1, 0.17, 0.225 ] ], brick: [ [ 0.27, 0.055, 0.035 ], [ 0.245, 0.048, 0.03 ] ], dark: [ [ 0.035, 0.03, 0.028 ], [ 0.045, 0.038, 0.034 ] ], green: [ [ 0.045, 0.12, 0.07 ], [ 0.04, 0.105, 0.06 ] ], gold: [ [ 0.62, 0.38, 0.09 ], [ 0.58, 0.35, 0.08 ] ], red: [ [ 0.3, 0.06, 0.035 ], [ 0.27, 0.052, 0.03 ] ], jade: [ [ 0.05, 0.21, 0.16 ], [ 0.045, 0.185, 0.14 ] ] } as const satisfies Record<string, readonly Colour[]>;
/** zinc on iron, dull, rusting from its edges and its nails; iron painted and hooped round a tank */
export const IRON_SHEET = bright( TONES.zinc, { gone: 0.16, flake: 0.03, length: 0.3, rubbed: 0.5, rough: 0.5 } );
/** A band of iron round a tank, brown with rust: a round sheet. */
export const IRON_HOOP = rod( 'ironsheet', [ [ 0.09, 0.05, 0.034 ], [ 0.13, 0.068, 0.042 ], [ 0.07, 0.048, 0.04 ] ] );
/** A dome's sheet: tin gone grey, gilded, or in a colour. */
export const domeSheet = ( colours: readonly Colour[], rough = 0.4, gone = 0.02 ): ThinSheet => ( { ...THIN, ...enamelled( colours, { gone, flake: 0.03, length: 0.4, rough } ), surface: 'paint', waves: [ { long: 0.7, wide: 0.7, high: 0.006 } ], unshut: true, fine: 0.03 } );

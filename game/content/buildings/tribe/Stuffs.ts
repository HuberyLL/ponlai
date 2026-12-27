// What the first builders had at hand, as numbers: wood as it grew, rods, bark, rope and rattan, long grass, palm
// leaves and seaweed for a roof, and what they carried up from the shore: shells, stones of a reef, bones, clay.
// Nothing here has been sawn, cast or pulled straight.
//
// Lengths are metres, colours linear reflectances measured against photographs of real houses.
import type { Bundle, Cane, Carved, Colour, LaidRope, Lashing, Log, Mat, PartMaterial, ThinSheet } from '../../../../packages/render/building.ts';
import type { Mineral } from '../Making.ts';
import { plainSkin } from '../Making.ts';
import type { Rough } from '../Rubble.ts';
import { TRIBE } from '../Tribe.ts';
import { COVERS, type Straw } from '../europe/Coverings.ts';
import { EUROPE_MASONRIES } from '../europe/Masonries.ts';
import { EUROPE_ROUGH } from '../europe/Rough.ts';
import { EUROPE_ROOFS } from '../europe/Roofs.ts';
import { GRASS_ROPE, OTHERS_MATERIALS, SAVANNA_MUD, woven } from '../others/Stuffs.ts';
import type { Found } from './Found.ts';
import type { Wood } from './Sticks.ts';
import type { TieKit } from './Ties.ts';

type Leaf = Extract<PartMaterial, { kind: 'sheet' }>;
type Stalk = Extract<PartMaterial, { kind: 'rind' }>;
const leaf = TRIBE.materials.blade as Leaf, stalk = TRIBE.materials.stalk as Stalk, lime = OTHERS_MATERIALS.felt as Mineral;
/** Grass a few years on a roof by the sea: brown where it stays wet, silver on the ridge. */
const GREYED = { ages: 0.5, bleached: [ 0.33, 0.3, 0.26 ], bleach: 0.8, mould: { colour: [ 0.085, 0.07, 0.055 ], share: 0.42, long: 0.25, wide: 0.05 }, soaked: [ 0.42, 0.37, 0.33 ], slick: 0.25, moss: 0.35 } as const;
const PURPLE: Leaf[ 'ages' ] = [ [ 0.4, 0.395, 0.385 ], [ 0.3, 0.288, 0.275 ], [ 0.182, 0.162, 0.15 ], [ 0.112, 0.088, 0.08 ], [ 0.058, 0.043, 0.04 ], [ 0.024, 0.018, 0.017 ] ], WEEDY: Leaf[ 'ages' ] = [ [ 0.13, 0.15, 0.04 ], [ 0.09, 0.105, 0.03 ], [ 0.055, 0.066, 0.02 ], [ 0.033, 0.04, 0.014 ], [ 0.018, 0.02, 0.009 ], [ 0.008, 0.009, 0.005 ] ];
export const TRIBE_WORK_MATERIALS = {
	thatchLeaf: { ...leaf, weathering: GREYED }, thatchStalk: { ...stalk, weathering: GREYED },
	palmLeaf: { ...leaf, ages: [ [ 0.42, 0.37, 0.29 ], [ 0.35, 0.305, 0.24 ], [ 0.27, 0.228, 0.178 ], [ 0.19, 0.157, 0.122 ], [ 0.105, 0.084, 0.065 ], [ 0.04, 0.031, 0.024 ] ], weathering: { ...GREYED, bleached: [ 0.36, 0.345, 0.315 ] } } as Leaf,
	seaweed: { ...leaf, gloss: 0.6, share: 0.12, through: [ 0.8, 0.62, 0.42 ], ages: PURPLE, weathering: { ...GREYED, ages: 0.3, bleached: [ 0.36, 0.35, 0.33 ], mould: { ...GREYED.mould, colour: [ 0.07, 0.056, 0.05 ] } } } as Leaf,
	weed: { ...leaf, gloss: 0.25, shine: 0.6, share: 0.3, through: [ 0.6, 0.8, 0.2 ], ages: WEEDY, weathering: { ...GREYED, ages: 0.1, bleach: 0.05 } } as Leaf,
	/** half grey, half brown: outside a tree's, inside pale */
	barkSheet: { ...lime, shine: 0.14 } as Mineral, bone: { ...lime, shine: 0.24 } as Mineral, shell: { ...lime, shine: 0.34 } as Mineral, reef: { ...OTHERS_MATERIALS.drystone, shine: 0.14 } as Mineral, slab: { ...OTHERS_MATERIALS.drystone } as Mineral,
} as const satisfies Record<string, PartMaterial>;

// ---- wood
/** A stem with its bark off, crooked as it grew; every other thickness is made from it. */
const STEM: Log = { ...EUROPE_ROUGH.trunk, crooked: 0.045, skin: { share: 0.3, wide: 0.04, long: 0.5, thick: 0.0022 }, fine: [ 0.0022, 0.006 ] };
const BARKED: Log = { ...STEM, skin: { share: 0.85, wide: 0.09, long: 1.1, thick: 0.004 }, age: 0.8 };
const POLE: Log = { ...EUROPE_ROUGH.pole, fine: [ 0.0022, 0.007 ] };
/** A green rod, no thicker than a wrist, bent as one likes. */
const ROD: Cane = { ...EUROPE_ROOFS.straw.hazel };
export const STEMS: Wood = { stem: STEM, rod: ROD }, BARKED_STEMS: Wood = { stem: BARKED, rod: ROD }, POLES: Wood = { stem: POLE, rod: ROD }, REEDS: Wood = { stem: { ...POLE, radius: [ 0.012, 0.01 ], crooked: 0.02, knots: { per: 1, radius: [ 0.001, 0.003 ], swell: 0.001, stub: 0 }, skin: { ...POLE.skin, share: 0.2 }, fine: [ 0.0022, 0.012 ] }, rod: ROD };
/** Trunks standing in water: black where it reaches, weed on them. */
export const PILES: Wood = { stem: { ...STEM, age: 0.7 }, rod: ROD };

// ---- ties
const twisted = ( thick: number, age = TRIBE.rope.age ): LaidRope => ( { ...TRIBE.rope, thick, strands: 2, pitch: 4.2, fine: Math.max( 0.006, 0.75 * thick ), whole: 4, age } );
const lashing = ( thick: number, turns: number, round: number, ends = 0.09 ): Lashing => ( { rope: twisted( thick ), turns, round, ends, spread: 1.6 * thick } );
/** Bast rope: for trunks four turns each way, for poles three, for laths one and a half. */
export const TIES: TieKit = { ropes: [ { from: 0.065, of: lashing( 0.016, 4, 2 ) }, { from: 0.028, of: lashing( 0.011, 3, 1 ) }, { from: 0.007, of: lashing( 0.006, 2, 0, 0.03 ) } ] };

// ---- roofs
type Tuft = Bundle;
const { straw } = COVERS, shaggy = ( tuft: Tuft, blade: string, stem: string, more: Partial<Tuft> = {} ): Tuft => ( { ...tuft, blade, stalk: stem, age: [ 0.24, 0.72 ], stray: 0.07, bent: 0.18, hangs: 0.07, loose: 0.36, ...more } );
/** Long grass bound on in bunches, combed by nothing but the rain. */
export const GRASS: Straw = { ...straw, of: { ...straw.of, thick: 0.26, laths: 0.15, reach: 0.44, strays: 0.075, uneven: 0.05, askew: 0.09, aged: 0.16, tuft: shaggy( straw.of.tuft, 'thatchLeaf', 'thatchStalk' ) }, ridge: { ...straw.ridge, thick: 0.12, reach: 0.3, strays: 0.08, uneven: 0.05, askew: 0.12, tuft: shaggy( straw.ridge.tuft, 'thatchLeaf', 'thatchStalk' ) }, band: 0.7 };
/** The same laid as thick as an arm is long. */
export const DEEP_GRASS: Straw = { ...GRASS, of: { ...GRASS.of, thick: 0.38, reach: 0.5 }, high: 0.5 };
/** Reeds cut to one length and beaten level. */
export const REED: Straw = { ...straw, of: { ...straw.of, tuft: { ...straw.of.tuft, blade: 'thatchLeaf', stalk: 'thatchStalk' } }, ridge: { ...straw.ridge, tuft: { ...straw.ridge.tuft, blade: 'thatchLeaf', stalk: 'thatchStalk' } } };
/** Leaves of a palm folded over a rod, leaf over leaf: broad, brown, their ends ragged. */
export const PALM: Straw = { ...straw, of: { ...straw.of, thick: 0.17, laths: 0.14, reach: 0.24, strays: 0.05, uneven: 0.03, askew: 0.08, aged: 0.2, tuft: shaggy( straw.of.tuft, 'palmLeaf', 'palmLeaf', { blades: 150, stalks: 0, width: [ 0.014, 0.03 ], bent: 0.12, stray: 0.05, hangs: 0.05 } ) }, ridge: { ...straw.ridge, thick: 0.1, reach: 0.24, strays: 0.06, askew: 0.12, tuft: shaggy( straw.ridge.tuft, 'palmLeaf', 'palmLeaf', { blades: 150, stalks: 0, width: [ 0.014, 0.03 ] } ) }, band: 0.5 };
/** Eelgrass by the armful: soft ribbons that hang over one another, never cut. */
export const SEAWEED: Straw = { ...straw, of: { ...straw.of, thick: 0.5, laths: 0.16, reach: 0.4, strays: 0.07, uneven: 0.075, askew: 0.2, aged: 0.24, tuft: shaggy( straw.of.tuft, 'seaweed', 'seaweed', { blades: 420, stalks: 0, width: [ 0.004, 0.011 ], bent: 0.42, stray: 0.12, hangs: 0.13, loose: 0.6, bevel: 0.6, tips: [ 0.08, 0.04 ], age: [ 0, 0.32 ], motley: 0.7 } ) }, ridge: { ...straw.ridge, thick: 0.26, reach: 0.4, strays: 0.1, uneven: 0.07, askew: 0.3, tuft: shaggy( straw.ridge.tuft, 'seaweed', 'seaweed', { blades: 420, stalks: 0, width: [ 0.004, 0.011 ], bent: 0.42, stray: 0.12, hangs: 0.13, loose: 0.6, age: [ 0, 0.25 ] } ) }, band: 1, high: 0.42 };
/** What grows on a pile between the tides. */
export const WEED: Bundle = { ...straw.of.tuft, blade: 'weed', stalk: 'weed', blades: 60, stalks: 0, length: [ 0.12, 0.3 ], width: [ 0.004, 0.014 ], held: [ 0.03, 0.01 ], foot: [ 0.03, 0.01 ], tips: [ 0.05, 0.02 ], butts: 0.02, tie: 0.01, hangs: 0.03, loose: 0.6, stray: 0.2, bent: 0.5, age: [ 0.1, 0.7 ], tipAge: 0.1, motley: 0.8, rows: 6 };

// ---- mats and bark
/** Split cane as broad as two fingers, light through every gap. */
export const MAT: Mat = { ...TRIBE.matWall.mat, over: 2, gap: 0.1, rows: 3, columns: 4, torn: 0.08 };
/** Plaited in lozenges: one way of its strips pale, the other dark with age. */
export const SKIRT: Mat = { ...MAT, wide: 0.036, over: 3, turns: 14, gap: 0.05, faced: 2.2, motley: 0.1, age: 0.5 };
/** Leaves of a palm plaited: blinds let down between the posts of a house without walls, and floor mats. */
export const BLIND: Mat = { ...MAT, wide: 0.045, gap: 0.06, over: 1, slant: Math.PI / 4, crown: 0.02, age: 0.45 };
/** Elm bark flattened under stones: furrowed, grey outside. */
const RIND = woven( 'barkSheet', [ [ 0.118, 0.093, 0.072 ], [ 0.093, 0.072, 0.055 ], [ 0.149, 0.12, 0.095 ], [ 0.071, 0.054, 0.042 ] ], [ [ 0.186, 0.162, 0.135 ], [ 0.053, 0.04, 0.03 ] ] );
export const BARK: ThinSheet = { ...RIND, skin: { ...RIND.skin, differ: 0.2, coats: [ { colour: [ [ 0.035, 0.028, 0.022 ], [ 0.05, 0.04, 0.032 ] ], share: 0.42, cover: 0.7, length: 0.5, streak: 14, roughness: 0.96 }, ...RIND.skin.coats ] }, thick: 0.009, marks: [ { kind: 'swept', on: [ 'top' ], wide: 0.02, long: 0.35, high: 0.004, lines: { apart: 0.02, deep: 0.004 } } ], waves: [ { long: 0.9, wide: 0.22, high: 0.003 }, { long: 0.4, wide: 0.034, high: 0.0045 } ], fine: 0.011 };

// ---- what the shore gives
/** The look of something carved or grown, from its colours alone. */
const lookOf = ( surface: string, beds: Colour[], stain: readonly [ Colour, Colour ], fine: number, edge: number, grain: readonly [ length: number, high: number ] ): Omit<Carved, 'form'> => ( {
	surface, face: { grain: { length: grain[ 0 ], high: grain[ 1 ], fall: 0.8, least: 0.004 } }, torn: {}, marks: [], fresh: { colour: beds[ 0 ], share: 0 }, edge, wears: 0.02, fine,
	skin: plainSkin( beds, { differ: 0.12, drift: [ 0.4, 0.12 ], mottle: [ [ 0.06, 0.1 ], [ 0.012, 0.1 ] ], coats: [ { colour: stain, share: 0.34, cover: 0.55, length: 0.2, roughness: 0.94 } ], roughness: [ 0.88, 0.16 ] } ),
} );
/** An oyster as it lies in a wall: x to its tail, its two halves layer over layer, thin at the rim. */
const oyster = ( long: number, wide: number, bent: number, beds: Colour[] ): Carved => ( { ...lookOf( 'shell', beds, [ [ 0.2, 0.175, 0.145 ], [ 0.55, 0.53, 0.48 ] ], 0.0042, 0.002, [ 0.03, 0.004 ] ), form: { kind: 'joined', soft: 0.004, of: [
	{ form: { kind: 'ball', size: [ long, 0.03, wide ] }, at: [ 0, 0, 0 ], turn: [ 0, bent, 0 ] }, { form: { kind: 'ball', size: [ 0.8 * long, 0.034, 0.82 * wide ] }, at: [ - 0.02, 0.009, 0.006 ], turn: [ 0, - 0.4 * bent, 0.05 ] }, { form: { kind: 'ball', size: [ 0.56 * long, 0.036, 0.6 * wide ] }, at: [ - 0.035, 0.018, 0.002 ], turn: [ 0, 0.6 * bent, 0.08 ] },
	{ form: { kind: 'ball', size: [ 0.9 * long, 0.03, 0.75 * wide ] }, at: [ 0.03, - 0.026, 0 ], less: true },
] } } );
export const OYSTERS: readonly Carved[] = [ oyster( 0.24, 0.085, 0.12, [ [ 0.331, 0.301, 0.255 ], [ 0.259, 0.231, 0.191 ], [ 0.389, 0.357, 0.305 ] ] ), oyster( 0.21, 0.1, - 0.2, [ [ 0.274, 0.245, 0.208 ], [ 0.209, 0.183, 0.154 ], [ 0.338, 0.308, 0.261 ] ] ), oyster( 0.26, 0.075, 0.22, [ [ 0.374, 0.343, 0.288 ], [ 0.295, 0.262, 0.214 ] ] ) ];
export const BONE = lookOf( 'bone', [ [ 0.34, 0.262, 0.165 ], [ 0.281, 0.211, 0.129 ], [ 0.4, 0.316, 0.21 ] ], [ [ 0.163, 0.112, 0.063 ], [ 0.222, 0.163, 0.099 ] ], 0.012, 0.01, [ 0.05, 0.003 ] ), IVORY = lookOf( 'bone', [ [ 0.37, 0.272, 0.156 ], [ 0.311, 0.218, 0.117 ] ], [ [ 0.178, 0.116, 0.06 ], [ 0.244, 0.17, 0.096 ] ], 0.012, 0.01, [ 0.09, 0.0015 ] );
/** Fired in an open fire: red, black where a log lay on it. */
export const POT = lookOf( 'clayearth', [ [ 0.3, 0.145, 0.078 ], [ 0.255, 0.118, 0.062 ], [ 0.35, 0.18, 0.1 ] ], [ [ 0.05, 0.036, 0.028 ], [ 0.12, 0.066, 0.042 ] ], 0.006, 0.003, [ 0.02, 0.0012 ] ), GREY_POT = lookOf( 'clayearth', [ [ 0.15, 0.125, 0.1 ], [ 0.12, 0.098, 0.078 ] ], [ [ 0.045, 0.037, 0.03 ], [ 0.21, 0.17, 0.13 ] ], 0.006, 0.003, [ 0.02, 0.0012 ] );
export const COBBLE = lookOf( 'slab', [ [ 0.25, 0.23, 0.2 ], [ 0.2, 0.183, 0.16 ], [ 0.31, 0.285, 0.25 ] ], [ [ 0.12, 0.105, 0.09 ], [ 0.36, 0.34, 0.3 ] ], 0.01, 0.02, [ 0.08, 0.004 ] ), EMBER = lookOf( 'clayearth', [ [ 0.03, 0.026, 0.023 ], [ 0.045, 0.039, 0.035 ] ], [ [ 0.16, 0.15, 0.14 ], [ 0.02, 0.017, 0.015 ] ], 0.012, 0.008, [ 0.03, 0.006 ] ),
	ASH = lookOf( 'clayearth', [ [ 0.13, 0.122, 0.112 ], [ 0.075, 0.07, 0.064 ], [ 0.2, 0.19, 0.175 ] ], [ [ 0.03, 0.027, 0.025 ], [ 0.27, 0.26, 0.24 ] ], 0.012, 0.012, [ 0.05, 0.008 ] );
/** Sandstone that splits by itself: flags for a bed, a hearth, a shelf. */
export const FLAG = lookOf( 'slab', [ [ 0.225, 0.19, 0.145 ], [ 0.18, 0.152, 0.118 ], [ 0.275, 0.235, 0.18 ] ], [ [ 0.12, 0.105, 0.085 ], [ 0.33, 0.3, 0.24 ] ], 0.011, 0.016, [ 0.4, 0.014 ] );
export const SKIN_OF_FISH = lookOf( 'bone', [ [ 0.3, 0.27, 0.225 ], [ 0.2, 0.17, 0.135 ] ], [ [ 0.38, 0.27, 0.15 ], [ 0.1, 0.075, 0.055 ] ], 0.005, 0.002, [ 0.02, 0.001 ] );
/** A trunk hewn with stone and fire: ladders, boats, troughs. */
export const HEWN = lookOf( 'clayearth', [ [ 0.149, 0.109, 0.073 ], [ 0.121, 0.087, 0.058 ], [ 0.182, 0.137, 0.095 ] ], [ [ 0.072, 0.05, 0.034 ], [ 0.209, 0.175, 0.14 ] ], 0.01, 0.008, [ 0.16, 0.004 ] );
/** A boat's inside and outside, thick enough to stand on. */
export const HULL: ThinSheet = { ...SAVANNA_MUD, skin: HEWN.skin, waves: [ { long: 0.5, wide: 0.12, high: 0.006 }, { long: 0.12, wide: 0.1, high: 0.003 } ], thick: 0.045, unshut: true, fine: 0.022 };
export const CORD: ThinSheet = GRASS_ROPE;
/** Skins scraped and smoked, sewn into one great sheet, hair on the inside. */
export const HIDE: ThinSheet = { ...woven( 'felt', [ [ 0.24, 0.165, 0.1 ], [ 0.185, 0.122, 0.074 ], [ 0.3, 0.215, 0.138 ], [ 0.13, 0.085, 0.053 ] ], [ [ 0.075, 0.052, 0.036 ], [ 0.33, 0.25, 0.17 ] ] ), waves: [ { long: 0.9, wide: 0.6, high: 0.05 }, { long: 0.22, wide: 0.16, high: 0.014 } ], fine: 0.03, unshut: true };
/** Earth full of roots, and the short grass on it. */
export const SOD: ThinSheet = { ...SAVANNA_MUD, skin: plainSkin( [ [ 0.075, 0.066, 0.03 ], [ 0.06, 0.05, 0.026 ], [ 0.085, 0.082, 0.032 ] ], { differ: 0.12, drift: [ 0.8, 0.2 ], mottle: [ [ 0.2, 0.2 ], [ 0.04, 0.2 ] ], coats: [], roughness: [ 0.96, 0.03 ] } ), waves: [ { long: 0.14, wide: 0.12, high: 0.02 } ], fine: 0.05 }, GRASS_TUFT: Bundle = { ...WEED, blades: 26, length: [ 0.1, 0.24 ], width: [ 0.0022, 0.0045 ], held: [ 0.02, 0.02 ], foot: [ 0.03, 0.03 ], tips: [ 0.09, 0.09 ], hangs: 0, bent: 0.4, stray: 0.22, loose: 0.8 };
/** Broken coral, white and grey. */
export const GRAVEL: ThinSheet = { ...SAVANNA_MUD, surface: 'reef', skin: plainSkin( [ [ 0.42, 0.395, 0.34 ], [ 0.33, 0.31, 0.265 ], [ 0.5, 0.475, 0.415 ] ], { differ: 0.14, drift: [ 0.5, 0.12 ], mottle: [ [ 0.05, 0.16 ], [ 0.015, 0.2 ] ], coats: [], roughness: [ 0.94, 0.05 ] } ), waves: [ { long: 0.09, wide: 0.08, high: 0.012 }, { long: 0.035, wide: 0.03, high: 0.008 } ], fine: 0.016 };

// ---- stones
const { rubble } = EUROPE_MASONRIES, [ field ] = rubble.bands, { stone } = field.rough!;
const REEF_STONE: Rough = { ...field.rough!, stone: { ...stone, surface: 'reef', face: { ...stone.face, grain: { length: 0.03, high: 0.011, fall: 0.9, least: 0.004 } } }, colours: [ [ [ 0.238, 0.224, 0.196 ], [ 0.194, 0.181, 0.158 ] ], [ [ 0.173, 0.16, 0.14 ], [ 0.137, 0.126, 0.109 ] ], [ [ 0.302, 0.28, 0.241 ], [ 0.252, 0.231, 0.196 ] ], [ [ 0.216, 0.181, 0.133 ], [ 0.173, 0.142, 0.104 ] ] ], knocked: [ 0.3, 0.34 ], round: 0.03, breaks: 1.5 };
const SHORE_STONE: Rough = { ...field.rough!, colours: [ [ [ 0.3, 0.25, 0.2 ], [ 0.25, 0.205, 0.165 ] ], [ [ 0.36, 0.315, 0.26 ], [ 0.31, 0.27, 0.22 ] ], [ [ 0.21, 0.19, 0.17 ], [ 0.17, 0.153, 0.137 ] ], [ [ 0.33, 0.235, 0.17 ], [ 0.28, 0.195, 0.14 ] ] ], knocked: [ 0.2, 0.24 ], round: 0.02, breaks: 1.4 };
const FLAGSTONE: Rough = { ...field.rough!, stone: { ...stone, surface: 'slab' }, colours: [ [ [ 0.25, 0.215, 0.165 ], [ 0.2, 0.172, 0.132 ] ], [ [ 0.3, 0.262, 0.2 ], [ 0.245, 0.212, 0.163 ] ], [ [ 0.185, 0.165, 0.138 ], [ 0.15, 0.134, 0.112 ] ] ], knocked: [ 0.1, 0.16 ], round: 0.012, breaks: 0.8 };
/** Heads of coral and slabs of the reef, set in lime burnt from more of them; between the fields with nothing at all, larger ones along the top against the wind. */
export const REEF_LIMED: Found = { as: 'found', stone: { ...REEF_STONE, breaks: 2 }, plan: { size: [ 0.23, 0.125 ], mixed: 0.7, corners: 0.85, heavier: 0.2 }, stands: 0.045, proud: 0.014, gap: 0.004, wedged: 0.07 };
export const REEF_DRY: Found = { ...REEF_LIMED, plan: { size: [ 0.25, 0.13 ], mixed: 0.8, corners: 0.8, heavier: 0.4, ragged: 0.4 }, stands: 0.01, proud: 0.03, gap: 0, both: true, cope: 0.3, wedged: 0.1 };
/** Boulders split once, their flat side out, in grey mud. */
export const SHORE: Found = { as: 'found', stone: SHORE_STONE, plan: { size: [ 0.32, 0.2 ], mixed: 0.65, corners: 0.8, heavier: 0.35 }, stands: 0.045, proud: 0.012, gap: 0.012, wedged: 0.08 };
/** Flags off a beach, laid dry: long, low, level. */
export const FLAGS: Found = { as: 'found', stone: FLAGSTONE, plan: { size: [ 0.36, 0.075 ], mixed: 0.5, corners: 0.12, heavier: 0.2 }, stands: 0.01, proud: 0.022, gap: 0, shapes: [ 2.4, 3.6, 5.2, 7 ], each: 8, both: true };

// The plants of the Shanhaijing, the Classic of Mountains and Seas. Each is one that grows here
// already, changed only where the book says so, with what it adds taken from a real plant; the one it
// comes from stays as it is.
//
// They keep the book's names. Its words stand over each.
import type { Blade, Cluster, Dress, PlantNumbers, Rind, Ring, Roots, Sheet, Shoot, Turned } from '../../../packages/render/plants.ts';
import { POLLEN, petal, stamens } from './Blossom.ts';
import { TIERED_PINE } from './Cliff.ts';
import { DARK_BLADES } from './Foliage.ts';
import { SCALE_TREE, UMBRELLA_TREE } from './GreatTrees.ts';
import { CUSHION_MOSS } from './Ground.ts';
import { GREAT_ROOTS } from './Roots.ts';
import { STILT_ROOT_TREE } from './Shore.ts';
import { LITTLE_FIG } from './Shrubs.ts';
import { stalk } from './Stalk.ts';
import { LAUREL_TREE } from './Trees.ts';
import { VIOLET_GRASS } from './Weeds.ts';

type Branched = Extract<PlantNumbers, { habit: 'branched' }>;
const [ STILTED, ROOFED, PINE, FIG, LAUREL ] = [ STILT_ROOT_TREE, UMBRELLA_TREE, TIERED_PINE, LITTLE_FIG, LAUREL_TREE ] as Branched[];
const LEAVES = LAUREL.surfaces.leaf as Sheet, TWIG = LAUREL.surfaces.twig as Rind, BARK = LAUREL.surfaces.bark as Rind, STALK = VIOLET_GRASS.surfaces.stalk as Rind;
const MOSSES = { moss: CUSHION_MOSS.surfaces.moss, 'moss-stem': CUSHION_MOSS.surfaces[ 'moss-stem' ] };
/** the side twig of a spray, and its leaf */
const SIDE = LAUREL.spray.shoot.member as Shoot, LEAF = SIDE.member as Blade;

// ---- fusang: "over the hot valley stands the fusang, where the ten suns bathe". The tree on stilts, ten times as high, a landmark from over the horizon, its feet in the sea, red all over with the flowers that bear its name (Hibiscus rosa-sinensis)
const HIBISCUS_OUTLINE = { widest: 0.68, base: 0.95, tip: 0.34, foot: 0.16 };
const HIBISCUS_PETAL: Blade = {
	kind: 'blade', surface: 'hibiscus', length: 0.118, width: 0.104, outline: HIBISCUS_OUTLINE, rows: 26, columns: 18, bend: { arc: 0.8, limp: 0.5, wander: 0.07, twist: 0.32 }, fold: 0.06, cup: - 0.2, wave: { count: 3.2, height: 0.12 }, pucker: { count: 9, height: 0.045, climb: 2.6 }, crumple: { height: 0.045, size: 0.42, from: 0.3 }, ages: { foot: 0.75, edge: - 0.1 }, vary: 0.1,
};
const HIBISCUS: Cluster = { kind: 'cluster', rings: [
	{ kind: 'ring', count: [ 5, 5 ], even: true, member: HIBISCUS_PETAL, rise: [ 0.98, 0.86 ], radius: [ 0.006, 0.006 ], size: [ 1, 1 ], age: [ 0.04, 0.22 ], vary: 0.12 },
	// the stamens stand on one long column
	{ kind: 'ring', count: [ 1, 1 ], member: stalk( {
		length: 0.105, radius: [ 0.0034, 0.0022 ], surface: 'column', sides: 6, steps: 10, bend: { arc: 0.4, wander: 0.05 }, vary: 0.1,
		fur: { member: { kind: 'blade', surface: 'pollen', length: 0.0105, width: 0.0034, outline: { widest: 0.86, base: 2.2, tip: 0.3, foot: 0.12 }, rows: 3, columns: 2 }, count: 46, over: 0.55, angle: [ 1.25, 0.9 ] },
	} ), rise: [ 1.5, 1.5 ], radius: [ 0, 0 ], size: [ 1, 1 ], age: [ 0.2, 0.2 ], vary: 0.1 },
	{ kind: 'ring', count: [ 5, 5 ], even: true, member: { ...LEAF, length: 0.036, width: 0.014, stalk: undefined, bend: { arc: 0.5 } }, rise: [ 0.7, 0.7 ], radius: [ 0.007, 0.007 ], size: [ 1, 1 ], age: [ 0.1, 0.3 ], vary: 0.12 },
] };
const HIBISCUS_STALK: Shoot = stalk( { length: 0.075, radius: [ 0.0028, 0.0034 ], surface: 'twig', sides: 5, steps: 5, bend: { arc: 0.4, wander: 0.2 }, terminal: HIBISCUS, vary: 0.3 } );
/** a bough's end: leaves and flowers twice as large as the tree on stilts has them, or their red would not carry as far as the tree is seen */
const FUSANG_SIDE: Shoot = { ...SIDE, length: 0.62, radius: [ 0.011, 0.0055 ], member: { ...LEAF, length: 0.34, width: 0.125, stalk: { length: 0.04, radius: 0.002, surface: 'twig' } }, terminal: { kind: 'ring', count: [ 1, 3 ], member: HIBISCUS_STALK, rise: [ 1.4, 0.6 ], radius: [ 0, 0.008 ], size: [ 2, 2.6 ], age: [ 0.1, 0.4 ], vary: 0.2 } };
const FUSANG_BOUGH: Shoot = {
	...STILTED.spray.shoot, length: 1.35, radius: [ 0.034, 0.014 ], sides: 6, steps: 10, count: 7, member: FUSANG_SIDE, terminal: FUSANG_SIDE,
};
const FUSANG_AIR = STILTED.dress![ 0 ], AIR = FUSANG_AIR.member as Shoot;
export const FUSANG: PlantNumbers = {
	...STILTED, name: 'fusang', height: 112, fork: 38, stems: 3, apart: 0.36,
	limbs: { ...STILTED.limbs!, bare: 14, every: [ 13, 8 ], turn: 0.38, rise: 0.01 }, crown: { radius: 68, depth: 56, lobes: 84, lobe: [ 0.11, 0.18 ], flat: 0.58, uneven: 10 }, light: 620, step: 0.95, twig: 0.062, tile: 3.4, swells: 9, flare: { by: 0.3, over: 4, roots: 6 }, relief: { ...STILTED.relief!, across: 1.1, depth: 0.2, run: 7, fine: 0.19 },
	roots: STILTED.roots!.map( ( q, k ): Roots => ( { ...q, from: k ? [ 4, 26 ] : [ 6.5, 38 ], out: k ? [ 8, 38 ] : [ 13, 54 ], run: [ 5, 22 ], radius: k ? [ 0.36, 0.12 ] : [ 0.8, 0.25 ], over: 11, swing: 0.8, sway: 22, runs: 9, sides: k ? 22 : 34, fine: 4.5, tile: 3, cords: { count: 5, depth: 0.14, run: 9, broken: 0.5 }, dress: undefined } ) ),
	dress: [ { ...FUSANG_AIR, member: { ...AIR, length: 13, radius: [ 0.045, 0.014 ], member: { ...AIR.member as Shoot, length: 3.4, radius: [ 0.018, 0.005 ] } }, per: 0.42, girth: 0.5, stands: { over: 6, share: 0.6 } } ],
	spray: { ...STILTED.spray, shoot: FUSANG_BOUGH, variants: 12, per: 2, below: 0.21, size: [ 0.8, 1.35 ] }, shade: 14,
	surfaces: {
		...STILTED.surfaces, pollen: POLLEN,
		// (wet by every tide, and as old as the sun: not the pale young wood of the tree it comes from)
		stilt: { ...STILTED.surfaces.stilt as Rind, ages: [ [ 0.27, 0.215, 0.15 ], [ 0.245, 0.19, 0.13 ], [ 0.205, 0.155, 0.105 ], [ 0.15, 0.11, 0.075 ], [ 0.088, 0.064, 0.045 ], [ 0.04, 0.03, 0.023 ] ], relief: 0.012, mottle: 0.7, weather: { damp: 0.6, algae: 0.3, lichen: 0.4 } },
		hibiscus: petal( [ [ 0.5, 0.014, 0.012 ], [ 0.44, 0.0095, 0.0105 ], [ 0.36, 0.007, 0.011 ], [ 0.2, 0.0055, 0.012 ], [ 0.085, 0.006, 0.012 ], [ 0.05, 0.01, 0.012 ] ], [ 1.25, 0.8, 0.8 ], HIBISCUS_OUTLINE, 1.13, { relief: 0.0006, vein: [ 0.52, 0.4, 0.55 ], mottle: 0.16 } ),
		column: { ...POLLEN, ages: [ [ 0.55, 0.05, 0.035 ], [ 0.5, 0.035, 0.03 ], [ 0.42, 0.028, 0.025 ], [ 0.3, 0.02, 0.02 ], [ 0.15, 0.02, 0.018 ], [ 0.06, 0.018, 0.015 ] ], gloss: 0.5, shine: 0.3 },
	},
};

// ---- jianmu: "green leaves, a purple stem, black flowers and yellow fruit; a hundred fathoms without a branch, above it nine crooks, below it nine tangles". The scaled stem, purple and a hundred and sixty metres high, which is the hundred fathoms, nine crooked limbs at its head, nine great roots about its foot
const DUSK_OUTLINE = { widest: 0.55, base: 0.7, tip: 0.45, foot: 0.24 };
const DUSK_FLOWER: Cluster = { kind: 'cluster', rings: [
	{ kind: 'ring', count: [ 6, 7 ], even: true, member: { kind: 'blade', surface: 'dusk', length: 0.078, width: 0.05, outline: DUSK_OUTLINE, rows: 7, columns: 4, bend: { arc: 0.5, limp: 0.3, wander: 0.06, twist: 0.25 }, fold: 0.1, cup: 0.3, wave: { count: 1.6, height: 0.06 }, vary: 0.12 }, rise: [ 0.95, 0.6 ], radius: [ 0.004, 0.005 ], size: [ 1, 1 ], age: [ 0.1, 0.4 ], vary: 0.14 },
	stamens( [ 8, 11 ], 0.022, [ 1.5, 0.7 ], 'column' ),
] };
const FRUIT_SECTION: Turned[ 'section' ] = [ [ 0, 0 ], [ 0.012, 0.2 ], [ 0.05, 0.5 ], [ 0.2, 0.86 ], [ 0.45, 1 ], [ 0.7, 0.92 ], [ 0.88, 0.64 ], [ 0.97, 0.32 ], [ 1, 0 ] ];
/** a fruit so large on a stalk so long */
const fruit = ( surface: string, length: number, radius: number, hang: number, sides = 18 ): Shoot => stalk( {
	length: hang, radius: [ 0.0017, 0.0022 ], surface: 'twig', sides: 5, steps: 8, bend: { weight: 2.2, limp: - 0.3, wander: 0.15 }, vary: 0.3,
	terminal: { kind: 'turned', surface, length, radius, section: FRUIT_SECTION, rows: sides > 12 ? 2 : 1, sides, lumps: { across: 1.2, height: 0.02 }, ages: { end: - 0.24 }, vary: 0.14 },
} );
/** what ends a twig of the crown: here a black flower, there some yellow fruit, often neither */
const CROOK_END: Cluster = { kind: 'cluster', rings: [
	{ kind: 'ring', count: [ 0, 1 ], member: stalk( { length: 0.05, radius: [ 0.0024, 0.0028 ], surface: 'twig', sides: 5, steps: 4, bend: { arc: 0.3 }, terminal: DUSK_FLOWER, vary: 0.3 } ), rise: [ 1.4, 1.2 ], radius: [ 0, 0 ], size: [ 1, 1 ], age: [ 0.1, 0.4 ], vary: 0.2 },
	{ kind: 'ring', count: [ 0, 3 ], member: fruit( 'gold', 0.052, 0.024, 0.075, 10 ), rise: [ 0.9, - 0.4 ], radius: [ 0.002, 0.004 ], size: [ 1.1, 0.75 ], age: [ 0.24, 0.6 ], vary: 0.26 },
] };
const CROOK_SIDE: Shoot = { ...SIDE, length: 0.56, radius: [ 0.0095, 0.005 ], sides: 4, steps: 5, count: 7, member: { ...LEAF, length: 0.42, width: 0.155, rows: 5, columns: 2, stalk: { length: 0.05, radius: 0.0024, surface: 'twig' } }, terminal: true };

const CROOK_SPRAY: Shoot = { ...SIDE, length: 1.3, radius: [ 0.018, 0.0085 ], sides: 5, steps: 8, count: 6, aged: - 0.05, member: CROOK_SIDE, terminal: { ...CROOK_END, rings: CROOK_END.rings.map( ( q ) => ( { ...q, size: [ q.size[ 0 ] * 2.4, q.size[ 1 ] * 2.4 ] } ) ) } };
/** a limb as long as a tall tree is high; its boughs are trees themselves, and what they bear is a few different branches */
const CROOK: Shoot = {
	kind: 'shoot', length: 80, radius: [ 2.15, 0.26 ], surface: 'limb', tile: 1.6, sides: 110, steps: 300, grown: { scaly: [ 1.8, 12 ], fine: 11, near: 0.7 }, bend: { arc: - 0.62, limp: 0.1, wander: 0.85, waves: 2.6, twist: 1 }, bare: 0.3, rank: 'spiral', count: 54, crowd: 1.15, light: 0.6,
	outline: { widest: 0.4, base: 0.35, tip: 0.5, foot: 0.72, end: 0.66 }, angle: [ 1.2, 0.6 ], vary: 0.16, aged: 0, terminal: true,
	member: {
		kind: 'shoot', length: 17, radius: [ 0.24, 0.036 ], surface: 'limb', tile: 0.8, sides: 12, steps: 44, bend: { arc: - 0.4, weight: 0.3, wander: 0.6, waves: 2.4 }, bare: 0.2, rank: 'spiral', count: 13, crowd: 1.15, light: 0.7,
		outline: { widest: 0.45, base: 0.4, tip: 0.5, foot: 0.7, end: 0.7 }, angle: [ 1.15, 0.6 ], terminal: true, vary: 0.24, aged: 0, few: { count: 6, age: [ 0.28, 0.6 ] },
		member: { kind: 'shoot', length: 5.2, radius: [ 0.06, 0.018 ], surface: 'limb', tile: 0.5, sides: 7, steps: 16, bend: { arc: - 0.3, weight: 0.2, wander: 0.5, waves: 2 }, bare: 0.16, rank: 'spiral', count: 10, crowd: 1.1, light: 0.7, outline: { widest: 0.45, base: 0.45, tip: 0.5, foot: 0.75, end: 0.75 }, angle: [ 1.15, 0.6 ], member: CROOK_SPRAY, terminal: true, vary: 0.24, aged: 0 },
	},
};
const STEM = SCALE_TREE as Extract<PlantNumbers, { habit: 'trunk' }>, SCALES = STEM.surfaces.scales as Rind;
/** the colour of the stem, and of the roots that have grown together with it */
const PURPLE: Pick<Rind, 'ages' | 'gloss' | 'shine' | 'weather'> = {
	ages: [ [ 0.112, 0.046, 0.126 ], [ 0.086, 0.032, 0.099 ], [ 0.059, 0.0225, 0.068 ], [ 0.035, 0.0145, 0.039 ], [ 0.0165, 0.0085, 0.0165 ], [ 0.007, 0.0045, 0.0065 ] ],
	gloss: 0.62, shine: 0.24, weather: { damp: 0.5, algae: 0.14, lichen: 0.1 },
};
const TANGLE = ( GREAT_ROOTS as Extract<PlantNumbers, { habit: 'roots' }> ).roots[ 0 ];
export const JIANMU: PlantNumbers = {
	...STEM, name: 'jianmu', height: [ 152, 166 ], radius: [ 5, 3.1 ], sides: 420, fine: 13, tile: 0.8, cobbles: { small: 0.2, large: 0.78, share: 0.85, depth: 0.3 }, lumps: { height: 0.05, over: 2.6 }, flare: { by: 0.6, over: 7 }, swell: { by: 0.24, over: 5 }, lean: 0.03, hollow: 1, dress: undefined,
	roots: [ { ...TANGLE, count: [ 9, 9 ], from: [ 11, 25 ], hug: 0.85, out: [ 10, 21 ], run: [ 33, 60 ], radius: [ 2.5, 0.27 ], swing: 2.6, sway: 16, over: 14, forks: 1, part: 0.8, sides: 120, fine: 5, tile: 1.5, runs: 18, cords: { count: 9, depth: 0.2, run: 13, broken: 0.5 }, grown: { rise: 8.7, scaly: [ 7.6, 28 ], fine: 12, far: [ 1.2, 0.5 ] }, dress: undefined } ],
	rings: [ { kind: 'ring', count: [ 9, 9 ], even: true, member: CROOK, rise: [ 0.72, - 0.02 ], radius: [ 0.85, 2.4 ], drop: [ 0, 11 ], size: [ 0.88, 1.06 ], age: [ 0.3, 0.55 ], vary: 0.14 } ],
	surfaces: {
		scales: { ...SCALES, ...PURPLE },
		limb: { ...BARK, ages: [ [ 0.14, 0.055, 0.15 ], [ 0.115, 0.042, 0.122 ], [ 0.086, 0.032, 0.09 ], [ 0.056, 0.023, 0.056 ], [ 0.03, 0.015, 0.028 ], [ 0.013, 0.008, 0.012 ] ], gloss: 0.74, shine: 0.18, relief: 0.004 },
		root: { ...GREAT_ROOTS.surfaces.root as Rind, ...PURPLE, mottle: 0.45 },
		leaf: LEAVES, twig: { ...TWIG, ages: [ [ 0.07, 0.04, 0.065 ], [ 0.058, 0.03, 0.052 ], [ 0.045, 0.024, 0.038 ], [ 0.034, 0.02, 0.028 ], [ 0.024, 0.016, 0.019 ], [ 0.017, 0.012, 0.013 ] ] }, pollen: POLLEN,
		dusk: { ...petal( [ [ 0.03, 0.0085, 0.021 ], [ 0.02, 0.0055, 0.0145 ], [ 0.013, 0.004, 0.0095 ], [ 0.0095, 0.0036, 0.0065 ], [ 0.013, 0.006, 0.006 ], [ 0.02, 0.012, 0.009 ] ], [ 3.2, 0.7, 1.2 ], DUSK_OUTLINE, 1.55 ), gloss: 0.42, shine: 0.42 },
		column: { ...POLLEN, ages: [ [ 0.3, 0.12, 0.1 ], [ 0.26, 0.09, 0.08 ], [ 0.2, 0.06, 0.06 ], [ 0.13, 0.04, 0.04 ], [ 0.07, 0.03, 0.03 ], [ 0.03, 0.018, 0.018 ] ] },
		gold: { kind: 'rind', ages: [ [ 0.62, 0.44, 0.05 ], [ 0.6, 0.38, 0.032 ], [ 0.54, 0.3, 0.022 ], [ 0.42, 0.19, 0.02 ], [ 0.22, 0.09, 0.02 ], [ 0.09, 0.045, 0.02 ] ], gloss: 0.3, shine: 0.5, paint: { fibres: 10, long: 1.4, rough: 0.25, pits: 0.6, size: 256 }, relief: 0.00025, mottle: 0.3, flesh: { share: 0.45, deep: 0.006, tint: [ 1, 0.66, 0.2 ] } },
	},
};

// ---- ruomu: "a red tree with green leaves and red flowers, its name the ruomu"; elsewhere its flowers light the ground under it. The umbrella tree, red in its bark, under a flame tree's flowers (Delonix regia), which shine by night
const FLAME_OUTLINE = { widest: 0.76, base: 1.5, tip: 0.3, foot: 0.13 };
const FLAME: Shoot = stalk( {
	length: 0.05, radius: [ 0.0013, 0.0016 ], surface: 'twig', sides: 4, steps: 4, bend: { arc: 0.4, wander: 0.2 }, vary: 0.2,
	terminal: { kind: 'cluster', rings: [
		{ kind: 'ring', count: [ 5, 5 ], even: true, member: { kind: 'blade', surface: 'flame', length: 0.062, width: 0.05, outline: FLAME_OUTLINE, rows: 10, columns: 6, bend: { arc: 0.75, limp: 0.3, wander: 0.08, twist: 0.4 }, fold: 0.08, cup: 0.2, wave: { count: 2, height: 0.12 }, ages: { tip: 0.5, from: 0.3 }, vary: 0.14 }, rise: [ 0.7, 0.45 ], radius: [ 0.003, 0.003 ], size: [ 1, 1 ], age: [ 0, 0.24 ], vary: 0.16 },
		stamens( [ 10, 10 ], 0.052, [ 1.3, 0.75 ], 'flame-thread' ),
	] },
} );
const FLAMES: Shoot = { kind: 'shoot', length: 0.15, radius: [ 0.0032, 0.0018 ], surface: 'twig', sides: 5, steps: 7, bend: { arc: - 0.3, wander: 0.2 }, bare: 0.18, rank: 'spiral', count: 8, crowd: 1.1, outline: { widest: 0.3, base: 0.4, tip: 0.4, foot: 1, end: 0.6 }, angle: [ 1.15, 0.4 ], member: FLAME, terminal: true, vary: 0.2, missing: 0.06, aged: - 0.2 };
export const RUOMU: PlantNumbers = {
	...ROOFED, name: 'ruomu',
	spray: { ...ROOFED.spray, variants: 12, shoot: { ...ROOFED.spray.shoot, terminal: { kind: 'cluster', rings: [ { kind: 'ring', count: [ 0, 1 ], member: FLAMES, rise: [ 1.5, 1.4 ], radius: [ 0, 0 ], size: [ 1, 1 ], age: [ 0.1, 0.4 ], vary: 0.2 }, { kind: 'ring', count: [ 1, 2 ], member: ROOFED.spray.shoot.member as Shoot, rise: [ 1.1, 0.5 ], radius: [ 0, 0.002 ], size: [ 0.8, 0.6 ], age: [ 0.1, 0.3 ], vary: 0.2 } ] } } },
	surfaces: {
		...ROOFED.surfaces, pollen: POLLEN,
		twig: { ...TWIG, ages: [ [ 0.13, 0.05, 0.024 ], [ 0.11, 0.036, 0.02 ], [ 0.085, 0.027, 0.017 ], [ 0.062, 0.021, 0.014 ], [ 0.04, 0.016, 0.012 ], [ 0.02, 0.011, 0.009 ] ] },
		bark: { ...ROOFED.surfaces.bark as Rind, ages: [ [ 0.23, 0.072, 0.036 ], [ 0.21, 0.058, 0.03 ], [ 0.175, 0.045, 0.025 ], [ 0.125, 0.033, 0.02 ], [ 0.066, 0.022, 0.015 ], [ 0.03, 0.013, 0.01 ] ], weather: { damp: 0.45, algae: 0.25, lichen: 0.3 } },
		flame: { ...petal( [ [ 0.55, 0.085, 0.012 ], [ 0.52, 0.045, 0.01 ], [ 0.46, 0.022, 0.0095 ], [ 0.33, 0.012, 0.01 ], [ 0.15, 0.01, 0.011 ], [ 0.07, 0.018, 0.013 ] ], [ 1.2, 0.9, 0.7 ], FLAME_OUTLINE, 1.24 ), glow: { colour: [ [ 1, 0.135, 0.035 ], [ 0.62, 0.046, 0.014 ], [ 0.26, 0.013, 0.006 ], [ 0.11, 0.005, 0.003 ], [ 0.03, 0.001, 0.001 ], [ 0, 0, 0 ] ], strength: 0.0092, all: 1, veins: - 0.5, inside: 0.35 } },
		'flame-thread': { ...POLLEN, ages: [ [ 0.6, 0.16, 0.03 ], [ 0.56, 0.1, 0.022 ], [ 0.48, 0.05, 0.018 ], [ 0.34, 0.025, 0.015 ], [ 0.16, 0.018, 0.014 ], [ 0.07, 0.018, 0.013 ] ], gloss: 0.5, shine: 0.3, glow: { colour: [ 1, 0.36, 0.1 ], strength: 0.0085, all: 1 } },
	},
};

// ---- the sanzhu, the tree of three pearls: "it is a tree like a cypress, and all its leaves are pearls". The tiered pine, and in the place of its needles clear pale berries (a mistletoe's, Viscum album) crowded round each twig
const PEARL: Turned = { kind: 'turned', surface: 'pearl', length: 0.0205, radius: 0.0103, section: [ [ 0, 0.2 ], [ 0.09, 0.6 ], [ 0.27, 0.92 ], [ 0.5, 1 ], [ 0.74, 0.87 ], [ 0.92, 0.52 ], [ 1, 0 ] ], rows: 2, sides: 16, vary: 0.42 };
const PEARLS: Shoot = { ...PINE.spray.shoot.member as Shoot, length: 0.2, count: 34, crowd: 1.1, outline: { widest: 0.4, base: 0.35, tip: 0.35, foot: 0.75, end: 0.5 }, angle: [ 1.35, 0.5 ], member: PEARL, vary: 0.3, aged: - 0.4 };
export const SANZHU: PlantNumbers = {
	...PINE, name: 'sanzhu', spray: { ...PINE.spray, shoot: { ...PINE.spray.shoot, count: 15, member: PEARLS } },
	surfaces: {
		...PINE.surfaces,
		pearl: {
			kind: 'rind', ages: [ [ 0.13, 0.26, 0.07 ], [ 0.25, 0.36, 0.17 ], [ 0.4, 0.44, 0.31 ], [ 0.46, 0.41, 0.3 ], [ 0.3, 0.2, 0.11 ], [ 0.13, 0.085, 0.05 ] ],
			gloss: 0.1, shine: 0.55, paint: { fibres: 8, long: 1.4, rough: 0.15, pits: 0.25, size: 128 }, relief: 0.00006, mottle: 0.14, flesh: { share: 0.95, deep: 0.01, tint: [ 1, 0.92, 0.66 ] }, film: [ 300, 420 ],
		},
	},
};

// ---- migu: "it is like the paper mulberry, with black lines in its bark, and its flowers light all four sides". The little fig, their kin, with a paper mulberry's leaves (Broussonetia papyrifera) and its round heads of long threads, which shine
const MULBERRY_OUTLINE = { widest: 0.34, base: 0.3, tip: 1.1, foot: 0.3 };
const FIG_SIDE = FIG.spray.shoot.member as Shoot, FIG_LEAF = FIG_SIDE.member as Blade;
const LANTERN_HEAD: Shoot = stalk( {
	length: 0.034, radius: [ 0.0012, 0.0014 ], surface: 'twig', sides: 5, steps: 5, bend: { arc: 0.3, weight: 0.6, wander: 0.2 }, vary: 0.3,
	terminal: {
		kind: 'turned', surface: 'head', length: 0.021, radius: 0.0105, section: [ [ 0, 0.2 ], [ 0.1, 0.6 ], [ 0.28, 0.92 ], [ 0.5, 1 ], [ 0.74, 0.86 ], [ 0.92, 0.5 ], [ 1, 0 ] ], rows: 2, sides: 12, vary: 0.2,
		bears: [ { member: { kind: 'blade', surface: 'thread', length: 0.031, width: 0.0009, outline: { widest: 0.3, base: 0.3, tip: 0.6, foot: 0.7 }, rows: 4, columns: 2, bend: { arc: 0.5, wander: 0.2, twist: 0.6 }, ages: { tip: 0.4 }, vary: 0.24 }, count: 120, from: 0.6, to: 5.9, angle: [ - 0.4, 0.7 ], vary: 0.3 } ],
	},
} );
const MULBERRY_SIDE: Shoot = {
	...FIG_SIDE, count: 5, terminal: { kind: 'cluster', rings: [ { kind: 'ring', count: [ 0, 1 ], member: LANTERN_HEAD, rise: [ 1.3, 0.9 ], radius: [ 0, 0 ], size: [ 1, 1 ], age: [ 0.1, 0.4 ], vary: 0.24 } ] },
	member: {
		...FIG_LEAF, length: 0.118, width: 0.09, outline: MULBERRY_OUTLINE, rows: 40, columns: 10, lean: - 0.4, bend: { arc: 0.3, weight: 1.1, limp: 0.1, wander: 0.06 }, fold: 0.16, cup: - 0.3, pucker: { count: 5, height: 0.05, climb: 0.9 }, margin: { kind: 'teeth', count: 19, depth: 0.07, uneven: 0.4 }, stalk: { length: 0.04, radius: 0.0011, surface: 'twig' },
	},
};
export const MIGU: PlantNumbers = {
	...FIG, name: 'migu', spray: { ...FIG.spray, shoot: { ...FIG.spray.shoot, member: MULBERRY_SIDE }, share: 0.5 },
	surfaces: {
		...FIG.surfaces,
		leaf: { ...LEAVES, gloss: 0.72, shine: 0.1, paint: { ...LEAVES.paint, outline: MULBERRY_OUTLINE, aspect: 1.31, pairs: 6, climb: 0.7, net: 34, quilt: 1 }, relief: 0.0008 },
		bark: { ...BARK, ages: [ [ 0.24, 0.215, 0.165 ], [ 0.23, 0.2, 0.15 ], [ 0.2, 0.17, 0.125 ], [ 0.15, 0.125, 0.09 ], [ 0.075, 0.062, 0.046 ], [ 0.028, 0.024, 0.02 ] ], paint: { fibres: 22, long: 8, rough: 0.3, pits: 0.5, lines: { count: 11, strength: 1 }, size: 1024 }, relief: 0.003, mottle: 0.35, weather: { damp: 0.45, algae: 0.3, lichen: 0.3 } },
		head: { ...POLLEN, ages: [ [ 0.42, 0.44, 0.16 ], [ 0.5, 0.42, 0.14 ], [ 0.52, 0.36, 0.1 ], [ 0.42, 0.24, 0.07 ], [ 0.22, 0.12, 0.05 ], [ 0.1, 0.06, 0.03 ] ], glow: { colour: [ 1, 0.62, 0.25 ], strength: 0.026, all: 1 } },
		thread: { kind: 'sheet', ages: [ [ 0.62, 0.55, 0.36 ], [ 0.6, 0.5, 0.33 ], [ 0.56, 0.42, 0.28 ], [ 0.48, 0.3, 0.22 ], [ 0.27, 0.15, 0.1 ], [ 0.12, 0.07, 0.05 ] ], through: [ 1.05, 1, 0.9 ], share: 0.5, gloss: 0.5, shine: 0.3, matt: 0.6, pale: 1, paint: { veins: 'parallel', outline: { widest: 0.3, base: 0.3, tip: 0.6, foot: 0.7 }, aspect: 34, pairs: 1, size: 32 }, relief: 0, mottle: 0.05, vein: [ 1, 1, 1 ], glow: { colour: [ [ 1, 0.78, 0.44 ], [ 1, 0.74, 0.4 ], [ 0.86, 0.58, 0.28 ], [ 0.5, 0.29, 0.12 ], [ 0.12, 0.06, 0.02 ], [ 0, 0, 0 ] ], strength: 0.021, all: 1 } },
	},
};

// ---- shatang: "it is like the crab apple, with yellow flowers and red fruit that tastes of plums and has no stone". The round-crowned tree of simple leaves, no higher than a house, in flower and fruit at once
const CRAB_OUTLINE = { widest: 0.62, base: 0.8, tip: 0.36, foot: 0.16 }, CRAB_LEAF_OUTLINE = { widest: 0.46, base: 0.6, tip: 0.9 };
const CRAB_FLOWER: Shoot = stalk( {
	length: 0.034, radius: [ 0.0009, 0.0012 ], surface: 'twig', sides: 4, steps: 5, bend: { arc: 0.3, weight: 0.5, wander: 0.2 }, vary: 0.24,
	terminal: { kind: 'cluster', rings: [
		{ kind: 'ring', count: [ 5, 6 ], even: true, member: { kind: 'blade', surface: 'yellow', length: 0.027, width: 0.0215, outline: CRAB_OUTLINE, rows: 8, columns: 6, bend: { arc: 0.25, wander: 0.06, twist: 0.2 }, fold: 0.06, cup: 0.5, wave: { count: 1.5, height: 0.05 }, vary: 0.14 }, rise: [ 0.6, 0.4 ], radius: [ 0.002, 0.002 ], size: [ 1, 1 ], age: [ 0.04, 0.36 ], vary: 0.14 },
		stamens( [ 14, 20 ], 0.0125, [ 1.4, 0.6 ], 'thread' ),
	] },
} );
const CRAB_SIDE: Shoot = {
	...SIDE, length: 0.15, member: { ...LEAF, length: 0.088, width: 0.044, outline: CRAB_LEAF_OUTLINE, rows: 22, columns: 6, bend: { arc: 0.35, weight: 0.6, limp: 0.3 }, margin: { kind: 'teeth', count: 16, depth: 0.045, uneven: 0.3 } },
	terminal: { kind: 'cluster', rings: [
		{ kind: 'ring', count: [ 0, 6 ], member: CRAB_FLOWER, rise: [ 1.3, 0.3 ], radius: [ 0, 0.002 ], size: [ 1, 1 ], age: [ 0.1, 0.4 ], vary: 0.24 },
		{ kind: 'ring', count: [ 0, 2 ], member: fruit( 'plum', 0.043, 0.0215, 0.032 ), rise: [ 0.7, 0 ], radius: [ 0.002, 0.003 ], size: [ 1.08, 0.85 ], age: [ 0.24, 0.62 ], vary: 0.24 },
	] },
};
export const SHATANG: PlantNumbers = {
	...LAUREL, name: 'shatang', height: 5.8, fork: 1.25, stems: 2, apart: 0.42,
	limbs: { count: 4, angle: [ 0.45, 1.25 ], bare: 0.75, every: [ 0.78, 0.5 ], side: 0.42, fork: 0.9, turn: 0.42, orders: 2, rise: 0.08 },
	crown: { radius: 3.2, depth: 3.9, lobes: 22, lobe: [ 0.15, 0.24 ], flat: 0.62, uneven: 0.7 }, light: 150, step: 0.085, keep: 0.38, waver: 0.55, rise: 0.02, twig: 0.005, pipe: 1.95,
	flare: { by: 0.7, over: 0.26, roots: 5 }, relief: { across: 22, depth: 0.006, run: 0.24, broken: 0.8, fine: 0.008 },
	dress: ( LAUREL.dress ?? [] ).map( ( d ): Dress => ( { ...d, per: 1100, girth: 0.07 } ) ),
	spray: { shoot: { ...FIG.spray.shoot, length: 0.3, member: CRAB_SIDE }, variants: 12, size: [ 0.7, 1.1 ], below: 0.016, share: 0.7, per: 1, out: 0.6, sky: 0.9, age: [ 0.32, 0.6 ] }, shade: 18,
	surfaces: {
		leaf: { ...LEAVES, gloss: 0.5, shine: 0.25, paint: { ...LEAVES.paint, outline: CRAB_LEAF_OUTLINE, aspect: 2, pairs: 7 } }, twig: TWIG, ...MOSSES, pollen: POLLEN,
		bark: { ...BARK, ages: [ [ 0.115, 0.094, 0.072 ], [ 0.11, 0.087, 0.066 ], [ 0.098, 0.075, 0.056 ], [ 0.074, 0.056, 0.042 ], [ 0.042, 0.033, 0.026 ], [ 0.02, 0.016, 0.013 ] ] },
		yellow: petal( [ [ 0.62, 0.46, 0.045 ], [ 0.6, 0.41, 0.03 ], [ 0.56, 0.35, 0.026 ], [ 0.44, 0.24, 0.028 ], [ 0.24, 0.12, 0.028 ], [ 0.11, 0.06, 0.025 ] ], [ 1.05, 1, 0.5 ], CRAB_OUTLINE, 1.26 ),
		thread: { ...POLLEN, ages: [ [ 0.6, 0.52, 0.2 ], [ 0.56, 0.46, 0.15 ], [ 0.5, 0.36, 0.1 ], [ 0.36, 0.22, 0.07 ], [ 0.2, 0.12, 0.05 ], [ 0.09, 0.06, 0.03 ] ], gloss: 0.5, shine: 0.3 },
		// red under a bloom that a finger would wipe off
		plum: { kind: 'rind', ages: [ [ 0.42, 0.2, 0.035 ], [ 0.42, 0.07, 0.022 ], [ 0.33, 0.022, 0.018 ], [ 0.2, 0.013, 0.019 ], [ 0.09, 0.013, 0.02 ], [ 0.045, 0.018, 0.02 ] ], gloss: 0.26, shine: 0.55, paint: { fibres: 12, long: 2, rough: 0.2, pits: 0.5, size: 256 }, relief: 0.0001, mottle: 0.4, flesh: { share: 0.3, deep: 0.004, tint: [ 1, 0.3, 0.2 ] } },
	},
};

// ---- zhuyu: "it is like the chive, with blue-green flowers; who eats it is not hungry". The flowering sward, its leaves flat straps, its flowers a chive's round heads (Allium tuberosum)
const CHIVE_OUTLINE = { widest: 0.4, base: 0.3, tip: 0.42, foot: 0.8, end: 0.1 };
const [ TALL, LOW, , DEAD ] = ( VIOLET_GRASS as Extract<PlantNumbers, { habit: 'patch' }> ).kinds, GRASS = ( TALL.member as Ring ).member as Blade;
const CHIVE: Blade = { ...GRASS, length: 0.235, width: 0.0078, outline: CHIVE_OUTLINE, rows: 20, columns: 4, bend: { arc: 0.4, weight: 0.42, limp: 1.3, wander: 0.05, waves: 1.1, twist: 0.7 }, fold: 0.07, cup: 0.08, wave: undefined, crumple: undefined, thick: 0.0012, ages: { tip: 0.5, edge: 0.03, from: 0.94 }, vary: 0.24 };
const STAR_OUTLINE = { widest: 0.5, base: 0.7, tip: 0.7, foot: 0.3 };
const STAR: Shoot = {
	kind: 'shoot', length: 0.017, radius: [ 0.0004, 0.0006 ], surface: 'stalk', sides: 4, steps: 4, bend: { arc: 0.2, wander: 0.1 }, bare: 0.95, rank: 'spiral', count: 6, crowd: 1, outline: { widest: 0.5, base: 0.2, tip: 0.2, foot: 0.95, end: 0.95 }, angle: [ 0.95, 0.8 ],
	member: { kind: 'blade', surface: 'petal', length: 0.0078, width: 0.0034, outline: STAR_OUTLINE, rows: 5, columns: 4, bend: { arc: 0.3 }, fold: 0.16, cup: 0.2, vary: 0.16 }, vary: 0.2,
};
const CHIVE_HEAD: Shoot = stalk( { length: 0.31, radius: [ 0.0016, 0.0011 ], surface: 'stalk', sides: 6, steps: 16, bend: { arc: 0.16, wander: 0.06 }, terminal: { kind: 'ring', count: [ 20, 34 ], member: STAR, rise: [ 1.5, - 0.1 ], open: 0.8, radius: [ 0, 0.0012 ], size: [ 1, 0.9 ], age: [ 0.1, 0.5 ], vary: 0.2 }, vary: 0.2 } );
export const ZHUYU: PlantNumbers = {
	...VIOLET_GRASS as Extract<PlantNumbers, { habit: 'patch' }>, name: 'zhuyu',
	kinds: [
		{ ...TALL, density: 330, member: { ...TALL.member as Ring, count: [ 5, 9 ], member: CHIVE } }, { ...LOW, density: 200, member: { ...LOW.member as Ring, member: CHIVE } },
		{ density: 34, member: CHIVE_HEAD, slant: 0.14, size: [ 0.72, 1.15 ], age: [ 0.2, 0.6 ], lightness: [ 0.85, 1.15 ], warmth: [ - 0.3, 0.3 ], stands: { over: 0.16, share: 0.66 } }, { ...DEAD, density: 420 },
	],
	surfaces: {
		blade: { ...VIOLET_GRASS.surfaces.blade as Sheet, ages: [ [ 0.075, 0.19, 0.045 ], [ 0.044, 0.135, 0.034 ], [ 0.026, 0.088, 0.024 ], [ 0.07, 0.085, 0.022 ], [ 0.14, 0.085, 0.036 ], [ 0.13, 0.08, 0.05 ] ], gloss: 0.4, shine: 0.45, paint: { veins: 'parallel', outline: CHIVE_OUTLINE, aspect: 30, pairs: 6, midrib: 0.08, size: 512, tiles: 4 } }, stalk: { ...STALK, ages: [ [ 0.13, 0.24, 0.06 ], [ 0.09, 0.19, 0.05 ], [ 0.07, 0.145, 0.04 ], [ 0.1, 0.1, 0.035 ], [ 0.09, 0.06, 0.03 ], [ 0.05, 0.035, 0.02 ] ] },
		petal: { ...VIOLET_GRASS.surfaces.petal as Sheet, ages: [ [ 0.2, 0.42, 0.44 ], [ 0.12, 0.34, 0.43 ], [ 0.075, 0.25, 0.37 ], [ 0.07, 0.17, 0.25 ], [ 0.1, 0.1, 0.11 ], [ 0.085, 0.062, 0.05 ] ], through: [ 0.85, 1.05, 1.05 ], paint: { veins: 'parallel', outline: STAR_OUTLINE, aspect: 2.3, pairs: 3, midrib: 0.12, size: 64 }, vein: [ 0.55, 0.75, 0.9 ] },
	},
};

// ---- jiarong: "it stands over a fathom high, with red leaves and yellow flowers, and flowers without fruit". The dark blades, twice as high and red, and out of their middle a spike of yellow flowers (Eremurus)
const BLADES = DARK_BLADES as Extract<PlantNumbers, { habit: 'clump' }>, [ STANDING, FALLING ] = BLADES.rings, RED = STANDING.member as Blade, DRY = FALLING.member as Blade;
const CANDLE_OUTLINE = { widest: 0.52, base: 0.6, tip: 0.6, foot: 0.3 };
const CANDLE: Shoot = stalk( {
	length: 0.052, radius: [ 0.0013, 0.0016 ], surface: 'candle', sides: 4, steps: 5, bend: { arc: - 0.5, wander: 0.12 }, vary: 0.18,
	terminal: { kind: 'cluster', rings: [
		{ kind: 'ring', count: [ 6, 6 ], even: true, member: { kind: 'blade', surface: 'yellow', length: 0.036, width: 0.0145, outline: CANDLE_OUTLINE, rows: 7, columns: 4, bend: { arc: 0.7, wander: 0.06 }, fold: 0.16, cup: 0.2, vary: 0.14 }, rise: [ 0.75, 0.55 ], radius: [ 0.0014, 0.0014 ], size: [ 1, 1 ], age: [ 0.06, 0.4 ], vary: 0.14 },
		stamens( [ 6, 6 ], 0.042, [ 1.25, 0.95 ], 'candle' ),
	] },
} );
const SPIKE: Shoot = {
	kind: 'shoot', length: 2.95, radius: [ 0.019, 0.0042 ], surface: 'candle', tile: 0.12, sides: 14, steps: 70, bend: { arc: 0.1, wander: 0.05, waves: 1.6 }, bare: 0.5, rank: 'spiral', count: 290, crowd: 1, outline: { widest: 0.2, base: 0.3, tip: 0.8, foot: 0.92, end: 0.12 }, angle: [ 1.35, 0.3 ], member: CANDLE, vary: 0.12, aged: - 0.4,
};
export const JIARONG: PlantNumbers = {
	...BLADES, name: 'jiarong', crowns: [ 1, 2 ], spread: 0.34, vary: 0.12,
	rings: [
		{ ...STANDING, count: [ 24, 32 ], member: { ...RED, length: 2, width: 0.102, bend: { arc: 0.62, weight: 0.5, limp: 1.2, wander: 0.06, waves: 1.3, twist: 0.75 }, wave: { count: 2.8, height: 0.06 } }, rise: [ 1.55, 0.7 ], warmth: [ - 0.5, 0.6 ] }, { ...FALLING, count: [ 4, 7 ], member: { ...DRY, length: 1.7, width: 0.085 } },
		{ kind: 'ring', count: [ 1, 1 ], member: SPIKE, rise: [ 1.54, 1.44 ], radius: [ 0.01, 0.04 ], size: [ 1.06, 0.88 ], age: [ 0.3, 0.44 ], vary: 0.16 },
	],
	surfaces: {
		dark: { ...BLADES.surfaces.dark as Sheet, ages: [ [ 0.155, 0.022, 0.017 ], [ 0.088, 0.0095, 0.0115 ], [ 0.044, 0.0072, 0.0105 ], [ 0.16, 0.03, 0.023 ], [ 0.31, 0.12, 0.066 ], [ 0.18, 0.11, 0.07 ] ], through: [ 2.4, 0.9, 0.8 ], share: 0.15, gloss: 0.42, shine: 0.32, paint: { ...( BLADES.surfaces.dark as Sheet ).paint, streaks: 0.8, spots: 8 }, mottle: 0.4, vein: [ 1.7, 1.5, 1.3 ] }, pollen: POLLEN,
		candle: { ...STALK, ages: [ [ 0.38, 0.34, 0.06 ], [ 0.3, 0.27, 0.05 ], [ 0.2, 0.19, 0.045 ], [ 0.19, 0.125, 0.04 ], [ 0.12, 0.07, 0.03 ], [ 0.06, 0.04, 0.02 ] ] },
		yellow: petal( [ [ 0.64, 0.5, 0.05 ], [ 0.62, 0.44, 0.032 ], [ 0.58, 0.36, 0.025 ], [ 0.46, 0.24, 0.026 ], [ 0.27, 0.13, 0.03 ], [ 0.12, 0.07, 0.028 ] ], [ 1.05, 1, 0.5 ], CANDLE_OUTLINE, 2.5 ),
	},
};

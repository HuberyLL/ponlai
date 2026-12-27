// What lives on the trees beside the lianas and the nest ferns: a limb deep in moss and little ferns,
// a vine under long hanging leaves, great straps from one point, and an old liana wound of many stems.
import type { Blade, Dress, PlantNumbers, Rind, Ring, Sheet, Shoot } from '../../../packages/render/plants.ts';
import { PINNA } from './Fern.ts';
import { CREEPING_LEAF, CUSHION_MOSS, FEATHER_BANK, MOSS_STEM } from './Ground.ts';
import { CANOPY_TREE } from './Trees.ts';
import { CREEPER, HANGING_MOSS, PERCH_SURFACES, RIBBON, ROOTLET, TUFT, VINE } from './Vines.ts';
import { ROUND_LEAF } from './Ground.ts';

const MOSSES = { moss: CUSHION_MOSS.surfaces.moss, 'moss-stem': CUSHION_MOSS.surfaces[ 'moss-stem' ] }, STALK = ROUND_LEAF.surfaces.stalk as Rind;

// ---- the mossy limb: 10 to 20 cm of wood in twice as much moss, small ferns along its top, beards under it
const POLYPOD_OUTLINE = { widest: 0.3, base: 0.35, tip: 0.6, foot: 0.7 };
export const POLYPOD: Shoot = {
	kind: 'shoot', length: 0.24, radius: [ 0.0014, 0.0005 ], surface: 'stalk', sides: 5, steps: 22, bend: { arc: 0.5, weight: 0.9, limp: 0.5, wander: 0.07 }, bare: 0.2, rank: 'alternate', count: 34, crowd: 1.1,
	outline: { widest: 0.3, base: 0.5, tip: 0.7, foot: 0.6, end: 0.2 }, narrow: 0.3, angle: [ 1.35, 1 ], lift: 0.05, tilt: 0.1, terminal: true, vary: 0.2, missing: 0.03, harm: 0.7, unrest: 0.12, aged: - 0.12,
	member: { kind: 'blade', surface: 'polypod', length: 0.036, width: 0.0088, outline: POLYPOD_OUTLINE, rows: 14, columns: 4, bend: { arc: 0.25, sweep: 0.2, weight: 0.2 }, fold: 0.08, cup: - 0.25, margin: { kind: 'round', count: 6, depth: 0.1, uneven: 0.4 }, ages: { tip: 0.06 }, vary: 0.2 },
};
/** a beard of moss: thin branched strands of 6 to 20 cm */
export const BEARD: Shoot = {
	...HANGING_MOSS, length: 0.13, radius: [ 0.0005, 0.0002 ], steps: 16, bend: { weight: 2.8, limp: - 0.4, wander: 0.3, waves: 2 }, bare: 0.06, rank: 'spiral', count: 22, crowd: 1, outline: { widest: 0.3, base: 0.4, tip: 0.5, foot: 0.6, end: 0.4 }, angle: [ 0.8, 0.5 ], vary: 0.4,
	member: { ...MOSS_STEM, length: 0.014, count: 12, steps: 3, bend: { weight: 0.8, wander: 0.2 } },
};
/** strands set all round with small leaves, that hang under a limb (Huperzia, Lepidium moss) */
const STRAND: Shoot = {
	kind: 'shoot', length: 0.36, radius: [ 0.0011, 0.0006 ], surface: 'stalk', sides: 4, steps: 22, bend: { weight: 3.2, limp: - 0.5, wander: 0.14, waves: 2 }, bare: 0.02, rank: 'spiral', count: 72, crowd: 1, outline: { widest: 0.3, base: 0.3, tip: 0.35, foot: 0.7, end: 0.4 }, angle: [ 0.9, 0.55 ], vary: 0.35, aged: - 0.16,
	member: { kind: 'blade', surface: 'ribbon', length: 0.016, width: 0.0046, outline: { widest: 0.35, base: 0.5, tip: 0.8, foot: 0.4 }, rows: 4, columns: 2, bend: { arc: 0.5, weight: 0.4 }, vary: 0.3 },
};
export const FEATHER = FEATHER_BANK.habit === 'patch' ? FEATHER_BANK.kinds[ 0 ].member as Shoot : MOSS_STEM;
const LIMB_DRESS: Dress[] = [
	{ member: MOSS_STEM, repeat: 30, per: 9000, girth: 0.08, slant: [ - 0.7, 0.7 ], top: 0.3, size: [ 1, 3.4 ], age: [ 0.15, 0.82 ], lightness: [ 0.7, 1.25 ], warmth: [ 0, 1.3 ], stands: { over: 0.25, share: 0.84 } },
	{ member: FEATHER, repeat: 20, per: 2100, girth: 0.08, slant: [ - 0.8, 0.8 ], top: 0.15, size: [ 0.9, 2.6 ], age: [ 0.25, 0.86 ], lightness: [ 0.75, 1.25 ], warmth: [ 0.1, 1.4 ], stands: { over: 0.22, share: 0.62 } },
	{ member: STRAND, repeat: 12, per: 60, girth: 0.08, slant: [ - 0.5, 0.5 ], size: [ 0.4, 1.25 ], age: [ 0.4, 0.68 ], lightness: [ 0.7, 1.05 ], side: { toward: Math.PI, hold: 0.45 }, stands: { over: 0.3, share: 0.62 } },
	{ member: BEARD, repeat: 14, per: 420, girth: 0.08, slant: [ - 0.5, 0.5 ], size: [ 0.6, 2.5 ], age: [ 0.3, 0.8 ], lightness: [ 0.7, 1.15 ], warmth: [ 0, 0.9 ], side: { toward: Math.PI, hold: 0.45 }, stands: { over: 0.4, share: 0.72 } },
	{ member: { kind: 'ring', count: [ 4, 8 ], member: POLYPOD, rise: [ 1.3, - 0.1 ], radius: [ 0.004, 0.02 ], size: [ 0.55, 1.15 ], age: [ 0.24, 0.66 ], weight: [ 0.6, 1.8 ], vary: 0.4 }, repeat: 8, per: 13, slant: [ - 0.4, 0.4 ], sky: 0.5, top: 0.9, size: [ 0.5, 1.3 ], age: [ 0, 1 ], stands: { over: 0.45, share: 0.72 } },
	{ member: { kind: 'ring', count: [ 2, 4 ], member: { ...POLYPOD, bend: { arc: 0.4, weight: 2.6, limp: - 0.2, wander: 0.08 } }, rise: [ 0.2, - 0.9 ], radius: [ 0.004, 0.02 ], size: [ 0.7, 1.5 ], age: [ 0.4, 0.9 ], vary: 0.4 }, repeat: 6, per: 5, slant: [ - 0.4, 0.4 ], side: { toward: Math.PI, hold: 0.4 }, size: [ 0.6, 1.3 ], age: [ 0, 1 ] },
	{ member: TUFT, repeat: 6, per: 2.4, slant: [ - 0.4, 0.4 ], top: 0.6, size: [ 0.7, 1.7 ], age: [ 0, 1 ] },
	{ member: CREEPER, repeat: 8, per: 9, slant: [ - 0.3, 0.8 ], size: [ 0.4, 1 ], age: [ 0.3, 0.66 ], stands: { over: 0.5, share: 0.4 } },
	{ member: ROOTLET, repeat: 8, per: 12, slant: [ - 0.4, 0.4 ], side: { toward: Math.PI, hold: 0.5 }, size: [ 0.4, 2 ], age: [ 0.7, 1 ] },
];
export const MOSSY_LIMB: PlantNumbers = {
	name: 'mossy-limb', habit: 'hanging', height: 1.7,
	ropes: [ { count: [ 1, 1 ], spread: 0, fall: [ 1, 1 ], swing: 0.12, path: [ [ - 1.9, 1.3, 0.1 ], [ - 0.9, 1.52, 0 ], [ 0.1, 1.5, 0.06 ], [ 1, 1.66, - 0.02 ], [ 1.9, 1.62, 0.1 ] ], rope: { strands: [ 1, 1 ], radius: [ 0.085, 0.12 ], turns: 0, loose: 0, surface: 'bark', age: [ 0.6, 0.9 ], sides: 48, knots: 0.35, tile: 0.35, fine: 60, cords: { count: 9, depth: 0.08, run: 0.4, broken: 0.6 }, dress: LIMB_DRESS } } ],
	surfaces: { bark: CANOPY_TREE.surfaces.bark, polypod: { ...PINNA, ages: [ [ 0.24, 0.33, 0.07 ], [ 0.14, 0.225, 0.05 ], [ 0.07, 0.135, 0.035 ], [ 0.2, 0.17, 0.035 ], [ 0.24, 0.13, 0.05 ], [ 0.11, 0.065, 0.034 ] ], paint: { ...PINNA.paint, outline: POLYPOD_OUTLINE, aspect: 4.1, pairs: 11 } }, vine: VINE, herb: ROUND_LEAF.surfaces.herb, stalk: STALK, creeper: CREEPING_LEAF.surfaces.creeper, ...MOSSES, ...PERCH_SURFACES },
};

// ---- the leaf-hung stems (Philodendron on young trunks, Dracaena): stems of 6 to 12 cm, all the way up them bunches of three to seven lance leaves of 30 to 50 cm that fold and hang
const LANCE_OUTLINE = { widest: 0.3, base: 0.6, tip: 1.3 };
const LANCE: Blade = {
	kind: 'blade', surface: 'lance', length: 0.47, width: 0.07, outline: LANCE_OUTLINE, rows: 44, columns: 10,
	bend: { arc: 0.3, weight: 2.5, limp: - 0.3, wander: 0.05, twist: 0.4 }, fold: 0.5, cup: - 0.35, wave: { count: 1.5, height: 0.07 }, ages: { tip: 0.4, edge: 0.05, from: 0.78 }, torn: { count: 0.2, depth: 0.6 }, stalk: { length: 0.06, radius: 0.003, surface: 'stalk' }, rib: { radius: 0.0028, surface: 'stalk' }, tiles: 4, vary: 0.28,
};
const BUNCH: Ring = { kind: 'ring', count: [ 3, 7 ], member: LANCE, rise: [ 1.15, 0.1 ], radius: [ 0.002, 0.012 ], size: [ 0.55, 1.1 ], age: [ 0.2, 0.62 ], weight: [ 0.6, 1.2 ], lightness: [ 1.1, 0.9 ], vary: 0.55 };
const STEM_DRESS: Dress[] = [
	{ member: BUNCH, per: 4.6, slant: [ 0.1, 0.9 ], size: [ 0.65, 1.1 ], age: [ 0, 1 ], lightness: [ 0.85, 1.15 ], warmth: [ - 0.4, 0.5 ] },
	{ member: MOSS_STEM, repeat: 24, per: 2100, girth: 0.05, slant: [ - 0.4, 0.9 ], size: [ 0.6, 1.7 ], age: [ 0.25, 0.75 ], warmth: [ 0, 0.7 ], stands: { over: 0.35, share: 0.52 } },
	{ member: HANGING_MOSS, repeat: 10, per: 60, girth: 0.05, slant: [ 0.2, 1.1 ], size: [ 0.6, 2 ], age: [ 0.35, 0.8 ], stands: { over: 0.35, share: 0.5 } },
	{ member: ROOTLET, repeat: 8, per: 5, slant: [ - 0.4, 1 ], size: [ 0.3, 1.5 ], age: [ 0.7, 1 ] },
	{ member: TUFT, repeat: 6, per: 1, slant: [ - 0.2, 0.6 ], size: [ 0.7, 1.7 ], age: [ 0, 1 ] },
];
export const LEAF_VINE: PlantNumbers = {
	name: 'leaf-vine', habit: 'hanging', height: 4.4,
	ropes: [
		{ count: [ 3, 4 ], spread: 0.75, fall: [ 1.02, 1.02 ], swing: 0.34, aside: 0.22, rope: { strands: [ 1, 1 ], radius: [ 0.034, 0.058 ], turns: 0, loose: 0, surface: 'bark', age: [ 0.15, 0.6 ], knots: 0.5, sides: 30, fine: 80, tile: 0.3, cords: { count: 5, depth: 0.09, run: 0.3, broken: 0.6 }, dress: STEM_DRESS } },
		{ count: [ 1, 3 ], spread: 0.7, fall: [ 0.8, 1.02 ], swing: 0.4, aside: 0.3, rope: { strands: [ 1, 2 ], radius: [ 0.007, 0.014 ], turns: 0.4, loose: 1.6, surface: 'vine', age: [ 0.5, 0.95 ], knots: 0.5, sides: 12, fine: 50, dress: [ { ...STEM_DRESS[ 1 ], girth: undefined, per: 200 }, STEM_DRESS[ 3 ] ] } },
	],
	surfaces: {
		lance: { ...ROUND_LEAF.surfaces.herb as Sheet, ages: [ [ 0.19, 0.25, 0.05 ], [ 0.1, 0.165, 0.034 ], [ 0.04, 0.088, 0.024 ], [ 0.21, 0.16, 0.035 ], [ 0.27, 0.15, 0.05 ], [ 0.13, 0.075, 0.035 ] ], through: [ 1.9, 1.7, 0.3 ], share: 0.46, gloss: 0.34, shine: 0.5, paint: { veins: 'parallel', outline: LANCE_OUTLINE, aspect: 6.7, pairs: 11, midrib: 0.09, spots: 5, holes: 0.12, streaks: 0.16, tiles: 4, size: 512 }, relief: 0.0006, mottle: 0.24, vein: [ 1.3, 1.2, 1.1 ] },
		bark: { ...CANOPY_TREE.surfaces.bark as Rind, ages: [ [ 0.2, 0.165, 0.11 ], [ 0.17, 0.135, 0.09 ], [ 0.13, 0.1, 0.066 ], [ 0.095, 0.07, 0.048 ], [ 0.06, 0.045, 0.032 ], [ 0.03, 0.023, 0.017 ] ] }, stalk: STALK, vine: VINE, ...MOSSES, ...PERCH_SURFACES,
	},
};

// ---- the long straps (Ophioderma, Vittaria): 0.9 to 1.5 m by 5 cm from one point, green at the foot, striped red-brown toward the tip, among curled roots
const LONG_OUTLINE = { widest: 0.4, base: 0.5, tip: 0.8, foot: 0.32 };
const LONG: Blade = {
	kind: 'blade', surface: 'long', length: 1.25, width: 0.054, outline: LONG_OUTLINE, rows: 80, columns: 12,
	bend: { arc: 0.35, weight: 3, limp: - 0.12, wander: 0.05, waves: 1.1, twist: 0.45 }, fold: 0.24, cup: - 0.3, wave: { count: 2.2, height: 0.05 }, ages: { tip: 0.5, edge: 0.07, from: 0.12 }, torn: { count: 0.25, depth: 0.7 }, tiles: 4, vary: 0.24,
};
const CURLED: Shoot = { ...ROOTLET, length: 0.22, radius: [ 0.0016, 0.0005 ], steps: 30, bend: { arc: 0.8, weight: 1.1, limp: - 0.2, wander: 0.7, waves: 2.6 }, vary: 0.7 };
export const LONG_STRAPS: PlantNumbers = {
	name: 'long-straps', habit: 'clump', perched: true, crowns: [ 1, 1 ], spread: 0, vary: 0.14,
	rings: [
		{ kind: 'ring', count: [ 15, 21 ], member: LONG, rise: [ 1.15, - 0.5 ], open: 0.8, radius: [ 0.008, 0.03 ], drop: [ 0, 0.03 ], size: [ 0.5, 1.12 ], age: [ 0.24, 0.52 ], weight: [ 0.7, 1.1 ], vary: 0.36 },
		{ kind: 'ring', count: [ 3, 6 ], member: { ...LONG, width: 0.036, fold: 0.7, cup: 0.9, crumple: { height: 0.18, size: 1.5 }, margin: { kind: 'teeth', count: 12, depth: 0.3, uneven: 1 }, torn: { count: 3, depth: 1 } }, rise: [ - 0.2, - 1.1 ], radius: [ 0.03, 0.04 ], drop: [ 0.02, 0.06 ], size: [ 0.5, 0.9 ], age: [ 0.84, 1 ], vary: 0.5 },
		{ kind: 'ring', count: [ 40, 60 ], member: CURLED, rise: [ 0.9, - 1.2 ], radius: [ 0.01, 0.05 ], drop: [ - 0.02, 0.05 ], size: [ 0.4, 1.6 ], age: [ 0.4, 1 ], vary: 0.7 },
		{ kind: 'ring', count: [ 5, 10 ], member: { ...RIBBON, length: 0.7, width: 0.012 }, rise: [ 0.6, - 0.9 ], radius: [ 0.01, 0.03 ], size: [ 0.5, 1.1 ], age: [ 0.4, 0.7 ], vary: 0.4 },
	],
	surfaces: {
		long: { ...PERCH_SURFACES.ribbon, ages: [ [ 0.14, 0.27, 0.035 ], [ 0.075, 0.17, 0.028 ], [ 0.062, 0.108, 0.024 ], [ 0.125, 0.06, 0.026 ], [ 0.1, 0.038, 0.022 ], [ 0.06, 0.032, 0.02 ] ], through: [ 1.3, 1.25, 0.3 ], share: 0.44, gloss: 0.32, shine: 0.55, paint: { veins: 'parallel', outline: LONG_OUTLINE, aspect: 23, pairs: 13, midrib: 0.08, spots: 5, streaks: 0.55, tiles: 4, size: 1024 }, relief: 0.0005, mottle: 0.42, vein: [ 1.25, 1.1, 1 ] },
		vine: { ...VINE, ages: [ [ 0.2, 0.18, 0.1 ], [ 0.19, 0.15, 0.085 ], [ 0.17, 0.12, 0.068 ], [ 0.12, 0.08, 0.048 ], [ 0.08, 0.052, 0.034 ], [ 0.045, 0.031, 0.022 ] ] }, ...PERCH_SURFACES,
	},
};

// ---- the twisted liana (Wisteria, Bauhinia): five to seven woody stems wound together, parting and closing, up to a limb
const OLD_WOOD: Rind = {
	kind: 'rind', ages: [ [ 0.2, 0.17, 0.115 ], [ 0.19, 0.155, 0.105 ], [ 0.17, 0.13, 0.088 ], [ 0.13, 0.096, 0.066 ], [ 0.09, 0.064, 0.045 ], [ 0.045, 0.033, 0.024 ] ],
	gloss: 0.8, shine: 0.12, paint: { fibres: 24, long: 7, rough: 0.8, cracks: 0.75, fissures: 9, pits: 0.3, size: 1024 }, relief: 0.004, mottle: 0.6, weather: { damp: 0.6, algae: 0.45, lichen: 0.4 },
};
const WOUND = { turns: 0.3, loose: 1.05, surface: 'wood', age: [ 0.2, 0.8 ] as const, knots: 0.45, sides: 34, fine: 90, tile: 0.22, cords: { count: 6, depth: 0.2, run: 0.45, broken: 0.45 } };
const LIANA_DRESS: Dress[] = [
	{ member: MOSS_STEM, repeat: 24, per: 420, slant: [ - 0.4, 0.9 ], size: [ 0.7, 1.7 ], age: [ 0.3, 0.7 ], stands: { over: 0.4, share: 0.34 } },
	{ member: CREEPER, repeat: 8, per: 1.2, slant: [ - 0.3, 0.8 ], size: [ 0.4, 1 ], age: [ 0.3, 0.66 ], stands: { over: 0.7, share: 0.4 } },
	{ member: ROOTLET, repeat: 8, per: 2, slant: [ - 0.4, 1 ], size: [ 0.3, 1.3 ], age: [ 0.7, 1 ] },
];
export const TWISTED_LIANA: PlantNumbers = {
	name: 'twisted-liana', habit: 'hanging', height: 5.4,
	ropes: [
		{ count: [ 1, 1 ], spread: 0, fall: [ 1, 1 ], swing: 0.3, path: [ [ 0.5, - 0.1, 0.1 ], [ 0.28, 0.5, 0.04 ], [ 0.1, 1.3, 0 ], [ 0, 2.3, 0.05 ], [ - 0.12, 3.2, 0 ], [ - 0.4, 4.2, - 0.05 ], [ - 0.55, 5.4, 0 ] ], rope: { ...WOUND, strands: [ 4, 6 ], radius: [ 0.02, 0.056 ], dress: LIANA_DRESS } },
		{ count: [ 2, 3 ], spread: 0, fall: [ 1, 1 ], swing: 0.7, path: [ [ 0.9, - 0.1, 0.35 ], [ 0.55, 0.4, 0.2 ], [ 0.2, 1.3, 0.05 ], [ 0, 2.4, 0 ], [ 0.05, 3.3, 0.1 ], [ 0.35, 4.3, 0.2 ], [ 0.5, 5.4, 0.1 ] ], rope: { ...WOUND, strands: [ 1, 2 ], radius: [ 0.013, 0.032 ], turns: 0.55, dress: LIANA_DRESS } },
	],
	surfaces: { wood: OLD_WOOD, vine: VINE, herb: ROUND_LEAF.surfaces.herb, stalk: STALK, ...MOSSES },
};

// ---- the wall creeper (Ficus pumila, Epipremnum, a moonseed): thin woody runners flat on what they climb, heart-shaped leaves of 3 to 6 cm on stalks that all turn out to the light and hang one over the next, browned ones between
const HEART_OUTLINE = { widest: 0.24, base: 0.34, tip: 1.05, foot: 0.42 };
export const HEART: Blade = {
	kind: 'blade', surface: 'heart', length: 0.05, width: 0.041, outline: HEART_OUTLINE, rows: 22, columns: 12, ear: 0.24,
	bend: { arc: 0.75, weight: 0.5, limp: 0.3, twist: 0.2, wander: 0.08 }, fold: 0.26, cup: - 0.4, wave: { count: 1.4, height: 0.1 }, pucker: { count: 4, height: 0.07, climb: 0.7 }, torn: { count: 0.14, depth: 0.5 }, ages: { tip: 0.08, edge: 0.05 }, stalk: { length: 0.026, radius: 0.0007, surface: 'stalk' }, tiles: 4, vary: 0.42,
};
const RUNNER: Shoot = {
	kind: 'shoot', length: 0.3, radius: [ 0.0021, 0.001 ], surface: 'vine', sides: 6, steps: 22, bend: { sweep: 0.35, wander: 0.5, waves: 2 },
	bare: 0.03, rank: 'alternate', count: 13, crowd: 1.1, outline: { widest: 0.4, base: 0.5, tip: 0.6, foot: 0.6, end: 0.3 }, angle: [ 1.25, 0.8 ], lift: 1.05, hang: 0.6, member: HEART, terminal: true, vary: 0.34, missing: 0.12, harm: 0.5, aged: - 0.3,
};
export const WALL_CREEPER = {
	name: 'wall-creeper', habit: 'patch', radius: 0.26, edge: 0.45, slope: 1.35, differs: { age: 0.1, lightness: 0.12, warmth: 0.4 },
	kinds: [
		{ density: 210, member: RUNNER, lies: true, turned: 0, sinks: 0.6, slant: 0.1, size: [ 0.55, 1.25 ], age: [ 0.24, 0.7 ], aging: 1.25, lightness: [ 0.72, 1.2 ], warmth: [ - 0.3, 1.2 ] },
		{ density: 34, member: RUNNER, lies: true, turned: 0, sinks: 0.8, slant: 0.1, size: [ 0.5, 1 ], age: [ 0.78, 1 ], lightness: [ 0.7, 1.1 ], warmth: [ 0, 0.8 ] },
		{ density: 60, member: { ...RUNNER, count: 0, length: 0.5, radius: [ 0.004, 0.002 ], bare: 1, terminal: false, missing: 0 }, lies: true, sinks: 0.9, size: [ 0.5, 1.2 ], age: [ 0.7, 1 ] },
	],
	surfaces: {
		heart: {
			...CREEPING_LEAF.surfaces.creeper, ages: [ [ 0.25, 0.3, 0.055 ], [ 0.15, 0.215, 0.04 ], [ 0.074, 0.13, 0.03 ], [ 0.2, 0.175, 0.04 ], [ 0.21, 0.115, 0.045 ], [ 0.09, 0.052, 0.03 ] ], through: [ 1.6, 1.4, 0.3 ], share: 0.46, gloss: 0.36, shine: 0.4,
			paint: { veins: 'pinnate', outline: HEART_OUTLINE, aspect: 1.22, pairs: 4, climb: 0.8, swing: 0.8, net: 22, midrib: 0.045, quilt: 0.7, spots: 5, holes: 0.3, tiles: 4, size: 512 },
		}, stalk: STALK, vine: VINE,
	},
} satisfies PlantNumbers;

// ---- the brush ball (a dwarf Liriope or Vittaria grown into a ball round a stem): some eight hundred glossy straps of 15 to 24 cm, combed over one another from the crown down, the old ones brown under them
const COMBED: Blade = {
	...RIBBON, surface: 'comb', length: 0.21, width: 0.0088, rows: 18, columns: 4, outline: { widest: 0.4, base: 0.4, tip: 0.9, foot: 0.5 },
	bend: { arc: 0.45, weight: 1.7, limp: 0.2, wander: 0.05, twist: 0.35 }, fold: 0.34, ages: { tip: 0.4, edge: 0.03, from: 0.88 }, vary: 0.3,
};
const BALL: Ring = { kind: 'ring', count: [ 760, 900 ], member: COMBED, rise: [ 1.5, - 0.5 ], open: 0.8, radius: [ 0.004, 0.11 ], drop: [ 0, 0.3 ], size: [ 0.75, 1.1 ], age: [ 0.2, 0.62 ], weight: [ 0.4, 1.3 ], lightness: [ 1.12, 0.82 ], warmth: [ 0.4, - 0.2 ], vary: 0.3 };
export const BRUSH_BALL: PlantNumbers = {
	name: 'brush-ball', habit: 'clump', perched: true, crowns: [ 1, 1 ], spread: 0, vary: 0.12,
	rings: [ BALL, { ...BALL, count: [ 150, 220 ], member: { ...COMBED, bend: { ...COMBED.bend, weight: 2.6, wander: 0.14, twist: 1 }, ages: undefined }, rise: [ - 0.4, - 1.3 ], radius: [ 0.05, 0.1 ], drop: [ 0.2, 0.34 ], size: [ 0.8, 1.15 ], age: [ 0.82, 1 ], weight: [ 1, 1.2 ] } ],
	surfaces: {
		comb: {
			...PERCH_SURFACES.ribbon, ages: [ [ 0.2, 0.3, 0.05 ], [ 0.105, 0.185, 0.034 ], [ 0.045, 0.095, 0.022 ], [ 0.12, 0.12, 0.032 ], [ 0.17, 0.1, 0.045 ], [ 0.08, 0.05, 0.03 ] ], gloss: 0.26, shine: 0.75,
			paint: { veins: 'parallel', outline: { widest: 0.4, base: 0.4, tip: 0.9, foot: 0.5 }, aspect: 24, pairs: 6, midrib: 0.12, size: 512 },
		},
	},
};

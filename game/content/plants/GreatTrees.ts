// The trees that stand out of the forest: the wide flat umbrella, the scaled trunk under its crown
// of stiff fronds, and the giant whose limbs carry curtains of hanging roots.
import type { Blade, Dress, PlantNumbers, Rind, Ring, Sheet, Shoot } from '../../../packages/render/plants.ts';
import { CUSHION_MOSS, MOSS_STEM } from './Ground.ts';
import { FROND, LEAFLET, LEAFLET_SHEET, RACHIS } from './Palms.ts';
import { CANOPY_TREE, LAUREL_TREE } from './Trees.ts';
import { VINE } from './Vines.ts';

const LEAVES = LAUREL_TREE.surfaces.leaf as Sheet, TWIG = CANOPY_TREE.surfaces.twig as Rind, BARK = CANOPY_TREE.surfaces.bark as Rind;

// ---- the umbrella tree (Samanea saman, Albizia): 10 to 18 m high and half again as wide, three or four leaning stems, limbs that fork again and again under one flat roof of small leaflets
const SMALL_OUTLINE = { widest: 0.55, base: 0.5, tip: 0.5 };
const SMALL_LEAF: Blade = {
	kind: 'blade', surface: 'leaf', length: 0.04, width: 0.019, outline: SMALL_OUTLINE, rows: 5, columns: 2, bend: { arc: 0.3, weight: 0.4 }, fold: 0.16, tiles: 4, vary: 0.28,
};
const SMALL_PINNATE: Shoot = {
	kind: 'shoot', length: 0.23, radius: [ 0.0018, 0.0007 ], surface: 'twig', sides: 3, steps: 6, bend: { arc: 0.4, weight: 0.8, wander: 0.1 }, bare: 0.2, rank: 'pairs', count: 10, crowd: 0.95,
	outline: { widest: 0.6, base: 0.4, tip: 0.4, foot: 0.55, end: 0.7 }, angle: [ 1.3, 0.85 ], lift: 0.1, member: SMALL_LEAF, vary: 0.24, aged: - 0.1,
};
const ROOF_SPRAY: Shoot = {
	kind: 'shoot', length: 0.46, radius: [ 0.0065, 0.0024 ], surface: 'twig', sides: 5, steps: 8, bend: { wander: 0.22, waves: 1.2, weight: - 0.3 }, bare: 0.16, rank: 'spiral', count: 12, crowd: 1.1, light: 0.7,
	outline: { widest: 0.4, base: 0.4, tip: 0.5, foot: 0.75, end: 0.6 }, angle: [ 1.25, 0.6 ], member: SMALL_PINNATE, terminal: true, vary: 0.26, aged: - 0.1,
};
export const UMBRELLA_TREE: PlantNumbers = {
	...CANOPY_TREE, name: 'umbrella-tree', height: 13, fork: 1.7, stems: 3, apart: 0.62,
	limbs: { count: 3, angle: [ 0.35, 1.05 ], bare: 2.6, every: [ 1.7, 1.1 ], side: 0.36, fork: 0.72, turn: 0.26, orders: 3, rise: 0.04 },
	crown: { radius: 11.5, depth: 6.4, lobes: 60, lobe: [ 0.14, 0.22 ], flat: 0.46, uneven: 0.9 }, light: 430, step: 0.17, keep: 0.45, waver: 0.4, rise: 0.0, twig: 0.0095, pipe: 1.98,
	age: [ 0.75, 0.45 ], flare: { by: 0.7, over: 0.6, roots: 5 }, relief: { across: 12, depth: 0.012, run: 0.35, broken: 0.9, fine: 0.012 },
	dress: [ { member: MOSS_STEM, repeat: 24, per: 260, girth: 0.2, slant: [ - 0.4, 0.9 ], top: 0.8, size: [ 0.8, 2 ], age: [ 0.3, 0.7 ], stands: { over: 0.5, share: 0.36 } } ],
	spray: { shoot: ROOF_SPRAY, variants: 9, size: [ 0.7, 1.25 ], below: 0.03, share: 1, per: 1, out: 0.55, sky: 1.2, age: [ 0.34, 0.6 ] }, shade: 34,
	surfaces: {
		leaf: { ...LEAVES, ages: [ [ 0.1, 0.13, 0.03 ], [ 0.052, 0.09, 0.02 ], [ 0.026, 0.056, 0.015 ], [ 0.12, 0.115, 0.024 ], [ 0.19, 0.095, 0.04 ], [ 0.1, 0.06, 0.035 ] ], gloss: 0.56, shine: 0.16, paint: { ...LEAVES.paint, outline: SMALL_OUTLINE, aspect: 2.1, pairs: 6 } }, twig: TWIG,
		bark: { ...BARK, ages: [ [ 0.135, 0.122, 0.092 ], [ 0.13, 0.115, 0.086 ], [ 0.12, 0.102, 0.075 ], [ 0.095, 0.078, 0.057 ], [ 0.055, 0.045, 0.034 ], [ 0.026, 0.021, 0.016 ] ] }, moss: CUSHION_MOSS.surfaces.moss, 'moss-stem': CUSHION_MOSS.surfaces[ 'moss-stem' ],
	},
};

// ---- the scale tree (a great cycad, with a silk-cotton's thorns): a stem of 60 to 90 cm in scales like dark cobbles, hooked thorns between them, stiff fronds of 3 m
const THORN: Shoot = {
	kind: 'shoot', length: 0.15, radius: [ 0.027, 0.0009 ], surface: 'thorn', sides: 10, steps: 10, bend: { arc: - 0.5 }, bare: 1, rank: 'alternate', count: 0, outline: SMALL_OUTLINE, angle: [ 1, 1 ], member: SMALL_LEAF, vary: 0.3,
};
const STIFF: Blade = { ...LEAFLET, surface: 'stiff', length: 0.56, width: 0.032, rows: 14, columns: 4, bend: { arc: 0.25, weight: 0.3, wander: 0.03, twist: 0.15 }, fold: 0.34, cup: - 0.2, wave: undefined, ages: { tip: 0.3, edge: 0.05, from: 0.9 }, vary: 0.12 };
const GREAT_FROND: Shoot = {
	...FROND, length: 5.2, radius: [ 0.036, 0.005 ], sides: 10, steps: 46, bend: { arc: 0.5, weight: 0.75, limp: 0.5, wander: 0.04, twist: 0.2 }, bare: 0.13, count: 96, crowd: 1.05,
	outline: { widest: 0.4, base: 0.45, tip: 0.55, foot: 0.3, end: 0.3 }, narrow: 0.4, angle: [ 1.35, 0.7 ], lift: 0.34, tilt: 0.16, member: STIFF, vary: 0.1, harm: 1.2, fur: { member: { kind: 'blade', surface: 'thorn', length: 0.03, width: 0.008, outline: { widest: 0.1, base: 0.3, tip: 1 }, rows: 3, columns: 2 }, count: 26, over: 0.16, angle: [ 1.1, 1.4 ] },
};
const GREAT_CROWN: Ring = { kind: 'ring', count: [ 38, 48 ], member: GREAT_FROND, rise: [ 1.46, - 0.35 ], open: 0.85, radius: [ 0.04, 0.26 ], drop: [ 0, 0.34 ], size: [ 0.6, 1.08 ], age: [ 0.24, 0.62 ], weight: [ 0.5, 1.5 ], lightness: [ 1.1, 0.9 ], vary: 0.2 };
const COBBLES: Rind = {
	kind: 'rind', ages: [ [ 0.05, 0.078, 0.082 ], [ 0.034, 0.053, 0.058 ], [ 0.024, 0.035, 0.038 ], [ 0.018, 0.022, 0.022 ], [ 0.011, 0.011, 0.01 ], [ 0.005, 0.0045, 0.004 ] ],
	gloss: 0.46, shine: 0.42, paint: { fibres: 14, long: 1.6, rough: 0.35, cracks: 0.35, pits: 0.8, size: 1024 }, relief: 0.0035, mottle: 0.42, weather: { damp: 0.5, algae: 0.55, lichen: 0.2 },
};
export const SCALE_TREE: PlantNumbers = {
	name: 'scale-tree', habit: 'trunk', height: [ 14, 18 ], radius: [ 0.42, 0.3 ], surface: 'scales', sides: 380, bend: { arc: 0, wander: 0.05, waves: 0.8 }, lean: 0.07,
	cobbles: { small: 0.034, large: 0.13, share: 0.85, depth: 0.3 }, lumps: { height: 0.05, over: 0.5 }, flare: { by: 0.6, over: 0.55 }, swell: { by: 0.12, over: 0.5 }, age: [ 0.42, 0.26 ],
	dress: [
		{ member: THORN, repeat: 9, per: 13, from: 0.03, slant: [ 0, 0.55 ], size: [ 0.5, 1.4 ], age: [ 0.3, 0.8 ] },
		{ member: MOSS_STEM, repeat: 24, per: 1500, girth: 0.4, to: 0.5, slant: [ - 0.4, 0.9 ], size: [ 0.8, 2 ], age: [ 0.3, 0.7 ], stands: { over: 0.6, share: 0.3 } },
	],
	rings: [
		GREAT_CROWN,
		{ ...GREAT_CROWN, count: [ 9, 15 ], member: { ...GREAT_FROND, missing: 0.15, harm: 3, bend: { arc: 0.3, weight: 2.6, limp: - 0.3, wander: 0.05 }, member: { ...STIFF, width: 0.015, fold: 0.9, bend: { arc: 0.3, weight: 1.6, twist: 0.8 } } }, rise: [ - 0.2, - 1.2 ], drop: [ 0.3, 0.6 ], radius: [ 0.26, 0.32 ], size: [ 0.7, 0.95 ], age: [ 0.84, 1 ] },
	],
	surfaces: {
		scales: COBBLES, thorn: { ...COBBLES, ages: [ [ 0.12, 0.11, 0.08 ], [ 0.1, 0.085, 0.06 ], [ 0.07, 0.055, 0.04 ], [ 0.045, 0.034, 0.026 ], [ 0.025, 0.02, 0.016 ], [ 0.01, 0.009, 0.008 ] ], paint: { fibres: 20, long: 12, rough: 0.3, size: 256 }, relief: 0.0006, weather: undefined },
		stiff: { ...LEAFLET_SHEET, ages: [ [ 0.1, 0.17, 0.045 ], [ 0.045, 0.1, 0.03 ], [ 0.02, 0.055, 0.022 ], [ 0.12, 0.12, 0.032 ], [ 0.26, 0.19, 0.1 ], [ 0.17, 0.12, 0.08 ] ], gloss: 0.32, shine: 0.6, paint: { ...LEAFLET_SHEET.paint, aspect: 16, pairs: 8 } }, rachis: RACHIS,
		moss: CUSHION_MOSS.surfaces.moss, 'moss-stem': CUSHION_MOSS.surfaces[ 'moss-stem' ],
	},
};

// ---- the giant (a banyan's hanging roots on a baobab's stem): 45 m, a stem of 7 m, limbs of 25 m
const GIANT_SIDE: Shoot = { ...( ( LAUREL_TREE.habit === 'branched' ? LAUREL_TREE.spray.shoot : ROOF_SPRAY ) ), length: 0.7, radius: [ 0.012, 0.004 ], count: 6 };
const GIANT_SPRAY: Shoot = {
	kind: 'shoot', length: 1.7, radius: [ 0.03, 0.01 ], surface: 'twig', sides: 6, steps: 10, bend: { wander: 0.25, waves: 1.3, weight: - 0.25 }, bare: 0.15, rank: 'spiral', count: 9, crowd: 1.15, light: 0.6,
	outline: { widest: 0.4, base: 0.4, tip: 0.5, foot: 0.8, end: 0.7 }, angle: [ 1.15, 0.6 ], member: GIANT_SIDE, terminal: true, vary: 0.25, aged: - 0.08,
};
/** a curtain's strand: a hanging root with its side roots and what moss and small leaves live on it */
const RAG: Blade = { kind: 'blade', surface: 'leaf', length: 0.13, width: 0.05, outline: SMALL_OUTLINE, rows: 5, columns: 2, bend: { weight: 1.5 }, fold: 0.2, tiles: 4, vary: 0.5 };
const HANGING_ROOT: Shoot = {
	kind: 'shoot', length: 7, radius: [ 0.035, 0.007 ], surface: 'vine', sides: 7, steps: 60, bend: { weight: 6, limp: - 0.85, wander: 0.09, waves: 3 }, bare: 0.12, rank: 'spiral', count: 46, crowd: 1, outline: { widest: 0.35, base: 0.3, tip: 0.6, foot: 0.4, end: 0.2 }, angle: [ 0.6, 0.4 ], vary: 0.4, missing: 0.1,
	member: { kind: 'shoot', length: 1.3, radius: [ 0.011, 0.004 ], surface: 'vine', sides: 4, steps: 14, bend: { weight: 4, limp: - 0.6, wander: 0.2, waves: 2 }, bare: 0.1, rank: 'spiral', count: 11, crowd: 1, outline: { widest: 0.4, base: 0.4, tip: 0.5, foot: 0.4, end: 0.3 }, angle: [ 0.9, 0.6 ], member: RAG, vary: 0.4, missing: 0.3 },
};
const GIANT_DRESS: Dress[] = [
	{ member: HANGING_ROOT, repeat: 9, per: 1.5, girth: 0.6, slant: [ - 0.2, 0.2 ], side: { toward: Math.PI, hold: 0.5 }, size: [ 0.25, 1.5 ], age: [ 0.55, 0.8 ], stands: { over: 4, share: 0.62 } },
	{ member: { ...GIANT_SIDE, length: 0.5 }, repeat: 6, per: 9, girth: 0.9, slant: [ - 0.2, 0.8 ], top: 0.95, size: [ 0.6, 1.8 ], age: [ 0.3, 0.6 ], stands: { over: 3, share: 0.5 } },
];
export const GIANT_TREE: PlantNumbers = {
	...CANOPY_TREE, name: 'giant-tree', height: 54, fork: 25, stems: 1,
	limbs: { count: 7, angle: [ 0.35, 1.4 ], bare: 6.5, every: [ 5.6, 3.8 ], side: 0.4, fork: 0.8, turn: 0.26, orders: 3, rise: 0.018 },
	crown: { radius: 31, depth: 19, lobes: 60, lobe: [ 0.09, 0.15 ], flat: 0.42, uneven: 2 }, light: 330, step: 0.5, keep: 0.45, waver: 0.4, rise: 0.01, twig: 0.05, pipe: 1.98,
	age: [ 0.7, 0.5 ], flare: { by: 1.1, over: 9, roots: 7 }, relief: { across: 1.5, depth: 0.2, run: 9, broken: 1.1, fine: 0.07 }, dress: GIANT_DRESS,
	spray: { shoot: GIANT_SPRAY, variants: 6, size: [ 0.75, 1.25 ], below: 0.13, share: 0.85, per: 1, out: 0.6, sky: 0.9, age: [ 0.36, 0.62 ] }, shade: 26,
	roots: [ { count: [ 11, 15 ], from: [ 0.6, 3.4 ], out: [ 1.5, 4 ], run: [ 6, 13 ], radius: [ 0.62, 0.05 ], swing: 0.8, over: 3.5, forks: 1.8, part: 0.55, tall: 1.8, surface: 'bark', age: [ 0.5, 0.8 ], sides: 40, fine: 12, tile: 0.9, knots: 0.3, cords: { count: 7, depth: 0.2, run: 3, broken: 0.5 } } ],
	surfaces: {
		leaf: { ...LEAVES, ages: [ [ 0.13, 0.15, 0.036 ], [ 0.07, 0.115, 0.022 ], [ 0.036, 0.072, 0.017 ], [ 0.13, 0.13, 0.026 ], [ 0.2, 0.1, 0.04 ], [ 0.1, 0.06, 0.035 ] ] }, twig: TWIG, vine: { ...VINE, relief: 0.001, paint: { ...VINE.paint, size: 512 } },
		bark: { ...BARK, ages: [ [ 0.12, 0.092, 0.062 ], [ 0.125, 0.094, 0.063 ], [ 0.12, 0.088, 0.058 ], [ 0.095, 0.068, 0.046 ], [ 0.055, 0.04, 0.028 ], [ 0.025, 0.019, 0.014 ] ], weather: { damp: 0.55, algae: 0.45, lichen: 0.25 } },
	},
};

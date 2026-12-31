// What holds on to bare rock: the pine in its level tiers, the bushes the wind has cut over a cliff's
// brow, the fleshy rosette with its red tips, and the violet heads over blue straps on a wall.
import type { Blade, PlantNumbers, Rind, Ring, Sheet, Shoot } from '../../../packages/render/plants.ts';
import { CUSHION_MOSS, MOSS_STEM, ROUND_LEAF } from './Ground.ts';
import { LEAFLET_SHEET } from './Palms.ts';
import { CANOPY_TREE, LAUREL_TREE } from './Trees.ts';
import { ROOTLET, VINE } from './Vines.ts';

const LEAVES = LAUREL_TREE.surfaces.leaf as Sheet, TWIG = CANOPY_TREE.surfaces.twig as Rind, BARK = CANOPY_TREE.surfaces.bark as Rind, STALK = ROUND_LEAF.surfaces.stalk as Rind;
const MOSSES = { moss: CUSHION_MOSS.surfaces.moss, 'moss-stem': CUSHION_MOSS.surfaces[ 'moss-stem' ] };

// ---- the tiered pine (Pinus parviflora, P. hwangshanensis): 7 to 12 m, a dark plated stem, limbs that lie level and carry flat pads of needle tufts with air between them
const NEEDLE: Blade = { kind: 'blade', surface: 'needle', length: 0.07, width: 0.0021, outline: { widest: 0.4, base: 0.2, tip: 0.35, foot: 0.7 }, rows: 3, columns: 2, bend: { arc: 0.2, wander: 0.06 }, fold: 0.35, ages: { tip: 0.1 }, vary: 0.18 };
const NEEDLES: Shoot = {
	kind: 'shoot', length: 0.17, radius: [ 0.0034, 0.0022 ], surface: 'twig', sides: 5, steps: 6, bend: { arc: - 0.5, wander: 0.16 }, bare: 0.14, rank: 'spiral', count: 92, crowd: 1.2, outline: { widest: 0.65, base: 0.35, tip: 0.3, foot: 0.75, end: 0.8 }, angle: [ 1.2, 0.35 ], light: 0.2, member: NEEDLE, vary: 0.2, aged: - 0.24,
};
const PINE_SPRAY: Shoot = {
	kind: 'shoot', length: 0.42, radius: [ 0.0085, 0.004 ], surface: 'twig', sides: 5, steps: 8, bend: { arc: - 0.3, wander: 0.25, waves: 1.3 }, bare: 0.2, rank: 'spiral', count: 9, crowd: 1.15, light: 0.7,
	outline: { widest: 0.4, base: 0.4, tip: 0.4, foot: 0.8, end: 0.75 }, angle: [ 1.2, 0.5 ], member: NEEDLES, terminal: true, vary: 0.26, aged: - 0.08,
};
export const TIERED_PINE: PlantNumbers = {
	...CANOPY_TREE, name: 'tiered-pine', height: 11, fork: 6.6, stems: 1, crook: { lean: 0.32, swing: 0.62, turns: 0.7 },
	limbs: { count: 7, angle: [ 1.2, 1.75 ], bare: 0.6, every: [ 0.95, 0.65 ], side: 0.5, fork: 0.6, turn: 0.38, orders: 1, rise: 0.02 }, crown: { radius: 4.4, depth: 7.6, lobes: 10, lobe: [ 0.23, 0.35 ], flat: 0.12, uneven: 0.5 }, light: 190, step: 0.14, keep: 0.42, waver: 0.5, rise: - 0.01, twig: 0.0095, pipe: 2.05,
	age: [ 0.75, 0.45 ], flare: { by: 1.1, over: 1.5, roots: 5 }, relief: { across: 9, depth: 0.03, run: 0.22, broken: 1, fine: 0.012 },
	dress: [ { member: MOSS_STEM, repeat: 24, per: 420, girth: 0.12, slant: [ - 0.4, 0.9 ], top: 0.6, to: 0.6, size: [ 0.8, 2 ], age: [ 0.3, 0.7 ], stands: { over: 0.5, share: 0.4 } } ],
	spray: { shoot: PINE_SPRAY, hue: 0.4, variants: 8, size: [ 0.7, 1.15 ], below: 0.022, share: 1, per: 1, out: 0.55, sky: 1.3, age: [ 0.3, 0.6 ] }, shade: 40,
	surfaces: {
		needle: { ...LEAFLET_SHEET, ages: [ [ 0.12, 0.17, 0.035 ], [ 0.055, 0.098, 0.022 ], [ 0.026, 0.055, 0.017 ], [ 0.1, 0.095, 0.024 ], [ 0.2, 0.115, 0.045 ], [ 0.12, 0.07, 0.036 ] ], through: [ 1.4, 1.6, 0.4 ], share: 0.3, gloss: 0.42, shine: 0.35, paint: { veins: 'parallel', outline: NEEDLE.outline, aspect: 38, pairs: 2, midrib: 0.2, size: 64 }, relief: 0.00006 },
		twig: { ...TWIG, ages: [ [ 0.12, 0.085, 0.045 ], [ 0.105, 0.072, 0.04 ], [ 0.085, 0.056, 0.034 ], [ 0.065, 0.044, 0.028 ], [ 0.045, 0.032, 0.022 ], [ 0.026, 0.02, 0.014 ] ] },
		bark: { ...BARK, ages: [ [ 0.15, 0.085, 0.05 ], [ 0.13, 0.078, 0.048 ], [ 0.105, 0.068, 0.045 ], [ 0.08, 0.056, 0.04 ], [ 0.045, 0.033, 0.025 ], [ 0.02, 0.015, 0.012 ] ], paint: { fibres: 12, long: 2, rough: 0.6, cracks: 0.9, fissures: 9, pits: 0.4, plates: { across: 4, peel: 0.6 }, size: 1024 }, relief: 0.014, weather: { damp: 0.5, algae: 0.35, lichen: 0.5 } }, ...MOSSES,
	},
};

// ---- the bush over a cliff's brow (Scaevola, Pittosporum, Vaccinium): 1.5 to 2.5 m, many crooked stems from one foot, closed to a low cushion of small thick leaves that shine
const THICK_OUTLINE = { widest: 0.6, base: 0.7, tip: 0.42, foot: 0.12 };
const THICK_LEAF: Blade = {
	kind: 'blade', surface: 'thick', length: 0.036, width: 0.0215, outline: THICK_OUTLINE, rows: 7, columns: 4, bend: { arc: 0.3, weight: 0.3 }, fold: 0.24, cup: - 0.35, ages: { edge: 0.04 }, stalk: { length: 0.004, radius: 0.0006, surface: 'twig' }, tiles: 4, vary: 0.26,
};
const THICK_SIDE: Shoot = {
	kind: 'shoot', length: 0.095, radius: [ 0.0018, 0.001 ], surface: 'twig', sides: 4, steps: 5, bend: { arc: - 0.35, wander: 0.2 }, bare: 0.16, rank: 'spiral', count: 10, crowd: 1.35, outline: { widest: 0.4, base: 0.4, tip: 0.4, foot: 0.7, end: 0.6 }, angle: [ 1.25, 0.5 ], light: 0.6, member: THICK_LEAF, terminal: true, vary: 0.26, aged: - 0.28,
};
const THICK_SPRAY: Shoot = {
	kind: 'shoot', length: 0.24, radius: [ 0.0036, 0.0018 ], surface: 'twig', sides: 5, steps: 7, bend: { arc: - 0.2, wander: 0.25, waves: 1.3 }, bare: 0.2, rank: 'spiral', count: 8, crowd: 1.2, light: 0.7, outline: { widest: 0.4, base: 0.4, tip: 0.4, foot: 0.8, end: 0.75 }, angle: [ 1.15, 0.5 ], member: THICK_SIDE, terminal: true, vary: 0.26, aged: - 0.08,
};
export const CLIFF_SHRUB: PlantNumbers = {
	...CANOPY_TREE, name: 'cliff-shrub', height: 1.8, fork: 0.28, stems: 5, apart: 1,
	limbs: { count: 3, angle: [ 0.45, 1.35 ], bare: 0.24, every: [ 0.36, 0.26 ], side: 0.42, fork: 0.95, turn: 0.5, orders: 2, rise: 0.12 },
	crown: { radius: 1.65, depth: 1.55, lobes: 18, lobe: [ 0.16, 0.27 ], flat: 0.66, uneven: 0.24 }, light: 110, step: 0.05, keep: 0.35, waver: 0.62, rise: 0.03, twig: 0.0031, pipe: 1.98,
	age: [ 0.75, 0.4 ], flare: { by: 0.6, over: 0.12, roots: 4 }, relief: { across: 34, depth: 0.0035, run: 0.18, broken: 0.8, fine: 0.005 }, dress: [ { member: MOSS_STEM, repeat: 24, per: 900, girth: 0.03, slant: [ - 0.4, 0.9 ], top: 0.6, size: [ 0.6, 1.4 ], age: [ 0.3, 0.7 ], stands: { over: 0.3, share: 0.35 } } ],
	spray: { shoot: THICK_SPRAY, variants: 9, size: [ 0.7, 1.15 ], below: 0.0095, share: 1, per: 1, out: 0.7, sky: 1, age: [ 0.26, 0.6 ] }, shade: 20,
	surfaces: {
		thick: { ...LEAVES, ages: [ [ 0.24, 0.3, 0.045 ], [ 0.135, 0.205, 0.032 ], [ 0.055, 0.115, 0.024 ], [ 0.17, 0.155, 0.032 ], [ 0.23, 0.11, 0.04 ], [ 0.1, 0.06, 0.035 ] ], through: [ 1.7, 1.7, 0.3 ], share: 0.42, gloss: 0.32, shine: 0.6, paint: { veins: 'pinnate', outline: THICK_OUTLINE, aspect: 1.68, pairs: 6, climb: 0.8, swing: 0.8, net: 16, midrib: 0.06, quilt: 0.4, spots: 2.5, tiles: 4, size: 256 }, relief: 0.0004, mottle: 0.2 },
		twig: { ...TWIG, ages: [ [ 0.13, 0.13, 0.045 ], [ 0.12, 0.1, 0.045 ], [ 0.1, 0.076, 0.042 ], [ 0.08, 0.058, 0.036 ], [ 0.06, 0.044, 0.03 ], [ 0.04, 0.03, 0.022 ] ] },
		bark: { ...BARK, ages: [ [ 0.16, 0.135, 0.095 ], [ 0.15, 0.122, 0.085 ], [ 0.13, 0.102, 0.072 ], [ 0.1, 0.077, 0.054 ], [ 0.06, 0.047, 0.034 ], [ 0.03, 0.024, 0.018 ] ], relief: 0.003, weather: { damp: 0.5, algae: 0.3, lichen: 0.6 } }, ...MOSSES,
	},
};

// ---- the red-tipped rosette (Aloe, Agave attenuata): two to three dozen thick leaves of 35 to 45 cm, a green that glows at the heart, their tips and toothed margins burnt orange to red, the oldest dried under them
const FLESH_OUTLINE = { widest: 0.36, base: 0.42, tip: 1.05, foot: 0.72 };
const FLESH: Blade = {
	kind: 'blade', surface: 'flesh', length: 0.43, width: 0.072, outline: FLESH_OUTLINE, rows: 40, columns: 14, thick: 0.013, bend: { arc: - 0.55, weight: 0.5, limp: 0.3, wander: 0.05, twist: 0.12 }, fold: 0.34, cup: 0.4,
	margin: { kind: 'teeth', count: 15, depth: 0.055, uneven: 0.4 }, ages: { tip: 0.6, edge: 0.3, from: 0.42 }, tiles: 4, vary: 0.13,
};
const FLESHY: Ring = { kind: 'ring', count: [ 25, 34 ], member: FLESH, rise: [ 1.5, 0.12 ], open: 0.85, radius: [ 0.004, 0.036 ], drop: [ - 0.05, 0.01 ], size: [ 0.42, 1.06 ], age: [ 0.04, 0.34 ], weight: [ 0.3, 1.5 ], lightness: [ 1.12, 0.9 ], warmth: [ - 0.1, 0.4 ], vary: 0.14 };
export const RED_TIP_ROSETTE: PlantNumbers = {
	name: 'red-tip-rosette', habit: 'clump', perched: true, crowns: [ 1, 1 ], spread: 0, vary: 0.12,
	rings: [
		FLESHY,
		{ ...FLESHY, count: [ 6, 10 ], member: { ...FLESH, thick: 0.004, width: 0.048, bend: { arc: 0.5, weight: 2, wander: 0.1, twist: 0.7 }, cup: 1.1, crumple: { height: 0.2, size: 0.9 } }, rise: [ 0, - 0.5 ], radius: [ 0.034, 0.042 ], drop: [ 0.01, 0.03 ], size: [ 0.7, 0.95 ], age: [ 0.86, 1 ], vary: 0.4 },
	],
	surfaces: {
		flesh: {
			kind: 'sheet', ages: [ [ 0.2, 0.31, 0.055 ], [ 0.13, 0.22, 0.045 ], [ 0.135, 0.17, 0.042 ], [ 0.36, 0.145, 0.036 ], [ 0.36, 0.055, 0.03 ], [ 0.19, 0.115, 0.072 ] ], through: [ 1.8, 1.7, 0.35 ], share: 0.36, gloss: 0.36, shine: 0.45, matt: 0.6, pale: 1.1,
			paint: { veins: 'parallel', outline: FLESH_OUTLINE, aspect: 6, pairs: 17, midrib: 0.02, spots: 5, streaks: 0.16, tiles: 4, size: 1024 }, relief: 0.0004, mottle: 0.2, vein: [ 1.04, 1.02, 1 ],
		},
	},
};

// ---- the flower on the wall (an air plant's straps, a hydrangea's heads): stiff straps of 50 cm, blue-grey under a bloom of wax, and over them on one stalk a dome of pale violet flowers
const STRAP_OUTLINE = { widest: 0.32, base: 0.5, tip: 1, foot: 0.75 };
const WAXY: Blade = {
	kind: 'blade', surface: 'waxy', length: 0.56, width: 0.046, outline: STRAP_OUTLINE, rows: 34, columns: 8, bend: { arc: 0.35, weight: 1.1, limp: 0.5, wander: 0.05, waves: 1.2, twist: 0.35 }, fold: 0.42, cup: - 0.3, wave: { count: 2.4, height: 0.07 }, ages: { tip: 0.45, edge: 0.06, from: 0.86 }, torn: { count: 0.4, depth: 0.7 }, tiles: 4, vary: 0.2,
};
const WAXYS: Ring = { kind: 'ring', count: [ 24, 34 ], member: WAXY, rise: [ 1.4, - 0.35 ], open: 0.95, radius: [ 0.006, 0.034 ], drop: [ - 0.03, 0.01 ], size: [ 0.55, 1.12 ], age: [ 0.16, 0.56 ], weight: [ 0.5, 1.4 ], lightness: [ 1.1, 0.9 ], vary: 0.28 };
const FLORET_OUTLINE = { widest: 0.62, base: 0.7, tip: 0.42, foot: 0.25 };
/** five broad petals round an eye */
export const FLORET: Shoot = {
	kind: 'shoot', length: 0.022, radius: [ 0.0006, 0.0008 ], surface: 'floret-stalk', sides: 4, steps: 3, bend: { wander: 0.2 }, bare: 0.9, rank: 'spiral', count: 5, crowd: 1, outline: { widest: 0.5, base: 0.2, tip: 0.2, foot: 0.95, end: 0.95 }, angle: [ 1.32, 1.2 ], vary: 0.16, terminal: false,
	member: { kind: 'blade', surface: 'floret', length: 0.0135, width: 0.0118, outline: FLORET_OUTLINE, rows: 6, columns: 6, bend: { arc: 0.4 }, fold: 0.12, cup: - 0.35, wave: { count: 1.2, height: 0.08 }, tiles: 4, vary: 0.16 },
};
export const HEAD: Shoot = {
	kind: 'shoot', length: 0.105, radius: [ 0.0026, 0.0012 ], surface: 'floret-stalk', sides: 5, steps: 6, bend: { arc: - 0.3, wander: 0.12 }, bare: 0.6, rank: 'spiral', count: 34, crowd: 1.1, outline: { widest: 0.6, base: 0.3, tip: 0.3, foot: 0.8, end: 0.9 }, narrow: 0.4, angle: [ 1.8, 0.2 ], member: FLORET, terminal: true, vary: 0.24, aged: - 0.2,
};
const DOME: Shoot = {
	kind: 'shoot', length: 0.4, radius: [ 0.009, 0.005 ], surface: 'floret-stalk', sides: 8, steps: 16, bend: { arc: - 0.3, wander: 0.05 }, bare: 0.66, rank: 'spiral', count: 13, crowd: 1.1, outline: { widest: 0.2, base: 0.3, tip: 0.5, foot: 1, end: 0.72 }, angle: [ 1.15, 0.3 ], member: HEAD, terminal: true, vary: 0.2,
};
export const WALL_FLOWER: PlantNumbers = {
	name: 'wall-flower', habit: 'clump', perched: true, crowns: [ 1, 1 ], spread: 0, vary: 0.12,
	rings: [
		WAXYS,
		{ ...WAXYS, count: [ 4, 8 ], member: { ...WAXY, width: 0.03, fold: 0.8, cup: 0.9, crumple: { height: 0.2, size: 1.4 }, bend: { arc: 0.3, weight: 2.4, wander: 0.1, twist: 1 }, torn: { count: 2, depth: 1 } }, rise: [ - 0.3, - 1.1 ], radius: [ 0.03, 0.036 ], drop: [ 0.01, 0.03 ], size: [ 0.7, 1 ], age: [ 0.84, 1 ], vary: 0.4 },
		{ kind: 'ring', count: [ 1, 2 ], member: DOME, rise: [ 1.45, 1.1 ], radius: [ 0, 0.01 ], size: [ 0.9, 1.15 ], age: [ 0.1, 0.4 ], vary: 0.12 },
		{ kind: 'ring', count: [ 26, 40 ], member: { ...ROOTLET, length: 0.16 }, rise: [ 0.1, - 1.3 ], radius: [ 0.01, 0.04 ], drop: [ 0, 0.05 ], size: [ 0.4, 1.7 ], age: [ 0.4, 1 ], vary: 0.7 },
	],
	surfaces: {
		waxy: { ...LEAFLET_SHEET, ages: [ [ 0.27, 0.37, 0.33 ], [ 0.2, 0.295, 0.28 ], [ 0.14, 0.22, 0.215 ], [ 0.27, 0.25, 0.19 ], [ 0.3, 0.22, 0.14 ], [ 0.18, 0.125, 0.08 ] ], through: [ 1.1, 1.4, 0.7 ], share: 0.36, gloss: 0.5, shine: 0.32, paint: { veins: 'parallel', outline: STRAP_OUTLINE, aspect: 12, pairs: 11, midrib: 0.06, spots: 4, holes: 0.12, streaks: 0.2, tiles: 4, size: 1024 }, relief: 0.0006, mottle: 0.24, vein: [ 1.12, 1.1, 1.08 ] },
		floret: {
			kind: 'sheet', ages: [ [ 0.68, 0.52, 0.86 ], [ 0.62, 0.42, 0.84 ], [ 0.54, 0.32, 0.78 ], [ 0.6, 0.42, 0.7 ], [ 0.5, 0.36, 0.36 ], [ 0.3, 0.2, 0.14 ] ], through: [ 1.1, 0.95, 1.15 ], share: 0.52, gloss: 0.6, shine: 0.18, matt: 0.7, pale: 1.08,
			paint: { veins: 'parallel', outline: FLORET_OUTLINE, aspect: 1.15, pairs: 5, midrib: 0.05, tiles: 4, size: 128 }, relief: 0.00008, mottle: 0.12, vein: [ 0.78, 0.66, 0.9 ],
		},
		'floret-stalk': { ...STALK, ages: [ [ 0.24, 0.27, 0.13 ], [ 0.22, 0.22, 0.13 ], [ 0.22, 0.16, 0.13 ], [ 0.18, 0.12, 0.1 ], [ 0.12, 0.08, 0.06 ], [ 0.06, 0.045, 0.034 ] ] }, vine: VINE,
	},
};

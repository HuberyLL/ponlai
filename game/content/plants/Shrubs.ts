// Small trees and shrubs of the forest's floor: a crooked little fig in its moss, a clump of thin
// stems under great hanging leaves, and a shrub of small round ones.
import type { Blade, PlantNumbers, Rind, Sheet, Shoot } from '../../../packages/render/plants.ts';
import { CUSHION_MOSS, MOSS_STEM } from './Ground.ts';
import { CANOPY_TREE, LAUREL_TREE } from './Trees.ts';
import { CRISP_SHEET, HANGING_MOSS, PERCHED, PERCH_SURFACES } from './Vines.ts';

const LEAVES = LAUREL_TREE.surfaces.leaf as Sheet, BARK = CANOPY_TREE.surfaces.bark, TWIG = CANOPY_TREE.surfaces.twig;

// ---- the little fig (Ficus microcarpa): 3 to 5 m, limbs that turn at every fork, leaves of 6 to 9 cm in tufts on their ends
const FIG_OUTLINE = { widest: 0.52, base: 0.62, tip: 0.75 };
const FIG_LEAF: Blade = {
	kind: 'blade', surface: 'leaf', length: 0.074, width: 0.031, outline: FIG_OUTLINE, rows: 8, columns: 4, bend: { arc: 0.35, weight: 0.5, limp: 0.3 }, fold: 0.2, cup: - 0.25, wave: { count: 1.4, height: 0.07 }, ages: { tip: 0.04 }, stalk: { length: 0.012, radius: 0.0007, surface: 'twig' }, tiles: 4, vary: 0.26,
};
const FIG_SIDE: Shoot = {
	kind: 'shoot', length: 0.1, radius: [ 0.0022, 0.0012 ], surface: 'twig', sides: 4, steps: 5, bend: { wander: 0.25, weight: - 0.3 }, bare: 0.2, rank: 'spiral', count: 8, crowd: 1.3,
	outline: { widest: 0.45, base: 0.4, tip: 0.4, foot: 0.7, end: 0.5 }, angle: [ 1.25, 0.5 ], light: 0.6, member: FIG_LEAF, terminal: true, vary: 0.26, aged: - 0.22,
};
const FIG_SPRAY: Shoot = { ...FIG_SIDE, length: 0.24, radius: [ 0.0045, 0.002 ], steps: 7, bend: { wander: 0.3, waves: 1.2, weight: - 0.2 }, bare: 0.25, count: 5, member: FIG_SIDE, aged: - 0.05 };
export const LITTLE_FIG: PlantNumbers = {
	...CANOPY_TREE, name: 'little-fig', height: 4.4, fork: 0.75, stems: 2, apart: 0.55,
	limbs: { count: 3, angle: [ 0.4, 1.3 ], bare: 0.5, every: [ 0.62, 0.42 ], side: 0.42, fork: 0.95, turn: 0.55, orders: 2, rise: 0.12 },
	crown: { radius: 2.7, depth: 3, lobes: 14, lobe: [ 0.12, 0.19 ], flat: 0.6, uneven: 0.75 }, light: 120, step: 0.075, keep: 0.35, waver: 0.62, rise: 0.02, twig: 0.0042, pipe: 1.95,
	age: [ 0.8, 0.5 ], flare: { by: 0.8, over: 0.22, roots: 5 }, relief: { across: 26, depth: 0.004, run: 0.22, broken: 0.8, fine: 0.007 },
	dress: [
		{ member: MOSS_STEM, repeat: 24, per: 1500, girth: 0.05, slant: [ - 0.4, 0.9 ], top: 0.6, size: [ 0.7, 1.7 ], age: [ 0.3, 0.7 ], stands: { over: 0.35, share: 0.6 } },
		{ member: HANGING_MOSS, repeat: 10, per: 40, girth: 0.05, slant: [ 0.2, 1.1 ], size: [ 0.5, 1.5 ], age: [ 0.35, 0.8 ], stands: { over: 0.35, share: 0.45 } },
		{ member: PERCHED, around: true, repeat: 5, per: 0.22, slant: [ 0, 0.4 ], size: [ 0.35, 0.75 ], age: [ 0, 1 ], stands: { over: 1, share: 0.5 } },
	],
	spray: { shoot: FIG_SPRAY, variants: 9, size: [ 0.6, 1.1 ], below: 0.014, share: 0.6, per: 1, out: 0.6, sky: 0.9, age: [ 0.32, 0.62 ] }, shade: 16,
	surfaces: { leaf: { ...LEAVES, gloss: 0.42, shine: 0.35, paint: { ...LEAVES.paint, outline: FIG_OUTLINE, aspect: 2.4, pairs: 8 } }, twig: TWIG, bark: BARK, moss: CUSHION_MOSS.surfaces.moss, 'moss-stem': CUSHION_MOSS.surfaces[ 'moss-stem' ], crisp: CRISP_SHEET, ...PERCH_SURFACES },
};

// ---- the umbrella-leaf: five to eight stems from one foot, each under tiers of hanging leaves of 30 to 45 cm
const DROOP_OUTLINE = { widest: 0.4, base: 0.62, tip: 1.15 };
const DROOP_LEAF: Blade = {
	kind: 'blade', surface: 'droop', length: 0.52, width: 0.205, outline: DROOP_OUTLINE, rows: 40, columns: 12,
	bend: { arc: 0.3, weight: 1.1, limp: - 0.2, wander: 0.04, twist: 0.25 }, fold: 0.26, cup: - 0.45, wave: { count: 1.8, height: 0.09 }, pucker: { count: 10, height: 0.07, climb: 0.8 }, ages: { tip: 0.1, edge: 0.04, from: 0.7 }, torn: { count: 0.25, depth: 0.6 }, stalk: { length: 0.12, radius: 0.0034, surface: 'petiole' }, rib: { radius: 0.0032, surface: 'petiole' }, tiles: 4, vary: 0.2,
};
const DROOP_STEM: Shoot = {
	kind: 'shoot', length: 3.1, radius: [ 0.032, 0.013 ], surface: 'stem', sides: 18, steps: 50, joints: { every: 0.1, depth: 0.05 }, bend: { arc: 0.3, wander: 0.3, waves: 1.6 },
	bare: 0.74, rank: 'spiral', count: 21, crowd: 1.3, outline: { widest: 0.4, base: 0.35, tip: 0.4, foot: 0.78, end: 0.6 }, angle: [ 1.75, 0.45 ], light: 0.75, member: DROOP_LEAF, vary: 0.2, missing: 0.03, aged: - 0.2, woody: 0.35,
};
export const UMBRELLA_LEAF: PlantNumbers = {
	name: 'umbrella-leaf', habit: 'clump', crowns: [ 1, 1 ], spread: 0, vary: 0.12,
	rings: [ { kind: 'ring', count: [ 10, 14 ], member: DROOP_STEM, rise: [ 1.55, 1.22 ], radius: [ 0.05, 0.3 ], size: [ 1.04, 0.74 ], age: [ 0.42, 0.56 ], vary: 0.2 } ],
	surfaces: {
		droop: { ...LEAVES, ages: [ [ 0.12, 0.19, 0.04 ], [ 0.06, 0.12, 0.03 ], [ 0.026, 0.07, 0.024 ], [ 0.14, 0.13, 0.03 ], [ 0.22, 0.12, 0.05 ], [ 0.1, 0.06, 0.035 ] ], gloss: 0.4, shine: 0.45, through: [ 1.4, 1.8, 0.4 ], paint: { veins: 'pinnate', outline: DROOP_OUTLINE, aspect: 2.65, pairs: 10, climb: 0.8, swing: 1, net: 40, midrib: 0.045, quilt: 0.9, spots: 5, holes: 0.35, tiles: 4, size: 1024 }, relief: 0.002, mottle: 0.18, vein: [ 1.4, 1.3, 1.2 ] },
		petiole: { ...TWIG, ages: [ [ 0.14, 0.2, 0.06 ], [ 0.12, 0.17, 0.05 ], [ 0.1, 0.13, 0.045 ], [ 0.12, 0.09, 0.04 ], [ 0.09, 0.055, 0.03 ], [ 0.05, 0.032, 0.02 ] ], gloss: 0.45, shine: 0.4 } as Rind,
		stem: { kind: 'rind', ages: [ [ 0.12, 0.15, 0.06 ], [ 0.13, 0.13, 0.07 ], [ 0.14, 0.12, 0.08 ], [ 0.13, 0.1, 0.07 ], [ 0.09, 0.068, 0.047 ], [ 0.045, 0.034, 0.025 ] ], gloss: 0.7, shine: 0.2, paint: { fibres: 24, long: 6, rough: 0.35, cracks: 0.3, pits: 0.4, size: 512 }, relief: 0.0008, mottle: 0.35, weather: { damp: 0.5, algae: 0.45, lichen: 0.5 } },
	},
};

// ---- the small-leaved shrub (Buxus, Vaccinium): 40 to 90 cm, upright spikes close set with round leaves of 1.5 to 2 cm
const BOX_OUTLINE = { widest: 0.55, base: 0.5, tip: 0.4 };
const BOX_LEAF: Blade = {
	kind: 'blade', surface: 'box', length: 0.0195, width: 0.0136, outline: BOX_OUTLINE, rows: 8, columns: 4, bend: { arc: 0.35, twist: 0.1 }, fold: 0.22, cup: - 0.35, ages: { edge: 0.04 }, stalk: { length: 0.002, radius: 0.0005, surface: 'twiglet' }, tiles: 4, vary: 0.25,
};
const BOX_SIDE: Shoot = {
	kind: 'shoot', length: 0.13, radius: [ 0.0013, 0.0007 ], surface: 'twiglet', sides: 4, steps: 8, bend: { arc: - 0.45, wander: 0.14, waves: 1.2 }, bare: 0.08, rank: 'crossed', count: 13, crowd: 1.2,
	outline: { widest: 0.4, base: 0.4, tip: 0.5, foot: 0.7, end: 0.42 }, angle: [ 1.3, 0.65 ], light: 0.35, member: BOX_LEAF, terminal: true, vary: 0.24, missing: 0.04, aged: - 0.26,
};
const BOX_STEM: Shoot = {
	kind: 'shoot', length: 0.62, radius: [ 0.0046, 0.0012 ], surface: 'twiglet', sides: 6, steps: 24, bend: { arc: 0.25, wander: 0.14, waves: 1.6 }, bare: 0.14, rank: 'spiral', count: 19, crowd: 1.05,
	outline: { widest: 0.3, base: 0.4, tip: 0.5, foot: 0.7, end: 0.55 }, angle: [ 0.95, 0.35 ], member: BOX_SIDE, terminal: true, vary: 0.26, missing: 0.05, aged: - 0.12, woody: 0.5,
};
export const SMALL_LEAF_SHRUB: PlantNumbers = {
	name: 'small-leaf-shrub', habit: 'clump', crowns: [ 3, 5 ], spread: 0.16, vary: 0.09,
	rings: [ { kind: 'ring', count: [ 11, 16 ], member: BOX_STEM, rise: [ 1.52, 0.72 ], open: 0.8, radius: [ 0.008, 0.06 ], size: [ 0.55, 1.15 ], age: [ 0.42, 0.6 ], vary: 0.34 } ],
	surfaces: {
		box: { ...LEAVES, ages: [ [ 0.27, 0.34, 0.045 ], [ 0.12, 0.2, 0.03 ], [ 0.036, 0.088, 0.02 ], [ 0.14, 0.13, 0.03 ], [ 0.2, 0.1, 0.04 ], [ 0.1, 0.06, 0.035 ] ], gloss: 0.42, shine: 0.32, through: [ 1.7, 1.7, 0.3 ], paint: { veins: 'pinnate', outline: BOX_OUTLINE, aspect: 1.43, pairs: 5, climb: 0.9, swing: 0.8, net: 14, midrib: 0.07, quilt: 0.5, spots: 1.5, tiles: 4, size: 256 }, relief: 0.0003, mottle: 0.16, vein: [ 1.3, 1.2, 1.15 ] },
		twiglet: { ...TWIG, ages: [ [ 0.17, 0.2, 0.06 ], [ 0.14, 0.15, 0.05 ], [ 0.1, 0.085, 0.04 ], [ 0.08, 0.058, 0.036 ], [ 0.06, 0.044, 0.03 ], [ 0.04, 0.03, 0.022 ] ] } as Rind,
	},
};

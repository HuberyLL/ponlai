// The forest's round-crowned trees: broadleaves of 12 to 25 m (Ficus, Syzygium, Litsea), one or two
// stems, wide crowns of many domes, leaves of 7 to 10 cm on the outer twigs only.
import type { Blade, PlantNumbers, Rind, Sheet, Shoot } from '../../render/plants.ts';
import { CUSHION_MOSS, MOSS_STEM } from './Ground.ts';

const OUTLINE = { widest: 0.48, base: 0.7, tip: 0.85 };
const LEAF: Blade = {
	kind: 'blade', surface: 'leaf', length: 0.08, width: 0.029, outline: OUTLINE, rows: 7, columns: 4,
	bend: { arc: 0.45, weight: 0.7, limp: 0.45 }, fold: 0.24, cup: - 0.3, wave: { count: 1.8, height: 0.1 }, ages: { tip: 0.04 }, stalk: { length: 0.012, radius: 0.0008, surface: 'twig' }, tiles: 4, vary: 0.26,
};
const SIDE: Shoot = {
	kind: 'shoot', length: 0.15, radius: [ 0.0022, 0.0011 ], surface: 'twig', sides: 4, steps: 6, bend: { wander: 0.2, weight: - 0.35 }, bare: 0.22, rank: 'spiral', count: 9, crowd: 1.3, outline: { widest: 0.4, base: 0.4, tip: 0.4, foot: 0.75, end: 0.55 }, angle: [ 1.3, 0.55 ], light: 0.55, member: LEAF, terminal: true, vary: 0.25, aged: - 0.2,
};
const SPRAY: Shoot = {
	kind: 'shoot', length: 0.44, radius: [ 0.0052, 0.0022 ], surface: 'twig', sides: 5, steps: 8, bend: { wander: 0.2, waves: 1.2, weight: - 0.3 }, bare: 0.2, rank: 'spiral', count: 7, crowd: 1.15, outline: { widest: 0.35, base: 0.4, tip: 0.5, foot: 0.75, end: 0.55 }, angle: [ 1.05, 0.6 ], member: SIDE, terminal: true, vary: 0.25, aged: - 0.06,
};
const LEAVES: Sheet = {
	kind: 'sheet', ages: [ [ 0.17, 0.145, 0.042 ], [ 0.092, 0.122, 0.022 ], [ 0.045, 0.08, 0.016 ], [ 0.16, 0.14, 0.026 ], [ 0.24, 0.1, 0.04 ], [ 0.1, 0.06, 0.035 ] ],
	through: [ 1.9, 1.85, 0.4 ], share: 0.48, gloss: 0.58, shine: 0.16, matt: 0.75, pale: 1.08,
	paint: { veins: 'pinnate', outline: OUTLINE, aspect: 3.0, pairs: 9, climb: 0.75, swing: 1, net: 30, midrib: 0.05, quilt: 0.7, spots: 2, tiles: 4, size: 256 }, relief: 0.0006, mottle: 0.16, vein: [ 1.3, 1.2, 1.15 ],
};
const TWIG: Rind = {
	kind: 'rind', ages: [ [ 0.06, 0.065, 0.025 ], [ 0.055, 0.055, 0.025 ], [ 0.05, 0.043, 0.026 ], [ 0.045, 0.035, 0.024 ], [ 0.038, 0.029, 0.02 ], [ 0.03, 0.023, 0.017 ] ], gloss: 0.8, paint: { fibres: 18, long: 6, rough: 0.5, size: 256 }, relief: 0.0005, mottle: 0.2,
};
const BARK: Rind = {
	kind: 'rind', ages: [ [ 0.06, 0.06, 0.034 ], [ 0.065, 0.057, 0.036 ], [ 0.07, 0.057, 0.038 ], [ 0.07, 0.054, 0.037 ], [ 0.045, 0.035, 0.025 ], [ 0.025, 0.02, 0.015 ] ], gloss: 0.9, shine: 0.1,
	paint: { fibres: 26, long: 3, rough: 0.5, cracks: 0.8, fissures: 12, pits: 0.7, plates: { across: 5, peel: 0.35 }, size: 1024 }, relief: 0.008, mottle: 0.5, weather: { damp: 0.7, algae: 0.75, lichen: 0.28 },
};
export const CANOPY_TREE: PlantNumbers = {
	name: 'canopy-tree', habit: 'branched', height: 15, fork: 2.2, stems: 2, apart: 0.5,
	limbs: { count: 4, angle: [ 0.35, 1.1 ], bare: 2, every: [ 1.4, 1 ], side: 0.4, fork: 0.85, turn: 0.32, orders: 2, rise: 0.05 },
	crown: { radius: 11, depth: 6.5, lobes: 62, lobe: [ 0.1, 0.17 ], flat: 0.7, uneven: 1.4 }, light: 420, step: 0.19, keep: 0.42, waver: 0.42, rise: 0.02, twig: 0.0085, pipe: 2,
	surface: 'bark', age: [ 0.8, 0.45 ], flare: { by: 0.9, over: 0.55, roots: 5 }, relief: { across: 11, depth: 0.012, run: 0.4, broken: 0.8, fine: 0.012 },
	dress: [ { member: MOSS_STEM, repeat: 24, per: 260, girth: 0.05, slant: [ - 0.4, 0.9 ], top: 0.8, size: [ 0.8, 2 ], age: [ 0.3, 0.7 ], stands: { over: 0.5, share: 0.42 } } ], spray: { shoot: SPRAY, variants: 9, size: [ 0.6, 1.05 ], below: 0.028, share: 1, per: 2, out: 0.5, sky: 0.9, age: [ 0.2, 0.6 ] }, shade: 30,
	surfaces: { leaf: LEAVES, twig: TWIG, bark: BARK, moss: CUSHION_MOSS.surfaces.moss, 'moss-stem': CUSHION_MOSS.surfaces[ 'moss-stem' ] },
};

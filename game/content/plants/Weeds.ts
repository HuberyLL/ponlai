// The grasses beside the soft one: a sward with small violet flowers in it, a tall clump under heavy
// plumes, and the weeds that come up in cracks and at the foot of a wall.
import type { Blade, PlantNumbers, Rind, Ring, Sheet, Shoot } from '../../../packages/render/plants.ts';
import { ROUND_LEAF } from './Ground.ts';
import { BLADE_SHEET, TUFT } from './Grass.ts';

const STALK = ROUND_LEAF.surfaces.stalk as Rind, HERB = ROUND_LEAF.surfaces.herb as Sheet, GRASS_BLADE = TUFT.member as Blade;
const FIRM = { widest: 0.3, base: 0.5, tip: 1.05, foot: 0.6 };

// ---- the flowering sward (Sisyrinchium, Liriope): the soft grass with stalks as high as itself, each ending in a loose spike of small violet flowers
const PETAL_OUTLINE = { widest: 0.62, base: 0.8, tip: 0.5, foot: 0.25 };
const PETAL: Blade = { kind: 'blade', surface: 'petal', length: 0.0125, width: 0.0044, outline: PETAL_OUTLINE, rows: 7, columns: 4, bend: { arc: - 0.5 }, fold: 0.1, cup: - 0.3, vary: 0.2 };
/** six petals round a point, on a short stalk */
const FLORET: Shoot = {
	kind: 'shoot', length: 0.006, radius: [ 0.0006, 0.0007 ], surface: 'stalk', sides: 4, steps: 3, bare: 0.86, rank: 'spiral', count: 6, crowd: 1, outline: { widest: 0.5, base: 0.2, tip: 0.2, foot: 0.9, end: 0.9 }, angle: [ 0.6, 0.35 ], member: PETAL, vary: 0.22,
};
const SPIKE: Shoot = {
	kind: 'shoot', length: 0.21, radius: [ 0.0009, 0.0005 ], surface: 'stalk', sides: 5, steps: 14, bend: { arc: 0.25, wander: 0.1 }, bare: 0.72, rank: 'spiral', count: 5, crowd: 1.2, outline: { widest: 0.3, base: 0.4, tip: 0.5, foot: 0.7, end: 0.5 }, angle: [ 0.75, 0.3 ], member: FLORET, terminal: true, vary: 0.3, missing: 0.08, aged: - 0.3,
};
const VIOLET: Sheet = {
	kind: 'sheet', ages: [ [ 0.36, 0.22, 0.42 ], [ 0.42, 0.25, 0.5 ], [ 0.5, 0.33, 0.55 ], [ 0.42, 0.3, 0.38 ], [ 0.26, 0.17, 0.14 ], [ 0.14, 0.09, 0.06 ] ],
	through: [ 1.1, 0.9, 1.15 ], share: 0.5, gloss: 0.55, shine: 0.25, matt: 0.65, pale: 1.1, paint: { veins: 'parallel', outline: PETAL_OUTLINE, aspect: 1.9, pairs: 5, midrib: 0.05, size: 64 }, relief: 0.00004, mottle: 0.16, vein: [ 0.7, 0.55, 0.85 ],
};
export const VIOLET_GRASS: PlantNumbers = {
	name: 'violet-grass', habit: 'patch', radius: 0.3, edge: 0.4, lean: { over: 0.12, angle: 0.3 },
	kinds: [
		{ density: 420, member: { ...TUFT, member: { ...GRASS_BLADE, width: 0.0092, outline: { ...FIRM }, ages: { tip: 0.7, edge: 0.04, from: 0.92 } } }, slant: 0.08, size: [ 0.65, 1.15 ], age: [ 0, 1 ], lightness: [ 0.6, 0.95 ], warmth: [ - 0.5, 0.3 ], stands: { over: 0.2, share: 0.82 } },
		{ density: 300, member: TUFT, slant: 0.22, size: [ 0.35, 0.7 ], age: [ 0, 1 ], lightness: [ 0.8, 1.2 ], warmth: [ - 0.4, 0.4 ] },
		{ density: 130, member: SPIKE, slant: 0.14, size: [ 0.7, 1.15 ], age: [ 0.25, 0.75 ], lightness: [ 0.8, 1.2 ], warmth: [ - 0.4, 0.4 ], stands: { over: 0.16, share: 0.62 } },
		{ density: 700, member: { ...GRASS_BLADE, width: 0.007, vary: 0.5 }, lies: true, slant: 0.12, size: [ 0.35, 0.8 ], age: [ 0.6, 0.9 ] },
	],
	surfaces: { blade: { ...BLADE_SHEET, ages: [ [ 0.12, 0.25, 0.03 ], [ 0.066, 0.17, 0.022 ], [ 0.036, 0.11, 0.016 ], [ 0.07, 0.08, 0.02 ], [ 0.11, 0.06, 0.03 ], [ 0.12, 0.07, 0.045 ] ] }, stalk: STALK, petal: VIOLET },
};

// ---- the plumed grass (Pennisetum, Arundo): a clump of 1.2 to 1.8 m, arching leaves, culms that end in a plume leaning to one side
const LONG_BLADE: Blade = {
	kind: 'blade', surface: 'reed', length: 1.05, width: 0.0145, outline: { widest: 0.25, base: 0.4, tip: 1.1, foot: 0.6 }, rows: 34, columns: 4, bend: { arc: 0.4, weight: 1.5, limp: 1, wander: 0.07, waves: 1.3, twist: 0.7 }, fold: 0.4, ages: { tip: 0.6, edge: 0.05, from: 0.72 }, crumple: { height: 0.4, size: 2, from: 0.86 }, tiles: 4, vary: 0.32,
};
const BRISTLE: Blade = { kind: 'blade', surface: 'awn', length: 0.046, width: 0.0009, outline: { widest: 0.2, base: 0.4, tip: 0.9 }, rows: 4, columns: 2, bend: { arc: 0.3, weight: 0.3 }, vary: 0.4 };
const HUSK: Blade = { kind: 'blade', surface: 'awn', length: 0.024, width: 0.0046, outline: { widest: 0.4, base: 0.5, tip: 0.8 }, rows: 4, columns: 2, bend: { arc: 0.3 }, fold: 0.5, vary: 0.25 };
/** a spikelet: husks in two ranks, and the bristles that stand out of them */
const SPIKELET: Shoot = { kind: 'shoot', length: 0.034, radius: [ 0.0005, 0.0003 ], surface: 'culm', sides: 4, steps: 5, bend: { arc: - 0.25, weight: 0.15 }, bare: 0.1, rank: 'alternate', count: 8, crowd: 1, outline: { widest: 0.4, base: 0.3, tip: 0.4, foot: 0.8, end: 0.6 }, angle: [ 0.42, 0.2 ], member: HUSK, terminal: true, vary: 0.26, fur: { member: BRISTLE, count: 5, over: 0.8, angle: [ 0.12, 0.45 ] } };
const CULM: Shoot = {
	kind: 'shoot', length: 1.45, radius: [ 0.0042, 0.0014 ], surface: 'culm', sides: 8, steps: 44, joints: { every: 0.24, depth: 0.12 }, bend: { arc: 0.3, weight: 0.55, limp: 1.7, wander: 0.05, waves: 1 }, bare: 0.76, rank: 'pairs', count: 34, crowd: 1, outline: { widest: 0.35, base: 0.4, tip: 0.5, foot: 0.5, end: 0.4 }, angle: [ 0.55, 0.3 ], lift: 1.05, member: SPIKELET, terminal: true, vary: 0.2, aged: 0.05,
};
const REED: Ring = { kind: 'ring', count: [ 70, 100 ], member: LONG_BLADE, rise: [ 1.5, 0.75 ], open: 0.8, radius: [ 0.004, 0.09 ], size: [ 0.55, 1.12 ], age: [ 0.24, 0.66 ], weight: [ 0.5, 1.5 ], lightness: [ 1.1, 0.88 ], vary: 0.32 };
export const PLUME_GRASS: PlantNumbers = {
	name: 'plume-grass', habit: 'clump', crowns: [ 2, 3 ], spread: 0.09, vary: 0.14,
	rings: [
		REED,
		{ kind: 'ring', count: [ 9, 14 ], member: CULM, rise: [ 1.52, 1.24 ], radius: [ 0.01, 0.07 ], size: [ 0.72, 1.08 ], age: [ 0.3, 0.72 ], weight: [ 0.8, 1.3 ], vary: 0.3 },
		{ ...REED, count: [ 34, 50 ], member: { ...LONG_BLADE, width: 0.009, bend: { arc: 0.4, weight: 2.6, limp: 0.4, wander: 0.12, waves: 2, twist: 1.2 }, ages: undefined, crumple: { height: 0.5, size: 2 } }, rise: [ 0.7, 0 ], radius: [ 0.05, 0.1 ], size: [ 0.4, 0.85 ], age: [ 0.82, 1 ] },
	],
	surfaces: {
		reed: { ...BLADE_SHEET, ages: [ [ 0.16, 0.26, 0.04 ], [ 0.1, 0.19, 0.03 ], [ 0.055, 0.125, 0.024 ], [ 0.16, 0.15, 0.04 ], [ 0.3, 0.22, 0.11 ], [ 0.24, 0.17, 0.095 ] ], gloss: 0.45, shine: 0.45, through: [ 1.5, 1.4, 0.3 ], paint: { ...BLADE_SHEET.paint, outline: { widest: 0.25, base: 0.4, tip: 1.1, foot: 0.6 }, aspect: 70, pairs: 9, size: 1024 } },
		awn: { ...BLADE_SHEET, ages: [ [ 0.2, 0.31, 0.075 ], [ 0.23, 0.33, 0.09 ], [ 0.29, 0.33, 0.12 ], [ 0.36, 0.31, 0.16 ], [ 0.32, 0.24, 0.14 ], [ 0.2, 0.15, 0.09 ] ], through: [ 1.25, 1.2, 0.5 ], share: 0.5, gloss: 0.5, shine: 0.4, paint: { veins: 'parallel', outline: { widest: 0.4, base: 0.5, tip: 0.8 }, aspect: 3.4, pairs: 5, size: 64 }, relief: 0.00004 },
		culm: { ...STALK, ages: [ [ 0.18, 0.24, 0.08 ], [ 0.17, 0.21, 0.075 ], [ 0.18, 0.18, 0.075 ], [ 0.24, 0.19, 0.1 ], [ 0.22, 0.16, 0.09 ], [ 0.13, 0.09, 0.055 ] ] },
	},
};

// ---- the weeds at a wall's foot: goose grass flat on the ground, plantain rosettes, small herbs, their dead stalks
const FINE_BLADE: Blade = { ...GRASS_BLADE, length: 0.17, width: 0.0042, outline: FIRM, rows: 18, columns: 4, bend: { arc: 0.6, weight: 0.8, limp: 0.7, wander: 0.08, twist: 0.5 }, fold: 0.45, wave: undefined, ages: { tip: 0.6, from: 0.8 }, vary: 0.36 };
const GOOSE: Ring = { kind: 'ring', count: [ 34, 60 ], member: FINE_BLADE, rise: [ 1.45, 0.12 ], open: 0.8, radius: [ 0.002, 0.02 ], size: [ 0.5, 1.15 ], age: [ 0.16, 0.62 ], lightness: [ 1.12, 0.9 ], vary: 0.36 };
const PLANTAIN_OUTLINE = { widest: 0.5, base: 0.75, tip: 0.62, foot: 0.12 };
const PLANTAIN: Blade = {
	kind: 'blade', surface: 'plantain', length: 0.092, width: 0.052, outline: PLANTAIN_OUTLINE, rows: 26, columns: 12, bend: { arc: 0.55, weight: 0.3, limp: 0.3, twist: 0.12 }, fold: 0.2, cup: - 0.35, wave: { count: 1.7, height: 0.12 }, torn: { count: 0.4, depth: 0.6 }, ages: { tip: 0.08, edge: 0.08 }, stalk: { length: 0.03, radius: 0.0016, surface: 'stalk' }, tiles: 4, vary: 0.3,
};
const SEEDS: Shoot = { kind: 'shoot', length: 0.17, radius: [ 0.0011, 0.0009 ], surface: 'stalk', sides: 5, steps: 14, bend: { arc: 0.4, wander: 0.08 }, bare: 0.5, rank: 'spiral', count: 90, crowd: 1, outline: { widest: 0.4, base: 0.3, tip: 0.4, foot: 0.7, end: 0.5 }, angle: [ 0.7, 0.5 ], member: { ...HUSK, length: 0.0038, width: 0.0022, surface: 'blade' }, vary: 0.2, aged: 0.3 };
const ROSETTE: Ring = { kind: 'ring', count: [ 7, 12 ], member: PLANTAIN, rise: [ 1.1, 0.08 ], radius: [ 0.001, 0.007 ], size: [ 0.45, 1.15 ], age: [ 0.2, 0.72 ], vary: 0.3 };
export const WEEDS: PlantNumbers = {
	name: 'weeds', habit: 'patch', radius: 0.32, edge: 0.4,
	kinds: [
		{ density: 56, member: GOOSE, slant: 0.1, size: [ 0.7, 2.1 ], age: [ 0, 1 ], lightness: [ 0.85, 1.2 ], warmth: [ - 0.4, 0.5 ], stands: { over: 0.3, share: 0.72 } },
		{ density: 30, member: { kind: 'cluster', rings: [ ROSETTE, { kind: 'ring', count: [ 0, 5 ], member: SEEDS, rise: [ 1.4, 0.9 ], radius: [ 0.001, 0.005 ], size: [ 0.6, 1.1 ], age: [ 0.35, 0.8 ], vary: 0.3 } ] }, slant: 0.08, size: [ 0.5, 1.3 ], age: [ 0, 1 ], lightness: [ 0.85, 1.15 ], warmth: [ - 0.3, 0.5 ] },
		...( ROUND_LEAF.habit === 'patch' ? [ { ...ROUND_LEAF.kinds[ 0 ], density: 60, size: [ 0.3, 0.7 ] as const } ] : [] ),
		{ density: 420, member: { ...TUFT, count: [ 2, 5 ] }, slant: 0.5, size: [ 0.16, 0.34 ], age: [ 0, 1 ], stands: { over: 0.12, share: 0.5 } },
		{ density: 130, member: FINE_BLADE, lies: true, size: [ 0.4, 1 ], age: [ 0.8, 1 ] },
	],
	surfaces: {
		blade: { ...BLADE_SHEET, ages: [ [ 0.17, 0.3, 0.035 ], [ 0.105, 0.215, 0.026 ], [ 0.062, 0.145, 0.02 ], [ 0.15, 0.14, 0.035 ], [ 0.25, 0.17, 0.08 ], [ 0.17, 0.115, 0.06 ] ] }, stalk: STALK, herb: HERB,
		plantain: { ...HERB, ages: [ [ 0.17, 0.27, 0.05 ], [ 0.1, 0.18, 0.036 ], [ 0.058, 0.115, 0.03 ], [ 0.17, 0.15, 0.04 ], [ 0.24, 0.13, 0.05 ], [ 0.1, 0.06, 0.035 ] ], paint: { veins: 'parallel', outline: PLANTAIN_OUTLINE, aspect: 1.77, pairs: 4, midrib: 0.05, spots: 5, holes: 0.5, tiles: 4, size: 512 }, relief: 0.0009, vein: [ 1.35, 1.25, 1.2 ] },
	},
};

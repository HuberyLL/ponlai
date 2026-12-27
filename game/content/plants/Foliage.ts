// Great leaves and coloured ones: the leaf one stands under, the herb with its paper lanterns, blades
// that shimmer, dark blades with red margins, the stem of toothed leaves, the violet rosettes, the
// silver plumes, the great crozier, the blue shrub and the silver rush.
import type { Blade, PlantNumbers, Rind, Ring, Sheet, Shoot, Turned } from '../../../packages/render/plants.ts';
import { ROUND_LEAF } from './Ground.ts';
import { LEAFLET_SHEET, RACHIS } from './Palms.ts';
import { EVEN, stalk } from './Stalk.ts';
import { ROOTLET, VINE } from './Vines.ts';

const HERB = ROUND_LEAF.surfaces.herb as Sheet, STALK = ROUND_LEAF.surfaces.stalk as Rind;

// ---- the great leaf (Colocasia gigantea, Gunnera): four to six blades of 2 to 3.8 m on stalks as thick as an arm, their veins pale and raised, light through them
const GREAT_OUTLINE = { widest: 0.34, base: 0.42, tip: 0.82, foot: 0.2 };
const GREAT_BLADE: Blade = {
	kind: 'blade', surface: 'great', length: 3.5, width: 2.45, outline: GREAT_OUTLINE, rows: 130, columns: 52, lean: - 0.34, bend: { arc: 0.75, weight: 0.5, limp: 0.4, wander: 0.05, twist: 0.12 }, fold: 0.2, cup: - 0.4,
	wave: { count: 3.4, height: 0.055 }, pucker: { count: 9, height: 0.05, climb: 0.75 }, margin: { kind: 'round', count: 9, depth: 0.05, uneven: 0.7 }, torn: { count: 0.5, depth: 0.5 }, ages: { tip: 0.1, edge: 0.13 }, rib: { radius: 0.022, surface: 'rib' }, tiles: 1, vary: 0.14,
};
const GREAT_STALK: Shoot = stalk( { length: 3.2, radius: [ 0.062, 0.029 ], surface: 'stalk', sides: 20, steps: 44, groove: 0.25, bend: { arc: 1.75, limp: 4.5, wander: 0.05 }, terminal: GREAT_BLADE, vary: 0.14 } );
export const GREAT_LEAF: PlantNumbers = {
	name: 'great-leaf', habit: 'clump', crowns: [ 1, 1 ], spread: 0, vary: 0.12,
	rings: [
		{ kind: 'ring', count: [ 4, 6 ], member: GREAT_STALK, rise: [ 1.52, 1.12 ], open: 0.9, radius: [ 0.05, 0.16 ], size: [ 0.55, 1.08 ], age: [ 0.12, 0.42 ], lightness: [ 1.08, 0.94 ], vary: 0.26 },
		{ kind: 'ring', count: [ 9, 13 ], member: { kind: 'blade', surface: 'husk', length: 0.5, width: 0.17, outline: { widest: 0.3, base: 0.3, tip: 1.1, foot: 0.8 }, rows: 14, columns: 10, bend: { arc: 0.3, weight: 0.5, wander: 0.1 }, fold: 0.3, cup: 1, crumple: { height: 0.1, size: 1.4 }, vary: 0.4 }, rise: [ 1.5, 0.7 ], radius: [ 0.07, 0.2 ], size: [ 0.5, 1.2 ], age: [ 0.7, 1 ], vary: 0.4 },
	],
	surfaces: {
		great: {
			...HERB, ages: [ [ 0.15, 0.19, 0.034 ], [ 0.085, 0.125, 0.022 ], [ 0.047, 0.078, 0.017 ], [ 0.16, 0.13, 0.028 ], [ 0.19, 0.11, 0.04 ], [ 0.1, 0.062, 0.03 ] ], through: [ 2.3, 2, 0.42 ], share: 0.5, gloss: 0.5, shine: 0.25, pale: 1.3,
			paint: { veins: 'pinnate', outline: GREAT_OUTLINE, aspect: 1.44, pairs: 8, climb: 0.62, swing: 1.3, net: 13, threads: 0.3, midrib: 0.026, quilt: 0.8, spots: 9, holes: 0.35, tiles: 1, size: 4096 }, relief: 0.014, mottle: 0.22, vein: [ 2.5, 2.1, 2.3 ], clear: 1.05,
		},
		rib: { ...STALK, ages: [ [ 0.46, 0.5, 0.14 ], [ 0.42, 0.46, 0.13 ], [ 0.38, 0.4, 0.12 ], [ 0.34, 0.27, 0.1 ], [ 0.2, 0.13, 0.06 ], [ 0.09, 0.06, 0.036 ] ], gloss: 0.45, flesh: { share: 0.9, deep: 0.05 } },
		stalk: { ...STALK, ages: [ [ 0.3, 0.38, 0.13 ], [ 0.26, 0.33, 0.12 ], [ 0.22, 0.27, 0.1 ], [ 0.2, 0.17, 0.08 ], [ 0.14, 0.09, 0.05 ], [ 0.07, 0.05, 0.034 ] ], gloss: 0.42, shine: 0.4, paint: { fibres: 26, long: 14, rough: 0.12, cracks: 0.1, pits: 0.3, size: 1024 }, relief: 0.0012 },
		husk: { ...LEAFLET_SHEET, ages: [ [ 0.3, 0.3, 0.1 ], [ 0.27, 0.24, 0.09 ], [ 0.25, 0.19, 0.09 ], [ 0.2, 0.13, 0.07 ], [ 0.14, 0.086, 0.05 ], [ 0.07, 0.046, 0.03 ] ], paint: { ...LEAFLET_SHEET.paint, outline: { widest: 0.3, base: 0.3, tip: 1.1, foot: 0.8 }, aspect: 3 } },
	},
};

// ---- the lantern herb (Physalis alkekengi, enlarged): 0.9 to 1.3 m, stems that bow under broad ink-green leaves, and by each leaf and all along the stems' bare ends papery lanterns of 8 cm on threads, each with its berry in it: green at the tip, then yellow, ripe ones orange red, some of the oldest bleached
const LANTERN_LEAF_OUTLINE = { widest: 0.36, base: 0.52, tip: 0.95, foot: 0.1 };
const LANTERN_LEAF: Blade = {
	kind: 'blade', surface: 'ink', length: 0.27, width: 0.178, outline: LANTERN_LEAF_OUTLINE, rows: 72, columns: 24, bend: { arc: 0.5, weight: 0.75, limp: 0.5, wander: 0.05, twist: 0.25 }, fold: 0.26, cup: - 0.3, lean: 0.12,
	wave: { count: 2.2, height: 0.09 }, pucker: { count: 6, height: 0.05, climb: 0.8 }, margin: { kind: 'teeth', count: 5, depth: 0.17, uneven: 0.75 }, torn: { count: 0.14, depth: 0.5 }, ages: { tip: 0.1, edge: 0.06 }, rib: { radius: 0.0021, surface: 'stalk' }, tiles: 2, vary: 0.22,
};
/** The berry first, then the lantern round it: one section through both. */
const LANTERN: Turned = {
	kind: 'turned', surface: 'berry', inside: 'lantern', rim: 10, length: 0.082, radius: 0.0325,
	section: [
		[ 0.46, 0 ], [ 0.455, 0.09 ], [ 0.43, 0.2 ], [ 0.385, 0.29 ], [ 0.32, 0.34 ], [ 0.25, 0.34 ], [ 0.185, 0.29 ], [ 0.14, 0.2 ], [ 0.115, 0.1 ], [ 0.11, 0.02 ],
		[ 0.085, 0 ], [ 0.06, 0.16 ], [ 0.012, 0.4 ], [ 0.018, 0.68 ], [ 0.12, 0.92 ], [ 0.31, 1 ], [ 0.54, 0.86 ], [ 0.74, 0.58 ], [ 0.89, 0.29 ], [ 0.97, 0.11 ], [ 1, 0 ],
	],
	rows: 4, sides: 60, bend: { arc: 0.14 }, furrows: [ { count: 5, depth: - 0.17, from: 11, to: 19.8 }, { count: 5, depth: 0.045, from: 11, to: 19.8, thin: 1 } ], lumps: { across: 1.6, height: 0.045 }, tiles: [ 5, 2 ], vary: 0.22,
};
const LANTERN_THREAD: Shoot = stalk( { length: 0.042, radius: [ 0.0015, 0.0013 ], surface: 'stalk', sides: 6, steps: 9, bend: { arc: 0.3, weight: 3.4, limp: - 0.3, wander: 0.05 }, terminal: LANTERN, vary: 0.42 } );
/** a leaf on its stalk, and beside the stalk's foot a lantern, or none, or two */
const LANTERN_NODE: Shoot = {
	kind: 'shoot', length: 0.095, radius: [ 0.0036, 0.0025 ], surface: 'stalk', sides: 7, steps: 10, groove: 0.2, bend: { arc: 0.2, weight: 0.2, wander: 0.06 }, bare: 0, rank: 'alternate', count: 2, crowd: 0.16, outline: EVEN, angle: [ 1.1, 0.9 ], lift: - 0.3, member: LANTERN_THREAD, terminal: LANTERN_LEAF, vary: 0.2, missing: 0.55,
};
/** the stem's end, its leaves gone: lanterns alone, the smallest and greenest at the tip */
const LANTERN_STRING: Shoot = {
	kind: 'shoot', length: 0.56, radius: [ 0.0044, 0.0018 ], surface: 'stalk', sides: 8, steps: 28, joints: { every: 0.062, depth: 0.12 }, bend: { arc: 0.35, weight: 1.05, limp: 0.35, wander: 0.05, waves: 1.6 }, bare: 0.05, rank: 'alternate', count: 8, crowd: 1, outline: { widest: 0.26, base: 0.4, tip: 0.6, foot: 0.8, end: 0.34 },
	angle: [ 1, 0.8 ], lift: - 0.35, member: LANTERN_THREAD, vary: 0.26, missing: 0.12, aged: - 0.42,
};
const LANTERN_STEM: Shoot = {
	kind: 'shoot', length: 0.82, radius: [ 0.0092, 0.0046 ], surface: 'stalk', sides: 11, steps: 32, joints: { every: 0.105, depth: 0.16 }, bend: { arc: 0.5, weight: 0.16, limp: 0.9, wander: 0.06, waves: 1.4 }, bare: 0.18, rank: 'alternate', count: 7, crowd: 1.05, outline: { widest: 0.35, base: 0.5, tip: 0.45, foot: 0.75, end: 0.74 },
	angle: [ 1.05, 0.85 ], lift: 0.16, member: LANTERN_NODE, terminal: LANTERN_STRING, vary: 0.17, missing: 0.03, aged: - 0.03, woody: 0.12,
};
export const LANTERN_HERB: PlantNumbers = {
	name: 'lantern-herb', habit: 'clump', crowns: [ 1, 2 ], spread: 0.24, vary: 0.12,
	rings: [
		{ kind: 'ring', count: [ 7, 10 ], member: LANTERN_STEM, rise: [ 1.54, 1.2 ], open: 0.8, radius: [ 0.012, 0.11 ], size: [ 0.94, 0.7 ], age: [ 0.56, 0.72 ], lightness: [ 1.06, 0.94 ], vary: 0.24 },
		// (leaves straight from the ground)
		{ kind: 'ring', count: [ 6, 10 ], member: stalk( { length: 0.26, radius: [ 0.0056, 0.0038 ], surface: 'stalk', sides: 8, steps: 14, groove: 0.2, bend: { arc: 0.4, weight: 0.25, wander: 0.05 }, terminal: { ...LANTERN_LEAF, length: 0.34, width: 0.23 }, vary: 0.24 } ), rise: [ 1.35, 0.6 ], radius: [ 0.02, 0.12 ], size: [ 0.75, 1.15 ], age: [ 0.35, 0.66 ], vary: 0.3 },
		{ kind: 'ring', count: [ 2, 4 ], member: { ...LANTERN_LEAF, fold: 0.5, cup: 0.9, bend: { arc: 0.5, weight: 2.2, twist: 0.8 }, crumple: { height: 0.2, size: 0.8 }, rib: undefined }, rise: [ 0.4, 0 ], radius: [ 0.06, 0.12 ], size: [ 0.7, 1 ], age: [ 0.86, 1 ], vary: 0.4 },
	],
	surfaces: {
		ink: {
			...HERB, ages: [ [ 0.07, 0.125, 0.032 ], [ 0.028, 0.066, 0.022 ], [ 0.0115, 0.034, 0.0135 ], [ 0.016, 0.036, 0.0125 ], [ 0.17, 0.125, 0.032 ], [ 0.1, 0.064, 0.032 ] ], through: [ 1.7, 2.3, 0.6 ], share: 0.4, gloss: 0.44, shine: 0.32, pale: 1.6,
			paint: { veins: 'pinnate', outline: LANTERN_LEAF_OUTLINE, aspect: 1.52, pairs: 6, climb: 0.85, swing: 0.9, net: 24, midrib: 0.04, quilt: 0.9, spots: 5, holes: 0.2, tiles: 2, size: 1024 }, relief: 0.0014, mottle: 0.16, vein: [ 2.3, 1.9, 1.9 ],
		},
		lantern: {
			...HERB, ages: [ [ 0.16, 0.25, 0.045 ], [ 0.42, 0.29, 0.03 ], [ 0.58, 0.125, 0.014 ], [ 0.52, 0.056, 0.012 ], [ 0.4, 0.105, 0.036 ], [ 0.42, 0.29, 0.16 ] ], through: [ 1.2, 0.9, 0.5 ], share: 0.52, gloss: 0.5, shine: 0.28, matt: 0.62, pale: 1.05,
			paint: { veins: 'pinnate', outline: { widest: 0.5, base: 0.2, tip: 0.2, foot: 1, end: 1 }, aspect: 2.3, pairs: 5, climb: 1.5, swing: 0.6, net: 15, threads: 0.75, midrib: 0.03, hem: 0.022, quilt: 0.7, spots: 2, tiles: 1, size: 512 }, relief: 0.0011, mottle: 0.2, vein: [ 0.7, 0.5, 0.6 ],
		},
		berry: { ...STALK, ages: [ [ 0.2, 0.3, 0.05 ], [ 0.45, 0.24, 0.03 ], [ 0.56, 0.09, 0.012 ], [ 0.5, 0.04, 0.01 ], [ 0.34, 0.035, 0.012 ], [ 0.12, 0.03, 0.016 ] ], gloss: 0.2, shine: 0.6, mottle: 0.1, flesh: { share: 0.6, deep: 0.004 } },
		stalk: { ...STALK, ages: [ [ 0.2, 0.3, 0.08 ], [ 0.14, 0.23, 0.065 ], [ 0.105, 0.165, 0.055 ], [ 0.13, 0.125, 0.055 ], [ 0.13, 0.085, 0.05 ], [ 0.07, 0.048, 0.034 ] ] },
	},
};

// ---- the shimmering blades (Aspidistra's habit, a peacock begonia's film): 1 to 1.7 m, broad pointed blades from the ground, olive to bronze, and what they mirror runs from blue over violet to copper
const SHIMMER_OUTLINE = { widest: 0.42, base: 0.75, tip: 0.95, foot: 0.2 };
const SHIMMER: Blade = {
	kind: 'blade', surface: 'shimmer', length: 1.3, width: 0.225, outline: SHIMMER_OUTLINE, rows: 60, columns: 16, bend: { arc: 0.6, weight: 0.7, limp: 0.6, wander: 0.05, waves: 1.3, twist: 0.45 }, fold: 0.34, cup: - 0.3, wave: { count: 2.6, height: 0.07 }, pucker: { count: 26, height: 0.012, climb: 2.4 },
	ages: { tip: 0.35, edge: 0.08, from: 0.74 }, torn: { count: 0.8, depth: 0.7 }, rib: { radius: 0.0052, surface: 'stalk' }, tiles: 4, vary: 0.22,
};
const SHIMMERS: Ring = { kind: 'ring', count: [ 13, 19 ], member: SHIMMER, rise: [ 1.54, 0.95 ], open: 0.95, radius: [ 0.012, 0.09 ], size: [ 0.5, 1.12 ], age: [ 0.1, 0.62 ], weight: [ 0.3, 1.1 ], lightness: [ 1.15, 0.88 ], warmth: [ - 0.4, 0.8 ], vary: 0.3 };
export const SHIMMER_LEAF: PlantNumbers = {
	name: 'shimmer-leaf', habit: 'clump', crowns: [ 1, 2 ], spread: 0.3, vary: 0.14,
	rings: [
		SHIMMERS,
		{ ...SHIMMERS, count: [ 4, 7 ], member: { ...SHIMMER, width: 0.14, fold: 0.6, cup: 0.9, bend: { arc: 0.4, weight: 2.4, limp: - 0.2, wander: 0.08, twist: 1 }, torn: { count: 3, depth: 1 }, crumple: { height: 0.16, size: 0.9 } }, rise: [ 0.6, 0 ], radius: [ 0.07, 0.1 ], size: [ 0.7, 1 ], age: [ 0.82, 1 ], warmth: [ 0, 1 ], vary: 0.45 },
	],
	surfaces: {
		shimmer: {
			...LEAFLET_SHEET, ages: [ [ 0.095, 0.13, 0.034 ], [ 0.04, 0.07, 0.03 ], [ 0.017, 0.034, 0.03 ], [ 0.036, 0.03, 0.038 ], [ 0.11, 0.058, 0.034 ], [ 0.09, 0.056, 0.035 ] ], through: [ 1.3, 1.7, 0.6 ], share: 0.27, gloss: 0.44, shine: 0.2, matt: 0.5, pale: 1.2, film: [ 280, 470, 1.55 ],
			paint: { veins: 'parallel', outline: SHIMMER_OUTLINE, aspect: 5.8, pairs: 21, midrib: 0.05, spots: 6, holes: 0.3, streaks: 0.26, tiles: 4, size: 1024 }, relief: 0.0012, mottle: 0.3, vein: [ 1.35, 1.2, 1.1 ],
		},
		stalk: { ...STALK, ages: [ [ 0.24, 0.27, 0.08 ], [ 0.2, 0.2, 0.075 ], [ 0.17, 0.14, 0.065 ], [ 0.16, 0.1, 0.05 ], [ 0.13, 0.08, 0.045 ], [ 0.07, 0.048, 0.034 ] ] },
	},
};

// ---- the dark blades (Phormium 'Platt's Black', Cordyline): 1 to 2 m, stiff folded blades that stand up, all but black, a line of red along each margin
const DARK_OUTLINE = { widest: 0.34, base: 0.4, tip: 0.8, foot: 0.62 };
const DARK: Blade = {
	kind: 'blade', surface: 'dark', length: 1.5, width: 0.15, outline: DARK_OUTLINE, rows: 52, columns: 20, bend: { arc: 0.24, weight: 0.24, limp: 1.4, wander: 0.03, waves: 1.2, twist: 0.25 }, fold: 0.42, cup: - 0.25, wave: { count: 1.6, height: 0.03 }, ages: { tip: 0.3, edge: 0.5, keen: 9, from: 0.88 }, torn: { count: 0.4, depth: 0.7 }, tiles: 4, vary: 0.2,
};
const DARKS: Ring = { kind: 'ring', count: [ 7, 11 ], member: DARK, rise: [ 1.55, 1.12 ], open: 1, radius: [ 0.006, 0.07 ], size: [ 0.5, 1.12 ], age: [ 0.14, 0.42 ], weight: [ 0.4, 1.6 ], lightness: [ 1.1, 0.9 ], vary: 0.26 };
export const DARK_BLADES: PlantNumbers = {
	name: 'dark-blades', habit: 'clump', crowns: [ 2, 4 ], spread: 0.22, vary: 0.14,
	rings: [ DARKS, { ...DARKS, count: [ 1, 3 ], member: { ...DARK, width: 0.07, fold: 0.8, bend: { arc: 0.3, weight: 1.4, limp: - 0.4, twist: 1 }, torn: { count: 2, depth: 1 }, crumple: { height: 0.12, size: 1.2 } }, rise: [ 0.9, 0.2 ], radius: [ 0.05, 0.07 ], size: [ 0.7, 1 ], age: [ 0.84, 1 ], vary: 0.4 } ],
	surfaces: {
		dark: {
			...LEAFLET_SHEET, ages: [ [ 0.05, 0.022, 0.022 ], [ 0.026, 0.0115, 0.0145 ], [ 0.026, 0.009, 0.013 ], [ 0.27, 0.05, 0.045 ], [ 0.36, 0.105, 0.07 ], [ 0.17, 0.11, 0.072 ] ], through: [ 2.4, 1, 0.95 ], share: 0.1, gloss: 0.34, shine: 0.5, pale: 1.4,
			paint: { veins: 'parallel', outline: DARK_OUTLINE, aspect: 10, pairs: 21, midrib: 0.04, spots: 4, streaks: 0.35, tiles: 4, size: 1024 }, relief: 0.0007, mottle: 0.14, vein: [ 1.25, 1.1, 1.05 ],
		},
	},
};

// ---- the toothed stem (Acanthus, Mahonia, a teasel's clasping leaves): stems of 1 to 2 m, on them pairs of cupped leaves of 30 cm, each across the last, cut to long teeth that turn up and redden
const TOOTHED_OUTLINE = { widest: 0.66, base: 0.85, tip: 0.42, foot: 0.3 };
const TOOTHED: Blade = {
	kind: 'blade', surface: 'toothed', length: 0.4, width: 0.35, outline: TOOTHED_OUTLINE, rows: 190, columns: 34, bend: { arc: 0.75, weight: 0.1, limp: 1.1, wander: 0.05, twist: 0.16 }, fold: 0.4, cup: 0.55, lean: 0.5, wave: { count: 1.6, height: 0.03 }, pucker: { count: 8, height: 0.035, climb: 1.4 },
	margin: { kind: 'teeth', count: 12, depth: 0.52, uneven: 0.3, keen: 1.8, curl: 0.42, from: 0.36 }, ages: { tip: 0.22, edge: 0.03, teeth: 0.55, from: 0.88, keen: 5 }, rib: { radius: 0.0042, surface: 'stalk' }, tiles: 1, vary: 0.24,
};
const TOOTHED_STEM: Shoot = {
	kind: 'shoot', length: 1.5, radius: [ 0.017, 0.007 ], surface: 'stalk', sides: 12, steps: 34, joints: { every: 0.13, depth: 0.12 }, bend: { arc: 0.24, wander: 0.09, waves: 1.4 }, bare: 0.08, rank: 'crossed', count: 6, crowd: 1.1,
	outline: { widest: 0.4, base: 0.4, tip: 0.5, foot: 0.8, end: 0.6 }, angle: [ 0.92, 0.34 ], light: 0, member: TOOTHED, terminal: true, vary: 0.17, missing: 0.03, aged: - 0.12, woody: 0.3,
};
export const TOOTHED_LEAF: PlantNumbers = {
	name: 'toothed-leaf', habit: 'clump', crowns: [ 1, 1 ], spread: 0, vary: 0.1,
	rings: [ { kind: 'ring', count: [ 5, 7 ], member: TOOTHED_STEM, rise: [ 1.55, 1.3 ], open: 0.8, radius: [ 0.04, 0.46 ], size: [ 0.5, 1.12 ], age: [ 0.24, 0.42 ], vary: 0.2 } ],
	surfaces: {
		toothed: {
			...HERB, ages: [ [ 0.1, 0.16, 0.036 ], [ 0.055, 0.108, 0.027 ], [ 0.03, 0.066, 0.02 ], [ 0.17, 0.06, 0.04 ], [ 0.4, 0.09, 0.09 ], [ 0.2, 0.09, 0.055 ] ], through: [ 1.5, 1.9, 0.5 ], share: 0.4, gloss: 0.4, shine: 0.4, pale: 1.35,
			paint: { veins: 'pinnate', outline: TOOTHED_OUTLINE, aspect: 1.36, pairs: 8, climb: 1.4, swing: 0.7, net: 22, threads: 0.7, midrib: 0.05, quilt: 0.9, spots: 5, holes: 0.2, streaks: 0.3, tiles: 1, size: 2048 }, relief: 0.0026, mottle: 0.2, vein: [ 2.2, 1.7, 1.8 ],
		},
		stalk: { ...STALK, ages: [ [ 0.26, 0.28, 0.1 ], [ 0.24, 0.22, 0.09 ], [ 0.24, 0.16, 0.085 ], [ 0.24, 0.12, 0.075 ], [ 0.16, 0.085, 0.05 ], [ 0.07, 0.046, 0.032 ] ] },
	},
};

// ---- the violet rosette (Strobilanthes, Calathea): a dozen and a half leaves of 60 to 80 cm, ribbed like cloth between close side veins, violet with a silver bloom
const RIBBED_OUTLINE = { widest: 0.55, base: 0.85, tip: 0.7, foot: 0.12 };
const RIBBED: Blade = {
	kind: 'blade', surface: 'ribbed', length: 0.76, width: 0.17, outline: RIBBED_OUTLINE, rows: 150, columns: 14, bend: { arc: 0.75, weight: 0.65, limp: 0.6, wander: 0.05, twist: 0.3 }, fold: 0.3, cup: - 0.3, wave: { count: 3, height: 0.05 }, pucker: { count: 25, height: 0.085, climb: 0.62 },
	ages: { tip: 0.3, edge: 0.06, from: 0.86 }, torn: { count: 0.3, depth: 0.5 }, stalk: { length: 0.08, radius: 0.0042, surface: 'stalk' }, rib: { radius: 0.0045, surface: 'stalk' }, tiles: 1, vary: 0.18,
};
const RIBBEDS: Ring = { kind: 'ring', count: [ 14, 20 ], member: RIBBED, rise: [ 1.52, 0.62 ], open: 0.9, radius: [ 0.008, 0.045 ], size: [ 0.5, 1.12 ], age: [ 0.1, 0.55 ], weight: [ 0.4, 1.4 ], lightness: [ 1.15, 0.9 ], vary: 0.24 };
export const VIOLET_ROSETTE: PlantNumbers = {
	name: 'violet-rosette', habit: 'clump', crowns: [ 1, 1 ], spread: 0, vary: 0.12,
	rings: [ RIBBEDS, { ...RIBBEDS, count: [ 2, 4 ], member: { ...RIBBED, width: 0.09, fold: 0.6, cup: 0.8, bend: { arc: 0.6, weight: 2.2, twist: 0.9 }, crumple: { height: 0.2, size: 0.9 } }, rise: [ 0.2, - 0.1 ], radius: [ 0.04, 0.05 ], size: [ 0.7, 1 ], age: [ 0.84, 1 ], vary: 0.4 } ],
	surfaces: {
		ribbed: {
			...HERB, ages: [ [ 0.155, 0.105, 0.165 ], [ 0.092, 0.058, 0.108 ], [ 0.05, 0.032, 0.066 ], [ 0.07, 0.04, 0.056 ], [ 0.12, 0.07, 0.052 ], [ 0.09, 0.054, 0.038 ] ], through: [ 1.3, 0.85, 1.15 ], share: 0.22, gloss: 0.4, shine: 0.75, matt: 0.5, pale: 1.2, film: [ 235, 320, 1.55 ],
			paint: { veins: 'pinnate', outline: RIBBED_OUTLINE, aspect: 4.3, pairs: 25, climb: 0.62, swing: 0.5, net: 12, midrib: 0.06, quilt: 0.7, spots: 3, tiles: 1, size: 2048 }, relief: 0.0009, mottle: 0.18, vein: [ 0.62, 0.5, 0.66 ],
		},
		stalk: { ...STALK, ages: [ [ 0.32, 0.16, 0.24 ], [ 0.27, 0.12, 0.19 ], [ 0.22, 0.09, 0.14 ], [ 0.18, 0.08, 0.09 ], [ 0.13, 0.07, 0.055 ], [ 0.07, 0.044, 0.034 ] ] },
	},
};

// ---- the silver plumes (Cortaderia, grown as an ostrich's feathers are): 1.5 to 2.2 m, out of a short stump of old quills some thirty feathers that rise and lean apart, silver white below and pale gold toward their ends; each barb is feathered again, so that a plume's edge dissolves in the light
const DOWN: Blade = { kind: 'blade', surface: 'down', length: 0.019, width: 0.0007, outline: { widest: 0.3, base: 0.4, tip: 0.8 }, rows: 2, columns: 2, bend: { arc: 0.35, weight: 0.2 }, vary: 0.3 };
const PLUME_BARB: Shoot = { kind: 'shoot', length: 0.142, radius: [ 0.0008, 0.0002 ], surface: 'quill', sides: 3, steps: 9, bend: { arc: 0.35, weight: 0.75, sweep: 0.4, wander: 0.17, waves: 1.3 }, bare: 0.03, rank: 'pairs', count: 24, outline: { widest: 0.4, base: 0.4, tip: 0.5, foot: 0.7, end: 0.4 }, angle: [ 0.85, 0.5 ], lift: 0.1, member: DOWN, vary: 0.26 };
const PLUME: Shoot = {
	kind: 'shoot', length: 1.62, radius: [ 0.0082, 0.0013 ], surface: 'quill', sides: 9, steps: 44, groove: 0.2, bend: { arc: 0.42, weight: 0.36, limp: 1.2, wander: 0.05, waves: 1.3, twist: 0.35 }, bare: 0.22, rank: 'pairs', count: 124, crowd: 1.1, outline: { widest: 0.36, base: 0.5, tip: 0.66, foot: 0.2, end: 0.22 },
	angle: [ 0.98, 0.42 ], lift: 0.2, member: PLUME_BARB, terminal: true, vary: 0.2, harm: 1, unrest: 0.22, aged: 0.44,
};
const PLUMES: Ring = { kind: 'ring', count: [ 30, 40 ], member: PLUME, rise: [ 1.56, 0.98 ], open: 0.85, radius: [ 0.01, 0.11 ], size: [ 1.06, 0.72 ], age: [ 0.08, 0.32 ], lightness: [ 1.05, 0.94 ], weight: [ 0.5, 1.3 ], vary: 0.2 };
export const SILVER_PLUME: PlantNumbers = {
	name: 'silver-plume', habit: 'clump', crowns: [ 1, 1 ], spread: 0, vary: 0.1,
	rings: [
		PLUMES,
		// (last year's: brown, half bare and laid down)
		{ ...PLUMES, count: [ 3, 6 ], member: { ...PLUME, count: 46, missing: 0.5, harm: 3, aged: 0.12, bend: { arc: 0.5, weight: 1.5, wander: 0.1 } }, rise: [ 0.7, 0.05 ], radius: [ 0.1, 0.13 ], size: [ 0.6, 0.85 ], age: [ 0.78, 0.94 ], vary: 0.34 },
		// (and the feet of those that have broken off)
		{ kind: 'ring', count: [ 60, 90 ], member: { kind: 'blade', surface: 'husk', length: 0.2, width: 0.026, outline: { widest: 0.12, base: 0.3, tip: 0.8, foot: 0.85 }, rows: 12, columns: 6, bend: { arc: 0.3, weight: 0.3, wander: 0.1, twist: 0.4 }, fold: 0.4, cup: 0.9, torn: { count: 1, depth: 0.9 }, vary: 0.4 }, rise: [ 1.5, 0.5 ], radius: [ 0.02, 0.14 ], size: [ 0.9, 0.6 ], age: [ 0.62, 1 ], vary: 0.5 },
	],
	surfaces: {
		down: {
			...LEAFLET_SHEET, ages: [ [ 0.41, 0.455, 0.49 ], [ 0.4, 0.43, 0.43 ], [ 0.42, 0.38, 0.27 ], [ 0.43, 0.3, 0.12 ], [ 0.27, 0.17, 0.08 ], [ 0.15, 0.092, 0.05 ] ], through: [ 1.05, 1, 0.95 ], share: 0.5, gloss: 0.4, shine: 0.6, pale: 1,
			paint: { ...LEAFLET_SHEET.paint, outline: { widest: 0.3, base: 0.4, tip: 0.8 }, aspect: 27, pairs: 2, size: 64 }, mottle: 0.1,
		},
		quill: { ...RACHIS, ages: [ [ 0.44, 0.48, 0.44 ], [ 0.44, 0.45, 0.36 ], [ 0.45, 0.38, 0.23 ], [ 0.42, 0.29, 0.12 ], [ 0.24, 0.15, 0.075 ], [ 0.12, 0.075, 0.045 ] ], gloss: 0.34, shine: 0.55, mottle: 0.08 },
		husk: { ...LEAFLET_SHEET, ages: [ [ 0.4, 0.36, 0.22 ], [ 0.38, 0.32, 0.19 ], [ 0.34, 0.27, 0.15 ], [ 0.28, 0.19, 0.1 ], [ 0.17, 0.11, 0.06 ], [ 0.08, 0.053, 0.034 ] ], paint: { ...LEAFLET_SHEET.paint, outline: { widest: 0.12, base: 0.3, tip: 0.8, foot: 0.85 }, aspect: 7.7, pairs: 9, size: 256 } },
	},
};

// ---- the great crozier (Angiopteris, Cibotium): two to four young fronds wound up on themselves, a coil of 30 to 60 cm on a stalk as thick as a wrist, in brown scales; along it the side fronds, each its own small coil
const PINNULE_BUD: Turned = { kind: 'turned', surface: 'pinnule', length: 0.0195, radius: 0.0086, section: [ [ 0, 0.4 ], [ 0.3, 0.95 ], [ 0.68, 1 ], [ 1, 0 ] ], rows: 3, sides: 8, furrows: [ { count: 5, depth: 0.12, from: 0.4, to: 2.8 } ], vary: 0.18 };
const SMALL_COIL: Shoot = {
	kind: 'shoot', length: 0.29, radius: [ 0.0092, 0.0042 ], surface: 'crozier', sides: 8, steps: 40, bend: { coil: { turns: 1.35, from: 0.2 } }, bare: 0.08, rank: 'pairs', count: 25, crowd: 1.1, outline: { widest: 0.4, base: 0.3, tip: 0.5, foot: 0.75, end: 0.45 }, angle: [ 1.25, 0.9 ], lift: 0.42, member: PINNULE_BUD, terminal: true, vary: 0.2,
	fur: { member: { kind: 'blade', surface: 'chaff', length: 0.017, width: 0.0018, outline: { widest: 0.2, base: 0.3, tip: 0.9 }, rows: 5, columns: 2, bend: { wander: 0.4 }, vary: 0.4 }, count: 110, over: 1, angle: [ 0.4, 1.4 ] },
};
const CROZIER: Shoot = {
	kind: 'shoot', length: 2.5, radius: [ 0.045, 0.011 ], surface: 'crozier', sides: 20, steps: 150, groove: 0.15, bend: { arc: 0.12, wander: 0.03, coil: { turns: 2.6, from: 0.3 } }, bare: 0.36, rank: 'pairs', count: 25, crowd: 1.15, outline: { widest: 0.22, base: 0.35, tip: 0.55, foot: 0.8, end: 0.24 }, angle: [ 1.3, 1.1 ], lift: 0.62, member: SMALL_COIL, vary: 0.08,
	fur: { member: { kind: 'blade', surface: 'chaff', length: 0.042, width: 0.0042, outline: { widest: 0.2, base: 0.3, tip: 0.9, foot: 0.5 }, rows: 7, columns: 2, bend: { arc: 0.4, wander: 0.4 }, fold: 0.3, vary: 0.5 }, count: 2200, over: 1, angle: [ 0.2, 0.9 ] },
};
export const GREAT_CROZIER: PlantNumbers = {
	name: 'great-crozier', habit: 'clump', crowns: [ 1, 1 ], spread: 0, vary: 0.08,
	rings: [
		{ kind: 'ring', count: [ 3, 5 ], member: CROZIER, rise: [ 1.54, 1.1 ], radius: [ 0.05, 0.24 ], size: [ 0.42, 1.08 ], age: [ 0.2, 0.5 ], vary: 0.18 },
		{ kind: 'ring', count: [ 90, 130 ], member: { kind: 'blade', surface: 'chaff', length: 0.16, width: 0.009, outline: { widest: 0.2, base: 0.3, tip: 0.9 }, rows: 10, columns: 2, bend: { arc: 0.6, weight: 0.5, wander: 0.3 }, vary: 0.5 }, rise: [ 1.4, 0.1 ], radius: [ 0.05, 0.14 ], size: [ 0.4, 1.3 ], age: [ 0.3, 1 ], vary: 0.6 },
	],
	surfaces: {
		crozier: { ...RACHIS, ages: [ [ 0.05, 0.075, 0.018 ], [ 0.038, 0.046, 0.014 ], [ 0.034, 0.028, 0.012 ], [ 0.034, 0.021, 0.011 ], [ 0.042, 0.025, 0.016 ], [ 0.022, 0.015, 0.011 ] ], gloss: 0.55, shine: 0.3 },
		pinnule: { ...STALK, ages: [ [ 0.08, 0.135, 0.022 ], [ 0.042, 0.082, 0.018 ], [ 0.03, 0.044, 0.013 ], [ 0.075, 0.034, 0.012 ], [ 0.055, 0.03, 0.016 ], [ 0.028, 0.018, 0.012 ] ], gloss: 0.52, shine: 0.35, mottle: 0.36 },
		chaff: { ...LEAFLET_SHEET, ages: [ [ 0.3, 0.165, 0.055 ], [ 0.22, 0.11, 0.04 ], [ 0.15, 0.07, 0.028 ], [ 0.1, 0.047, 0.021 ], [ 0.065, 0.032, 0.016 ], [ 0.035, 0.02, 0.013 ] ], through: [ 1.4, 1, 0.5 ], share: 0.35, gloss: 0.42, shine: 0.4, paint: { ...LEAFLET_SHEET.paint, outline: { widest: 0.2, base: 0.3, tip: 0.9 }, aspect: 10, pairs: 3, size: 64 } },
	},
};

// ---- the blue shrub (Hydrangea): 1.4 to 2.4 m, a dozen stems with pairs of toothed leaves of 18 cm, each pair across the last, yellow-green along the midrib and deep blue out to the margin
const OVAL_OUTLINE = { widest: 0.42, base: 0.55, tip: 1, foot: 0.08 };
const BLUE_LEAF: Blade = {
	kind: 'blade', surface: 'blue', length: 0.23, width: 0.142, outline: OVAL_OUTLINE, rows: 58, columns: 16, bend: { arc: 0.6, weight: 0.8, limp: 0.4, wander: 0.05, twist: 0.2 }, fold: 0.26, cup: - 0.4, wave: { count: 1.8, height: 0.06 }, pucker: { count: 7, height: 0.06, climb: 0.85 }, margin: { kind: 'teeth', count: 20, depth: 0.1, uneven: 0.5 },
	ages: { tip: 0.14, edge: 0.4 }, torn: { count: 0.12, depth: 0.5 }, stalk: { length: 0.03, radius: 0.0019, surface: 'stalk' }, rib: { radius: 0.0016, surface: 'stalk' }, tiles: 1, vary: 0.24,
};
const BLUE_SIDE: Shoot = {
	kind: 'shoot', length: 0.42, radius: [ 0.0052, 0.0028 ], surface: 'stalk', sides: 7, steps: 12, bend: { arc: - 0.4, wander: 0.12 }, bare: 0.34, rank: 'crossed', count: 3, crowd: 1.3, outline: { widest: 0.35, base: 0.3, tip: 0.5, foot: 0.85, end: 0.62 }, angle: [ 1.35, 0.75 ], light: 0.5, member: BLUE_LEAF, terminal: true, vary: 0.22, missing: 0.05, aged: - 0.06,
};
const BLUE_STEM: Shoot = {
	kind: 'shoot', length: 1.75, radius: [ 0.012, 0.0045 ], surface: 'stalk', sides: 9, steps: 34, bend: { arc: 0.42, weight: 0.12, wander: 0.09, waves: 1.4 }, bare: 0.3, rank: 'crossed', count: 6, crowd: 1.1, outline: { widest: 0.35, base: 0.4, tip: 0.5, foot: 0.75, end: 0.8 }, angle: [ 1, 0.5 ], member: BLUE_SIDE, terminal: true, vary: 0.24, missing: 0.08, woody: 0.6,
};
export const BLUE_SHRUB: PlantNumbers = {
	name: 'blue-shrub', habit: 'clump', crowns: [ 1, 1 ], spread: 0, vary: 0.1,
	rings: [ { kind: 'ring', count: [ 11, 16 ], member: BLUE_STEM, rise: [ 1.54, 0.95 ], open: 0.75, radius: [ 0.02, 0.2 ], size: [ 0.55, 1.12 ], age: [ 0.1, 0.24 ], lightness: [ 1.08, 0.94 ], vary: 0.28 } ],
	surfaces: {
		blue: {
			...HERB, ages: [ [ 0.1, 0.14, 0.026 ], [ 0.036, 0.06, 0.036 ], [ 0.011, 0.02, 0.082 ], [ 0.018, 0.016, 0.092 ], [ 0.07, 0.036, 0.05 ], [ 0.065, 0.04, 0.028 ] ], through: [ 1.7, 1.9, 1.1 ], share: 0.3, gloss: 0.5, shine: 0.32, matt: 0.7, pale: 1.2,
			paint: { veins: 'pinnate', outline: OVAL_OUTLINE, aspect: 1.6, pairs: 7, climb: 0.85, swing: 0.8, net: 24, midrib: 0.045, quilt: 0.9, spots: 4, holes: 0.12, tiles: 1, size: 1024 }, relief: 0.0012, mottle: 0.16, vein: [ 1.8, 1.7, 1 ],
		},
		stalk: { ...STALK, ages: [ [ 0.17, 0.19, 0.12 ], [ 0.15, 0.14, 0.12 ], [ 0.14, 0.105, 0.1 ], [ 0.13, 0.085, 0.066 ], [ 0.1, 0.066, 0.046 ], [ 0.06, 0.042, 0.032 ] ] },
	},
};

// ---- the silver perch (Aleuritopteris, the silverback fern): a small rosette on moss, stiff leaves of 30 cm cut to the midrib into narrow lobes, dark green, their backs dusted with white wax, on polished brown stalks
const CUT_OUTLINE = { widest: 0.5, base: 0.6, tip: 0.6, foot: 0.16 };
const CUT: Shoot = {
	kind: 'shoot', length: 0.36, radius: [ 0.0036, 0.0012 ], surface: 'stalk', sides: 7, steps: 26, groove: 0.2, bend: { arc: 0.5, weight: 0.3, limp: 0.7, wander: 0.05, twist: 0.25 }, bare: 0.14, rank: 'alternate', count: 44, crowd: 1.05, outline: { ...CUT_OUTLINE, end: 0.3 }, narrow: 0.4, angle: [ 1.2, 0.7 ], lift: 0.3, tilt: 0.2, terminal: true, vary: 0.17, missing: 0.03, harm: 0.9, unrest: 0.12,
	member: { kind: 'blade', surface: 'frond', length: 0.056, width: 0.0165, outline: { widest: 0.3, base: 0.3, tip: 0.7, foot: 0.8 }, rows: 26, columns: 8, bend: { arc: 0.45, sweep: 0.3, twist: 0.16 }, fold: 0.3, cup: - 0.45, wave: { count: 1.6, height: 0.12 }, margin: { kind: 'teeth', count: 5, depth: 0.42, uneven: 0.6 }, ages: { tip: 0.2, edge: 0.08 }, tiles: 4, vary: 0.22 },
};
export const SILVER_PERCH: PlantNumbers = {
	name: 'silver-perch', habit: 'clump', perched: true, crowns: [ 1, 2 ], spread: 0.16, vary: 0.12,
	rings: [
		{ kind: 'ring', count: [ 13, 19 ], member: CUT, rise: [ 1.52, 0.66 ], open: 0.85, radius: [ 0.004, 0.02 ], size: [ 0.5, 1.12 ], age: [ 0.1, 0.5 ], weight: [ 0.5, 1.3 ], lightness: [ 1.12, 0.92 ], warmth: [ - 0.5, 0.6 ], vary: 0.18 },
		{ kind: 'ring', count: [ 2, 4 ], member: { ...CUT, missing: 0.2, member: { ...CUT.member as Blade, width: 0.007, fold: 0.8, bend: { weight: 1.2, twist: 1 }, crumple: { height: 0.3, size: 1.6 } } }, rise: [ 0, - 0.3 ], radius: [ 0.018, 0.024 ], size: [ 0.8, 1 ], age: [ 0.86, 1 ], vary: 0.4 },
		{ kind: 'ring', count: [ 20, 34 ], member: { ...ROOTLET, length: 0.09 }, rise: [ 0.2, - 1.2 ], radius: [ 0.008, 0.024 ], size: [ 0.4, 1.7 ], age: [ 0.4, 1 ], vary: 0.7 },
	],
	surfaces: {
		frond: {
			...LEAFLET_SHEET, ages: [ [ 0.075, 0.125, 0.045 ], [ 0.036, 0.07, 0.034 ], [ 0.0165, 0.038, 0.0235 ], [ 0.03, 0.036, 0.018 ], [ 0.115, 0.07, 0.036 ], [ 0.08, 0.05, 0.03 ] ], through: [ 1.1, 1.3, 0.6 ], share: 0.09, gloss: 0.46, shine: 0.3, pale: 1.35, back: { colour: [ 0.62, 0.64, 0.59 ], cover: 0.95 },
			paint: { veins: 'pinnate', outline: { widest: 0.3, base: 0.3, tip: 0.7, foot: 0.8 }, aspect: 3.4, pairs: 5, climb: 1.2, swing: 0.5, net: 14, midrib: 0.09, quilt: 0.4, spots: 3, tiles: 4, size: 512 }, relief: 0.0004, mottle: 0.24, vein: [ 1.4, 1.45, 1.1 ],
		},
		stalk: { ...STALK, ages: [ [ 0.1, 0.07, 0.03 ], [ 0.062, 0.032, 0.016 ], [ 0.038, 0.017, 0.0105 ], [ 0.029, 0.0135, 0.009 ], [ 0.024, 0.0125, 0.009 ], [ 0.018, 0.0115, 0.009 ] ], gloss: 0.3, shine: 0.5 }, vine: VINE,
	},
};

// ---- the silver rush (Imperata over a Festuca's sheaf): 0.7 to 1.15 m, a sheaf of thin grey-green blades with a silver bloom that bow at their ends, and over them culms that end in slender silky white ears of 18 to 26 cm
const RUSH_OUTLINE = { widest: 0.24, base: 0.2, tip: 0.8, foot: 0.75 };
const RUSH: Blade = { kind: 'blade', surface: 'rush', length: 0.8, width: 0.0125, outline: RUSH_OUTLINE, rows: 30, columns: 6, bend: { arc: 0.24, weight: 0.6, limp: 1.2, wander: 0.05, waves: 1.3, twist: 0.7 }, fold: 0.55, cup: 0.7, ages: { tip: 0.4, from: 0.8 }, vary: 0.26 };
const SILK: Blade = { kind: 'blade', surface: 'silk', length: 0.0155, width: 0.00052, outline: { widest: 0.3, base: 0.4, tip: 0.9 }, rows: 3, columns: 2, bend: { arc: 0.35, wander: 0.2 }, vary: 0.34 };
/** a grain in its silk */
const SPIKELET: Shoot = stalk( { length: 0.0034, radius: [ 0.0006, 0.0004 ], surface: 'glume', sides: 4, steps: 2, bend: {}, terminal: { kind: 'ring', count: [ 8, 12 ], member: SILK, rise: [ 1.5, 0.72 ], radius: [ 0, 0.0004 ], drop: [ 0, 0.0028 ], size: [ 1.1, 0.75 ], age: [ 0, 0.4 ], vary: 0.4 }, vary: 0.24 } );
const EAR: Shoot = {
	kind: 'shoot', length: 0.225, radius: [ 0.0017, 0.0007 ], surface: 'culm', sides: 6, steps: 24, bend: { arc: 0.3, weight: 0.4, limp: 0.9, wander: 0.05, waves: 1.4 }, bare: 0, rank: 'spiral', count: 380, crowd: 1, outline: { widest: 0.3, base: 0.5, tip: 0.6, foot: 0.5, end: 0.34 }, narrow: 1, angle: [ 0.7, 0.42 ], member: SPIKELET, terminal: true, vary: 0.24, unrest: 0.1,
};
const CULM: Shoot = {
	kind: 'shoot', length: 0.7, radius: [ 0.0029, 0.0016 ], surface: 'culm', sides: 7, steps: 28, joints: { every: 0.19, depth: 0.22 }, bend: { arc: 0.12, weight: 0.16, limp: 1.2, wander: 0.05, waves: 1.3 }, bare: 0.12, rank: 'alternate', count: 2, crowd: 0.8, outline: EVEN, angle: [ 0.3, 0.4 ], member: { ...RUSH, length: 0.2, width: 0.008, rows: 16, bend: { arc: 0.5, weight: 0.5, wander: 0.08, twist: 0.6 } }, terminal: EAR, vary: 0.15,
};
export const SILVER_RUSH: PlantNumbers = {
	name: 'silver-rush', habit: 'clump', crowns: [ 4, 6 ], spread: 0.17, vary: 0.12,
	rings: [
		{ kind: 'ring', count: [ 36, 52 ], member: RUSH, rise: [ 1.55, 0.98 ], open: 0.8, radius: [ 0.002, 0.042 ], size: [ 0.5, 1.1 ], age: [ 0.12, 0.6 ], weight: [ 0.4, 1.4 ], lightness: [ 1.12, 0.88 ], vary: 0.26 },
		{ kind: 'ring', count: [ 6, 10 ], member: { ...RUSH, bend: { arc: 0.3, weight: 1.9, wander: 0.12, twist: 0.8 } }, rise: [ 0.8, 0.1 ], radius: [ 0.02, 0.04 ], size: [ 0.5, 0.9 ], age: [ 0.84, 1 ], vary: 0.4 },
		{ kind: 'ring', count: [ 3, 6 ], member: CULM, rise: [ 1.55, 1.26 ], radius: [ 0.004, 0.026 ], size: [ 0.76, 1.1 ], age: [ 0.24, 0.5 ], vary: 0.2 },
	],
	surfaces: {
		rush: {
			...LEAFLET_SHEET, ages: [ [ 0.23, 0.28, 0.21 ], [ 0.165, 0.21, 0.165 ], [ 0.108, 0.142, 0.115 ], [ 0.14, 0.145, 0.095 ], [ 0.27, 0.2, 0.115 ], [ 0.16, 0.11, 0.07 ] ], through: [ 1.25, 1.5, 0.8 ], share: 0.32, gloss: 0.32, shine: 0.7, pale: 1.35,
			paint: { veins: 'parallel', outline: RUSH_OUTLINE, aspect: 69, pairs: 6, midrib: 0.09, streaks: 0.24, size: 256 }, mottle: 0.2, vein: [ 1.5, 1.45, 1.4 ],
		},
		silk: { ...LEAFLET_SHEET, ages: [ [ 0.62, 0.62, 0.58 ], [ 0.6, 0.59, 0.54 ], [ 0.56, 0.54, 0.47 ], [ 0.5, 0.44, 0.33 ], [ 0.4, 0.31, 0.2 ], [ 0.24, 0.17, 0.1 ] ], through: [ 1.05, 1.03, 1 ], share: 0.5, gloss: 0.32, shine: 0.75, pale: 1, paint: { ...LEAFLET_SHEET.paint, outline: { widest: 0.3, base: 0.4, tip: 0.9 }, aspect: 30, pairs: 2, size: 64 }, mottle: 0.06 },
		glume: { ...STALK, ages: [ [ 0.44, 0.4, 0.26 ], [ 0.4, 0.33, 0.19 ], [ 0.34, 0.24, 0.13 ], [ 0.27, 0.16, 0.085 ], [ 0.17, 0.1, 0.055 ], [ 0.08, 0.05, 0.033 ] ] },
		culm: { ...STALK, ages: [ [ 0.32, 0.36, 0.2 ], [ 0.27, 0.31, 0.17 ], [ 0.23, 0.25, 0.14 ], [ 0.24, 0.2, 0.11 ], [ 0.17, 0.12, 0.07 ], [ 0.08, 0.056, 0.036 ] ], gloss: 0.38, shine: 0.5 },
	},
};

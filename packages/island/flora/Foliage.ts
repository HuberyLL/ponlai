// Great leaves and coloured ones: the leaf one stands under, the herb with its globes, blades that
// shimmer, dark blades with red margins, the stem of toothed leaves, the violet rosettes, the boss
// hung round with feathers, the great crozier, the blue shrub and the blue rush.
import type { Blade, PlantNumbers, Rind, Ring, Sheet, Shoot, Turned } from '../../render/plants.ts';
import { ROUND_LEAF } from './Ground.ts';
import { LEAFLET_SHEET, RACHIS } from './Palms.ts';
import { stalk } from './Stalk.ts';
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
			...HERB, ages: [ [ 0.15, 0.19, 0.034 ], [ 0.085, 0.125, 0.022 ], [ 0.047, 0.078, 0.017 ], [ 0.16, 0.13, 0.028 ], [ 0.19, 0.11, 0.04 ], [ 0.1, 0.062, 0.03 ] ], through: [ 2.3, 2, 0.42 ], share: 0.5, gloss: 0.42, shine: 0.35, pale: 1.3,
			paint: { veins: 'pinnate', outline: GREAT_OUTLINE, aspect: 1.44, pairs: 8, climb: 0.62, swing: 1.3, net: 11, threads: 0.95, midrib: 0.026, quilt: 0.8, spots: 9, holes: 0.35, tiles: 1, size: 4096 }, relief: 0.014, mottle: 0.22, vein: [ 3, 2.4, 2.8 ], clear: 1.1,
		},
		rib: { ...STALK, ages: [ [ 0.46, 0.5, 0.14 ], [ 0.42, 0.46, 0.13 ], [ 0.38, 0.4, 0.12 ], [ 0.34, 0.27, 0.1 ], [ 0.2, 0.13, 0.06 ], [ 0.09, 0.06, 0.036 ] ], gloss: 0.45, flesh: { share: 0.9, deep: 0.05 } },
		stalk: { ...STALK, ages: [ [ 0.3, 0.38, 0.13 ], [ 0.26, 0.33, 0.12 ], [ 0.22, 0.27, 0.1 ], [ 0.2, 0.17, 0.08 ], [ 0.14, 0.09, 0.05 ], [ 0.07, 0.05, 0.034 ] ], gloss: 0.42, shine: 0.4, paint: { fibres: 26, long: 14, rough: 0.12, cracks: 0.1, pits: 0.3, size: 1024 }, relief: 0.0012 },
		husk: { ...LEAFLET_SHEET, ages: [ [ 0.3, 0.3, 0.1 ], [ 0.27, 0.24, 0.09 ], [ 0.25, 0.19, 0.09 ], [ 0.2, 0.13, 0.07 ], [ 0.14, 0.086, 0.05 ], [ 0.07, 0.046, 0.03 ] ], paint: { ...LEAFLET_SHEET.paint, outline: { widest: 0.3, base: 0.3, tip: 1.1, foot: 0.8 }, aspect: 3 } },
	},
};

// ---- the globe herb (Craspedia, over a sea kale's leaves): 0.8 to 1.3 m, broad blue-green leaves that stand up, their margins waved, and among them stalks that end in balls of 8 cm, each packed with closed buds
const CABBAGE_OUTLINE = { widest: 0.52, base: 0.8, tip: 0.6, foot: 0.24 };
const CABBAGE: Blade = {
	kind: 'blade', surface: 'cabbage', length: 0.72, width: 0.235, outline: CABBAGE_OUTLINE, rows: 60, columns: 22, bend: { arc: 0.28, weight: 0.1, limp: 1, wander: 0.05, twist: 0.3 }, fold: 0.36, cup: 0.2,
	wave: { count: 5, height: 0.1 }, pucker: { count: 9, height: 0.035, climb: 0.7 }, margin: { kind: 'teeth', count: 22, depth: 0.05, uneven: 0.6 }, torn: { count: 0.3, depth: 0.4 }, ages: { tip: 0.12, edge: 0.05 }, rib: { radius: 0.0062, surface: 'stalk' }, tiles: 1, vary: 0.2,
};
const BUD: Turned = { kind: 'turned', surface: 'bud', length: 0.0068, radius: 0.0029, section: [ [ 0, 0.8 ], [ 0.5, 1 ], [ 0.84, 0.72 ], [ 1, 0 ] ], rows: 1, sides: 5, ages: { end: - 0.18 }, vary: 0.22 };
const GLOBE: Turned = {
	kind: 'turned', surface: 'bud', length: 0.078, radius: 0.043, section: [ [ 0, 0 ], [ 0.03, 0.36 ], [ 0.17, 0.76 ], [ 0.5, 1 ], [ 0.83, 0.75 ], [ 0.97, 0.34 ], [ 1, 0 ] ], rows: 3, sides: 20, vary: 0.16,
	bears: [ { member: BUD, count: 1150, from: 0.45, to: 5.95, angle: [ 0.25, 0 ], size: [ 0.85, 1 ], age: [ 0.62, 0.1 ], vary: 0.2 }, { member: { kind: 'blade', surface: 'cabbage', length: 0.036, width: 0.013, outline: { widest: 0.35, base: 0.4, tip: 1 }, rows: 6, columns: 4, bend: { arc: 0.7 }, fold: 0.3, vary: 0.3 }, count: 9, from: 0.3, to: 0.5, angle: [ - 0.5, 0.2 ], age: [ 0.3, 0.6 ] } ],
};
const GLOBE_STALK: Shoot = {
	kind: 'shoot', length: 0.76, radius: [ 0.0195, 0.0125 ], surface: 'stalk', sides: 14, steps: 26, bend: { arc: 0.2, wander: 0.07, waves: 1.3 }, bare: 0.7, rank: 'spiral', count: 2, crowd: 1, outline: { widest: 0.4, base: 0.3, tip: 0.4, foot: 0.8, end: 0.7 }, angle: [ 0.62, 0.42 ], vary: 0.24, terminal: GLOBE,
	member: stalk( { length: 0.12, radius: [ 0.0105, 0.0088 ], surface: 'stalk', sides: 10, steps: 10, bend: { arc: - 0.4, wander: 0.05 }, terminal: { ...GLOBE, length: 0.064, radius: 0.035 }, vary: 0.24 } ),
};
export const GLOBE_HERB: PlantNumbers = {
	name: 'globe-herb', habit: 'clump', crowns: [ 1, 2 ], spread: 0.22, vary: 0.12,
	rings: [
		{ kind: 'ring', count: [ 14, 20 ], member: CABBAGE, rise: [ 1.54, 0.98 ], open: 0.8, radius: [ 0.012, 0.085 ], size: [ 0.55, 1.1 ], age: [ 0.14, 0.5 ], weight: [ 0.4, 1.4 ], lightness: [ 1.12, 0.92 ], vary: 0.24 },
		{ kind: 'ring', count: [ 4, 6 ], member: GLOBE_STALK, rise: [ 1.54, 1.36 ], radius: [ 0.004, 0.05 ], size: [ 0.66, 1.08 ], age: [ 0.2, 0.45 ], vary: 0.24 },
		{ kind: 'ring', count: [ 2, 4 ], member: { ...CABBAGE, width: 0.14, fold: 0.5, cup: 0.9, bend: { arc: 0.5, weight: 2.2, twist: 0.8 }, crumple: { height: 0.2, size: 0.8 } }, rise: [ 0.4, 0 ], radius: [ 0.06, 0.08 ], size: [ 0.7, 0.95 ], age: [ 0.82, 1 ], vary: 0.4 },
	],
	surfaces: {
		cabbage: {
			...HERB, ages: [ [ 0.07, 0.15, 0.085 ], [ 0.026, 0.088, 0.078 ], [ 0.014, 0.036, 0.062 ], [ 0.036, 0.022, 0.07 ], [ 0.1, 0.06, 0.05 ], [ 0.09, 0.056, 0.032 ] ], through: [ 1.1, 2, 0.8 ], share: 0.42, gloss: 0.34, shine: 0.5, pale: 1.5,
			paint: { veins: 'pinnate', outline: CABBAGE_OUTLINE, aspect: 2.65, pairs: 9, climb: 0.7, swing: 0.9, net: 26, midrib: 0.055, quilt: 0.8, spots: 5, holes: 0.3, tiles: 1, size: 2048 }, relief: 0.0022, mottle: 0.42, vein: [ 2.4, 1.6, 2.2 ],
		},
		stalk: { ...STALK, ages: [ [ 0.22, 0.32, 0.1 ], [ 0.16, 0.25, 0.09 ], [ 0.12, 0.19, 0.08 ], [ 0.16, 0.14, 0.07 ], [ 0.13, 0.085, 0.05 ], [ 0.07, 0.048, 0.034 ] ] },
		bud: { ...STALK, ages: [ [ 0.115, 0.26, 0.04 ], [ 0.05, 0.17, 0.034 ], [ 0.016, 0.082, 0.03 ], [ 0.018, 0.05, 0.03 ], [ 0.1, 0.07, 0.03 ], [ 0.055, 0.038, 0.024 ] ], gloss: 0.42, shine: 0.45, mottle: 0.1 },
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
			...LEAFLET_SHEET, ages: [ [ 0.095, 0.13, 0.034 ], [ 0.04, 0.07, 0.03 ], [ 0.017, 0.034, 0.03 ], [ 0.036, 0.03, 0.038 ], [ 0.11, 0.058, 0.034 ], [ 0.09, 0.056, 0.035 ] ], through: [ 1.3, 1.7, 0.6 ], share: 0.27, gloss: 0.46, shine: 0.4, matt: 0.5, pale: 1.2, film: [ 280, 470, 1.62 ],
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
const TOOTHED_OUTLINE = { widest: 0.44, base: 0.42, tip: 0.72, foot: 0.42 };
const TOOTHED: Blade = {
	kind: 'blade', surface: 'toothed', length: 0.4, width: 0.36, outline: TOOTHED_OUTLINE, rows: 210, columns: 30, bend: { arc: 0.75, weight: 0.15, limp: 1, wander: 0.06, twist: 0.2 }, fold: 0.62, cup: 0.85, wave: { count: 3.2, height: 0.08 }, pucker: { count: 8, height: 0.06, climb: 1.4 },
	margin: { kind: 'teeth', count: 13, depth: 0.5, uneven: 0.45, keen: 2, curl: 0.9 }, ages: { tip: 0.5, edge: 0.12, teeth: 0.62, from: 0.78 }, rib: { radius: 0.0042, surface: 'stalk' }, tiles: 1, vary: 0.24,
};
const TOOTHED_STEM: Shoot = {
	kind: 'shoot', length: 1.5, radius: [ 0.017, 0.007 ], surface: 'stalk', sides: 12, steps: 34, joints: { every: 0.13, depth: 0.12 }, bend: { arc: 0.24, wander: 0.09, waves: 1.4 }, bare: 0.08, rank: 'crossed', count: 8, crowd: 1.2,
	outline: { widest: 0.4, base: 0.4, tip: 0.5, foot: 0.72, end: 0.62 }, angle: [ 0.85, 0.35 ], light: 0, member: TOOTHED, terminal: true, vary: 0.17, missing: 0.03, aged: - 0.12, woody: 0.3,
};
export const TOOTHED_LEAF: PlantNumbers = {
	name: 'toothed-leaf', habit: 'clump', crowns: [ 1, 1 ], spread: 0, vary: 0.1,
	rings: [ { kind: 'ring', count: [ 5, 9 ], member: TOOTHED_STEM, rise: [ 1.54, 1.18 ], open: 0.8, radius: [ 0.02, 0.3 ], size: [ 0.42, 1.1 ], age: [ 0.24, 0.44 ], vary: 0.24 } ],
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

// ---- the feather bell (a tree fern's fronds hung from a cycad's cone): 1.8 to 2.6 m, bowed stems, at the end of each a scaled boss and round it some fifty narrow feathers that all hang, their quills ember red at the boss, blue-green further down
const BARB: Blade = { kind: 'blade', surface: 'barb', length: 0.066, width: 0.0145, outline: { widest: 0.45, base: 0.5, tip: 0.55, foot: 0.45 }, rows: 7, columns: 2, bend: { arc: 0.35, sweep: 0.3, weight: 0.1 }, fold: 0.25, vary: 0.1 };
const TASSEL: Turned = { kind: 'turned', surface: 'tassel', length: 0.034, radius: 0.0078, section: [ [ 0, 0.3 ], [ 0.3, 0.8 ], [ 0.66, 1 ], [ 1, 0 ] ], rows: 4, sides: 9, lobes: { count: 4, depth: 0.25 }, ages: { end: 0.25 }, vary: 0.2 };
const QUILL: Shoot = {
	kind: 'shoot', length: 1.3, radius: [ 0.0044, 0.0012 ], surface: 'quill', sides: 6, steps: 44, groove: 0.2, bend: { arc: 0.3, weight: 2.1, limp: 0.35, wander: 0.04, waves: 1.4, twist: 0.3 }, bare: 0.07, rank: 'pairs', count: 92, crowd: 1, outline: { widest: 0.62, base: 0.4, tip: 0.3, foot: 0.2, end: 0.5 }, angle: [ 0.7, 0.55 ], lift: 0.1, tilt: 0.1,
	member: BARB, vary: 0.1, missing: 0.015, harm: 0.6, aged: - 0.55, woody: 0.3,
};
/** and between them longer bare ones that end in a small bud */
const BUDDED: Shoot = stalk( { length: 1.42, radius: [ 0.0034, 0.0011 ], surface: 'quill', sides: 5, steps: 36, bend: { arc: 0.25, weight: 2, limp: 0.35, wander: 0.07, waves: 2 }, terminal: TASSEL, vary: 0.16, woody: 0.3 } );
const BOSS: Shoot = {
	kind: 'shoot', length: 0.17, radius: [ 0.048, 0.034 ], surface: 'boss', sides: 18, steps: 10, bend: {}, bare: 0.3, rank: 'spiral', count: 62, crowd: 0.9, outline: { widest: 0.5, base: 0.2, tip: 0.2, foot: 0.86, end: 0.9 }, angle: [ 1.7, 0.7 ], light: 0.5, member: QUILL, vary: 0.16,
	terminal: { kind: 'ring', count: [ 13, 19 ], member: BUDDED, rise: [ 1, - 0.1 ], radius: [ 0.004, 0.022 ], size: [ 0.7, 1.05 ], age: [ 0.1, 0.45 ], vary: 0.2 },
	fur: { member: { kind: 'blade', surface: 'boss', length: 0.042, width: 0.034, outline: { widest: 0.4, base: 0.3, tip: 0.5, foot: 0.8 }, rows: 6, columns: 6, bend: { arc: - 0.4 }, cup: 0.8, fold: 0.2, vary: 0.2 }, count: 230, over: 0.8, angle: [ 0.2, 0.42 ] },
};
const BOWED: Shoot = stalk( { length: 2.75, radius: [ 0.021, 0.012 ], surface: 'bow', sides: 12, steps: 40, joints: { every: 0.17, depth: 0.1 }, bend: { arc: 2.3, limp: 1.9, wander: 0.05 }, terminal: BOSS, vary: 0.1, woody: 0.2 } );
export const FEATHER_BELL: PlantNumbers = {
	name: 'feather-bell', habit: 'clump', crowns: [ 1, 1 ], spread: 0, vary: 0.1,
	rings: [
		{ kind: 'ring', count: [ 2, 4 ], member: BOWED, rise: [ 1.55, 1.36 ], radius: [ 0.02, 0.12 ], size: [ 0.72, 1.12 ], age: [ 0.72, 0.82 ], vary: 0.2 },
		{ kind: 'ring', count: [ 9, 14 ], member: { kind: 'blade', surface: 'barb', length: 0.55, width: 0.06, outline: { widest: 0.4, base: 0.5, tip: 0.9, foot: 0.5 }, rows: 24, columns: 6, bend: { arc: 0.5, weight: 1, wander: 0.06, twist: 0.4 }, fold: 0.4, vary: 0.2 }, rise: [ 1.45, 0.3 ], radius: [ 0.02, 0.09 ], size: [ 0.5, 1.15 ], age: [ 0.3, 0.7 ], weight: [ 0.5, 1.4 ], vary: 0.3 },
	],
	surfaces: {
		barb: {
			...LEAFLET_SHEET, ages: [ [ 0.017, 0.105, 0.1 ], [ 0.011, 0.066, 0.076 ], [ 0.014, 0.036, 0.062 ], [ 0.1, 0.026, 0.036 ], [ 0.26, 0.062, 0.03 ], [ 0.22, 0.11, 0.04 ] ], through: [ 1.5, 1.9, 1.5 ], share: 0.34, gloss: 0.32, shine: 0.6, film: [ 300, 420 ],
			paint: { ...LEAFLET_SHEET.paint, outline: { widest: 0.45, base: 0.5, tip: 0.55, foot: 0.45 }, aspect: 4.6, pairs: 4, size: 128 },
		},
		quill: { ...RACHIS, ages: [ [ 0.03, 0.06, 0.06 ], [ 0.05, 0.036, 0.04 ], [ 0.09, 0.026, 0.028 ], [ 0.17, 0.034, 0.022 ], [ 0.36, 0.08, 0.026 ], [ 0.5, 0.21, 0.055 ] ], gloss: 0.36, shine: 0.5, mottle: 0.06 },
		boss: { ...LEAFLET_SHEET, ages: [ [ 0.36, 0.23, 0.07 ], [ 0.26, 0.14, 0.045 ], [ 0.17, 0.08, 0.03 ], [ 0.11, 0.048, 0.022 ], [ 0.07, 0.032, 0.017 ], [ 0.036, 0.02, 0.013 ] ], through: [ 1.4, 1, 0.4 ], share: 0.2, gloss: 0.4, shine: 0.5, paint: { ...LEAFLET_SHEET.paint, outline: { widest: 0.4, base: 0.3, tip: 0.5, foot: 0.8 }, aspect: 1.2, pairs: 7, size: 128 } },
		tassel: { ...STALK, ages: [ [ 0.05, 0.22, 0.24 ], [ 0.03, 0.15, 0.2 ], [ 0.03, 0.09, 0.16 ], [ 0.05, 0.05, 0.11 ], [ 0.1, 0.06, 0.06 ], [ 0.07, 0.045, 0.034 ] ], gloss: 0.25, shine: 0.7 },
		bow: { ...STALK, ages: [ [ 0.1, 0.13, 0.05 ], [ 0.1, 0.1, 0.045 ], [ 0.1, 0.07, 0.04 ], [ 0.1, 0.055, 0.036 ], [ 0.07, 0.042, 0.03 ], [ 0.04, 0.028, 0.021 ] ], gloss: 0.5, paint: { fibres: 18, long: 8, rough: 0.4, cracks: 0.3, size: 512 }, relief: 0.0006 },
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

// ---- the violet perch (Blechnum, a young cycad): a small rosette on moss, stiff leaves of 30 cm cut to the midrib into narrow lobes, slate blue to violet
const CUT_OUTLINE = { widest: 0.5, base: 0.6, tip: 0.6, foot: 0.16 };
const CUT: Shoot = {
	kind: 'shoot', length: 0.36, radius: [ 0.0036, 0.0012 ], surface: 'stalk', sides: 7, steps: 26, groove: 0.2, bend: { arc: 0.5, weight: 0.3, limp: 0.7, wander: 0.05, twist: 0.25 }, bare: 0.14, rank: 'alternate', count: 44, crowd: 1.05, outline: { ...CUT_OUTLINE, end: 0.3 }, narrow: 0.4, angle: [ 1.2, 0.7 ], lift: 0.3, tilt: 0.2, terminal: true, vary: 0.17, missing: 0.03, harm: 0.9, unrest: 0.12,
	member: { kind: 'blade', surface: 'slate', length: 0.056, width: 0.0165, outline: { widest: 0.3, base: 0.3, tip: 0.7, foot: 0.8 }, rows: 26, columns: 8, bend: { arc: 0.45, sweep: 0.3, twist: 0.16 }, fold: 0.3, cup: - 0.45, wave: { count: 1.6, height: 0.12 }, margin: { kind: 'teeth', count: 5, depth: 0.42, uneven: 0.6 }, ages: { tip: 0.2, edge: 0.08 }, tiles: 4, vary: 0.22 },
};
export const VIOLET_PERCH: PlantNumbers = {
	name: 'violet-perch', habit: 'clump', crowns: [ 1, 2 ], spread: 0.16, vary: 0.12,
	rings: [
		{ kind: 'ring', count: [ 13, 19 ], member: CUT, rise: [ 1.52, 0.66 ], open: 0.85, radius: [ 0.004, 0.02 ], size: [ 0.5, 1.12 ], age: [ 0.1, 0.5 ], weight: [ 0.5, 1.3 ], lightness: [ 1.12, 0.92 ], warmth: [ - 0.5, 0.6 ], vary: 0.18 },
		{ kind: 'ring', count: [ 2, 4 ], member: { ...CUT, missing: 0.2, member: { ...CUT.member as Blade, width: 0.007, fold: 0.8, bend: { weight: 1.2, twist: 1 }, crumple: { height: 0.3, size: 1.6 } } }, rise: [ 0, - 0.3 ], radius: [ 0.018, 0.024 ], size: [ 0.8, 1 ], age: [ 0.86, 1 ], vary: 0.4 },
		{ kind: 'ring', count: [ 20, 34 ], member: { ...ROOTLET, length: 0.09 }, rise: [ 0.2, - 1.2 ], radius: [ 0.008, 0.024 ], size: [ 0.4, 1.7 ], age: [ 0.4, 1 ], vary: 0.7 },
	],
	surfaces: {
		slate: {
			...LEAFLET_SHEET, ages: [ [ 0.095, 0.11, 0.155 ], [ 0.05, 0.058, 0.1 ], [ 0.027, 0.03, 0.064 ], [ 0.045, 0.031, 0.052 ], [ 0.12, 0.07, 0.05 ], [ 0.085, 0.054, 0.038 ] ], through: [ 1.05, 1.05, 1.25 ], share: 0.2, gloss: 0.46, shine: 0.45, pale: 1.35,
			paint: { veins: 'pinnate', outline: { widest: 0.3, base: 0.3, tip: 0.7, foot: 0.8 }, aspect: 3.4, pairs: 5, climb: 1.2, swing: 0.5, net: 14, midrib: 0.09, quilt: 0.4, spots: 3, tiles: 4, size: 512 }, relief: 0.0004, mottle: 0.24, vein: [ 1.5, 1.4, 1.3 ],
		},
		stalk: { ...STALK, ages: [ [ 0.12, 0.1, 0.14 ], [ 0.1, 0.075, 0.11 ], [ 0.085, 0.052, 0.07 ], [ 0.07, 0.042, 0.042 ], [ 0.06, 0.038, 0.03 ], [ 0.045, 0.031, 0.024 ] ] }, vine: VINE,
	},
};

// ---- the blue rush (Juncus, with a protea's buds): 0.5 to 0.9 m, a sheaf of thin blue quills, between them stalks that end in a scaled bud, amber to orange
const RUSH: Blade = { kind: 'blade', surface: 'rush', length: 0.82, width: 0.0155, outline: { widest: 0.24, base: 0.2, tip: 0.75, foot: 0.75 }, rows: 28, columns: 6, bend: { arc: 0.1, weight: 0.3, limp: 1.5, wander: 0.04, waves: 1.3 }, fold: 0.62, cup: 0.8, ages: { tip: 0.32, from: 0.84 }, vary: 0.24 };
const BUD_SCALE: Blade = { kind: 'blade', surface: 'scale', length: 0.027, width: 0.0225, outline: { widest: 0.42, base: 0.3, tip: 0.72, foot: 0.75 }, rows: 10, columns: 8, bend: { arc: - 0.62 }, fold: 0.3, cup: 0.62, ages: { tip: 0.45, edge: 0.2, keen: 5, from: 0.45 }, tiles: 4, vary: 0.1 };
const SCALED_BUD: Turned = {
	kind: 'turned', surface: 'stalk', length: 0.066, radius: 0.0185, section: [ [ 0, 0.3 ], [ 0.08, 0.72 ], [ 0.3, 1 ], [ 0.56, 0.9 ], [ 0.82, 0.52 ], [ 1, 0 ] ], rows: 4, sides: 18, vary: 0.13,
	bears: [ { member: BUD_SCALE, count: 58, from: 0.3, to: 4.85, angle: [ 1.08, 1.32 ], size: [ 1.05, 0.8 ], age: [ 0.5, 0.12 ], vary: 0.09 } ],
};
const BUD_STALK: Shoot = stalk( { length: 0.62, radius: [ 0.0052, 0.0042 ], surface: 'stalk', sides: 9, steps: 18, bend: { arc: 0.12, wander: 0.05, waves: 1.3 }, terminal: SCALED_BUD, vary: 0.16 } );
export const BLUE_RUSH: PlantNumbers = {
	name: 'blue-rush', habit: 'clump', crowns: [ 3, 5 ], spread: 0.16, vary: 0.12,
	rings: [
		{ kind: 'ring', count: [ 38, 54 ], member: RUSH, rise: [ 1.55, 0.98 ], open: 0.8, radius: [ 0.002, 0.045 ], size: [ 0.5, 1.1 ], age: [ 0.12, 0.6 ], weight: [ 0.4, 1.8 ], lightness: [ 1.12, 0.88 ], vary: 0.24 },
		{ kind: 'ring', count: [ 5, 9 ], member: { ...RUSH, bend: { arc: 0.3, weight: 1.4, wander: 0.12 } }, rise: [ 0.8, 0.1 ], radius: [ 0.02, 0.04 ], size: [ 0.5, 0.9 ], age: [ 0.84, 1 ], vary: 0.4 },
		{ kind: 'ring', count: [ 2, 4 ], member: BUD_STALK, rise: [ 1.54, 1.2 ], radius: [ 0.004, 0.026 ], size: [ 0.7, 1.12 ], age: [ 0.24, 0.5 ], vary: 0.24 },
	],
	surfaces: {
		rush: {
			...LEAFLET_SHEET, ages: [ [ 0.042, 0.115, 0.185 ], [ 0.02, 0.066, 0.135 ], [ 0.011, 0.035, 0.088 ], [ 0.03, 0.036, 0.065 ], [ 0.15, 0.1, 0.05 ], [ 0.105, 0.068, 0.04 ] ], through: [ 1, 1.7, 1.6 ], share: 0.3, gloss: 0.27, shine: 0.6,
			paint: { veins: 'parallel', outline: { widest: 0.24, base: 0.2, tip: 0.75, foot: 0.75 }, aspect: 53, pairs: 6, midrib: 0.08, streaks: 0.2, size: 256 }, mottle: 0.24, vein: [ 1.3, 1.25, 1.2 ],
		},
		scale: {
			...LEAFLET_SHEET, ages: [ [ 0.33, 0.27, 0.045 ], [ 0.29, 0.18, 0.03 ], [ 0.22, 0.095, 0.021 ], [ 0.12, 0.042, 0.017 ], [ 0.07, 0.026, 0.014 ], [ 0.036, 0.018, 0.012 ] ], through: [ 1.5, 1.1, 0.3 ], share: 0.22, gloss: 0.36, shine: 0.5,
			paint: { veins: 'parallel', outline: { widest: 0.45, base: 0.3, tip: 0.8, foot: 0.75 }, aspect: 1.27, pairs: 7, midrib: 0.06, tiles: 4, size: 256 }, relief: 0.0003, mottle: 0.24, vein: [ 0.75, 0.62, 0.55 ],
		},
		stalk: { ...STALK, ages: [ [ 0.3, 0.23, 0.08 ], [ 0.26, 0.17, 0.065 ], [ 0.22, 0.12, 0.055 ], [ 0.17, 0.085, 0.045 ], [ 0.12, 0.065, 0.04 ], [ 0.07, 0.044, 0.03 ] ] },
	},
};

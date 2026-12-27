// What covers the forest's floor: a round-leaved herb, two mosses, and what has fallen.
import type { Blade, PlantNumbers, Rind, Sheet, Shoot } from '../../../packages/render/plants.ts';

// ---- the herb: upright stems of 6 to 20 cm with 3 to 5 crossed pairs of pointed oval leaves of 2 to 7 cm, in tiers
const HERB_OUTLINE = { widest: 0.45, base: 0.62, tip: 0.95 };
const HERB_LEAF: Blade = {
	kind: 'blade', surface: 'herb', length: 0.052, width: 0.0215, outline: HERB_OUTLINE, rows: 28, columns: 12,
	bend: { arc: 0.55, weight: 0.2, twist: 0.12 }, fold: 0.22, cup: - 0.4, wave: { count: 1.6, height: 0.08 }, pucker: { count: 7, height: 0.09, climb: 0.9 }, ages: { tip: 0.05, edge: 0.05 }, stalk: { length: 0.01, radius: 0.0007, surface: 'stalk' }, tiles: 4, vary: 0.45,
};
const HERB: Shoot = {
	kind: 'shoot', length: 0.11, radius: [ 0.0014, 0.0008 ], surface: 'stalk', sides: 6, steps: 10, bend: { arc: 0.15, wander: 0.12, waves: 1.2 },
	bare: 0.2, rank: 'crossed', count: 3, crowd: 1.35, outline: { widest: 0.5, base: 0.5, tip: 0.6, foot: 0.4, end: 0.25 }, narrow: 0.8, angle: [ 1.6, 0.95 ], light: 0.7, member: HERB_LEAF, vary: 0.24, missing: 0.05, aged: - 0.25,
};
const HERB_SHEET: Sheet = {
	kind: 'sheet',
	ages: [ [ 0.19, 0.27, 0.06 ], [ 0.115, 0.18, 0.05 ], [ 0.062, 0.115, 0.04 ], [ 0.15, 0.15, 0.045 ], [ 0.22, 0.12, 0.045 ], [ 0.095, 0.055, 0.03 ] ],
	through: [ 1.5, 1.4, 0.25 ], share: 0.42, gloss: 0.4, matt: 0.65, pale: 1.35,
	paint: { veins: 'pinnate', outline: HERB_OUTLINE, aspect: 2.42, pairs: 7, climb: 0.9, swing: 0.9, net: 26, midrib: 0.05, quilt: 0.8, spots: 4, holes: 0.4, tiles: 4, size: 512 },
	relief: 0.0007, mottle: 0.28, vein: [ 1.4, 1.3, 1.25 ],
};
const STALK: Rind = {
	kind: 'rind', ages: [ [ 0.14, 0.2, 0.06 ], [ 0.12, 0.17, 0.05 ], [ 0.12, 0.13, 0.05 ], [ 0.13, 0.09, 0.045 ], [ 0.1, 0.06, 0.035 ], [ 0.06, 0.04, 0.025 ] ],
	gloss: 0.5, paint: { fibres: 20, long: 12, rough: 0.2, size: 256 }, relief: 0.0001, mottle: 0.12,
};
export const ROUND_LEAF: PlantNumbers = {
	name: 'round-leaf', habit: 'patch', radius: 0.36, edge: 0.45, lean: { over: 0.2, angle: 0.18 },
	kinds: [ { density: 130, member: HERB, slant: 0.14, size: [ 0.5, 1.7 ], age: [ 0.22, 0.74 ], aging: 1.3, lightness: [ 0.55, 1.25 ], warmth: [ - 1.4, 1.3 ], stands: { over: 0.22, share: 0.72 } } ],
	surfaces: { herb: HERB_SHEET, stalk: STALK },
};

// ---- a creeper: rooting runners of 10 to 20 cm whose pairs of scalloped oval leaves of 1 to 3 cm stand on stalks and turn level, over ground and logs
const CREEPER_OUTLINE = { widest: 0.33, base: 0.36, tip: 1, foot: 0.2 };
const CREEPER_LEAF: Blade = {
	kind: 'blade', surface: 'creeper', length: 0.027, width: 0.0178, outline: CREEPER_OUTLINE, rows: 24, columns: 12, margin: { kind: 'round', count: 6, depth: 0.09, uneven: 0.6 },
	bend: { arc: 1.05, limp: - 0.7, twist: 0.15 }, fold: 0.36, cup: - 0.55, wave: { count: 1.3, height: 0.12 }, pucker: { count: 5, height: 0.11, climb: 0.6 }, torn: { count: 0.12, depth: 0.6 }, ages: { edge: 0.05 }, stalk: { length: 0.018, radius: 0.0006, surface: 'stalk' }, tiles: 4, vary: 0.42,
};
const CREEPER: Shoot = {
	kind: 'shoot', length: 0.17, radius: [ 0.0011, 0.0006 ], surface: 'stalk', sides: 5, steps: 16, bend: { sweep: 0.3, wander: 0.5, waves: 2 },
	bare: 0.04, rank: 'pairs', count: 6, crowd: 1.25, outline: { widest: 0.35, base: 0.5, tip: 0.7, foot: 0.6, end: 0.22 }, angle: [ 1.35, 0.8 ], lift: 0.95, hang: 0.5, member: CREEPER_LEAF, terminal: true, vary: 0.3, missing: 0.08, aged: - 0.35,
};
export const CREEPING_LEAF = {
	name: 'creeping-leaf', habit: 'patch', radius: 0.17, edge: 0.5, mound: { height: 0.02, lumps: 0.05, over: 0.1 },
	kinds: [ { density: 620, member: CREEPER, lies: true, turned: 0, sinks: 0.55, slant: 0.08, size: [ 0.5, 1.15 ], age: [ 0.25, 0.72 ], aging: 1.2, lightness: [ 0.78, 1.15 ], warmth: [ - 0.7, 0.7 ] } ],
	surfaces: { creeper: { ...HERB_SHEET, gloss: 0.42, paint: { veins: 'pinnate', outline: CREEPER_OUTLINE, aspect: 1.52, pairs: 5, climb: 0.7, swing: 0.6, net: 18, midrib: 0.045, quilt: 0.9, spots: 4, holes: 0.3, tiles: 4, size: 512 } }, stalk: STALK },
} satisfies PlantNumbers;
/** the same down a bank or a log's side, where its leaves hang one over the next like tiles */
export const CREEPING_BANK: PlantNumbers = { ...CREEPING_LEAF, name: 'creeping-bank', slope: 1.1, kinds: [ { ...CREEPING_LEAF.kinds[ 0 ], density: 900 } ] };

// ---- a cushion moss: domes of stems of 1 to 2 cm, leaves of 2 to 3 mm all round them, 9 stems a square centimetre
const MOSS_LEAF: Blade = { kind: 'blade', surface: 'moss', length: 0.0032, width: 0.0009, outline: { widest: 0.3, base: 0.4, tip: 1.3 }, rows: 4, columns: 2, bend: { arc: 0.5 }, fold: 0.3, vary: 0.3 };
export const MOSS_STEM: Shoot = {
	kind: 'shoot', length: 0.015, radius: [ 0.00022, 0.00012 ], surface: 'moss-stem', sides: 3, steps: 5, bend: { arc: 0.2, wander: 0.2 }, bare: 0.12, rank: 'spiral', count: 26, crowd: 1.35,
	outline: { widest: 0.6, base: 0.4, tip: 0.35, foot: 0.5, end: 0.6 }, angle: [ 1.15, 0.45 ], member: MOSS_LEAF, vary: 0.25, aged: - 0.3,
};
const MOSS_SHEET: Sheet = {
	kind: 'sheet', ages: [ [ 0.23, 0.31, 0.03 ], [ 0.13, 0.2, 0.02 ], [ 0.06, 0.105, 0.014 ], [ 0.1, 0.085, 0.018 ], [ 0.1, 0.066, 0.024 ], [ 0.05, 0.034, 0.018 ] ],
	through: [ 1.4, 1.35, 0.35 ], share: 0.5, gloss: 0.55, matt: 0.6, pale: 1.05, paint: { veins: 'parallel', outline: { widest: 0.3, base: 0.4, tip: 1.3 }, aspect: 3.5, pairs: 3, midrib: 0.12, size: 64 }, relief: 0.00002, mottle: 0.08, vein: [ 1.1, 1.1, 1 ],
};
const MOSS_STEMS: Rind = { ...STALK, ages: [ [ 0.1, 0.12, 0.03 ], [ 0.09, 0.09, 0.03 ], [ 0.08, 0.06, 0.025 ], [ 0.07, 0.045, 0.02 ], [ 0.05, 0.03, 0.017 ], [ 0.04, 0.026, 0.016 ] ] };
export const CUSHION_MOSS: PlantNumbers = {
	name: 'cushion-moss', habit: 'patch', radius: 0.042, edge: 0.12, mound: { height: 0.024, lumps: 0.008, over: 0.017 }, lean: { over: 0.02, angle: 0.25 }, differs: { age: 0.08, lightness: 0.1, warmth: 0.25 },
	kinds: [ { density: 90000, member: MOSS_STEM, slant: 0.14, size: [ 0.7, 1.25 ], age: [ 0.1, 0.55 ], lightness: [ 0.85, 1.15 ], warmth: [ - 0.3, 0.3 ] } ],
	surfaces: { moss: MOSS_SHEET, 'moss-stem': MOSS_STEMS },
};
// ---- a leafy moss: small domes of rosettes, their thin broad leaves of 2 to 4 mm letting the light through, some stems dead and brown
const LEAFY_OUTLINE = { widest: 0.58, base: 0.75, tip: 0.55 };
const LEAFY_STEM: Shoot = {
	kind: 'shoot', length: 0.014, radius: [ 0.0003, 0.0002 ], surface: 'moss-stem', sides: 4, steps: 5, bend: { arc: 0.35, wander: 0.25 }, bare: 0.2, rank: 'spiral', count: 13, crowd: 1.6,
	outline: { widest: 0.8, base: 0.6, tip: 0.4, foot: 0.35, end: 0.6 }, angle: [ 1.5, 0.75 ], light: 0.35, vary: 0.28, aged: - 0.3, terminal: true,
	member: { kind: 'blade', surface: 'leafy', length: 0.0042, width: 0.0025, outline: LEAFY_OUTLINE, rows: 6, columns: 4, bend: { arc: 0.6 }, fold: 0.15, cup: - 0.35, wave: { count: 1.5, height: 0.14 }, vary: 0.4 },
};
export const LEAFY_MOSS: PlantNumbers = {
	name: 'leafy-moss', habit: 'patch', radius: 0.03, edge: 0.3, mound: { height: 0.014, lumps: 0.008, over: 0.014 }, lean: { over: 0.02, angle: 0.3 },
	kinds: [
		{ density: 46000, member: LEAFY_STEM, slant: 0.2, size: [ 0.5, 1.2 ], age: [ 0.12, 0.6 ], lightness: [ 0.7, 1.25 ], warmth: [ - 0.5, 0.6 ], stands: { over: 0.02, share: 0.85 } },
		{ density: 16000, member: LEAFY_STEM, slant: 0.5, size: [ 0.35, 0.8 ], age: [ 0.7, 1 ], lightness: [ 0.7, 1.2 ], warmth: [ - 0.4, 0.8 ], stands: { over: 0.02, share: 0.5 } },
	],
	surfaces: {
		leafy: {
			kind: 'sheet', ages: [ [ 0.36, 0.43, 0.05 ], [ 0.21, 0.29, 0.034 ], [ 0.1, 0.155, 0.025 ], [ 0.2, 0.14, 0.035 ], [ 0.15, 0.085, 0.032 ], [ 0.065, 0.042, 0.022 ] ],
			through: [ 1.45, 1.5, 0.25 ], share: 0.5, gloss: 0.36, matt: 0.45, pale: 1.05, paint: { veins: 'parallel', outline: LEAFY_OUTLINE, aspect: 1.7, pairs: 4, midrib: 0.09, size: 128 }, relief: 0.00003, mottle: 0.12, vein: [ 1.1, 1.05, 1 ],
		},
		'moss-stem': MOSS_STEMS,
	},
};
// ---- a feather moss: flat branched fronds of 3 to 6 cm lying over one another
const FEATHER: Shoot = {
	...MOSS_STEM, length: 0.05, radius: [ 0.0004, 0.0002 ], steps: 12, bend: { arc: 0.5, wander: 0.35, waves: 1.5 }, bare: 0.06, rank: 'alternate', count: 30, crowd: 1.1, outline: { widest: 0.35, base: 0.5, tip: 0.8, foot: 0.3 }, angle: [ 1.1, 0.7 ], lift: 0.1, vary: 0.35, aged: - 0.25,
	member: { ...MOSS_STEM, length: 0.013, radius: [ 0.00018, 0.0001 ], steps: 4, bend: { arc: 0.3, wander: 0.1 }, bare: 0, count: 15, crowd: 1, angle: [ 0.7, 0.5 ], outline: { widest: 0.4, base: 0.4, tip: 0.5, foot: 0.5, end: 0.4 }, member: { ...MOSS_LEAF, length: 0.0021, width: 0.0009, rows: 3 }, vary: 0.25, aged: - 0.12 },
};
export const FEATHER_MOSS = {
	name: 'feather-moss', habit: 'patch', radius: 0.09, edge: 0.3, mound: { height: 0.008, lumps: 0.012, over: 0.035 }, differs: { age: 0.13, lightness: 0.14, warmth: 0.35 },
	kinds: [ { density: 9000, member: FEATHER, slant: 0.95, size: [ 0.55, 1.2 ], age: [ 0.3, 0.66 ], lightness: [ 0.85, 1.15 ], warmth: [ - 0.2, 0.4 ] } ],
	surfaces: { moss: MOSS_SHEET, 'moss-stem': MOSS_STEMS },
} satisfies PlantNumbers;

/** the same down a bank or a log's side, every frond hanging over the one below */
export const FEATHER_BANK: PlantNumbers = {
	...FEATHER_MOSS, name: 'feather-bank', radius: 0.05, slope: 1, mound: { height: 0.004, lumps: 0.012, over: 0.035 },
	kinds: [ { ...FEATHER_MOSS.kinds[ 0 ], density: 11000, member: { ...FEATHER, length: 0.034, bend: { arc: 0.5, weight: 1.7, limp: - 0.3, wander: 0.3, waves: 1.5 } }, slant: 0.75 } ],
};

// ---- a pale moss: loose tufts of branched strands, 3 to 9 cm, on roots and stones in the light
export const PALE_MOSS: PlantNumbers = {
	name: 'pale-moss', habit: 'patch', radius: 0.085, edge: 0.4, mound: { height: 0.012, lumps: 0.02, over: 0.04 },
	kinds: [ { density: 1500, member: { ...FEATHER, vary: 0.45 }, slant: 0.65, size: [ 0.6, 1.7 ], age: [ 0.05, 0.6 ], lightness: [ 0.7, 1.25 ], warmth: [ - 0.3, 0.5 ] } ],
	surfaces: {
		moss: { ...MOSS_SHEET, ages: [ [ 0.42, 0.46, 0.17 ], [ 0.32, 0.37, 0.12 ], [ 0.2, 0.255, 0.07 ], [ 0.2, 0.19, 0.07 ], [ 0.17, 0.13, 0.06 ], [ 0.09, 0.07, 0.04 ] ], through: [ 1.2, 1.15, 0.6 ] },
		'moss-stem': { ...MOSS_STEMS, ages: [ [ 0.3, 0.3, 0.14 ], [ 0.25, 0.25, 0.11 ], [ 0.17, 0.16, 0.07 ], [ 0.12, 0.09, 0.045 ], [ 0.08, 0.055, 0.03 ], [ 0.05, 0.035, 0.022 ] ] },
	},
};

// ---- what falls: the canopy's leaves, creased as they dried, whole and broken, leaflets, twigs and crumbs, the oldest lowest
const FALLEN_OUTLINE = { widest: 0.45, base: 0.62, tip: 0.95 }, NARROW = { widest: 0.4, base: 0.7, tip: 1.15 };
export const FALLEN: Blade = {
	kind: 'blade', surface: 'fallen', length: 0.072, width: 0.031, outline: FALLEN_OUTLINE, rows: 26, columns: 14,
	bend: { arc: 0.12, limp: 0.3, twist: 0.1 }, fold: 0.1, cup: 0.2, wave: { count: 1.4, height: 0.05 }, crumple: { height: 0.14, size: 1 }, ages: { tip: 0.06, edge: 0.07 }, stalk: { length: 0.012, radius: 0.0009, surface: 'twig' }, tiles: 6, vary: 0.6,
};
export const BROKEN: Blade = {
	kind: 'blade', surface: 'fallen', length: 0.027, width: 0.019, outline: { widest: 0.45, base: 0.3, tip: 0.35, foot: 0.45, end: 0.3 }, rows: 16, columns: 10, margin: { kind: 'teeth', count: 3, depth: 0.55, uneven: 1 },
	bend: { arc: 0.15 }, fold: 0.06, cup: 0.2, crumple: { height: 0.14, size: 1 }, tiles: 6, vary: 0.8,
};
export const FALLEN_TWIG: Shoot = {
	kind: 'shoot', loose: true, length: 0.16, radius: [ 0.0028, 0.0012 ], surface: 'twig', sides: 7, steps: 12, bend: { wander: 0.2, waves: 1.6 }, bare: 0.2, rank: 'alternate', count: 4, outline: { widest: 0.3, base: 0.4, tip: 0.6, foot: 0.5 }, angle: [ 0.8, 0.7 ], vary: 0.6, missing: 0.3,
	member: { kind: 'shoot', length: 0.055, radius: [ 0.0014, 0.0007 ], surface: 'twig', sides: 5, steps: 6, bend: { wander: 0.25 }, bare: 1, rank: 'alternate', count: 0, outline: FALLEN_OUTLINE, angle: [ 0.8, 0.8 ], member: FALLEN },
};
const FALLEN_SHEET: Sheet = {
	...HERB_SHEET, ages: [ [ 0.2, 0.24, 0.05 ], [ 0.16, 0.19, 0.04 ], [ 0.24, 0.2, 0.08 ], [ 0.44, 0.3, 0.15 ], [ 0.26, 0.115, 0.045 ], [ 0.036, 0.02, 0.024 ] ],
	share: 0.24, through: [ 1.4, 1.1, 0.6 ], gloss: 0.32, matt: 0.6, pale: 1.25, mottle: 0.3, relief: 0.001, vein: [ 1.25, 1.2, 1.15 ],
	paint: { veins: 'pinnate', outline: FALLEN_OUTLINE, aspect: 2.44, pairs: 9, climb: 0.7, swing: 1, net: 34, midrib: 0.05, quilt: 0.9, spots: 7, holes: 0.7, tiles: 6, size: 512 },
};
const TWIG_RIND: Rind = {
	kind: 'rind', ages: [ [ 0.14, 0.12, 0.07 ], [ 0.14, 0.11, 0.07 ], [ 0.15, 0.11, 0.075 ], [ 0.16, 0.115, 0.08 ], [ 0.11, 0.075, 0.05 ], [ 0.065, 0.045, 0.032 ] ],
	gloss: 0.75, paint: { fibres: 22, long: 7, rough: 0.7, size: 512 }, relief: 0.0006, mottle: 0.2,
};
export const LITTER: PlantNumbers = {
	name: 'litter', habit: 'patch', radius: 0.55, edge: 0.4,
	kinds: [
		{ density: 190, member: FALLEN, lies: true, slant: 0.05, size: [ 0.4, 1.2 ], age: [ 0.9, 1 ], aging: 0.6, lightness: [ 0.5, 1 ], warmth: [ - 0.6, 0.4 ] },
		{ density: 15000, member: { ...BROKEN, length: 0.0075, width: 0.0046, rows: 7, columns: 4, margin: { kind: 'teeth', count: 2, depth: 0.6, uneven: 1 }, crumple: { height: 0.16, size: 1.2 }, vary: 0.95 }, lies: true, slant: 0.04, size: [ 0.35, 1.8 ], age: [ 0.9, 1 ], aging: 0.35, lightness: [ 0.25, 0.9 ], warmth: [ - 1, 1 ] },
		{ density: 30, member: FALLEN_TWIG, lies: true, slant: 0.05, size: [ 0.3, 0.8 ], age: [ 0.6, 1 ], lightness: [ 0.6, 1.3 ] },
		{ density: 640, member: BROKEN, lies: true, slant: 0.05, size: [ 0.3, 1.2 ], age: [ 0.72, 1 ], aging: 0.75, lightness: [ 0.3, 1.1 ], warmth: [ - 1.4, 1.4 ] },
		{ density: 340, member: { ...FALLEN, length: 0.066, width: 0.016, outline: NARROW }, lies: true, slant: 0.05, size: [ 0.45, 1.25 ], age: [ 0.72, 1 ], aging: 0.8, lightness: [ 0.3, 1.1 ], warmth: [ - 1.2, 1.2 ] },
		{ density: 210, member: FALLEN, lies: true, slant: 0.05, size: [ 0.4, 1.35 ], age: [ 0.74, 1 ], aging: 0.7, lightness: [ 0.3, 1.05 ], warmth: [ - 1.2, 1.2 ] },
	],
	surfaces: { fallen: FALLEN_SHEET, twig: TWIG_RIND },
};

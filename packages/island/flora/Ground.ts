// What covers the forest's floor: a round-leaved herb, two mosses, and what has fallen.
import type { Blade } from '../../render/vegetation/grown/Blade.ts';
import type { PlantNumbers } from '../../render/vegetation/grown/Grown.ts';
import type { Shoot } from '../../render/vegetation/grown/Shoot.ts';
import type { Rind, Sheet } from '../../render/vegetation/grown/Surface.ts';

// ---- the herb: stems of 5 to 16 cm with 5 to 9 oval leaves of 2.5 to 5 cm, their faces to the sky
const HERB_OUTLINE = { widest: 0.48, base: 0.6, tip: 0.8 };
const HERB_LEAF: Blade = {
	kind: 'blade', surface: 'herb', length: 0.044, width: 0.027, outline: HERB_OUTLINE, rows: 12, columns: 8,
	bend: { arc: 0.4, weight: 0.12 }, fold: 0.2, cup: - 0.35, wave: { count: 2.5, height: 0.06 }, ages: { tip: 0.05, edge: 0.05 }, stalk: { length: 0.012, radius: 0.0007, surface: 'stalk' }, tiles: 4, vary: 0.42,
};
const HERB: Shoot = {
	kind: 'shoot', length: 0.11, radius: [ 0.0014, 0.0008 ], surface: 'stalk', sides: 6, steps: 10, bend: { arc: 0.15, wander: 0.12, waves: 1.2 },
	bare: 0.22, rank: 'spiral', count: 7, crowd: 1.2, outline: { widest: 0.55, base: 0.5, tip: 0.35, foot: 0.45, end: 0.5 }, angle: [ 1.35, 0.7 ], light: 0.85, member: HERB_LEAF, terminal: true, vary: 0.22, aged: - 0.22,
};
const HERB_SHEET: Sheet = {
	kind: 'sheet',
	ages: [ [ 0.2, 0.29, 0.06 ], [ 0.125, 0.2, 0.045 ], [ 0.068, 0.125, 0.036 ], [ 0.17, 0.16, 0.04 ], [ 0.22, 0.12, 0.045 ], [ 0.095, 0.055, 0.03 ] ],
	through: [ 1.4, 1.35, 0.3 ], share: 0.45, gloss: 0.46, matt: 0.65, pale: 1.35,
	paint: { veins: 'pinnate', outline: HERB_OUTLINE, aspect: 1.63, pairs: 6, climb: 0.75, swing: 0.9, net: 26, midrib: 0.05, quilt: 0.8, spots: 3, holes: 0.35, tiles: 4, size: 512 },
	relief: 0.0006, mottle: 0.2, vein: [ 1.35, 1.25, 1.2 ],
};
const STALK: Rind = {
	kind: 'rind', ages: [ [ 0.14, 0.2, 0.06 ], [ 0.12, 0.17, 0.05 ], [ 0.12, 0.13, 0.05 ], [ 0.13, 0.09, 0.045 ], [ 0.1, 0.06, 0.035 ], [ 0.06, 0.04, 0.025 ] ],
	gloss: 0.5, paint: { fibres: 20, long: 12, rough: 0.2, size: 256 }, relief: 0.0001, mottle: 0.12,
};
export const ROUND_LEAF: PlantNumbers = {
	name: 'round-leaf', habit: 'patch', radius: 0.36, edge: 0.45, lean: { over: 0.2, angle: 0.18 },
	kinds: [ { density: 210, member: HERB, slant: 0.2, size: [ 0.45, 1.4 ], age: [ 0.22, 0.74 ], aging: 1.3, lightness: [ 0.7, 1.25 ], warmth: [ - 0.9, 1 ], stands: { over: 0.22, share: 0.72 } } ],
	surfaces: { herb: HERB_SHEET, stalk: STALK },
};

// ---- a cushion moss: stems of 1 to 2 cm, leaves of 2 to 3 mm all round them, 8 stems a square centimetre
const MOSS_LEAF: Blade = { kind: 'blade', surface: 'moss', length: 0.0032, width: 0.0009, outline: { widest: 0.3, base: 0.4, tip: 1.3 }, rows: 4, columns: 2, bend: { arc: 0.5 }, fold: 0.3, vary: 0.3 };
const MOSS_STEM: Shoot = {
	kind: 'shoot', length: 0.019, radius: [ 0.00022, 0.00012 ], surface: 'moss-stem', sides: 3, steps: 5, bend: { arc: 0.2, wander: 0.2 }, bare: 0.12, rank: 'spiral', count: 26, crowd: 1.35,
	outline: { widest: 0.6, base: 0.4, tip: 0.35, foot: 0.5, end: 0.6 }, angle: [ 1.15, 0.45 ], member: MOSS_LEAF, vary: 0.25, aged: - 0.3,
};
const MOSS_SHEET: Sheet = {
	kind: 'sheet', ages: [ [ 0.23, 0.31, 0.03 ], [ 0.13, 0.2, 0.02 ], [ 0.06, 0.105, 0.014 ], [ 0.1, 0.085, 0.018 ], [ 0.1, 0.066, 0.024 ], [ 0.05, 0.034, 0.018 ] ],
	through: [ 1.4, 1.35, 0.35 ], share: 0.5, gloss: 0.55, matt: 0.6, pale: 1.05, paint: { veins: 'parallel', outline: { widest: 0.3, base: 0.4, tip: 1.3 }, aspect: 3.5, pairs: 3, midrib: 0.12, size: 64 }, relief: 0.00002, mottle: 0.08, vein: [ 1.1, 1.1, 1 ],
};
const MOSS_STEMS: Rind = { ...STALK, ages: [ [ 0.1, 0.12, 0.03 ], [ 0.09, 0.09, 0.03 ], [ 0.08, 0.06, 0.025 ], [ 0.07, 0.045, 0.02 ], [ 0.05, 0.03, 0.017 ], [ 0.04, 0.026, 0.016 ] ] };
export const CUSHION_MOSS: PlantNumbers = {
	name: 'cushion-moss', habit: 'patch', radius: 0.055, edge: 0.18, mound: { height: 0.016, lumps: 0.012, over: 0.022 }, lean: { over: 0.02, angle: 0.25 },
	kinds: [ { density: 85000, member: MOSS_STEM, slant: 0.14, size: [ 0.7, 1.25 ], age: [ 0.3, 0.62 ], lightness: [ 0.85, 1.15 ], warmth: [ - 0.3, 0.3 ] } ],
	surfaces: { moss: MOSS_SHEET, 'moss-stem': MOSS_STEMS },
};
// ---- a feather moss: flat branched fronds of 3 to 6 cm lying over one another
const FEATHER: Shoot = {
	...MOSS_STEM, length: 0.05, radius: [ 0.0004, 0.0002 ], steps: 12, bend: { arc: 0.5, wander: 0.35, waves: 1.5 }, bare: 0.06, rank: 'alternate', count: 30, crowd: 1.1, outline: { widest: 0.35, base: 0.5, tip: 0.8, foot: 0.3 }, angle: [ 1.1, 0.7 ], lift: 0.1, vary: 0.35, aged: - 0.25,
	member: { ...MOSS_STEM, length: 0.013, radius: [ 0.00018, 0.0001 ], steps: 4, bend: { arc: 0.3, wander: 0.1 }, bare: 0, count: 15, crowd: 1, angle: [ 0.7, 0.5 ], outline: { widest: 0.4, base: 0.4, tip: 0.5, foot: 0.5, end: 0.4 }, member: { ...MOSS_LEAF, length: 0.0021, width: 0.0009, rows: 3 }, vary: 0.25, aged: - 0.12 },
};
export const FEATHER_MOSS: PlantNumbers = {
	name: 'feather-moss', habit: 'patch', radius: 0.09, edge: 0.3, mound: { height: 0.008, lumps: 0.012, over: 0.035 },
	kinds: [ { density: 9000, member: FEATHER, slant: 0.95, size: [ 0.55, 1.2 ], age: [ 0.3, 0.66 ], lightness: [ 0.85, 1.15 ], warmth: [ - 0.2, 0.4 ] } ],
	surfaces: { moss: MOSS_SHEET, 'moss-stem': MOSS_STEMS },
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

// ---- what falls: leaves of the canopy, curled as they dried, leaflets, blades, twigs and crumbs
const FALLEN_OUTLINE = { widest: 0.45, base: 0.62, tip: 0.95 }, NARROW = { widest: 0.4, base: 0.7, tip: 1.15 };
const FALLEN: Blade = {
	kind: 'blade', surface: 'fallen', length: 0.1, width: 0.041, outline: FALLEN_OUTLINE, rows: 16, columns: 8,
	bend: { arc: - 0.35, limp: 0.3 }, fold: 0.18, cup: 0.7, wave: { count: 2.2, height: 0.22 }, ages: { tip: 0.06, edge: 0.07 }, stalk: { length: 0.012, radius: 0.0009, surface: 'twig' }, tiles: 6, vary: 0.75,
};
const TWIG: Shoot = {
	kind: 'shoot', length: 0.16, radius: [ 0.0028, 0.0012 ], surface: 'twig', sides: 7, steps: 12, bend: { wander: 0.2, waves: 1.6 }, bare: 0.2, rank: 'alternate', count: 4, outline: { widest: 0.3, base: 0.4, tip: 0.6, foot: 0.5 }, angle: [ 0.8, 0.7 ], vary: 0.6, missing: 0.3,
	member: { kind: 'shoot', length: 0.055, radius: [ 0.0014, 0.0007 ], surface: 'twig', sides: 5, steps: 6, bend: { wander: 0.25 }, bare: 1, rank: 'alternate', count: 0, outline: FALLEN_OUTLINE, angle: [ 0.8, 0.8 ], member: FALLEN },
};
const FALLEN_SHEET: Sheet = {
	...HERB_SHEET, ages: [ [ 0.2, 0.24, 0.05 ], [ 0.16, 0.19, 0.04 ], [ 0.12, 0.13, 0.035 ], [ 0.36, 0.23, 0.06 ], [ 0.3, 0.13, 0.05 ], [ 0.12, 0.062, 0.04 ] ],
	share: 0.3, through: [ 1.4, 1.1, 0.6 ], gloss: 0.62, matt: 0.75, pale: 1.2, mottle: 0.26, relief: 0.001, vein: [ 1.25, 1.2, 1.15 ],
	paint: { veins: 'pinnate', outline: FALLEN_OUTLINE, aspect: 2.44, pairs: 9, climb: 0.7, swing: 1, net: 34, midrib: 0.05, quilt: 0.9, spots: 7, holes: 0.7, tiles: 6, size: 512 },
};
const TWIG_RIND: Rind = {
	kind: 'rind', ages: [ [ 0.14, 0.12, 0.07 ], [ 0.14, 0.11, 0.07 ], [ 0.15, 0.11, 0.075 ], [ 0.16, 0.115, 0.08 ], [ 0.11, 0.075, 0.05 ], [ 0.065, 0.045, 0.032 ] ],
	gloss: 0.75, paint: { fibres: 22, long: 7, rough: 0.7, size: 512 }, relief: 0.0006, mottle: 0.2,
};
export const LITTER: PlantNumbers = {
	name: 'litter', habit: 'patch', radius: 0.55, edge: 0.4,
	kinds: [
		{ density: 2600, member: { kind: 'blade', surface: 'fallen', length: 0.014, width: 0.007, outline: { widest: 0.5, base: 0.3, tip: 0.4 }, rows: 4, columns: 2, bend: { arc: 0.3 }, fold: 0.2, cup: 0.4, tiles: 6, vary: 0.9 }, lies: true, slant: 0.35, size: [ 0.4, 1.7 ], age: [ 0.76, 1 ], aging: 0.6, lightness: [ 0.4, 1.7 ], warmth: [ - 0.8, 0.8 ] },
		{ density: 130, member: FALLEN, lies: true, slant: 0.12, size: [ 0.45, 1.3 ], age: [ 0.9, 1 ], aging: 0.7, lightness: [ 0.6, 1.1 ], warmth: [ - 0.4, 0.3 ] },
		{ density: 26, member: TWIG, lies: true, slant: 0.06, size: [ 0.4, 1.6 ], age: [ 0.6, 1 ], lightness: [ 0.7, 1.3 ] },
		{ density: 110, member: { ...FALLEN, length: 0.085, width: 0.022, outline: NARROW, bend: { arc: - 0.6, limp: 0.3 } }, lies: true, slant: 0.16, size: [ 0.5, 1.25 ], age: [ 0.72, 1 ], aging: 0.8, lightness: [ 0.45, 1.6 ], warmth: [ - 1.1, 1.1 ] },
		{ density: 90, member: FALLEN, lies: true, slant: 0.2, size: [ 0.5, 1.25 ], age: [ 0.72, 1 ], aging: 0.6, lightness: [ 0.45, 1.6 ], warmth: [ - 1.1, 1.1 ] },
	],
	surfaces: { fallen: FALLEN_SHEET, twig: TWIG_RIND },
};

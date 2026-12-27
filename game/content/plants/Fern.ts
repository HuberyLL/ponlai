// The ferns' numbers: a sword fern's clump, a shield fern's clump and a tree fern.
//
// Sizes and counts are the living plants' (Nephrolepis, Cyclosorus and Dryopteris, Cyathea); the
// three share one way of building a frond (packages/render/vegetation/grown/Shoot.ts).
import type { Blade, PlantNumbers, Rind, Ring, Sheet, Shoot } from '../../../packages/render/plants.ts';
import { CUSHION_MOSS, MOSS_STEM } from './Ground.ts';

const PINNA_OUTLINE = { widest: 0.24, base: 0.3, tip: 0.46, foot: 0.3 };

/** a sword fern's leaflet: 3 to 4 cm, blunt, its margin scalloped, an ear at its upper foot */
const SWORD_PINNA: Blade = {
	kind: 'blade', surface: 'pinna', length: 0.037, width: 0.0108, outline: PINNA_OUTLINE, rows: 36, columns: 6,
	bend: { arc: 0.45, sweep: 0.24, weight: 0.14, wander: 0.05, twist: 0.12 }, fold: 0.12, cup: - 0.3, pucker: { count: 9, height: 0.1, climb: 0.6 }, wave: { count: 2.5, height: 0.12 }, margin: { kind: 'round', count: 9, depth: 0.09 }, ear: 0.35,
	ages: { tip: 0.07, edge: 0.03 }, vary: 0.22,
};

const SWORD_FROND: Shoot = {
	kind: 'shoot', length: 0.64, radius: [ 0.0024, 0.0008 ], surface: 'midrib', sides: 6, steps: 44, groove: 0.3,
	bend: { arc: 0.45, weight: 0.7, limp: 0.7, wander: 0.07, waves: 1.6, twist: 0.55 },
	bare: 0.08, rank: 'alternate', count: 108, crowd: 1.2, outline: { widest: 0.42, base: 0.42, tip: 0.38, foot: 0.36, end: 0.22 }, narrow: 0.4,
	angle: [ 1.53, 1.2 ], lift: 0.06, tilt: 0.14, member: SWORD_PINNA, terminal: true, vary: 0.22, missing: 0.025, harm: 0.9, unrest: 0.14, aged: - 0.1, woody: 0.2,
};

const LIVE: Ring = { kind: 'ring', count: [ 8, 12 ], member: SWORD_FROND, rise: [ 1.42, 0.3 ], open: 0.85, radius: [ 0.006, 0.03 ], drop: [ 0, 0.015 ], size: [ 0.8, 1 ], age: [ 0.24, 0.7 ], weight: [ 0.5, 1.9 ], lightness: [ 1.12, 0.92 ], warmth: [ 0.25, 0 ], vary: 0.38 };
/** the old ones under them: some still green and broken, their leaflets half gone, the rest brown */
const WORN: Ring = { ...LIVE, count: [ 3, 6 ], member: { ...SWORD_FROND, missing: 0.22, harm: 2 }, rise: [ 0.7, - 0.2 ], size: [ 0.45, 0.8 ], age: [ 0.6, 0.82 ], weight: [ 1.5, 2.4 ], vary: 0.4 };
/** dried, a leaflet rolls up and hangs from the midrib, and half of them have gone */
const SHRUNK: Blade = { ...SWORD_PINNA, width: 0.0095, bend: { arc: 1.5, weight: 1.6, twist: 1.6, wander: 0.2 }, fold: 0.5, cup: 1.4, pucker: undefined, crumple: { height: 0.6, size: 1 }, vary: 0.5 };
const DEAD: Ring = { kind: 'ring', count: [ 2, 4 ], member: { ...SWORD_FROND, member: SHRUNK, bend: { arc: 0.3, weight: 1.1, limp: 0.1, wander: 0.14, waves: 2, twist: 0.9 }, missing: 0.4, harm: 3, vary: 0.4 }, rise: [ 0.2, - 0.5 ], radius: [ 0.03, 0.05 ], drop: [ 0.01, 0.02 ], size: [ 0.8, 0.95 ], age: [ 0.86, 1 ], weight: [ 2.4, 3 ], vary: 0.4 };

export const PINNA: Sheet = {
	kind: 'sheet',
	ages: [ [ 0.18, 0.28, 0.065 ], [ 0.115, 0.205, 0.05 ], [ 0.06, 0.128, 0.036 ], [ 0.17, 0.155, 0.032 ], [ 0.23, 0.13, 0.05 ], [ 0.10, 0.06, 0.032 ] ],
	through: [ 1.05, 1.2, 0.6 ], share: 0.38, gloss: 0.5, matt: 0.7, pale: 1.2,
	paint: { veins: 'forked', outline: PINNA_OUTLINE, aspect: 3.5, pairs: 12, climb: 0.6, midrib: 0.07, quilt: 0.6, spots: 1.5, tiles: 4, size: 256 },
	relief: 0.0003, mottle: 0.16, vein: [ 1.2, 1.15, 1.1 ],
};
const RACHIS: Rind = {
	kind: 'rind',
	ages: [ [ 0.15, 0.23, 0.05 ], [ 0.14, 0.18, 0.038 ], [ 0.13, 0.14, 0.036 ], [ 0.12, 0.09, 0.034 ], [ 0.1, 0.06, 0.03 ], [ 0.055, 0.032, 0.02 ] ],
	gloss: 0.45, paint: { fibres: 24, long: 14, rough: 0.2, size: 256 }, relief: 0.0002, mottle: 0.15,
};

export const SWORD_FERN: PlantNumbers = { name: 'sword-fern', habit: 'clump', rings: [ LIVE, WORN, DEAD ], crowns: [ 3, 5 ], spread: 0.04, vary: 0.12, surfaces: { pinna: PINNA, midrib: { ...RACHIS, ages: [ [ 0.27, 0.32, 0.07 ], [ 0.27, 0.27, 0.06 ], [ 0.25, 0.21, 0.055 ], [ 0.2, 0.14, 0.05 ], [ 0.14, 0.08, 0.04 ], [ 0.06, 0.036, 0.024 ] ] } } };

// a shield fern's: 10 to 14 cm, cut half way in to blunt lobes
const SHIELD_OUTLINE = { widest: 0.2, base: 0.32, tip: 0.95, foot: 0.3 };
const SHIELD_PINNA: Blade = {
	kind: 'blade', surface: 'pinna', length: 0.13, width: 0.023, outline: SHIELD_OUTLINE, rows: 88, columns: 6,
	bend: { arc: 0.45, sweep: 0.35, weight: 0.35 }, fold: 0.12, cup: - 0.3, margin: { kind: 'round', count: 22, depth: 0.52 }, lean: 0.45,
	ages: { tip: 0.06, edge: 0.03 }, vary: 0.22,
};
const SHIELD_FROND: Shoot = {
	kind: 'shoot', length: 1.05, radius: [ 0.0038, 0.0007 ], surface: 'rachis', sides: 7, steps: 44, groove: 0.35,
	bend: { arc: 0.45, weight: 0.55, limp: 0.8, wander: 0.05 },
	bare: 0.2, rank: 'pairs', count: 34, crowd: 1.35, outline: { widest: 0.42, base: 0.6, tip: 0.85, foot: 0.3, end: 0.05 }, narrow: 0.55,
	angle: [ 1.5, 0.95 ], lift: 0.12, tilt: 0.2, member: SHIELD_PINNA, terminal: true, vary: 0.2, missing: 0.015, harm: 0.8, unrest: 0.16, aged: - 0.1, woody: 0.3,
};
export const SHIELD_FERN: PlantNumbers = {
	name: 'shield-fern', habit: 'clump', crowns: [ 1, 1 ], spread: 0, vary: 0.12,
	rings: [ { ...LIVE, member: SHIELD_FROND, count: [ 9, 14 ], rise: [ 1.4, 0.35 ], radius: [ 0.008, 0.045 ] }, { ...DEAD, member: { ...SHIELD_FROND, missing: 0.25 }, count: [ 1, 3 ] } ],
	surfaces: { pinna: { ...PINNA, paint: { ...PINNA.paint, outline: SHIELD_OUTLINE, aspect: 5.6, pairs: 22, climb: 0.5 } }, rachis: RACHIS },
};

// ---- the tree fern: a stem of 2.5 to 4 m, a hand and a half thick, under some twenty fronds of 1.8 to 2.4 m, twice divided. Its side
// fronds rise from the midrib, arch over and hang square to it, their leaflets folded down like a roof
const PINNULE_OUTLINE = { widest: 0.42, base: 0.42, tip: 0.56, foot: 0.2 };
const PINNULE: Blade = {
	kind: 'blade', surface: 'pinnule', length: 0.047, width: 0.0136, outline: PINNULE_OUTLINE, rows: 14, columns: 4, margin: { kind: 'round', count: 7, depth: 0.12, uneven: 0.4 },
	bend: { arc: 0.12, sweep: 0.24, weight: 0.08 }, fold: 0.18, cup: - 0.3, wave: { count: 1.5, height: 0.09 }, ages: { tip: 0.05, edge: 0.03 }, vary: 0.24,
};
/** the brown scales that clothe the young crown and the petioles' feet */
const SCALE: Blade = { kind: 'blade', surface: 'scale', length: 0.032, width: 0.0028, outline: { widest: 0.25, base: 0.4, tip: 1.5, foot: 0.4 }, rows: 6, columns: 2, bend: { arc: 0.8, weight: 0.5, wander: 0.3 }, fold: 0.4, vary: 0.6 };
const TREE_PINNA: Shoot = {
	kind: 'shoot', length: 0.56, radius: [ 0.0034, 0.001 ], surface: 'costa', sides: 6, steps: 26, bend: { arc: 1.2, weight: 0.3, limp: - 0.5, wander: 0.07, twist: 0.3 },
	bare: 0.02, rank: 'pairs', count: 36, crowd: 1.12, outline: { widest: 0.34, base: 0.36, tip: 0.6, foot: 0.84, end: 0.26 }, narrow: 0.75, angle: [ 1.34, 1.06 ], lift: - 0.45, tilt: 0.16, member: PINNULE, terminal: true, vary: 0.2, missing: 0.016, harm: 0.6, aged: - 0.06,
};
const TREE_FROND: Shoot = {
	kind: 'shoot', length: 2.3, radius: [ 0.0105, 0.0009 ], surface: 'petiole', sides: 12, steps: 54, groove: 0.3, bend: { arc: 0.5, weight: 0.75, limp: 0.45, wander: 0.05, waves: 1.3 },
	bare: 0.17, rank: 'pairs', count: 22, crowd: 1.3, outline: { widest: 0.4, base: 0.5, tip: 0.72, foot: 0.5, end: 0.14 }, narrow: 0.85, angle: [ 1.5, 1.0 ], lift: 0.45, member: TREE_PINNA, terminal: true, fur: { member: SCALE, count: 420, over: 0.17, angle: [ 0.25, 1.1 ] }, vary: 0.18, missing: 0.015, harm: 0.5, unrest: 0.13, aged: - 0.1, woody: 0.34,
};
const PETIOLE: Rind = {
	kind: 'rind', ages: [ [ 0.1, 0.13, 0.035 ], [ 0.1, 0.12, 0.035 ], [ 0.1, 0.1, 0.035 ], [ 0.09, 0.07, 0.033 ], [ 0.07, 0.045, 0.026 ], [ 0.045, 0.028, 0.018 ] ],
	gloss: 0.42, paint: { fibres: 26, long: 18, rough: 0.25, size: 512 }, relief: 0.0004, mottle: 0.2,
};
const CAUDEX: Rind = {
	kind: 'rind', ages: [ [ 0.1, 0.115, 0.02 ], [ 0.092, 0.1, 0.02 ], [ 0.082, 0.082, 0.021 ], [ 0.072, 0.06, 0.024 ], [ 0.045, 0.034, 0.02 ], [ 0.02, 0.015, 0.011 ] ],
	gloss: 0.5, shine: 0.35, paint: { fibres: 34, long: 10, rough: 0.45, cracks: 0.35, fissures: 9, pits: 0.5, size: 1024 }, relief: 0.0014, mottle: 0.6, weather: { damp: 0.75, algae: 0.3, lichen: 0.3 },
};
/** the feet of the last years' fronds, broad and keeled, one over the next like a pineapple's rind */
const ARMOUR_OUTLINE = { widest: 0.24, base: 0.3, tip: 0.72, foot: 0.72, end: 0.05 };
const ARMOUR: Blade = {
	kind: 'blade', surface: 'armour', length: 0.17, width: 0.105, outline: ARMOUR_OUTLINE, rows: 22, columns: 12,
	bend: { arc: 0.75, limp: 1.2, twist: 0.06 }, fold: - 0.42, cup: - 0.75, wave: { count: 1.5, height: 0.05 }, margin: { kind: 'teeth', count: 5, depth: 0.12, uneven: 1 }, crumple: { height: 0.06, size: 0.5, from: 0.55 }, ages: { tip: 0.34, edge: 0.22, from: 0.35 }, tiles: 4, vary: 0.24,
};
const ARMOUR_SHEET: Sheet = {
	...PINNA, ages: [ [ 0.1, 0.11, 0.026 ], [ 0.09, 0.09, 0.026 ], [ 0.08, 0.066, 0.025 ], [ 0.066, 0.045, 0.023 ], [ 0.045, 0.029, 0.018 ], [ 0.022, 0.015, 0.011 ] ],
	share: 0.04, gloss: 0.55, shine: 0.3, matt: 0.8, pale: 1.1, paint: { veins: 'parallel', outline: ARMOUR_OUTLINE, aspect: 1.6, pairs: 15, midrib: 0.12, spots: 9, tiles: 4, size: 256 }, relief: 0.0012, mottle: 0.5, vein: [ 0.8, 0.78, 0.8 ],
};
/** what is left of the fallen fronds under the crown: the feet of their stalks, one over the next */
const STUB: Shoot = {
	kind: 'shoot', length: 0.14, radius: [ 0.021, 0.0022 ], surface: 'petiole', sides: 10, steps: 9, bend: { arc: 0.35, wander: 0.35 }, bare: 1, rank: 'pairs', count: 0, outline: PINNULE_OUTLINE, angle: [ 1, 1 ], member: PINNULE, fur: { member: SCALE, count: 120, over: 1, angle: [ 0.15, 0.8 ] }, vary: 0.35,
};
const SCALES: Sheet = {
	...PINNA, ages: [ [ 0.2, 0.13, 0.06 ], [ 0.19, 0.11, 0.05 ], [ 0.17, 0.095, 0.042 ], [ 0.13, 0.07, 0.032 ], [ 0.09, 0.05, 0.026 ], [ 0.06, 0.034, 0.02 ] ],
	share: 0.3, gloss: 0.5, matt: 0.6, pale: 1.1, paint: { veins: 'parallel', outline: { widest: 0.25, base: 0.4, tip: 1.5, foot: 0.4 }, aspect: 11, pairs: 5, size: 64 }, relief: 0.00005,
};
/** a young frond still rolled up, in its fur of scales */
const CROZIER: Shoot = {
	kind: 'shoot', length: 0.8, radius: [ 0.015, 0.006 ], surface: 'petiole', sides: 12, steps: 120, bend: { arc: - 11.5, limp: 2.2, wander: 0.05 }, bare: 0, rank: 'pairs', count: 0, outline: PINNULE_OUTLINE, angle: [ 1, 1 ], member: PINNULE, fur: { member: SCALE, count: 1500, over: 1, angle: [ 0.2, 0.9 ] }, vary: 0.2,
};
const TREE_LIVE: Ring = { kind: 'ring', count: [ 17, 22 ], member: TREE_FROND, rise: [ 1.3, 0.02 ], open: 0.9, radius: [ 0.02, 0.1 ], drop: [ 0, 0.16 ], size: [ 0.78, 1.08 ], age: [ 0.34, 0.66 ], weight: [ 0.6, 1.35 ], lightness: [ 1.05, 0.88 ], warmth: [ 0.15, - 0.1 ], vary: 0.24 };
export const TREE_FERN: PlantNumbers = {
	name: 'tree-fern', habit: 'trunk', height: [ 2.5, 3.9 ], radius: [ 0.125, 0.098 ], surface: 'caudex', sides: 64, bend: { wander: 0.15, waves: 0.9 }, lean: 0.12,
	scars: { every: 0.2, depth: 0.075, stain: 0.62, uneven: 0.8 }, swell: { by: 0.3, over: 0.34 }, lumps: { height: 0.07, over: 0.14 }, flare: { by: 0.75, over: 0.22 }, age: [ 0.62, 0.4 ],
	dress: [
		{ member: SCALE, per: 9000, from: 0.9, slant: [ 0.25, 1.15 ], size: [ 0.6, 1.25 ], age: [ 0.15, 0.95 ] },
		{ member: MOSS_STEM, repeat: 24, per: 2600, from: 0, to: 0.3, slant: [ - 0.3, 0.9 ], size: [ 0.8, 1.9 ], age: [ 0.3, 0.75 ], stands: { over: 0.16, share: 0.45 } },
	],
	rings: [
		TREE_LIVE,
		// the oldest still green, hanging beside the stem
		{ ...TREE_LIVE, count: [ 3, 5 ], member: { ...TREE_FROND, bend: { arc: 0.5, weight: 2.1, limp: 0.1, wander: 0.06 } }, rise: [ - 0.1, - 0.7 ], radius: [ 0.1, 0.1 ], drop: [ 0.12, 0.24 ], size: [ 0.62, 0.86 ], age: [ 0.56, 0.7 ] },
		{ kind: 'ring', count: [ 74, 86 ], member: ARMOUR, rise: [ 1.5, 1.3 ], radius: [ 0.098, 0.106 ], drop: [ 0.1, 0.78 ], size: [ 0.86, 1.12 ], age: [ 0.3, 0.78 ], lightness: [ 1.25, 1.05 ], vary: 0.16 },
		{ kind: 'ring', count: [ 9, 14 ], member: STUB, rise: [ 1.2, 0.8 ], radius: [ 0.09, 0.1 ], drop: [ 0.05, 0.3 ], size: [ 0.8, 1.25 ], age: [ 0.62, 1 ], vary: 0.4 },
		{ kind: 'ring', count: [ 2, 5 ], member: CROZIER, rise: [ 1.5, 1.2 ], radius: [ 0.004, 0.03 ], size: [ 0.5, 1.15 ], age: [ 0.1, 0.4 ], vary: 0.3 },
		{ kind: 'ring', count: [ 1, 3 ], member: { ...TREE_FROND, missing: 0.45, bend: { arc: 0.3, weight: 2.8, limp: - 0.3, wander: 0.06 } }, rise: [ - 0.3, - 1 ], radius: [ 0.1, 0.1 ], drop: [ 0.2, 0.34 ], size: [ 0.75, 0.95 ], age: [ 0.86, 1 ], vary: 0.3 },
	],
	surfaces: {
		pinnule: { ...PINNA, ages: [ [ 0.15, 0.25, 0.045 ], [ 0.09, 0.18, 0.034 ], [ 0.045, 0.108, 0.028 ], [ 0.16, 0.15, 0.03 ], [ 0.2, 0.11, 0.045 ], [ 0.095, 0.055, 0.03 ] ], gloss: 0.3, shine: 0.4, relief: 0.0009, mottle: 0.34, vein: [ 1.5, 1.35, 1.3 ], paint: { ...PINNA.paint, outline: PINNULE_OUTLINE, aspect: 3.6, pairs: 9, quilt: 1 } },
		rachis: RACHIS, costa: { ...RACHIS, ages: [ [ 0.3, 0.36, 0.17 ], [ 0.3, 0.34, 0.17 ], [ 0.28, 0.3, 0.16 ], [ 0.22, 0.17, 0.08 ], [ 0.14, 0.09, 0.045 ], [ 0.07, 0.042, 0.026 ] ], gloss: 0.35 }, petiole: PETIOLE, caudex: CAUDEX, armour: ARMOUR_SHEET, scale: SCALES, moss: CUSHION_MOSS.surfaces.moss, 'moss-stem': CUSHION_MOSS.surfaces[ 'moss-stem' ],
	},
};

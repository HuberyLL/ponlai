// The ferns' numbers: a sword fern's clump, a shield fern's clump and a tree fern.
//
// Sizes and counts are the living plants' (Nephrolepis, Cyclosorus and Dryopteris, Cyathea); the
// three share one way of building a frond (packages/render/vegetation/grown/Shoot.ts).
import type { Blade } from '../../render/vegetation/grown/Blade.ts';
import type { PlantNumbers } from '../../render/vegetation/grown/Grown.ts';
import type { Ring } from '../../render/vegetation/grown/Ring.ts';
import type { Shoot } from '../../render/vegetation/grown/Shoot.ts';
import type { Rind, Sheet } from '../../render/vegetation/grown/Surface.ts';

const PINNA_OUTLINE = { widest: 0.24, base: 0.3, tip: 0.42, foot: 0.3 };

/** a sword fern's leaflet: 3 to 4 cm, blunt, its margin scalloped, an ear at its upper foot */
const SWORD_PINNA: Blade = {
	kind: 'blade', surface: 'pinna', length: 0.05, width: 0.0128, outline: PINNA_OUTLINE, rows: 36, columns: 6,
	bend: { arc: 0.55, sweep: 0.14, weight: 0.12, wander: 0.05 }, fold: 0.1, cup: - 0.55, wave: { count: 2.5, height: 0.12 }, margin: { kind: 'round', count: 9, depth: 0.09 }, ear: 0.35,
	ages: { tip: 0.07, edge: 0.03 }, vary: 0.16,
};

const SWORD_FROND: Shoot = {
	kind: 'shoot', length: 0.64, radius: [ 0.0021, 0.0007 ], surface: 'rachis', sides: 6, steps: 44, groove: 0.3,
	bend: { arc: 0.45, weight: 0.5, limp: 0.7, wander: 0.05, waves: 1.6 },
	bare: 0.1, rank: 'alternate', count: 86, crowd: 1.2, outline: { widest: 0.42, base: 0.42, tip: 0.45, foot: 0.36, end: 0.14 }, narrow: 0.4,
	angle: [ 1.56, 1.1 ], lift: 0.06, tilt: 0.14, member: SWORD_PINNA, terminal: true, vary: 0.22, missing: 0.03, harm: 0.9, unrest: 0.2, aged: - 0.1, woody: 0.2,
};

const LIVE: Ring = { kind: 'ring', count: [ 7, 11 ], member: SWORD_FROND, rise: [ 1.42, 0.3 ], open: 0.85, radius: [ 0.006, 0.03 ], drop: [ 0, 0.015 ], size: [ 0.8, 1 ], age: [ 0.24, 0.7 ], weight: [ 0.5, 1.5 ], lightness: [ 1.12, 0.92 ], warmth: [ 0.25, 0 ], vary: 0.32 };
const DEAD: Ring = { kind: 'ring', count: [ 2, 4 ], member: { ...SWORD_FROND, missing: 0.3, harm: 3 }, rise: [ 0.2, - 0.5 ], radius: [ 0.03, 0.05 ], drop: [ 0.01, 0.02 ], size: [ 0.8, 0.95 ], age: [ 0.86, 1 ], weight: [ 2.4, 3 ], vary: 0.4 };

const PINNA: Sheet = {
	kind: 'sheet',
	ages: [ [ 0.18, 0.28, 0.065 ], [ 0.115, 0.205, 0.05 ], [ 0.06, 0.128, 0.036 ], [ 0.17, 0.155, 0.032 ], [ 0.23, 0.13, 0.05 ], [ 0.10, 0.06, 0.032 ] ],
	through: [ 1.25, 1.3, 0.45 ], share: 0.46, gloss: 0.5, matt: 0.7, pale: 1.2,
	paint: { veins: 'forked', outline: PINNA_OUTLINE, aspect: 3.5, pairs: 12, climb: 0.6, midrib: 0.07, quilt: 0.6, spots: 1.5, tiles: 4, size: 256 },
	relief: 0.0003, mottle: 0.16, vein: [ 1.2, 1.15, 1.1 ],
};
const RACHIS: Rind = {
	kind: 'rind',
	ages: [ [ 0.15, 0.23, 0.05 ], [ 0.14, 0.18, 0.038 ], [ 0.13, 0.14, 0.036 ], [ 0.12, 0.09, 0.034 ], [ 0.1, 0.06, 0.03 ], [ 0.055, 0.032, 0.02 ] ],
	gloss: 0.45, paint: { fibres: 24, long: 14, rough: 0.2, size: 256 }, relief: 0.0002, mottle: 0.15,
};

export const SWORD_FERN: PlantNumbers = { name: 'sword-fern', habit: 'clump', rings: [ LIVE, DEAD ], crowns: [ 2, 3 ], spread: 0.035, vary: 0.12, surfaces: { pinna: PINNA, rachis: RACHIS } };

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

// ---- the tree fern: a slender stem of 2.5 to 4 m under fronds of 1.6 to 2.2 m, twice divided, whose
// leaflets hang from the arching midribs
const PINNULE_OUTLINE = { widest: 0.36, base: 0.5, tip: 0.78, foot: 0.12 };
const PINNULE: Blade = {
	kind: 'blade', surface: 'pinnule', length: 0.05, width: 0.0178, outline: PINNULE_OUTLINE, rows: 14, columns: 6,
	bend: { arc: 0.3, sweep: 0.16, weight: 0.15 }, fold: 0.2, cup: - 0.35, wave: { count: 1.5, height: 0.08 }, ages: { tip: 0.05, edge: 0.03 }, vary: 0.2,
};
const TREE_PINNA: Shoot = {
	kind: 'shoot', length: 0.64, radius: [ 0.0026, 0.0007 ], surface: 'rachis', sides: 6, steps: 26, bend: { weight: 0.95, limp: - 0.55, arc: 0.1, wander: 0.05 },
	bare: 0.02, rank: 'pairs', count: 27, crowd: 1.12, outline: { widest: 0.34, base: 0.36, tip: 0.6, foot: 0.66, end: 0.26 }, narrow: 0.75, angle: [ 1.38, 1.12 ], lift: 0.04, tilt: 0.12, member: PINNULE, terminal: true, vary: 0.16, missing: 0.012, harm: 0.25, aged: - 0.06,
};
const TREE_FROND: Shoot = {
	kind: 'shoot', length: 2.3, radius: [ 0.0235, 0.002 ], surface: 'petiole', sides: 12, steps: 54, groove: 0.22, bend: { arc: 0.6, weight: 0.85, limp: 0.8, wander: 0.05, waves: 1.3, twist: - 1.5 },
	bare: 0.2, rank: 'pairs', count: 15, crowd: 1.28, outline: { widest: 0.38, base: 0.5, tip: 0.72, foot: 0.45, end: 0.14 }, narrow: 0.85, angle: [ 1.5, 1.0 ], lift: - 0.3, member: TREE_PINNA, terminal: true, vary: 0.14, missing: 0.015, harm: 0.4, unrest: 0.08, aged: - 0.1, woody: 0.34,
};
const PETIOLE: Rind = {
	kind: 'rind', ages: [ [ 0.2, 0.26, 0.06 ], [ 0.23, 0.27, 0.06 ], [ 0.24, 0.25, 0.065 ], [ 0.19, 0.14, 0.055 ], [ 0.11, 0.065, 0.034 ], [ 0.06, 0.036, 0.022 ] ],
	gloss: 0.42, paint: { fibres: 26, long: 18, rough: 0.25, size: 512 }, relief: 0.0004, mottle: 0.2,
};
const CAUDEX: Rind = {
	kind: 'rind', ages: [ [ 0.15, 0.2, 0.035 ], [ 0.18, 0.195, 0.038 ], [ 0.19, 0.16, 0.05 ], [ 0.15, 0.1, 0.05 ], [ 0.1, 0.066, 0.038 ], [ 0.05, 0.034, 0.022 ] ],
	gloss: 0.42, paint: { fibres: 40, long: 18, rough: 0.35, size: 1024 }, relief: 0.0005, mottle: 0.42,
};
const STUB: Shoot = {
	kind: 'shoot', length: 0.075, radius: [ 0.02, 0.011 ], surface: 'petiole', sides: 9, steps: 6, bend: { arc: 0.3, wander: 0.12 }, bare: 1, rank: 'pairs', count: 0, outline: PINNULE_OUTLINE, angle: [ 1, 1 ], member: PINNULE, vary: 0.3,
};
/** what is left of the fallen fronds under the crown: broad bases that clasp the stem, one over the next like a cone's scales */
const BOOT_OUTLINE = { widest: 0.38, base: 0.3, tip: 0.55, foot: 0.75, end: 0.2 };
const BOOT: Blade = { kind: 'blade', surface: 'boot', length: 0.105, width: 0.1, outline: BOOT_OUTLINE, rows: 16, columns: 12, bend: { arc: 0.35, wander: 0.05 }, fold: - 0.2, cup: - 1.25, wave: { count: 1.3, height: 0.1 }, ages: { tip: 0.3, edge: 0.16, from: 0.4 }, vary: 0.3 };
const BOOTS: Sheet = {
	...PINNA, ages: [ [ 0.17, 0.2, 0.06 ], [ 0.17, 0.175, 0.06 ], [ 0.17, 0.14, 0.06 ], [ 0.13, 0.09, 0.045 ], [ 0.085, 0.052, 0.032 ], [ 0.05, 0.032, 0.022 ] ],
	share: 0.03, gloss: 0.55, matt: 0.75, pale: 0.9, paint: { veins: 'parallel', outline: BOOT_OUTLINE, aspect: 1.05, pairs: 16, quilt: 0.3, spots: 6, size: 512 }, relief: 0.0012, mottle: 0.5,
};
/** the brown scales that clothe the young crown and the petioles' feet */
const SCALE: Blade = { kind: 'blade', surface: 'scale', length: 0.032, width: 0.0028, outline: { widest: 0.25, base: 0.4, tip: 1.5, foot: 0.4 }, rows: 6, columns: 2, bend: { arc: 0.8, weight: 0.5, wander: 0.3 }, fold: 0.4, vary: 0.6 };
const SCALES: Sheet = {
	...PINNA, ages: [ [ 0.2, 0.13, 0.06 ], [ 0.19, 0.11, 0.05 ], [ 0.17, 0.095, 0.042 ], [ 0.13, 0.07, 0.032 ], [ 0.09, 0.05, 0.026 ], [ 0.06, 0.034, 0.02 ] ],
	share: 0.3, gloss: 0.5, matt: 0.6, pale: 1.1, paint: { veins: 'parallel', outline: { widest: 0.25, base: 0.4, tip: 1.5, foot: 0.4 }, aspect: 11, pairs: 5, size: 64 }, relief: 0.00005,
};
const TREE_LIVE: Ring = { kind: 'ring', count: [ 8, 11 ], member: TREE_FROND, rise: [ 1.22, 0.16 ], open: 0.9, radius: [ 0.016, 0.052 ], drop: [ 0, 0.09 ], size: [ 0.8, 1.02 ], age: [ 0.32, 0.62 ], weight: [ 0.6, 1.3 ], lightness: [ 1.08, 0.95 ], warmth: [ 0.15, 0 ], vary: 0.2 };
export const TREE_FERN: PlantNumbers = {
	name: 'tree-fern', habit: 'trunk', height: [ 2.4, 3.6 ], radius: [ 0.07, 0.054 ], surface: 'caudex', sides: 44, bend: { wander: 0.05, waves: 0.8 }, lean: 0.07,
	scars: { every: 0.23, depth: 0.09, stain: 0.42 }, swell: { by: 0.42, over: 0.26 }, lumps: { height: 0.03, over: 0.1 }, flare: { by: 0.4, over: 0.14 }, age: [ 0.3, 0.4 ],
		rings: [
		TREE_LIVE,
		// the oldest still green, hanging beside the stem
		{ ...TREE_LIVE, count: [ 1, 3 ], member: { ...TREE_FROND, bend: { arc: 0.5, weight: 2.1, limp: 0.1, wander: 0.06 } }, rise: [ - 0.1, - 0.7 ], radius: [ 0.05, 0.05 ], drop: [ 0.06, 0.12 ], size: [ 0.62, 0.8 ], age: [ 0.52, 0.68 ] },
		{ kind: 'ring', count: [ 26, 34 ], member: BOOT, rise: [ 1.18, 1.36 ], radius: [ 0.058, 0.074 ], drop: [ - 0.02, 0.24 ], size: [ 0.85, 1.05 ], age: [ 0.18, 0.46 ], vary: 0.14 },
		{ kind: 'ring', count: [ 6, 10 ], member: STUB, rise: [ 1.2, 0.85 ], radius: [ 0.05, 0.07 ], drop: [ 0.02, 0.2 ], size: [ 0.7, 1.15 ], age: [ 0.55, 0.95 ], vary: 0.35 },
		{ kind: 'ring', count: [ 120, 170 ], member: SCALE, rise: [ 1.4, 0.6 ], radius: [ 0.004, 0.05 ], drop: [ - 0.02, 0.04 ], size: [ 0.6, 1.1 ], age: [ 0.1, 0.7 ], vary: 0.4 },
		{ kind: 'ring', count: [ 0, 1 ], member: { ...TREE_FROND, missing: 0.45, bend: { arc: 0.3, weight: 2.6, limp: - 0.3, wander: 0.06 } }, rise: [ - 0.2, - 0.9 ], radius: [ 0.045, 0.045 ], drop: [ 0.1, 0.16 ], size: [ 0.75, 0.9 ], age: [ 0.86, 1 ], vary: 0.3 },
	],
	surfaces: {
		pinnule: { ...PINNA, ages: [ [ 0.15, 0.25, 0.045 ], [ 0.09, 0.18, 0.034 ], [ 0.045, 0.108, 0.028 ], [ 0.16, 0.15, 0.03 ], [ 0.2, 0.11, 0.045 ], [ 0.095, 0.055, 0.03 ] ], gloss: 0.36, paint: { ...PINNA.paint, outline: PINNULE_OUTLINE, aspect: 2.8, pairs: 13 } },
		rachis: RACHIS, petiole: PETIOLE, caudex: CAUDEX, scale: SCALES, boot: BOOTS,
	},
};

// The palms of the forest's floor: a clump of slender canes under arching feather fronds (Dypsis,
// Chamaedorea) and a fan palm's young clump (Livistona, Rhapis).
import type { Blade, PlantNumbers, Rind, Ring, Sheet, Shoot } from '../../../packages/render/plants.ts';

// ---- the feather palm: 1.5 to 3 m, leaflets of 25 to 35 cm by 2.5, folded along the midrib, that hang from two ranks raised over the frond
export const LEAFLET_OUTLINE = { widest: 0.3, base: 0.62, tip: 0.8, foot: 0.3 };
export const LEAFLET: Blade = {
	kind: 'blade', surface: 'leaflet', length: 0.33, width: 0.028, outline: LEAFLET_OUTLINE, rows: 22, columns: 6,
	bend: { arc: 0.3, weight: 1.15, limp: 0.9, wander: 0.04, waves: 1.2, twist: 0.35 }, fold: 0.42, cup: - 0.35, wave: { count: 1.5, height: 0.05 }, ages: { tip: 0.42, edge: 0.05, from: 0.84 }, torn: { count: 0.12, depth: 0.9 }, tiles: 4, vary: 0.17,
};
export const FROND: Shoot = {
	kind: 'shoot', length: 1.4, radius: [ 0.0085, 0.0013 ], surface: 'rachis', sides: 9, steps: 40, groove: 0.35, bend: { arc: 0.4, weight: 0.8, limp: 0.6, wander: 0.04, twist: 0.25 },
	bare: 0.24, rank: 'pairs', count: 27, crowd: 1.06, outline: { widest: 0.36, base: 0.35, tip: 0.5, foot: 0.5, end: 0.36 }, narrow: 0.45, angle: [ 1.16, 0.5 ], lift: 0.42, tilt: 0.12, member: LEAFLET, vary: 0.14, missing: 0.012, harm: 0.6, unrest: 0.13, woody: 0.12,
};
const CANE: Shoot = {
	kind: 'shoot', length: 1.5, radius: [ 0.0145, 0.0105 ], surface: 'cane', sides: 14, steps: 30, joints: { every: 0.062, depth: 0.1 }, bend: { arc: 0.18, wander: 0.07, waves: 0.8 },
	bare: 0.72, rank: 'spiral', count: 8, crowd: 1, outline: { widest: 0.5, base: 0.4, tip: 0.5, foot: 0.8, end: 0.72 }, narrow: 0.6, angle: [ 1.18, 0.22 ], member: FROND, vary: 0.2, aged: - 0.18, woody: 0.3,
};
const PALM_CLUMP: Ring = { kind: 'ring', count: [ 5, 8 ], member: CANE, rise: [ 1.52, 1.16 ], radius: [ 0.03, 0.17 ], size: [ 0.55, 1.2 ], age: [ 0.36, 0.5 ], vary: 0.4 };
/** the shoots that have no cane yet, from the ground */
const PALM_SUCKERS: Ring = { kind: 'ring', count: [ 6, 10 ], member: FROND, rise: [ 1.35, 0.75 ], radius: [ 0.02, 0.2 ], size: [ 0.4, 0.85 ], age: [ 0.26, 0.5 ], weight: [ 0.6, 1.2 ], vary: 0.4 };
const PALM_DEAD: Ring = { kind: 'ring', count: [ 1, 3 ], member: { ...FROND, missing: 0.12, member: { ...LEAFLET, width: 0.018, fold: 0.9, crumple: { height: 0.3, size: 2 }, bend: { arc: 0.3, weight: 2, twist: 1 } } }, rise: [ 0.35, - 0.12 ], radius: [ 0.05, 0.16 ], size: [ 0.7, 0.95 ], age: [ 0.86, 1 ], weight: [ 1.6, 2.2 ], vary: 0.4 };
export const LEAFLET_SHEET: Sheet = {
	kind: 'sheet', ages: [ [ 0.13, 0.215, 0.04 ], [ 0.07, 0.15, 0.032 ], [ 0.03, 0.088, 0.027 ], [ 0.13, 0.13, 0.03 ], [ 0.3, 0.22, 0.11 ], [ 0.2, 0.14, 0.085 ] ],
	through: [ 1.3, 1.7, 0.45 ], share: 0.42, gloss: 0.36, shine: 0.55, matt: 0.62, pale: 1.35,
	paint: { veins: 'parallel', outline: LEAFLET_OUTLINE, aspect: 12, pairs: 9, midrib: 0.12, spots: 4, streaks: 0.12, tiles: 4, size: 512 }, relief: 0.0005, mottle: 0.2, vein: [ 1.35, 1.25, 1.2 ],
};
export const RACHIS: Rind = {
	kind: 'rind', ages: [ [ 0.2, 0.28, 0.07 ], [ 0.17, 0.23, 0.06 ], [ 0.14, 0.17, 0.05 ], [ 0.17, 0.13, 0.05 ], [ 0.17, 0.11, 0.06 ], [ 0.1, 0.065, 0.04 ] ],
	gloss: 0.4, paint: { fibres: 26, long: 18, rough: 0.2, size: 256 }, relief: 0.0002, mottle: 0.16,
};
const CANE_RIND: Rind = {
	kind: 'rind', ages: [ [ 0.1, 0.15, 0.04 ], [ 0.09, 0.12, 0.034 ], [ 0.085, 0.09, 0.034 ], [ 0.12, 0.09, 0.05 ], [ 0.13, 0.095, 0.06 ], [ 0.05, 0.036, 0.024 ] ],
	gloss: 0.42, paint: { fibres: 28, long: 16, rough: 0.3, cracks: 0.2, size: 512 }, relief: 0.0004, mottle: 0.4, weather: { damp: 0.4, algae: 0.3, lichen: 0.45 },
};
export const FEATHER_PALM: PlantNumbers = { name: 'feather-palm', habit: 'clump', rings: [ PALM_CLUMP, PALM_SUCKERS, PALM_DEAD ], crowns: [ 1, 1 ], spread: 0, vary: 0.14, surfaces: { leaflet: LEAFLET_SHEET, rachis: RACHIS, cane: CANE_RIND } };

// ---- the fan palm: leaves of 14 to 18 pairs of stiff pleats that part half way out, on long stalks from the ground
export const PLEAT_OUTLINE = { widest: 0.5, base: 1.05, tip: 0.8, foot: 0.06, end: 0.08 };
const PLEAT: Blade = {
	kind: 'blade', surface: 'pleat', length: 0.56, width: 0.046, outline: PLEAT_OUTLINE, rows: 26, columns: 6,
	bend: { arc: 0.1, weight: 0.42, limp: 1.6, wander: 0.02, twist: 0.12 }, fold: 0.66, cup: - 0.12, ages: { tip: 0.45, edge: 0.05, from: 0.86 }, torn: { count: 0.08, depth: 0.9 }, tiles: 4, vary: 0.08,
};
const FAN: Shoot = {
	kind: 'shoot', length: 1.25, radius: [ 0.0072, 0.0036 ], surface: 'rachis', sides: 9, steps: 26, groove: 0.4, bend: { arc: 0.3, weight: 0.4, limp: 0.5, wander: 0.04 },
	bare: 0.82, rank: 'pairs', count: 19, crowd: 1, outline: { widest: 0.62, base: 0.3, tip: 0.35, foot: 0.66, end: 0.94 }, narrow: 0.15, angle: [ 2.3, 0.07 ], lift: 0.16, member: PLEAT, terminal: true, vary: 0.05, harm: 0.4, unrest: 0.1, woody: 0.12,
};
/** the brown fibres at the stalks' feet */
export const FIBRE: Blade = { kind: 'blade', surface: 'fibre', length: 0.2, width: 0.004, outline: { widest: 0.3, base: 0.5, tip: 0.8, foot: 0.5 }, rows: 10, columns: 2, bend: { arc: 0.5, weight: 1, wander: 0.3, waves: 2, twist: 1 }, fold: 0.3, vary: 0.7 };
const FIBRES: Ring = { kind: 'ring', count: [ 70, 100 ], member: FIBRE, rise: [ 1.5, 0.3 ], radius: [ 0.012, 0.05 ], size: [ 0.4, 1.2 ], age: [ 0.8, 1 ], vary: 0.7 };
const FANS: Ring = { kind: 'ring', count: [ 11, 16 ], member: FAN, rise: [ 1.5, 0.42 ], open: 1, radius: [ 0.008, 0.05 ], size: [ 0.62, 1.12 ], age: [ 0.3, 0.62 ], weight: [ 0.5, 1.5 ], lightness: [ 1.1, 0.92 ], vary: 0.3 };
export const FAN_PALM: PlantNumbers = {
	name: 'fan-palm', habit: 'clump', crowns: [ 2, 3 ], spread: 0.16, vary: 0.2,
	rings: [ FANS, { ...FANS, count: [ 1, 3 ], member: { ...FAN, member: { ...PLEAT, fold: 1.1, width: 0.04, crumple: { height: 0.12, size: 3 }, bend: { arc: 0.2, weight: 1.6, twist: 0.4 } } }, rise: [ 0.3, - 0.1 ], size: [ 0.6, 0.85 ], age: [ 0.86, 1 ], weight: [ 1.8, 2.4 ] }, FIBRES ],
	surfaces: {
		pleat: { ...LEAFLET_SHEET, ages: [ [ 0.13, 0.21, 0.05 ], [ 0.066, 0.135, 0.036 ], [ 0.03, 0.078, 0.032 ], [ 0.13, 0.13, 0.035 ], [ 0.3, 0.23, 0.13 ], [ 0.21, 0.155, 0.1 ] ], paint: { ...LEAFLET_SHEET.paint, outline: PLEAT_OUTLINE, aspect: 12.2, pairs: 12, streaks: 0.15 }, relief: 0.0008 },
		rachis: RACHIS, fibre: { ...LEAFLET_SHEET, ages: [ [ 0.2, 0.13, 0.07 ], [ 0.19, 0.12, 0.065 ], [ 0.17, 0.1, 0.055 ], [ 0.14, 0.08, 0.045 ], [ 0.1, 0.058, 0.034 ], [ 0.06, 0.036, 0.022 ] ], share: 0.12, gloss: 0.8, shine: 0.1, paint: { ...LEAFLET_SHEET.paint, pairs: 4, size: 64 } },
	},
};

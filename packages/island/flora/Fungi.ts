// The fungi: brackets in tiers and cups on dead wood, the small ones of a rotting log, a funnel as
// wide as a table, and blunt blue fingers in the moss.
//
// All their flesh is soft: light goes into it and comes out beside (Surface.ts `flesh`), and a thin
// rim shines against the sun.
import type { Blade, Cluster, PlantNumbers, Rind, Ring, Turned } from '../../render/plants.ts';
import { CUSHION_MOSS } from './Ground.ts';
import { stalk } from './Stalk.ts';

export const MOSSES = { moss: CUSHION_MOSS.surfaces.moss, 'moss-stem': CUSHION_MOSS.surfaces[ 'moss-stem' ] };
const FLESH: Rind = {
	kind: 'rind', ages: [ [ 0.62, 0.5, 0.36 ], [ 0.55, 0.42, 0.28 ], [ 0.46, 0.33, 0.2 ], [ 0.34, 0.22, 0.12 ], [ 0.2, 0.12, 0.065 ], [ 0.08, 0.05, 0.03 ] ],
	gloss: 0.7, shine: 0.25, paint: { fibres: 30, long: 9, rough: 0.35, size: 512 }, relief: 0.0004, mottle: 0.25, flesh: { share: 0.6, deep: 0.004 },
};

// ---- the small ones of a rotting log: orange cups of 5 to 15 mm, and bonnets on threads
export const ORANGE_CUP: Turned = {
	kind: 'turned', surface: 'orange', length: 0.0034, radius: 0.0058, section: [ [ 0, 0.18 ], [ 0.25, 0.5 ], [ 0.7, 0.9 ], [ 1, 1 ], [ 1.02, 0.94 ], [ 0.72, 0.72 ], [ 0.5, 0.36 ], [ 0.45, 0 ] ], rows: 2, sides: 18,
	wave: { count: 3, height: 0.14 }, lobes: { count: 3, depth: 0.14 }, vary: 0.4,
};
const BONNET_CAP: Turned = {
	kind: 'turned', surface: 'bonnet', length: 0.0085, radius: 0.0068, section: [ [ - 0.32, 0.97 ], [ - 0.3, 1 ], [ 0.05, 0.93 ], [ 0.5, 0.7 ], [ 0.86, 0.34 ], [ 1, 0 ] ], rows: 3, sides: 24,
	furrows: [ { count: 18, depth: 0.05, from: 0, to: 3.4 } ], wave: { count: 4, height: 0.05 }, ages: { end: 0.3 }, vary: 0.25,
};
export const BONNETS: Ring = { kind: 'ring', count: [ 3, 9 ], rise: [ 1.4, 0.7 ], radius: [ 0.002, 0.022 ], size: [ 1.2, 0.5 ], age: [ 0.3, 0.7 ], vary: 0.5, member: stalk( { length: 0.034, radius: [ 0.0009, 0.0007 ], surface: 'bonnet', sides: 6, steps: 8, bend: { arc: 0.2, weight: - 0.4, wander: 0.2 }, terminal: BONNET_CAP, vary: 0.35 } ) };
export const LOG_FUNGI = {
	orange: { ...FLESH, ages: [ [ 0.74, 0.3, 0.05 ], [ 0.72, 0.26, 0.04 ], [ 0.66, 0.2, 0.03 ], [ 0.5, 0.14, 0.03 ], [ 0.3, 0.09, 0.03 ], [ 0.1, 0.04, 0.02 ] ], gloss: 0.45, shine: 0.4, flesh: { share: 0.7, deep: 0.003 } },
	bonnet: { ...FLESH, ages: [ [ 0.74, 0.7, 0.6 ], [ 0.7, 0.64, 0.52 ], [ 0.6, 0.52, 0.4 ], [ 0.42, 0.33, 0.23 ], [ 0.25, 0.18, 0.12 ], [ 0.1, 0.07, 0.05 ] ], gloss: 0.5, flesh: { share: 0.8, deep: 0.002 } },
} satisfies Record<string, Rind>;

// ---- the shelf fungus (Trametes, Laetiporus): fans of 10 to 50 cm in tiers on one side of a stem, bands and fine lines on their backs, a pale growing rim, pores under them
const FAN_OUTLINE = { widest: 0.6, base: 0.5, tip: 0.42, foot: 0.4 };
const FAN: Blade = {
	kind: 'blade', surface: 'bracket', under: 'pores', length: 0.215, width: 0.43, outline: FAN_OUTLINE, rows: 36, columns: 60,
	bend: { arc: - 0.12, wander: 0.03, sweep: 0.06 }, fold: 0.02, cup: - 0.14, wave: { count: 1.7, height: 0.04 }, margin: { kind: 'round', count: 4, depth: 0.05, uneven: 0.9 }, pucker: { count: 6, height: 0.03, climb: 1.4 },
	thick: 0.05, ages: { tip: - 0.42, edge: - 0.12, from: 0.72, foot: 0.22 }, tiles: 4, vary: 0.3,
};
const TIER: Ring = { kind: 'ring', count: [ 22, 28 ], member: FAN, rise: [ 0.16, 0 ], radius: [ 0, 0.02 ], drop: [ - 0.1, 0.13 ], size: [ 0.6, 1.02 ], age: [ 0.36, 0.56 ], gap: { share: 0.76, toward: - Math.PI / 2 }, vary: 0.42 };
export const SHELF_FUNGUS: PlantNumbers = {
	name: 'shelf-fungus', habit: 'clump', crowns: [ 1, 1 ], spread: 0, vary: 0.1,
	rings: [ TIER, { ...TIER, count: [ 16, 24 ], size: [ 0.14, 0.5 ], drop: [ - 0.2, 0.24 ], age: [ 0.24, 0.46 ], radius: [ 0, 0.03 ], gap: { share: 0.62, toward: - Math.PI / 2 }, vary: 0.6 } ],
	surfaces: {
		bracket: {
			kind: 'sheet', ages: [ [ 0.5, 0.38, 0.18 ], [ 0.33, 0.2, 0.06 ], [ 0.195, 0.1, 0.027 ], [ 0.105, 0.052, 0.018 ], [ 0.06, 0.034, 0.016 ], [ 0.034, 0.022, 0.013 ] ],
			through: [ 1.5, 0.9, 0.3 ], share: 0.16, gloss: 0.72, shine: 0.25, matt: 0.8, pale: 1, relief: 0.0022, mottle: 0.32, vein: [ 0.72, 0.68, 0.6 ],
			paint: { veins: 'fan', outline: FAN_OUTLINE, aspect: 0.5, pairs: 74, zones: { count: 6, strength: 0.55 }, spots: 3, tiles: 4, size: 1024 },
		},
		pores: {
			kind: 'sheet', ages: [ [ 0.52, 0.42, 0.22 ], [ 0.43, 0.3, 0.125 ], [ 0.32, 0.2, 0.072 ], [ 0.2, 0.115, 0.045 ], [ 0.17, 0.095, 0.045 ], [ 0.07, 0.045, 0.028 ] ],
			through: [ 1.4, 0.95, 0.4 ], share: 0.2, gloss: 0.85, shine: 0.12, matt: 0.85, pale: 1, relief: 0.0012, mottle: 0.2, vein: [ 0.62, 0.55, 0.45 ],
			paint: { veins: 'fan', outline: FAN_OUTLINE, aspect: 0.5, pairs: 130, spots: 2, tiles: 4, size: 1024 },
		},
	},
};

// ---- the cup fungus (Peziza, Sarcoscypha): cups of 1 to 15 cm crowded on dead wood, a thick rim that rolls in and tears, smooth and brown inside
const CUP: Turned = {
	kind: 'turned', surface: 'rim', inside: 'lining', rim: 7, length: 0.036, radius: 0.044,
	section: [ [ - 1, 0.13 ], [ 0, 0.3 ], [ 0.12, 0.5 ], [ 0.42, 0.8 ], [ 0.78, 0.97 ], [ 1.02, 1 ], [ 1.13, 0.92 ], [ 1.04, 0.83 ], [ 0.7, 0.78 ], [ 0.4, 0.62 ], [ 0.27, 0.34 ], [ 0.24, 0 ] ], rows: 5, sides: 72,
	bend: { arc: 0.25, weight: - 0.5 }, wave: { count: 4, height: 0.075 }, lobes: { count: 3, depth: 0.12 }, lumps: { across: 3.4, height: 0.055 }, furrows: [ { count: 9, depth: 0.05, from: 3, to: 7.4 }, { count: 23, depth: 0.018, from: 2, to: 7.2 } ],
	ages: { end: 0.1 }, tiles: [ 5, 2 ], vary: 0.4,
};
/** one that dried and split: flat, its rim torn */
const OPEN_CUP: Turned = { ...CUP, length: 0.022, section: [ [ - 1.6, 0.13 ], [ 0, 0.3 ], [ 0.2, 0.5 ], [ 0.6, 0.84 ], [ 0.9, 0.98 ], [ 1.2, 1 ], [ 1.32, 0.95 ], [ 1.1, 0.88 ], [ 0.85, 0.76 ], [ 0.62, 0.56 ], [ 0.5, 0.3 ], [ 0.5, 0 ] ], wave: { count: 5, height: 0.14 }, lobes: { count: 5, depth: 0.2 } };
export const CUP_FUNGUS: PlantNumbers = {
	name: 'cup-fungus', habit: 'patch', radius: 0.21, edge: 0.5, differs: { age: 0.05, lightness: 0.08 },
	kinds: [
		{ density: 42, member: CUP, slant: 0.32, size: [ 0.75, 1.7 ], aging: 1.4, age: [ 0.3, 0.6 ], lightness: [ 0.85, 1.1 ] },
		{ density: 26, member: OPEN_CUP, slant: 0.3, size: [ 0.6, 1.35 ], age: [ 0.45, 0.7 ], lightness: [ 0.8, 1.1 ] },
		{ density: 230, member: { ...CUP, sides: 40, rows: 3 }, slant: 0.4, size: [ 0.16, 0.5 ], age: [ 0.18, 0.5 ], lightness: [ 0.85, 1.15 ], stands: { over: 0.14, share: 0.62 } },
	],
	surfaces: {
		rim: { ...FLESH, ages: [ [ 0.4, 0.42, 0.33 ], [ 0.33, 0.36, 0.27 ], [ 0.25, 0.28, 0.2 ], [ 0.18, 0.18, 0.12 ], [ 0.11, 0.1, 0.065 ], [ 0.05, 0.042, 0.03 ] ], gloss: 0.8, shine: 0.2, paint: { fibres: 16, long: 2, rough: 0.9, cracks: 0.35, pits: 0.6, size: 512 }, relief: 0.0011, mottle: 0.35, flesh: { share: 0.4, deep: 0.004 } },
		lining: { ...FLESH, ages: [ [ 0.5, 0.21, 0.07 ], [ 0.41, 0.16, 0.05 ], [ 0.3, 0.105, 0.032 ], [ 0.19, 0.065, 0.024 ], [ 0.1, 0.038, 0.018 ], [ 0.045, 0.02, 0.012 ] ], gloss: 0.42, shine: 0.45, paint: { fibres: 12, long: 1.5, rough: 0.5, pits: 0.35, size: 512 }, relief: 0.0004, mottle: 0.4, flesh: { share: 0.5, deep: 0.004 } },
	},
};

// ---- the great funnel (a chanterelle, a lentinus as wide as a table): a cap turned up to a shallow funnel of 1 to 3 m on a stem that widens into it, ridges that run out to a thin waved rim, light through it
const FUNNEL: Turned = {
	kind: 'turned', surface: 'funnel', inside: 'gills', rim: 10, length: 1.12, radius: 1.16,
	section: [ [ - 0.05, 0.135 ], [ 0.03, 0.105 ], [ 0.16, 0.078 ], [ 0.34, 0.08 ], [ 0.5, 0.125 ], [ 0.63, 0.25 ], [ 0.74, 0.46 ], [ 0.84, 0.7 ], [ 0.925, 0.9 ], [ 0.985, 0.992 ], [ 0.996, 0.995 ], [ 0.955, 0.9 ], [ 0.885, 0.7 ], [ 0.8, 0.46 ], [ 0.7, 0.22 ], [ 0.6, 0.07 ], [ 0.52, 0 ] ],
	rows: 9, sides: 420, bend: { arc: 0.06, wander: 0.05 },
	furrows: [ { count: 58, depth: 0.0155, from: 10.05, to: 15.6, thin: 0.25 }, { count: 131, depth: 0.0045, from: 10.05, to: 13.6 }, { count: 58, depth: 0.005, from: 5, to: 9.9 }, { count: 23, depth: 0.007, from: 0, to: 6 } ],
	wave: { count: 4, height: 0.055 }, lobes: { count: 9, depth: 0.05 }, lumps: { across: 2.2, height: 0.016 }, ages: { rim: - 0.2 }, tiles: [ 9, 3 ], vary: 0.2,
};
export const GREAT_FUNNEL: PlantNumbers = {
	name: 'great-funnel', habit: 'clump', crowns: [ 1, 1 ], spread: 0, vary: 0.12,
	rings: [
		{ kind: 'ring', count: [ 1, 1 ], member: FUNNEL, rise: [ 1.48, 1.48 ], radius: [ 0, 0 ], size: [ 1, 1 ], age: [ 0.36, 0.44 ], vary: 0.12 },
		{ kind: 'ring', count: [ 2, 4 ], member: { ...FUNNEL, sides: 200, rows: 5 }, rise: [ 1.35, 1.1 ], radius: [ 0.3, 0.75 ], size: [ 0.16, 0.36 ], age: [ 0.2, 0.34 ], vary: 0.4 },
	],
	surfaces: {
		funnel: { ...FLESH, ages: [ [ 0.5, 0.38, 0.37 ], [ 0.42, 0.29, 0.285 ], [ 0.34, 0.205, 0.2 ], [ 0.25, 0.14, 0.125 ], [ 0.27, 0.15, 0.11 ], [ 0.1, 0.06, 0.045 ] ], gloss: 0.55, shine: 0.35, paint: { fibres: 14, long: 5, rough: 0.55, pits: 0.25, size: 1024 }, relief: 0.0016, mottle: 0.35, flesh: { share: 0.85, deep: 0.03 } },
		gills: { ...FLESH, ages: [ [ 0.5, 0.42, 0.39 ], [ 0.44, 0.345, 0.32 ], [ 0.36, 0.26, 0.24 ], [ 0.26, 0.17, 0.145 ], [ 0.3, 0.18, 0.13 ], [ 0.1, 0.06, 0.045 ] ], gloss: 0.5, shine: 0.35, paint: { fibres: 26, long: 7, rough: 0.45, pits: 0.15, size: 1024 }, relief: 0.0012, mottle: 0.3, flesh: { share: 0.85, deep: 0.03 } },
	},
};

// ---- the blue fingers (Clavaria, Xylaria): blunt clubs of 8 to 30 cm, by ones and in groups grown together at the foot, a powder over them, paler at the tips
const FINGER: Turned = {
	kind: 'turned', surface: 'blue', length: 0.17, radius: 0.0235, section: [ [ - 0.08, 0.92 ], [ 0.06, 0.98 ], [ 0.26, 1 ], [ 0.5, 0.94 ], [ 0.72, 0.78 ], [ 0.88, 0.52 ], [ 0.97, 0.25 ], [ 1, 0 ] ], rows: 7, sides: 40,
	bend: { arc: 0.18, weight: - 0.25, wander: 0.1 }, lumps: { across: 1.5, height: 0.13 }, furrows: [ { count: 5, depth: 0.07, from: 0, to: 3.6 } ], ages: { end: - 0.42 }, tiles: [ 1, 1.6 ], vary: 0.4,
};
const FINGERS: Cluster = { kind: 'cluster', rings: [
	{ kind: 'ring', count: [ 1, 4 ], member: FINGER, rise: [ 1.52, 1.28 ], radius: [ 0.004, 0.04 ], size: [ 1.1, 0.55 ], age: [ 0.5, 0.62 ], vary: 0.35 },
	{ kind: 'ring', count: [ 0, 4 ], member: FINGER, rise: [ 1.4, 1.1 ], radius: [ 0.035, 0.075 ], size: [ 0.22, 0.5 ], age: [ 0.36, 0.56 ], vary: 0.5 },
] };
export const BLUE_FINGERS: PlantNumbers = {
	name: 'blue-fingers', habit: 'patch', radius: 0.42, edge: 0.4, differs: { age: 0.05, lightness: 0.08, warmth: 0.2 },
	kinds: [ { density: 12, member: FINGERS, slant: 0.12, size: [ 0.55, 1.5 ], aging: 1, age: [ 0, 1 ], lightness: [ 0.85, 1.12 ], warmth: [ - 0.4, 0.3 ] } ],
	surfaces: {
		blue: { ...FLESH, ages: [ [ 0.38, 0.52, 0.5 ], [ 0.2, 0.36, 0.365 ], [ 0.105, 0.235, 0.255 ], [ 0.075, 0.15, 0.165 ], [ 0.06, 0.085, 0.085 ], [ 0.04, 0.045, 0.04 ] ], gloss: 0.92, shine: 0.12, paint: { fibres: 9, long: 1.6, rough: 0.9, pits: 0.75, cracks: 0.18, size: 512 }, relief: 0.0008, mottle: 0.3, flesh: { share: 0.45, deep: 0.006 } },
	},
};

// The fungi: brackets in tiers and cups on dead wood, the small ones of a rotting log, a funnel as
// wide as a table, and blunt pale fingers in the moss.
//
// All their flesh is soft: light goes into it and comes out beside (Surface.ts `flesh`), and a thin
// rim shines against the sun.
import type { Cluster, PlantNumbers, Rind, Ring, Turned } from '../../../packages/render/plants.ts';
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

// ---- the shelf fungus (Laetiporus, Ganoderma): caps of 10 to 50 cm in tiers on one side of a stem, each grown round out of the wood by more than its half; zones and fine ribs on their backs, a thin pale rim that light comes through, pores under them
const CAP: Turned = {
	kind: 'turned', surface: 'pores', inside: 'bracket', rim: 5, length: 0.052, radius: 0.185,
	section: [ [ 0.02, 0 ], [ 0.1, 0.35 ], [ 0.24, 0.66 ], [ 0.38, 0.89 ], [ 0.43, 0.98 ], [ 0.5, 1 ], [ 0.57, 0.985 ], [ 0.66, 0.9 ], [ 0.72, 0.79 ], [ 0.84, 0.67 ], [ 0.9, 0.5 ], [ 1.04, 0.26 ], [ 1.1, 0 ] ], rows: 6, sides: 400,
	furrows: [ { count: 67, depth: 0.014, from: 5.5, to: 11.4 }, { count: 151, depth: 0.0065, from: 5.2, to: 10.6 }, { count: 9, depth: 0.03, from: 5.6, to: 11 } ],
	wave: { count: 3, height: 0.055 }, lobes: { count: 5, depth: 0.15 }, lumps: { across: 3.2, height: 0.024 }, ages: { rim: - 0.34 }, tiles: [ 7, 2 ], vary: 0.34,
};
const TIER: Ring = { kind: 'ring', count: [ 6, 8 ], member: CAP, rise: [ 1.66, 1.4 ], radius: [ - 0.03, 0.045 ], drop: [ - 0.13, 0.14 ], size: [ 0.55, 1.05 ], age: [ 0.44, 0.66 ], gap: { share: 0.7, toward: - Math.PI / 2 }, vary: 0.5 };
export const SHELF_FUNGUS: PlantNumbers = {
	name: 'shelf-fungus', habit: 'clump', perched: true, crowns: [ 1, 1 ], spread: 0, vary: 0.1,
	rings: [ TIER, { ...TIER, count: [ 7, 11 ], member: { ...CAP, sides: 220, rows: 4 }, size: [ 0.16, 0.5 ], drop: [ - 0.2, 0.24 ], age: [ 0.3, 0.55 ], radius: [ 0, 0.05 ], gap: { share: 0.5, toward: - Math.PI / 2 }, vary: 0.7 } ],
	surfaces: {
		bracket: {
			...FLESH, ages: [ [ 0.36, 0.23, 0.07 ], [ 0.26, 0.142, 0.032 ], [ 0.17, 0.082, 0.018 ], [ 0.105, 0.048, 0.013 ], [ 0.062, 0.031, 0.012 ], [ 0.033, 0.02, 0.011 ] ], gloss: 0.66, shine: 0.26,
			paint: { fibres: 40, long: 7, rough: 0.6, pits: 0.3, zones: { count: 5, strength: 0.4 }, size: 1024 }, relief: 0.0009, mottle: 0.42, flesh: { share: 0.55, deep: 0.009, tint: [ 1, 0.6, 0.22 ] },
		},
		pores: {
			...FLESH, ages: [ [ 0.38, 0.28, 0.13 ], [ 0.3, 0.2, 0.08 ], [ 0.22, 0.13, 0.046 ], [ 0.14, 0.078, 0.03 ], [ 0.1, 0.06, 0.03 ], [ 0.05, 0.032, 0.02 ] ], gloss: 0.88, shine: 0.1,
			paint: { fibres: 26, long: 2, rough: 0.4, pits: 0.9, size: 512 }, relief: 0.0004, mottle: 0.3, flesh: { share: 0.55, deep: 0.009 },
		},
	},
};

// ---- the cup fungus (Peziza, Sarcoscypha): cups of 1 to 15 cm crowded on dead wood, a thick rim that rolls in and tears, smooth and brown inside
const CUP: Turned = {
	kind: 'turned', surface: 'rim', inside: 'lining', rim: 7, length: 0.036, radius: 0.044,
	section: [ [ - 1, 0.13 ], [ 0, 0.3 ], [ 0.12, 0.5 ], [ 0.42, 0.8 ], [ 0.78, 0.97 ], [ 1.02, 1 ], [ 1.15, 0.91 ], [ 1.05, 0.8 ], [ 0.7, 0.76 ], [ 0.4, 0.62 ], [ 0.27, 0.34 ], [ 0.24, 0 ] ], rows: 5, sides: 84,
	bend: { arc: 0.25, weight: - 0.5 }, wave: { count: 4, height: 0.075 }, lobes: { count: 3, depth: 0.12 }, lumps: { across: 3.4, height: 0.055 }, furrows: [ { count: 9, depth: 0.05, from: 3, to: 7.4 }, { count: 23, depth: 0.018, from: 2, to: 7.2 } ],
	ages: { end: 0.1 }, tiles: [ 5, 2 ], vary: 0.4,
};
/** one that dried and split: flat, its rim torn */
const OPEN_CUP: Turned = { ...CUP, length: 0.022, section: [ [ - 1.6, 0.13 ], [ 0, 0.3 ], [ 0.2, 0.5 ], [ 0.6, 0.84 ], [ 0.9, 0.98 ], [ 1.2, 1 ], [ 1.32, 0.95 ], [ 1.1, 0.88 ], [ 0.85, 0.76 ], [ 0.62, 0.56 ], [ 0.5, 0.3 ], [ 0.5, 0 ] ], wave: { count: 5, height: 0.14 }, lobes: { count: 5, depth: 0.2 } };
export const CUP_FUNGUS: PlantNumbers = {
	name: 'cup-fungus', habit: 'patch', perched: true, radius: 0.21, edge: 0.5, differs: { age: 0.05, lightness: 0.08 },
	kinds: [
		{ density: 64, member: CUP, slant: 0.32, size: [ 0.75, 1.7 ], aging: 1.4, age: [ 0.3, 0.6 ], lightness: [ 0.85, 1.1 ] },
		{ density: 34, member: OPEN_CUP, slant: 0.3, size: [ 0.6, 1.35 ], age: [ 0.45, 0.7 ], lightness: [ 0.8, 1.1 ] },
		{ density: 330, member: { ...CUP, sides: 40, rows: 3 }, slant: 0.4, size: [ 0.16, 0.5 ], age: [ 0.18, 0.5 ], lightness: [ 0.85, 1.15 ], stands: { over: 0.14, share: 0.62 } },
	],
	surfaces: {
		rim: { ...FLESH, ages: [ [ 0.25, 0.27, 0.2 ], [ 0.2, 0.225, 0.16 ], [ 0.155, 0.175, 0.12 ], [ 0.115, 0.118, 0.078 ], [ 0.075, 0.068, 0.045 ], [ 0.035, 0.03, 0.021 ] ], gloss: 0.74, shine: 0.22, paint: { fibres: 16, long: 2, rough: 0.8, cracks: 0.2, pits: 0.45, size: 512 }, relief: 0.0008, mottle: 0.45, flesh: { share: 0.3, deep: 0.003 } },
		lining: { ...FLESH, ages: [ [ 0.3, 0.165, 0.065 ], [ 0.225, 0.112, 0.042 ], [ 0.15, 0.068, 0.027 ], [ 0.092, 0.04, 0.018 ], [ 0.052, 0.025, 0.013 ], [ 0.026, 0.015, 0.01 ] ], gloss: 0.4, shine: 0.45, paint: { fibres: 12, long: 1.5, rough: 0.5, pits: 0.35, size: 512 }, relief: 0.0004, mottle: 0.5, flesh: { share: 0.25, deep: 0.003 } },
	},
};

// ---- the great funnel (a chanterelle as wide as a table): apricot yellow, a cap turned up to a shallow funnel of 1 to 3 m on a stem that widens into it, ridges that fork on their way out to a thin rim, waved and torn, light through it; its skin wrinkled, dull and stained with age
const FUNNEL: Turned = {
	kind: 'turned', surface: 'funnel', inside: 'gills', rim: 10, length: 1.12, radius: 1.16,
	section: [ [ - 0.05, 0.135 ], [ 0.03, 0.105 ], [ 0.16, 0.078 ], [ 0.34, 0.08 ], [ 0.5, 0.125 ], [ 0.63, 0.25 ], [ 0.74, 0.46 ], [ 0.84, 0.7 ], [ 0.925, 0.9 ], [ 0.978, 0.985 ], [ 0.994, 1 ], [ 0.989, 0.98 ], [ 0.952, 0.9 ], [ 0.888, 0.7 ], [ 0.806, 0.46 ], [ 0.718, 0.22 ], [ 0.632, 0.07 ], [ 0.565, 0 ] ],
	rows: 34, sides: 2400, bend: { arc: 0.06, wander: 0.012 },
	// under it ridges that fork on their way out, with veins between them; on it broad folds, and wrinkles all over those
	folds: [
		{ apart: 0.0145, height: 0.0092, from: 0.4, to: 10.4, waver: 1.3, uneven: 0.6, veins: 0.42, between: 0.16 },
		{ apart: 0.07, height: 0.008, from: 10.6, to: 16.4, waver: 0.7, uneven: 0.9 },
		{ apart: 0.0105, height: 0.0024, from: 10.1, to: 16.6, waver: 1.6, uneven: 1, veins: 0.9, between: 0.1 },
	],
	wave: { count: 4, height: 0.055 }, lobes: { count: 9, depth: 0.05 }, lumps: { across: 2.2, height: 0.016 },
	torn: { rough: 0.022, splits: { count: 64, depth: 0.24, wide: 0.036 }, bites: { count: 8, depth: 0.085, wide: 0.14 }, age: 0.45 }, spots: { size: 0.034, share: 0.5, age: 0.8 },
	ages: { rim: - 0.2 }, tiles: [ 11, 4 ], vary: 0.2,
};
/** a young one: its folds are broader for its size, and its rim has only begun to tear */
const YOUNG_FUNNEL: Turned = {
	...FUNNEL, sides: 640, rows: 10, folds: FUNNEL.folds!.map( ( f ) => ( { ...f, apart: 2.4 * f.apart, height: 1.9 * f.height } ) ),
	torn: { rough: 0.016, splits: { count: 22, depth: 0.2, wide: 0.05 }, bites: { count: 3, depth: 0.06, wide: 0.16 }, age: 0.3 }, spots: { size: 0.06, share: 0.3, age: 0.5 },
};
export const GREAT_FUNNEL: PlantNumbers = {
	name: 'great-funnel', habit: 'clump', crowns: [ 1, 1 ], spread: 0, vary: 0.12,
	rings: [
		{ kind: 'ring', count: [ 1, 1 ], member: FUNNEL, rise: [ 1.48, 1.48 ], radius: [ 0, 0 ], size: [ 1, 1 ], age: [ 0.36, 0.44 ], vary: 0.12 },
		{ kind: 'ring', count: [ 2, 4 ], member: YOUNG_FUNNEL, rise: [ 1.35, 1.1 ], radius: [ 0.3, 0.75 ], size: [ 0.16, 0.36 ], age: [ 0.2, 0.34 ], vary: 0.4 },
	],
	surfaces: {
		funnel: { ...FLESH, ages: [ [ 0.54, 0.29, 0.05 ], [ 0.48, 0.235, 0.03 ], [ 0.41, 0.18, 0.02 ], [ 0.31, 0.125, 0.018 ], [ 0.18, 0.072, 0.017 ], [ 0.075, 0.036, 0.016 ] ], gloss: 0.72, shine: 0.22, paint: { fibres: 84, long: 3, rough: 0.7, pits: 0.7, size: 1024 }, relief: 0.0022, mottle: 0.45, flesh: { share: 0.3, deep: 0.004, tint: [ 1, 0.7, 0.26 ] } },
		gills: { ...FLESH, ages: [ [ 0.47, 0.235, 0.04 ], [ 0.41, 0.18, 0.025 ], [ 0.34, 0.135, 0.018 ], [ 0.26, 0.095, 0.017 ], [ 0.2, 0.08, 0.023 ], [ 0.085, 0.042, 0.02 ] ], gloss: 0.74, shine: 0.2, paint: { fibres: 84, long: 3, rough: 0.75, pits: 0.8, size: 1024 }, relief: 0.0022, mottle: 0.45, flesh: { share: 0.3, deep: 0.004, tint: [ 1, 0.7, 0.26 ] } },
	},
};

// ---- the pale fingers (Clavariadelphus): blunt clubs of 8 to 30 cm, by ones and in groups grown together at the foot, milk white below and pale orange toward their tips
const FINGER: Turned = {
	kind: 'turned', surface: 'finger', length: 0.165, radius: 0.027, section: [ [ - 0.08, 0.86 ], [ 0.06, 0.95 ], [ 0.26, 1 ], [ 0.5, 0.96 ], [ 0.72, 0.82 ], [ 0.88, 0.58 ], [ 0.97, 0.3 ], [ 1, 0 ] ], rows: 7, sides: 40,
	bend: { arc: 0.18, weight: - 0.25, wander: 0.1 }, lumps: { across: 1.1, height: 0.026 }, furrows: [ { count: 5, depth: 0.022, from: 0, to: 3.6 } ], ages: { end: - 0.34 }, tiles: [ 1, 1.6 ], vary: 0.36,
};
const FINGERS: Cluster = { kind: 'cluster', rings: [
	{ kind: 'ring', count: [ 2, 6 ], member: FINGER, rise: [ 1.54, 1.38 ], radius: [ 0.004, 0.055 ], size: [ 1.1, 0.62 ], age: [ 0.46, 0.56 ], vary: 0.3 },
	{ kind: 'ring', count: [ 0, 4 ], member: FINGER, rise: [ 1.4, 1.1 ], radius: [ 0.035, 0.075 ], size: [ 0.22, 0.5 ], age: [ 0.36, 0.56 ], vary: 0.5 },
] };
export const PALE_FINGERS: PlantNumbers = {
	name: 'pale-fingers', habit: 'patch', radius: 0.42, edge: 0.4, differs: { age: 0.05, lightness: 0.08, warmth: 0.2 },
	kinds: [ { density: 30, member: FINGERS, slant: 0.1, size: [ 0.5, 1.3 ], aging: 1, age: [ 0.1, 0.7 ], lightness: [ 0.85, 1.12 ], warmth: [ - 0.4, 0.3 ] } ],
	surfaces: {
		finger: { ...FLESH, ages: [ [ 0.5, 0.215, 0.064 ], [ 0.52, 0.32, 0.15 ], [ 0.53, 0.475, 0.37 ], [ 0.46, 0.37, 0.25 ], [ 0.27, 0.18, 0.1 ], [ 0.1, 0.064, 0.036 ] ], gloss: 0.58, shine: 0.3, paint: { fibres: 22, long: 6, rough: 0.28, pits: 0.2, size: 512 }, relief: 0.0006, mottle: 0.08, flesh: { share: 0.6, deep: 0.007, tint: [ 1, 0.68, 0.4 ] } },
	},
};

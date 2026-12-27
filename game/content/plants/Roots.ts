// The great roots that run over the forest's floor, weathered pale where the sun reaches them.
import type { PlantNumbers, Rind, Roots } from '../../../packages/render/plants.ts';
import { CUSHION_MOSS, MOSS_STEM } from './Ground.ts';
import { ROOTLET, VINE } from './Vines.ts';

export const ROOT_RIND: Rind = {
	kind: 'rind', ages: [ [ 0.32, 0.275, 0.165 ], [ 0.33, 0.275, 0.17 ], [ 0.31, 0.24, 0.145 ], [ 0.22, 0.16, 0.095 ], [ 0.13, 0.085, 0.05 ], [ 0.055, 0.038, 0.026 ] ],
	gloss: 0.75, paint: { fibres: 24, long: 14, rough: 0.55, cracks: 0.7, size: 1024 }, relief: 0.006, mottle: 0.7,
	weather: { damp: 0.55, algae: 0.5, lichen: 0.35 },
};
export const SURFACE_ROOT: PlantNumbers = {
	name: 'surface-root', habit: 'hanging', height: 1,
	ropes: [ { count: [ 1, 1 ], spread: 0, fall: [ 1, 1 ], swing: 0.05, path: [ [ - 1.2, 0.05, 0 ], [ 0, 0.12, 0.1 ], [ 1.2, 0.3, 0 ] ], rope: { strands: [ 5, 7 ], radius: [ 0.03, 0.075 ], turns: 0.22, loose: 0.55, surface: 'root', age: [ 0.3, 0.8 ], sides: 96, knots: 0.3, tile: 0.3, cords: { count: 6, depth: 0.36, run: 0.9, broken: 0.35 }, fine: 170 } } ],
	surfaces: { root: ROOT_RIND },
};

// ---- the roots round a great tree's foot: 10 to 60 cm thick, corded and flat-sided near the stem, forking and climbing over one another for some metres
const GREAT: Roots = {
	count: [ 9, 13 ], from: [ 0.12, 0.62 ], out: [ 0.35, 0.95 ], run: [ 1.6, 3.6 ], radius: [ 0.125, 0.012 ], swing: 0.95, over: 0.9, forks: 1.9, part: 0.62, tall: 1.55, surface: 'root', age: [ 0.3, 0.8 ], sides: 72, fine: 85, tile: 0.36, knots: 0.32, cords: { count: 8, depth: 0.26, run: 0.8, broken: 0.4 },
	dress: [ { member: MOSS_STEM, repeat: 24, per: 1600, girth: 0.08, slant: [ - 0.4, 0.9 ], top: 0.8, size: [ 0.7, 1.7 ], age: [ 0.3, 0.7 ], stands: { over: 0.4, share: 0.36 } } ],
};
export const GREAT_ROOTS: PlantNumbers = {
	name: 'great-roots', habit: 'roots',
	roots: [
		GREAT,
		// thinner ones between and over them
		{ ...GREAT, count: [ 9, 14 ], from: [ 0.05, 0.4 ], out: [ 0.3, 1.1 ], run: [ 1, 3 ], radius: [ 0.042, 0.006 ], swing: 1.5, over: 0.6, forks: 2.4, tall: 1, sides: 30, fine: 90, cords: { count: 5, depth: 0.2, run: 0.5, broken: 0.4 }, dress: [ { member: ROOTLET, repeat: 8, per: 5, slant: [ - 0.4, 1 ], size: [ 0.3, 1.1 ], age: [ 0.7, 1 ] } ] },
	],
	// (in the shade they stay darker than one the sun has bleached)
	surfaces: { root: { ...ROOT_RIND, ages: [ [ 0.23, 0.195, 0.125 ], [ 0.235, 0.19, 0.12 ], [ 0.21, 0.16, 0.1 ], [ 0.155, 0.112, 0.068 ], [ 0.095, 0.064, 0.04 ], [ 0.045, 0.032, 0.022 ] ], weather: { damp: 0.65, algae: 0.6, lichen: 0.35 } }, vine: VINE, moss: CUSHION_MOSS.surfaces.moss, 'moss-stem': CUSHION_MOSS.surfaces[ 'moss-stem' ] },
};

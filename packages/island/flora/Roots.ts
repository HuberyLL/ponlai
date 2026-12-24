// The great roots that run over the forest's floor, weathered pale where the sun reaches them.
import type { PlantNumbers } from '../../render/vegetation/grown/Grown.ts';
import type { Rind } from '../../render/vegetation/grown/Surface.ts';

export const ROOT_RIND: Rind = {
	kind: 'rind', ages: [ [ 0.3, 0.27, 0.17 ], [ 0.3, 0.26, 0.175 ], [ 0.29, 0.235, 0.155 ], [ 0.22, 0.165, 0.105 ], [ 0.13, 0.085, 0.05 ], [ 0.055, 0.038, 0.026 ] ],
	gloss: 0.75, paint: { fibres: 26, long: 6, rough: 0.8, cracks: 1, plates: { across: 5, peel: 0.8 }, size: 1024 }, relief: 0.012, mottle: 0.7,
	weather: { damp: 0.55, algae: 0.5, lichen: 0.35 },
};
export const SURFACE_ROOT: PlantNumbers = {
	name: 'surface-root', habit: 'hanging', height: 1,
	ropes: [ { count: [ 1, 1 ], spread: 0, fall: [ 1, 1 ], swing: 0.05, path: [ [ - 1.2, 0.05, 0 ], [ 0, 0.12, 0.1 ], [ 1.2, 0.3, 0 ] ], rope: { strands: [ 5, 7 ], radius: [ 0.03, 0.075 ], turns: 0.22, loose: 0.55, surface: 'root', age: [ 0.3, 0.8 ], sides: 96, knots: 0.3, tile: 0.3, cords: { count: 7, depth: 0.32, run: 0.42, broken: 0.6 }, fine: 170 } } ],
	surfaces: { root: ROOT_RIND },
};

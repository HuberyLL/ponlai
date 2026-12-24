// The great roots that run over the forest's floor, weathered pale where the sun reaches them.
import type { PlantNumbers } from '../../render/vegetation/grown/Grown.ts';
import type { Rind } from '../../render/vegetation/grown/Surface.ts';

export const ROOT_RIND: Rind = {
	kind: 'rind', ages: [ [ 0.3, 0.27, 0.17 ], [ 0.33, 0.29, 0.2 ], [ 0.36, 0.32, 0.23 ], [ 0.3, 0.255, 0.185 ], [ 0.17, 0.14, 0.1 ], [ 0.07, 0.055, 0.04 ] ],
	gloss: 0.8, paint: { fibres: 11, long: 7, rough: 1, size: 1024 }, relief: 0.016, mottle: 0.5,
};
export const SURFACE_ROOT: PlantNumbers = {
	name: 'surface-root', habit: 'hanging', height: 1,
	ropes: [ { count: [ 1, 1 ], spread: 0, fall: [ 1, 1 ], swing: 0.05, path: [ [ - 1.2, 0.05, 0 ], [ 0, 0.12, 0.1 ], [ 1.2, 0.3, 0 ] ], rope: { strands: [ 5, 7 ], radius: [ 0.03, 0.075 ], turns: 0.22, loose: 0.55, surface: 'root', age: [ 0.3, 0.8 ], sides: 72, knots: 0.3, tile: 0.3, cords: { count: 8, depth: 0.3, run: 0.55 }, fine: 110 } } ],
	surfaces: { root: ROOT_RIND },
};

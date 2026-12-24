// The soft grass of the forest's floor: 12 to 20 cm, fairly broad blades in small tufts, nearly every
// tip dry and curled (carpet grass, Axonopus, unmown).
import type { Blade } from '../../render/vegetation/grown/Blade.ts';
import type { PlantNumbers } from '../../render/vegetation/grown/Grown.ts';
import type { Ring } from '../../render/vegetation/grown/Ring.ts';
import type { Sheet } from '../../render/vegetation/grown/Surface.ts';

const OUTLINE = { widest: 0.55, base: 0.28, tip: 0.5, foot: 0.45, end: 0.1 };
const BLADE: Blade = {
	kind: 'blade', surface: 'blade', length: 0.19, width: 0.0108, outline: OUTLINE, rows: 18, columns: 4,
	bend: { arc: 0.16, weight: 0.3, limp: 1.4, wander: 0.05, waves: 1 }, fold: 0.26, cup: 0.35, wave: { count: 2.5, height: 0.16 }, ages: { tip: 0.95, edge: 0.03, from: 0.84 }, vary: 0.3,
};
// the long thin ones that lean out over the rest and dry first
const STRAW: Blade = { ...BLADE, length: 0.23, width: 0.0062, bend: { arc: 0.5, weight: 0.5, limp: 1.6, wander: 0.1, waves: 1 }, fold: 0.5, ages: { tip: 1, edge: 0, from: 0.7 }, vary: 0.35 };
export const TUFT: Ring = { kind: 'ring', count: [ 3, 8 ], member: BLADE, rise: [ 1.56, 1.22 ], radius: [ 0.002, 0.012 ], size: [ 0.8, 1.02 ], age: [ 0.28, 0.6 ], weight: [ 0.5, 1.8 ], lightness: [ 1.1, 0.88 ], warmth: [ 0.3, - 0.3 ], vary: 0.24 };

export const BLADE_SHEET: Sheet = {
	kind: 'sheet',
	ages: [ [ 0.14, 0.28, 0.022 ], [ 0.085, 0.205, 0.015 ], [ 0.05, 0.14, 0.012 ], [ 0.065, 0.07, 0.016 ], [ 0.07, 0.032, 0.023 ], [ 0.17, 0.095, 0.074 ] ],
	through: [ 1.8, 1.65, 0.12 ], share: 0.55, gloss: 0.36, matt: 0.55, pale: 1.1,
	paint: { veins: 'parallel', outline: OUTLINE, aspect: 15, pairs: 11, midrib: 0.1, size: 512, tiles: 4 },
	relief: 0.00012, mottle: 0.2, vein: [ 1.4, 1.3, 1.2 ],
};

export const SOFT_GRASS: PlantNumbers = {
	name: 'soft-grass', habit: 'patch', radius: 0.3, edge: 0.4, lean: { over: 0.2, angle: 0.2 },
	kinds: [
		{ density: 280, member: TUFT, slant: 0.08, size: [ 0.7, 1.15 ], age: [ 0, 1 ], lightness: [ 0.85, 1.15 ], warmth: [ - 0.3, 0.4 ] },
		{ density: 70, member: STRAW, slant: 0.7, size: [ 0.7, 1.15 ], age: [ 0.4, 0.75 ], lightness: [ 0.95, 1.25 ], warmth: [ - 0.5, 0.2 ] },
		// the thatch between: last year's blades, fallen
		{ density: 800, member: { ...BLADE, width: 0.007, vary: 0.5 }, lies: true, slant: 0.12, size: [ 0.35, 0.8 ], age: [ 0.6, 0.9 ] },
	],
	surfaces: { blade: BLADE_SHEET },
};

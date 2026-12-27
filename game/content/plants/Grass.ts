// The soft grass of the forest's floor: 12 to 20 cm, fairly broad blunt blades in tufts, nearly every
// tip dry and curled (carpet grass, Axonopus, unmown), and the turf of its own young shoots.
import type { Blade, PlantNumbers, Ring, Sheet } from '../../../packages/render/plants.ts';

const OUTLINE = { widest: 0.5, base: 0.3, tip: 0.32, foot: 0.45, end: 0.34 };
const BLADE: Blade = {
	kind: 'blade', surface: 'blade', length: 0.18, width: 0.0098, outline: OUTLINE, rows: 24, columns: 6,
	bend: { arc: 0.18, weight: 0.24, limp: 1.4, wander: 0.07, waves: 1, twist: 0.3 }, fold: 0.3, cup: 0.12, wave: { count: 2.5, height: 0.16 }, ages: { tip: 1, edge: 0.05, from: 0.86 }, crumple: { height: 0.7, size: 1.1, from: 0.86 }, vary: 0.4,
};
// the long thin ones that lean out over the rest and dry first
const STRAW: Blade = { ...BLADE, length: 0.26, width: 0.0056, bend: { arc: 0.8, weight: 0.8, limp: 1.5, wander: 0.12, waves: 1, twist: 0.8 }, fold: 0.5, ages: { tip: 1, edge: 0, from: 0.7 }, vary: 0.4 };
export const TUFT: Ring = { kind: 'ring', count: [ 4, 11 ], member: BLADE, rise: [ 1.54, 1.06 ], radius: [ 0.001, 0.007 ], size: [ 0.62, 1.05 ], age: [ 0.2, 0.64 ], weight: [ 0.5, 1.8 ], lightness: [ 1.1, 0.88 ], warmth: [ 0.3, - 0.3 ], vary: 0.24 };

export const BLADE_SHEET: Sheet = {
	kind: 'sheet',
	ages: [ [ 0.14, 0.28, 0.022 ], [ 0.085, 0.205, 0.015 ], [ 0.05, 0.14, 0.012 ], [ 0.065, 0.07, 0.016 ], [ 0.075, 0.034, 0.022 ], [ 0.1, 0.048, 0.034 ] ],
	through: [ 1.9, 1.65, 0.1 ], share: 0.55, gloss: 0.3, shine: 0.8, matt: 0.5, pale: 1.1,
	paint: { veins: 'parallel', outline: OUTLINE, aspect: 15, pairs: 11, midrib: 0.1, size: 512, tiles: 4 },
	relief: 0.0003, mottle: 0.3, vein: [ 1.6, 1.5, 1.3 ],
};

export const SOFT_GRASS: PlantNumbers = {
	name: 'soft-grass', habit: 'patch', radius: 0.3, edge: 0.4, lean: { over: 0.12, angle: 0.3 },
	kinds: [
		{ density: 270, member: TUFT, slant: 0.08, size: [ 0.65, 1.15 ], age: [ 0, 1 ], lightness: [ 0.75, 1.2 ], warmth: [ - 0.4, 0.5 ], stands: { over: 0.2, share: 0.72 } },
		{ density: 240, member: TUFT, slant: 0.22, size: [ 0.35, 0.7 ], age: [ 0, 1 ], lightness: [ 0.8, 1.2 ], warmth: [ - 0.3, 0.5 ] },
		{ density: 34, member: STRAW, slant: 0.8, size: [ 0.7, 1.15 ], age: [ 0.4, 0.75 ], lightness: [ 0.95, 1.25 ], warmth: [ - 0.5, 0.2 ] },
		// the thatch between: last year's blades, fallen
		{ density: 800, member: { ...BLADE, width: 0.007, vary: 0.5 }, lies: true, slant: 0.12, size: [ 0.35, 0.8 ], age: [ 0.6, 0.9 ] },
	],
	surfaces: { blade: BLADE_SHEET },
};

/** the turf under it and at its margin: shoots of 2 to 4 cm that lie as much as they stand */
const YOUNG: Ring = { ...TUFT, count: [ 2, 5 ], rise: [ 1.3, 0.3 ], member: { ...BLADE, length: 0.036, width: 0.0042, bend: { arc: 1.5, weight: 0.4, limp: 0.4, wander: 0.1, waves: 1 }, ages: { tip: 0.3 }, crumple: undefined } };
export const YOUNG_TURF: PlantNumbers = {
	name: 'young-turf', habit: 'patch', radius: 0.14, edge: 0.4, lean: { over: 0.2, angle: 0.2 },
	kinds: [
		{ density: 1500, member: YOUNG, slant: 0.6, size: [ 0.65, 1.15 ], age: [ 0, 0.4 ], lightness: [ 0.75, 1.2 ], warmth: [ - 0.4, 0.5 ], stands: { over: 0.05, share: 0.7 } },
		{ density: 300, member: { ...BLADE, width: 0.007, vary: 0.5 }, lies: true, slant: 0.12, size: [ 0.35, 0.8 ], age: [ 0.6, 0.9 ] },
	],
	surfaces: { blade: BLADE_SHEET },
};

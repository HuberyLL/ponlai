// The soft grass of the forest's floor: 15 to 25 cm, blades of 5 to 8 mm in small tufts, their tips
// dry (Oplismenus and Axonopus; the film's lies between the two).
import type { Blade } from '../../render/vegetation/grown/Blade.ts';
import type { PlantNumbers } from '../../render/vegetation/grown/Grown.ts';
import type { Ring } from '../../render/vegetation/grown/Ring.ts';
import type { Sheet } from '../../render/vegetation/grown/Surface.ts';

const OUTLINE = { widest: 0.3, base: 0.3, tip: 1.0, foot: 0.6 };
const BLADE: Blade = {
	kind: 'blade', surface: 'blade', length: 0.19, width: 0.0075, outline: OUTLINE, rows: 12, columns: 4,
	bend: { arc: 0.3, weight: 0.55, limp: 1.1, wander: 0.05, waves: 1 }, fold: 0.38, cup: 0.25, ages: { tip: 0.5, edge: 0, from: 0.82 }, vary: 0.32,
};
export const TUFT: Ring = { kind: 'ring', count: [ 4, 9 ], member: BLADE, rise: [ 1.52, 1.02 ], radius: [ 0.001, 0.007 ], size: [ 0.75, 1.05 ], age: [ 0.3, 0.58 ], weight: [ 0.5, 1.5 ], lightness: [ 1.08, 0.92 ], vary: 0.42 };

export const BLADE_SHEET: Sheet = {
	kind: 'sheet',
	ages: [ [ 0.15, 0.27, 0.045 ], [ 0.1, 0.21, 0.03 ], [ 0.055, 0.135, 0.022 ], [ 0.2, 0.17, 0.045 ], [ 0.33, 0.2, 0.12 ], [ 0.24, 0.155, 0.085 ] ],
	through: [ 1.3, 1.35, 0.4 ], share: 0.45, gloss: 0.42, matt: 0.6, pale: 1.15,
	paint: { veins: 'parallel', outline: OUTLINE, aspect: 24, pairs: 9, midrib: 0.1, size: 512, tiles: 4 },
	relief: 0.00012, mottle: 0.12, vein: [ 1.15, 1.12, 1.1 ],
};

export const SOFT_GRASS: PlantNumbers = {
	name: 'soft-grass', habit: 'patch', radius: 0.32, edge: 0.4, lean: { over: 0.14, angle: 0.32 },
	kinds: [
		{ density: 560, member: TUFT, slant: 0.16, size: [ 0.65, 1.25 ], age: [ 0, 1 ], lightness: [ 0.85, 1.15 ], warmth: [ - 0.3, 0.4 ] },
		// the thatch between: last year's blades, fallen
		{ density: 900, member: { ...BLADE, vary: 0.6 }, lies: true, slant: 0.2, size: [ 0.4, 0.95 ], age: [ 0.72, 1 ] },
	],
	surfaces: { blade: BLADE_SHEET },
};

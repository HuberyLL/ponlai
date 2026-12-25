import type { Recipe } from '../kernel/types.ts';

/** A plateau of strong, level beds with upright cracks, cut up until only towers stand. */
export const pillars: Recipe = {
	seed: 7, size: 8192, start: 0,
	rock: {
		of: 'bedded', wear: 0.08, stands: 320, rests: 0.7, clears: 0.75,
		beds: { thick: 3.6, differ: 0.5, tilt: [ 0.01, 0.015 ] },
		cracks: { spacing: 9, across: [ [ 0.94, 0.342 ], [ - 0.2588, 0.9659 ] ], open: 0.3, pull: 700 },
	},
	laws: { down: [ 0, - 1, 0 ], fall: true, sea: null },
	levels: [
		{ cell: 16, eras: [
			{ years: 2e5, steps: 4, acts: [ { do: 'uplift', metres: 330, uneven: 0.12, where: { area: [ [ - 3500, - 2900 ], [ 3300, - 3300 ], [ 3500, 2900 ], [ - 3000, 3300 ] ], edge: 260, rough: 420 } } ] },
			{ years: 1e6, steps: 40, acts: [ { do: 'water', cut: 5e-7 } ] },
		] },
		{ cell: 2, eras: [
			{ years: 1e5, steps: 30, acts: [ { do: 'water', cut: 1.1e-6 }, { do: 'collapse' } ] },
		] },
		{ cell: 0, eras: [
			{ years: 0, steps: 0, acts: [ { do: 'collapse' } ] },
		] },
	],
};

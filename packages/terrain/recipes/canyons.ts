import type { Recipe } from '../kernel/types.ts';

const shale = { thick: [ 18, 34 ], wear: 1, stands: 4, rests: 0.75 };

/** A high plain of beds that hold a wall on beds that hold none, cut through by a few rivers: walls and benches in turn, down to the water. */
export const canyons: Recipe = {
	seed: 7, size: 8192, start: 0,
	rock: {
		of: 'strata', clears: 0.3, tilt: [ 0.008, - 0.012 ],
		kinds: [ shale, { thick: [ 40, 75 ], wear: 0.25, stands: 1000, rests: 1 }, shale, { thick: [ 12, 26 ], wear: 0.45, stands: 250, rests: 0.9 } ],
	},
	laws: { down: [ 0, - 1, 0 ], fall: true, sea: null },
	levels: [
		{ cell: 16, eras: [
			// it ends in a step on one side and leans towards it
			{ years: 2e5, steps: 4, acts: [
				{ do: 'uplift', metres: 440, uneven: 0.06, where: { area: [ [ - 6000, - 6000 ], [ 3100, - 6000 ], [ 2700, 6000 ], [ - 6000, 6000 ] ], edge: 420, rough: 900 } },
				{ do: 'uplift', metres: 140, uneven: 0.3, where: { line: [ [ - 4300, - 4300 ], [ - 4300, 4300 ] ], width: 7600 } },
			] },
			{ years: 1e6, steps: 60, acts: [ { do: 'water', cut: 1e-5, gathers: 60000 }, { do: 'collapse' } ] },
		] },
		{ cell: 4, eras: [
			{ years: 1e5, steps: 20, acts: [ { do: 'water', cut: 1.2e-6, gathers: 2000 }, { do: 'collapse' } ] },
		] },
		{ cell: 0, eras: [
			{ years: 0, steps: 0, acts: [ { do: 'collapse' } ] },
		] },
	],
};

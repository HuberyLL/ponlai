import type { Recipe } from '../kernel/types.ts';

/** A range that rises while rain cuts it, down to the sea on both sides. */
export const mountains: Recipe = {
	seed: 7, size: 8192, start: - 40,
	rock: {
		of: 'bedded', wear: 1, stands: 4, rests: 0.8, clears: 0,
		beds: { thick: 14, differ: 0.5, tilt: [ 0.12, 0.2 ] },
	},
	laws: { down: [ 0, - 1, 0 ], fall: true, sea: 0 },
	levels: [
		{ cell: 16, eras: [
			{ years: 3e6, steps: 60, acts: [
				{ do: 'uplift', metres: 2600, uneven: 0.5, where: { line: [ [ - 1900, 600 ], [ - 700, - 200 ], [ 700, 100 ], [ 1900, - 700 ] ], width: 2300, rough: 520 } },
				{ do: 'water', cut: 6e-6 },
				{ do: 'collapse' },
			] },
		] },
		{ cell: 4, eras: [
			{ years: 1e5, steps: 16, acts: [ { do: 'water', cut: 6e-6, gathers: 700 }, { do: 'collapse' } ] },
		] },
		{ cell: 0, eras: [
			{ years: 0, steps: 0, acts: [ { do: 'collapse' } ] },
		] },
	],
};

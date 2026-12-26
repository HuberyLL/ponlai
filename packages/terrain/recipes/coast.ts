import type { Recipe } from '../kernel/types.ts';

/**
 * A land in the sea: banded rock that rose into a range, with a low land before it, and rain that cut both. Then
 * it sank a little, and its rivers filled the mouths of their valleys to plains.
 */
export const coast: Recipe = {
	seed: 23, size: 8192, start: - 60,
	rock: {
		of: 'strata', clears: 0.35, tilt: [ 0.05, - 0.03 ],
		kinds: [
			{ thick: [ 26, 60 ], wear: 1.5, stands: 5, rests: 0.62 },
			{ thick: [ 14, 38 ], wear: 0.55, stands: 70, rests: 0.85 },
			{ thick: [ 18, 44 ], wear: 1.1, stands: 9, rests: 0.7 },
			{ thick: [ 8, 22 ], wear: 0.7, stands: 34, rests: 0.8 },
		],
	},
	lays: { silt: { of: 'bedded', wear: 2.5, stands: 1.2, rests: 0.4, clears: 0, beds: { thick: 1.5, differ: 0.3, tilt: [ 0, 0 ] } } },
	laws: { down: [ 0, - 1, 0 ], fall: true, sea: 0 },
	levels: [
		{ cell: 16, eras: [
			{ years: 2e6, steps: 60, acts: [
				{ do: 'uplift', metres: 1700, uneven: 0.6, where: { line: [ [ - 2500, - 1900 ], [ - 1200, - 1500 ], [ 200, - 2000 ], [ 1800, - 1300 ], [ 2700, - 500 ] ], width: 1250, rough: 800 } },
				{ do: 'uplift', metres: 190, uneven: 0.9, where: { area: [ [ - 3500, - 2900 ], [ 300, - 3300 ], [ 3300, - 2700 ], [ 3500, 500 ], [ 2300, 2100 ], [ 1100, 1700 ], [ 100, 700 ], [ - 900, 1200 ], [ - 1300, 2700 ], [ - 2700, 2900 ], [ - 3400, 900 ] ], edge: 560, rough: 1100 } },
				{ do: 'uplift', metres: 260, uneven: 0.6, where: { area: [ [ 500, 2900 ], [ 1300, 2500 ], [ 1900, 3100 ], [ 1000, 3400 ] ], edge: 260, rough: 600 } },
				{ do: 'water', cut: 2.4e-6 },
				{ do: 'collapse' },
			] },
			{ years: 1e5, steps: 1, acts: [
				{ do: 'uplift', metres: - 48, uneven: 0.2, where: { area: [ [ - 9000, - 9000 ], [ 9000, - 9000 ], [ 9000, 9000 ], [ - 9000, 9000 ] ], edge: 1 } },
				{ do: 'silt', of: 'silt', gathers: 1.1e6, fall: 0.012, side: 0.024, front: 0.12 },
			] },
			{ years: 1e3, steps: 1, acts: [ { do: 'water', cut: 1e-6 } ] },
		] },
		{ cell: 4, eras: [
			{ years: 6e4, steps: 12, acts: [ { do: 'water', cut: 4e-6, gathers: 900 }, { do: 'collapse' } ] },
		] },
		{ cell: 0, eras: [
			{ years: 0, steps: 0, acts: [ { do: 'collapse' } ] },
		] },
	],
};

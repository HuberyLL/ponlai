import type { Recipe } from '../kernel/types.ts';

/** A plateau of strong rock that rain sinks into: it drains under the ground to a few gorges, and falls in where that has made it too hollow. */
export const caves: Recipe = {
	seed: 7, size: 8192, start: 0,
	rock: {
		of: 'bedded', wear: 0.08, stands: 320, rests: 0.7, clears: 0.75,
		beds: { thick: 5, differ: 0.5, tilt: [ 0.01, 0.015 ] },
		cracks: { spacing: 9, across: [ [ 0.94, 0.342 ], [ - 0.2588, 0.9659 ] ], open: 0.12, pull: 60 },
	},
	laws: { down: [ 0, - 1, 0 ], fall: true, sea: null },
	levels: [
		{ cell: 16, eras: [
			{ years: 2e5, steps: 4, acts: [ { do: 'uplift', metres: 260, uneven: 0.25, where: { area: [ [ - 3500, - 2900 ], [ 3300, - 3300 ], [ 3500, 2900 ], [ - 3000, 3300 ] ], edge: 260, rough: 420 } } ] },
			{ years: 1e6, steps: 40, acts: [ { do: 'water', cut: 9e-7, gathers: 700000 } ] },
			{ years: 3e5, steps: 20, acts: [ { do: 'dissolve', take: 4e-8, out: 3e6, gathers: 40000, fall: 0.012, dips: [ 230, 0.15 ] }, { do: 'founder' }, { do: 'water', cut: 9e-7, gathers: 700000 } ] },
		] },
		{ cell: 2, eras: [
			{ years: 5e4, steps: 16, acts: [ { do: 'water', cut: 1.1e-6, gathers: 8000 }, { do: 'collapse' } ] },
		] },
		{ cell: 0, eras: [
			{ years: 0, steps: 0, acts: [ { do: 'collapse' }, { do: 'dissolve', scoops: 1.5, ledges: 1.3 }, { do: 'drip', apart: 5, wet: 0.35, grown: 0.36 } ] },
		] },
	],
};

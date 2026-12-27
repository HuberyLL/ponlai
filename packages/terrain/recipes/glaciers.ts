import type { Act, Recipe } from '../kernel/types.ts';

/** snow on the heights: it stays above a line, which lay lower when it was colder */
const cold = ( line: number ): Act => ( { do: 'freeze', of: 'ice', snow: { line, full: line + 500, falls: 1.2 }, cut: 2e-5, leaves: { of: 'till', share: 0.04 } } );

/** Mountains round a valley that runs out to the sea, after a cold time: ice filled it and has drawn back to the heights. */
export const glaciers: Recipe = {
	seed: 7, size: 8192, start: - 40,
	rock: {
		of: 'bedded', wear: 1, stands: 90, rests: 0.8, clears: 0,
		beds: { thick: 14, differ: 0.5, tilt: [ 0.12, 0.2 ] },
	},
	lays: {
		till: { of: 'grains', wear: 5, rests: 0.6 },
		ice: { of: 'bedded', wear: 0, stands: 60, rests: 0.6, clears: 0, beds: { thick: 40, differ: 0, tilt: [ 0, 0 ] } },
	},
	laws: { down: [ 0, - 1, 0 ], fall: true, sea: 0 },
	levels: [
		{ cell: 16, eras: [
			{ years: 3e6, steps: 60, acts: [
				{ do: 'uplift', metres: 1500, uneven: 0.3, where: { area: [ [ - 3700, - 3700 ], [ 3700, - 3700 ], [ 3700, 3800 ], [ - 3700, 3800 ] ], edge: 900, rough: 500 } },
				{ do: 'uplift', metres: 3000, uneven: 0.4, where: { line: [ [ - 2300, 2300 ], [ - 2700, - 900 ], [ - 1200, - 2500 ], [ 1100, - 2600 ], [ 2500, - 1200 ], [ 2400, 1900 ] ], width: 2300, rough: 420 } },
				{ do: 'water', cut: 5e-6 },
				{ do: 'collapse' },
			] },
			{ years: 1.2e5, steps: 40, acts: [ cold( 350 ), { do: 'collapse' } ] },
			{ years: 5e3, steps: 10, acts: [ cold( 580 ), { do: 'collapse' } ] },
			{ years: 3e3, steps: 2, acts: [ { do: 'water', cut: 5e-6, lakes: 0 }, { do: 'collapse' } ] },
		] },
		{ cell: 4, eras: [
			{ years: 2e4, steps: 8, acts: [ { do: 'water', cut: 1.5e-5, gathers: 700 }, { do: 'collapse' } ] },
		] },
		{ cell: 0, eras: [
			{ years: 0, steps: 0, acts: [ { do: 'collapse' } ] },
		] },
	],
};

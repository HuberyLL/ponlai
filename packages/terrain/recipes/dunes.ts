import type { Act, Recipe } from '../kernel/types.ts';

/** sand from far off, and the wind that has it in hand */
const wind: Act = {
	do: 'blow', of: 'sand', carries: 40, winds: [ { to: [ 1, 0.35 ], share: 1 } ],
	lies: { thick: 20, uneven: 1.6 },
};

const butte = ( metres: number, area: [ number, number ][], edge: number, rough: number ): Act => ( { do: 'uplift', metres, uneven: 0.2, where: { area, edge, rough } } );

/** A plain on which a few rocks of an old plateau still stand, and sand that the wind drives past them. */
export const dunes: Recipe = {
	seed: 7, size: 6144, start: 0,
	rock: {
		of: 'bedded', wear: 0.7, stands: 260, rests: 0.7, clears: 0.9,
		beds: { thick: 9, differ: 0.5, tilt: [ 0.006, - 0.004 ] },
	},
	lays: { sand: { of: 'grains', wear: 3, rests: 0.64 } },
	laws: { down: [ 0, - 1, 0 ], fall: true, sea: null },
	levels: [
		{ cell: 16, eras: [
			{ years: 2e5, steps: 4, acts: [
				butte( 150, [ [ 260, 560 ], [ 420, 300 ], [ 700, 250 ], [ 760, 420 ], [ 520, 620 ] ], 60, 260 ),
				butte( 95, [ [ - 1010, 1240 ], [ - 820, 1180 ], [ - 720, 1330 ], [ - 900, 1450 ] ], 50, 200 ),
				butte( 120, [ [ 1230, - 960 ], [ 1400, - 940 ], [ 1470, - 740 ], [ 1300, - 700 ] ], 50, 200 ),
			] },
			{ years: 2e5, steps: 10, acts: [ { do: 'water', cut: 1e-6 } ] },
			{ years: 600, steps: 6, acts: [ wind ] },
		] },
		// (a crest is as sharp as its cells are small, and at a low sun its shadow shows every one of them)
		{ cell: 2, eras: [
			{ years: 1e4, steps: 8, acts: [ { do: 'collapse' } ] },
			{ years: 1, steps: 1, acts: [ wind ] },
		] },
		{ cell: 0, eras: [
			{ years: 0, steps: 0, acts: [ { do: 'collapse' } ] },
		] },
	],
};

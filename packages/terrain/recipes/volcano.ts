import type { Recipe } from '../kernel/types.ts';

/** A mountain of ash and lava that grew out of the sea, rested while rain cut into it, and woke again: its top blew out wider, and lava broke out low on its sides. */
export const volcano: Recipe = {
	seed: 7, size: 6144, start: - 140,
	rock: {
		of: 'bedded', wear: 1, stands: 60, rests: 0.7, clears: 0,
		beds: { thick: 14, differ: 0.6, tilt: [ 0, 0 ] },
	},
	lays: {
		ash: { of: 'bedded', wear: 5, stands: 0.4, rests: 0.62, clears: 0, beds: { thick: 3, differ: 0.4, tilt: [ 0, 0 ] } },
		lava: { of: 'bedded', wear: 0.5, stands: 16, rests: 0.75, clears: 0, beds: { thick: 6, differ: 0.5, tilt: [ 0, 0 ] } },
	},
	laws: { down: [ 0, - 1, 0 ], fall: true, sea: 0 },
	levels: [
		{ cell: 16, eras: [
			{ years: 2e5, steps: 30, acts: [
				{ do: 'erupt', vents: [ { at: [ 0, 0 ], wide: 480, deep: 0, share: 1 } ], ash: { of: 'ash', volume: 1.3e9, half: 560 }, lava: { of: 'lava', volume: 5e9, flow: 6e6, stiff: 10 } },
				{ do: 'water', cut: 1e-6 },
				{ do: 'collapse' },
			] },
			{ years: 4e4, steps: 10, acts: [ { do: 'water', cut: 4e-6 }, { do: 'collapse' } ] },
			{ years: 2e3, steps: 4, acts: [
				{
					do: 'erupt', ash: { of: 'ash', volume: 2.4e7, half: 150 }, lava: { of: 'lava', volume: 4e7, flow: 3e6, stiff: 12 },
					vents: [ { at: [ 30, - 20 ], wide: 640, deep: 140, share: 0.02 }, { at: [ 860, 900 ], wide: 120, deep: 0, share: 0.54 }, { at: [ - 1080, 420 ], wide: 100, deep: 0, share: 0.44 } ],
				},
				{ do: 'water', cut: 1e-6 },
				{ do: 'collapse' },
			] },
		] },
		{ cell: 4, eras: [
			{ years: 1e4, steps: 10, acts: [ { do: 'water', cut: 4e-6, gathers: 400 }, { do: 'collapse' } ] },
		] },
		{ cell: 0, eras: [
			{ years: 0, steps: 0, acts: [ { do: 'collapse' } ] },
		] },
	],
};

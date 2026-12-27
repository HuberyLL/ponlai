// What goes on many legs under a hard shell, each a scan of its own.
import type { Legged } from '../Figure.ts';

const NO_EYE = { iris: [ 0.02, 0.02, 0.02 ], inner: [ 0.02, 0.02, 0.02 ], broad: 1, pupil: [ 0.5, 0.5 ], white: [ 0.02, 0.02, 0.02 ] } as Legged['eyes'];

export const LEGGED: readonly Legged[] = [
	// A land crab: vermilion claws and legs, a dark shell.
	{
		name: 'crab', thick: 0.034, body: { parts: { body: 'crab' } }, legs: [ 'claw', 'front', 'second', 'third', 'hind' ],
		flesh: { tones: { umber: [ 0.07, 0.035, 0.022 ], red: [ 0.42, 0.05, 0.016 ], orange: [ 0.58, 0.2, 0.05 ], cream: [ 0.62, 0.5, 0.36 ] }, paint: [
			{ tones: { umber: 1 } }, { tones: { red: 1 }, where: { on: [ 'trunk', 'head' ], high: [ - 0.4, 0.5 ], soft: 0.3, ragged: 0.2 }, share: 0.7 }, { tones: { cream: 1 }, where: { on: [ 'trunk', 'head' ], high: [ - 1, - 0.4 ], soft: 0.15 } },
			{ tones: { red: 1 }, where: { on: [ 'fore', 'hind' ] } }, { tones: { orange: 1 }, where: { on: [ 'fore', 'hind' ], along: [ 0.4, 1 ], soft: 0.3 }, share: 0.6 }, { tones: { umber: 1 }, where: { on: [ 'trunk', 'fore', 'hind' ], high: [ 0, 1 ], soft: 0.2 }, spots: { apart: 26, size: 0.3, uneven: 0.9 }, share: 0.5 },
		] },
		eyes: NO_EYE, hide: { skin: { colour: [ 0.3, 0.05, 0.02 ], rough: 0.3, grain: [ 0.7, 1.4 ], wet: 0.25 }, bead: { colour: [ 0.01, 0.01, 0.01 ], rough: 0.12, wet: 0.9 }, claw: { colour: [ 0.66, 0.56, 0.44 ], rough: 0.26 } },
	},
	// The horned beetle ( Trypoxylus dichotomus ): a chestnut shell with a lustre, black legs.
	{
		name: 'beetle', thick: 0.027, body: { parts: { body: 'beetle' } }, legs: [ 'hind', 'second', 'front' ],
		flesh: { tones: { chestnut: [ 0.1, 0.022, 0.009 ], black: [ 0.017, 0.011, 0.009 ], red: [ 0.2, 0.045, 0.014 ] }, paint: [ { tones: { chestnut: 1 } }, { tones: { red: 1 }, where: { on: 'trunk', high: [ 0.2, 1 ], soft: 0.4, ragged: 0.2 }, share: 0.4 }, { tones: { black: 1 }, where: [ { on: [ 'fore', 'hind' ] }, { on: 'head' }, { high: [ - 1, - 0.3 ], soft: 0.2 } ], share: 0.85 } ] },
		eyes: NO_EYE, hide: { skin: { colour: [ 0.08, 0.02, 0.01 ], rough: 0.24, grain: [ 0.25, 0.7 ], wet: 0.35 } },
	},
];

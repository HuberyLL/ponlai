// The effects there are, each a set of numbers (Happening.ts says what they mean): what an event lets go, and how it stirs the air.
import type { Vec } from '../light/Directions.ts';
import type { Kind, Release } from './Happening.ts';
import { SPELLS } from './spells.ts';
import { BARK, CHIPS, DOWN, EARTH, FEATHER, LEAVES, LINT, SAND, SMOKE, STONE, WOOD, embers, shining } from './stuffs.ts';

/** Dust of dry earth, by itself. */
const dust: Pick<Release, 'of' | 'sizes'> = { of: EARTH, sizes: [ 8e-6, 6e-5 ] };

/** What a stone as large as a head throws up that falls from over a man's height on dry earth: clots of earth that leave dust behind on their way, and raise a little more where they come down. */
const struckEarth: Release = {
	of: EARTH, sizes: [ 1e-4, 0.035 ], law: 0.9, mass: 1.3, from: { wide: 0.14, high: 0.01 }, speed: [ 1, 4.8 ], opens: 0.34, clots: 27, lies: 9,
	then: [
		{ when: 'flies', each: 2, ...dust, share: 0.0016, from: { wide: 0.03 }, lives: 5 },
		{ when: 'lands', over: 0.01, each: 1, ...dust, share: 0.0006, from: { wide: 0.03 }, speed: [ 0.1, 0.5 ], opens: 0.5, lives: 3 },
	],
};
/** The dust it drives out from under itself, and what lies loose round there and is lifted as the blow runs out over the ground. */
const puffed: Release = { ...dust, mass: 0.0014, from: { wide: 0.17, high: 0.01 }, speed: [ 0.4, 2.4 ], opens: 0.47, clots: 13, lives: 6 };
const lifted: Release = { ...dust, mass: 0.0006, from: { wide: 0.6, high: 0.02 }, spreads: 2.6, speed: [ 0.05, 0.4 ], opens: 0.4, lives: 5 };
const stoneOnEarth: Kind = { stirs: [ { wide: 0.45, push: 1, rise: 0.3, rough: 0.6, lasts: 0.35 } ], lets: [ struckEarth, puffed, lifted ] };

/** And the stone with it: it falls for 0.7 seconds, and where it lands that is let go. */
const stoneFalls: Kind = {
	stirs: [ { wide: 0.45, push: 1, rise: 0.3, rough: 0.6, lasts: 0.35, after: 0.7 } ],
	lets: [ { of: STONE, sizes: [ 0.22, 0.22 ], many: 1, from: { off: 2.5 }, lives: 60, lies: 60, then: [ { when: 'lands', ...struckEarth }, { when: 'lands', ...puffed }, { when: 'lands', ...lifted } ] } ],
};

/** The same on dry sand: a crown of it stands up and falls back, and hardly any dust. */
const stoneOnSand: Kind = {
	stirs: [ { wide: 0.3, push: 1.4, rise: 0.5, lasts: 0.3 } ],
	lets: [ { of: SAND, sizes: [ 6e-5, 9e-4 ], mass: 1.6, from: { wide: 0.12, high: 0.01 }, speed: [ 1, 3.6 ], opens: 0.3, law: 1.4, lives: 3, lies: 5 } ],
};

/** What hangs in a wood's air where the sun shows it: most close to the eye, where such small things can be seen at all. */
const motes: Kind = { lets: [
	{ of: LINT, sizes: [ 3e-4, 2.4e-3 ], many: 3072, law: - 1.2, from: { wide: 2.25, high: 1.5, off: 2.4 }, room: true, lasts: Infinity, lives: 24 },
	{ of: LINT, sizes: [ 6e-4, 2.4e-3 ], many: 1024, law: - 1.2, from: { wide: 6.5, high: 2.5, off: 5 }, room: true, lasts: Infinity, lives: 24 },
] };

/** Down that willows and dandelions let go, tuft by tuft. */
const down: Kind = { lets: [
	{ of: DOWN, sizes: [ 0.016, 0.028 ], many: 32, from: { wide: 2.5, high: 1.3, off: 2.9 }, room: true, lasts: Infinity, lives: 24 },
	{ of: DOWN, sizes: [ 0.016, 0.028 ], many: 32, from: { wide: 7, high: 2.25, off: 5 }, room: true, lasts: Infinity, lives: 24 },
] };

/** What glowing plants let go by ones, and the air takes up; `light`: how many times brighter one is than what its plant brings to a card a metre off. */
export const spores = ( light: Vec ): Kind => ( { lets: [ { of: shining( { light } ), sizes: [ 1.2e-3, 4.4e-3 ], many: 1024, law: - 2, from: { high: 0.1 }, places: true, lasts: Infinity, lives: 16 } ] } );

/** A camp fire: the flame, played back; bits of charcoal that glow, whirl and go out, a few at any time and a throng when a log cracks; and the smoke of wood that is not quite dry, puff after puff, all in the same hot air. `at` is its foot; `light`: how bright the bits are, `bright`: the flame. */
export const campfire = ( light: Vec, bright: number ): Kind => {

	const bits: Vec = [ 0.9 * light[ 0 ], 0.46 * light[ 1 ], 0.16 * light[ 2 ] ];      // (redder than the flame)
	return {
		plays: { fire: 'campfire', wide: 0.24, high: 0.58, bright: 1.2 * bright },
		stirs: [ { wide: 0.2, rise: 2.1, whirl: 0.45, rough: 0.45, lasts: 0.6, held: true, over: 0.15 } ],
		lets: [
			{ of: embers( bits ), sizes: [ 7e-4, 2.6e-3 ], many: 16, law: - 1, from: { wide: 0.16, high: 0.06, off: 0.14 }, speed: [ 0.3, 1.5 ], opens: 0.2, lasts: Infinity, lives: 3 },
			{ of: embers( bits ), sizes: [ 7e-4, 3e-3 ], many: 130, law: - 1, clots: 3, from: { wide: 0.12, high: 0.05, off: 0.16 }, speed: [ 1.6, 4.6 ], opens: 0.22, lasts: Infinity, lives: 4.6 },
			{ of: SMOKE, sizes: [ 6e-7, 6e-7 ], mass: 6e-5, from: { wide: 0.16, high: 0.1, off: 0.7 }, lasts: Infinity, lives: 4 },
		],
	};

};

/** One blow of a stone axe on a trunk: a few chips fly off together, crumbs of bark to all sides, and a breath of wood dust. `toward`: from the trunk to who strikes. */
const axeBlow: Kind = {
	stirs: [ { wide: 0.2, push: 0.4, lasts: 0.2 } ],
	lets: [
		{ of: CHIPS, sizes: [ 0.02, 0.09 ], many: 11, law: 0.5, from: { wide: 0.05, high: 0.01 }, speed: [ 1.8, 5.2 ], opens: 0.2, lies: 30 },
		{ of: CHIPS, sizes: [ 1e-3, 0.02 ], law: 1.5, mass: 0.007, from: { wide: 0.05, high: 0.01 }, speed: [ 0.8, 3.6 ], opens: 0.3, clots: 5, lies: 30 },
		{ of: BARK, sizes: [ 2e-4, 0.013 ], law: 1.2, mass: 0.004, from: { wide: 0.08, high: 0.01 }, speed: [ 0.4, 2.6 ], opens: 0.45, lies: 30 },
		{ of: CHIPS, sizes: [ 1e-5, 8e-5 ], mass: 2e-6, from: { wide: 0.05 }, speed: [ 0.1, 0.8 ], opens: 0.4, lives: 3 },
	],
};
/** What a blow shakes out of the crown over it: a few leaves, not all at once. */
const shaken: Kind = { lets: [ { of: LEAVES, sizes: [ 0.045, 0.085 ], many: 7, from: { wide: 1.6, high: 0.5, off: 4.2 }, lasts: 0.9, lives: 14, lies: 10 } ] };

/** A flock that takes off all at once: their wings drive the leaves and the dust apart that lie there, and a few feathers come down after them, rocking. */
const flock: Kind = {
	stirs: [ { wide: 1.1, push: 1.1, rise: 2.1, whirl: 0.5, rough: 0.9, lasts: 0.6 }, { wide: 1.1, push: 0.6, rise: 1.6, whirl: - 0.5, rough: 0.9, lasts: 0.6, after: 0.3, over: 0.2 } ],
	lets: [
		{ of: FEATHER, sizes: [ 0.03, 0.085 ], many: 15, from: { wide: 0.8, high: 0.35, off: 1.35 }, after: 0.7, lasts: 0.9, speed: [ 0, 0.6 ], opens: 1, lives: 14, lies: 10 },
		{ of: LEAVES, sizes: [ 0.045, 0.085 ], many: 72, from: { wide: 1.1, high: 0.01, off: 0.03 }, speed: [ 2, 6.5 ], opens: 0.3, lives: 9, lies: 10 },
		{ ...dust, mass: 0.006, from: { wide: 1.1, high: 0.02 }, spreads: 2.6, speed: [ 0.1, 0.9 ], opens: 0.46, lives: 6 },
	],
};

/** What two metres of a great trunk drive out from under them as it comes down: one of a row of such, each a moment after the last. */
const trunkLands: Kind = {
	stirs: [ { wide: 0.9, push: 2.4, rise: 0.45, rough: 0.5, lasts: 0.6 } ],
	lets: [
		{ ...struckEarth, mass: 3, from: { wide: 0.5, high: 0.02 }, speed: [ 0.8, 3.6 ], opens: 0.42, clots: 25 },
		{ ...dust, mass: 0.022, from: { wide: 0.6, high: 0.03 }, speed: [ 0.5, 2.8 ], opens: 0.48, clots: 17, lives: 9 },
	],
};
/** And its crown: twigs break, leaves are torn off and come down long after it. */
const crownLands: Kind = {
	stirs: [ { wide: 1.8, push: 2, rise: 0.9, rough: 0.7, lasts: 0.8 } ],
	lets: [
		{ of: WOOD, sizes: [ 1e-3, 0.16 ], law: 1.4, mass: 0.7, from: { wide: 1.4, high: 0.6, off: 0.7 }, speed: [ 0.6, 4.2 ], opens: 0.45, clots: 21, lies: 20 },
		{ of: LEAVES, sizes: [ 0.04, 0.09 ], many: 96, from: { wide: 1.8, high: 0.9, off: 1.1 }, speed: [ 0.3, 3 ], opens: 0.4, lives: 14, lies: 14 },
		{ ...dust, mass: 0.018, from: { wide: 1.5, high: 0.2, off: 0.2 }, speed: [ 0.3, 1.8 ], opens: 0.48, clots: 15, lives: 8 },
	],
};

/** Air that runs over the ground, by itself, not seen. */
const gust = shining( { light: [ 0, 0, 0 ] }, { dense: 1.2 } );
/** Sand that a strong wind drives over the ground: gusts run over it, each as wide as a hand is long, about a metre apart, and what they lift hops along behind them (Baas and Sherman, Formation and Behavior of Aeolian Streamers, 2005). `toward`: with the wind; `hard`: 1, for sand springs from sand. */
const drifting: Kind = {
	stirs: [ { wide: 6, rise: 5.5, rough: 0.35, lasts: 0.6, held: true, over: - 9 } ],
	lets: [ {
		of: gust, sizes: [ 1.1e-4, 1.1e-4 ], many: 22, from: { wide: 3.3, off: - 5.5 }, lasts: Infinity, lives: 2.8,
		then: [
			{ when: 'passes', of: { ...SAND, bounces: 0.66 }, sizes: [ 1e-4, 3.5e-4 ], law: 1, mass: 1.8, from: { wide: 0.06 }, speed: [ 0.6, 2.4 ], opens: 0.3, lives: 1.6, lies: 0 },
			{ when: 'passes', of: SAND, sizes: [ 2e-5, 8e-5 ], mass: 0.002, from: { wide: 0.07 }, speed: [ 0.3, 1 ], opens: 0.2, lives: 1.6 },
		],
	} ],
};

export const KINDS: Readonly<Record<string, Kind>> = { stoneOnEarth, stoneFalls, stoneOnSand, motes, down, axeBlow, shaken, flock, trunkLands, crownLands, drifting, ...SPELLS };

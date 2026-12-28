// The energies there are (Energy.ts says what the numbers mean), for shapes of about a man's size.
import type { Vec } from '../light/Directions.ts';
import type { Energy } from './Energy.ts';
import type { Release } from './Happening.ts';
import { shining, sparks } from './stuffs.ts';

/** A light that looks so by night, when pictures are balanced for the light of a fire and the moon is blue; `much`: how bright. */
export const nightly = ( [ r, g, b ]: Vec, much = 1 ): Vec => [ 3.6 * r * much, 3 * g * much, 0.5 * b * much ];

/** Burning drops that are thrown off: a few as long as it stays, and a throng as it goes. */
const thrown = ( light: Vec, few: number, throng: number, fast: number ): Release[] => [
	{ of: sparks( light ), leaves: 'stays', sizes: [ 1.5e-4, 9e-4 ], many: few, law: - 1, speed: [ 0.3, 0.5 * fast ], opens: 0.7, lives: 0.9 },
	{ of: sparks( light ), leaves: 'goes', sizes: [ 1.5e-4, 1.2e-3 ], many: throng, law: - 1, speed: [ 0.15 * fast, fast ], opens: 0.6, lives: 1.3 },
];
/** Bits that shine without heat and hang about. */
const floating = ( light: Vec, few: number, throng: number, fast: number ): Release[] => [
	{ of: shining( { light, fades: 0.8 } ), leaves: 'stays', sizes: [ 6e-4, 1.8e-3 ], many: few, law: - 1, speed: [ 0.05, 0.4 ], opens: 0.7, lives: 1.8 },
	{ of: shining( { light, fades: 0.8 }, { dense: 40 } ), leaves: 'goes', sizes: [ 6e-4, 2e-3 ], many: throng, law: - 1, speed: [ 0.1 * fast, fast ], opens: 0.6, lives: 2 },
];

/** How much light one of about a man's size gives by night: a card a metre off is then some thirty times as bright as one in the moon's light under trees. */
const GIVES = 0.008;

/** Warm and heavy, as metal glows: it flows in long smooth folds. */
export const gold: Energy = {
	hot: nightly( [ 1, 0.6, 0.13 ] ), cool: nightly( [ 1, 0.27, 0.018 ] ), gives: GIVES, curls: 0.8, long: 0.8, lives: 0.8, cools: 0.4, runs: 1.3, lifts: 0.1, rises: 0.25,
	broad: 0.14, fine: 7e-4, veils: 0.35, arrives: 0.7, whirls: 3.5, throws: 5, sparks: thrown( nightly( [ 1, 0.46, 0.09 ], 0.5 ), 160, 1600, 5 ),
};
/** It creeps along what it clings to, in long threads that take their time. */
export const violet: Energy = {
	hot: nightly( [ 0.52, 0.25, 1 ] ), cool: nightly( [ 0.15, 0.018, 1 ] ), gives: 0.7 * GIVES, curls: 0.9, long: 1.05, lives: 1.1, cools: 0.7, runs: 0.9, lifts: 0.08, rises: 0.35,
	broad: 0.14, fine: 7e-4, veils: 0.4, arrives: 0.9, whirls: 2, throws: 3.5, sparks: floating( nightly( [ 0.6, 0.3, 1 ], 0.4 ), 40, 160, 2.4 ),
};
/** It keeps to no smooth way: torn from kink to kink, it is there and gone. */
export const lightning: Energy = {
	hot: nightly( [ 0.78, 0.88, 1 ] ), cool: nightly( [ 0.26, 0.36, 1 ] ), gives: 4 * GIVES, curls: 0, torn: 0.35, forks: 2, long: 0.5, lives: 0.09, cools: 0.05, runs: 1.6,
	broad: 0.01, fine: 1.1e-3, skeins: 40, throws: 6, sparks: thrown( nightly( [ 0.8, 0.85, 1 ], 0.5 ), 100, 800, 5 ),
};
/** Fire as threads of light: soft and seen through, for what is made of fire and alive (a phoenix, a serpent). What burns as wood does, with tongues that hide what is behind, is `blaze` (elements/Blaze.ts). */
export const flame: Energy = {
	hot: nightly( [ 1, 0.46, 0.1 ] ), cool: nightly( [ 1, 0.085, 0.004 ] ), gives: GIVES, curls: 1.3, frays: 0.8, long: 0.6, lives: 0.8, cools: 0.36, runs: 1.4, lifts: 0.15, rises: 2.4,
	broad: 0.14, fine: 8e-4, veils: 0.7, arrives: 0.6, whirls: 2, throws: 5, sparks: thrown( nightly( [ 1, 0.4, 0.08 ], 0.5 ), 200, 1200, 3.5 ),
};
/** Quiet and cold, as what glows in the sea. */
export const jade: Energy = {
	hot: nightly( [ 0.22, 1, 0.64 ] ), cool: nightly( [ 0.008, 0.45, 0.36 ] ), gives: 0.7 * GIVES, curls: 0.9, long: 0.6, lives: 0.9, cools: 0.45, runs: 1, lifts: 0.1, rises: 0.2,
	broad: 0.14, fine: 7e-4, veils: 0.5, arrives: 0.8, whirls: 2.5, throws: 4, sparks: floating( nightly( [ 0.3, 0.9, 0.7 ], 0.4 ), 40, 200, 3 ),
};

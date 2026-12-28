// What a body's age does to how it moves: how fast people walk, and how the old hold themselves.
//
// Pure numbers, no three.js. How an age looks is in the person's own file (packages/render/people/).

import type { Joint } from '../motion/index.ts';

export type Sex = 'male' | 'female';

// how much of an old person's bearing an age has
const ELDER: Keys = [ [ 50, 0 ], [ 60, .25 ], [ 70, .55 ], [ 80, .85 ], [ 90, 1 ] ];
// comfortable walking pace against the adult's
const PACE: Keys = [ [ 3, .70 ], [ 5, .77 ], [ 8, .88 ], [ 12, .96 ], [ 18, 1 ], [ 60, 1 ], [ 70, .93 ], [ 80, .80 ], [ 90, .65 ] ];

/** degrees each joint of the back and neck bends forward at the elder weight 1: most in the upper
 * back (a kyphosis; a bend low in the back folded the belly into the closed top), the head
 * raised against the rest so the gaze stays about level, and the upper arms turned back as far as
 * the back bends, so they hang plumb from the shoulders (carried with the back, they swung back
 * and held the hands behind the hips, bent at the wrist) */
export const STOOP: Readonly<Partial<Record<Joint, number>>> = { spine: 10, chest: 12, leftUpperArm: - 22, rightUpperArm: - 22, neck: 8, head: - 24 };

// the mean man and woman against an ordinary adult at their peak, and strength by age: rough present-day
// curves of grip strength
const ATHLETICS: Readonly<Record<Sex, number>> = { male: 1.08, female: 0.92 }, STRENGTH: Readonly<Record<Sex, number>> = { male: 1.16, female: 0.86 };
const STRONG: Keys = [ [ 5, .25 ], [ 10, .4 ], [ 15, .75 ], [ 20, .95 ], [ 25, 1 ], [ 40, 1 ], [ 50, .95 ], [ 60, .85 ], [ 70, .75 ], [ 80, .6 ] ];

type Keys = readonly ( readonly [ number, number ] )[];

function at( keys: Keys, x: number ): number {

	if ( x <= keys[ 0 ][ 0 ] ) return keys[ 0 ][ 1 ];
	for ( let i = 1; i < keys.length; i ++ ) {

		const [ x1, y1 ] = keys[ i ];
		if ( x <= x1 ) {

			const [ x0, y0 ] = keys[ i - 1 ];
			return y0 + ( y1 - y0 ) * ( x - x0 ) / ( x1 - x0 );

		}

	}
	return keys[ keys.length - 1 ][ 1 ];

}

/** How old a body holds itself, from 0 to 1. */
export function elderAt( age: number ): number {

	return at( ELDER, age );

}

/** kg an ordinary adult at their peak carries */
const LOAD_AT_PEAK = 30;
/** walking at the most one carries and above, as a share of walking with nothing carried */
const LOADED_WALK = 0.6;

/** How fast the mean person of an age walks with so much on them (kg), as a share of an ordinary
 * adult's walk at their peak. */
export function usualWalk( sex: Sex, years: number, load: number ): number {

	return ATHLETICS[ sex ] * at( PACE, Math.max( years, 2 ) ) * ( 1 - ( 1 - LOADED_WALK ) * Math.min( 1, load / ( LOAD_AT_PEAK * STRENGTH[ sex ] * at( STRONG, years ) ) ) );

}

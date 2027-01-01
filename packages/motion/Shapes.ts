import { SHAPE, type Shape } from './Fingers.ts';

// The shapes a hand can be asked for by name, whatever its arm does.
//
// Each finger, the thumb first, as `Shape` tells it: how far it leans toward the thumb's side, and how far its three joints are bent
// (degrees). A finger is bent by 0 where it goes along the palm; the back of a hand rises toward the knuckles, so that one which goes on from it as
// straight as a blade is bent back by about 12.

const shape = ( ...fingers: readonly ( readonly [ number, number, number, number ] )[] ): Shape => Float64Array.from( fingers.flat(), ( degrees ) => degrees * Math.PI / 180 );

export const SHAPES = {
	/** the palm open and the fingers out, side by side */
	flat: shape( [ 30, 14, 4, 2 ], [ 1, - 9, 1, 0 ], [ 1, - 9, 1, 0 ], [ - 1, - 8, 1, 0 ], [ - 4, - 7, 2, 0 ] ),
	/** all of them closed, the thumb over them */
	fist: shape( [ 10, 42, 40, 50 ], [ - 2, 80, 108, 78 ], [ 0, 82, 112, 80 ], [ 1, 84, 112, 80 ], [ 3, 86, 110, 78 ] ),
	/** the first two as straight as a blade and together, the other two shut in the palm with the thumb laid on them */
	sword: shape( [ - 15, 47, 32, 44 ], [ - 7, - 12, - 1, - 3 ], [ 4, - 12, - 1, - 3 ], [ 1, 84, 114, 80 ], [ 3, 86, 112, 78 ] ),
	/** the tips of the thumb and the first together, the others easily open */
	pinch: shape( [ 14, 40, 22, 28 ], [ 0, 52, 58, 34 ], [ 0, 14, 22, 8 ], [ - 1, 6, 17, 6 ], [ - 3, 0, 14, 4 ] ),
	/** as a hand is that hangs and holds nothing: the fingers a little curled, the more toward the little one */
	loose: shape( [ 12, 20, 14, 12 ], [ 1, 6, 22, 10 ], [ 0, 12, 27, 12 ], [ - 1, 17, 31, 14 ], [ - 3, 20, 31, 14 ] ),
	/** the fingers long and side by side, hardly bent, the thumb along them: a hand laid on something, or held out by who has learnt to dance */
	soft: shape( [ 16, 16, 10, 8 ], [ 0, 2, 8, 4 ], [ 0, 6, 11, 5 ], [ - 1, 6, 11, 5 ], [ - 3, 3, 10, 5 ] ),
	/** and so, the thumb and the middle one drawn toward each other before the others: an orchid's petals */
	orchid: shape( [ 26, 36, 14, 10 ], [ 2, - 6, 6, 3 ], [ 0, 40, 26, 10 ], [ - 2, 12, 12, 6 ], [ - 6, - 4, 8, 4 ] ),
	/** round something as thick as a wrist */
	hold: shape( [ 26, 30, 22, 26 ], [ 0, 30, 44, 24 ], [ 0, 34, 46, 26 ], [ 0, 38, 46, 26 ], [ 0, 42, 44, 24 ] ),
} as const satisfies Readonly<Record<string, Shape>>;
export type ShapeName = keyof typeof SHAPES;

if ( Object.values( SHAPES ).some( ( { length } ) => length !== SHAPE ) ) throw new Error( 'a hand has five fingers' );

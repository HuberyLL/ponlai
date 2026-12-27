// What goes with the sun's height, for the whole sky alike: the air, how wide the lens stands, how the great moon shows.
import { PLAIN_AIR, type Air } from '../clouds/Air.ts';

/** A line through points ( x, y ), level beyond the ends. */
export function along( points: readonly ( readonly [ number, number ] )[], x: number ): number {

	if ( x <= points[ 0 ][ 0 ] ) return points[ 0 ][ 1 ];
	for ( let k = 1; k < points.length; k ++ ) if ( x <= points[ k ][ 0 ] ) {

		const [ a, p ] = points[ k - 1 ], [ b, q ] = points[ k ];
		return p + ( q - p ) * ( x - a ) / ( b - a );

	}
	return points[ points.length - 1 ][ 1 ];

}
export function step( a: number, b: number, x: number ): number {

	const t = Math.min( Math.max( ( x - a ) / ( b - a ), 0 ), 1 );
	return t * t * ( 3 - 2 * t );

}

/**
 * The air when the sun stands so many degrees up. While it is low the damp and dust over the sea hang thicker, which gives a
 * clear evening its gold; a little dust hangs far above all weather, and it alone still catches the sun in the dusk, red into
 * the blue: that is the dusk's violet.
 */
export function airAt( high: number, haze = 0.026, low = 0.9 ): Air {

	return { ...PLAIN_AIR, haze: haze * ( 1.8 - 0.8 * step( 3, 24, high ) ), low, dust: 0.002 };

}

const OPENS = [ [ - 5, 6.4 ], [ - 4, 6.2 ], [ - 3, 5.6 ], [ - 2, 5.2 ], [ - 1, 4.8 ], [ 0, 4.2 ], [ 1.5, 3.6 ], [ 3, 3.1 ], [ 5, 2.5 ], [ 9, 2 ], [ 16, 1.3 ], [ 25, 1.1 ] ] as const;
/**
 * How many stops wider than at night the lens stands under an open sky (Tone.ts): it opens through the dusk and closes again as
 * the moon takes over. What is to look steady through that hour is made fainter by as much.
 */
export function lens( high: number ): number { return along( OPENS, high ) * ( high > - 5 ? 1 : 1 - step( 0, 7, - 5 - high ) ); }

const SHOWN = [ [ - 12, 2.98 ], [ - 9.5, 2.7 ], [ - 7, 2.2 ], [ - 5, 1.9 ], [ - 4, 1.9 ], [ - 3, 2.1 ], [ - 2, 2.4 ], [ 0, 3 ], [ 3.5, 3.6 ], [ 10, 3.5 ], [ 30, 3.4 ] ] as const;
const SHINES = [ [ - 12, 1 ], [ - 9.5, 0.8 ], [ - 7, 0.45 ], [ - 5, 0.15 ], [ - 4, 0.07 ], [ - 3, 0.02 ], [ - 2, 0 ] ] as const;
const EVENS = [ [ - 4, 0 ], [ - 2, 0.1 ], [ 0, 0.3 ], [ 3.5, 0.55 ], [ 10, 0.62 ] ] as const;
/** How much of its full light the great moon gives the world. */
export function moonShines( high: number ): number { return along( SHINES, high ); }
/**
 * How bright the great moon's pale land is shown ( a white card in the sun is 1 ), and how many times brighter than that it
 * lights the world: by day a pale ghost, a little lighter than the sky before it, its
 * lights and darks drawn together by the share `even`; in the dusk it stands out more and more, and
 * once the sun is a few degrees down it slowly takes over the world's light.
 */
export function moonBy( high: number ): { bright: number; lamp: number; even: number } {

	const bright = 2 ** ( - 2.52 - lens( high ) ) * along( SHOWN, high );
	return { bright, lamp: Math.max( 2.1 * 2 ** - lens( high ) * moonShines( high ) / bright, 1 ), even: along( EVENS, high ) };

}

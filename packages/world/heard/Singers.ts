// Who lives in the land and is heard more than seen: birds, crickets, frogs. Each has a place of its own and sings there now and then, both by chance of
// the land's own squares and the scene's clock, so the same hour has the same voices whoever comes by, and nobody keeps a list of them.
import type { Vec } from '../maths.ts';

/** What a place is like for them. */
export interface Like { over: number; wooded: number }
export interface Singer {
	/** how many of them there are on a hectare where they like it best */
	many: number;
	/** how much they like a place, 0 to 1 */
	likes( like: Like ): number;
	/** from which hour to which they sing; the second may be the next day's */
	hours: readonly [ from: number, until: number ];
	/** one sings about so often, seconds */
	every: number;
	/** how high over the ground it sits, metres */
	sits: number;
	/** how far it is heard, metres */
	far: number;
	/** and how hard it may rain before it is silent, 0 to 1 */
	rain?: number;
}
export interface Sung { who: string; at: Vec }

/** how wide the squares are that they are dealt by, metres */
const SQUARE = 24;
/** how long it takes until all of them sing, hours */
const WAKES = 0.7;

/** Four numbers between 0 and 1 by three whole ones. */
function dealt( a: number, b: number, c: number ): number[] {

	let h = Math.imul( a, 0x9e3779b1 ) ^ Math.imul( b, 0x85ebca77 ) ^ Math.imul( c, 0xc2b2ae3d );
	return [ 0, 1, 2, 3 ].map( () => { h = Math.imul( h ^ h >>> 15, 0x2c1b3c6d ) + 0x6d2b79f5 | 0; h = Math.imul( h ^ h >>> 12, 0x297a2d39 ); return ( ( h ^ h >>> 15 ) >>> 0 ) / 4294967296; } );

}
/** How many of them are awake at an hour, 0 to 1. */
export function awake( [ from, until ]: readonly [ number, number ], hour: number ): number {

	const long = ( until - from + 24 ) % 24 || 24, since = ( hour - from + 24 ) % 24;
	return since > long ? 0 : Math.min( 1, since / WAKES, ( long - since ) / WAKES );

}

/** Who begins to sing after the second `from` and not after `to`. */
export function sings( singers: Readonly<Record<string, Singer>>, [ x, , z ]: Readonly<Vec>, { from, to, hour, hard, like }: { from: number; to: number; hour: number; hard: number; like( x: number, z: number ): Like & { high: number } } ): Sung[] {

	const out: Sung[] = [];
	Object.entries( singers ).forEach( ( [ who, { many, likes, hours, every, sits, far, rain = 0.15 } ], n ) => {

		const up = awake( hours, hour ) * Math.max( 0, 1 - hard / rain );
		if ( up <= 0 || to <= from ) return;
		const reach = Math.ceil( far / SQUARE ), i0 = Math.floor( x / SQUARE ), j0 = Math.floor( z / SQUARE );
		for ( let j = j0 - reach; j <= j0 + reach; j ++ ) for ( let i = i0 - reach; i <= i0 + reach; i ++ ) {

			const [ there, a, b, phase ] = dealt( i, j, n * 31 + 7 ), chance = many * SQUARE * SQUARE / 1e4;
			if ( there > chance ) continue;
			const px = ( i + a ) * SQUARE, pz = ( j + b ) * SQUARE;
			if ( Math.hypot( px - x, pz - z ) > far ) continue;
			// ( once in each of its turns, at a moment of its own )
			for ( let turn = Math.floor( from / every + phase ) - 1; turn <= Math.floor( to / every + phase ); turn ++ ) {

				const [ when, will ] = dealt( i * 8191 + j, turn, n ), second = ( turn - phase + 0.9 * when ) * every;
				if ( second <= from || second > to || will > 0.8 * up ) continue;
				const place = like( px, pz );
				// ( who likes it little is not there at all )
				if ( there / chance > likes( place ) ) continue;
				out.push( { who, at: [ px, place.high + sits, pz ] } );

			}

		}

	} );
	return out;

}

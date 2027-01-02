// How high the land lies under the clouds' nets, so that the blocks it goes through are known from those of air alone (Rounds.ts): on the land a
// cloud's shadow is seen, in the air hardly.

/** The land in squares, row by row from the south and west corner on: m over the sea, the lowest and the highest place of each. The sea lies round it. */
export interface LandHeights { lows: Float32Array<ArrayBuffer>; highs: Float32Array<ArrayBuffer>; /** squares along a side, a power of two */ many: number; /** m */ side: number }
/** Between which heights the land lies somewhere, m over the sea: from a place, m east and north, so far on both ways. The sea is land too. */
export type Lies = ( x: number, y: number, wide: number ) => readonly [ low: number, high: number ];

const SEA: readonly [ number, number ] = [ 0, 0 ];

/** `height`: m, `along` by `along` of them, row by row from the north and west corner on, of a land `side` metres wide whose sea lies at `sea`. */
export function landOf( height: Float32Array, along: number, side: number, sea: number, many = 512 ): LandHeights {

	const lows = new Float32Array( many * many ).fill( Infinity ), highs = new Float32Array( many * many ), each = along / many;
	for ( let j = 0; j < along; j ++ ) for ( let i = 0, to = ( many - 1 - Math.floor( j / each ) ) * many; i < along; i ++ ) {

		const k = to + Math.floor( i / each ), h = Math.max( height[ j * along + i ] - sea, 0 );
		if ( h < lows[ k ] ) lows[ k ] = h;
		if ( h > highs[ k ] ) highs[ k ] = h;

	}
	return { lows, highs, many, side };

}

/** The same squares two by two, and so on up to one, so that a wide block asks no more of them than a small one. */
export function liesOn( land?: LandHeights ): Lies {

	if ( ! land ) return () => SEA;
	const { many, side } = land, levels = [ land as Pick<LandHeights, 'lows' | 'highs'> ];
	for ( let n = many / 2; n >= 1; n /= 2 ) {

		const from = levels[ levels.length - 1 ], lows = new Float32Array( n * n ), highs = new Float32Array( n * n );
		for ( let j = 0; j < n; j ++ ) for ( let i = 0; i < n; i ++ ) {

			const a = ( 2 * j * n + i ) * 2, b = a + 2 * n;
			lows[ j * n + i ] = Math.min( from.lows[ a ], from.lows[ a + 1 ], from.lows[ b ], from.lows[ b + 1 ] );
			highs[ j * n + i ] = Math.max( from.highs[ a ], from.highs[ a + 1 ], from.highs[ b ], from.highs[ b + 1 ] );

		}
		levels.push( { lows, highs } );

	}
	return ( x, y, wide ) => {

		const level = Math.min( Math.max( Math.floor( Math.log2( wide * many / side ) ), 0 ), levels.length - 1 ), n = many >> level, each = side / n, { lows, highs } = levels[ level ], first = ( v: number ) => Math.floor( ( v + side / 2 ) / each );
		let low = Infinity, high = 0;
		for ( let j = first( y ); j <= first( y + wide ); j ++ ) for ( let i = first( x ); i <= first( x + wide ); i ++ ) {

			const there = i >= 0 && j >= 0 && i < n && j < n;
			low = Math.min( low, there ? lows[ j * n + i ] : 0 );
			if ( there ) high = Math.max( high, highs[ j * n + i ] );

		}
		return [ low, high ];

	};

}

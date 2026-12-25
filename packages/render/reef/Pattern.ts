// Patterns that find themselves on a skin: the winding valleys of a brain coral, blotches, stripes.
//
// Every point is drawn on by those near it and held back by those a little further off, and settles
// for one side or the other (Turing's idea, by two blurs of unlike width). How far the two reach
// sets how wide the winding runs; which side is favoured sets whether it winds unbroken or breaks
// into short pieces and spots.
import type { Rng } from '../util/noise.ts';
import type { Hull } from './Hull.ts';

/** How far each point lies from the edge between the two sides of a pattern, metres: above 0 on the upper side, below 0 on the lower, no further than `far`. */
export function fromEdge( hull: Hull, u: Float32Array, far: number ): Float32Array {

	const { neighbours: { first, next }, position: p } = hull, out = new Float32Array( hull.count ).fill( far ), step = far / 400, shelves: number[][] = Array.from( { length: 402 }, () => [] );
	const put = ( i: number, d: number ) => {

		if ( d >= out[ i ] ) return;
		out[ i ] = d;
		shelves[ Math.floor( d / step ) ].push( i );

	};
	const apart = ( i: number, j: number ) => Math.hypot( p[ i * 3 ] - p[ j * 3 ], p[ i * 3 + 1 ] - p[ j * 3 + 1 ], p[ i * 3 + 2 ] - p[ j * 3 + 2 ] );
	for ( let i = 0; i < hull.count; i ++ ) for ( let k = first[ i ]; k < first[ i + 1 ]; k ++ ) {

		const j = next[ k ];
		if ( u[ i ] > 0 !== u[ j ] > 0 ) put( i, apart( i, j ) * Math.abs( u[ i ] ) / ( Math.abs( u[ i ] ) + Math.abs( u[ j ] ) + 1e-9 ) );

	}
	// (from the nearest outward, a shelf at a time)
	shelves.forEach( ( shelf, s ) => {

		for ( const i of shelf ) {

			if ( Math.floor( out[ i ] / step ) !== s ) continue;
			for ( let k = first[ i ]; k < first[ i + 1 ]; k ++ ) if ( u[ next[ k ] ] > 0 === u[ i ] > 0 ) put( next[ k ], out[ i ] + apart( i, next[ k ] ) );

		}

	} );
	for ( let i = 0; i < out.length; i ++ ) if ( u[ i ] <= 0 ) out[ i ] = - out[ i ];
	return out;

}

/** A number at each point of the skin, -1 to 1. `wave`: metres from one winding to the next; `lean`: above 0 more of it lies on the upper side, below 0 less. */
export function windings( hull: Hull, wave: number, lean: number, rng: Rng, rounds = 34 ): Float32Array {

	const { count } = hull, near = Math.sqrt( hull.area / count );
	// (a pass over the neighbours spreads a point by about its own distance to them; the two blurs answer strongest to a wave 5.7 times as long as the narrow one is wide)
	const narrow = wave / 5.72, passes = ( sigma: number ) => Math.max( 1, Math.round( 1.9 * ( sigma / near ) ** 2 ) ), one = passes( narrow ), two = Math.max( one + 1, passes( 1.6 * narrow ) );
	let u = new Float32Array( count ), a = new Float32Array( count ), b = new Float32Array( count );
	for ( let i = 0; i < count; i ++ ) u[ i ] = rng() * 2 - 1;
	for ( let r = 0; r < rounds; r ++ ) {

		a.set( u );
		for ( let k = 0; k < one; k ++ ) {

			hull.spread( a, b );
			[ a, b ] = [ b, a ];

		}
		const inner = Float32Array.from( a );
		for ( let k = one; k < two; k ++ ) {

			hull.spread( a, b );
			[ a, b ] = [ b, a ];

		}
		for ( let i = 0; i < count; i ++ ) u[ i ] = Math.tanh( 5.5 * ( inner[ i ] - a[ i ] ) + lean * 0.35 + 0.25 * u[ i ] );

	}
	// (its last step is as sharp as the skin's points; one pass takes the stairs out)
	hull.spread( u, a );
	u = a;
	return u;

}

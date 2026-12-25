// Two families of upright cracks that split a rock into blocks.
import type { Cracks } from '../kernel/types.ts';
import { hash, layered, noise, ramp } from '../kernel/maths.ts';

export interface CrackNumbers {
	/** metres between two cracks of a family */
	spacing: number;
	/** the directions across the two families */
	across: [ [ number, number ], [ number, number ] ];
	/** the share of them that lie open, 0 to 1 */
	open: number;
	/** how many times as readily water cuts along an open one */
	pull: number;
}

export interface OpenCracks extends Cracks {
	/** how many times as readily water cuts at a place, because of the cracks there */
	eased( x: number, z: number, width: number ): number;
}

export function cracksFrom( n: CrackNumbers, seed: number ): OpenCracks {

	const [ a, b ] = n.across, det = a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ];
	// the lines wander a little, so that no wall is ruled
	const bend = ( x: number, z: number, f: number ): number => 0.9 * n.spacing * layered( x, z, 170, 2, seed + 51 + f );
	const line = ( f: 0 | 1, k: number ): number => ( k + 0.42 * ( hash( k, f, 5, seed ) - 0.5 ) ) * n.spacing;
	const tmp = new Float64Array( 2 );
	const s = new Float64Array( 2 ), cracks: OpenCracks = {
		spacing: n.spacing,
		across( x, z, out ) {

			out[ 0 ] = x * a[ 0 ] + z * a[ 1 ] + bend( x, z, 0 );
			out[ 1 ] = x * b[ 0 ] + z * b[ 1 ] + bend( x, z, 1 );

		},
		step( p, q, out ) {

			out[ 0 ] = ( p * b[ 1 ] - q * a[ 1 ] ) / det;
			out[ 1 ] = ( q * a[ 0 ] - p * b[ 0 ] ) / det;

		},
		line,
		index( f, s ) {

			let k = Math.floor( s / n.spacing );
			while ( line( f, k ) > s ) k --;
			while ( line( f, k + 1 ) <= s ) k ++;
			return k;

		},
		centre( i, j, out ) {

			const p = 0.5 * ( line( 0, i ) + line( 0, i + 1 ) ), q = 0.5 * ( line( 1, j ) + line( 1, j + 1 ) );
			cracks.step( p, q, tmp );
			let x = tmp[ 0 ], z = tmp[ 1 ];
			// the bend is gentle: three rounds of putting it back leave millimetres
			for ( let r = 0; r < 3; r ++ ) {

				cracks.across( x, z, tmp );
				cracks.step( p - tmp[ 0 ], q - tmp[ 1 ], tmp );
				x += tmp[ 0 ];
				z += tmp[ 1 ];

			}
			out[ 0 ] = x;
			out[ 1 ] = z;

		},
		// a few lines are open for a stretch, the others are hairlines
		open( f, k, along ) {

			const master = hash( k, f, 9, seed ) < n.open ? 1 : 0.06;
			return master * ramp( - 0.35, 0.05, noise( along / 14, k * 3.7 + f * 0.5, seed + 61 ) );

		},
		eased( x, z, width ) {

			// seen from afar a cracked rock is one that wears faster; seen closely, the cracks do
			if ( width > n.spacing ) return 1 + 0.12 * n.pull;
			cracks.across( x, z, s );
			const i = cracks.index( 0, s[ 0 ] ), j = cracks.index( 1, s[ 1 ] ), half = 0.75 * width;
			let most = 0;
			if ( s[ 0 ] - cracks.line( 0, i ) < half ) most = cracks.open( 0, i, j );
			if ( cracks.line( 0, i + 1 ) - s[ 0 ] < half ) most = Math.max( most, cracks.open( 0, i + 1, j ) );
			if ( s[ 1 ] - cracks.line( 1, j ) < half ) most = Math.max( most, cracks.open( 1, j, i ) );
			if ( cracks.line( 1, j + 1 ) - s[ 1 ] < half ) most = Math.max( most, cracks.open( 1, j + 1, i ) );
			return 1 + n.pull * most;

		},
	};
	return cracks;

}

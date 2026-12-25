// A rock made from numbers: how it wears, how it stands, and the planes it breaks along.
//
// A new kind of rock is a new set of numbers, not new code.
import type { Cracks, Rock } from './types.ts';
import { clamp, hash, layered, mix, noise, ramp } from './maths.ts';

export interface RockNumbers {
	/** how readily water cuts it: 1 for common rock */
	wear: number;
	/** the free wall it holds, metres */
	stands: number;
	/** the slope it rests at, rise over run */
	rests: number;
	/** the share of its rubble that is carried off, 0 to 1 */
	clears: number;
	/** beds lying level or tilted: thickness in metres, how much they differ ( 0 to 1 ), rise per metre along x and z */
	beds: { thick: number; differ: number; tilt: [ number, number ] };
	/** two families of upright cracks: metres between them, the directions across them, the share that lie open, how much water prefers them */
	cracks?: { spacing: number; across: [ [ number, number ], [ number, number ] ]; open: number; pull: number };
}

export function rockFrom( n: RockNumbers, seed: number ): Rock {

	const { beds } = n;
	const layer = ( x: number, y: number, z: number ): number => y - x * beds.tilt[ 0 ] - z * beds.tilt[ 1 ];
	const line = ( k: number ): number => ( k + 0.7 * ( hash( k, 7, 1, seed ) - 0.5 ) ) * beds.thick;
	const bedIndex = ( y: number ): number => {

		let k = Math.floor( y / beds.thick );
		while ( line( k ) > y ) k --;
		while ( line( k + 1 ) <= y ) k ++;
		return k;

	};
	const bedHardness = ( k: number ): number => hash( k, 3, 2, seed );
	// thick groups of beds differ as well as single ones, which gives walls their large steps
	const hardness = ( x: number, y: number, z: number, width: number ): number => {

		const l = layer( x, y, z ), broad = 0.5 + 0.7 * noise( l / ( beds.thick * 9 ), 0.5, seed + 21 );
		return width > beds.thick * 2 ? broad : 0.5 * broad + 0.5 * bedHardness( bedIndex( l ) );

	};
	const cracks = n.cracks ? cracksFrom( n.cracks, seed ) : null;
	const s = new Float64Array( 2 );

	return {
		wear( x, y, z, width ) {

			const own = n.wear * ( 1 + beds.differ * ( 1 - 2 * hardness( x, y, z, width ) ) ) * ( 1 + 0.6 * layered( x, z, 700, 4, seed + 31, width ) );
			if ( ! cracks || ! n.cracks ) return own;
			// seen from afar a cracked rock is one that wears faster; seen closely, the cracks do
			if ( width > n.cracks.spacing ) return own * ( 1 + 0.12 * n.cracks.pull );
			cracks.across( x, z, s );
			const i = cracks.index( 0, s[ 0 ] ), j = cracks.index( 1, s[ 1 ] ), half = 0.75 * width;
			let most = 0;
			if ( s[ 0 ] - cracks.line( 0, i ) < half ) most = cracks.open( 0, i, j );
			if ( cracks.line( 0, i + 1 ) - s[ 0 ] < half ) most = Math.max( most, cracks.open( 0, i + 1, j ) );
			if ( s[ 1 ] - cracks.line( 1, j ) < half ) most = Math.max( most, cracks.open( 1, j, i ) );
			if ( cracks.line( 1, j + 1 ) - s[ 1 ] < half ) most = Math.max( most, cracks.open( 1, j + 1, i ) );
			return own * ( 1 + n.cracks.pull * most );

		},
		stands: ( x, y, z, width ) => n.stands * mix( 0.6, 1.4, clamp( hardness( x, y, z, width ), 0, 1 ) ),
		rests: ( x, y, z, width ) => n.rests * ( 1 + 0.5 * beds.differ * ( 2 * clamp( hardness( x, y, z, width ), 0, 1 ) - 1 ) ) * ( 1 + 0.3 * layered( x, z, 260, 4, seed + 41, width ) ),
		clears: n.clears,
		cracks,
		bed: ( y ) => line( bedIndex( y ) ),
		bedIndex,
		bedHardness,
	};

}

function cracksFrom( n: NonNullable<RockNumbers[ 'cracks' ]>, seed: number ): Cracks {

	const [ a, b ] = n.across, det = a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ];
	// the lines wander a little, so that no wall is ruled
	const bend = ( x: number, z: number, f: number ): number => 0.9 * n.spacing * layered( x, z, 170, 2, seed + 51 + f );
	const line = ( f: 0 | 1, k: number ): number => ( k + 0.42 * ( hash( k, f, 5, seed ) - 0.5 ) ) * n.spacing;
	const tmp = new Float64Array( 2 );
	const cracks: Cracks = {
		spacing: n.spacing,
		across( x, z, out ) {

			out[ 0 ] = x * a[ 0 ] + z * a[ 1 ] + bend( x, z, 0 );
			out[ 1 ] = x * b[ 0 ] + z * b[ 1 ] + bend( x, z, 1 );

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
			let x = ( p * b[ 1 ] - q * a[ 1 ] ) / det, z = ( q * a[ 0 ] - p * b[ 0 ] ) / det;
			// the bend is gentle: three rounds of putting it back leave millimetres
			for ( let r = 0; r < 3; r ++ ) {

				cracks.across( x, z, tmp );
				const e = p - tmp[ 0 ], g = q - tmp[ 1 ];
				x += ( e * b[ 1 ] - g * a[ 1 ] ) / det;
				z += ( g * a[ 0 ] - e * b[ 0 ] ) / det;

			}
			out[ 0 ] = x;
			out[ 1 ] = z;

		},
		// a few lines are open for a stretch, the others are hairlines
		open( f, k, along ) {

			const master = hash( k, f, 9, seed ) < n.open ? 1 : 0.06;
			return master * ramp( - 0.35, 0.05, noise( along / 14, k * 3.7 + f * 0.5, seed + 61 ) );

		},
	};
	return cracks;

}

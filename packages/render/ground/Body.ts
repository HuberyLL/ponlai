// The bodies rock is weathering back to, from a few numbers each: how far outside one a point lies.
import { noise3, smax } from '../util/noise.ts';
import { type Body, type Triple, chance } from './Mass.ts';

/** Slow rises and falls: a length and a height, metres. */
export type Roll = readonly ( readonly [ number, number ] )[];

export function roll( n: Roll, x: number, z: number, s: number ): number {

	let y = 0;
	for ( const [ length, height ] of n ) y += height * noise3( x / length + s, s * 0.31, z / length - s );
	return y;

}

export interface Shelf {
	kind: 'shelf';
	/** the top's height at the edge; how much it rises inland for each metre there, and the distance over
	 * which it levels out; its rolling */
	height: number;
	rise: readonly [ number, number ];
	roll: Roll;
	/** the edge's line runs along x at z = 0; how it winds */
	edge: Roll;
	/** how far the face leans back for each metre of height */
	lean: number;
	/** the radius of the turn from the top to the face, metres */
	brow: number;
}

export interface Stone {
	kind: 'stone';
	/** half its length, its height and its breadth, metres, and how much one stone differs from the next in them */
	half: Triple;
	differ: number;
	/** how many flat faces it was broken to, and how unevenly far out they lie: 0 all as far as an egg's side */
	faces: number;
	uneven: number;
	/** the radius of the turn from one face to the next, as a share of its height */
	round: number;
	/** where its middle stands, metres; 0 without it */
	at?: Triple;
}

export interface Stack {
	kind: 'stack';
	/** its height and half its width along x and z at the foot, metres; its axis stands at x = z = 0, the sea at y = 0 */
	height: number;
	half: readonly [ number, number ];
	/** how many great faces go round it, how unevenly far out they stand, and how far each leans in at most by the top,
	 * as shares of its half width */
	faces: number;
	uneven: number;
	lean: number;
	/** the radius of the turn from one great face to the next, and from the faces to the top, metres */
	round: number;
	brow: number;
	/** the top's rolling, and that of the faces */
	roll: Roll;
	face: Roll;
	/** how deep the waves have cut in at the foot, how high up they do, and over which height, metres */
	notch: readonly [ number, number, number ];
}

export type BodyNumbers = Shelf | Stone | Stack;

/** Half a stone's length, height and breadth, metres, for one of its kind. */
export function halfOf( n: Stone, seed: number ): [ number, number, number ] {

	const f = ( k: number ): number => n.half[ k ] * ( 1 + n.differ * ( chance( seed, 150 + k ) * 2 - 1 ) );
	return [ f( 0 ), f( 1 ), f( 2 ) ];

}

function stone( n: Stone, seed: number ): Body {

	const half = halfOf( n, seed ), planes: number[] = [], k = n.round * half[ 1 ], least = Math.min( ...half ), [ mx, my, mz ] = n.at ?? [ 0, 0, 0 ];
	for ( let i = 0; i < n.faces; i ++ ) {

		// (even over the round, each then turned a little by chance)
		const h = 1 - 2 * ( i + 0.5 ) / n.faces, a = i * 2.39996 + chance( seed, 160 + i ) * 1.1 + chance( seed, 159 ) * 6.283, r = Math.sqrt( 1 - h * h );
		let x = r * Math.cos( a ), y = Math.min( 1, Math.max( - 1, h + 0.35 * ( chance( seed, 190 + i ) - 0.5 ) ) ), z = r * Math.sin( a );
		const l = Math.hypot( x, y, z );
		x /= l;
		y /= l;
		z /= l;
		planes.push( x, y, z, Math.hypot( x * half[ 0 ], y * half[ 1 ], z * half[ 2 ] ) * ( 1 - n.uneven * chance( seed, 220 + i ) ) );

	}
	return ( x, y, z ) => {

		let out = - Infinity;
		for ( let i = 0; i < planes.length; i += 4 ) {

			const d = planes[ i ] * ( x - mx ) + planes[ i + 1 ] * ( y - my ) + planes[ i + 2 ] * ( z - mz ) - planes[ i + 3 ];
			out = i === 0 ? d : smax( out, d, k );

		}
		// (few faces may leave a side open: it ends there all the same)
		return smax( out, ( Math.hypot( ( x - mx ) / half[ 0 ], ( y - my ) / half[ 1 ], ( z - mz ) / half[ 2 ] ) - 1.18 ) * least, 0.3 * k );

	};

}

function stack( n: Stack, seed: number ): Body {

	const planes: number[] = [], s = chance( seed, 7 ) * 100, turn = chance( seed, 8 ) * 6.283;
	for ( let i = 0; i < n.faces; i ++ ) {

		const a = turn + ( i + 0.6 * ( chance( seed, 40 + i ) - 0.5 ) ) / n.faces * 6.283, x = Math.cos( a ), z = Math.sin( a );
		planes.push( x, z, Math.hypot( x * n.half[ 0 ], z * n.half[ 1 ] ) * ( 1 - n.uneven * chance( seed, 60 + i ) ), n.lean * chance( seed, 80 + i ) * n.half[ 0 ] / n.height );

	}
	return ( x, y, z ) => {

		let out = - Infinity;
		for ( let i = 0; i < planes.length; i += 4 ) {

			const d = planes[ i ] * x + planes[ i + 1 ] * z - planes[ i + 2 ] + planes[ i + 3 ] * Math.max( 0, y );
			out = i === 0 ? d : smax( out, d, n.round );

		}
		for ( const [ length, far ] of n.face ) out += far * noise3( x / length + s, y / length * 0.45, z / length - s );
		if ( n.notch[ 0 ] > 0 ) out += n.notch[ 0 ] * Math.exp( - ( ( ( y - n.notch[ 1 ] ) / n.notch[ 2 ] ) ** 2 ) );
		return smax( y - n.height - roll( n.roll, x, z, s + 9 ), out, n.brow );

	};

}

export function bodyOf( n: BodyNumbers, seed: number ): Body {

	if ( n.kind === 'stone' ) return stone( n, seed );
	if ( n.kind === 'stack' ) return stack( n, seed );
	const s = chance( seed, 7 ) * 100;
	return ( x, y, z ) => {

		const edge = roll( n.edge, x, 0, s ), inland = edge - z;
		const top = y - n.height - n.rise[ 0 ] * ( inland > 0 ? n.rise[ 1 ] * ( 1 - Math.exp( - inland / n.rise[ 1 ] ) ) : inland ) - roll( n.roll, x, z, s + 9 );
		return smax( top, - inland + n.lean * y, n.brow );

	};

}

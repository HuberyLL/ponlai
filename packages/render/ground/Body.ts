// The bodies rock is weathering back to, from a few numbers each: how far outside one a point lies.
import { noise3, smax } from '../util/noise.ts';
import { type Body, chance } from './Mass.ts';

/** Slow rises and falls: a length and a height, metres. */
export type Roll = readonly ( readonly [ number, number ] )[];

function roll( n: Roll, x: number, z: number, s: number ): number {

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

export type BodyNumbers = Shelf;

export function bodyOf( n: BodyNumbers, seed: number ): Body {

	const s = chance( seed, 7 ) * 100;
	return ( x, y, z ) => {

		const edge = roll( n.edge, x, 0, s ), inland = edge - z;
		const top = y - n.height - n.rise[ 0 ] * ( inland > 0 ? n.rise[ 1 ] * ( 1 - Math.exp( - inland / n.rise[ 1 ] ) ) : inland ) - roll( n.roll, x, z, s + 9 );
		return smax( top, - inland + n.lean * y, n.brow );

	};

}

// What the land throws back of a short, sharp sound: two rooms that are mixed as the land asks for them. `near`: trunks and walls close by, many soft
// ones soon after one another. `far`: the sides of a valley, which answer late, long and dull.
import { chance } from './chance.ts';

/** how long it is, when the first of it comes and when most of it, how long until a thousandth of its loudness is left, seconds, and above which pitch it is gone at first and at last, hertz */
const KINDS = {
	near: { long: 0.9, first: 0.006, most: 0.03, dies: 0.7, high: [ 6000, 1500 ] },
	far: { long: 3.6, first: 0.16, most: 0.5, dies: 3, high: [ 2600, 500 ] },
} as const;

/** Two tracks, for the left ear and the right, that throw back just as much as they are given. */
export function echo( kind: keyof typeof KINDS, rate: number ): Float32Array<ArrayBuffer>[] {

	const { long, first, most, dies, high } = KINDS[ kind ];
	return [ 11, 23 ].map( ( seed ) => {

		const next = chance( seed ), many = Math.round( long * rate ), out = new Float32Array( many );
		let low = 0, sum = 0;
		for ( let i = Math.round( first * rate ); i < many; i ++ ) {

			const t = i / rate, top = high[ 0 ] * ( high[ 1 ] / high[ 0 ] ) ** ( t / long ), comes = Math.min( 1, ( t - first ) / ( most - first ) );
			low += ( next() * 2 - 1 - low ) * ( 1 - Math.exp( - 2 * Math.PI * top / rate ) );
			out[ i ] = low * comes * comes * 10 ** ( - 3 * t / dies );
			sum += out[ i ] ** 2;

		}
		return out.map( ( v ) => v / Math.sqrt( sum ) );

	} );

}

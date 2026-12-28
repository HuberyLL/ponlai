// A book from before there was paper: thirty slips of bamboo, a foot long and as wide as a finger, tied side by side with
// two cords and written on one by one. It is rolled up from its end, and its first eleven slips lie open.
import { type HeldItem as Item, type MadeVec as Vec, column } from '../../../../packages/render/making.ts';
import { DRAWN, DYES, FLAT, silkCord, splitBamboo } from '../Looks.ts';

const LONG = 0.235, WIDE = 0.0098, THICK = 0.0024, EVERY = 0.0106, FLATLY = 11, COUNT = 30, R = 0.0128;
/** where each slip lies, seen from the end of the slips: along the table, up, and how far it is turned. The open ones lie flat, the others go up and round one another */
const PLACES = ( () => {

	const out: Array<readonly [ number, number, number ]> = Array.from( { length: FLATLY }, ( _, k ) => [ EVERY * k, 0, 0 ] );
	// (from the outside of the roll inward: each turn as much nearer to the middle as a slip and its cords are thick)
	const turns = COUNT - FLATLY, step = 0.0044;
	let a = - Math.PI / 2, r = R + step * 1.85;
	const x0 = EVERY * ( FLATLY - 0.35 ), y0 = r - 0.0002;
	for ( let k = 0; k < turns; k ++ ) { const b = a + 0.5 * EVERY / r; out.push( [ x0 + r * Math.cos( b ), y0 + r * Math.sin( b ), b + Math.PI / 2 ] ); a += EVERY / r; r -= step * EVERY / r / 2 / Math.PI; }
	return out;

} )();
/** the face it is written on looks up, and in the roll inward */
const slip = ( k: number ): { line: readonly Vec[]; out: Vec } => { const [ z, y, a ] = PLACES[ k ]; return { line: [ [ - LONG / 2, y, z ], [ LONG / 2, y, z ] ], out: [ 0, Math.cos( a ), - Math.sin( a ) ] }; };
/** a cord that goes over one slip and under the next; `way`: which of the two it is */
const tied = ( x: number, way: 1 | - 1 ): Vec[] => [ ...PLACES.flatMap( ( [ z, y, a ], k ): Vec[] => { const off = ( k % 2 ? 1 : - 1 ) * way * ( THICK / 2 + 0.00075 ); return [ [ x, y + off * Math.cos( a ), z - off * Math.sin( a ) ] ]; } ) ];
const BAMBOO = splitBamboo( WIDE, THICK, { fine: 0.0014, along: 0.02 } ), CORD = silkCord( DYES.crimson, 0.0013, { fine: 0.0015 } ), TIES = [ - 0.074, 0.074 ];

export const slipBook: Item = {
	pieces: {
		...Object.fromEntries( PLACES.map( ( _, k ) => [ `slip${ k }`, { by: 'laying', old: 0.4, of: BAMBOO, ...slip( k ) } ] ) ) as Item[ 'pieces' ],
		...Object.fromEntries( Array.from( { length: FLATLY + 2 }, ( _, k ) => [ `writing${ k }`, { by: 'tracing', of: { ...DRAWN.ink, fine: 0.0006, ragged: 0.12 }, on: `slip${ k }`, strokes: column( Array.from( { length: k === FLATLY - 1 ? 13 : 24 }, ( _, i ) => 700 + 29 * k + i ), { size: [ 0.0072, 0.0074 ], weight: 0.046, look: FLAT }, 0.0092 ) } ] ) ) as Item[ 'pieces' ],
		...Object.fromEntries( TIES.flatMap( ( x, i ) => ( [ 1, - 1 ] as const ).map( ( way ) => [ `cord${ i }${ way > 0 ? 'a' : 'b' }`, { by: 'laying', of: CORD, line: tied( x, way ) } ] ) ) ) as Item[ 'pieces' ],
		ends: { by: 'laying', of: CORD, line: [ [ TIES[ 0 ], 0.0008, - 0.001 ], [ TIES[ 0 ] + 0.002, 0.0012, - 0.007 ], [ TIES[ 0 ] + 0.012, - 0.0006, - 0.022 ], [ TIES[ 0 ] + 0.034, - 0.0006, - 0.03 ], [ TIES[ 0 ] + 0.056, - 0.0006, - 0.024 ] ] },
	},
	grips: { roll: { from: [ - 0.03, PLACES[ COUNT - 1 ][ 1 ], PLACES[ COUNT - 1 ][ 0 ] ], to: [ 0.03, PLACES[ COUNT - 1 ][ 1 ], PLACES[ COUNT - 1 ][ 0 ] ], palm: [ 0, 1, 0 ] } },
};

// Boards with writing on them: block letters as a painter of signs sets them out with a rule, each a few straight
// strokes of one breadth with a foot across their ends.
import type { Carved, Point, DrawnStroke as Stroke } from '../../../../packages/render/building.ts';
import type { CoatedTimber } from '../Laying.ts';

/** Each on a field 0.7 wide and 1 high: its strokes, from point to point. */
const LETTERS: Readonly<Record<string, ReadonlyArray<ReadonlyArray<Point>>>> = {
	A: [ [ [ 0.04, 0 ], [ 0.35, 1 ], [ 0.66, 0 ] ], [ [ 0.16, 0.34 ], [ 0.54, 0.34 ] ] ], B: [ [ [ 0.1, 0 ], [ 0.1, 1 ], [ 0.46, 1 ], [ 0.58, 0.88 ], [ 0.58, 0.64 ], [ 0.46, 0.53 ], [ 0.1, 0.53 ] ], [ [ 0.46, 0.53 ], [ 0.62, 0.4 ], [ 0.62, 0.13 ], [ 0.48, 0 ], [ 0.1, 0 ] ] ], C: [ [ [ 0.62, 0.78 ], [ 0.5, 1 ], [ 0.22, 1 ], [ 0.08, 0.82 ], [ 0.08, 0.18 ], [ 0.22, 0 ], [ 0.5, 0 ], [ 0.62, 0.22 ] ] ], D: [ [ [ 0.1, 0 ], [ 0.1, 1 ], [ 0.42, 1 ], [ 0.62, 0.8 ], [ 0.62, 0.2 ], [ 0.42, 0 ], [ 0.1, 0 ] ] ],
	E: [ [ [ 0.62, 1 ], [ 0.1, 1 ], [ 0.1, 0 ], [ 0.62, 0 ] ], [ [ 0.1, 0.52 ], [ 0.5, 0.52 ] ] ], F: [ [ [ 0.62, 1 ], [ 0.1, 1 ], [ 0.1, 0 ] ], [ [ 0.1, 0.52 ], [ 0.5, 0.52 ] ] ], G: [ [ [ 0.62, 0.8 ], [ 0.5, 1 ], [ 0.22, 1 ], [ 0.08, 0.82 ], [ 0.08, 0.18 ], [ 0.22, 0 ], [ 0.5, 0 ], [ 0.62, 0.18 ], [ 0.62, 0.46 ], [ 0.38, 0.46 ] ] ], H: [ [ [ 0.1, 0 ], [ 0.1, 1 ] ], [ [ 0.6, 0 ], [ 0.6, 1 ] ], [ [ 0.1, 0.52 ], [ 0.6, 0.52 ] ] ], I: [ [ [ 0.35, 0 ], [ 0.35, 1 ] ] ],
	J: [ [ [ 0.56, 1 ], [ 0.56, 0.2 ], [ 0.42, 0 ], [ 0.2, 0 ], [ 0.07, 0.2 ] ] ], P: [ [ [ 0.1, 0 ], [ 0.1, 1 ], [ 0.46, 1 ], [ 0.6, 0.86 ], [ 0.6, 0.6 ], [ 0.46, 0.46 ], [ 0.1, 0.46 ] ] ], Q: [ [ [ 0.22, 0 ], [ 0.08, 0.18 ], [ 0.08, 0.82 ], [ 0.22, 1 ], [ 0.48, 1 ], [ 0.62, 0.82 ], [ 0.62, 0.18 ], [ 0.48, 0 ], [ 0.22, 0 ] ], [ [ 0.4, 0.26 ], [ 0.66, - 0.06 ] ] ], U: [ [ [ 0.08, 1 ], [ 0.08, 0.18 ], [ 0.22, 0 ], [ 0.48, 0 ], [ 0.62, 0.18 ], [ 0.62, 1 ] ] ], W: [ [ [ 0.02, 1 ], [ 0.18, 0 ], [ 0.35, 0.66 ], [ 0.52, 0 ], [ 0.68, 1 ] ] ], X: [ [ [ 0.06, 0 ], [ 0.64, 1 ] ], [ [ 0.06, 1 ], [ 0.64, 0 ] ] ], Z: [ [ [ 0.08, 1 ], [ 0.62, 1 ], [ 0.08, 0 ], [ 0.62, 0 ] ] ],
	K: [ [ [ 0.1, 0 ], [ 0.1, 1 ] ], [ [ 0.62, 1 ], [ 0.1, 0.42 ] ], [ [ 0.26, 0.6 ], [ 0.64, 0 ] ] ], L: [ [ [ 0.1, 1 ], [ 0.1, 0 ], [ 0.62, 0 ] ] ], M: [ [ [ 0.06, 0 ], [ 0.06, 1 ], [ 0.35, 0.36 ], [ 0.64, 1 ], [ 0.64, 0 ] ] ], N: [ [ [ 0.1, 0 ], [ 0.1, 1 ], [ 0.6, 0 ], [ 0.6, 1 ] ] ], O: [ [ [ 0.22, 0 ], [ 0.08, 0.18 ], [ 0.08, 0.82 ], [ 0.22, 1 ], [ 0.48, 1 ], [ 0.62, 0.82 ], [ 0.62, 0.18 ], [ 0.48, 0 ], [ 0.22, 0 ] ] ],
	R: [ [ [ 0.1, 0 ], [ 0.1, 1 ], [ 0.46, 1 ], [ 0.6, 0.86 ], [ 0.6, 0.62 ], [ 0.46, 0.48 ], [ 0.1, 0.48 ] ], [ [ 0.38, 0.48 ], [ 0.64, 0 ] ] ], S: [ [ [ 0.6, 0.82 ], [ 0.48, 1 ], [ 0.2, 1 ], [ 0.08, 0.84 ], [ 0.08, 0.64 ], [ 0.2, 0.53 ], [ 0.48, 0.47 ], [ 0.62, 0.35 ], [ 0.62, 0.16 ], [ 0.48, 0 ], [ 0.2, 0 ], [ 0.07, 0.18 ] ] ], T: [ [ [ 0.04, 1 ], [ 0.66, 1 ] ], [ [ 0.35, 1 ], [ 0.35, 0 ] ] ], V: [ [ [ 0.04, 1 ], [ 0.35, 0 ], [ 0.66, 1 ] ] ], Y: [ [ [ 0.04, 1 ], [ 0.35, 0.48 ], [ 0.66, 1 ] ], [ [ 0.35, 0.48 ], [ 0.35, 0 ] ] ], '&': [ [ [ 0.64, 0 ], [ 0.18, 0.74 ], [ 0.2, 0.94 ], [ 0.34, 1 ], [ 0.46, 0.9 ], [ 0.44, 0.74 ], [ 0.1, 0.32 ], [ 0.1, 0.12 ], [ 0.24, 0 ], [ 0.4, 0.04 ], [ 0.62, 0.4 ] ] ],
};

/** How long a line of writing is, in heights. */
const longOf = ( text: string ) => 0.82 * text.length;
/** A board as high as said, as long as what is on it wants, a rim round it, the writing raised by the thickness of its paint. `ground`, `ink`: their colours. */
export function lettered( board: CoatedTimber | Omit<Carved, 'form'>, text: string, high: number, ground: readonly [ number, number, number ], ink: readonly [ number, number, number ], long = longOf( text ) * 0.56 * high + 0.5 * high ): { of: Carved; high: number; long: number } {

	const tall = 0.56 * high, x0 = - longOf( text ) * tall / 2 + 0.06 * tall, of: Stroke[] = [], ink_ = [ [ 1, 1 ] ] as const, put = ( line: readonly Point[], wide: number ) => of.push( { line, straight: true, wide, high: 0.0012, swell: 'flat', over: 0.001, paint: ink_ } );
	// (a sign is never drawn with a letter left out)
	for ( const c of text ) if ( c !== ' ' && ! LETTERS[ c ] ) throw new Error( `no strokes for "${ c }" of "${ text }"` );
	[ ...text ].forEach( ( c, k ) => { for ( const line of LETTERS[ c ] ?? [] ) put( line.map( ( [ x, y ] ): Point => [ x0 + ( 0.82 * k + x ) * tall, high / 2 - tall / 2 + y * tall ] ), 0.062 * tall ); } );
	for ( const e of [ - 1, 1 ] ) { put( [ [ - long / 2 + 0.07 * high, high / 2 + e * 0.42 * high ], [ long / 2 - 0.07 * high, high / 2 + e * 0.42 * high ] ], 0.014 * high ); put( [ [ e * ( long / 2 - 0.07 * high ), 0.08 * high ], [ e * ( long / 2 - 0.07 * high ), 0.92 * high ] ], 0.014 * high ); }
	const look = board as Omit<Carved, 'form'>;
	return { high, long, of: { ...look, fine: 0.004, form: { kind: 'sawn', straight: true, thick: 0.03, line: [ [ - long / 2, 0 ], [ long / 2, 0 ], [ long / 2, high ], [ - long / 2, high ] ] }, carved: [ { on: 'front', of, ground: 0, paints: [ { colour: ground }, { colour: ink } ] } ] } };

}

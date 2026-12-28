// A straight sword of bronze that goes where its owner's mind sends it, 57 cm long, made as the best were before there
// was steel: a blade like a drawn out leaf with a ridge down its middle and a net of dark lozenges all over it, a guard
// like a pair of horns with a beast's face on either side, a grip with two raised rings, bound with silk between them, and
// a round pommel whose end is turned in rings as fine as threads. Eight signs in gold stand under the guard, and one
// thin line shines along the ridge.
import type { DrawnStroke as Stroke, HeldItem as Item, MadeVec as Vec, Point } from '../../../../packages/render/making.ts';
import { hooks, laid, mask, sealOf } from '../../../../packages/render/making.ts';
import { sharp } from '../../buildings/Making.ts';
import { jade } from '../../buildings/cultivation/Looks.ts';
import { DRAWN, DYES, FLAT, HANDLED_BRONZE, braid, litLine, silkCord, tassel } from '../Looks.ts';

const LONG = 0.462, THICK = 0.0088, UP = Math.PI / 2;
/** half its breadth from the guard to the point: full, drawn in a little, full again, and then quickly to the point */
const SIDE: Point[] = [ [ - 0.006, 0.0228 ], [ 0, 0.0228 ], [ 0.12, 0.022 ], [ 0.24, 0.0203 ], [ 0.32, 0.0198 ], [ 0.375, 0.0177 ], [ 0.418, 0.0123 ], [ 0.447, 0.0052 ] ], LOWER = SIDE.map( ( [ x, y ] ): Point => [ x, - y ] );
const half = ( x: number ): number => { const k = Math.max( 1, SIDE.findIndex( ( p ) => p[ 0 ] > x ) ), [ a, b ] = [ SIDE[ k - 1 ], SIDE[ k ] ?? [ LONG, 0 ] ]; return a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * Math.min( 1, Math.max( 0, ( x - a[ 0 ] ) / ( b[ 0 ] - a[ 0 ] ) ) ); };
/** the net: lines that go aslant from edge to edge, every one with a thinner one beside it */
const NET: Stroke[] = Array.from( { length: 29 }, ( _, k ) => 0.004 + 0.0142 * k ).flatMap( ( x ) => [ 0, 0.0021 ].flatMap( ( more, e ) => [ 1, - 1 ].map( ( s ): Stroke => { const a = half( x + 0.03 ) - 0.0042, from = x + more; return { ...FLAT, line: [ [ from, - s * a ], [ from + 1.3 * a, 0 ], [ from + 2.6 * a, s * a ] ], straight: true, wide: e ? 0.00022 : 0.00046 }; } ) ) ).filter( ( s ) => s.line[ 2 ][ 0 ] < 0.436 );
const SIGNS = [ 0, 1 ].flatMap( ( c ) => [ 0, 1, 2, 3 ].flatMap( ( r ) => laid( sealOf( 210 + 4 * c + r, { size: [ 0.0092, 0.0148 ], wide: 0.00052, look: FLAT } ), { at: [ 0.0072 * ( 1 - 2 * c ), - 0.0185 * r ] } ) ) );
/** both its faces, from where a drawing is thrown on them; the drawing's top toward the point */
const both = ( x: number ) => [ 1, - 1 ].map( ( s ) => ( { at: [ x, 0, s * 0.02 ] as Vec, turn: ( s > 0 ? [ 0, 0, - UP ] : [ 0, Math.PI, - UP ] ) as Vec } ) ), along = [ 1, - 1 ].map( ( s ) => ( { at: [ 0, 0, s * 0.02 ] as Vec, turn: ( s > 0 ? [ 0, 0, 0 ] : [ Math.PI, 0, 0 ] ) as Vec } ) );
const HORN: Point[] = [ ...sharp( [ - 0.0122, 0 ] ), [ - 0.0122, 0.012 ], [ - 0.011, 0.0205 ], ...sharp( [ - 0.0072, 0.0286 ], [ 0.0012, 0.0286 ] ), [ 0.0016, 0.02 ], [ 0.0032, 0.0105 ], ...sharp( [ 0.0078, 0 ] ) ];
const FACE = mask( { wide: 0.051, high: 0.0112, up: 0.00055, line: 0.00026 } );
/** its grip and pommel in one line, the end of it turned in rings */
const RINGS: Point[] = [ 0.0028, 0.0052, 0.0076, 0.01, 0.0124, 0.0148 ].flatMap( ( r ) => [ [ - 0.1112, r - 0.0007 ], [ - 0.1122, r ], [ - 0.1112, r + 0.0007 ] ] as Point[] );
const hoop = ( x: number ): Point[] => [ ...sharp( [ x - 0.0042, 0.0084 ], [ x - 0.0042, 0.0118 ] ), [ x - 0.002, 0.0126 ], [ x, 0.0117 ], [ x + 0.002, 0.0126 ], ...sharp( [ x + 0.0042, 0.0118 ], [ x + 0.0042, 0.0084 ] ) ];
const GRIP: Point[] = [ [ - 0.1112, 0 ], ...RINGS, ...sharp( [ - 0.1112, 0.0166 ], [ - 0.1126, 0.0178 ], [ - 0.1126, 0.0206 ] ), [ - 0.1112, 0.0212 ], ...sharp( [ - 0.1096, 0.0208 ] ), [ - 0.1065, 0.0145 ], [ - 0.1015, 0.0102 ], [ - 0.095, 0.0086 ], ...hoop( - 0.072 ), ...hoop( - 0.041 ), [ - 0.02, 0.0084 ], [ - 0.008, 0.0088 ], [ - 0.008, 0 ] ];
const BRAID = braid( DYES.pine, 0.0042, 0.0009 ), bound = ( from: number, to: number ): Item[ 'pieces' ][ string ] => ( { by: 'winding', of: BRAID, on: [ 'grip' ], round: { from: [ to, 0, 0 ], to: [ from, 0, 0 ], up: [ 0, - 1, 0 ], passes: [ { at: 0.0024, step: 0.0039, turns: Math.round( ( to - from - 0.004 ) / 0.0039 ) } ] } } );

export const swordOfBronze: Item = {
	pieces: {
		blade: { by: 'forming', of: { ...HANDLED_BRONZE, fine: 0.0009, edge: 0.0003, form: { kind: 'blade', line: [ ...sharp( LOWER[ 0 ] ), ...LOWER.slice( 1 ), ...sharp( [ LONG, 0 ] ), ...[ ...SIDE.slice( 1 ) ].reverse(), ...sharp( SIDE[ 0 ] ) ], thick: THICK, thins: 0.3, edge: { line: [ ...LOWER, [ LONG, 0 ], ...[ ...SIDE ].reverse() ], wide: 0.0215, as: 'flat', keen: 0.0004 } } } },
		grip: { by: 'forming', of: { ...HANDLED_BRONZE, fine: 0.00055, edge: 0.0003, form: { kind: 'turned', line: GRIP }, carved: [ { on: 'round', times: 5, of: [ - 0.072, - 0.041 ].flatMap( ( x ) => laid( hooks( { wide: 0.02, high: 0.0062, up: 0.0004, line: 0.00025 }, 1 ), { at: [ 0, x ] } ) ) } ] } },
		guard: { by: 'forming', of: { ...HANDLED_BRONZE, fine: 0.00042, edge: 0.0007, form: { kind: 'sawn', line: [ ...HORN, ...HORN.slice( 1, - 2 ).map( ( [ x, y ] ): Point => [ x, - y ] ).reverse() ], thick: 0.0222 }, carved: [ { on: 'front', of: laid( FACE, { turn: - UP, at: [ - 0.0048, 0 ] } ) }, { on: 'back', of: laid( FACE, { turn: UP, at: [ 0.0048, 0 ] } ) } ] } },
		net: { by: 'tracing', of: { surface: 'gilt', colours: [ [ 0.062, 0.05, 0.034 ] ], rough: 0.62, high: 0.00002, fine: 0.006 }, strokes: NET, onto: [ 'blade' ], times: along },
		signs: { by: 'tracing', of: { ...DRAWN.gold, fine: 0.0005, high: 0.00008 }, strokes: SIGNS, onto: [ 'blade' ], times: both( 0.092 ) },
		light: { by: 'tracing', of: { ...litLine( 'pale' ), high: 0.00009 }, strokes: [ { ...FLAT, line: [ [ 0.112, 0 ], [ 0.28, 0 ], [ 0.44, 0 ] ], wide: [ 0.0002, 0.0006, 0.00012 ] } ], onto: [ 'blade' ], times: along },
		first: bound( - 0.0365, - 0.0135 ), second: bound( - 0.0675, - 0.0455 ), third: bound( - 0.0945, - 0.0765 ),
		knot: { by: 'laying', of: silkCord( DYES.pine, 0.0017 ), line: Array.from( { length: 15 }, ( _, k ): Vec => { const a = k / 14 * 2 * Math.PI; return [ - 0.099, - 0.0104 * Math.cos( a ), 0.0104 * Math.sin( a ) ]; } ) },
		...tassel( 'tassel', { dye: DYES.pine, bead: jade( 'fat' ), thick: 0.0017, wide: 0.0062, cord: [ [ - 0.099, - 0.0104, 0 ], [ - 0.101, - 0.016, - 0.003 ], [ - 0.108, - 0.0235, - 0.006 ], [ - 0.121, - 0.029, - 0.0065 ] ], ends: [ [ - 0.142, - 0.0315, - 0.0065 ], [ - 0.17, - 0.029, - 0.0065 ], [ - 0.2, - 0.02, - 0.007 ] ] } ),
	},
	grips: { hand: { from: [ - 0.09, 0, 0 ], to: [ - 0.02, 0, 0 ], palm: [ 0, 1, 0 ], worn: 0.12, part: 'grip' } },
	down: [ 0, 0, - 1 ],
};

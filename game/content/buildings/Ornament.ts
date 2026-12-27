// Ornament that is laid on a front or stands on it: few motifs, each of a stone and a size, all made one way: limbs
// and turned pieces grown into one another. A scroll as large as a man beside a church's upper storey, the hanging
// of leaves under a window, a shell in a gable, a shield in a rolled frame, an urn or a figure on a parapet.
//
// Each is a piece ( Orders.ts, `PieceKit` ), its face to z, and stands wherever a skeleton has a place of its name
// ( `pieces`, render/building/plan/Ranged.ts ). They are seen from the street: a leaf is a swelling, not a leaf
// with veins.
import type { Form, Placed, Point, BuildingVec as Vec } from '../../../packages/render/building.ts';
import type { PieceKit, Stone } from './Orders.ts';

const T = Math.PI / 2, UPRIGHT: Vec = [ 0, 0, T ], FACING: Vec = [ 0, - T, 0 ];
/** Turned about the upright: its line goes up. */
const upright = ( line: readonly Point[], at: Vec = [ 0, 0, 0 ], more: Partial<Placed> = {} ): Placed => ( { form: { kind: 'turned', line: line.map( ( p ): Point => [ ...p ] ) }, at, turn: UPRIGHT, ...more } );
/** The same with corners where its line has them. */
const straight = ( line: readonly Point[] ): Placed => ( { form: { kind: 'turned', straight: true, line }, turn: UPRIGHT } );
/** Turned about the way out, from corner to corner of its line: a rosette, a boss. */
const facing = ( line: readonly Point[], at: Vec = [ 0, 0, 0 ], more: Partial<Placed> = {} ): Placed => ( { form: { kind: 'turned', straight: true, line: line.map( ( p ): Point => [ ...p ] ) }, at, turn: FACING, ...more } );
const ball = ( size: Vec, at: Vec, more: Partial<Placed> = {} ): Placed => ( { form: { kind: 'ball', size }, at, ...more } );
const limb = ( line: ReadonlyArray<readonly [ number, number, number, number ]>, more: Partial<Placed> = {} ): Placed => ( { form: { kind: 'limb', line }, ...more } );
export const piece = ( stone: Stone, of: readonly Placed[], { soft = 0.01, variants = 2, fine }: { soft?: number; variants?: number; fine?: number } = {} ): PieceKit => ( { as: 'piece', variants, of: { ...stone, ...fine ? { fine } : {}, form: { kind: 'joined', soft, of } satisfies Form } } );
/** A line that winds in: from the outside, `turns` times round, `way` 1 to the left. Its middle at 0. */
export const winding = ( r: number, turns: number, way: 1 | - 1, thick: number, z = 0, from = T, n = 14 ): Array<readonly [ number, number, number, number ]> => Array.from( { length: Math.round( n * turns ) + 1 }, ( _, k ) => { const t = k / Math.round( n * turns ), q = r * ( 1 - 0.8 * t ), a = from + way * 2 * Math.PI * turns * t; return [ q * Math.cos( a ), q * Math.sin( a ), z, thick * ( 1 - 0.45 * t ) ] as const; } );

/** The scroll beside a church's upper storey: it stands on its foot at 0, leans to the left upon what is there, `wide` along and `high` up, a great roll below and a small one above, the wall between them. `way`: - 1 for its counterpart. */
export const greatScroll = ( stone: Stone, wide: number, high: number, thick: number, way: 1 | - 1 = 1 ): PieceKit => {

	const R = 0.25 * Math.min( wide, high ), r = 0.55 * R, x = ( v: number ) => way * v, bend: Point[] = Array.from( { length: 11 }, ( _, k ): Point => { const a = k / 10 * T; return [ - wide / 2 + r + ( wide - R - r ) * ( 1 - Math.cos( a ) ), R * 1.6 + ( high - r * 1.6 - R * 1.6 ) * ( 1 - Math.sin( a ) ) ]; } ), plate: Point[] = [ [ - wide / 2, 0 ], [ wide / 2 - R, 0 ], ...[ ...bend ].reverse(), [ - wide / 2, high ] ];
	const rim = [ ...bend.map( ( [ a, b ] ) => [ x( a ), b, thick * 0.32, 0.11 * R ] as const ) ];
	// ( nothing is knocked off its edges: it stands high up, and a disc as large as a man has more of them than the tool that chips can hold )
	return piece( { ...stone, chips: undefined }, [
		{ form: { kind: 'sawn', straight: true, thick: 0.8 * thick, line: ( way > 0 ? plate : plate.map( ( [ a, b ] ): Point => [ - a, b ] ).reverse() ) } },
		facing( [ [ - thick / 2, 0 ], [ - thick / 2, R ], [ thick / 2, R ], [ thick / 2, 0 ] ], [ x( wide / 2 - R ), R, 0 ] ), facing( [ [ - thick / 2, 0 ], [ - thick / 2, r ], [ thick / 2, r ], [ thick / 2, 0 ] ], [ x( - wide / 2 + r ), high - r, 0 ] ), limb( rim ),
		...[ [ wide / 2 - R, R, 0.88 * R, 1 ], [ - wide / 2 + r, high - r, 0.86 * r, - 1 ] ].map( ( [ a, b, q, e ] ) => limb( winding( q, 2.1, ( e * way ) as 1 | - 1, 0.13 * q, thick * 0.52 ), { at: [ x( a ), b, 0 ] } ) ),
		...[ [ wide / 2 - R, R, 0.2 * R ], [ - wide / 2 + r, high - r, 0.22 * r ] ].map( ( [ a, b, q ] ) => ball( [ 2 * q, 2 * q, 1.6 * q ], [ x( a ), b, thick * 0.52 ] ) ),
	], { soft: 0.02 * R } );

};
/** A scroll like a snail's shell that rolls out from a wall behind it, on its foot at 0: its round `r`, with a tail that goes up the wall. Its back is a piece of its own: where it stands in the rain it is clad in metal, in ribs. */
export const snail = ( stone: Stone, back: Stone, r: number, thick: number ): readonly [ PieceKit, PieceKit ] => {

	const t = thick / 2, x = 0.25 * r, wall = - 1.25 * r, tail: Point[] = [ [ wall, 0 ], [ x, 0 ], [ x, 1.98 * r ], ...Array.from( { length: 7 }, ( _, k ): Point => { const a = k / 6 * T; return [ wall + 0.35 * r + ( x - wall - 0.35 * r ) * ( 1 - Math.sin( a ) ), 3.1 * r - 1.12 * r * Math.cos( a ) ]; } ), [ wall, 3.1 * r ] ];
	return [ piece( { ...stone, chips: undefined }, [ { form: { kind: 'sawn', straight: true, thick: 0.8 * thick, line: tail } }, facing( [ [ - t, 0 ], [ - t, r ], [ t, r ], [ t, 0 ] ], [ x, r, 0 ] ), ...[ - 1, 1 ].flatMap( ( e ) => [ limb( winding( 0.86 * r, 2.2, - 1, 0.12 * r, e * t ), { at: [ x, r, 0 ] } ), ball( [ 0.4 * r, 0.4 * r, 0.3 * r ], [ x, r, e * t ] ) ] ) ], { soft: 0.02 * r } ),
		piece( back, [ { form: { kind: 'turned', straight: true, line: [ [ - 0.86 * t, 0.9 * r ], [ - 0.86 * t, 1.03 * r ], [ - 0.4 * t, 1.09 * r ], [ 0.4 * t, 1.09 * r ], [ 0.86 * t, 1.03 * r ], [ 0.86 * t, 0.9 * r ] ], hollow: true, ribs: { count: 26, deep: 0.05 * r } }, at: [ x, r, 0 ], turn: FACING } ], { soft: 0.01 * r } ) ];

};
/** Leaves and fruit tied in a hanging bundle, its two ends at 0. */
export const garland = ( stone: Stone, wide: number, sag = 0.32 * wide, r = 0.085 * wide ): PieceKit => {

	const at = ( t: number ): Vec => [ ( t - 0.5 ) * wide, - 4 * sag * t * ( 1 - t ), 0.5 * r ], n = 15, of: Placed[] = [ limb( Array.from( { length: 9 }, ( _, k ) => { const t = k / 8, p = at( t ); return [ p[ 0 ], p[ 1 ], p[ 2 ], r * ( 0.45 + 0.5 * Math.sin( Math.PI * t ) ) ] as const; } ) ) ];
	for ( let k = 0; k < n; k ++ ) for ( const e of [ - 1, 0.1, 1 ] ) { const t = ( k + 0.5 + 0.2 * e ) / n, p = at( t ), q = r * ( 0.55 + 0.55 * Math.sin( Math.PI * t ) ), o = ( ( 7 * k + 3 * ( e + 1 ) ) % 5 ) / 5 - 0.4; of.push( ball( [ 1.05 * q, 0.75 * q, 0.7 * q ], [ p[ 0 ], p[ 1 ] + e * 0.75 * q, p[ 2 ] + q * ( e === 0.1 ? 0.85 : 0.4 ) ], { turn: [ 0, 0, o ] } ) ); }
	for ( const e of [ - 1, 1 ] ) of.push( ball( [ 1.3 * r, 1.3 * r, r ], [ e * wide / 2, 0, 0.4 * r ] ), limb( [ [ e * wide / 2, 0, 0.3 * r, 0.3 * r ], [ e * ( wide / 2 + 0.3 * r ), - 1.8 * r, 0.3 * r, 0.42 * r ], [ e * wide / 2, - 3.4 * r, 0.25 * r, 0.3 * r ], [ e * ( wide / 2 + 0.4 * r ), - 4.8 * r, 0.2 * r, 0.1 * r ] ] ) );
	return piece( stone, of, { soft: 0.12 * r } );

};
/** A scallop, its hinge below at 0. */
export const shell = ( stone: Stone, wide: number, deep = 0.18 * wide ): PieceKit => {

	const n = 9, of: Placed[] = [ ball( [ 0.86 * wide, 0.9 * wide, 1.1 * deep ], [ 0, 0.4 * wide, 0 ] ) ];
	for ( let k = 0; k < n; k ++ ) { const a = T + ( k / ( n - 1 ) - 0.5 ) * 2.5, R = 0.5 * wide * ( 1 + 0.1 * Math.cos( ( a - T ) * 1.4 ) ); of.push( limb( [ [ 0.05 * wide * Math.cos( a ), 0.1 * wide, 0.5 * deep, 0.035 * wide ], [ 0.6 * R * Math.cos( a ), 0.14 * wide + 0.85 * R * Math.sin( a ), 0.75 * deep, 0.055 * wide ], [ R * Math.cos( a ), 0.16 * wide + 1.35 * R * Math.max( - 0.1, Math.sin( a ) ) * 0.95, 0.35 * deep, 0.07 * wide ] ] ) ); }
	for ( const e of [ - 1, 1 ] ) of.push( limb( winding( 0.1 * wide, 1.3, e as 1 | - 1, 0.035 * wide, 0.5 * deep ), { at: [ e * 0.13 * wide, 0.07 * wide, 0 ] } ) );
	return piece( stone, of, { soft: 0.012 * wide } );

};
/** A shield in a rolled frame, its middle at 0; `crowned`: something stands on it. */
export const cartouche = ( stone: Stone, wide: number, high: number, crowned = true ): PieceKit => {

	const w = wide / 2, h = high / 2, of: Placed[] = [ ball( [ 1.3 * w, 1.35 * h, 0.5 * w ], [ 0, 0, 0 ] ), { form: { kind: 'limb', line: Array.from( { length: 17 }, ( _, k ) => { const a = k / 16 * 2 * Math.PI; return [ 0.76 * w * Math.cos( a ), 0.78 * h * Math.sin( a ), 0.1 * w, 0.1 * w ] as const; } ) } } ];
	for ( const e of [ - 1, 1 ] ) of.push( limb( winding( 0.26 * w, 1.6, e as 1 | - 1, 0.1 * w, 0.14 * w ), { at: [ e * 0.72 * w, 0.72 * h, 0 ] } ), limb( winding( 0.2 * w, 1.5, - e as 1 | - 1, 0.08 * w, 0.14 * w ), { at: [ e * 0.7 * w, - 0.68 * h, 0 ] } ), limb( [ [ e * 0.86 * w, 0.4 * h, 0.05 * w, 0.09 * w ], [ e * w, 0, 0.05 * w, 0.12 * w ], [ e * 0.84 * w, - 0.4 * h, 0.05 * w, 0.07 * w ] ] ) );
	if ( crowned ) of.push( ball( [ 0.5 * w, 0.36 * w, 0.3 * w ], [ 0, 0.96 * h, 0.1 * w ] ), ...[ - 1, 0, 1 ].map( ( e ) => limb( [ [ e * 0.12 * w, 0.95 * h, 0.12 * w, 0.07 * w ], [ e * 0.26 * w, 1.08 * h, 0.12 * w, 0.06 * w ], [ e * 0.3 * w, 1.2 * h, 0.1 * w, 0.03 * w ] ] ) ) );
	of.push( limb( [ [ 0, - 0.75 * h, 0.12 * w, 0.14 * w ], [ 0, - h, 0.1 * w, 0.08 * w ], [ 0, - 1.12 * h, 0.05 * w, 0.03 * w ] ] ) );
	return piece( stone, of, { soft: 0.05 * w } );

};
export const urn = ( stone: Stone, high: number ): PieceKit => piece( stone, [ upright( ( [ [ 0, 0 ], [ 0, 0.17 ], [ 0.1, 0.17 ], [ 0.14, 0.08 ], [ 0.2, 0.07 ], [ 0.3, 0.17 ], [ 0.48, 0.255 ], [ 0.6, 0.25 ], [ 0.66, 0.17 ], [ 0.7, 0.21 ], [ 0.73, 0.21 ], [ 0.78, 0.12 ], [ 0.88, 0.07 ], [ 0.95, 0.075 ], [ 1, 0 ] ] as Point[] ).map( ( [ x, r ] ): Point => [ x * high, r * high ] ) ) ], { soft: 0.004 } );
/** A robed figure, one arm raised: told by its outline and no more. */
export const figure = ( stone: Stone, high: number, way: 1 | - 1 = 1 ): PieceKit => {

	const h = high / 1.9, folds: Placed[] = Array.from( { length: 9 }, ( _, k ) => { const a = ( k / 8 - 0.5 ) * 4.4; return limb( ( [ [ 0.27, 0.06, 0.05 ], [ 0.24, 0.5, 0.04 ], [ 0.2, 0.92, 0.028 ], [ 0.17, 1.18, 0.012 ] ] as const ).map( ( [ r, y, t ] ) => [ h * ( r * Math.sin( a + 0.35 * way * ( y - 0.5 ) ) + 0.04 * way * Math.sin( 2.4 * y ) ), h * y, h * 0.78 * r * Math.cos( a + 0.35 * way * ( y - 0.5 ) ), h * t ] as const ) ); } );
	return piece( stone, [
		{ form: { kind: 'box', size: [ 0.62 * h, 0.1 * h, 0.5 * h ] }, at: [ 0, 0.05 * h, 0 ] },
		limb( [ [ 0, 0.1 * h, 0, 0.27 * h ], [ 0.03 * way * h, 0.5 * h, 0, 0.22 * h ], [ 0.05 * way * h, 0.95 * h, 0, 0.17 * h ], [ 0.02 * way * h, 1.32 * h, 0, 0.19 * h ], [ 0, 1.47 * h, 0, 0.09 * h ] ] ), ...folds,
		ball( [ 0.2 * h, 0.27 * h, 0.23 * h ], [ 0, 1.68 * h, 0.02 * h ] ), ball( [ 0.25 * h, 0.2 * h, 0.27 * h ], [ 0, 1.74 * h, - 0.02 * h ] ), limb( [ [ 0, 1.42 * h, 0, 0.07 * h ], [ 0, 1.6 * h, 0.01 * h, 0.06 * h ] ] ),
		limb( [ [ 0.18 * way * h, 1.38 * h, 0, 0.075 * h ], [ 0.36 * way * h, 1.26 * h, 0.08 * h, 0.06 * h ], [ 0.42 * way * h, 1.52 * h, 0.16 * h, 0.045 * h ] ] ), limb( [ [ - 0.18 * way * h, 1.37 * h, 0, 0.075 * h ], [ - 0.27 * way * h, 1.1 * h, 0.06 * h, 0.065 * h ], [ - 0.1 * way * h, 0.95 * h, 0.2 * h, 0.05 * h ] ] ),
		limb( [ [ - 0.2 * way * h, 1.25 * h, 0.12 * h, 0.06 * h ], [ 0, 1.02 * h, 0.2 * h, 0.07 * h ], [ 0.2 * way * h, 0.86 * h, 0.12 * h, 0.06 * h ] ] ),
	], { soft: 0.03 * h } );

};
/** A pot on a chimney, its foot at 0. */
export const chimneyPot = ( clay: Stone, high: number, r = 0.13 ): PieceKit => piece( clay, [ straight( [ [ 0, 0 ], [ 0, 1.15 * r ], [ 0.1, 1.15 * r ], [ 0.14, r ], [ high - 0.14, 0.82 * r ], [ high - 0.12, r ], [ high - 0.05, r ], [ high, 0.88 * r ], [ high, 0 ] ] ), { ...straight( [ [ high - 0.35, 0 ], [ high - 0.35, 0.62 * r ], [ high + 0.05, 0.62 * r ], [ high + 0.05, 0 ] ] ), less: true } ], { soft: 0.002, variants: 3 } );
/** The bracket under a balcony or a cornice, seen from the front: it hangs from 0, its scroll below. */
export const hangingScroll = ( stone: Stone, wide: number, high: number, out: number ): PieceKit => { const disc = ( z: number, y: number, r: number ): Placed => ( { form: { kind: 'turned', straight: true, line: [ [ - 0.54 * wide, 0 ], [ - 0.54 * wide, r ], [ 0.54 * wide, r ], [ 0.54 * wide, 0 ] ] }, at: [ 0, y, z ] } ); return piece( stone, [ { form: { kind: 'sawn', straight: true, thick: wide, line: [ [ 0.03, 0 ], [ - out, 0 ], [ - out, - 0.2 * high ], [ - 0.72 * out, - 0.42 * high ], [ - 0.4 * out, - 0.62 * high ], [ - 0.3 * out, - 0.95 * high ], [ - 0.12 * out, - high ], [ 0.03, - high ] ] }, turn: [ 0, T, 0 ] }, disc( out - 0.17 * high, - 0.18 * high, 0.17 * high ), disc( 0.26 * out, - 0.88 * high, 0.11 * high ) ], { soft: 0.01 } ); };

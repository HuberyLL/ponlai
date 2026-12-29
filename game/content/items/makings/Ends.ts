// What a machine's limbs end in where that is no hand and no shoe: paws with claws, and the feathers of a wing or a tail.
//
// All are told as they lie at rest, from the joint of the member they belong to, x to its left, y up and z ahead.
import { type MadeVec as Vec, type BodyMember as Member, type Placed, type Point, type DrawnStroke as Stroke, ownOf, turnTo } from '../../../../packages/render/making.ts';
import { ball, limb } from './Heads.ts';

const TAU = 2 * Math.PI, dir = ( a: number, up = 0 ): Vec => [ Math.sin( a ) * Math.cos( up ), Math.sin( up ), Math.cos( a ) * Math.cos( up ) ];

/** Toes side by side, each arched and with its claw: the paw is as long as its member and stands on the ground. */
export function pawOf( m: Member, { toes = 4, claw = 0.42, spread = 0.7 }: { toes?: number; claw?: number; spread?: number } = {} ): { pads: Placed[]; claws: Placed[] } {

	const long = ownOf( m ).long, wide = m.line[ 0 ][ 1 ], y = m.at[ 1 ], r = 1.18 * wide / toes ** 0.8, pads: Placed[] = [ ball( [ 0, 0.62 * r - y, 0.02 * long ], [ 1.7 * wide, 1.5 * r, 1.3 * wide ] ) ], claws: Placed[] = [];
	for ( let k = 0; k < toes; k ++ ) {

		const u = toes > 1 ? 2 * k / ( toes - 1 ) - 1 : 0, a = 0.5 * spread * u, d = dir( a ), l = long * ( 1 - 0.13 * u * u ), x0 = 0.66 * wide * u, p = ( t: number, h: number ): Vec => [ x0 + d[ 0 ] * t * l, h - y, d[ 2 ] * t * l ];
		pads.push( limb( [ [ ...p( 0.1, 1.5 * r ), 0.85 * r ], [ ...p( 0.42, 1.95 * r ), r ], [ ...p( 0.72, 1.45 * r ), 0.92 * r ], [ ...p( 0.88, 0.95 * r ), 0.86 * r ] ], 0.25 * r ) );
		if ( claw ) claws.push( limb( [ [ ...p( 0.9, 1.35 * r ), 0.6 * r ], [ ...p( 0.98 + 0.5 * claw, 1.35 * r ), 0.42 * r ], [ ...p( 1.0 + claw, 0.06 * r ), 0.07 * r ] ] ) );

	}
	return { pads, claws };

}

export interface Vanes {
	count: number;
	/** where its first and its last root lie, shares of the member; how long those two are and how broad, metres */
	from?: number;
	to?: number;
	long: Point;
	wide: number;
	/** the ways of the first and the last, turns from ahead round over its outer side to behind */
	turn: Point;
	/** how far a feather is turned about its own length so that the next lies over it, how far it hangs, radians */
	lies?: number;
	falls?: number;
	/** how far over the member they stand, metres, and how thick one is */
	over?: number;
	thick?: number;
}
/** A feather by itself, its quill at 0 and its tip along x: its shaft, and the lines of its vane so close that they are read as silk. */
export function featherOf( l: number, w: number, thick: number ): Placed {

	const line: Point[] = ( [ [ - 0.1, - 0.03 ], [ 0.08, - 0.06 ], [ 0.2, - 0.32 ], [ 0.45, - 0.46 ], [ 0.8, - 0.46 ], [ 0.94, - 0.3 ], [ 1, 0.02 ], [ 0.95, 0.32 ], [ 0.8, 0.5 ], [ 0.42, 0.52 ], [ 0.2, 0.34 ], [ 0.08, 0.06 ], [ - 0.1, 0.03 ] ] as Point[] ).map( ( [ x, y ] ) => [ x * l, y * w ] ), n = Math.round( l / 0.0042 );
	const drawn: Stroke[] = [ ...Array.from( { length: n }, ( _, i ) => l * ( 0.1 + 0.86 * i / n ) ).flatMap( ( x ) => [ 1, - 1 ].map( ( e ): Stroke => ( { line: [ [ x, 0.03 * w * e ], [ x + 0.24 * w, 0.28 * w * e ], [ x + 0.4 * w, 0.6 * w * e ] ], wide: 0.00075, high: 0.16 * thick, cut: true } ) ) ), { line: [ [ - 0.1 * l, 0 ], [ 0.5 * l, 0 ], [ 0.98 * l, 0 ] ], wide: [ 0.034 * w, 0.026 * w, 0.008 * w ], high: 0.5 * thick, swell: 'round' } ];
	return { form: { kind: 'sawn', line, thick }, carved: [ { on: 'front', of: drawn }, { on: 'back', of: drawn.map( ( o ) => ( { ...o, line: o.line.map( ( [ x, y ] ): Point => [ - x, y ] ) } ) ) } ] };

}
/** Feathers of thin metal, each with its shaft and the lines of its vane, in a fan along a member. */
export function vanesOf( m: Member, { count, from = 0, to = 1, long, wide, turn, lies = 0.16, falls = 0.04, over = 0, thick = 0.0024 }: Vanes ): Placed[] {

	const s = m.out[ 0 ] < 0 || m.to[ 0 ] - m.at[ 0 ] < - 1e-6 ? - 1 : 1, own = ownOf( m );
	return Array.from( { length: count }, ( _, k ): Placed => {

		const u = count > 1 ? k / ( count - 1 ) : 0.5, l = long[ 0 ] + ( long[ 1 ] - long[ 0 ] ) * u, w = wide * ( 0.8 + 0.2 * l / Math.max( ...long ) ), a = s * TAU * ( turn[ 0 ] + ( turn[ 1 ] - turn[ 0 ] ) * u ), d = dir( a, - falls ), t = own.long * ( from + ( to - from ) * u );
		// ( its width lies level, but for how it is turned )
		const level: Vec = [ - Math.cos( a ), 0, Math.sin( a ) ], up: Vec = [ d[ 1 ] * level[ 2 ] - d[ 2 ] * level[ 1 ], d[ 2 ] * level[ 0 ] - d[ 0 ] * level[ 2 ], d[ 0 ] * level[ 1 ] - d[ 1 ] * level[ 0 ] ], q = s * lies, across = level.map( ( v, e ) => v * Math.cos( q ) + up[ e ] * Math.sin( q ) ) as Vec;
		const line: Point[] = ( [ [ 0, - 0.05 ], [ 0.1, - 0.26 ], [ 0.35, - 0.47 ], [ 0.75, - 0.45 ], [ 0.94, - 0.24 ], [ 1, 0.02 ], [ 0.95, 0.27 ], [ 0.76, 0.5 ], [ 0.35, 0.53 ], [ 0.1, 0.3 ], [ 0, 0.05 ] ] as Point[] ).map( ( [ x, y ] ) => [ x * l, y * w ] ), n = Math.round( l / ( 0.24 * w ) );
		const drawn: Stroke[] = [ ...Array.from( { length: n }, ( _, i ): Stroke[] => { const x = l * ( 0.08 + 0.88 * i / n ), r = 0.5 * w * Math.min( 1, 3.2 * ( i + 1 ) / n, 4 * ( 1 - i / n ) ); return [ 1, - 1 ].map( ( e ): Stroke => ( { line: [ [ x, 0.03 * w * e ], [ x + 0.42 * r, 0.55 * r * e ], [ x + 0.62 * r, 1.0 * r * e ] ], wide: 0.032 * w, high: 0.36 * thick, cut: true } ) ); } ).flat(), { line: [ [ - 0.02 * l, 0 ], [ 0.5 * l, 0.01 * w ], [ 0.97 * l, 0.02 * w ] ], wide: [ 0.05 * w, 0.038 * w, 0.014 * w ], high: 0.9 * thick, swell: 'round' } ];
		return { form: { kind: 'sawn', line, thick }, carved: [ { on: 'front', of: drawn }, { on: 'back', of: drawn.map( ( o ) => ( { ...o, line: o.line.map( ( [ x, y ] ): Point => [ - x, y ] ) } ) ) } ], turn: turnTo( d, across ), at: [ own.x[ 0 ] * t, own.x[ 1 ] * t + over, own.x[ 2 ] * t ] };

	} );

}

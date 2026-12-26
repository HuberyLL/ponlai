// The shape of a roof, whatever covers it: its sides, how each rises, and the lines where they end.
//
// A side is known by the line it is measured from, the axis of the posts or the wall under it, and by how
// high it stands so far in from there. A place on it is ( a, d ): so far along that line from its middle,
// so far in. Rows of tiles run where `a` stays the same, courses where `d` does.
//
// At each end a side is cut by a hip, where it meets its neighbour, or by a verge, where it stops over a
// gable. A hip that ends half way up and goes on as a verge is the roof with a small gable over its short
// sides. That is all it takes: gables, hips, both in one, a skirt round a tower, a pyramid over any number
// of sides.
//
// Where two sides meet at a hip the corner may sweep out and up. Both sides sweep by the same rule,
// reckoned from the hip, so they stay joined.
import { type Vec, along, cross, UP } from '../../vegetation/grown/Axis.ts';

/** How a corner sweeps: how far out of each of its two sides, how far up, and from how far in it begins, metres. */
export interface Sweep { out: number; up: number; reach: number }
/** `hip`: how much shorter the side gets for each metre in, 1 at a square corner; `upto`: so far in, from there a verge at `then` along the line. `over`: a verge so far past the line's end. */
export type End = { hip: number; upto?: number; then?: number } | { over: number };
/** How far in, and how high there. */
export type Rise = ReadonlyArray<readonly [ number, number ]>;

export interface Side {
	/** the middle of the line it is measured from, at the height that `rise` counts from */
	at: Vec;
	/** level and one metre long; the way out is along × up */
	along: Vec;
	/** half the line's length */
	half: number;
	/** what the rafters lie on, from the tip of the eave ( so far out: less than 0 ) inward */
	rise: Rise;
	/** how far in the side goes */
	top: number;
	/** at the line's beginning and at its end */
	ends: readonly [ End, End ];
	sweep: Sweep;
	/** how much higher the posts of a corner stand than the middle ones, and over how far from the corner that is lost again, metres */
	lifted: { corner: number; over: number };
	/** one row of rafters carries the eave, and not a second that reaches out over the first */
	single?: boolean;
}

const RUNS = new WeakMap<Rise, ( d: number ) => number>();
/** A smooth line through all the places of a rise that never turns back between two of them ( Fritsch and Carlson's ); past its ends it goes on straight. */
export function heightOf( rise: Rise ): ( d: number ) => number {

	const known = RUNS.get( rise );
	if ( known ) return known;
	const n = rise.length, slope = Array.from( { length: n - 1 }, ( _, i ) => ( rise[ i + 1 ][ 1 ] - rise[ i ][ 1 ] ) / ( rise[ i + 1 ][ 0 ] - rise[ i ][ 0 ] ) );
	const lean = rise.map( ( _, i ) => {

		if ( i === 0 ) return slope[ 0 ];
		if ( i === n - 1 ) return slope[ n - 2 ];
		const [ a, b ] = [ slope[ i - 1 ], slope[ i ] ], p = rise[ i ][ 0 ] - rise[ i - 1 ][ 0 ], q = rise[ i + 1 ][ 0 ] - rise[ i ][ 0 ];
		return a * b <= 0 ? 0 : 3 * ( p + q ) / ( ( 2 * q + p ) / a + ( q + 2 * p ) / b );

	} );
	const run = ( d: number ): number => {

		if ( d <= rise[ 0 ][ 0 ] ) return rise[ 0 ][ 1 ] + lean[ 0 ] * ( d - rise[ 0 ][ 0 ] );
		if ( d >= rise[ n - 1 ][ 0 ] ) return rise[ n - 1 ][ 1 ] + lean[ n - 1 ] * ( d - rise[ n - 1 ][ 0 ] );
		let i = 0;
		while ( d > rise[ i + 1 ][ 0 ] ) i ++;
		const h = rise[ i + 1 ][ 0 ] - rise[ i ][ 0 ], t = ( d - rise[ i ][ 0 ] ) / h, u = 1 - t;
		return u * u * ( 1 + 2 * t ) * rise[ i ][ 1 ] + t * t * ( 3 - 2 * t ) * rise[ i + 1 ][ 1 ] + h * t * u * ( u * lean[ i ] - t * lean[ i + 1 ] );

	};
	RUNS.set( rise, run );
	return run;

}

export const outOf = ( side: Side ): Vec => cross( side.along, UP );
/** How far out its eave hangs over the line, as a `d`. */
export const tipOf = ( side: Side ): number => side.rise[ 0 ][ 0 ];

/** How much of the corner's sweep is left so far in: all of it at the tip, none where it began. */
const fades = ( { sweep, rise }: Side, d: number ) => Math.max( 0, ( sweep.reach - d ) / ( sweep.reach - rise[ 0 ][ 0 ] ) ) ** 1.4;

/** How far along the side reaches at `d`, toward its beginning ( 0 ) or its end ( 1 ), as a distance from the middle. */
export function reachAt( side: Side, which: 0 | 1, d: number ): number {

	const end = side.ends[ which ];
	if ( 'over' in end ) return side.half + end.over;
	return end.upto !== undefined && d > end.upto ? end.then! : side.half - end.hip * ( d - side.sweep.out * fades( side, d ) );

}

/** The place ( a, d ) of a side, `off` metres over it. */
export function onSide( side: Side, a: number, d: number, off = 0 ): Vec {

	const which = a < 0 ? 0 : 1, end = side.ends[ which ], far = Math.abs( a ), { sweep, lifted } = side;
	let out = 0, up = lifted.corner * Math.max( 0, 1 - Math.max( 0, side.half - far ) / lifted.over ) ** 2;
	if ( 'hip' in end && sweep.reach > 0 ) {

		const from = side.half - end.hip * sweep.reach, t = Math.max( 0, Math.min( 1, ( far - from ) / Math.max( 1e-6, reachAt( side, which, d ) - from ) ) ), k = fades( side, d ) * t * t;
		out = sweep.out * k;
		up += sweep.up * k;

	}
	return along( along( along( side.at, side.along, a ), outOf( side ), out - d ), UP, heightOf( side.rise )( d ) + up + off );

}

/** A side's edges, each as a line of places from its foot up, or along it: the eave, what closes it above, and at either end the hip and the verge, where it has one. */
export interface Edges { eave: Vec[]; top: Vec[]; hips: [ Vec[] | null, Vec[] | null ]; verges: [ Vec[] | null, Vec[] | null ] }
/** How far over the rafters' bed something lies: everywhere the same, or by how far in it is. */
export type Over = number | ( ( d: number ) => number );
const overAt = ( off: Over, d: number ) => typeof off === 'number' ? off : off( d );
const dotted = ( from: number, to: number, step: number, at: ( v: number ) => Vec ): Vec[] => {

	const n = Math.max( 2, Math.ceil( Math.abs( to - from ) / step ) );
	return Array.from( { length: n + 1 }, ( _, i ) => at( from + ( to - from ) * i / n ) );

};
/** The line right across a side so far in, from its one end to the other. */
export const levelOn = ( side: Side, d: number, off: Over = 0, step = 0.15 ): Vec[] => dotted( - reachAt( side, 0, d ), reachAt( side, 1, d ), step, ( a ) => onSide( side, a, d, overAt( off, d ) ) );
/** The line up a side at the same place along it, from the eave to where the side ends there. */
export const rowOn = ( side: Side, a: number, off: Over = 0, from = tipOf( side ), step = 0.06 ): Vec[] => dotted( from, Math.max( from + 1e-4, upTo( side, a ) ), step, ( d ) => onSide( side, a, d, overAt( off, d ) ) );
/** How far in a side goes at a place along it, before its hip, or up to its top. */
export function upTo( side: Side, a: number ): number {

	const which = a < 0 ? 0 : 1, end = side.ends[ which ], far = Math.abs( a );
	if ( 'over' in end || far <= reachAt( side, which, side.top ) || end.upto !== undefined && far <= end.then! ) return side.top;
	let low = tipOf( side ), high = Math.min( side.top, end.upto ?? side.top );
	for ( let i = 0; i < 24; i ++ ) { const d = ( low + high ) / 2; if ( far <= reachAt( side, which, d ) ) low = d; else high = d; }
	return low;

}
export function edgesOf( side: Side, off: Over = 0, step = 0.15 ): Edges {

	const tip = tipOf( side ), { top } = side, level = ( d: number ) => levelOn( side, d, off, step );
	const up = ( which: 0 | 1, from: number, to: number ) => dotted( from, to, step, ( d ) => onSide( side, ( which ? 1 : - 1 ) * reachAt( side, which, d ), d, overAt( off, d ) ) );
	const both = <T>( f: ( which: 0 | 1 ) => T ): [ T, T ] => [ f( 0 ), f( 1 ) ];
	return {
		eave: level( tip ), top: level( top ),
		hips: both( ( k ) => { const end = side.ends[ k ]; return 'hip' in end ? up( k, tip, Math.min( top, end.upto ?? top ) ) : null; } ),
		verges: both( ( k ) => { const end = side.ends[ k ]; return 'over' in end ? up( k, tip, top ) : end.upto !== undefined && end.upto < top ? up( k, end.upto + 1e-6, top ) : null; } ),
	};

}

/** A corner of what stands under a roof, seen from above: x and z. */
export type Corner = readonly [ number, number ];
/**
 * How a roof closes. `hips`: every side goes up until they meet, in a ridge or in a point. `gables`: only the first side and the one opposite, past their ends by `over`. `both`: these two
 * go to the ridge, the short ones only `upto` metres in, and over them stands a gable, whose verge hangs `over` past it. `skirt`: every side stops `upto` metres in, against what stands there.
 */
export type Closing = { as: 'hips' } | { as: 'gables'; over: number } | { as: 'both'; upto: number; over: number } | { as: 'skirt'; upto: number };

/** The sides of a roof over a ring of straight lines, the front one first and then to the right; `high`: the height its rise counts from. The ring is a rectangle or has all its sides alike. */
export function roofOver( corners: readonly Corner[], high: number, rise: Rise, closing: Closing, sweep: Sweep, lifted: Side[ 'lifted' ] ): Side[] {

	const n = corners.length, lines = corners.map( ( [ x, z ], i ) => {

		const [ u, v ] = corners[ ( i + 1 ) % n ], long = Math.hypot( u - x, v - z );
		return { at: [ ( x + u ) / 2, high, ( z + v ) / 2 ] as Vec, along: [ ( u - x ) / long, 0, ( v - z ) / long ] as Vec, half: long / 2 };

	} );
	// how far a side can go in before it meets another: half the way to the one opposite
	const deepest = Math.min( ...lines.map( ( { at }, i ) => { const o = lines[ ( i + n / 2 ) % n ].at; return Math.hypot( o[ 0 ] - at[ 0 ], o[ 2 ] - at[ 2 ] ) / 2; } ) ), hip = Math.tan( Math.PI / n );
	return lines.flatMap( ( line, i ): Side[] => {

		const main = i === 0 || i === n / 2, one = ( top: number, end: End ): Side => ( { ...line, rise, top, ends: [ end, end ], sweep, lifted } );
		switch ( closing.as ) {

			case 'hips': return [ one( deepest, { hip } ) ];
			case 'skirt': return [ one( closing.upto, { hip } ) ];
			case 'gables': return main ? [ one( deepest, { over: closing.over } ) ] : [];
			case 'both': return [ main ? one( deepest, { hip, upto: closing.upto, then: line.half - closing.upto + closing.over } ) : one( closing.upto, { hip } ) ];

		}

	} );

}

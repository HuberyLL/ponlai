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
//
// Roofs that meet are not planned as one. Each is planned by itself, as if it stood alone, and of several
// over one place the highest is seen: a wing, a porch, a dormer, two ridges that cross. Where one ends
// under another there is a valley. ( meeting, spansOf )
//
// A round roof is one side whose line goes round: its rows come together at the top. ( round )
import { type Vec, along, cross, UP } from '../../vegetation/grown/Axis.ts';

/** How a corner sweeps: how far out of each of its two sides, how far up, and from how far in it begins, metres. */
export interface Sweep { out: number; up: number; reach: number }
/** `hip`: how much shorter the side gets for each metre in, 1 at a square corner; `upto`: so far in, from there a verge at `then` along the line. `over`: a verge so far past the line's end; `from`: so far in, from there a hip that shortens the side by as much as it goes in. */
export type End = { hip: number; upto?: number; then?: number } | { over: number; from?: number };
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
	lifted: { corner: number; over: number; /** it goes on rising past the line's end, as a saddle does whose gables lean out, and by another power than the second */ past?: boolean; bend?: number };
	/** one row of rafters carries the eave, and not a second that reaches out over the first */
	single?: boolean;
	/** the line is a circle of this radius, its middle so far behind `at`; the side goes all the way round */
	round?: number;
	/** the sides of other roofs that cover some of the same ground; `first`: which of two that lie in one plane is seen */
	meets?: ReadonlyArray<{ side: Side; first: boolean }>;
}

const RUNS = new WeakMap<Rise, ( d: number ) => number>();
/** A smooth line through all the places of a rise that never turns back between two of them ( Fritsch and Carlson's ); past its ends it goes on straight. */
export function heightOf( said: Rise ): ( d: number ) => number {

	const known = RUNS.get( said );
	if ( known ) return known;
	// (a roof that ends right over its wall says that place twice)
	const rise = said.filter( ( [ d ], i ) => ! i || d - said[ i - 1 ][ 0 ] > 1e-6 ), n = rise.length, slope = Array.from( { length: n - 1 }, ( _, i ) => ( rise[ i + 1 ][ 1 ] - rise[ i ][ 1 ] ) / ( rise[ i + 1 ][ 0 ] - rise[ i ][ 0 ] ) );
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
	RUNS.set( said, run );
	return run;

}

/** How far over the rafters' bed something lies: everywhere the same, or by how far in it is. */
export type Over = number | ( ( d: number ) => number );
const overAt = ( off: Over, d: number ) => typeof off === 'number' ? off : off( d );

export const outOf = ( side: Side ): Vec => cross( side.along, UP );
/** How far out its eave hangs over the line, as a `d`. */
export const tipOf = ( side: Side ): number => side.rise[ 0 ][ 0 ];

/** How much of the corner's sweep is left so far in: all of it at the tip, none where it began. */
const fades = ( { sweep, rise }: Side, d: number ) => sweep.reach > d ? ( ( sweep.reach - d ) / ( sweep.reach - rise[ 0 ][ 0 ] ) ) ** 1.4 : 0;

/** How far along the side reaches at `d`, toward its beginning ( 0 ) or its end ( 1 ), as a distance from the middle. */
export function reachAt( side: Side, which: 0 | 1, d: number ): number {

	const end = side.ends[ which ];
	if ( 'over' in end ) return side.half + end.over - ( end.from === undefined ? 0 : Math.max( 0, d - end.from ) );
	return end.upto !== undefined && d > end.upto ? end.then! : side.half - end.hip * ( d - ( end.hip > 0 ? side.sweep.out * fades( side, d ) : 0 ) );

}

/** The place ( a, d ) of a side, `off` metres over it. */
export function onSide( side: Side, a: number, d: number, off: Over = 0 ): Vec {

	const which = a < 0 ? 0 : 1, end = side.ends[ which ], far = Math.abs( a ), { sweep, lifted } = side;
	let out = 0, up = lifted.corner * Math.max( 0, 1 - ( lifted.past ? side.half - far : Math.max( 0, side.half - far ) ) / lifted.over ) ** ( lifted.bend ?? 2 );
	if ( 'hip' in end && end.hip > 0 && sweep.reach > 0 ) {

		const from = side.half - end.hip * sweep.reach, t = Math.max( 0, Math.min( 1, ( far - from ) / Math.max( 1e-6, reachAt( side, which, d ) - from ) ) ), k = fades( side, d ) * t * t;
		out = sweep.out * k;
		up += sweep.up * k;

	}
	const high = heightOf( side.rise )( d ) + up + overAt( off, d );
	if ( side.round ) { const t = a / side.round, r = side.round - d; return along( along( along( along( side.at, outOf( side ), - side.round ), outOf( side ), r * Math.cos( t ) ), side.along, r * Math.sin( t ) ), UP, high ); }
	return along( along( along( side.at, side.along, a ), outOf( side ), out - d ), UP, high );

}

/** How high a side lies over a place seen from above; nothing where it does not reach. ( A corner is taken as if it did not sweep: roofs meet away from it. ) */
function levelAt( side: Side, x: number, z: number ): number {

	const o = outOf( side ), p = x - side.at[ 0 ], q = z - side.at[ 2 ];
	let a = p * side.along[ 0 ] + q * side.along[ 2 ], d = - ( p * o[ 0 ] + q * o[ 2 ] );
	if ( side.round ) { const r = Math.hypot( a, side.round - d ); a = side.round * Math.atan2( a, side.round - d ); d = side.round - r; }
	if ( d < tipOf( side ) - 1e-6 || d > side.top + 1e-6 || a < - reachAt( side, 0, d ) - 1e-6 || a > reachAt( side, 1, d ) + 1e-6 ) return - Infinity;
	return side.at[ 1 ] + heightOf( side.rise )( d );

}
/** How far another roof lies over a side at a place on it: more than 0 where it hides it. */
function coverAt( side: Side, a: number, d: number ): number {

	if ( ! side.meets ) return - Infinity;
	const [ x, , z ] = onSide( { ...side, sweep: { ...side.sweep, out: 0, up: 0 } }, a, d ), own = side.at[ 1 ] + heightOf( side.rise )( d );
	let most = - Infinity;
	for ( const { side: other, first } of side.meets ) { const by = levelAt( other, x, z ) - own; most = Math.max( most, Math.abs( by ) < 0.004 ? ( first ? - 0.001 : 0.001 ) : by ); }
	return most;

}
export const seenAt = ( side: Side, a: number, d: number ): boolean => coverAt( side, a, d ) <= 0;
/** The stretches between two values in which something is so, found by steps and closed in on. */
function whereSo( from: number, to: number, step: number, so: ( v: number ) => boolean ): Array<[ number, number ]> {

	const n = Math.max( 1, Math.ceil( ( to - from ) / step ) ), at = ( i: number ) => from + ( to - from ) * i / n, out: Array<[ number, number ]> = [];
	const edge = ( a: number, b: number, was: boolean ) => { for ( let i = 0; i < 14; i ++ ) { const m = ( a + b ) / 2; if ( so( m ) === was ) a = m; else b = m; } return ( a + b ) / 2; };
	let begun = so( from ) ? from : null, was = begun !== null;
	for ( let i = 1; i <= n; i ++ ) {

		const is = so( at( i ) );
		if ( is && ! was ) begun = edge( at( i - 1 ), at( i ), false );
		if ( ! is && was ) { out.push( [ begun!, edge( at( i - 1 ), at( i ), true ) ] ); begun = null; }
		was = is;

	}
	if ( begun !== null ) out.push( [ begun, to ] );
	return out.filter( ( [ a, b ] ) => b - a > 1e-3 );

}
/** Where along the line up a side at `a` it is seen: from so far in to so far in. */
export function spansOf( side: Side, a: number ): Array<[ number, number ]> {

	const end = side.ends[ a < 0 ? 0 : 1 ], tip = tipOf( side ), to = upTo( side, a );
	// (at an inner corner a side gets longer as it goes in: beyond its foot it begins further up)
	const from = 'hip' in end && end.hip < 0 && Math.abs( a ) > reachAt( side, a < 0 ? 0 : 1, tip ) ? tip + ( Math.abs( a ) - reachAt( side, a < 0 ? 0 : 1, tip ) ) / - end.hip : tip;
	return side.meets ? whereSo( from, to, 0.08, ( d ) => seenAt( side, a, d ) ) : [ [ from, to ] ];

}
/** Where right across a side, so far in, it is seen: from one place along it to another. */
export function acrossOf( side: Side, d: number ): Array<[ number, number ]> {

	const from = - reachAt( side, 0, d ), to = reachAt( side, 1, d );
	return side.meets ? whereSo( from, to, 0.08, ( a ) => seenAt( side, a, d ) ) : [ [ from, to ] ];

}
/** The lines in which a side dips under another roof, each from its lower end to its upper one, as places ( a, d ). A line between two sides is given by the one of them that comes first. */
export function valleysOf( side: Side, step = 0.06 ): Array<Array<[ number, number ]>> {

	const out: Array<Array<[ number, number ]>> = [], tip = tipOf( side ), first = side.ends[ 0 ];
	// (at an inner corner it belongs to the side that begins there)
	if ( 'hip' in first && first.hip < 0 ) { const n = Math.max( 2, Math.ceil( ( side.top - tip ) / step ) ); out.push( Array.from( { length: n + 1 }, ( _, i ) => { const d = tip + ( side.top - tip ) * i / n; return [ - reachAt( side, 0, d ), d ]; } ) ); }
	if ( ! side.meets ) return out;
	const wide = widest( side ), n = Math.ceil( ( wide[ 0 ] + wide[ 1 ] ) / step );
	let line: Array<[ number, number ]> = [];
	const close = () => { if ( line.length > 2 ) out.push( line[ 0 ][ 1 ] <= line[ line.length - 1 ][ 1 ] ? line : line.reverse() ); line = []; };
	for ( let i = 0; i <= n; i ++ ) {

		const a = - wide[ 0 ] + ( wide[ 0 ] + wide[ 1 ] ) * i / n, start = spansOf( side, a ).find( ( [ from ] ) => from > tip + 0.01 );
		// (where it begins under something that lies clear over it there is no valley but an end)
		const d = start?.[ 0 ], by = d === undefined ? Infinity : coverAt( side, a, d - 0.03 );
		if ( d === undefined || by > 0.12 || by <= 0.001 || line.length && Math.abs( d - line[ line.length - 1 ][ 1 ] ) > 6 * step ) close();
		if ( d !== undefined && by <= 0.12 && by > 0.001 ) line.push( [ a, d ] );

	}
	close();
	return out;

}
/** How far along its line a side goes at the widest, toward its beginning and its end. */
export function widest( side: Side ): [ number, number ] {

	const at = ( k: 0 | 1 ) => Math.max( reachAt( side, k, tipOf( side ) ), reachAt( side, k, side.top ) );
	return [ at( 0 ), at( 1 ) ];

}
/** The two sides of a little roof along the head of a wall whose runs lie end to end, for each run: the one on the hand its line's way × up looks to, and the other. Their line is the wall's middle; they go `out` metres from it, and fall by `rise` in that. At a corner the one side has a hip and the other a valley. */
export function saddled( runs: ReadonlyArray<{ from: Vec; to: Vec }>, { out, rise, closed = false, over = 0 }: { out: number; rise: number; closed?: boolean; /** how far it goes past the wall's own ends */ over?: number } ): Array<[ Side, Side ]> {

	const n = runs.length, ways = runs.map( ( { from: a, to: b } ): Vec => { const l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 2 ] - a[ 2 ] ); return [ ( b[ 0 ] - a[ 0 ] ) / l, 0, ( b[ 2 ] - a[ 2 ] ) / l ]; } );
	/** the tangent of half the turn from one run to the next, more than 0 where the first side is outside */
	const turn = ( i: number, k: number ) => { const p = ways[ i ], q = ways[ k ]; return - Math.tan( Math.atan2( p[ 0 ] * q[ 2 ] - p[ 2 ] * q[ 0 ], p[ 0 ] * q[ 0 ] + p[ 2 ] * q[ 2 ] ) / 2 ); };
	return runs.map( ( { from: a, to: b }, i ) => {

		const before = i || closed ? turn( ( i + n - 1 ) % n, i ) : null, after = i < n - 1 || closed ? turn( i, ( i + 1 ) % n ) : null, end = ( k: number | null, sign: number ): End => k === null ? { over } : Math.abs( k ) < 1e-6 ? { over: 0 } : { hip: sign * k };
		const one = ( along: Vec, ends: readonly [ End, End ] ): Side => ( { at: [ ( a[ 0 ] + b[ 0 ] ) / 2, ( a[ 1 ] + b[ 1 ] ) / 2, ( a[ 2 ] + b[ 2 ] ) / 2 ], along, half: Math.hypot( b[ 0 ] - a[ 0 ], b[ 2 ] - a[ 2 ] ) / 2, rise: [ [ - out, - rise ], [ - out / 2, - 0.54 * rise ], [ 0, 0 ] ], top: 0, ends, sweep: { out: 0, up: 0, reach: 0 }, lifted: { corner: 0, over: 1 } } );
		return [ one( ways[ i ], [ end( before, 1 ), end( after, 1 ) ] ), one( [ - ways[ i ][ 0 ], 0, - ways[ i ][ 2 ] ], [ end( after, - 1 ), end( before, - 1 ) ] ) ];

	} );

}
/** Roofs that cover some of the same ground, each told of the others. Of two sides in one plane the larger is seen. */
export function meeting( roofs: ReadonlyArray<readonly Side[]> ): Side[][] {

	const size = ( s: Side ) => s.half * ( s.top - tipOf( s ) );
	return roofs.map( ( sides, i ) => sides.map( ( side ): Side => ( { ...side, meets: roofs.flatMap( ( others, j ) => i === j ? [] : others.map( ( other ) => ( { side: other, first: size( side ) > size( other ) + 1e-6 || Math.abs( size( side ) - size( other ) ) <= 1e-6 && i < j } ) ) ) } ) ) );

}

/** A side's edges, each as a line of places from its foot up, or along it: the eave, what closes it above, and at either end the hip and the verge, where it has one. */
export interface Edges { eave: Vec[]; top: Vec[]; hips: [ Vec[] | null, Vec[] | null ]; verges: [ Vec[] | null, Vec[] | null ] }
const dotted = ( from: number, to: number, step: number, at: ( v: number ) => Vec ): Vec[] => {

	const n = Math.max( 2, Math.ceil( Math.abs( to - from ) / step ) );
	return Array.from( { length: n + 1 }, ( _, i ) => at( from + ( to - from ) * i / n ) );

};
/** The line right across a side so far in, from its one end to the other. */
export const levelOn = ( side: Side, d: number, off: Over = 0, step = 0.15 ): Vec[] => dotted( - reachAt( side, 0, d ), reachAt( side, 1, d ), step, ( a ) => onSide( side, a, d, overAt( off, d ) ) );
/** The line up a side at the same place along it, from the eave to where the side ends there. */
export const rowOn = ( side: Side, a: number, off: Over = 0, from = tipOf( side ), step = 0.06, to = upTo( side, a ) ): Vec[] => dotted( from, Math.max( from + 1e-4, to ), step, ( d ) => onSide( side, a, d, overAt( off, d ) ) );
/** How far in a side goes at a place along it, before its hip, or up to its top. */
export function upTo( side: Side, a: number ): number {

	const which = a < 0 ? 0 : 1, end = side.ends[ which ], far = Math.abs( a );
	if ( far <= reachAt( side, which, side.top ) || 'over' in end && end.from === undefined || 'hip' in end && end.upto !== undefined && far <= end.then! ) return side.top;
	if ( 'hip' in end && end.hip < 0 ) return side.top;
	let low = tipOf( side ), high = Math.min( side.top, 'hip' in end ? end.upto ?? side.top : side.top );
	for ( let i = 0; i < 24; i ++ ) { const d = ( low + high ) / 2; if ( far <= reachAt( side, which, d ) ) low = d; else high = d; }
	return low;

}
export function edgesOf( side: Side, off: Over = 0, step = 0.15 ): Edges {

	const tip = tipOf( side ), { top } = side, level = ( d: number ) => levelOn( side, d, off, step );
	const up = ( [ from, to ]: readonly [ number, number ], which: 0 | 1 ) => dotted( from, to, step, ( d ) => onSide( side, ( which ? 1 : - 1 ) * reachAt( side, which, d ), d, overAt( off, d ) ) );
	const both = <T>( f: ( which: 0 | 1 ) => T ): [ T, T ] => [ f( 0 ), f( 1 ) ], line = ( of: ReturnType<typeof runsOf>, k: 0 | 1 ) => of && up( of, k );
	return { eave: level( tip ), top: level( top ), hips: both( ( k ) => line( runsOf( side, k, 'hip' ), k ) ), verges: both( ( k ) => line( runsOf( side, k, 'verge' ), k ) ) };

}
/** From how far in to how far in a side ends in a hip, or in a verge, at one end. */
export function runsOf( side: Side, which: 0 | 1, as: 'hip' | 'verge' ): readonly [ number, number ] | null {

	const end = side.ends[ which ], tip = tipOf( side ), { top } = side;
	if ( side.round || 'hip' in end && end.hip <= 0 ) return null;
	if ( 'over' in end ) return as === 'verge' ? [ tip, Math.min( top, end.from ?? top ) ] : end.from !== undefined && end.from < top ? [ end.from, top ] : null;
	return as === 'hip' ? [ tip, Math.min( top, end.upto ?? top ) ] : end.upto !== undefined && end.upto < top ? [ end.upto + 1e-6, top ] : null;

}
/** The pieces of such an edge that no other roof hides, from how far in to how far in. */
export function seenRuns( side: Side, which: 0 | 1, as: 'hip' | 'verge' ): Array<readonly [ number, number ]> {

	const run = runsOf( side, which, as ), sign = which ? 1 : - 1;
	if ( ! run ) return [];
	// (asked a little inside of the edge, where only one of the two sides is)
	return side.meets ? whereSo( run[ 0 ], run[ 1 ], 0.08, ( d ) => seenAt( side, sign * Math.max( 0, reachAt( side, which, d ) - 0.05 ), d ) ) : [ run ];

}
/** The same as lines, each from its lower end up; `off`: how high over the rafters' bed. */
export const risesOf = ( side: Side, which: 0 | 1, as: 'hip' | 'verge', off: Over = 0, step = 0.15 ): Vec[][] => seenRuns( side, which, as ).map( ( [ from, to ] ) => dotted( from, to, step, ( d ) => onSide( side, ( which ? 1 : - 1 ) * reachAt( side, which, d ), d, overAt( off, d ) ) ) );
/** The line right across a side so far in, in the pieces that no other roof hides. */
export const levelsOn = ( side: Side, d: number, off: Over = 0, step = 0.15 ): Vec[][] => acrossOf( side, d ).map( ( [ from, to ] ) => dotted( from, to, step, ( a ) => onSide( side, a, d, overAt( off, d ) ) ) );

/** A corner of what stands under a roof, seen from above: x and z. */
export type Corner = readonly [ number, number ];
/**
 * How a roof closes. `hips`: every side goes up until they meet, in a ridge or in a point. `gables`: only the first side and the one opposite, past their ends by `over`. `both`: these two
 * go to the ridge, the short ones only `upto` metres in, and over them stands a gable, whose verge hangs `over` past it. `skirt`: every side stops `upto` metres in, against what stands there. `half`: gables only `upto` metres in, from there
 * hips. `lean`: one side, over all of the depth. `cone`: one round side over a ring.
 */
export type Closing = { as: 'hips' } | { as: 'gables'; over: number } | { as: 'both'; upto: number; over: number } | { as: 'skirt'; upto: number } | { as: 'half'; upto: number; over: number } | { as: 'lean'; over: number } | { as: 'cone' };

/** The sides of a roof over a ring of straight lines, the front one first and then to the right; `high`: the height its rise counts from. The ring is a rectangle or has all its sides alike; under a skirt it may be any that turns by itself, with inner corners too. */
export function roofOver( corners: readonly Corner[], high: number, rise: Rise, closing: Closing, sweep: Sweep, lifted: Side[ 'lifted' ] ): Side[] {

	const n = corners.length, lines = corners.map( ( [ x, z ], i ) => {

		const [ u, v ] = corners[ ( i + 1 ) % n ], long = Math.hypot( u - x, v - z );
		return { at: [ ( x + u ) / 2, high, ( z + v ) / 2 ] as Vec, along: [ ( u - x ) / long, 0, ( v - z ) / long ] as Vec, half: long / 2 };

	} );
	// how far a side can go in before it meets another: half the way to the one opposite; between two gables only the front and the back count
	const halves = lines.map( ( { at }, i ) => { const o = lines[ ( i + n / 2 ) % n ].at; return Math.hypot( o[ 0 ] - at[ 0 ], o[ 2 ] - at[ 2 ] ) / 2; } ), deepest = Math.min( ...halves ), [ main ] = halves;
	/** the tangent of half the turn at each corner: more than 0 where the outline goes round it, less at an inner corner, where a side gets longer as it goes in */
	const turns = lines.map( ( { along: q }, i ) => { const p = lines[ ( i + n - 1 ) % n ].along; return - Math.tan( Math.atan2( p[ 0 ] * q[ 2 ] - p[ 2 ] * q[ 0 ], p[ 0 ] * q[ 0 ] + p[ 2 ] * q[ 2 ] ) / 2 ); } );
	if ( closing.as === 'cone' ) { const R = Math.hypot( corners[ 0 ][ 0 ] - corners[ n / 2 ][ 0 ], corners[ 0 ][ 1 ] - corners[ n / 2 ][ 1 ] ) / 2, o = cross( lines[ 0 ].along, UP ), middle = along( lines[ 0 ].at, o, - deepest ); return [ { ...lines[ 0 ], at: along( middle, o, R ), half: Math.PI * R, round: R, rise, top: R - 0.02, ends: [ { over: 0 }, { over: 0 } ], sweep: { out: 0, up: 0, reach: 0 }, lifted: { corner: 0, over: 1 } } ]; }
	return lines.flatMap( ( line, i ): Side[] => {

		const long = i === 0 || i === n / 2, one = ( top: number, end: End ): Side => ( { ...line, rise, top, ends: [ end, end ], sweep, lifted } ), hips = ( more: { upto?: number; then?: number } = {} ): Side[ 'ends' ] => [ { hip: turns[ i ], ...more }, { hip: turns[ ( i + 1 ) % n ], ...more } ], hipped = ( top: number ): Side => ( { ...one( top, { over: 0 } ), ends: hips() } );
		switch ( closing.as ) {

			case 'hips': return [ hipped( deepest ) ];
			case 'skirt': return [ hipped( closing.upto ) ];
			case 'lean': return i ? [] : [ one( 2 * main, { over: closing.over } ) ];
			case 'half': {

				if ( long ) return [ one( main, { over: closing.over, from: closing.upto } ) ];
				// (the small side over a gable is one of its own: it begins at the gable's edge, as high as the long ones are there)
				const { upto } = closing, h = heightOf( rise ), first = ( h( upto + 0.1 ) - h( upto ) ) / 0.1, up = Array.from( { length: 9 }, ( _, k ) => ( main - upto ) * k / 8 );
				return [ { ...hipped( main - upto ), at: along( along( line.at, UP, h( upto ) ), cross( line.along, UP ), closing.over ), half: main - upto, rise: [ [ - 0.12, - 0.12 * first ], ...up.map( ( d ) => [ d, h( upto + d ) - h( upto ) ] as const ) ], sweep: { out: 0, up: 0, reach: 0 }, lifted: { corner: 0, over: 1 } } ];

			}
			case 'gables': return long ? [ one( main, { over: closing.over } ) ] : [];
			case 'both': return [ long ? { ...one( main, { over: 0 } ), ends: hips( { upto: closing.upto, then: line.half - closing.upto + closing.over } ) } : hipped( closing.upto ) ];

		}

	} );

}

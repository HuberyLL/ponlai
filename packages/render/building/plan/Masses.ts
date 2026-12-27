// Masses: grounds whose sides lean, each side a face of its own to lay stones, bricks or a coat on. A pyramid, the
// tower of a gate, the steps of a temple hill, a terrace wall, an obelisk are all one of these, or several on
// one another.
//
// A mass is told by its outline at the foot, which may have as many corners as it likes, inward ones too, how high
// it is, and how far each of its sides stands in at its head. The faces come from that, with whatever is sunk into
// them ( a niche, a panel, a slot for a mast ), and its top, as far as nothing stands on it.
import { type Vec, cross } from '../../vegetation/grown/Axis.ts';
import type { Area, Spot } from './Areas.ts';
import type { Stretch } from './Courses.ts';
import type { Corner } from './Roof.ts';
import { facesOfWalls, straightened } from './Faces.ts';
import type { Ground, Wall } from './Skeleton.ts';

/** Something sunk into a side of a mass: how far along that side its middle is, from the side's first corner at the foot; how wide it is at its foot and at its head; from where to where over the mass's foot, metres upright; how deep. `upright`: its back does not lean with the face. `of`: what its back is called, if it is not as the side is. */
export interface Recess { side: number; at: number; wide: number | readonly [ foot: number, head: number ]; foot: number; head: number; deep: number; upright?: boolean; of?: string }
/** A face with its own axes: `at` the first corner of its foot, as seen from outside, `along` it to the right, `up` it as it leans. `ends`: whether the face goes round an outward corner at its left and its right ( 1 ), an inward one ( - 1 ) or ends with no other ( 0 ); `square`: whether the two at that corner stand square to one another. `corners`: which corner of the outline each is. */
export interface MassFace { as: 'side' | 'top' | 'back' | 'cheek' | 'lintel' | 'sill'; of?: string; side: number; at: Vec; along: Vec; up: Vec; out: Vec; area: Area; high: number; ends: readonly [ number, number ]; square: readonly [ boolean, boolean ]; corners: readonly [ number, number ] }

const plus = ( a: Readonly<Vec>, b: Readonly<Vec>, k: number, c: Readonly<Vec> = b, l = 0 ): Vec => [ a[ 0 ] + b[ 0 ] * k + c[ 0 ] * l, a[ 1 ] + b[ 1 ] * k + c[ 1 ] * l, a[ 2 ] + b[ 2 ] * k + c[ 2 ] * l ];
const UPRIGHT: Vec = [ 0, 1, 0 ];
/** How far a side stands in at the head. */
const leanOf = ( { in: by = 0 }: Pick<Ground, 'in'>, side: number ): number => typeof by === 'number' ? by : by[ side % by.length ];
/** The outline of a mass so high over its foot: at its head if not said. */
export function ringAt( g: Ground, y = g.high ): Corner[] {

	const { corners, high } = g, n = corners.length, t = y / high, line = corners.map( ( [ x, z ], i ) => { const [ u, v ] = corners[ ( i + 1 ) % n ], l = Math.hypot( u - x, v - z ), d = [ ( u - x ) / l, ( v - z ) / l ], o = [ - d[ 1 ], d[ 0 ] ], by = leanOf( g, i ) * t; return { p: [ x - o[ 0 ] * by, z - o[ 1 ] * by ], d }; } );
	return corners.map( ( _, i ): Corner => { const a = line[ ( i + n - 1 ) % n ], b = line[ i ], det = a.d[ 0 ] * b.d[ 1 ] - a.d[ 1 ] * b.d[ 0 ]; if ( Math.abs( det ) < 1e-6 ) return [ b.p[ 0 ], b.p[ 1 ] ]; const k = ( ( b.p[ 0 ] - a.p[ 0 ] ) * b.d[ 1 ] - ( b.p[ 1 ] - a.p[ 1 ] ) * b.d[ 0 ] ) / det; return [ a.p[ 0 ] + a.d[ 0 ] * k, a.p[ 1 ] + a.d[ 1 ] * k ]; } );

}

/** Says of a place how high a mass stands there, up its leaning sides in steps an arm's length deep, or nothing outside it. */
export function heightOver( g: Ground ): ( x: number, z: number ) => number | null {

	const steps = Math.max( 4, Math.min( 80, Math.ceil( Math.max( ...g.corners.map( ( _, i ) => leanOf( g, i ) ) ) / 0.5 ) ) ), rings = Array.from( { length: steps + 1 }, ( _, k ) => ringAt( g, g.high * k / steps ) ), within = ( ring: readonly Corner[], x: number, z: number ): boolean => { let is = false; for ( let i = 0, j = ring.length - 1; i < ring.length; j = i ++ ) { const [ a, b ] = ring[ i ], [ c, d ] = ring[ j ]; if ( b > z !== d > z && x < ( c - a ) * ( z - b ) / ( d - b ) + a ) is = ! is; } return is; };
	return ( x, z ) => { if ( ! within( rings[ 0 ], x, z ) ) return null; let low = 0, high = steps + 1; while ( high - low > 1 ) { const k = ( low + high ) >> 1; if ( within( rings[ k ], x, z ) ) low = k; else high = k; } return g.foot + g.high * low / steps; };

}

/** What is common to every face round one hollow: whose side it is in. */
type Shared = Pick<MassFace, 'of' | 'side' | 'corners'>;
/** A flat face from its corners, the first two its foot from left to right as seen from outside. */
function faced( as: MassFace[ 'as' ], ring: readonly Vec[], shared: Shared ): MassFace {

	const [ p, q, , w ] = ring, d = Math.hypot( ...plus( q, p, - 1 ) ), along = plus( [ 0, 0, 0 ], plus( q, p, - 1 ), 1 / d ), o = cross( along, plus( w, p, - 1 ) ), ol = Math.hypot( ...o ), out: Vec = [ o[ 0 ] / ol, o[ 1 ] / ol, o[ 2 ] / ol ], up = cross( out, along ), corners = ring.map( ( r ): Spot => { const c = plus( r, p, - 1 ); return [ c[ 0 ] * along[ 0 ] + c[ 1 ] * along[ 1 ] + c[ 2 ] * along[ 2 ], c[ 0 ] * up[ 0 ] + c[ 1 ] * up[ 1 ] + c[ 2 ] * up[ 2 ] ]; } );
	return { as, at: p, along, up, out, area: { corners, holes: [] }, high: Math.max( ...corners.map( ( f ) => f[ 1 ] ) ), ends: [ 0, 0 ], square: [ true, true ], ...shared };

}
/** What is seen inside a hollow whose near edge and whose back lie so deep at each height, and what it takes out of the face. `at`: the place at the foot of the face its heights count from, under the middle of the hollow; `level`: the way out of the wall. */
function hollowed( at: Vec, along: Vec, level: Vec, { wide: [ w0, w1 ], foot: a, head: b, near, far }: { wide: readonly [ number, number ]; foot: number; head: number; near: ( y: number ) => number; far: ( y: number ) => number }, { back, lintel = true, called, shared }: { back: boolean; lintel?: boolean; called?: string; shared: Shared } ): MassFace[] {

	const half = [ w0 / 2, w1 / 2 ], place = ( e: number, y: number, d: number ): Vec => plus( [ at[ 0 ], at[ 1 ] + y, at[ 2 ] ], along, e * ( y === a ? half[ 0 ] : half[ 1 ] ), level, - d ), deep = ( y: number ) => Math.max( near( y ) + 0.001, far( y ) ), out: MassFace[] = [];
	if ( back ) out.push( faced( 'back', [ place( - 1, a, deep( a ) ), place( 1, a, deep( a ) ), place( 1, b, deep( b ) ), place( - 1, b, deep( b ) ) ], { ...shared, of: called ?? shared.of } ) );
	out.push( faced( 'cheek', [ place( - 1, a, near( a ) ), place( - 1, a, deep( a ) ), place( - 1, b, deep( b ) ), place( - 1, b, near( b ) ) ], shared ), faced( 'cheek', [ place( 1, a, deep( a ) ), place( 1, a, near( a ) ), place( 1, b, near( b ) ), place( 1, b, deep( b ) ) ], shared ) );
	if ( lintel && deep( b ) - near( b ) > 0.02 ) out.push( faced( 'lintel', [ place( - 1, b, deep( b ) ), place( 1, b, deep( b ) ), place( 1, b, near( b ) ), place( - 1, b, near( b ) ) ], shared ) );
	if ( a > 0.01 ) out.push( faced( 'sill', [ place( - 1, a, near( a ) ), place( 1, a, near( a ) ), place( 1, a, deep( a ) ), place( - 1, a, deep( a ) ) ], shared ) );
	return out;

}
const pair = ( w: Recess[ 'wide' ] ) => typeof w === 'number' ? [ w, w ] as const : w;

/** All faces of a mass. `over`: the outlines of what stands on it, left out of its top. */
export function facesOfMass( g: Ground, over: ReadonlyArray<readonly Corner[]> = [] ): MassFace[] {

	const { corners, foot, high, of, seen, recesses = [] } = g, n = corners.length, head = ringAt( g ), out: MassFace[] = [], turns = corners.map( ( c, i ) => { const a = corners[ ( i + n - 1 ) % n ], b = corners[ ( i + 1 ) % n ], u = [ c[ 0 ] - a[ 0 ], c[ 1 ] - a[ 1 ] ], v = [ b[ 0 ] - c[ 0 ], b[ 1 ] - c[ 1 ] ], l = Math.hypot( ...u ) * Math.hypot( ...v ); return { turn: ( u[ 1 ] * v[ 0 ] - u[ 0 ] * v[ 1 ] ) / l, cos: ( u[ 0 ] * v[ 0 ] + u[ 1 ] * v[ 1 ] ) / l }; } );
	for ( let i = 0; i < n; i ++ ) {

		if ( seen && ! seen.includes( i ) ) continue;
		const j = ( i + 1 ) % n, [ x, z ] = corners[ i ], [ u, v ] = corners[ j ], l = Math.hypot( u - x, v - z ), along: Vec = [ ( u - x ) / l, 0, ( v - z ) / l ], level: Vec = [ - along[ 2 ], 0, along[ 0 ] ], by = leanOf( g, i ), slope = Math.hypot( high, by ), k = slope / high, at: Vec = [ x, foot, z ], on = ( [ a, b ]: Corner ) => ( a - x ) * along[ 0 ] + ( b - z ) * along[ 2 ], shared = { of, side: i, corners: [ i, j ] as const };
		const ends = [ turns[ i ], turns[ j ] ].map( ( { turn } ) => turn > 0.05 ? 1 : turn < - 0.05 ? - 1 : 0 ) as [ number, number ], h = [ leanOf( g, ( i + n - 1 ) % n ), by, leanOf( g, j ) ].map( ( b ) => b / high ), angle = ( c: number, p: number, q: number ) => ( turns[ c ].cos + p * q ) / Math.hypot( 1, p ) / Math.hypot( 1, q ), square = [ Math.abs( angle( i, h[ 0 ], h[ 1 ] ) ) < 0.12, Math.abs( angle( j, h[ 1 ], h[ 2 ] ) ) < 0.12 ] as const, holes: Spot[][] = [];
		for ( const { at: m, wide, foot: a, head: b, deep, upright, of: called } of recesses.filter( ( r ) => r.side === i ) ) {

			// (an upright back meets the leaning face where that has come in as far)
			const top = upright && by > 0 ? Math.min( b, deep / by * high ) : b, near = ( y: number ) => by * y / high, w = pair( wide );
			out.push( ...hollowed( plus( at, along, m ), along, level, { wide: w, foot: a, head: top, near, far: ( y ) => upright ? deep : near( y ) + deep }, { back: true, lintel: b < high - 0.01, called, shared } ) );
			holes.push( [ [ m - w[ 0 ] / 2, a * k ], [ m + w[ 0 ] / 2, a * k ], [ m + w[ 1 ] / 2, top * k ], [ m - w[ 1 ] / 2, top * k ] ] );

		}
		const [ h0, h1 ] = [ on( head[ i ] ), on( head[ j ] ) ];
		out.push( { as: 'side', at, along, up: plus( [ 0, high / slope, 0 ], level, - by / slope ), out: plus( [ 0, by / slope, 0 ], level, high / slope ), area: { corners: h1 - h0 > 0.01 ? [ [ 0, 0 ], [ l, 0 ], [ h1, slope ], [ h0, slope ] ] : [ [ 0, 0 ], [ l, 0 ], [ ( h0 + h1 ) / 2, slope ] ], holes }, high: slope, ends, square, ...shared } );

	}
	const room = head.reduce( ( t, [ x, z ], i ) => { const [ u, v ] = head[ ( i + 1 ) % n ]; return t + ( u * z - x * v ) / 2; }, 0 );
	if ( room > 0.02 && ! g.bare ) out.push( { as: 'top', of, side: n, at: [ 0, foot + high, 0 ], along: [ 1, 0, 0 ], up: [ 0, 0, - 1 ], out: UPRIGHT, area: { corners: head.map( ( [ x, z ] ): Spot => [ x, - z ] ), holes: over.map( ( r ) => r.map( ( [ x, z ] ): Spot => [ x, - z ] ) ) }, high: 0, ends: [ 0, 0 ], square: [ true, true ], corners: [ 0, 0 ] } );
	return out;

}

/** Whether a face, whose first corner is `at`, is one side of a wall. */
function sideOf( { from: p, to: q, thick }: Stretch, at: Vec, along: Vec, long: number ): boolean {

	const d = [ q[ 0 ] - p[ 0 ], q[ 2 ] - p[ 2 ] ], l = Math.hypot( ...d ), m = [ at[ 0 ] + along[ 0 ] * long / 2 - p[ 0 ], at[ 2 ] + along[ 2 ] * long / 2 - p[ 2 ] ], far = ( m[ 0 ] * d[ 1 ] - m[ 1 ] * d[ 0 ] ) / l, on = ( m[ 0 ] * d[ 0 ] + m[ 1 ] * d[ 1 ] ) / l;
	return Math.abs( at[ 1 ] - p[ 1 ] ) < 1e-3 && Math.abs( Math.abs( far ) - thick / 2 ) < 2e-3 && Math.abs( along[ 0 ] * d[ 1 ] - along[ 2 ] * d[ 0 ] ) / l < 1e-3 && on > 0 && on < l;

}
/** All faces of walls that lean in on both sides, each metre up by `lean`, with openings that may be narrower at their heads and with niches in either side. */
export function facesOfLeaning( walls: readonly Wall[], lean = 0 ): MassFace[] {

	const out: MassFace[] = [], k = Math.hypot( 1, lean ), order = walls.flatMap( ( w ) => straightened( w ).map( ( one ) => ( { w, one } ) ) );
	let run = 0;
	for ( const { as, at, along, up: across, out: level, long, area, ends } of facesOfWalls( order.map( ( o ) => o.one ) ) ) {

		if ( as === 'jamb' || as === 'head' || as === 'sill' ) continue;
		if ( as === 'top' ) {

			const by = lean * ( at[ 1 ] - Math.min( ...walls.map( ( w ) => w.from[ 1 ] ) ) ), deep = Math.max( ...area.corners.map( ( c ) => c[ 1 ] ) );
			if ( deep > 2 * by ) out.push( { as: 'top', side: run, at, along, up: across, out: UPRIGHT, area: { corners: [ [ 0, by ], [ long, by ], [ long, deep - by ], [ 0, deep - by ] ], holes: [] }, high: 0, ends: [ 0, 0 ], square: [ true, true ], corners: [ 0, 0 ] } );
			continue;

		}
		run ++;
		// (at an outward corner it draws in as the other face leans, at an inward one it grows)
		const [ l, r ] = [ ends[ 0 ], ends[ 1 ] ].map( ( e ) => e === 0 ? - lean : lean ), into = ( [ x, y ]: Spot ): Spot => [ l * y + ( long - ( l + r ) * y ) * x / long, y * k ], own = as === 'end' ? undefined : order.find( ( { one } ) => sideOf( one, at, along, long ) ), shared = { of: own?.w.of, side: run, corners: [ 0, 1 ] as const }, holes: Spot[][] = [], near = ( y: number ) => lean * y;
		const spots = ( m: number, [ a, b ]: readonly [ number, number ], foot: number, head: number ): Spot[] => ( [ [ m - a / 2, foot ], [ m + a / 2, foot ], [ m + b / 2, head ], [ m - b / 2, head ] ] as const ).map( into );
		if ( own ) {

			const { one: { from, to, thick, holes: open = [] }, w } = own, same = ( to[ 0 ] - from[ 0 ] ) * along[ 0 ] + ( to[ 2 ] - from[ 2 ] ) * along[ 2 ] > 0, start = ( from[ 0 ] - at[ 0 ] ) * along[ 0 ] + ( from[ 2 ] - at[ 2 ] ) * along[ 2 ], on = ( s: number ) => start + ( same ? s : - s );
			for ( const { at: s, wide, narrows = 0, foot, head } of open ) {

				const m = on( s ), v = [ wide, wide - narrows ] as const;
				holes.push( spots( m, v, foot, head ) );
				if ( as === 'front' ) out.push( ...hollowed( plus( at, along, m ), along, level, { wide: v, foot, head, near, far: ( y ) => thick - lean * y }, { back: false, shared } ) );

			}
			for ( const { side, at: s, wide, foot, head, deep, of: called } of w.recesses ?? [] ) if ( ( side === 0 ) === ( as === 'front' ) ) {

				const m = on( s ), v = pair( wide );
				holes.push( spots( m, v, foot, head ) );
				out.push( ...hollowed( plus( at, along, m ), along, level, { wide: v, foot, head, near, far: ( y ) => near( y ) + deep }, { back: true, called, shared } ) );

			}

		}
		out.push( { as: 'side', at, along, up: plus( [ 0, 1 / k, 0 ], level, - lean / k ), out: plus( [ 0, lean / k, 0 ], level, 1 / k ), area: { corners: area.corners.map( into ), holes }, high: k * Math.max( ...area.corners.map( ( c ) => c[ 1 ] ) ), ends: [ ends[ 0 ] === 0 ? - 1 : 1, ends[ 1 ] === 0 ? - 1 : 1 ], square: [ true, true ], ...shared } );

	}
	return out;

}

/** An outline with shallow piers along its sides: `wide` each, `apart` from middle to middle, standing out by `out`. A side too short for one keeps as it is, and a pier stands at each corner where `corner` is given: that wide. */
export function buttressed( corners: readonly Corner[], { wide, apart, out, corner = 0, sides }: { wide: number; apart: number; out: number; corner?: number; sides?: readonly number[] } ): Corner[] {

	const n = corners.length;
	return corners.flatMap( ( [ x, z ], i ): Corner[] => {

		const [ u, v ] = corners[ ( i + 1 ) % n ], l = Math.hypot( u - x, v - z ), d = [ ( u - x ) / l, ( v - z ) / l ], o = [ - d[ 1 ], d[ 0 ] ], room = l - 2 * corner, m = Math.max( 0, Math.floor( ( room - ( apart - wide ) ) / apart + 1e-6 ) );
		if ( ! m || sides && ! sides.includes( i ) ) return [ [ x, z ] ];
		const put = ( s: number, t: number ): Corner => [ x + d[ 0 ] * s + o[ 0 ] * t, z + d[ 1 ] * s + o[ 1 ] * t ], step = room / m;
		return [ [ x, z ], ...Array.from( { length: m }, ( _, k ) => corner + ( k + 0.5 ) * step ).flatMap( ( s ) => [ put( s - wide / 2, 0 ), put( s - wide / 2, out ), put( s + wide / 2, out ), put( s + wide / 2, 0 ) ] ) ];

	} );

}

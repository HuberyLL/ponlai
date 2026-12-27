// Stones of any shape fitted to one another without a gap, as masons lay them who cut each stone to the bed
// that the last ones leave it.
//
// The plan does what they do. What is laid so far has an upper edge that goes up and down; the next stone goes
// into the lowest place of it, its underside cut to whatever lies there, with a notch where it reaches over a
// neighbour that stands a little higher. So no crack goes on for long, a small stone fills what two large ones
// left, and a stone has as many corners as it happens to meet. Then the corners are moved a little, each once
// for all the stones that meet in it, and the edges bend with them: how much says whether a wall is squared or
// a net of odd shapes.
//
// What is given first stays where it is: the openings, a lintel, the long and short stones of a corner. The rest
// is laid round them. A wall may be narrower at its head than at its foot, and its head may be a gable.
import type { Point } from '../../making/Drawing.ts';
import type { Spot } from './Areas.ts';

export interface FittedPlan {
	/** how long and how high a stone is as a rule, metres */
	size: readonly [ number, number ];
	/** 0: all much alike; 1: the largest are many times the smallest */
	mixed: number;
	/** 0: every edge level or upright; 1: none, and hardly a stone with only four corners */
	corners: number;
	/** how much larger the stones are at the foot than at the head, a share */
	heavier?: number;
	/** how high the stones of a course are that is laid first and level with the ground; none if not said */
	foot?: number;
	/** how far the uppermost stones stand over the head of the face at most, a share of a stone's height: no one has cut them level */
	ragged?: number;
}
/** What is there before the first stone: its foot and head, and where it begins and ends at each. `as`: a hole, or a stone of its own; `loose`: such a stone keeps only what lies on the edge of the face, its other sides are cut to its neighbours as any stone's are. */
export interface Fixed { as: string; loose?: boolean; foot: number; head: number; low: readonly [ number, number ]; high: readonly [ number, number ] }
/** The face that is to be filled, from 0 to `long` at its foot. `ends`: where it begins and ends so high up; `head`: an outline from left to right that cuts off what stands over it. */
export interface FittedFace { long: number; high: number; ends?: ( y: number ) => readonly [ number, number ]; head?: readonly Spot[]; fixed?: readonly Fixed[] }
/** A stone: its outline against the clock, in the face's metres; `as`: what it was given as. */
export interface FittedStone { line: Point[]; as?: string }

interface Seg { x0: number; x1: number; y: number }
const EPS = 1e-6, far = ( a: Point, b: Point ) => Math.hypot( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ] );
/** Neighbours of one height as one. */
const merged = ( line: readonly Seg[] ): Seg[] => { const out: Seg[] = []; for ( const s of line ) { if ( s.x1 - s.x0 < EPS ) continue; const last = out[ out.length - 1 ]; if ( last && Math.abs( last.y - s.y ) < EPS ) last.x1 = s.x1; else out.push( { ...s } ); } return out; };
/** What of an outline lies on the left of a line from `a` to `b`. */
export function leftOf( ring: readonly Point[], a: Spot, b: Spot ): Point[] {

	const u = b[ 0 ] - a[ 0 ], v = b[ 1 ] - a[ 1 ], side = ( [ x, y ]: Point ) => u * ( y - a[ 1 ] ) - v * ( x - a[ 0 ] );
	return ring.flatMap( ( p, i ): Point[] => { const q = ring[ ( i + 1 ) % ring.length ], s = side( p ), t = side( q ), k = s / ( s - t ), cut: Point[] = s < 0 !== t < 0 && Math.abs( s - t ) > 1e-12 ? [ [ p[ 0 ] + ( q[ 0 ] - p[ 0 ] ) * k, p[ 1 ] + ( q[ 1 ] - p[ 1 ] ) * k ] ] : []; return s < 0 ? cut : [ p, ...cut ]; } );

}
const areaOf = ( ring: readonly Point[] ): number => ring.reduce( ( t, p, i ) => { const q = ring[ ( i + 1 ) % ring.length ]; return t + ( p[ 0 ] * q[ 1 ] - q[ 0 ] * p[ 1 ] ) / 2; }, 0 );

/** The stones of a face from the foot up. `next` gives numbers from 0 to 1: the same ones, the same wall. */
export function fitted( { long, high, ends, head, fixed = [] }: FittedFace, { size: [ usualLong, usualHigh ], mixed, corners, heavier = 0, foot = 0, ragged = 0 }: FittedPlan, next: () => number ): FittedStone[] {

	const least = [ 0.34 * usualLong, 0.36 * usualHigh ] as const, step = 0.14 * usualHigh, stones: Array<{ ring: Point[]; as?: string }> = [];
	/** a number about 1, further from it the more mixed they are */
	const some = ( spread: number ) => Math.exp( ( next() + next() + next() - 1.5 ) * 1.35 * spread );
	const waiting = fixed.map( ( f ) => ( { ...f, x0: Math.min( f.low[ 0 ], f.high[ 0 ] ), x1: Math.max( f.low[ 1 ], f.high[ 1 ] ) } ) ).sort( ( p, q ) => p.foot - q.foot );
	let line: Seg[] = [ { x0: 0, x1: long, y: 0 } ];
	/** puts something down whose head is level: what lay under it is its underside */
	const lay = ( x0: number, x1: number, top: number, as?: string ): void => {

		const under = line.filter( ( s ) => s.x1 > x0 + EPS && s.x0 < x1 - EPS ).map( ( s ) => ( { x0: Math.max( s.x0, x0 ), x1: Math.min( s.x1, x1 ), y: s.y } ) );
		if ( as !== 'hole' ) stones.push( { ring: [ ...under.flatMap( ( s ): Point[] => [ [ s.x0, s.y ], [ s.x1, s.y ] ] ), [ x1, top ], [ x0, top ] ], as } );
		line = merged( [ ...line.flatMap( ( s ) => s.x1 <= x0 + EPS || s.x0 >= x1 - EPS ? [ s ] : [ { ...s, x1: Math.max( s.x0, x0 ) }, { ...s, x0: Math.min( s.x1, x1 ) } ] ), { x0, x1, y: top } ].sort( ( p, q ) => p.x0 - q.x0 ) );

	};
	for ( let guard = 0; guard < 60000; guard ++ ) {

		// (what is given goes in as soon as the wall is as high as its foot all along it)
		const i = waiting.findIndex( ( f ) => line.every( ( s ) => s.x1 <= f.x0 + EPS || s.x0 >= f.x1 - EPS || Math.abs( s.y - f.foot ) < 1e-4 ) );
		if ( i >= 0 ) { const [ f ] = waiting.splice( i, 1 ); lay( f.x0, f.x1, f.head, f.as ); continue; }
		let k = 0;
		line.forEach( ( s, j ) => { if ( s.y < line[ k ].y - EPS ) k = j; } );
		const at = line[ k ];
		if ( at.y > high - EPS ) break;
		const before = line[ k - 1 ], after = line[ k + 1 ], room = at.x1 - at.x0, grade = 1 + heavier * ( 0.5 - at.y / high ), big = some( 0.75 * mixed ) * grade;
		let wide = usualLong * big * some( 0.3 + 0.25 * mixed ), tall = usualHigh * big ** 0.8 * some( 0.16 + 0.3 * mixed ), x0 = at.x0, x1 = at.x1;
		if ( foot && at.y < EPS ) tall = foot * some( 0.05 );
		if ( wide < room - least[ 0 ] ) { if ( ( after ? after.y : Infinity ) > ( before ? before.y : Infinity ) || ! after && before && next() < 0.5 ) x0 = x1 - wide; else x1 = x0 + wide; }
		else wide = room;
		// (over a neighbour that stands a little higher: a notch is cut for it)
		for ( const e of [ - 1, 1 ] ) {

			const side = e < 0 ? before : after, meets = e < 0 ? x0 === at.x0 : x1 === at.x1;
			if ( ! side || ! meets || side.y - at.y > 0.5 * tall || side.y - at.y < 0.5 * step ) continue;
			const own = side.x1 - side.x0;
			if ( wide > least[ 0 ] && next() > 0.35 + 0.65 * corners ) continue;
			const part = own < 1.4 * least[ 0 ] ? own : Math.min( own - least[ 0 ] * 0.7, least[ 0 ] * ( 0.35 + 0.7 * next() ) );
			if ( e < 0 ) x0 -= part; else x1 += part;

		}
		const beneath = line.filter( ( s ) => s.x1 > x0 + EPS && s.x0 < x1 - EPS ), highest = Math.max( ...beneath.map( ( s ) => s.y ) );
		let top = Math.max( at.y + tall, highest + least[ 1 ] );
		// (no crack so narrow that no stone would fill it: level with the neighbour, or a step from it)
		for ( const s of line ) if ( ( Math.abs( s.x1 - x0 ) < EPS || Math.abs( s.x0 - x1 ) < EPS ) && Math.abs( top - s.y ) < step && s.y > highest + 0.6 * least[ 1 ] ) top = next() < 0.25 + 0.6 * corners ? s.y + ( top > s.y || s.y - step < highest + 0.5 * least[ 1 ] ? step : - step ) : s.y;
		if ( high - top < least[ 1 ] ) top = high + ragged * Math.min( usualHigh, 0.7 * ( x1 - x0 ) ) * next() ** 1.5;
		for ( const f of waiting ) if ( f.x1 > x0 + EPS && f.x0 < x1 - EPS && f.foot > at.y + EPS && top > f.foot - 0.8 * least[ 1 ] ) top = Math.min( top, f.foot );
		if ( top < highest + EPS ) {

			// (what is given begins just here: the stone keeps to its own place)
			[ x0, x1 ] = [ Math.max( x0, at.x0 ), Math.min( x1, at.x1 ) ];
			if ( top < at.y + EPS ) top = at.y + least[ 1 ];

		}
		lay( x0, x1, top );

	}

	// ---- one corner for all that meet in it
	const key = ( [ x, y ]: Point ) => `${ Math.round( x * 1e4 ) } ${ Math.round( y * 1e4 ) }`, nodes = new Map<string, { at: Point; to: Point; near: number }>();
	for ( const { ring } of stones ) for ( const p of ring ) if ( ! nodes.has( key( p ) ) ) nodes.set( key( p ), { at: p, to: p, near: Infinity } );
	const columns = new Map<number, Point[]>(), rows = new Map<number, Point[]>(), put = ( m: Map<number, Point[]>, k: number, p: Point ) => { const has = m.get( k ); if ( has ) has.push( p ); else m.set( k, [ p ] ); }, near = ( v: number ) => Math.round( v * 1e4 );
	for ( const { at } of nodes.values() ) { put( columns, near( at[ 0 ] ), at ); put( rows, near( at[ 1 ] ), at ); }
	for ( const [ m, k ] of [ [ columns, 1 ], [ rows, 0 ] ] as const ) for ( const all of m.values() ) all.sort( ( p, q ) => p[ k ] - q[ k ] );
	/** the corners of others that lie on an edge between two of its own */
	const between = ( p: Point, q: Point ): Point[] => { const upright = Math.abs( p[ 0 ] - q[ 0 ] ) < 1e-5, k = upright ? 1 : 0, all = ( upright ? columns.get( near( p[ 0 ] ) ) : rows.get( near( p[ 1 ] ) ) ) ?? [], lo = Math.min( p[ k ], q[ k ] ) + 1e-4, hi = Math.max( p[ k ], q[ k ] ) - 1e-4, on = all.filter( ( v ) => v[ k ] > lo && v[ k ] < hi ); return p[ k ] > q[ k ] ? on.reverse() : on; };
	const full = stones.map( ( { ring, as } ) => ( { as, ring: ring.filter( ( p, i ) => far( p, ring[ ( i + 1 ) % ring.length ] ) > 1e-4 ) } ) ).map( ( { ring, as } ) => ( { as, ring: ring.flatMap( ( p, i ) => [ p, ...between( p, ring[ ( i + 1 ) % ring.length ] ) ] ) } ) );
	for ( const { ring } of full ) ring.forEach( ( p, i ) => { const q = ring[ ( i + 1 ) % ring.length ], l = far( p, q ); for ( const v of [ p, q ] ) { const n = nodes.get( key( v ) ); if ( n ) n.near = Math.min( n.near, l ); } } );
	const holds = ( [ x, y ]: Point ): readonly [ number, number ] => {

		// (at an edge of the face, of an opening, of a given stone a corner moves along that edge or not at all)
		let a = 1, b = 1;
		if ( x < EPS || x > long - EPS ) a = 0;
		if ( y < EPS || y > high - EPS ) b = 0;
		for ( const f of fixed ) { if ( f.loose ) continue; const [ l, r ] = [ Math.min( f.low[ 0 ], f.high[ 0 ] ), Math.max( f.low[ 1 ], f.high[ 1 ] ) ]; if ( y > f.foot - EPS && y < f.head + EPS && x > l - EPS && x < r + EPS ) { if ( Math.abs( x - l ) < EPS || Math.abs( x - r ) < EPS ) a = 0; if ( Math.abs( y - f.foot ) < EPS || Math.abs( y - f.head ) < EPS ) b = 0; } }
		return [ a, b ];

	};
	// (the beds as a whole wander up and down and the joints lean, all of them together, and nothing of that is left at an edge)
	const shift = [ next(), next(), next(), next() ].map( ( v ) => 2 * Math.PI * v ), kept = fixed.filter( ( f ) => ! f.loose ).map( ( f ) => ( { x0: Math.min( f.low[ 0 ], f.high[ 0 ] ), x1: Math.max( f.low[ 1 ], f.high[ 1 ] ), y0: f.foot, y1: f.head } ) ), swayed = ( [ x, y ]: Point ): Point => {

		const off = Math.min( x, long - x, y, high - y, ...kept.map( ( f ) => Math.max( f.x0 - x, x - f.x1, f.y0 - y, y - f.y1 ) ) ), much = 0.12 * usualHigh * corners * Math.max( 0, Math.min( 1, off / usualHigh ) ), u = 2 * Math.PI * x / usualLong, v = 2 * Math.PI * y / usualHigh;
		return [ much * Math.sin( 0.36 * v + 0.13 * u + shift[ 0 ] ) + 0.5 * much * Math.sin( 0.19 * u + shift[ 1 ] ), much * Math.sin( 0.31 * u + 0.11 * v + shift[ 2 ] ) + 0.6 * much * Math.sin( 0.53 * u + shift[ 3 ] ) ];

	};
	for ( const n of nodes.values() ) { const [ a, b ] = holds( n.at ), most = Math.min( 0.3 * n.near, 0.3 * usualHigh ) * corners, t = 2 * Math.PI * next(), r = most * Math.sqrt( 0.45 + 0.55 * next() ), [ u, v ] = swayed( n.at ); n.to = [ n.at[ 0 ] + a * ( u + r * Math.cos( t ) ), n.at[ 1 ] + b * ( v + r * Math.sin( t ) ) ]; }
	// (a long edge is not quite straight either, and both stones have the same one)
	const middles = new Map<string, Point>(), bowed = ( p: Point, q: Point ): Point[] => {

		const l = far( p, q ), flat = holds( p ), other = holds( q );
		if ( corners < 0.05 || l < 0.45 * usualHigh || Math.abs( p[ 0 ] - q[ 0 ] ) < EPS && ! ( flat[ 0 ] || other[ 0 ] ) || Math.abs( p[ 1 ] - q[ 1 ] ) < EPS && ! ( flat[ 1 ] || other[ 1 ] ) ) return [];
		const turned = key( p ) > key( q ), [ a, b ] = turned ? [ q, p ] : [ p, q ], k = `${ key( a ) } ${ key( b ) }`;
		let m = middles.get( k );
		if ( ! m ) { const [ u, v ] = [ nodes.get( key( a ) )!.to, nodes.get( key( b ) )!.to ], t = 0.35 + 0.3 * next(), off = ( next() - 0.5 ) * 0.12 * l * corners; middles.set( k, m = [ u[ 0 ] + ( v[ 0 ] - u[ 0 ] ) * t - ( v[ 1 ] - u[ 1 ] ) / l * off, u[ 1 ] + ( v[ 1 ] - u[ 1 ] ) * t + ( v[ 0 ] - u[ 0 ] ) / l * off ] ); }
		return [ m ];

	};
	/** a place of the oblong the stones were laid in, in the face as it is: narrower toward its head, an opening's sides aslant */
	const into = ( [ x, y ]: Point ): Point => {

		for ( const f of fixed ) { const t = Math.max( 0, Math.min( 1, ( y - f.foot ) / ( f.head - f.foot ) ) ), [ l, r ] = [ Math.min( f.low[ 0 ], f.high[ 0 ] ), Math.max( f.low[ 1 ], f.high[ 1 ] ) ]; if ( y > f.foot - EPS && y < f.head + EPS ) { if ( Math.abs( x - l ) < 1e-5 ) x = f.low[ 0 ] + ( f.high[ 0 ] - f.low[ 0 ] ) * t; else if ( Math.abs( x - r ) < 1e-5 ) x = f.low[ 1 ] + ( f.high[ 1 ] - f.low[ 1 ] ) * t; } }
		if ( ! ends ) return [ x, y ];
		const [ a, b ] = ends( y );
		return [ a + ( b - a ) * x / long, y ];

	};
	return full.flatMap( ( { ring, as } ): FittedStone[] => {

		let out = ring.flatMap( ( p, i ) => [ nodes.get( key( p ) )!.to, ...bowed( p, ring[ ( i + 1 ) % ring.length ] ) ] ).map( into );
		if ( head ) for ( let i = 1; i < head.length; i ++ ) if ( out.length ) out = leftOf( out, head[ i ], head[ i - 1 ] );
		return out.length > 2 && areaOf( out ) > 0.02 * usualLong * usualHigh ? [ { line: out, as } ] : [];

	} );

}

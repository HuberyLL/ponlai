// How an energy rises and falls: one curve. All that moves in an effect follows from it (threads.wgsl). Where it
// rises, energy comes in from round about; where it stays, as much comes as goes, and it runs along its shape;
// where it falls, it flies off, the faster and the brighter the more of it goes at once.

/** The seconds since it began, and how much there is then: 1 when it is full. */
export type Point = readonly [ second: number, much: number ];

export interface Course {
	points: readonly Point[];
	/** at which second it waits until the event is over (Happening.ts `until`) */
	holds?: number;
}

/** It is there soon, stays as long as the event lasts, and is soon gone. */
export const steady: Course = { points: [ [ 0, 0 ], [ 0.5, 1 ], [ 1.4, 0 ] ], holds: 0.5 };
/** It gathers more and more for so many seconds, and is let go all at once. */
export const gathers = ( long: number, gone = 0.08 ): Course => ( { points: [ [ 0, 0 ], [ 0.45 * long, 0.2 ], [ 0.8 * long, 0.64 ], [ long, 1 ], [ long + gone, 0 ] ] } );
/** It strikes: a first faint sign, then all of it at once, again and again in the same place, and an afterglow. */
export const flashes: Course = { points: [ [ 0, 0 ], [ 0.1, 0.06 ], [ 0.125, 1 ], [ 0.17, 0.3 ], [ 0.21, 0.2 ], [ 0.225, 0.8 ], [ 0.28, 0.2 ], [ 0.33, 0.14 ], [ 0.345, 0.5 ], [ 0.42, 0.1 ], [ 0.8, 0 ] ] };
/** It is let go at the first moment, all of it. */
export const bursts = ( gone = 0.1 ): Course => ( { points: [ [ 0, 1 ], [ gone, 0 ] ] } );
/** It is full at first and wears away over so many seconds. */
export const wanes = ( long: number ): Course => ( { points: [ [ 0, 1 ], [ 0.12 * long, 0.96 ], [ 0.55 * long, 0.42 ], [ long, 0 ] ] } );

/** So many parts a course is reckoned in (shape.wgsl `MOMENTS`). */
export const PARTS = 512;

/** Energy that comes, or that goes: how much on the whole, when each share of it is due, seconds since the event began, and how fast it comes or goes just then, over all there can be, a second. */
export interface Flow { whole: number; due: Float32Array; rate: Float32Array }

/** A course worked out for one event. */
export interface Followed {
	/** how long it is, without its waiting; from which second and until which it waits; both are the same when it does not */
	long: number;
	holds: number;
	until: number;
	/** how much there is at each part of `long` */
	much: Float32Array;
	/** and what part of all that ever comes has come by then */
	come: Float32Array;
	comes: Flow;
	goes: Flow;
}

/** The slope of a curve through points that never overshoots them (Fritsch and Carlson, Monotone Piecewise Cubic Interpolation, 1980). */
function slopes( points: readonly Point[] ): number[] {

	const steep = points.slice( 1 ).map( ( [ t, v ], i ) => ( v - points[ i ][ 1 ] ) / Math.max( t - points[ i ][ 0 ], 1e-6 ) );
	return points.map( ( _, i ) => {

		const before = steep[ i - 1 ], after = steep[ i ];
		if ( before === undefined || after === undefined ) return before ?? after ?? 0;
		return before * after <= 0 ? 0 : 2 * before * after / ( before + after );

	} );

}

/** How much there is at a second of a course, without its waiting; `m`: its slopes. */
export function muchAt( { points }: Course, second: number, m = slopes( points ) ): number {

	const last = points.length - 1;
	if ( second <= points[ 0 ][ 0 ] ) return second < points[ 0 ][ 0 ] ? 0 : points[ 0 ][ 1 ];
	if ( second >= points[ last ][ 0 ] ) return points[ last ][ 1 ];
	const i = points.findIndex( ( _, k ) => k < last && second < points[ k + 1 ][ 0 ] ), [ t0, a ] = points[ i ], [ t1, b ] = points[ i + 1 ], long = t1 - t0, x = ( second - t0 ) / long;
	return ( 1 + 2 * x ) * ( 1 - x ) ** 2 * a + x * ( 1 - x ) ** 2 * long * m[ i ] + x * x * ( 3 - 2 * x ) * b + x * x * ( x - 1 ) * long * m[ i + 1 ];

}

/** How much there is at a second of an event, its waiting counted in; `lasts`: how long it is told to go on, seconds. */
export function thereAt( course: Course, second: number, lasts = Infinity ): number {

	const { holds } = course, until = holds === undefined ? 0 : Math.max( lasts, holds );
	return second < 0 ? 0 : muchAt( course, holds === undefined || second <= holds ? second : second < until ? holds : second - until + holds );

}

/** The second of an event at which most of it is let go. */
export function goneAt( { points, holds }: Course, lasts = Infinity ): number {

	if ( holds !== undefined ) return Math.max( lasts, holds );
	const most = Math.max( ...points.map( ( [ , much ] ) => much ) );
	return [ ...points ].reverse().find( ( [ , much ] ) => much === most )![ 0 ];

}

/** Works out what comes and goes, and when. `lasts`: how long the event is told to go on, seconds. */
export function followed( course: Course, lasts = Infinity ): Followed {

	const long = course.points.at( - 1 )![ 0 ], holds = course.holds ?? 0, until = course.holds === undefined ? 0 : Math.max( lasts, holds ), step = long / PARTS, m = slopes( course.points );
	const much = Float32Array.from( { length: PARTS + 1 }, ( _, i ) => Math.max( muchAt( course, i * step, m ), 0 ) ), real = ( own: number ) => own <= holds ? own : own + until - holds;
	const flow = ( way: 1 | - 1 ): Flow => {

		const rate = ( i: number ) => Math.max( way * ( much[ i + 1 ] - much[ i ] ) / step, 0 ), due = new Float32Array( PARTS ), fast = new Float32Array( PARTS ), sum = new Float32Array( PARTS + 1 );
		for ( let i = 0; i < PARTS; i ++ ) sum[ i + 1 ] = sum[ i ] + rate( i ) * step;
		const whole = sum[ PARTS ];
		for ( let j = 0, i = 0; j < PARTS; j ++ ) {

			const wanted = ( j + 0.5 ) / PARTS * whole;
			while ( i < PARTS - 1 && sum[ i + 1 ] < wanted ) i ++;
			due[ j ] = real( ( i + ( rate( i ) > 0 ? ( wanted - sum[ i ] ) / ( rate( i ) * step ) : 0 ) ) * step );
			fast[ j ] = rate( i );

		}
		return { whole, due, rate: fast };

	};
	const comes = flow( 1 ), come = new Float32Array( PARTS + 1 );
	for ( let i = 0; i < PARTS; i ++ ) come[ i + 1 ] = come[ i ] + ( comes.whole > 0 ? Math.max( much[ i + 1 ] - much[ i ], 0 ) / comes.whole : 1 );
	return { long, holds, until, much, come, comes, goes: flow( - 1 ) };

}

/** Until when there is something of it, seconds since it began; and the same of a course that has not been worked out: it is asked for every event in every frame. */
export const overBy = ( { long, holds, until }: Followed ) => long + until - holds;
export const overOf = ( { points, holds }: Course, lasts = Infinity ) => points.at( - 1 )![ 0 ] + ( holds === undefined ? 0 : Math.max( lasts, holds ) ) - ( holds ?? 0 );

/** How brightly it shines at a second, over how it does when it is full and stays so: what is there, and what has just been let go and has not cooled yet. (What stays full sends out in a second as much as it holds; what is let go sends out what it held while it cools, so what goes at once flashes.) */
export function shinesAt( { long, holds, until, much, goes }: Followed, second: number, cools: number ): number {

	const own = second < holds ? second : second < until ? holds : second - until + holds, x = own / long * PARTS, i = Math.min( Math.max( Math.floor( x ), 0 ), PARTS - 1 );
	let shines = own < 0 || own > long ? 0 : much[ i ] + ( much[ i + 1 ] - much[ i ] ) * Math.min( x - i, 1 );
	for ( let j = 0; j < PARTS; j += 4 ) {

		const ago = second - goes.due[ j ];
		if ( ago > 0 && goes.whole > 0 ) shines += goes.whole * 4 / PARTS * Math.exp( - ago / cools ) / cools;

	}
	return shines;

}

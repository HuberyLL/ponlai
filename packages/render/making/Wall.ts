// A wall that goes round: the side of a basket, a lantern's paper, whatever is told by a line from the middle of its
// foot upward and by how round it is, seen from above. It stands along y.
import { type Vec, cross, unit } from '../vegetation/grown/Axis.ts';
import type { Point } from './Drawing.ts';

export interface Wall {
	/** its line: how far from the middle, along x, and how high, metres, from the foot up; `straight`: its corners stay corners */
	line: readonly Point[];
	straight?: boolean;
	/** how deep it is against how wide, and how square it is seen from above: 2 is round, more goes toward a box */
	deep?: number;
	square?: number;
}

export interface Standing {
	/** how long its line is, metres */
	long: number;
	/** The place so far along its line at an angle round it, the way out there and the way on along the line. */
	at: ( s: number, angle: number ) => { p: Vec; out: Vec; up: Vec };
	/** how far it is round it at that height, metres */
	round: ( s: number ) => number;
	/** how far from the middle and how high the line is */
	line: ( s: number ) => Point;
}

export function wallOf( { line, straight, deep = 1, square = 2 }: Wall ): Standing {

	const n = line.length, near = ( i: number ) => line[ Math.max( 0, Math.min( n - 1, i ) ) ], fine: Point[] = [];
	for ( let i = 0; i + 1 < n; i ++ ) for ( let k = 0; k < ( straight ? 1 : 24 ); k ++ ) {

		const t = k / 24, a = near( i - 1 ), b = near( i ), c = near( i + 1 ), d = near( i + 2 ), w = ( e: 0 | 1 ) => 0.5 * ( 2 * b[ e ] + ( c[ e ] - a[ e ] ) * t + ( 2 * a[ e ] - 5 * b[ e ] + 4 * c[ e ] - d[ e ] ) * t * t + ( 3 * b[ e ] - a[ e ] - 3 * c[ e ] + d[ e ] ) * t ** 3 );
		fine.push( [ Math.max( 0, w( 0 ) ), w( 1 ) ] );

	}
	fine.push( line[ n - 1 ] as Point );
	const run = [ 0 ];
	for ( let i = 1; i < fine.length; i ++ ) run.push( run[ i - 1 ] + Math.hypot( fine[ i ][ 0 ] - fine[ i - 1 ][ 0 ], fine[ i ][ 1 ] - fine[ i - 1 ][ 1 ] ) );
	const long = run[ run.length - 1 ], on = ( s: number ): Point => {

		let i = 1;
		while ( i < run.length - 1 && run[ i ] < s ) i ++;
		// (beyond its ends it goes on as it went)
		const f = ( s - run[ i - 1 ] ) / ( run[ i ] - run[ i - 1 ] || 1 );
		return [ fine[ i - 1 ][ 0 ] + ( fine[ i ][ 0 ] - fine[ i - 1 ][ 0 ] ) * f, fine[ i - 1 ][ 1 ] + ( fine[ i ][ 1 ] - fine[ i - 1 ][ 1 ] ) * f ];

	};
	const place = ( s: number, angle: number ): Vec => {

		const [ r, h ] = on( s ), c = Math.cos( angle ), d = Math.sin( angle ), k = r * ( Math.abs( c ) ** square + Math.abs( d ) ** square ) ** ( - 1 / square );
		return [ k * c, h, k * d * deep ];

	};
	const less = ( a: Vec, b: Vec ): Vec => [ a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ];
	return { long, line: on, round: ( s ) => 2 * Math.PI * on( s )[ 0 ] * ( 1 + deep ) / 2, at: ( s, angle ) => {

		const e = 0.001, up = unit( less( place( s + e, angle ), place( s - e, angle ) ) ), about = unit( less( place( s, angle + e ), place( s, angle - e ) ) );
		return { p: place( s, angle ), up, out: unit( cross( up, about ) ) };

	} };

}

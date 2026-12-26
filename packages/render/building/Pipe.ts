// What is long and round and goes from place to place: a drain with its bends, a handrail, a cable that
// sags between its clips. A sheet (Sheet.ts) is rolled round a line in space, so whatever a sheet may
// have, waves, scratches, coats, a pipe may have too.
import { cross, dot, mix, unit } from '../vegetation/grown/Axis.ts';
import type { Vec } from '../vegetation/grown/Axis.ts';
import type { GrownMesh } from '../vegetation/grown/GrownMesh.ts';
import { type Sheet, growSheet } from './Sheet.ts';

/** A line in space as something is rolled round it: at so many metres along it, where it is and two directions square to it. */
export interface Way { long: number; at: ( s: number ) => { p: Vec; side: Vec; up: Vec } }

const minus = ( a: Readonly<Vec>, b: Readonly<Vec> ): Vec => [ a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ], between = ( a: Readonly<Vec>, b: Readonly<Vec>, t: number ): Vec => [ mix( a[ 0 ], b[ 0 ], t ), mix( a[ 1 ], b[ 1 ], t ), mix( a[ 2 ], b[ 2 ], t ) ];

/** The way through some places. `back`: where the seam of what is rolled round it lies, which should be where nobody looks. */
export function wayOf( points: readonly Vec[], back: Readonly<Vec> = [ 0.013, 0.017, - 1 ] ): Way {

	const n = points.length, run = [ 0 ], sides: Vec[] = [], ways = points.map( ( _, i ) => unit( minus( points[ Math.min( n - 1, i + 1 ) ], points[ Math.max( 0, i - 1 ) ] ) ) );
	let side: Vec = [ - back[ 0 ], - back[ 1 ], - back[ 2 ] ];
	for ( let i = 0; i < n; i ++ ) {

		if ( i ) run.push( run[ i - 1 ] + Math.hypot( ...minus( points[ i ], points[ i - 1 ] ) ) );
		// (carried along without turning round the line)
		const t = ways[ i ], d = dot( side, t );
		side = unit( [ side[ 0 ] - d * t[ 0 ], side[ 1 ] - d * t[ 1 ], side[ 2 ] - d * t[ 2 ] ] );
		sides.push( side );

	}
	let at = 1;
	return { long: run[ n - 1 ], at: ( s ) => {

		while ( at > 1 && run[ at - 1 ] > s ) at --;
		while ( at < n - 1 && run[ at ] < s ) at ++;
		const f = Math.max( 0, Math.min( 1, ( s - run[ at - 1 ] ) / ( run[ at ] - run[ at - 1 ] || 1 ) ) ), t = unit( between( ways[ at - 1 ], ways[ at ], f ) ), e = unit( between( sides[ at - 1 ], sides[ at ], f ) );
		return { p: between( points[ at - 1 ], points[ at ], f ), side: e, up: cross( t, e ) };

	} };

}

/** A line whose corners are bent to a radius, as a tube is. */
export function bentAt( points: readonly Vec[], radius: number, steps = 14 ): Vec[] {

	const out: Vec[] = [ points[ 0 ] ];
	for ( let i = 1; i + 1 < points.length; i ++ ) {

		const b = points[ i ], back = unit( minus( points[ i - 1 ], b ) ), on = unit( minus( points[ i + 1 ], b ) ), turn = Math.PI - Math.acos( Math.max( - 1, Math.min( 1, dot( back, on ) ) ) );
		if ( turn < 1e-3 ) continue;
		// (the middle of the round lies on the line that halves the corner)
		const t = radius * Math.tan( turn / 2 ), half = unit( [ back[ 0 ] + on[ 0 ], back[ 1 ] + on[ 1 ], back[ 2 ] + on[ 2 ] ] ), m = Math.hypot( radius, t );
		for ( let k = 0; k <= steps; k ++ ) {

			const p = Math.sin( ( 1 - k / steps ) * turn ) / Math.sin( turn ), q = Math.sin( k / steps * turn ) / Math.sin( turn );
			out.push( [ 0, 1, 2 ].map( ( e ) => b[ e ] + m * half[ e ] + p * ( back[ e ] * t - m * half[ e ] ) + q * ( on[ e ] * t - m * half[ e ] ) ) as Vec );

		}

	}
	return [ ...out, points[ points.length - 1 ] ];

}

/** A smooth line through some places, as something limp takes it. */
export function limp( points: readonly Vec[], steps = 14 ): Vec[] {

	const out: Vec[] = [], n = points.length, near = ( i: number ) => points[ Math.max( 0, Math.min( n - 1, i ) ) ];
	for ( let i = 0; i + 1 < n; i ++ ) for ( let k = 0; k < steps; k ++ ) {

		const t = k / steps, a = near( i - 1 ), b = near( i ), c = near( i + 1 ), d = near( i + 2 );
		out.push( [ 0, 1, 2 ].map( ( e ) => 0.5 * ( 2 * b[ e ] + ( c[ e ] - a[ e ] ) * t + ( 2 * a[ e ] - 5 * b[ e ] + 4 * c[ e ] - d[ e ] ) * t * t + ( 3 * b[ e ] - a[ e ] - 3 * c[ e ] + d[ e ] ) * t ** 3 ) ) as Vec );

	}
	return [ ...out, points[ n - 1 ] ];

}

/** A sheet rolled round a line: a tube with a wall where the sheet has a thickness, a bar, a wire or a cable where it has none. `radius` may change along it and round it, metres and radians. */
export function growPipe( mesh: GrownMesh, n: Sheet, way: Way, r: number, seed: number, radius: ( s: number, a: number ) => number = () => r ): void {

	growSheet( mesh, n, [ way.long, 2 * Math.PI * r ], ( u, v ) => {

		const s = u + way.long / 2, a = v / r, { p, side, up } = way.at( s ), q = radius( s, a ), c = q * Math.cos( a ), d = q * Math.sin( a );
		return [ p[ 0 ] + c * side[ 0 ] + d * up[ 0 ], p[ 1 ] + c * side[ 1 ] + d * up[ 1 ], p[ 2 ] + c * side[ 2 ] + d * up[ 2 ] ];

	}, seed );

}

/** The radius of something solid: over the last of its length, at both ends, it draws in to nothing. */
export const drawnIn = ( r: number, long: number, over = 0.6 * r ) => ( s: number ): number => r * Math.sqrt( Math.max( 1e-4, 1 - ( 1 - Math.max( 0, Math.min( 1, Math.min( s, long - s ) / over ) ) ) ** 2 ) );

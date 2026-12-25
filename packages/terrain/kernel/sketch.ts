// Where something happens, drawn as lines and areas: the hand that steers a recipe.
//
// A sketch is data ( points in metres and widths ) and becomes a weight from 0 to 1 over the plane.
import { layered, ramp } from './maths.ts';

export type Sketch =
	| { line: [ number, number ][]; width: number; rough?: number }
	| { area: [ number, number ][]; edge: number; rough?: number };

function toSegment( x: number, z: number, a: [ number, number ], b: [ number, number ] ): number {

	const dx = b[ 0 ] - a[ 0 ], dz = b[ 1 ] - a[ 1 ];
	let t = ( ( x - a[ 0 ] ) * dx + ( z - a[ 1 ] ) * dz ) / ( dx * dx + dz * dz );
	t = t < 0 ? 0 : t > 1 ? 1 : t;
	const ex = x - a[ 0 ] - dx * t, ez = z - a[ 1 ] - dz * t;
	return Math.sqrt( ex * ex + ez * ez );

}

/** the weight of a sketch at a place; `rough` metres of noise keep its edge from looking drawn */
export function weigh( s: Sketch, x: number, z: number, seed: number ): number {

	const r = s.rough ?? 0;
	const px = x + r * layered( x, z, 1400, 4, seed + 11 ), pz = z + r * layered( x, z, 1400, 4, seed + 12 );
	let d = Infinity;
	if ( 'line' in s ) {

		for ( let k = 1; k < s.line.length; k ++ ) d = Math.min( d, toSegment( px, pz, s.line[ k - 1 ], s.line[ k ] ) );
		return 1 - ramp( 0, s.width, d );

	}
	let inside = false;
	for ( let k = 0, n = s.area.length; k < n; k ++ ) {

		const a = s.area[ k ], b = s.area[ ( k + 1 ) % n ];
		d = Math.min( d, toSegment( px, pz, a, b ) );
		if ( ( a[ 1 ] > pz ) !== ( b[ 1 ] > pz ) && px < a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * ( pz - a[ 1 ] ) / ( b[ 1 ] - a[ 1 ] ) ) inside = ! inside;

	}
	return inside ? ramp( 0, s.edge, d ) : 0;

}

// Where something happens, drawn as lines, areas and scattered spots: the hand that steers a recipe.
//
// A sketch is data ( points in metres and widths ) and becomes a weight from 0 to 1 over the plane.
import { hash, layered, mix, ramp } from './maths.ts';

export type Sketch =
	| { line: [ number, number ][]; width: number; rough?: number }
	| { area: [ number, number ][]; edge: number; rough?: number }
	| { spots: Spots; within?: Sketch; rough?: number }
	/** all of several: each place has the weight of the one that weighs most there */
	| { any: Sketch[]; rough?: undefined };

/** Many round places, large and small. */
export interface Spots {
	/** about one to a square so wide, metres, in so great a share of the squares: towards the edge of the sketch they are within fewer and smaller */
	apart: number;
	share: number;
	/** from the middle to the edge, metres: few come near the larger number, and what is small weighs less */
	wide: [ number, number ];
	/** so great a share of them is a ring round an empty middle */
	rings?: number;
}

function toSegment( x: number, z: number, a: [ number, number ], b: [ number, number ] ): number {

	const dx = b[ 0 ] - a[ 0 ], dz = b[ 1 ] - a[ 1 ];
	// ( two points in one place are no way at all )
	let t = dx || dz ? ( ( x - a[ 0 ] ) * dx + ( z - a[ 1 ] ) * dz ) / ( dx * dx + dz * dz ) : 0;
	t = t < 0 ? 0 : t > 1 ? 1 : t;
	const ex = x - a[ 0 ] - dx * t, ez = z - a[ 1 ] - dz * t;
	return Math.sqrt( ex * ex + ez * ez );

}

function spotted( { apart, share, wide, rings }: Spots, within: Sketch | undefined, x: number, z: number, seed: number ): number {

	const far = Math.ceil( wide[ 1 ] / apart ), i = Math.floor( x / apart ), j = Math.floor( z / apart ), k = 10 * Math.round( apart );
	let most = 0;
	for ( let b = j - far; b <= j + far; b ++ ) for ( let a = i - far; a <= i + far; a ++ ) {

		const mx = ( a + 0.1 + 0.8 * hash( a, b, k, seed ) ) * apart, mz = ( b + 0.1 + 0.8 * hash( a, b, k + 1, seed ) ) * apart, dx = x - mx, dz = z - mz, d2 = dx * dx + dz * dz;
		if ( d2 > wide[ 1 ] * wide[ 1 ] ) continue;
		const here = within ? weigh( within, mx, mz, seed ) : 1;
		if ( hash( a, b, k + 2, seed ) >= share * here ) continue;
		const size = hash( a, b, k + 3, seed ) * hash( a, b, k + 4, seed ) * here, w = mix( ...wide, size ), d = Math.sqrt( d2 ) / w;
		if ( d >= 1 ) continue;
		const y = hash( a, b, k + 5, seed ) < ( rings ?? 0 ) ? ramp( 0.25, 0.62, d ) * ( 1 - ramp( 0.62, 1, d ) ) : 1 - ramp( 0, 1, d );
		most = Math.max( most, y * ( 0.25 + 0.75 * Math.sqrt( w / wide[ 1 ] ) ) );

	}
	return most;

}

/** from the least x and z to the greatest, metres */
export type Box = [ number, number, number, number ];
const boxes = new WeakMap<object, Box>();

/** how far a place is from a line through points, or from one that closes, metres */
export function toLines( points: [ number, number ][], closed: boolean, x: number, z: number ): number {

	let d = Infinity;
	for ( let k = closed ? 0 : 1, n = points.length; k < n; k ++ ) d = Math.min( d, toSegment( x, z, points[ ( k || n ) - 1 ], points[ k ] ) );
	return d;

}

/** whether a place lies inside an outline */
export function inside( points: [ number, number ][], x: number, z: number ): boolean {

	let is = false;
	for ( let k = 0, n = points.length; k < n; k ++ ) {

		const a = points[ k ], b = points[ ( k + 1 ) % n ];
		if ( ( a[ 1 ] > z ) !== ( b[ 1 ] > z ) && x < a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * ( z - a[ 1 ] ) / ( b[ 1 ] - a[ 1 ] ) ) is = ! is;

	}
	return is;

}

/** the box round points */
function boxOf( points: [ number, number ][] ): Box {

	let b = boxes.get( points );
	if ( ! b ) {

		b = [ Infinity, Infinity, - Infinity, - Infinity ];
		for ( const [ u, v ] of points ) b = [ Math.min( b[ 0 ], u ), Math.min( b[ 1 ], v ), Math.max( b[ 2 ], u ), Math.max( b[ 3 ], v ) ];
		boxes.set( points, b );

	}
	return b;

}

/** how far outside the box round its points a sketch may still weigh something: no noise brings in what lies further off */
const margin = ( s: Exclude<Sketch, { any: Sketch[] } | { spots: Spots }> ): number => ( 'line' in s ? s.width : 0 ) + 1.5 * ( s.rough ?? 0 );

/** Whether a place lies beyond that: most places do, and need no closer look. */
function beyond( points: [ number, number ][], more: number, x: number, z: number ): boolean {

	const b = boxOf( points );
	return x < b[ 0 ] - more || z < b[ 1 ] - more || x > b[ 2 ] + more || z > b[ 3 ] + more;

}

/** The box that a sketch weighs nothing outside of. */
export function reachOf( s: Sketch ): Box {

	if ( 'any' in s ) return s.any.map( reachOf ).reduce( ( a, b ) => [ Math.min( a[ 0 ], b[ 0 ] ), Math.min( a[ 1 ], b[ 1 ] ), Math.max( a[ 2 ], b[ 2 ] ), Math.max( a[ 3 ], b[ 3 ] ) ], [ Infinity, Infinity, - Infinity, - Infinity ] );
	const more = 'spots' in s ? s.spots.wide[ 1 ] + 1.5 * ( s.rough ?? 0 ) : margin( s ), b: Box = 'spots' in s ? s.within ? reachOf( s.within ) : [ - Infinity, - Infinity, Infinity, Infinity ] : boxOf( 'line' in s ? s.line : s.area );
	return [ b[ 0 ] - more, b[ 1 ] - more, b[ 2 ] + more, b[ 3 ] + more ];

}

/** the weight of a sketch at a place; `rough` metres of noise keep its edge from looking drawn */
export function weigh( s: Sketch, x: number, z: number, seed: number ): number {

	if ( 'any' in s ) return s.any.reduce( ( most, one ) => most < 1 ? Math.max( most, weigh( one, x, z, seed ) ) : 1, 0 );
	const r = s.rough ?? 0;
	if ( 'spots' in s ) return spotted( s.spots, s.within, x + r * layered( x, z, 0.8 * s.spots.wide[ 1 ], 5, seed + 13 ), z + r * layered( x, z, 0.8 * s.spots.wide[ 1 ], 5, seed + 14 ), seed );
	if ( beyond( 'line' in s ? s.line : s.area, margin( s ), x, z ) ) return 0;
	const px = x + r * layered( x, z, 1400, 4, seed + 11 ), pz = z + r * layered( x, z, 1400, 4, seed + 12 );
	if ( 'line' in s ) return 1 - ramp( 0, s.width, toLines( s.line, false, px, pz ) );
	return inside( s.area, px, pz ) ? ramp( 0, s.edge, toLines( s.area, true, px, pz ) ) : 0;

}

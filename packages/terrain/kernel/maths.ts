// Numbers that come out the same on every machine: only + - * /, sqrt, floor and whole-number hashing.
//
// Math.sin, pow, exp, hypot and their like may differ in the last digit from one browser to the
// next, and a world grown from a seed must not.

/** uniform in [ 0, 1 ) for three whole numbers and a seed */
export function hash( a: number, b: number, c: number, seed: number ): number {

	let h = Math.imul( a | 0, 0x27d4eb2d ) ^ Math.imul( b | 0, 0x165667b1 ) ^ Math.imul( c | 0, 0x9e3779b1 ) ^ Math.imul( seed | 0, 0x85ebca77 );
	h = Math.imul( h ^ ( h >>> 15 ), 0x2c1b3c6d );
	h = Math.imul( h ^ ( h >>> 12 ), 0x297a2d39 );
	return ( ( h ^ ( h >>> 15 ) ) >>> 0 ) / 4294967296;

}

export const clamp = ( v: number, a: number, b: number ): number => v < a ? a : v > b ? b : v;

export const mix = ( a: number, b: number, t: number ): number => a + ( b - a ) * t;

/** 0 up to a, 1 from b on, with level ends */
export function ramp( a: number, b: number, v: number ): number {

	const t = clamp( ( v - a ) / ( b - a ), 0, 1 );
	return t * t * ( 3 - 2 * t );

}

/** the larger of two, their corner rounded over a width of k */
export function roundMax( a: number, b: number, k: number ): number {

	const d = k - Math.abs( a - b );
	return Math.max( a, b ) + ( d > 0 ? d * d / ( 4 * k ) : 0 );

}

/** the height of a cone of a volume whose side lies at a slope */
export function coneOf( volume: number, slope: number ): number {

	const v = 3 * volume * slope * slope / 3.141592653589793;
	let y = 10;
	for ( let r = 0; r < 40; r ++ ) y = ( 2 * y + v / ( y * y ) ) / 3;
	return y;

}

const GX = [ 1, 0.92388, 0.70711, 0.38268, 0, - 0.38268, - 0.70711, - 0.92388, - 1, - 0.92388, - 0.70711, - 0.38268, 0, 0.38268, 0.70711, 0.92388 ];
const GY = [ 0, 0.38268, 0.70711, 0.92388, 1, 0.92388, 0.70711, 0.38268, 0, - 0.38268, - 0.70711, - 0.92388, - 1, - 0.92388, - 0.70711, - 0.38268 ];

/** smooth noise over a plane, about [ -1, 1 ], one bump to a unit */
export function noise( x: number, y: number, seed: number ): number {

	const i = Math.floor( x ), j = Math.floor( y ), u = x - i, v = y - j;
	const a = u * u * u * ( u * ( u * 6 - 15 ) + 10 ), b = v * v * v * ( v * ( v * 6 - 15 ) + 10 );
	const g00 = hash( i, j, 0, seed ) * 16 | 0, g10 = hash( i + 1, j, 0, seed ) * 16 | 0;
	const g01 = hash( i, j + 1, 0, seed ) * 16 | 0, g11 = hash( i + 1, j + 1, 0, seed ) * 16 | 0;
	const p = GX[ g00 ] * u + GY[ g00 ] * v, q = GX[ g10 ] * ( u - 1 ) + GY[ g10 ] * v;
	const r = GX[ g01 ] * u + GY[ g01 ] * ( v - 1 ), s = GX[ g11 ] * ( u - 1 ) + GY[ g11 ] * ( v - 1 );
	return 1.42 * mix( mix( p, q, a ), mix( r, s, a ), b );

}

/** noise with `octaves` finer and weaker copies on it; octaves below `width` metres are left out */
export function layered( x: number, y: number, size: number, octaves: number, seed: number, width = 0 ): number {

	let sum = 0, weight = 1, total = 0;
	for ( let o = 0; o < octaves; o ++ ) {

		if ( size > 2 * width || o === 0 ) sum += weight * noise( x / size, y / size, seed + o * 101 );
		total += weight;
		weight *= 0.5;
		size *= 0.5;

	}
	return sum / total;

}

/** smooth noise in space, about [ -1, 1 ] */
export function noise3( x: number, y: number, z: number, seed: number ): number {

	const i = Math.floor( x ), j = Math.floor( y ), k = Math.floor( z ), u = x - i, v = y - j, w = z - k;
	const a = u * u * ( 3 - 2 * u ), b = v * v * ( 3 - 2 * v ), c = w * w * ( 3 - 2 * w );
	const s = seed ^ Math.imul( k, 0x5bd1e995 ), t = seed ^ Math.imul( k + 1, 0x5bd1e995 );
	const lo = mix( mix( hash( i, j, k, s ), hash( i + 1, j, k, s ), a ), mix( hash( i, j + 1, k, s ), hash( i + 1, j + 1, k, s ), a ), b );
	const hi = mix( mix( hash( i, j, k + 1, t ), hash( i + 1, j, k + 1, t ), a ), mix( hash( i, j + 1, k + 1, t ), hash( i + 1, j + 1, k + 1, t ), a ), b );
	return 2 * mix( lo, hi, c ) - 1;

}

// The directions light is asked from: points on the sun's disc, and pieces of the sky.
//
// All of the light is asked the same way: what stands in this direction, and how bright is it. The
// sun is a few directions close together with much light each; the sky is many directions, each with
// little. The sets are fixed, so that the same moment always gives the same picture.

export type Vec = readonly [ number, number, number ];

const GOLDEN = Math.PI * ( 3 - Math.sqrt( 5 ) );
/** Half the angle the sun (and the moon) takes up in the sky, radians. */
export const DISC = 0.53 / 2 * Math.PI / 180;

export const dot = ( a: Vec, b: Vec ): number => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ];
export const cross = ( a: Vec, b: Vec ): Vec => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];
export const unit = ( a: Vec ): Vec => {

	const l = Math.hypot( ...a );
	return [ a[ 0 ] / l, a[ 1 ] / l, a[ 2 ] / l ];

};
export const along = ( a: Vec, d: Vec, t: number ): Vec => [ a[ 0 ] + d[ 0 ] * t, a[ 1 ] + d[ 1 ] * t, a[ 2 ] + d[ 2 ] * t ];

/** Two axes square to a direction: the first level, the second as near upright as it can be. */
export function frameOf( d: Vec ): { u: Vec; v: Vec } {

	const u = unit( Math.abs( d[ 1 ] ) > 0.9999 ? [ 1, 0, 0 ] : cross( [ 0, 1, 0 ], d ) );
	return { u, v: cross( d, u ) };

}

/** Toward the sun: `height` over the horizon and `way` from the east by the north, degrees. */
export function sunward( height: number, way: number ): Vec {

	const e = height * Math.PI / 180, w = way * Math.PI / 180;
	return [ Math.cos( e ) * Math.cos( w ), Math.sin( e ), - Math.cos( e ) * Math.sin( w ) ];

}

/** `count` directions spread evenly over a disc in the sky, seen under `radius` radians. */
export function discDirections( toward: Vec, count: number, radius = DISC ): Vec[] {

	const { u, v } = frameOf( toward );
	return Array.from( { length: count }, ( _, i ) => {

		const r = Math.tan( radius ) * Math.sqrt( ( i + 0.5 ) / count ), a = i * GOLDEN;
		return unit( along( along( toward, u, r * Math.cos( a ) ), v, r * Math.sin( a ) ) );

	} );

}

/** `count` directions spread evenly over the upper half of the sphere: each stands for the same piece of sky. */
export function skyDirections( count: number ): Vec[] {

	return Array.from( { length: count }, ( _, i ) => {

		const y = ( i + 0.5 ) / count, r = Math.sqrt( 1 - y * y ), a = i * GOLDEN;
		return [ r * Math.cos( a ), y, r * Math.sin( a ) ];

	} );

}

/** The nine spherical harmonics of the second order (volume.wgsl `termsOf`). */
export const termsOf = ( [ x, y, z ]: Vec ): number[] => [ 0.282095, 0.488603 * y, 0.488603 * z, 0.488603 * x, 1.092548 * x * y, 1.092548 * y * z, 0.315392 * ( 3 * z * z - 1 ), 1.092548 * x * z, 0.546274 * ( x * x - y * y ) ];

/** What turns sums of light times each term over the upper half of the sphere into the terms that
 * draw that half best: the inverse of how much the terms have in common there, 9 by 9. */
export function halfFit(): Float32Array {

	const N = 9, all = skyDirections( 4096 ), rows = Array.from( { length: N }, ( _, i ) => Array.from( { length: 2 * N }, ( _, j ) => + ( j === i + N ) ) );
	for ( const d of all ) {

		const t = termsOf( d );
		for ( let i = 0; i < N; i ++ ) for ( let j = 0; j < N; j ++ ) rows[ i ][ j ] += t[ i ] * t[ j ] * 2 * Math.PI / all.length;

	}
	for ( let i = 0; i < N; i ++ ) {

		let best = i;
		for ( let k = i + 1; k < N; k ++ ) if ( Math.abs( rows[ k ][ i ] ) > Math.abs( rows[ best ][ i ] ) ) best = k;
		[ rows[ i ], rows[ best ] ] = [ rows[ best ], rows[ i ] ];
		const lead = rows[ i ][ i ];
		rows[ i ] = rows[ i ].map( ( v ) => v / lead );
		for ( let k = 0; k < N; k ++ ) if ( k !== i ) {

			const f = rows[ k ][ i ];
			rows[ k ] = rows[ k ].map( ( v, j ) => v - f * rows[ i ][ j ] );

		}

	}
	return Float32Array.from( rows.flatMap( ( r ) => r.slice( N ) ) );

}

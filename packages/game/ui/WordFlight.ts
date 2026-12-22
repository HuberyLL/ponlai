// The flight of words through the air: its curve, its ease and its sway.

/** On screen (interface px), with the path's direction there (unnormalised). */
export interface FlightPoint { x: number; y: number; tx: number; ty: number }

// cubic-bezier( 0.45, 0, 0.25, 1 ), solved for x by a few Newton steps
export function ease( x: number ): number {

	const bx = ( t: number ) => 3 * ( 1 - t ) * ( 1 - t ) * t * 0.45 + 3 * ( 1 - t ) * t * t * 0.25 + t * t * t;
	const dx = ( t: number ) => 3 * ( 1 - t ) * ( 1 - t ) * 0.45 + 6 * ( 1 - t ) * t * ( 0.25 - 0.45 ) + 3 * t * t * ( 1 - 0.25 );
	let t = x;
	for ( let k = 0; k < 6; k ++ ) {

		const d = dx( t );
		if ( Math.abs( d ) < 1e-6 ) break;
		t = Math.min( Math.max( t - ( bx( t ) - x ) / d, 0 ), 1 );

	}
	return 3 * ( 1 - t ) * t * t + t * t * t;

}

/** `a` runs 0 to 1; each control point is [ x, y ]. */
export function along( p0: readonly number[], p1: readonly number[], p2: readonly number[], p3: readonly number[], a: number, out: FlightPoint ): FlightPoint {

	const v = 1 - a;
	out.x = v * v * v * p0[ 0 ] + 3 * v * v * a * p1[ 0 ] + 3 * v * a * a * p2[ 0 ] + a * a * a * p3[ 0 ];
	out.y = v * v * v * p0[ 1 ] + 3 * v * v * a * p1[ 1 ] + 3 * v * a * a * p2[ 1 ] + a * a * a * p3[ 1 ];
	out.tx = 3 * v * v * ( p1[ 0 ] - p0[ 0 ] ) + 6 * v * a * ( p2[ 0 ] - p1[ 0 ] ) + 3 * a * a * ( p3[ 0 ] - p2[ 0 ] );
	out.ty = 3 * v * v * ( p1[ 1 ] - p0[ 1 ] ) + 6 * v * a * ( p2[ 1 ] - p1[ 1 ] ) + 3 * a * a * ( p3[ 1 ] - p2[ 1 ] );
	return out;

}

/** -1 to 1, swelling in mid-flight and gone at either end; `turns` times across the path from
 * `phase`. */
export function swing( a: number, turns: number, phase: number ): number {

	return Math.sin( 2 * Math.PI * turns * a + phase ) * Math.sin( Math.PI * a );

}

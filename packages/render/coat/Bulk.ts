// A beast as a few rods with round ends, one for each of its largest parts: what the light from round about is kept from by it.
import type { Triple } from './Carried.ts';

/** `bone`: what it goes with; its two ends as the body stands at rest, and how thick it is, metres. */
export interface Limb { bone: number; a: Triple; b: Triple; thick: number }
/** so many of them at the most, and so few points make none */
const MOST = 18, FEWEST = 24;

/**
 * One for each bone that carries much of the skin: along the way that the points it carries lie farthest apart. ( A skin has hundreds of thousands of
 * points, and a herd comes between two pictures: so nothing is made for each of them. )
 */
export function limbsOf( { position, bone, share }: { position: Float32Array; bone: Uint8Array; share: Uint8Array }, bones: number ): Limb[] {

	const points = position.length / 3, own = new Uint8Array( points ), many = new Float64Array( bones ), mid = new Float64Array( bones * 3 ), spread = new Float64Array( bones * 6 );
	for ( let i = 0; i < points; i ++ ) {

		let most = i * 4;
		for ( let k = i * 4 + 1; k < i * 4 + 4; k ++ ) if ( share[ k ] > share[ most ] ) most = k;
		const b = own[ i ] = bone[ most ];
		many[ b ] ++;
		for ( let k = 0; k < 3; k ++ ) mid[ b * 3 + k ] += position[ i * 3 + k ];

	}
	for ( let b = 0; b < bones; b ++ ) for ( let k = 0; k < 3; k ++ ) mid[ b * 3 + k ] /= many[ b ] || 1;
	for ( let i = 0; i < points; i ++ ) {

		const b = own[ i ], x = position[ i * 3 ] - mid[ b * 3 ], y = position[ i * 3 + 1 ] - mid[ b * 3 + 1 ], z = position[ i * 3 + 2 ] - mid[ b * 3 + 2 ], o = b * 6;
		spread[ o ] += x * x; spread[ o + 1 ] += x * y; spread[ o + 2 ] += x * z; spread[ o + 3 ] += y * y; spread[ o + 4 ] += y * z; spread[ o + 5 ] += z * z;

	}
	const way = new Float64Array( bones * 3 ), low = new Float64Array( bones ), high = new Float64Array( bones ), off = new Float64Array( bones );
	for ( let b = 0; b < bones; b ++ ) {

		const [ xx, xy, xz, yy, yz, zz ] = spread.subarray( b * 6, b * 6 + 6 );
		let x = 0.5, y = 0.6, z = 0.7;
		for ( let t = 0; t < 40; t ++ ) { const u = xx * x + xy * y + xz * z, v = xy * x + yy * y + yz * z, w = xz * x + yz * y + zz * z, l = Math.hypot( u, v, w ) || 1; x = u / l; y = v / l; z = w / l; }
		way.set( [ x, y, z ], b * 3 );

	}
	for ( let i = 0; i < points; i ++ ) {

		const b = own[ i ], x = position[ i * 3 ] - mid[ b * 3 ], y = position[ i * 3 + 1 ] - mid[ b * 3 + 1 ], z = position[ i * 3 + 2 ] - mid[ b * 3 + 2 ], on = x * way[ b * 3 ] + y * way[ b * 3 + 1 ] + z * way[ b * 3 + 2 ];
		if ( on < low[ b ] ) low[ b ] = on;
		if ( on > high[ b ] ) high[ b ] = on;
		off[ b ] += Math.sqrt( Math.max( x * x + y * y + z * z - on * on, 0 ) );

	}
	const limbs = Array.from( many.keys() ).filter( ( b ) => many[ b ] >= FEWEST ).map( ( b ) => {

		const long = high[ b ] - low[ b ], thick = Math.min( off[ b ] / many[ b ], long / 2 ), end = ( on: number ): Triple => [ 0, 1, 2 ].map( ( k ) => mid[ b * 3 + k ] + way[ b * 3 + k ] * on ) as unknown as Triple;
		return { bone: b, a: end( Math.min( low[ b ] + thick, 0 ) ), b: end( Math.max( high[ b ] - thick, 0 ) ), thick, large: thick * long };

	} );
	return limbs.sort( ( p, q ) => q.large - p.large ).slice( 0, MOST ).map( ( { bone, a, b, thick } ) => ( { bone, a, b, thick } ) );

}

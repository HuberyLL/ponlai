// A beast as a few rods with round ends, one for each of its largest parts: what the light from round about is kept from by it.
import type { Triple } from './Carried.ts';

/** `bone`: what it goes with; its two ends as the body stands at rest, and how thick it is, metres. */
export interface Limb { bone: number; a: Triple; b: Triple; thick: number }
/** so many of them at the most, and so few points make none */
const MOST = 18, FEWEST = 24;

/** One for each bone that carries much of the skin: along the way that the points it carries lie farthest apart. */
export function limbsOf( { position, bone, share }: { position: Float32Array; bone: Uint8Array; share: Uint8Array }, bones: number ): Limb[] {

	const own: number[][] = Array.from( { length: bones }, () => [] );
	for ( let i = 0; i < position.length / 3; i ++ ) {

		let most = 0;
		for ( let k = 1; k < 4; k ++ ) if ( share[ i * 4 + k ] > share[ i * 4 + most ] ) most = k;
		own[ bone[ i * 4 + most ] ].push( i );

	}
	const limbs = own.flatMap( ( those, b ) => {

		if ( those.length < FEWEST ) return [];
		const at = ( i: number, k: number ): number => position[ i * 3 + k ], n = those.length, mid = [ 0, 1, 2 ].map( ( k ) => those.reduce( ( s, i ) => s + at( i, k ), 0 ) / n ), c = [ 0, 1, 2 ].map( ( r ) => [ 0, 1, 2 ].map( ( k ) => those.reduce( ( s, i ) => s + ( at( i, r ) - mid[ r ] ) * ( at( i, k ) - mid[ k ] ), 0 ) / n ) );
		let way = [ 0.5, 0.6, 0.7 ];
		for ( let t = 0; t < 40; t ++ ) { const v = c.map( ( row ) => row[ 0 ] * way[ 0 ] + row[ 1 ] * way[ 1 ] + row[ 2 ] * way[ 2 ] ), l = Math.hypot( ...v ) || 1; way = v.map( ( x ) => x / l ); }
		let low = 0, high = 0, off = 0;
		for ( const i of those ) { const d = [ 0, 1, 2 ].map( ( k ) => at( i, k ) - mid[ k ] ), on = d[ 0 ] * way[ 0 ] + d[ 1 ] * way[ 1 ] + d[ 2 ] * way[ 2 ]; low = Math.min( low, on ); high = Math.max( high, on ); off += Math.sqrt( Math.max( Math.hypot( ...d ) ** 2 - on * on, 0 ) ) / n; }
		const thick = Math.min( off, ( high - low ) / 2 ), end = ( on: number ): Triple => [ mid[ 0 ] + way[ 0 ] * on, mid[ 1 ] + way[ 1 ] * on, mid[ 2 ] + way[ 2 ] * on ];
		return [ { bone: b, a: end( Math.min( low + thick, 0 ) ), b: end( Math.max( high - thick, 0 ) ), thick, large: thick * ( high - low ) } ];

	} );
	return limbs.sort( ( p, q ) => q.large - p.large ).slice( 0, MOST ).map( ( { bone, a, b, thick } ) => ( { bone, a, b, thick } ) );

}

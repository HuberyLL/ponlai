// The mosaic of living crusts over a rock: each has settled at a place and grown outward from it
// until it met another.
//
// So a crust has a middle and a margin, and the margin is where it is thin, rounded and pale; where
// two meet they stand against one another with a seam between. Two of a kind that flows together have
// none: they are one crust.
import { noise3 } from '../util/noise.ts';
import type { Vec } from '../vegetation/grown/Axis.ts';
import type { Hull } from './Hull.ts';

/** A crust that has settled: where, which way the rock faces there, how far it has grown, metres. */
export interface Settled { p: Vec; n: Vec; radius: number; kind: number; own: number }

/** Which of them each point of the skin belongs to ( -1: none ), and how far it is from that one's margin, metres. `flows`: whether two of a kind grow into one. */
export function mosaic( hull: Hull, settled: readonly Settled[], ragged: number, flows: ( kind: number ) => boolean ): { which: Int32Array; margin: Float32Array } {

	const { position: p, normals: n, count } = hull, widest = settled.reduce( ( most, s ) => Math.max( most, s.radius ), 0.01 ), cell = widest * 1.25, grid = new Map<number, number[]>();
	const key = ( i: number, j: number, k: number ) => ( ( i + 1024 ) * 2048 + j + 1024 ) * 2048 + k + 1024, which = new Int32Array( count ).fill( - 1 ), margin = new Float32Array( count ).fill( - 1 );
	// (each is listed in every cell it reaches)
	settled.forEach( ( s, at ) => {

		const r = s.radius * 1.3 + 0.05 * ragged, lo = s.p.map( ( v ) => Math.floor( ( v - r ) / cell ) ), hi = s.p.map( ( v ) => Math.floor( ( v + r ) / cell ) );
		for ( let i = lo[ 0 ]; i <= hi[ 0 ]; i ++ ) for ( let j = lo[ 1 ]; j <= hi[ 1 ]; j ++ ) for ( let k = lo[ 2 ]; k <= hi[ 2 ]; k ++ ) {

			const q = key( i, j, k ), list = grid.get( q );
			if ( list ) list.push( at );
			else grid.set( q, [ at ] );

		}

	} );
	const reach: number[] = [], near: number[] = [];
	for ( let i = 0; i < count; i ++ ) {

		const x = p[ i * 3 ], y = p[ i * 3 + 1 ], z = p[ i * 3 + 2 ], list = grid.get( key( Math.floor( x / cell ), Math.floor( y / cell ), Math.floor( z / cell ) ) );
		if ( ! list ) continue;
		// (they grow faster here than there, so no margin runs round: the place is read a little beside where it is)
		const a = 0.05 * ragged, b = 0.016 * ragged, at: Vec = [
			x + a * noise3( x * 13, y * 13, z * 13 + 3 ) + b * noise3( x * 47, y * 47 + 9, z * 47 ),
			y + a * noise3( x * 13 + 31, y * 13, z * 13 ) + b * noise3( x * 47 + 17, y * 47, z * 47 ),
			z + a * noise3( x * 13, y * 13 + 57, z * 13 ) + b * noise3( x * 47, y * 47, z * 47 + 23 ),
		];
		let best = - 9, own = - 1;
		reach.length = near.length = 0;
		for ( const k of list ) {

			const s = settled[ k ], d2 = ( at[ 0 ] - s.p[ 0 ] ) ** 2 + ( at[ 1 ] - s.p[ 1 ] ) ** 2 + ( at[ 2 ] - s.p[ 2 ] ) ** 2;
			if ( d2 > 1.7 * s.radius * s.radius ) continue;
			// (a crust grows round an edge slowly: what faces another way is further off)
			const face = n[ i * 3 ] * s.n[ 0 ] + n[ i * 3 + 1 ] * s.n[ 1 ] + n[ i * 3 + 2 ] * s.n[ 2 ], out = s.radius - Math.sqrt( d2 ) * ( 1 + 0.35 * ( 1 - face ) );
			reach.push( out );
			near.push( k );
			if ( out > best ) {

				best = out;
				own = k;

			}

		}
		if ( best <= - 0.012 ) continue;
		let next = - 9;
		const { kind } = settled[ own ];
		for ( let q = 0; q < near.length; q ++ ) if ( near[ q ] !== own && reach[ q ] > next && ! ( settled[ near[ q ] ].kind === kind && flows( kind ) ) ) next = reach[ q ];
		which[ i ] = own;
		margin[ i ] = Math.min( best, ( best - next ) / 2 );

	}
	return { which, margin };

}

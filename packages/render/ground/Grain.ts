// The finest of a stone's or a soil's face, below what its mesh can carry: a square tile that repeats without
// a seam, laid on from three sides. It holds how high each texel stands and how light it is; both come from the
// same things (waves of every size, packed grains, holes, hairline cracks), so what lies low is dark.
import { smoothstep } from '../util/noise.ts';
import { chance } from './Mass.ts';

export interface GrainNumbers {
	/** the tile's side, metres, and its texels a side */
	side: number;
	texels: number;
	/** waves of every size: the longest, its height, metres, and how fast the height falls with the length */
	rough: { length: number; high: number; fall: number };
	/** packed grains: their size, how high they stand, metres, how far their tones differ, and the share of
	 * places that have one */
	grains: readonly { size: number; high: number; differ: number; share: number }[];
	/** holes: how far apart, their least and largest radius, metres, how deep against it, and their share */
	pits: readonly { every: number; radius: readonly [ number, number ]; deep: number; share: number }[];
	/** hairline cracks: the size of the pieces between them, their width and depth, metres, and their share */
	cracks?: { size: number; width: number; deep: number; share: number };
	/** how much darker the lowest places are than the highest, and how much the tone wanders by itself */
	shade: number;
	stain: number;
}

export interface Grain {
	side: number;
	texels: number;
	/** metres above the mean */
	height: Float32Array;
	/** what the colour is multiplied by, about 1 */
	tone: Float32Array;
}

const wrap = ( i: number, n: number ): number => ( ( i % n ) + n ) % n;
const cellKey = ( i: number, j: number, n: number, seed: number ): number => Math.imul( wrap( i, n ), 73856093 ) ^ Math.imul( wrap( j, n ), 19349663 ) ^ seed;

/** Gradient noise that repeats after `n` cells. */
function waves( u: number, v: number, n: number, seed: number ): number {

	const i = Math.floor( u ), j = Math.floor( v ), x = u - i, y = v - j;
	const corner = ( a: number, b: number ): number => {

		const t = chance( cellKey( i + a, j + b, n, seed ), 1 ) * 6.283185;
		return Math.cos( t ) * ( x - a ) + Math.sin( t ) * ( y - b );

	};
	const f = x * x * x * ( x * ( x * 6 - 15 ) + 10 ), g = y * y * y * ( y * ( y * 6 - 15 ) + 10 );
	const a = corner( 0, 0 ), b = corner( 1, 0 ), c = corner( 0, 1 ), d = corner( 1, 1 );
	return ( a + ( b - a ) * f + ( c + ( d - c ) * f - a - ( b - a ) * f ) * g ) * 1.5;

}

export function growGrain( n: GrainNumbers, seed: number ): Grain {

	const { side, texels: N } = n, height = new Float32Array( N * N ), tone = new Float32Array( N * N ).fill( 1 ), texel = side / N;
	const each = ( f: ( u: number, v: number, at: number ) => void ): void => {

		for ( let j = 0, at = 0; j < N; j ++ ) for ( let i = 0; i < N; i ++, at ++ ) f( ( i + 0.5 ) / N, ( j + 0.5 ) / N, at );

	};
	for ( let l = n.rough.length, k = 0; l > 2 * texel; l /= 1.93, k ++ ) {

		const cells = Math.max( 1, Math.round( side / l ) ), high = n.rough.high * ( l / n.rough.length ) ** n.rough.fall;
		each( ( u, v, at ) => { height[ at ] += high * waves( u * cells, v * cells, cells, seed + k * 101 ); } );

	}
	n.grains.forEach( ( g, k ) => {

		const cells = Math.round( side / g.size ), s = seed + 1009 + k * 211;
		each( ( u, v, at ) => {

			const x = u * cells, y = v * cells, i = Math.floor( x ), j = Math.floor( y );
			let best = Infinity, next = Infinity, key = 0;
			for ( let b = j - 1; b <= j + 1; b ++ ) for ( let a = i - 1; a <= i + 1; a ++ ) {

				const h = cellKey( a, b, cells, s ), dx = a + chance( h, 2 ) - x, dy = b + chance( h, 3 ) - y, d = dx * dx + dy * dy;
				if ( d < best ) {

					next = best;
					best = d;
					key = h;

				} else if ( d < next ) next = d;

			}
			if ( chance( key, 4 ) > g.share ) return;
			const round = smoothstep( 0, 0.45, Math.sqrt( next ) - Math.sqrt( best ) );
			height[ at ] += g.high * round * ( 0.5 + chance( key, 5 ) );
			tone[ at ] *= 1 + g.differ * ( chance( key, 6 ) * 2 - 1 ) * round;

		} );

	} );
	n.pits.forEach( ( p, k ) => {

		const cells = Math.round( side / p.every ), s = seed + 5003 + k * 307;
		each( ( u, v, at ) => {

			const x = u * cells, y = v * cells, i = Math.floor( x ), j = Math.floor( y );
			let deep = 0;
			for ( let b = j - 1; b <= j + 1; b ++ ) for ( let a = i - 1; a <= i + 1; a ++ ) {

				const h = cellKey( a, b, cells, s );
				if ( chance( h, 4 ) >= p.share ) continue;
				const r = ( p.radius[ 0 ] + ( p.radius[ 1 ] - p.radius[ 0 ] ) * chance( h, 5 ) ** 3 ) / p.every, dx = a + chance( h, 2 ) - x, dy = ( b + chance( h, 3 ) - y ) * ( 0.7 + 0.6 * chance( h, 6 ) ), d = ( dx * dx + dy * dy ) / ( r * r );
				if ( d < 1 ) deep = Math.max( deep, r * p.every * p.deep * ( 1 - d ) );

			}
			height[ at ] -= deep;

		} );

	} );
	if ( n.cracks ) {

		const c = n.cracks, cells = Math.round( side / c.size ), s = seed + 9001;
		each( ( u, v, at ) => {

			const x = u * cells + 0.35 * waves( u * cells * 3, v * cells * 3, cells * 3, s ), y = v * cells + 0.35 * waves( u * cells * 3, v * cells * 3, cells * 3, s + 1 ), i = Math.floor( x ), j = Math.floor( y );
			let best = Infinity, next = Infinity, mine = 0, other = 0;
			for ( let b = j - 1; b <= j + 1; b ++ ) for ( let a = i - 1; a <= i + 1; a ++ ) {

				const h = cellKey( a, b, cells, s ), dx = a + chance( h, 2 ) - x, dy = b + chance( h, 3 ) - y, d = Math.sqrt( dx * dx + dy * dy );
				if ( d < best ) {

					next = best;
					other = mine;
					best = d;
					mine = h;

				} else if ( d < next ) {

					next = d;
					other = h;

				}

			}
			if ( chance( mine ^ other, 7 ) < c.share ) height[ at ] -= c.deep * ( 1 - smoothstep( 0, 1, ( next - best ) * c.size / c.width ) );

		} );

	}
	let mean = 0, spread = 0;
	for ( const h of height ) mean += h / height.length;
	for ( const h of height ) spread += ( h - mean ) ** 2 / height.length;
	spread = Math.sqrt( spread ) || 1;
	const cells = Math.round( side / ( n.rough.length * 1.7 ) );
	each( ( u, v, at ) => {

		height[ at ] -= mean;
		const t = Math.max( - 2.5, Math.min( 1.5, height[ at ] / spread ) );
		tone[ at ] *= Math.max( 0.15, 1 + n.shade * t * 0.4 + n.stain * ( waves( u * cells, v * cells, cells, seed + 71 ) + 0.5 * waves( u * cells * 2, v * cells * 2, cells * 2, seed + 72 ) ) );

	} );
	return { side, texels: N, height, tone };

}

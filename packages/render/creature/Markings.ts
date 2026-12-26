// The stripes and the spots of a coat, laid on the skin itself, so that they run round a leg and over a back
// without a seam.
//
// Stripes are waves that lie across the way the coat flows: each of many places on the skin has its own wave, in a small
// round of it, and lets its phase be drawn by its neighbours' ( phasor noise, Tricard et al. 2019 ). Where they do not quite
// agree a stripe forks or ends, as on a tiger. Spots are scattered evenly and each has its own size and outline.
import { mulberry32, noise3 } from '../util/noise.ts';
import type { Skin } from './Skin.ts';
import { clamp, cross, dot, smooth, squareTo, unit, type Vec } from './Vec.ts';

export interface Stripes {
	/** from one to the next, and how broad one is against that, in the kind's unit and as a share */
	apart: number;
	wide: number;
	/** how far they swerve from lying straight across, degrees, and over what length a swerve lasts */
	swerve?: [ number, number ];
	/** how unlike their breadths are, 0 to 1: they swell, thin out and break */
	uneven?: number;
	soft?: number;
}

export interface Spots {
	apart: number;
	/** a spot's breadth against how far they stand apart, and how unlike they are, 0 to 1 */
	size: number;
	uneven?: number;
	/** a ring with a paler middle: the share of it that is open; and how much of the ring is broken off */
	open?: number;
	broken?: number;
	/** how much longer than broad, along the coat's way */
	long?: number;
	soft?: number;
}

/** Places on the skin about `apart` from each other: points of it, taken by chance, each keeping others off. */
function scattered( skin: Skin, apart: number, seed: number ): number[] {

	const P = skin.position, n = P.length / 3, rng = mulberry32( seed ), order = Uint32Array.from( { length: n }, ( _, i ) => i ), box = new Map<number, number[]>(), out: number[] = [], key = ( x: number, y: number, z: number ) => ( x + 1024 ) * 4194304 + ( y + 1024 ) * 2048 + z + 1024;
	for ( let i = n - 1; i > 0; i -- ) { const j = Math.floor( rng() * ( i + 1 ) ), t = order[ i ]; order[ i ] = order[ j ]; order[ j ] = t; }
	for ( const i of order ) {

		const x = P[ i * 3 ], y = P[ i * 3 + 1 ], z = P[ i * 3 + 2 ], X = Math.floor( x / apart ), Y = Math.floor( y / apart ), Z = Math.floor( z / apart );
		let free = true;
		for ( let a = - 1; free && a <= 1; a ++ ) for ( let b = - 1; free && b <= 1; b ++ ) for ( let c = - 1; free && c <= 1; c ++ ) for ( const o of box.get( key( X + a, Y + b, Z + c ) ) ?? [] ) if ( ( P[ o * 3 ] - x ) ** 2 + ( P[ o * 3 + 1 ] - y ) ** 2 + ( P[ o * 3 + 2 ] - z ) ** 2 < apart * apart ) { free = false; break; }
		if ( ! free ) continue;
		out.push( i );
		const k = key( X, Y, Z ), b = box.get( k );
		if ( b ) b.push( i ); else box.set( k, [ i ] );

	}
	return out;

}

/** The places near a point, by boxes `reach` broad. */
function nearby( skin: Skin, places: number[], reach: number ) {

	const P = skin.position, box = new Map<number, number[]>(), key = ( x: number, y: number, z: number ) => ( x + 1024 ) * 4194304 + ( y + 1024 ) * 2048 + z + 1024, at = ( v: number ) => Math.floor( v / reach );
	places.forEach( ( i, k ) => { const q = key( at( P[ i * 3 ] ), at( P[ i * 3 + 1 ] ), at( P[ i * 3 + 2 ] ) ), b = box.get( q ); if ( b ) b.push( k ); else box.set( q, [ k ] ); } );
	return ( x: number, y: number, z: number, go: ( k: number ) => void ) => { for ( let a = - 1; a <= 1; a ++ ) for ( let b = - 1; b <= 1; b ++ ) for ( let c = - 1; c <= 1; c ++ ) for ( const k of box.get( key( at( x ) + a, at( y ) + b, at( z ) + c ) ) ?? [] ) go( k ); };

}

const vec = ( a: Float32Array, i: number ): Vec => [ a[ i * 3 ], a[ i * 3 + 1 ], a[ i * 3 + 2 ] ];

/** How much of each point lies in a stripe. */
export function stripesOn( skin: Skin, { apart, wide, swerve = [ 14, 5 ], uneven = 0.5, soft = 0.12 }: Stripes, seed: number ): Float32Array {

	// ( the right half is the left one's mirror nearly, not quite: each side is laid by itself )
	const P = skin.position, N = skin.normal, n = P.length / 3, reach = 1.5 * apart, places = scattered( skin, 0.62 * apart, seed ), near = nearby( skin, places, 2 * reach ), rng = mulberry32( seed + 5 ), W = 2 * Math.PI / apart, turn = swerve[ 0 ] * Math.PI / 180, long = swerve[ 1 ] * apart;
	const way = places.map( ( i ) => { const nn = vec( N, i ), f = squareTo( vec( skin.away, i ), nn ), s = cross( nn, f ), a = turn * 1.6 * noise3( P[ i * 3 ] / long + seed, P[ i * 3 + 1 ] / long, P[ i * 3 + 2 ] / long ); return unit( [ 0, 1, 2 ].map( ( k ) => f[ k ] * Math.cos( a ) + s[ k ] * Math.sin( a ) ) as Vec ); } ), face = places.map( ( i ) => vec( N, i ) );
	let phase = places.map( ( i ) => W * skin.far[ i ] + 1.2 * ( rng() - 0.5 ) );
	/** The waves of all places near a point, added up. */
	const sum = ( x: number, y: number, z: number, nn: Vec, but: number ): [ number, number ] => {

		let re = 0, im = 0;
		near( x, y, z, ( k ) => {

			if ( k === but ) return;
			const o = places[ k ] * 3, d: Vec = [ x - P[ o ], y - P[ o + 1 ], z - P[ o + 2 ] ], r = ( d[ 0 ] ** 2 + d[ 1 ] ** 2 + d[ 2 ] ** 2 ) / ( reach * reach );
			if ( r > 4 ) return;
			const like = dot( nn, face[ k ] );
			if ( like < 0.1 ) return;
			const w = Math.exp( - 1.6 * r ) * like, a = phase[ k ] + W * dot( d, way[ k ] );
			re += w * Math.cos( a ); im += w * Math.sin( a );

		} );
		return [ re, im ];

	};
	for ( let pass = 0; pass < 6; pass ++ ) phase = places.map( ( i, k ) => { const [ re, im ] = sum( P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ], face[ k ], k ), own = 0.6 * Math.hypot( re, im ) + 0.2; return Math.atan2( im + own * Math.sin( phase[ k ] ), re + own * Math.cos( phase[ k ] ) ); } );
	return Float32Array.from( { length: n }, ( _, i ) => {

		const x = P[ i * 3 ], y = P[ i * 3 + 1 ], z = P[ i * 3 + 2 ], [ re, im ] = sum( x, y, z, vec( N, i ), - 1 ), l = Math.hypot( re, im );
		if ( l < 1e-6 ) return 0;
		const q = 0.7 * apart, breadth = wide * ( 1 + uneven * 1.7 * ( noise3( x / ( 2.2 * apart ) + 7, y / ( 2.2 * apart ), z / ( 2.2 * apart ) + seed ) + 0.35 * noise3( x / q, y / q + seed, z / q ) ) ), edge = Math.cos( Math.PI * clamp( breadth, 0.001, 1 ) );
		return smooth( edge - soft * 2, edge + soft * 2, re / l );

	} );

}

/** How much of each point lies in a spot. */
export function spotsOn( skin: Skin, { apart, size, uneven = 0.4, open = 0, broken = 0.3, long = 1, soft = 0.1 }: Spots, seed: number ): Float32Array {

	const P = skin.position, N = skin.normal, n = P.length / 3, places = scattered( skin, 0.82 * apart, seed ), near = nearby( skin, places, 1.2 * apart * Math.max( 1, long ) ), rng = mulberry32( seed + 9 ), spots = places.map( ( i ) => { const nn = vec( N, i ), f = squareTo( vec( skin.away, i ), nn ); return { f, s: cross( nn, f ), nn, r: size * apart / 2 * ( 1 + uneven * ( 2 * rng() - 1 ) ), a: rng() * 50, gap: rng() * 6.28 }; } );
	return Float32Array.from( { length: n }, ( _, i ) => {

		const x = P[ i * 3 ], y = P[ i * 3 + 1 ], z = P[ i * 3 + 2 ], nn = vec( N, i );
		let most = 0;
		near( x, y, z, ( k ) => {

			const q = spots[ k ], o = places[ k ] * 3, d: Vec = [ x - P[ o ], y - P[ o + 1 ], z - P[ o + 2 ] ];
			if ( dot( nn, q.nn ) < 0.1 ) return;
			const u = dot( d, q.f ) / long, v = dot( d, q.s ), r = Math.hypot( u, v ) / q.r;
			if ( r > 2 ) return;
			// ( its outline is its own: a few low waves round it )
			const a = Math.atan2( v, u ), e = r / ( 1 + 0.26 * noise3( 1.4 * Math.cos( a ) + q.a, 1.4 * Math.sin( a ), 3 ) * 1.6 );
			let on = 1 - smooth( 1 - soft * 2, 1 + soft * 2, e );
			if ( open ) on *= smooth( open - soft * 2, open + soft * 2, e ) * ( broken ? smooth( broken * 1.4 - 1.1, broken * 1.4 - 0.9, 0.5 * ( Math.cos( a - q.gap ) + Math.cos( 2 * a + q.a ) ) + 0.5 ) : 1 );
			most = Math.max( most, on );

		} );
		return most;

	} );

}

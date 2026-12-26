// The stripes and the spots of a coat, laid on the skin itself, so that they run round a leg and over a back
// without a seam. One pattern goes over the whole body: how far apart its stripes are, how broad, how open its
// rings, may be another number on another part, and where the one part passes into the other so does the number.
//
// Stripes are waves that lie across the way the coat flows: each of many places on the skin has its own wave, in a small
// round of it, and lets its phase be drawn by its neighbours' ( phasor noise, Tricard et al. 2019 ). Where they do not quite
// agree a stripe forks or ends, as on a tiger. Spots are scattered evenly and each has its own size and outline.
import { mulberry32, noise3 } from '../util/noise.ts';
import type { Part, Regions } from './Regions.ts';
import type { Skin } from './Skin.ts';
import { clamp, cross, dot, smooth, squareTo, unit, type Vec } from './Vec.ts';

/** A number, or one for each part of the body, `else` for those that are not named. */
export type ByPart = number | ( { else: number } & Partial<Record<Part, number>> );

export interface Stripes {
	/** from one to the next, and how broad one is against that, in the kind's unit and as a share */
	apart: ByPart;
	wide: ByPart;
	/** how far they swerve from lying straight across, degrees, and over what length a swerve lasts */
	swerve?: [ number, number ];
	/** how unlike their breadths are, 0 to 1: they swell, thin out and break */
	uneven?: number;
	/** how many of them are parted down their middle, 0 to 1, so that they run in pairs that meet again at their ends: a tiger's */
	split?: number;
	soft?: number;
}

export interface Spots {
	apart: ByPart;
	/** a spot's breadth against how far they stand apart, and how unlike they are, 0 to 1 */
	size: ByPart;
	uneven?: number;
	/** a ring with a paler middle: the share of it that is open; and how much of the ring is broken off */
	open?: ByPart;
	broken?: number;
	/** how much longer than broad, along the coat's way */
	long?: number;
	soft?: number;
}

export interface Scrolls {
	/** how far they stand apart, in the kind's unit */
	apart: ByPart;
	/** how often each winds in to its middle, how broad its line is against the gap beside it, 0 to 1, and how square it is: 2 round, 8 nearly a square */
	turns?: number;
	wide?: ByPart;
	square?: number;
	/** how much of each line is worn away, 0 to 1 */
	worn?: number;
	soft?: number;
	/** one alone, about the place of the body that has this name */
	at?: string;
}

/** The number at a point: those of the parts that it belongs to, each by its share. */
const at = ( v: ByPart, share: Regions['share'] ): ( i: number ) => number => {

	if ( typeof v === 'number' ) return () => v;
	const parts = Object.keys( share ) as Part[];
	return ( i ) => { let sum = 0, all = 0; for ( const p of parts ) { const s = share[ p ][ i ]; sum += s * ( v[ p ] ?? v.else ); all += s; } return all ? sum / all : v.else; };

};

/** Places on the skin about `far` from each other: points of it, taken by chance, each keeping others off. */
function scattered( skin: Skin, far: ( i: number ) => number, seed: number ): number[] {

	const P = skin.position, n = P.length / 3, each = Float64Array.from( { length: n }, ( _, i ) => far( i ) ), apart = each.reduce( ( a, b ) => Math.max( a, b ), 0 ), rng = mulberry32( seed ), order = Uint32Array.from( { length: n }, ( _, i ) => i ), box = new Map<number, number[]>(), out: number[] = [], key = ( x: number, y: number, z: number ) => ( x + 1024 ) * 4194304 + ( y + 1024 ) * 2048 + z + 1024;
	for ( let i = n - 1; i > 0; i -- ) { const j = Math.floor( rng() * ( i + 1 ) ), t = order[ i ]; order[ i ] = order[ j ]; order[ j ] = t; }
	for ( const i of order ) {

		const x = P[ i * 3 ], y = P[ i * 3 + 1 ], z = P[ i * 3 + 2 ], X = Math.floor( x / apart ), Y = Math.floor( y / apart ), Z = Math.floor( z / apart );
		let free = true;
		for ( let a = - 1; free && a <= 1; a ++ ) for ( let b = - 1; free && b <= 1; b ++ ) for ( let c = - 1; free && c <= 1; c ++ ) for ( const o of box.get( key( X + a, Y + b, Z + c ) ) ?? [] ) if ( ( P[ o * 3 ] - x ) ** 2 + ( P[ o * 3 + 1 ] - y ) ** 2 + ( P[ o * 3 + 2 ] - z ) ** 2 < ( each[ i ] + each[ o ] ) ** 2 / 4 ) { free = false; break; }
		if ( ! free ) continue;
		out.push( i );
		const k = key( X, Y, Z ), b = box.get( k );
		if ( b ) b.push( i ); else box.set( k, [ i ] );

	}
	return out;

}

/** The places whose `reach` a point may lie in: those of about one reach are kept together, in boxes as broad as that. */
function nearby( skin: Skin, places: number[], reach: number[] ) {

	const P = skin.position, sorts = new Map<number, { broad: number; box: Map<number, number[]>; of: number[] }>(), key = ( x: number, y: number, z: number ) => ( x + 1024 ) * 4194304 + ( y + 1024 ) * 2048 + z + 1024;
	places.forEach( ( _, k ) => { const q = Math.ceil( Math.log2( reach[ k ] ) ), s = sorts.get( q ) ?? { broad: 0, box: new Map<number, number[]>(), of: [] as number[] }; s.broad = Math.max( s.broad, reach[ k ] ); s.of.push( k ); sorts.set( q, s ); } );
	const all = [ ...sorts.values() ];
	for ( const { broad, box, of } of all ) for ( const k of of ) { const o = places[ k ] * 3, q = key( Math.floor( P[ o ] / broad ), Math.floor( P[ o + 1 ] / broad ), Math.floor( P[ o + 2 ] / broad ) ), b = box.get( q ); if ( b ) b.push( k ); else box.set( q, [ k ] ); }
	return ( x: number, y: number, z: number, go: ( k: number ) => void ) => {

		for ( const { broad, box } of all ) { const X = Math.floor( x / broad ), Y = Math.floor( y / broad ), Z = Math.floor( z / broad ); for ( let a = - 1; a <= 1; a ++ ) for ( let b = - 1; b <= 1; b ++ ) for ( let c = - 1; c <= 1; c ++ ) for ( const k of box.get( key( X + a, Y + b, Z + c ) ) ?? [] ) go( k ); }

	};

}

const vec = ( a: Float32Array, i: number ): Vec => [ a[ i * 3 ], a[ i * 3 + 1 ], a[ i * 3 + 2 ] ];

/** How much of each point lies in a stripe. */
export function stripesOn( skin: Skin, share: Regions['share'], { apart, wide, swerve = [ 14, 5 ], uneven = 0.5, split = 0, soft = 0.12 }: Stripes, seed: number ): Float32Array {

	// ( the right half is the left one's mirror nearly, not quite: each side is laid by itself )
	const P = skin.position, N = skin.normal, n = P.length / 3, gap = at( apart, share ), broad = at( wide, share ), places = scattered( skin, ( i ) => 0.62 * gap( i ), seed ), each = places.map( gap ), reach = each.map( ( a ) => 1.5 * a ), near = nearby( skin, places, reach.map( ( r ) => 2 * r ) ), rng = mulberry32( seed + 5 ), W = each.map( ( a ) => 2 * Math.PI / a ), turn = swerve[ 0 ] * Math.PI / 180, long = swerve[ 1 ] * ( typeof apart === 'number' ? apart : apart.else );
	const way = places.map( ( i ) => { const nn = vec( N, i ), f = squareTo( vec( skin.away, i ), nn ), s = cross( nn, f ), a = turn * 1.6 * noise3( P[ i * 3 ] / long + seed, P[ i * 3 + 1 ] / long, P[ i * 3 + 2 ] / long ); return unit( [ 0, 1, 2 ].map( ( k ) => f[ k ] * Math.cos( a ) + s[ k ] * Math.sin( a ) ) as Vec ); } ), face = places.map( ( i ) => vec( N, i ) );
	let phase = places.map( ( i, k ) => W[ k ] * skin.far[ i ] + 1.2 * ( rng() - 0.5 ) );
	/** The waves of all places near a point, added up. */
	const sum = ( x: number, y: number, z: number, nn: Vec, but: number ): [ number, number ] => {

		let re = 0, im = 0;
		near( x, y, z, ( k ) => {

			if ( k === but ) return;
			const o = places[ k ] * 3, d: Vec = [ x - P[ o ], y - P[ o + 1 ], z - P[ o + 2 ] ], r = ( d[ 0 ] ** 2 + d[ 1 ] ** 2 + d[ 2 ] ** 2 ) / ( reach[ k ] * reach[ k ] );
			if ( r > 4 ) return;
			const like = dot( nn, face[ k ] );
			if ( like < 0.1 ) return;
			const w = Math.exp( - 1.6 * r ) * like, a = phase[ k ] + W[ k ] * dot( d, way[ k ] );
			re += w * Math.cos( a ); im += w * Math.sin( a );

		} );
		return [ re, im ];

	};
	for ( let pass = 0; pass < 6; pass ++ ) phase = places.map( ( i, k ) => { const [ re, im ] = sum( P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ], face[ k ], k ), own = 0.6 * Math.hypot( re, im ) + 0.2; return Math.atan2( im + own * Math.sin( phase[ k ] ), re + own * Math.cos( phase[ k ] ) ); } );
	return Float32Array.from( { length: n }, ( _, i ) => {

		const x = P[ i * 3 ], y = P[ i * 3 + 1 ], z = P[ i * 3 + 2 ], [ re, im ] = sum( x, y, z, vec( N, i ), - 1 ), l = Math.hypot( re, im );
		if ( l < 1e-6 ) return 0;
		const g = gap( i ), q = 0.7 * g, breadth = broad( i ) * ( 1 + uneven * 1.7 * ( noise3( x / ( 2.2 * g ) + 7, y / ( 2.2 * g ), z / ( 2.2 * g ) + seed ) + 0.35 * noise3( x / q, y / q + seed, z / q ) ) ), edge = Math.cos( Math.PI * clamp( breadth, 0.001, 1 ) );
		const on = smooth( edge - soft * 2, edge + soft * 2, re / l );
		if ( ! split || on <= 0 ) return on;
		// ( only where it is broad enough to have a middle )
		const parted = smooth( - 0.12, 0.12, 0.6 * noise3( x / ( 1.7 * g ) + seed, y / ( 1.7 * g ) + 5, z / ( 1.7 * g ) ) + split - 0.5 ) * smooth( 0.14, 0.24, breadth ), heart = Math.cos( Math.PI * clamp( 0.46 * breadth, 0.001, 1 ) );
		return on * ( 1 - parted * smooth( heart - 0.4 * ( 1 - heart ), heart + 0.4 * ( 1 - heart ), re / l ) );

	} );

}

/** How much of each point lies in a spot, and how much in the hole of one that is a ring. Each is as its middle's place on the body asks, all of it. */
export function spotsOn( skin: Skin, share: Regions['share'], { apart, size, uneven = 0.4, open = 0, broken = 0.3, long = 1, soft = 0.1 }: Spots, seed: number ): { on: Float32Array; hole: Float32Array } {

	const P = skin.position, N = skin.normal, n = P.length / 3, gap = at( apart, share ), broad = at( size, share ), hollow = at( open, share ), places = scattered( skin, ( i ) => 0.82 * gap( i ), seed ), near = nearby( skin, places, places.map( ( i ) => 1.2 * gap( i ) * Math.max( 1, long ) ) ), rng = mulberry32( seed + 9 ), spots = places.map( ( i ) => { const nn = vec( N, i ), f = squareTo( vec( skin.away, i ), nn ); return { f, s: cross( nn, f ), nn, r: broad( i ) * gap( i ) / 2 * ( 1 + uneven * ( 2 * rng() - 1 ) ), a: rng() * 50, gap: rng() * 6.28, open: hollow( i ) }; } ), out = { on: new Float32Array( n ), hole: new Float32Array( n ) };
	for ( let i = 0; i < n; i ++ ) {

		const x = P[ i * 3 ], y = P[ i * 3 + 1 ], z = P[ i * 3 + 2 ], nn = vec( N, i );
		near( x, y, z, ( k ) => {

			const q = spots[ k ], o = places[ k ] * 3, d: Vec = [ x - P[ o ], y - P[ o + 1 ], z - P[ o + 2 ] ];
			if ( dot( nn, q.nn ) < 0.1 ) return;
			const u = dot( d, q.f ) / long, v = dot( d, q.s ), r = Math.hypot( u, v ) / q.r;
			if ( r > 2 ) return;
			// ( its outline is its own: a few low waves round it )
			const a = Math.atan2( v, u ), e = r / ( 1 + 0.26 * noise3( 1.4 * Math.cos( a ) + q.a, 1.4 * Math.sin( a ), 3 ) * 1.6 );
			let on = 1 - smooth( 1 - soft * 2, 1 + soft * 2, e );
			if ( q.open > 0.04 ) {

				const ring = smooth( q.open - soft * 2, q.open + soft * 2, e );
				out.hole[ i ] = Math.max( out.hole[ i ], 1 - ring );
				on *= ring * ( broken ? smooth( broken * 1.4 - 1.1, broken * 1.4 - 0.9, 0.5 * ( Math.cos( a - q.gap ) + Math.cos( 2 * a + q.a ) ) + 0.5 ) : 1 );

			}
			out.on[ i ] = Math.max( out.on[ i ], on );

		} );

	}
	return out;

}

/** The point of the skin that lies nearest to a place. */
const closest = ( { position: P }: Skin, [ x, y, z ]: Vec ): number => { let best = 0, least = Infinity; for ( let i = 0; i < P.length / 3; i ++ ) { const d = ( P[ i * 3 ] - x ) ** 2 + ( P[ i * 3 + 1 ] - y ) ** 2 + ( P[ i * 3 + 2 ] - z ) ** 2; if ( d < least ) { least = d; best = i; } } return best; };

/** How much of each point lies on the line of a scroll: squared spirals side by side, each winding its own way, as on old bronzes. */
export function scrollsOn( skin: Skin, share: Regions['share'], { apart, turns = 2.1, wide = 0.46, square = 5, worn = 0.2, soft = 0.12, at: alone }: Scrolls, seed: number, marks: Record<string, Vec> = {} ): Float32Array {

	const P = skin.position, N = skin.normal, n = P.length / 3, gap = at( apart, share ), broad = at( wide, share ), places = alone ? [ closest( skin, marks[ alone ] ) ] : scattered( skin, ( i ) => 0.94 * gap( i ), seed ), near = nearby( skin, places, places.map( ( i ) => 1.1 * gap( i ) ) ), rng = mulberry32( seed + 13 ), own = places.map( ( i ) => { const nn = vec( N, i ), f = squareTo( vec( skin.away, i ), nn ); return { nn, f, s: cross( nn, f ), r: 0.52 * gap( i ), way: rng() < 0.5 ? - 1 : 1, from: Math.floor( rng() * 4 ) / 4 }; } );
	return Float32Array.from( { length: n }, ( _, i ) => {

		const x = P[ i * 3 ], y = P[ i * 3 + 1 ], z = P[ i * 3 + 2 ], nn = vec( N, i );
		// ( it belongs to the nearest one, so that no two cross )
		let best = Infinity, on = 0;
		near( x, y, z, ( k ) => {

			const q = own[ k ], o = places[ k ] * 3, d: Vec = [ x - P[ o ], y - P[ o + 1 ], z - P[ o + 2 ] ];
			if ( dot( nn, q.nn ) < 0.1 ) return;
			const u = dot( d, q.f ) / q.r, v = dot( d, q.s ) / q.r, far = Math.hypot( ...d ) / q.r;
			if ( far >= best ) return;
			best = far;
			const e = ( Math.abs( u ) ** square + Math.abs( v ) ** square ) ** ( 1 / square ), a = turns * e - q.way * Math.atan2( v, u ) / ( 2 * Math.PI ) - q.from, off = Math.abs( a - Math.round( a ) ) * 2, w = broad( i );
			on = ( 1 - smooth( w - soft, w + soft, off ) ) * ( 1 - smooth( 0.94, 1.04, e ) );

		} );
		return on <= 0 ? 0 : on * ( 1 - worn * smooth( - 0.1, 0.5, noise3( x / ( 0.5 * gap( i ) ) + seed, y / ( 0.5 * gap( i ) ), z / ( 0.5 * gap( i ) ) ) * 1.6 ) );

	} );

}

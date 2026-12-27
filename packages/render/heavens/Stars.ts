// The stars: the Yale Bright Star Catalogue (public/sky/stars.bin, packed by tools/render/build-star-catalog.mjs), and many too
// faint for it, thickest in the Milky Way. They are small points, most of them dim and a few bright, white to a cold blue; none
// twinkles.
//
// The sky does not turn as over the earth. Its pole is one that keeps the Milky Way's brightest stretch high in the half of the sky
// away from the great moon (`turning`).
import type { V3 } from '../clouds/Clouds.ts';

/** Three rows: where a frame's x, y and z point. */
export type M3 = readonly [ V3, V3, V3 ];
const RAD = Math.PI / 180, SIDE = 64, BRIGHTEST = 12;
/** Degrees round a star where its light may be looked for: more than its spot takes in a small picture. */
const BESIDE = 0.45;
const at = ( ra: number, dec: number ): V3 => [ Math.cos( dec * RAD ) * Math.cos( ra * RAD ), Math.cos( dec * RAD ) * Math.sin( ra * RAD ), Math.sin( dec * RAD ) ];
const cross = ( a: V3, b: V3 ): V3 => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];
const dot = ( a: V3, b: V3 ) => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ];
const mix = ( a: V3, b: V3, p: number, q: number ): V3 => [ a[ 0 ] * p + b[ 0 ] * q, a[ 1 ] * p + b[ 1 ] * q, a[ 2 ] * p + b[ 2 ] * q ];
const unit = ( a: V3 ): V3 => mix( a, a, 1 / Math.hypot( ...a ), 0 );
/** The same with rows for columns, which is the way back. */
export const across = ( m: M3 ): M3 => [ 0, 1, 2 ].map( ( k ) => [ m[ 0 ][ k ], m[ 1 ][ k ], m[ 2 ][ k ] ] as const ) as unknown as M3;
export const times = ( a: M3, b: M3 ): M3 => a.map( ( row ) => across( b ).map( ( c ) => dot( row, c ) ) ) as unknown as M3;

const MID = at( 266.405, - 28.936 ), POLE = at( 192.8595, 27.1284 );
/** From the catalogue's frame (J2000) to the galaxy's own: x to its middle, z to its north pole. */
export const GALAXY: M3 = [ MID, cross( POLE, MID ), POLE ];

export interface Turning {
	/** degrees: how far the sky has gone round since the Milky Way's middle was highest, 15 an hour */
	hour: number;
	/** the latitude that the sun's way tells */
	lat?: number;
	/** degrees that all of it is turned about the zenith */
	way?: number;
	/** how far the Milky Way's middle stands from the sky's equator, and how its band crosses it, degrees */
	core?: number;
	lean?: number;
}

/** From this world's ways (east, north, up) to the catalogue's. */
export function turning( { hour, lat = 38, way = 0, core = 52, lean = 40 }: Turning ): M3 {

	const c = at( 0, core ), up = unit( mix( [ 0, 0, 1 ], c, 1, - c[ 2 ] ) ), side = cross( up, c ), pole = mix( up, side, Math.cos( lean * RAD ), Math.sin( lean * RAD ) );
	const tipped = times( across( [ c, cross( pole, c ), pole ] ), GALAXY );
	const [ ch, sh, cl, sl, cw, sw ] = [ hour, lat, way ].flatMap( ( a ) => [ Math.cos( a * RAD ), Math.sin( a * RAD ) ] );
	const e: V3 = [ - sh, ch, 0 ], n: V3 = [ - ch * sl, - sh * sl, cl ], u: V3 = [ ch * cl, sh * cl, sl ];
	return across( times( [ mix( e, n, cw, - sw ), mix( e, n, sw, cw ), u ], tipped ) );

}

/** A star's colour, faint: white to a cold blue. */
function cool( c: V3 ): V3 {

	const q = c.map( ( v ) => Math.max( v, 1e-3 ) ), mean = ( q[ 0 ] + q[ 1 ] + q[ 2 ] ) / 3, w = q.map( ( v, k ) => ( v / mean ) ** 0.3 * [ 0.84, 1, 1.12 ][ k ] ), y = 0.2126 * w[ 0 ] + 0.7152 * w[ 1 ] + 0.0722 * w[ 2 ];
	return [ w[ 0 ] / y, w[ 1 ] / y, w[ 2 ] / y ];

}

function cellOf( d: V3 ): number {

	const [ x, y, z ] = d, [ a, b, c ] = d.map( Math.abs ), to = ( v: number ) => Math.min( Math.floor( ( v * 0.5 + 0.5 ) * SIDE ), SIDE - 1 );
	const [ face, u, v ] = a >= b && a >= c ? [ x < 0 ? 1 : 0, y / a, z / a ] : b >= c ? [ y < 0 ? 3 : 2, x / b, z / b ] : [ z < 0 ? 5 : 4, x / c, y / c ];
	return ( face * SIDE + to( v ) ) * SIDE + to( u );

}

/** A small map of how bright the Milky Way is (rows from its north to its south, REACH degrees each way), the brightest about 1. */
export interface Glimmer { wide: number; high: number; light: Float32Array; reach: number }

function milky( { wide, high, light, reach }: Glimmer, d: V3 ): number {

	const v = 0.5 - Math.asin( d[ 2 ] ) / RAD / ( 2 * reach );
	if ( v <= 0 || v >= 1 ) return 0;
	const edge = Math.min( Math.min( v, 1 - v ) / 0.12, 1 ), x = Math.floor( ( Math.atan2( d[ 1 ], d[ 0 ] ) / ( 2 * Math.PI ) + 0.5 ) * wide ) % wide;
	return light[ Math.floor( v * high ) * wide + x ] * edge * edge * ( 3 - 2 * edge );

}

/** `many` stars of magnitude 6.3 to 9, as thick as the Milky Way is bright. */
function faint( many: number, map: Glimmer, add: ( d: V3, magnitude: number, colour: V3 ) => void ): void {

	let state = 5;
	const next = () => {

		// mulberry32
		state = state + 0x6d2b79f5 | 0;
		let t = Math.imul( state ^ state >>> 15, 1 | state );
		t = t + Math.imul( t ^ t >>> 7, 61 | t ) ^ t;
		return ( ( t ^ t >>> 14 ) >>> 0 ) / 4294967296;

	}, back = across( GALAXY );
	for ( let n = 0; n < many; ) {

		const z = 2 * next() - 1, a = 2 * Math.PI * next(), r = Math.sqrt( 1 - z * z ), d: V3 = [ r * Math.cos( a ), r * Math.sin( a ), z ];
		if ( next() >= 0.05 + milky( map, d ) ) continue;
		const dim = 6.3 + 2.7 * Math.log10( 1 + 9 * next() ), hot = next();
		add( back.map( ( row ) => dot( row, d ) ) as unknown as V3, dim, mix( [ 1.5, 0.95, 0.55 ], [ 0.8, 1, 1.35 ], hot, 1 - hot ) );
		n ++;

	}

}

export interface StarTable { stars: Float32Array<ArrayBuffer>; first: Uint32Array<ArrayBuffer>; near: Uint32Array<ArrayBuffer>; brightest: Float32Array<ArrayBuffer>; many: number }

/** All stars, and for every cell of the sky which of them may be seen in it. `file`: the packed catalogue. */
export function starTable( file: ArrayBuffer, map: Glimmer, more = 30000 ): StarTable {

	const v = new DataView( file ), n = v.getUint32( 4, true ), stars = new Float32Array( ( n + more ) * 8 ), pairs: [ number, number ][] = [];
	let many = 0;
	const add = ( d: V3, magnitude: number, colour: V3 ): void => {

		stars.set( [ ...d, 10 ** ( - 0.4 * magnitude ), ...cool( colour ), 0 ], 8 * many );
		const x = unit( cross( d, Math.abs( d[ 2 ] ) < 0.9 ? [ 0, 0, 1 ] : [ 1, 0, 0 ] ) ), y = cross( d, x ), cells = new Set( [ cellOf( d ) ] );
		for ( let k = 0; k < 8; k ++ ) cells.add( cellOf( mix( d, mix( x, y, Math.cos( k * Math.PI / 4 ), Math.sin( k * Math.PI / 4 ) ), 1, BESIDE * RAD ) ) );
		for ( const c of cells ) pairs.push( [ c, many ] );
		many ++;

	};
	for ( let k = 0, p = 8; k < n; k ++, p += 8 ) add( at( v.getUint16( p, true ) / 65536 * 360, v.getInt16( p + 2, true ) / 32767 * 90 ), v.getUint8( p + 4 ) / 20 - 2, [ v.getUint8( p + 5 ) / 255, v.getUint8( p + 6 ) / 255, v.getUint8( p + 7 ) / 255 ] );
	faint( more, map, add );
	const first = new Uint32Array( 6 * SIDE * SIDE + 1 ), near = new Uint32Array( pairs.length );
	pairs.forEach( ( [ c ] ) => first[ c + 1 ] ++ );
	for ( let c = 1; c < first.length; c ++ ) first[ c ] += first[ c - 1 ];
	const next = first.slice();
	pairs.forEach( ( [ c, k ] ) => near[ next[ c ] ++ ] = k );
	const order = Array.from( { length: many }, ( _, k ) => k ).sort( ( a, b ) => stars[ 8 * b + 3 ] - stars[ 8 * a + 3 ] ).slice( 0, BRIGHTEST );
	return { stars, first, near, many, brightest: Float32Array.from( order.flatMap( ( k ) => [ ...stars.subarray( 8 * k, 8 * k + 4 ) ] ) ) };

}

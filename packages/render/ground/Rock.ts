// A window of a rock as a mesh: the blocks that stand (Mass.ts), worn, weathered and given their skin.
//
// The window is a box of cells of a lattice anchored to the world, each filled with rock by the share
// of it the blocks fill, so that a flat face stays flat. Wear is a blur of that: its middle level lies
// back from corners and edges, where most air reaches the rock, the more the sharper they are. It would
// also fill the inner corners, which no weather does, so there the unworn face stands. Relief moves the
// face by millimetres to centimetres (Relief.ts). The mesh is a surface net: one point in each cell the
// face runs through.
//
// The lattice carries the blocks and their wear; what is finer than it (small chips, holes, rills, grain)
// and the skin are read on the net's cells divided further, which costs a small part of a finer lattice.
//
// Two windows side by side read the same points and the same blocks and meet without a crack, so a
// large rock is grown in pieces, several at once.
import { noise3, smoothstep } from '../util/noise.ts';
import { type Body, Mass, type MassNumbers, chance } from './Mass.ts';
import { type ReliefNumbers, relief, reliefReach } from './Relief.ts';

export interface WearNumbers {
	/** the radius a fresh edge is rounded to and the radius a worn one is, metres */
	fresh: number;
	worn: number;
	/** how much of the rock is worn, 0 to 1, and the length over which that changes, metres */
	share: number;
	length: number;
}

export interface RockNumbers {
	mass: MassNumbers;
	wear: WearNumbers;
	relief: ReliefNumbers;
}

/** What a point of the face knows of its place, for the skin (Skin.ts). */
export interface Spot {
	x: number;
	y: number;
	z: number;
	nx: number;
	ny: number;
	nz: number;
	/** how hollow the rock is round it, at about 1.5 cm, 5 cm and 20 cm: above 0 in a hollow, below on a ridge */
	hollow: [ number, number, number ];
	/** its height across the beds, metres, and the keys of its largest block and its smallest */
	across: number;
	block: number;
	piece: number;
	/** how worn it is, 0 to 1 */
	worn: number;
}

/** Writes a spot's colour (linear), its roughness, how wet it is and how much moss it holds to `out`. */
export type Skin = ( spot: Spot, out: Float64Array ) => void;
export const SKIN_VALUES = 6;

/** Cracks stand open only this near the body's face, metres: deeper in they are shut by the weight on them. */
const DEEP = 0.45;

export interface RockMesh {
	position: Float32Array;
	normal: Float32Array;
	/** SKIN_VALUES a point */
	skin: Float32Array;
	index: Uint32Array;
}

/** Low cell and number of cells along x, y and z. */
export type Window = readonly [ number, number, number, number, number, number ];

/** A coarse lattice over a window, read between its points. */
class Coarse {

	readonly data: Float32Array;
	private readonly step: number;
	private readonly low: readonly [ number, number, number ];
	private readonly size: readonly [ number, number, number ];
	private readonly nx: number;
	private readonly ny: number;

	constructor( step: number, low: readonly [ number, number, number ], size: readonly [ number, number, number ] ) {

		this.step = step;
		this.low = low;
		this.size = size;
		this.nx = size[ 0 ];
		this.ny = size[ 1 ];
		this.data = new Float32Array( size[ 0 ] * size[ 1 ] * size[ 2 ] );

	}

	fill( f: ( x: number, y: number, z: number ) => number ): this {

		const { step, low, size, data } = this;
		for ( let k = 0, n = 0; k < size[ 2 ]; k ++ ) for ( let j = 0; j < size[ 1 ]; j ++ ) for ( let i = 0; i < size[ 0 ]; i ++, n ++ ) data[ n ] = f( ( low[ 0 ] + i ) * step, ( low[ 1 ] + j ) * step, ( low[ 2 ] + k ) * step );
		return this;

	}

	at( x: number, y: number, z: number ): number {

		const { data, nx, ny } = this, nxy = nx * ny, s = 1 / this.step;
		const u = Math.min( Math.max( x * s - this.low[ 0 ], 0 ), nx - 1.001 ), v = Math.min( Math.max( y * s - this.low[ 1 ], 0 ), ny - 1.001 ), w = Math.min( Math.max( z * s - this.low[ 2 ], 0 ), this.size[ 2 ] - 1.001 );
		const i = u | 0, j = v | 0, k = w | 0, a = u - i, b = v - j, c = w - k, n = i + j * nx + k * nxy;
		const p = data[ n ] + ( data[ n + 1 ] - data[ n ] ) * a, q = data[ n + nx ] + ( data[ n + nx + 1 ] - data[ n + nx ] ) * a;
		const r = data[ n + nxy ] + ( data[ n + nxy + 1 ] - data[ n + nxy ] ) * a, t = data[ n + nxy + nx ] + ( data[ n + nxy + nx + 1 ] - data[ n + nxy + nx ] ) * a;
		const e = p + ( q - p ) * b;
		return e + ( r + ( t - r ) * b - e ) * c;

	}

}

function kernel( s: number ): Float64Array {

	const r = Math.max( 1, Math.ceil( s * 2.6 ) ), k = new Float64Array( 2 * r + 1 );
	let t = 0;
	for ( let i = - r; i <= r; i ++ ) t += k[ i + r ] = Math.exp( - i * i / ( 2 * s * s ) );
	return k.map( ( v ) => v / t );

}

/** Blurs a box of values by `s` cells, along one axis after the other. */
function blur( a: Float32Array, nx: number, ny: number, nz: number, s: number ): Float32Array {

	const K = kernel( s ), r = ( K.length - 1 ) / 2, nxy = nx * ny;
	const spare = new Float32Array( a.length );
	let from: Float32Array = a, to: Float32Array = new Float32Array( a.length );
	for ( const [ stride, n ] of [ [ 1, nx ], [ nx, ny ], [ nxy, nz ] ] ) {

		// (whole rows of x at a time, so the passes across y and z run along memory too)
		const lines = a.length / n;
		if ( stride === 1 ) {

			for ( let l = 0; l < lines; l ++ ) for ( let i = 0, o = l * nx; i < nx; i ++ ) {

				let v = 0;
				for ( let q = - r; q <= r; q ++ ) {

					const p = i + q;
					v += K[ q + r ] * from[ o + ( p < 0 ? 0 : p >= nx ? nx - 1 : p ) ];

				}
				to[ o + i ] = v;

			}

		} else {

			to.fill( 0 );
			const outer = stride === nx ? nz : ny, step = stride === nx ? nxy : nx;
			for ( let o = 0; o < outer; o ++ ) for ( let i = 0; i < n; i ++ ) {

				const t = o * step + i * stride;
				for ( let q = - r; q <= r; q ++ ) {

					const p = i + q, f = o * step + ( p < 0 ? 0 : p >= n ? n - 1 : p ) * stride, w = K[ q + r ];
					for ( let x = 0; x < nx; x ++ ) to[ t + x ] += w * from[ f + x ];

				}

			}

		}
		const next = from === a ? spare : from;
		from = to;
		to = next;

	}
	return from;

}

/** How far outside an even face a point lies whose blurred rock is `v`, in units of the blur. */
function outside( v: number ): number {

	const t = 1 - 2 * v;
	if ( t > 0.999 ) return 3.3;
	if ( t < - 0.999 ) return - 3.3;
	const l = Math.log( 1 - t * t ), k = 4.3307 + l / 2, e = Math.sqrt( Math.sqrt( k * k - l / 0.147 ) - k );
	return ( t < 0 ? - e : e ) * 1.41421356;

}

/** Grows the rock in one window, each side of a cell of its net divided into `fine`. Null where it has no
 * face there. */
export function growRock( numbers: RockNumbers, body: Body, skin: Skin, seed: number, voxel: number, window: Window, fine = 1, known?: Mass ): RockMesh | null {

	const { wear, relief: rough } = numbers, mass = known ?? new Mass( numbers.mass, body, seed ), cuts = numbers.mass.cuts, h = voxel;
	const reach = reliefReach( rough ), s1 = Math.max( wear.fresh / h, 1.05 ), s2 = Math.max( wear.worn / h, s1 );
	const pad = Math.ceil( Math.max( s2 * 2.6, 0.045 / h ) ) + 3;
	const [ ci, cj, ck, mi, mj, mk ] = window, i0 = ci - pad, j0 = cj - pad, k0 = ck - pad;
	const nx = mi + 1 + 2 * pad, ny = mj + 1 + 2 * pad, nz = mk + 1 + 2 * pad, nxy = nx * ny, total = nxy * nz;

	// the slow fields on a coarser lattice of the world
	const step = 4 * h, box = ( [ i0, j0, k0 ] as const ).map( ( v ) => Math.floor( v / 4 ) - 1 ) as [ number, number, number ];
	const count = ( [ nx, ny, nz ] as const ).map( ( n ) => Math.ceil( n / 4 ) + 4 ) as [ number, number, number ];
	const shell = new Coarse( step, box, count ).fill( body );
	let least = Infinity;
	for ( const v of shell.data ) if ( v < least ) least = v;
	if ( least > numbers.mass.trim ) return null;
	const q = new Float64Array( 3 ), u = new Float64Array( 3 ), bent = [ 0, 1, 2 ].map( () => new Coarse( step, box, count ) );
	for ( let k = 0, n = 0; k < count[ 2 ]; k ++ ) for ( let j = 0; j < count[ 1 ]; j ++ ) for ( let i = 0; i < count[ 0 ]; i ++, n ++ ) {

		mass.bend( ( box[ 0 ] + i ) * step, ( box[ 1 ] + j ) * step, ( box[ 2 ] + k ) * step, q );
		for ( let a = 0; a < 3; a ++ ) bent[ a ].data[ n ] = q[ a ];

	}

	// how much of each cell is rock, and the block it is in
	const rock = new Float32Array( total ), block = new Int32Array( total ), first = new Int32Array( total ), fill = new Filling( mass, h );
	for ( let k = 0, n = 0; k < nz; k ++ ) for ( let j = 0; j < ny; j ++ ) {

		const y = ( j0 + j ) * h, z = ( k0 + k ) * h;
		fill.row();
		for ( let i = 0; i < nx; i ++, n ++ ) {

			const x = ( i0 + i ) * h, out = shell.at( x, y, z );
			if ( out > numbers.mass.trim ) continue;
			q[ 0 ] = bent[ 0 ].at( x, y, z );
			q[ 1 ] = bent[ 1 ].at( x, y, z );
			q[ 2 ] = bent[ 2 ].at( x, y, z );
			rock[ n ] = fill.at( x, y, z, q, out );
			block[ n ] = fill.block;
			first[ n ] = fill.first;

		}

	}

	// worn
	const fresh = blur( rock, nx, ny, nz, s1 ), worn = s2 > s1 * 1.05 ? blur( rock, nx, ny, nz, s2 ) : fresh;
	const field = new Float32Array( total ), offset = chance( seed, 71 ) * 200;
	const wornAt = ( x: number, y: number, z: number ): number => smoothstep( - 0.45, 0.45, noise3( x / wear.length + offset, y / wear.length, z / wear.length - offset ) + ( wear.share * 2 - 1 ) * 0.9 );
	const band = reach + 2.5 * h;
	let any = false;
	for ( let k = 0, n = 0; k < nz; k ++ ) for ( let j = 0; j < ny; j ++ ) for ( let i = 0; i < nx; i ++, n ++ ) {

		const a = fresh[ n ], b = worn[ n ];
		if ( ( a > 0.9995 && b > 0.9995 ) || ( a < 0.0005 && b < 0.0005 ) ) {

			field[ n ] = a > 0.5 ? - 1 : 1;
			continue;

		}
		const x = ( i0 + i ) * h, y = ( j0 + j ) * h, z = ( k0 + k ) * h, t = wornAt( x, y, z );
		const f = outside( a ) * s1 * h;
		let d = Math.max( f, f * ( 1 - t ) + outside( b ) * s2 * h * t );
		if ( Math.abs( d ) < band ) {

			d -= relief( rough, seed, x, y, z, mass.layer( x, y, z ), h, t );
			any = true;

		}
		field[ n ] = d;

	}
	if ( ! any ) return null;

	// the net: a point in each cell the face runs through, from two cells before the window's first to one
	// after its last; the outermost faces are there for the normals alone
	const wx = mi + 3, wy = mj + 3, wz = mk + 3, point = new Int32Array( wx * wy * wz ).fill( - 1 ), P: number[] = [], C: number[] = [];
	const at = ( i: number, j: number, k: number ): number => i + pad - 2 + ( j + pad - 2 ) * nx + ( k + pad - 2 ) * nxy;
	for ( let k = 0; k < wz; k ++ ) for ( let j = 0; j < wy; j ++ ) for ( let i = 0; i < wx; i ++ ) {

		const n = at( i, j, k );
		let signs = 0;
		for ( let c = 0; c < 8; c ++ ) if ( field[ n + ( c & 1 ) + ( c >> 1 & 1 ) * nx + ( c >> 2 ) * nxy ] < 0 ) signs |= 1 << c;
		if ( signs === 0 || signs === 255 ) continue;
		let x = 0, y = 0, z = 0, e = 0;
		for ( let c = 0; c < 8; c ++ ) for ( let a = 1; a < 8; a <<= 1 ) {

			if ( c & a || ( signs >> c & 1 ) === ( signs >> ( c | a ) & 1 ) ) continue;
			const p = field[ n + ( c & 1 ) + ( c >> 1 & 1 ) * nx + ( c >> 2 ) * nxy ], o = c | a, r = field[ n + ( o & 1 ) + ( o >> 1 & 1 ) * nx + ( o >> 2 ) * nxy ], t = p / ( p - r );
			x += ( c & 1 ) + ( a === 1 ? t : 0 );
			y += ( c >> 1 & 1 ) + ( a === 2 ? t : 0 );
			z += ( c >> 2 ) + ( a === 4 ? t : 0 );
			e ++;

		}
		point[ i + j * wx + k * wx * wy ] = P.length / 3;
		P.push( x / e, y / e, z / e );
		C.push( n );

	}
	const corners = C.length;
	if ( corners === 0 ) return null;

	// its faces: those of the window first, then the outermost ones
	const inner: number[] = [], outer: number[] = [];
	for ( let k = 1; k < wz; k ++ ) for ( let j = 1; j < wy; j ++ ) for ( let i = 1; i < wx; i ++ ) {

		const n = at( i, j, k ), f = field[ n ] < 0, c = i + j * wx + k * wx * wy, Y = wx, Z = wx * wy, to = i > 1 && j > 1 && k > 1 && i < wx - 1 && j < wy - 1 && k < wz - 1 ? inner : outer;
		const quad = ( a: number, b: number, c: number, d: number ): void => {

			if ( a < 0 || b < 0 || c < 0 || d < 0 ) return;
			if ( f ) to.push( a, b, c, d );
			else to.push( a, d, c, b );

		};
		if ( f !== field[ n + 1 ] < 0 ) quad( point[ c - Y - Z ], point[ c - Z ], point[ c ], point[ c - Y ] );
		if ( f !== field[ n + nx ] < 0 ) quad( point[ c - Z - 1 ], point[ c - 1 ], point[ c ], point[ c - Z ] );
		if ( f !== field[ n + nxy ] < 0 ) quad( point[ c - 1 - Y ], point[ c - Y ], point[ c ], point[ c - 1 ] );

	}
	if ( inner.length === 0 ) return null;

	// how hollow the rock is round a point, at three sizes
	const s3 = 0.015 / h, near = s3 > s1 * 1.3 ? blur( rock, nx, ny, nz, Math.min( s3, pad / 2.6 ) ) : fresh;
	const wideStep = Math.max( 0.05, h ), wideLow = ( [ ci, cj, ck ] as const ).map( ( v ) => Math.floor( v * h / wideStep ) - 14 ) as [ number, number, number ];
	const wideSize = ( [ mi, mj, mk ] as const ).map( ( n ) => Math.ceil( n * h / wideStep ) + 29 ) as [ number, number, number ];
	const filled = new Coarse( wideStep, wideLow, wideSize ).fill( ( x, y, z ) => mass.solid( x, y, z, Math.min( 2, cuts.length ) ) ? 1 : 0 );
	const mid = new Coarse( wideStep, wideLow, wideSize ), wide = new Coarse( wideStep, wideLow, wideSize );
	mid.data.set( blur( filled.data, wideSize[ 0 ], wideSize[ 1 ], wideSize[ 2 ], 1.1 ) );
	wide.data.set( blur( filled.data, wideSize[ 0 ], wideSize[ 1 ], wideSize[ 2 ], 4 ) );

	// what each corner knows: its place and normal, how hollow it is close by, its relief; and its blocks
	const K = 8, corner = new Float32Array( corners * K ), piece = new Int32Array( corners ), large = new Int32Array( corners );
	for ( let v = 0; v < corners; v ++ ) {

		const n = C[ v ], a = P[ v * 3 ], b = P[ v * 3 + 1 ], c = P[ v * 3 + 2 ], i = n % nx, j = Math.floor( n / nx ) % ny, k = Math.floor( n / nxy );
		let gx = 0, gy = 0, gz = 0, hollow = 0, most = - 1;
		for ( let o = 0; o < 8; o ++ ) {

			const m = n + ( o & 1 ) + ( o >> 1 & 1 ) * nx + ( o >> 2 ) * nxy, w = ( o & 1 ? a : 1 - a ) * ( o & 2 ? b : 1 - b ) * ( o & 4 ? c : 1 - c );
			gx += w * ( field[ m + 1 ] - field[ m - 1 ] );
			gy += w * ( field[ m + nx ] - field[ m - nx ] );
			gz += w * ( field[ m + nxy ] - field[ m - nxy ] );
			hollow += w * near[ m ];
			if ( rock[ m ] > 0 && w > most ) {

				most = w;
				piece[ v ] = mass.key( block[ m ] );
				large[ v ] = mass.key( first[ m ] );

			}

		}
		const l = Math.hypot( gx, gy, gz ) || 1, x = ( i0 + i + a ) * h, y = ( j0 + j + b ) * h, z = ( k0 + k + c ) * h;
		corner.set( [ x, y, z, gx / l, gy / l, gz / l, hollow * 2 - 1, relief( rough, seed, x, y, z, mass.layer( x, y, z ), h, wornAt( x, y, z ) ) ], v * K );

	}

	const { data, from, faces, shown } = divided( corner, K, inner, outer, fine ), points = data.length / K;
	// the relief the lattice was too coarse for, along the normal; and how that turns the normals
	const position = new Float32Array( points * 3 ), plain = new Float32Array( points * 3 );
	for ( let v = 0; v < points; v ++ ) {

		const o = v * K, x = data[ o ], y = data[ o + 1 ], z = data[ o + 2 ], l = 1 / ( Math.hypot( data[ o + 3 ], data[ o + 4 ], data[ o + 5 ] ) || 1 );
		for ( let a = 0; a < 3; a ++ ) data[ o + 3 + a ] *= l;
		const more = relief( rough, seed, x, y, z, mass.layer( x, y, z ), h / fine, wornAt( x, y, z ) ) - data[ o + 7 ];
		for ( let a = 0; a < 3; a ++ ) {

			plain[ v * 3 + a ] = data[ o + a ];
			position[ v * 3 + a ] = data[ o + a ] + more * data[ o + 3 + a ];

		}

	}
	const before = facing( plain, faces ), after = facing( position, faces );

	const normal = new Float32Array( points * 3 ), values = new Float32Array( points * SKIN_VALUES ), out = new Float64Array( SKIN_VALUES );
	const spot: Spot = { x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, hollow: [ 0, 0, 0 ], across: 0, block: 0, piece: 0, worn: 0 };
	for ( let v = 0; v < points; v ++ ) {

		const o = v * K, x = position[ v * 3 ], y = position[ v * 3 + 1 ], z = position[ v * 3 + 2 ];
		const a = data[ o + 3 ] + after[ v * 3 ] - before[ v * 3 ], b = data[ o + 4 ] + after[ v * 3 + 1 ] - before[ v * 3 + 1 ], c = data[ o + 5 ] + after[ v * 3 + 2 ] - before[ v * 3 + 2 ], l = Math.hypot( a, b, c ) || 1;
		normal[ v * 3 ] = a / l;
		normal[ v * 3 + 1 ] = b / l;
		normal[ v * 3 + 2 ] = c / l;
		// (the skin goes by the way the face looks, not by the grain on it)
		spot.nx = data[ o + 3 ];
		spot.ny = data[ o + 4 ];
		spot.nz = data[ o + 5 ];
		spot.x = x;
		spot.y = y;
		spot.z = z;
		spot.hollow[ 0 ] = data[ o + 6 ];
		spot.hollow[ 1 ] = mid.at( x, y, z ) * 2 - 1;
		spot.hollow[ 2 ] = wide.at( x, y, z ) * 2 - 1;
		q[ 0 ] = bent[ 0 ].at( x, y, z );
		q[ 1 ] = bent[ 1 ].at( x, y, z );
		q[ 2 ] = bent[ 2 ].at( x, y, z );
		mass.along( 0, q, u );
		spot.across = u[ 2 ];
		spot.piece = piece[ from[ v ] ];
		spot.block = large[ from[ v ] ];
		spot.worn = wornAt( x, y, z );
		skin( spot, out );
		values.set( out, v * SKIN_VALUES );

	}
	const index = new Uint32Array( shown * 6 );
	for ( let f = 0; f < shown; f ++ ) {

		const a = faces[ f * 4 ], b = faces[ f * 4 + 1 ], c = faces[ f * 4 + 2 ], d = faces[ f * 4 + 3 ];
		index.set( [ a, b, c, a, c, d ], f * 6 );

	}
	return kept( { position, normal, skin: values, index } );

}

/** The net's faces, each side divided into `n`: every new point's values between its face's corners', the place drawn out
 * onto the curve the corners' normals give it. `from` is the corner nearest to each point; the first `shown` faces are `inner`'s. */
function divided( corner: Float32Array, K: number, inner: readonly number[], outer: readonly number[], n: number ): { data: Float32Array; from: Int32Array; faces: Uint32Array; shown: number } {

	const quads = ( inner.length + outer.length ) / 4, faces = new Uint32Array( quads * n * n * 4 ), shown = inner.length / 4 * n * n;
	const corners = corner.length / K;
	// (a net has twice as many edges as faces: room for every point, cut to size below)
	let data = new Float32Array( ( corners + quads * ( 4 * ( n - 1 ) + ( n - 1 ) ** 2 ) ) * K ), count = corners;
	const from = new Int32Array( data.length / K ), edges = new Map<number, number>(), grid = new Int32Array( ( n + 1 ) ** 2 );
	data.set( corner );
	for ( let v = 0; v < corners; v ++ ) from[ v ] = v;
	const add = ( a: number, b: number, c: number, d: number, s: number, t: number ): number => {

		const o = count * K, w = [ ( 1 - s ) * ( 1 - t ), s * ( 1 - t ), s * t, ( 1 - s ) * t ], at = [ a, b, c, d ];
		for ( let i = 0; i < 4; i ++ ) for ( let k = 0; k < K; k ++ ) data[ o + k ] += w[ i ] * data[ at[ i ] * K + k ];
		// (Phong tessellation: towards the point's shadows on the corners' tangent planes)
		const x = data[ o ], y = data[ o + 1 ], z = data[ o + 2 ];
		for ( let i = 0; i < 4; i ++ ) {

			const p = at[ i ] * K, off = 0.6 * w[ i ] * ( ( x - data[ p ] ) * data[ p + 3 ] + ( y - data[ p + 1 ] ) * data[ p + 4 ] + ( z - data[ p + 2 ] ) * data[ p + 5 ] );
			for ( let k = 0; k < 3; k ++ ) data[ o + k ] -= off * data[ p + 3 + k ];

		}
		from[ count ] = s < 0.5 ? ( t < 0.5 ? a : d ) : ( t < 0.5 ? b : c );
		return count ++;

	};
	const edge = ( a: number, b: number, i: number ): number => {

		if ( i === 0 ) return a;
		if ( i === n ) return b;
		const turn = a > b, lo = turn ? b : a, hi = turn ? a : b, key = lo * corners + hi;
		let first = edges.get( key );
		if ( first === undefined ) {

			first = count;
			edges.set( key, first );
			for ( let k = 1; k < n; k ++ ) add( lo, hi, hi, lo, k / n, 0 );

		}
		return first + ( turn ? n - i : i ) - 1;

	};
	let f = 0;
	for ( const list of [ inner, outer ] ) for ( let q = 0; q < list.length; q += 4 ) {

		const a = list[ q ], b = list[ q + 1 ], c = list[ q + 2 ], d = list[ q + 3 ];
		for ( let j = 0; j <= n; j ++ ) for ( let i = 0; i <= n; i ++ ) grid[ i + j * ( n + 1 ) ] = j === 0 ? edge( a, b, i ) : j === n ? edge( d, c, i ) : i === 0 ? edge( a, d, j ) : i === n ? edge( b, c, j ) : add( a, b, c, d, i / n, j / n );
		for ( let j = 0; j < n; j ++ ) for ( let i = 0; i < n; i ++, f += 4 ) {

			const o = i + j * ( n + 1 );
			faces[ f ] = grid[ o ];
			faces[ f + 1 ] = grid[ o + 1 ];
			faces[ f + 2 ] = grid[ o + n + 2 ];
			faces[ f + 3 ] = grid[ o + n + 1 ];

		}

	}
	data = data.subarray( 0, count * K );
	return { data, from, faces, shown };

}

/** The normals of a mesh of four-sided faces, at its points. */
function facing( p: Float32Array, faces: Uint32Array ): Float32Array {

	const out = new Float32Array( p.length );
	for ( let f = 0; f < faces.length; f += 4 ) {

		const a = faces[ f ] * 3, b = faces[ f + 1 ] * 3, c = faces[ f + 2 ] * 3, d = faces[ f + 3 ] * 3;
		const ux = p[ c ] - p[ a ], uy = p[ c + 1 ] - p[ a + 1 ], uz = p[ c + 2 ] - p[ a + 2 ], vx = p[ d ] - p[ b ], vy = p[ d + 1 ] - p[ b + 1 ], vz = p[ d + 2 ] - p[ b + 2 ];
		const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
		for ( const o of [ a, b, c, d ] ) {

			out[ o ] += x;
			out[ o + 1 ] += y;
			out[ o + 2 ] += z;

		}

	}
	for ( let o = 0; o < out.length; o += 3 ) {

		const l = 1 / ( Math.hypot( out[ o ], out[ o + 1 ], out[ o + 2 ] ) || 1 );
		out[ o ] *= l;
		out[ o + 1 ] *= l;
		out[ o + 2 ] *= l;

	}
	return out;

}

/** The mesh without the points no face uses. */
function kept( m: RockMesh ): RockMesh {

	const to = new Int32Array( m.position.length / 3 ).fill( - 1 );
	let n = 0;
	for ( let i = 0; i < m.index.length; i ++ ) {

		const v = m.index[ i ];
		if ( to[ v ] < 0 ) to[ v ] = n ++;
		m.index[ i ] = to[ v ];

	}
	const pick = ( a: Float32Array, k: number ): Float32Array => {

		const out = new Float32Array( n * k );
		for ( let v = 0; v < to.length; v ++ ) if ( to[ v ] >= 0 ) for ( let i = 0; i < k; i ++ ) out[ to[ v ] * k + i ] = a[ v * k + i ];
		return out;

	};
	return { position: pick( m.position, 3 ), normal: pick( m.normal, 3 ), skin: pick( m.skin, SKIN_VALUES ), index: m.index };

}

/** How much of a lattice's cells is rock. */
class Filling {

	/** the smallest block at the last point, and its largest */
	block = 0;
	first = 0;

	private readonly mass: Mass;
	private readonly h: number;
	private readonly sure: number[];
	private readonly last: Int32Array;
	private readonly u = new Float64Array( 3 );
	private readonly q = new Float64Array( 3 );
	/** the cracks that run through the cell: the block whose rows they lie in, how far off, and the way across */
	private readonly near = new Float64Array( 5 * 24 );

	constructor( mass: Mass, h: number ) {

		this.mass = mass;
		this.h = h;
		this.sure = mass.numbers.cuts.map( ( _, l ) => mass.sure( l ) );
		this.last = new Int32Array( mass.numbers.cuts.length );

	}

	/** Before a new row of points. */
	row(): void {

		this.last.fill( - 1 );

	}

	/** At a point, given where it lies in the bent space and how far out of the body. */
	at( x: number, y: number, z: number, q: Float64Array, out: number ): number {

		const { mass, u, last, near } = this, cuts = mass.numbers.cuts, w = 1.2 * this.h, share = 1 + Math.min( 0, out ) / DEEP;
		let at = 0, count = 0, rock = 1, left = 1;
		this.first = 0;
		for ( let l = 0; l < cuts.length; l ++ ) {

			if ( share <= 0 && - out > this.sure[ l ] ) break;
			const cut = cuts[ l ], before = last[ l ];
			mass.along( at, q, u );
			const next: number = before >= 0 && ! cut.ragged && mass.parent( before ) === at && mass.holds( before, u ) ? before : mass.child( l, at, u ), b = next * 6;
			last[ l ] = next;
			for ( let k = cut.ragged ? 4 : 0; k < 6; k ++ ) {

				const side = k & 1 ? 1 : - 1, bound = mass.bounds[ b + k ], away = side * ( bound - u[ k >> 1 ] );
				if ( away > 0.05 && away > w ) continue;
				if ( away < 0.6 * w ) {

					near.fill( 0, count * 5, count * 5 + 5 );
					near[ count * 5 ] = at;
					near[ count * 5 + 1 ] = away;
					near[ count * 5 + 2 + ( k >> 1 ) ] = side;
					count ++;

				}
				if ( share > 0 ) left = Math.min( left, shut( away, share * cut.open[ k > 3 ? 0 : 1 ] * gape( mass.key( at ), Math.round( bound * 4096 ) ), w ) );

			}
			if ( cut.ragged ) {

				const { away, key } = mass.border;
				if ( away < 0.6 * w ) {

					near.set( [ at, away, mass.border.u, mass.border.v, 0 ], count * 5 );
					count ++;

				}
				if ( share > 0 && away < 0.05 ) left = Math.min( left, shut( away, share * cut.open[ 1 ] * gape( key, 70 ), w ) );

			}
			if ( l === 0 && mass.beds ) {

				rock = Math.min( 1, Math.max( 0, 0.5 - mass.ended( next, u[ 2 ], x, y, z ) / w ) );
				if ( rock === 0 ) break;

			} else if ( mass.lost( next ) ) {

				rock = 0;
				break;

			}
			at = next;
			if ( l === 0 ) this.first = at;

		}
		this.block = at;
		// (a crack through the cell with rock on one side only: the cell is part rock)
		const stands = rock > 0;
		for ( let c = 0; c < count; c ++ ) {

			const o = c * 5, away = near[ o + 1 ], far = 2 * away + 0.02 * this.h;
			if ( mass.held( mass.moved( near[ o ], q, near[ o + 2 ] * far, near[ o + 3 ] * far, near[ o + 4 ] * far, this.q ), cuts.length ) === stands ) continue;
			rock = stands ? Math.min( rock, 0.5 + away / w ) : Math.max( rock, 0.5 - away / w );

		}
		return rock * left;

	}

}

/** How much of a cell `w` wide is left beside a crack open by `g` to each side, whose middle lies `away` from the cell's. */
function shut( away: number, g: number, w: number ): number {

	if ( g <= 0 ) return 1;
	return 1 - Math.max( 0, Math.min( away + w / 2, g ) - Math.max( away - w / 2, - g ) ) / w;

}

/** How open one crack is, against the widest: nearly half of them are shut. */
function gape( key: number, k: number ): number {

	const r = chance( key, k );
	return r * r * 1.4 - 0.3;

}

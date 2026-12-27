// A camera over the sea, and the grid on which it wants the water: points of the still sea, one or two to a pixel, spaced as the
// picture sees them.
import type { Block } from './Kernels.ts';

export type Vec = readonly [ number, number, number ];
export const EARTH = 6.371e6;

export interface Camera {
	at: Vec;
	/** a place it looks at */
	to: Vec;
	/** from the picture's left edge to its right one, degrees */
	fov: number;
	/** how far it leans to one side, degrees */
	roll?: number;
}

/** A piece of the still sea in points, and the squares between them, two triangles each. */
export interface Grid {
	/** east, north, how far the points stand apart, slack */
	rest: Float32Array<ArrayBuffer>;
	/** six corners to a square: a b c, a c d */
	faces: Uint32Array<ArrayBuffer>;
	/** points that lie on the line between two others, so that a row of fewer points leaves no gap: which one, between which two, how far along (the bits of a float) */
	between: Uint32Array<ArrayBuffer>;
	/** a plain rectangle of so many rows and columns */
	lawn?: { rows: number; columns: number; step: number };
}

export interface FanOptions {
	/** rows to a pixel */
	along?: number;
	/** points to a pixel across */
	across?: number;
	/** no two rows are closer, metres */
	finest?: number;
	/** no two rows are farther apart than `longest` up to `reach` metres */
	longest?: number;
	reach?: number;
	near?: number;
	far?: number;
	/** how high the highest crests stand over the still water, metres: one close before a low eye covers what lies nearer than the still water that it sees */
	crest?: number;
	/** how much wider than the picture, as a share of it on each side */
	margin?: number;
}

const D = Math.PI / 180;
const cross = ( a: Vec, b: Vec ): Vec => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];
export const unit = ( a: Vec ): Vec => {

	const n = Math.hypot( ...a );
	return [ a[ 0 ] / n, a[ 1 ] / n, a[ 2 ] / n ];

};
const spaced = ( from: number, to: number, count: number ) => Array.from( { length: count }, ( _, i ) => from + ( to - from ) * i / ( count - 1 ) );

export class WaterView {

	/** ahead, to the right, up; the focal length in pixels; which way ahead is, radians from the east */
	readonly ahead: Vec;
	readonly right: Vec;
	readonly up: Vec;
	readonly focus: number;
	readonly way: number;

	constructor( readonly camera: Camera, readonly width: number, readonly height: number ) {

		const { at, to, fov, roll = 0 } = camera;
		this.focus = width / 2 / Math.tan( fov * D / 2 );
		this.ahead = unit( [ to[ 0 ] - at[ 0 ], to[ 1 ] - at[ 1 ], to[ 2 ] - at[ 2 ] ] );
		const flat = unit( cross( this.ahead, [ 0, 0, 1 ] ) ), high = cross( flat, this.ahead ), c = Math.cos( roll * D ), s = Math.sin( roll * D );
		this.right = [ c * flat[ 0 ] + s * high[ 0 ], c * flat[ 1 ] + s * high[ 1 ], c * flat[ 2 ] + s * high[ 2 ] ];
		this.up = [ c * high[ 0 ] - s * flat[ 0 ], c * high[ 1 ] - s * flat[ 1 ], c * high[ 2 ] - s * flat[ 2 ] ];
		this.way = Math.atan2( this.ahead[ 1 ], this.ahead[ 0 ] );

	}

	/** The way out through a place of the picture, pixels from the left and from the top. */
	ray( x: number, y: number ): Vec {

		const { ahead, right, up, focus, width, height } = this, a = x - width / 2, b = height / 2 - y;
		return unit( [ 0, 1, 2 ].map( ( i ) => ahead[ i ] * focus + right[ i ] * a + up[ i ] * b ) as unknown as Vec );

	}

	/** Where such a ray meets the level z. */
	ground( x: number, y: number, z = 0 ): readonly [ number, number ] {

		const { at } = this.camera, d = this.ray( x, y ), t = ( z - at[ 2 ] ) / Math.min( d[ 2 ], - 1e-9 );
		return [ at[ 0 ] + d[ 0 ] * t, at[ 1 ] + d[ 1 ] * t ];

	}

	/** The numbers by which the shaders know the camera (eye.wgsl). `shift`: how far the picture is moved, pixels; `pad`: how much wider the views of what lies in or under the water are, pixels on each side; `level`: the still water's. */
	eye( { shift = [ 0, 0 ], pad = 0, level = 0, turn = 0 }: { shift?: readonly [ number, number ]; pad?: number; level?: number; turn?: number } = {} ): Block {

		return { at: [ ...this.camera.at, this.focus ], ahead: [ ...this.ahead, this.width ], right: [ ...this.right, this.height ], up: [ ...this.up, level ], shift: [ ...shift, pad, turn ] };

	}

	/** Rows of the still sea ever farther from the eye's foot. The points of a row stand no closer than the rows do, which is all that a wave can be drawn by. */
	fan( { along = 2, across = 1.5, finest = 0.004, longest = 1e9, reach = 1e9, near, far, crest = 0, margin = 0.06 }: FanOptions = {} ): Grid {

		const { width: W, height: H, focus, way, camera: { at: [ east, north, high ] } } = this;
		const xs = spaced( - margin * W, ( 1 + margin ) * W, 60 ), ys = spaced( - margin * H, ( 1 + margin ) * H, 60 );
		const rim = [ ...xs.flatMap( ( x ) => [ this.ray( x, - margin * H ), this.ray( x, ( 1 + margin ) * H ) ] ), ...ys.flatMap( ( y ) => [ this.ray( - margin * W, y ), this.ray( ( 1 + margin ) * W, y ) ] ) ];
		// (where the picture shows the eye's own foot, the rows begin there and go all round it)
		const { ahead, right, up } = this, below = - ahead[ 2 ], foot = below > 0 && Math.abs( right[ 2 ] / below ) * focus < ( 0.5 + margin ) * W && Math.abs( up[ 2 ] / below ) * focus < ( 0.5 + margin ) * H;
		const met = rim.filter( ( d ) => d[ 2 ] < - 1e-4 ).map( ( d ) => Math.hypot( d[ 0 ], d[ 1 ] ) / - d[ 2 ] * high ), closest = foot ? 0 : Math.min( ...met );
		const sides = rim.map( ( d ) => {

			const a = Math.atan2( d[ 1 ], d[ 0 ] ) - way;
			return Math.atan2( Math.sin( a ), Math.cos( a ) );

		} ), from = foot ? Math.PI : Math.max( ...sides ), to = foot ? - Math.PI : Math.min( ...sides ), end = Math.min( far ?? 1.25 * Math.sqrt( 2 * EARTH * high ), met.length === rim.length ? 1.1 * Math.max( ...met ) : Infinity );
		const rows = [ near ?? ( foot ? 0.2 * high / focus : Math.max( closest * Math.min( 0.9, 1 - 1.1 * crest / high ), 0.02 ) ) ];
		while ( rows[ rows.length - 1 ] < end ) {

			const x = rows[ rows.length - 1 ];
			rows.push( x + Math.min( Math.max( ( high * high + x * x ) / ( high * focus * along ), finest ), x < reach ? longest : 1e9 ) );

		}
		// (a row may have every second, fourth … point only, up to every 32nd)
		const n = Math.ceil( ( from - to ) * focus * across / 32 ) * 32 + 1, step = ( from - to ) / ( n - 1 ), last = rows.length - 1;
		const apart = rows.map( ( _, i ) => i === 0 ? rows[ 1 ] - rows[ 0 ] : i === last ? rows[ last ] - rows[ last - 1 ] : ( rows[ i + 1 ] - rows[ i - 1 ] ) / 2 );
		const stride = rows.slice( 0, last ).map( ( r, i ) => Math.min( Math.max( Math.floor( Math.log2( Math.max( apart[ i ] / ( r * step ), 1 ) * 1.001 ) ), 0 ), 5 ) );
		const own = rows.map( ( _, i ) => Math.min( stride[ Math.max( i - 1, 0 ) ], stride[ Math.min( i, last - 1 ) ] ) ), start: number[] = [];
		let points = 0;
		for ( const k of own ) {

			start.push( points );
			points += ( ( n - 1 ) >> k ) + 1;

		}
		const rest = new Float32Array( points * 4 ), between: number[] = [], bits = new DataView( new ArrayBuffer( 4 ) ), east1 = new Float64Array( n ), north1 = new Float64Array( n );
		for ( let j = 0; j < n; j ++ ) {

			const a = from + ( to - from ) * j / ( n - 1 ) + way;
			east1[ j ] = Math.cos( a );
			north1[ j ] = Math.sin( a );

		}
		rows.forEach( ( r, i ) => {

			const k = own[ i ], wide = Math.max( stride[ Math.max( i - 1, 0 ) ], stride[ Math.min( i, last - 1 ) ] ), space = Math.max( apart[ i ], r * step * 2 ** k ), q = 1 << wide - k;
			for ( let j = 0, p = start[ i ]; j < n; j += 1 << k, p ++ ) {

				rest[ 4 * p ] = east + r * east1[ j ];
				rest[ 4 * p + 1 ] = north + r * north1[ j ];
				rest[ 4 * p + 2 ] = space;
				const w = ( j >> k ) % q;
				if ( w === 0 ) continue;
				bits.setFloat32( 0, w / q );
				between.push( p, p - w, p - w + q, bits.getUint32( 0 ) );

			}

		} );
		const squares = stride.reduce( ( sum, k ) => sum + ( ( n - 1 ) >> k ), 0 ), faces = new Uint32Array( squares * 6 );
		let f = 0;
		stride.forEach( ( k, i ) => {

			for ( let j = 0; j < n - 1; j += 1 << k ) {

				const a = start[ i ] + ( j >> own[ i ] ), b = start[ i ] + ( j + ( 1 << k ) >> own[ i ] ), c = start[ i + 1 ] + ( j + ( 1 << k ) >> own[ i + 1 ] ), d = start[ i + 1 ] + ( j >> own[ i + 1 ] );
				faces[ f ++ ] = a;
				faces[ f ++ ] = b;
				faces[ f ++ ] = c;
				faces[ f ++ ] = a;
				faces[ f ++ ] = c;
				faces[ f ++ ] = d;

			}

		} );
		return { rest, faces, between: Uint32Array.from( between ) };

	}

	/** A plain square grid under the whole picture, for a steep look down; or over a box ( west, south, east, north ). */
	lawn( step: number, { margin = 0.05, box }: { margin?: number; box?: readonly [ number, number, number, number ] } = {} ): Grid {

		const { width: W, height: H } = this, m = margin, corners = [ [ - m * W, - m * H ], [ W * ( 1 + m ), - m * H ], [ W * ( 1 + m ), H * ( 1 + m ) ], [ - m * W, H * ( 1 + m ) ] ].map( ( [ x, y ] ) => this.ground( x, y ) );
		const [ west, south, east, north ] = box ?? [ Math.min( ...corners.map( ( c ) => c[ 0 ] ) ), Math.min( ...corners.map( ( c ) => c[ 1 ] ) ), Math.max( ...corners.map( ( c ) => c[ 0 ] ) ), Math.max( ...corners.map( ( c ) => c[ 1 ] ) ) ];
		return lawn( [ west, south ], Math.floor( ( east - west ) / step ) + 1, Math.floor( ( north - south ) / step ) + 1, step );

	}

}

/** A rectangle of points, the first one at `corner`. `bare`: without the squares, for what only asks where the water is. */
export function lawn( corner: readonly [ number, number ], columns: number, rows: number, step: number, bare = false ): Grid {

	const rest = new Float32Array( columns * rows * 4 ), faces = new Uint32Array( bare ? 0 : ( columns - 1 ) * ( rows - 1 ) * 6 );
	for ( let j = 0, p = 0; j < rows; j ++ ) for ( let i = 0; i < columns; i ++, p += 4 ) {

		rest[ p ] = corner[ 0 ] + i * step;
		rest[ p + 1 ] = corner[ 1 ] + j * step;
		rest[ p + 2 ] = step;

	}
	if ( ! bare ) for ( let j = 0, f = 0; j < rows - 1; j ++ ) for ( let i = 0, a = j * columns; i < columns - 1; i ++, a ++ ) {

		faces[ f ++ ] = a;
		faces[ f ++ ] = a + 1;
		faces[ f ++ ] = a + columns + 1;
		faces[ f ++ ] = a;
		faces[ f ++ ] = a + columns + 1;
		faces[ f ++ ] = a + columns;

	}
	return { rest, faces, between: new Uint32Array( 0 ), lawn: { rows, columns, step } };

}

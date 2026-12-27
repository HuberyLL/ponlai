// An animal's outline out of a picture: a PNG that is white where the animal is and black round it.
import { readFileSync } from 'node:fs';
import zlib from 'node:zlib';

/** How white the picture is at a place between its pixels, 0 to 255; black outside it. */
export function readOutline( file ) {

	const b = readFileSync( file ), packed = [];
	let width = 0, height = 0, deep = 0, kind = 0;
	for ( let o = 8; o < b.length; ) {

		const n = b.readUInt32BE( o ), name = b.toString( 'latin1', o + 4, o + 8 ), d = b.subarray( o + 8, o + 8 + n );
		if ( name === 'IHDR' ) { width = d.readUInt32BE( 0 ); height = d.readUInt32BE( 4 ); deep = d[ 8 ]; kind = d[ 9 ]; }
		if ( name === 'IDAT' ) packed.push( d );
		o += n + 12;

	}
	const channels = { 0: 1, 2: 3, 4: 2, 6: 4 }[ kind ];
	if ( deep !== 8 || ! channels ) throw new Error( `${ file }: only PNGs of 8 bits a channel, without a palette, are read` );
	const raw = zlib.inflateSync( Buffer.concat( packed ) ), stride = width * channels, white = new Uint8Array( width * height );
	let above = new Uint8Array( stride );
	for ( let y = 0; y < height; y ++ ) {

		const how = raw[ y * ( stride + 1 ) ], row = raw.subarray( y * ( stride + 1 ) + 1, ( y + 1 ) * ( stride + 1 ) );
		for ( let i = 0; i < stride; i ++ ) {

			const a = i < channels ? 0 : row[ i - channels ], u = above[ i ], c = i < channels ? 0 : above[ i - channels ], p = a + u - c, pa = Math.abs( p - a ), pu = Math.abs( p - u ), pc = Math.abs( p - c );
			row[ i ] += how === 1 ? a : how === 2 ? u : how === 3 ? a + u >> 1 : how === 4 ? pa <= pu && pa <= pc ? a : pu <= pc ? u : c : 0;

		}
		for ( let x = 0; x < width; x ++ ) white[ y * width + x ] = row[ x * channels ];
		above = row;

	}
	const at = ( x, y ) => x < 0 || y < 0 || x >= width || y >= height ? 0 : white[ y * width + x ];
	return ( px, py ) => { const x = Math.floor( px - 0.5 ), y = Math.floor( py - 0.5 ), f = px - 0.5 - x, g = py - 0.5 - y; return ( at( x, y ) * ( 1 - f ) + at( x + 1, y ) * f ) * ( 1 - g ) + ( at( x, y + 1 ) * ( 1 - f ) + at( x + 1, y + 1 ) * f ) * g; };

}

/** How far the animal's edge lies from a point inside it, going one way; nothing where none is met within `limit`. */
export function edgeFrom( white, [ x, y ], [ dx, dy ], limit ) {

	const step = 0.25;
	let last = white( x, y );
	if ( last < 128 ) return null;
	for ( let d = step; d <= limit; d += step ) {

		const now = white( x + dx * d, y + dy * d );
		if ( now < 128 && white( x + dx * ( d + 1.5 ), y + dy * ( d + 1.5 ) ) < 128 ) return d - step * ( 128 - now ) / Math.max( 1e-6, last - now );
		last = now;

	}
	return null;

}

/** The same to a line drawn by hand, where one part of the animal lies before another and no edge shows. */
export function lineFrom( [ x, y ], [ dx, dy ], line, limit ) {

	let best = null;
	for ( let i = 1; i < line.length; i ++ ) {

		const [ ax, ay ] = line[ i - 1 ], ex = line[ i ][ 0 ] - ax, ey = line[ i ][ 1 ] - ay, k = dx * ey - dy * ex;
		if ( Math.abs( k ) < 1e-9 ) continue;
		const d = ( ( ax - x ) * ey - ( ay - y ) * ex ) / k, f = ( ( ax - x ) * dy - ( ay - y ) * dx ) / k;
		if ( d > 0 && d <= limit && f >= 0 && f <= 1 && ( best === null || d < best ) ) best = d;

	}
	return best;

}

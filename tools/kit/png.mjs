// Encodes 8-bit RGB pixels as a PNG, for the tools that write images of their own.
//
// `encodePng( { width, height, data }, level )`: `data` holds width * height * 3 bytes, rows from
// the top; every row is written unfiltered in one IDAT chunk, deflated at `level` (6). The same
// pixels and level give the same bytes.
import zlib from 'node:zlib';

function chunk( type, body ) {

	const head = Buffer.alloc( 8 ), tail = Buffer.alloc( 4 );
	head.writeUInt32BE( body.length, 0 ); head.write( type, 4, 'latin1' );
	tail.writeUInt32BE( zlib.crc32( Buffer.concat( [ Buffer.from( type, 'latin1' ), body ] ) ), 0 );
	return Buffer.concat( [ head, body, tail ] );

}

export function encodePng( { width, height, data }, level = 6 ) {

	const ihdr = Buffer.alloc( 13 );
	ihdr.writeUInt32BE( width, 0 ); ihdr.writeUInt32BE( height, 4 ); ihdr[ 8 ] = 8; ihdr[ 9 ] = 2;
	const raw = Buffer.alloc( ( width * 3 + 1 ) * height );
	for ( let y = 0; y < height; y ++ ) Buffer.from( data.buffer, data.byteOffset + y * width * 3, width * 3 ).copy( raw, y * ( width * 3 + 1 ) + 1 );
	return Buffer.concat( [ Buffer.from( [ 137, 80, 78, 71, 13, 10, 26, 10 ] ), chunk( 'IHDR', ihdr ), chunk( 'IDAT', zlib.deflateSync( raw, { level } ) ), chunk( 'IEND', Buffer.alloc( 0 ) ) ] );

}

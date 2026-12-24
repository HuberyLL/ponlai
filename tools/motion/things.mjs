// Reads what was tracked beside a performer in a RoboMoCap session: each thing's place and turn over
// the take, and which hands hold it.
//
// A module of the library's build (tools/motion/README.md). The dataset keeps them in a session's
// motions/objects.npz (a zip of NumPy arrays), in metres with z up; its meta.json says how that frame
// lies to the take's own (tools/motion/take.mjs), in which they are given back here.
import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';

/** The files of a zip that `wanted` says yes to, by name: each its name and what gives its content. */
export function* unzip( file, wanted = () => true ) {

	// the zip's directory, from the record at the file's end
	let end = file.length - 22;
	while ( file.readUInt32LE( end ) !== 0x06054b50 ) end --;
	let at = file.readUInt32LE( end + 16 );
	for ( let n = file.readUInt16LE( end + 10 ); n > 0; n -- ) {

		const method = file.readUInt16LE( at + 10 ), size = file.readUInt32LE( at + 20 ), named = file.readUInt16LE( at + 28 ), local = file.readUInt32LE( at + 42 );
		const name = file.toString( 'latin1', at + 46, at + 46 + named );
		at += 46 + named + file.readUInt16LE( at + 30 ) + file.readUInt16LE( at + 32 );
		if ( ! wanted( name ) ) continue;
		const from = local + 30 + file.readUInt16LE( local + 26 ) + file.readUInt16LE( local + 28 ), packed = file.subarray( from, from + size );
		yield [ name, () => method === 0 ? packed : inflateRawSync( packed ) ];

	}

}

/** The arrays of an .npz file by name: `shape`, and `at( i )` a value of it. */
export function readNpz( path, wanted ) {

	const named = ( file ) => file.replace( /\.npy$/, '' );
	return Object.fromEntries( [ ...unzip( readFileSync( path ), ( file ) => wanted.includes( named( file ) ) ) ].map( ( [ file, content ] ) => [ named( file ), readNpy( content() ) ] ) );

}

function readNpy( b ) {

	const long = b[ 6 ] > 1, size = long ? b.readUInt32LE( 8 ) : b.readUInt16LE( 8 ), from = ( long ? 12 : 10 ) + size;
	const head = b.toString( 'latin1', from - size, from ), type = /'descr': '([^']+)'/.exec( head )[ 1 ];
	const shape = /'shape': \(([^)]*)\)/.exec( head )[ 1 ].split( ',' ).filter( ( s ) => s.trim() ).map( Number );
	const kind = type.slice( 1 ), wide = Number( kind.slice( 1 ) );
	const read = { f4: ( i ) => b.readFloatLE( from + i * 4 ), f8: ( i ) => b.readDoubleLE( from + i * 8 ), i1: ( i ) => b.readInt8( from + i ), u1: ( i ) => b[ from + i ], b1: ( i ) => b[ from + i ],
		[ `U${ wide }` ]: ( i ) => b.toString( 'utf16le', from + i * wide * 4, from + ( i + 1 ) * wide * 4 ).replaceAll( '\0', '' ) }[ kind ];
	if ( ! read ) throw new Error( `an array of ${ type } is not read` );
	return { shape, at: read };

}

/** The things of a session: per thing its `name`, and per frame of the capture (its own rate) the
 * hands that hold it (`held`: 1 the left, 2 the right), whether its place is known (`seen`), and its
 * place and axes in the take's frame (`pose( f )`: 12 numbers, the three axes and the place, m). */
export function readThings( objects, meta ) {

	const { names, held_by, valid, T_world_obj } = readNpz( objects, [ 'names', 'held_by', 'valid', 'T_world_obj' ] );
	const to = JSON.parse( readFileSync( meta, 'utf8' ).replace( /\bNaN\b/g, 'null' ) ).canonical.T_canon_nokov_mm, [ things, count ] = valid.shape;
	// from the levelled frame back to the take's: the inverse of a turn, a scale and a shift
	const scale = Math.hypot( to[ 0 ][ 0 ], to[ 1 ][ 0 ], to[ 2 ][ 0 ] );
	const back = ( v, shift ) => [ 0, 1, 2 ].map( ( k ) => [ 0, 1, 2 ].reduce( ( s, i ) => s + to[ i ][ k ] / scale * ( v[ i ] - ( shift ? to[ i ][ 3 ] : 0 ) ), 0 ) );
	return Array.from( { length: things }, ( _, i ) => ( {
		name: names.at( i ), count,
		held: ( f ) => held_by.at( i * count + f ),
		seen: ( f ) => valid.at( i * count + f ) === 1,
		pose: ( f ) => {

			const o = ( i * count + f ) * 16, column = ( c ) => [ 0, 1, 2 ].map( ( r ) => T_world_obj.at( o + r * 4 + c ) );
			return [ ...back( column( 0 ) ), ...back( column( 1 ) ), ...back( column( 2 ) ), ...back( column( 3 ), true ) ];

		},
	} ) );

}

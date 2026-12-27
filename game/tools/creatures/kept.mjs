// What takes long to work out and is asked for again and again, kept in a file until the code or the tables that it comes from change.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const KINDS = { Float64Array: Float32Array, Float32Array, Uint32Array, Int32Array, Uint8Array };

/** An object as bytes: its text, and after it the lists of numbers in it as they are ( those of doubles as floats ). */
export function packed( o ) {

	const lists = [], text = Buffer.from( JSON.stringify( o, ( k, v ) => ArrayBuffer.isView( v ) ? { list: v.constructor.name, at: lists.push( v ) - 1, long: v.length } : v ) ), size = Buffer.alloc( 8 ), fill = Buffer.alloc( ( 8 - text.length % 8 ) % 8, 32 );
	size.writeUInt32LE( text.length + fill.length );
	return Buffer.concat( [ size, text, fill, ...lists.flatMap( ( v ) => { const b = KINDS[ v.constructor.name ].from( v ), bytes = Buffer.from( b.buffer ); return [ bytes, Buffer.alloc( ( 8 - bytes.length % 8 ) % 8 ) ]; } ) ] );

}

/** And back. */
export function unpacked( b ) {

	const long = b.readUInt32LE( 0 ), found = [], o = JSON.parse( b.toString( 'utf8', 8, 8 + long ), ( k, v ) => { if ( v && v.list ) found.push( v ); return v; } ), at = [];
	let from = b.byteOffset + 8 + long;
	for ( const v of found.toSorted( ( x, y ) => x.at - y.at ) ) { const Kept = KINDS[ v.list ], bytes = v.long * Kept.BYTES_PER_ELEMENT; at[ v.at ] = globalThis[ v.list ].from( new Kept( b.buffer.slice( from, from + bytes ) ) ); from += bytes + ( 8 - bytes % 8 ) % 8; }
	const back = ( v ) => { if ( ! v || typeof v !== 'object' ) return v; if ( v.list ) return at[ v.at ]; for ( const k of Object.keys( v ) ) v[ k ] = back( v[ k ] ); return v; };
	return back( o );

}

/** What `make` makes, from `file` if it was made there of the same code: `of` names the files beside this one that it depends on, `also` is anything else that it does. */
export function kept( file, of, also, make ) {

	const hash = createHash( 'sha1' );
	for ( const f of [ ...of, 'kept.mjs' ] ) hash.update( readFileSync( new URL( f, import.meta.url ) ) );
	const key = hash.update( JSON.stringify( also ) ).digest( 'hex' );
	try { const b = readFileSync( file ), k = unpacked( b ); if ( k.key === key ) return k.of; } catch { /* it is made */ }
	const made = packed( { key, of: make() } ), beside = `${ file }.${ process.pid }`;
	mkdirSync( dirname( file ), { recursive: true } );
	writeFileSync( beside, made );
	renameSync( beside, file );
	// ( as it will be read the next time, to the last digit: what is made of it is the same then )
	return unpacked( made ).of;

}

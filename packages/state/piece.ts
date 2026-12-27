// How a piece of a world and a list of them are written: as text in one order, named by what it says, and packed.
//
// The same facts give the same text, so the same name: what did not change is not written again, two worlds that part share what they
// have in common, and what was damaged is told by its name. The name is taken of the text and not of the packed bytes, which may
// differ between machines.
import { fromJson, toJson } from './shape.ts';
import type { Piece } from './Table.ts';

// A thing is told by its place in the list, so its id is written once however many facts it has.
type Written = [ things: string[], inside: number[], facts: [ string, number[], unknown[] ][] ];

export function pieceText( { things, facts }: Piece ): string {

	const at = new Map( things.map( ( [ id ], i ) => [ id, i ] ) );
	return JSON.stringify( [ things.map( ( [ id ] ) => id ), things.map( ( [ , inside ] ) => at.get( inside ) ?? - 1 ), facts.map( ( [ name, those ] ) => [ name, those.map( ( [ id ] ) => at.get( id ) ), those.map( ( [ , value ] ) => toJson( value ) ) ] ) ] );

}

export function readPiece( text: string ): Piece {

	const [ ids, inside, facts ] = JSON.parse( text ) as Written;
	return {
		root: ids[ inside.indexOf( - 1 ) ],
		things: ids.map( ( id, i ) => [ id, ids[ inside[ i ] ] ?? '' ] ),
		facts: facts.map( ( [ name, at, values ] ) => [ name, at.map( ( i, k ) => [ ids[ i ], fromJson( values[ k ] ) ] ) ] ),
	};

}

const utf8 = new TextEncoder(), text8 = new TextDecoder( 'utf-8', { fatal: true } );
export const bytesOf = ( text: string ): Uint8Array<ArrayBuffer> => utf8.encode( text );
export const textOf = ( bytes: Uint8Array ): string => text8.decode( bytes );

export async function nameOf( text: string ): Promise<string> {

	const hash = new Uint8Array( await crypto.subtle.digest( 'SHA-256', bytesOf( text ) ) );
	return Array.from( hash, ( b ) => b.toString( 16 ).padStart( 2, '0' ) ).join( '' );

}

async function through( bytes: Uint8Array<ArrayBuffer>, pipe: CompressionStream | DecompressionStream ): Promise<Uint8Array<ArrayBuffer>> {

	const into = pipe.writable.getWriter();
	// (what is wrong with the bytes is told by the reading side)
	into.write( bytes ).catch( () => {} );
	into.close().catch( () => {} );
	return new Uint8Array( await new Response( pipe.readable ).arrayBuffer() );

}

/** Shorter than this a text is left as it is: a file takes a block of the disk however little is in it. */
const SHORT = 2048;

/** A text for a file: a byte that says how, and the text or what it packs to. */
export async function pack( text: string ): Promise<Uint8Array<ArrayBuffer>> {

	const packs = text.length > SHORT, bytes = packs ? await through( bytesOf( text ), new CompressionStream( 'deflate-raw' ) ) : bytesOf( text ), all = new Uint8Array( bytes.length + 1 );
	all[ 0 ] = packs ? 1 : 0;
	all.set( bytes, 1 );
	return all;

}
export const unpack = async ( bytes: Uint8Array<ArrayBuffer> ): Promise<string> => textOf( bytes[ 0 ] ? await through( bytes.slice( 1 ), new DecompressionStream( 'deflate-raw' ) ) : bytes.subarray( 1 ) );

const CRC = Uint32Array.from( { length: 256 }, ( _, n ) => { for ( let k = 0; k < 8; k ++ ) n = n & 1 ? 0xedb88320 ^ ( n >>> 1 ) : n >>> 1; return n; } );
const sumOf = ( text: string ): string => {

	let c = - 1;
	for ( const b of bytesOf( text ) ) c = CRC[ ( c ^ b ) & 255 ] ^ ( c >>> 8 );
	return ( ( c ^ - 1 ) >>> 0 ).toString( 16 ).padStart( 8, '0' );

};

/** A line that tells whether all of it is there. */
export const lineOf = ( text: string ): string => `${ sumOf( text ) } ${ text }\n`;

/** The lines from the start on that are whole; `whole`: nothing comes after them. */
export function linesOf( bytes: Uint8Array ): { lines: string[]; whole: boolean } {

	const lines: string[] = [];
	for ( let at = 0; at < bytes.length; ) {

		const end = bytes.indexOf( 10, at );
		let line = '';
		try { line = end < 0 ? '' : textOf( bytes.subarray( at, end ) ); } catch { /* (cut within a letter: not whole) */ }
		if ( line[ 8 ] !== ' ' || sumOf( line.slice( 9 ) ) !== line.slice( 0, 8 ) ) return { lines, whole: false };
		lines.push( line.slice( 9 ) );
		at = end + 1;

	}
	return { lines, whole: true };

}

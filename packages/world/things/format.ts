// What stands in a cooked world, as it lies on the disk: every plant and stone, by the cell it stands in.
//
// There are three crowds of them: what is seen from anywhere, what is seen from some way off, and what only the near needs. The
// first is all there from the start, the others are fetched as one comes near.

/** the side of a cell, metres */
export const CELL = 64;
export const CROWDS = 3;
/** One of them: x, y, z; then its kind, how it is turned, how large it is and a lot to tell it by, a byte each; then the way the ground faces under it, x and z, and how deep in the wood it is. */
export const ONE = 5;
/** how large, as a byte: from the least to the most */
export const LEAST = 0.4, MOST = 1.8;
/** A stone's top as one steps on it: how high it is over each square of a grid of so many each way, over the ball it lies in, from its middle; null where there is none of it. */
export const TOPS = 24;
/** One cell of a crowd in the list: i, j, the crowd, where it begins and how many there are. */
export const ENTRY = 5;
/** how many places each way are told of how the small ones look from afar ( tools/world/cover.mjs ) */
export const COVER = 1024;

/** One of them as it stands: which of the things that are built, where, how it is turned about its height, in radians, how large it is, and the way the ground faces under it, x and z. */
export interface One { thing: number; x: number; y: number; z: number; turn: number; size: number; nx: number; nz: number }
export const one = (): One => ( { thing: 0, x: 0, y: 0, z: 0, turn: 0, size: 1, nx: 0, nz: 0 } );
/** Many of them, however they are written down: `read` tells number k. */
export interface Ones { count: number; read( k: number, out: One ): void }

/** What the fourth and the fifth number of one say. ( A byte had room for 256 kinds: the rest of a kind's number lies in the last byte, which was none before. ) */
export const wordsOf = ( thing: number, turn: number, size: number, lot: number, nx: number, nz: number, wood: number ): [ number, number ] => {

	const byte = ( v: number ): number => Math.round( v * 255 );
	return [ ( thing & 255 | ( turn & 255 ) << 8 | byte( ( size - LEAST ) / ( MOST - LEAST ) ) << 16 | ( lot & 255 ) << 24 ) >>> 0, ( byte( nx * 0.5 + 0.5 ) | byte( nz * 0.5 + 0.5 ) << 8 | byte( wood ) << 16 | thing >> 8 << 24 ) >>> 0 ];

};

/** Those of a crowd as it lies on the disk, from number `first` on. */
export function onesOf( bytes: ArrayBuffer, first = 0, count = bytes.byteLength / 4 / ONE - first ): Ones {

	const f = new Float32Array( bytes ), u = new Uint32Array( bytes );
	return { count, read( k, out ) {

		const o = ( first + k ) * ONE, a = u[ o + 3 ], b = u[ o + 4 ];
		out.thing = a & 255 | b >>> 24 << 8;
		out.x = f[ o ]; out.y = f[ o + 1 ]; out.z = f[ o + 2 ];
		out.turn = ( a >>> 8 & 255 ) / 256 * 2 * Math.PI;
		out.size = LEAST + ( a >>> 16 & 255 ) / 255 * ( MOST - LEAST );
		out.nx = ( b & 255 ) / 127.5 - 1;
		out.nz = ( b >>> 8 & 255 ) / 127.5 - 1;
		// ( a byte has no middle: what is so nearly level stands upright )
		if ( Math.hypot( out.nx, out.nz ) < 0.02 ) out.nx = out.nz = 0;

	} };

}

/** how many numbers tell the card of one that has its picture ( stand.wgsl ), and how many of them it is handed at a time ( sift.wgsl ) */
export const TOLD = 8, HANDFUL = 64;
/** Those with pictures as the card has them, in whole handfuls, of which the last is filled with nothing: `sheets`: which sheet of pictures each thing has; `wides`: how wide each is at a size of 1, metres. */
export function toldOf( { count, read }: Ones, sheets: ArrayLike<number>, wides: ArrayLike<number> ): Float32Array<ArrayBuffer> {

	const numbers = new Float32Array( Math.ceil( count / HANDFUL ) * HANDFUL * TOLD ), words = new Uint32Array( numbers.buffer ), at = one(), short = ( v: number ): number => Math.round( v * 32767 ) & 0xffff;
	for ( let k = 0; k < count; k ++ ) {

		read( k, at );
		const o = k * TOLD;
		numbers[ o ] = at.x; numbers[ o + 1 ] = at.y; numbers[ o + 2 ] = at.z; numbers[ o + 3 ] = at.size;
		words[ o + 4 ] = sheets[ at.thing ];
		numbers[ o + 5 ] = at.turn; numbers[ o + 6 ] = wides[ at.thing ] * at.size;
		words[ o + 7 ] = ( short( at.nx ) | short( at.nz ) << 16 ) >>> 0;

	}
	return numbers;

}

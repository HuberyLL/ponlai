// How a page of the book of grown clouds is packed for the way over the net: which brick stands where, two bytes each, then the bricks, all in
// one deflate stream. A brick's last layers are the next one's first, so only the others are written down; but a page that repeats sideways has all.
import type { PageFile } from './BookIndex.ts';

/** Cells a side of a brick, and of those the ones that are its own. */
export const BRICK = 16, OWN = 15;

/** Whole numbers of 16 bits that say which brick stands where. */
export const wordsOf = ( { many: [ x, y, z ] }: PageFile ) => x * y * z + x * y * z % 2;

/** A page as it goes onto the card, from what its stream held: which brick where, then every brick with the layers that it shares. */
export function unpacked( page: PageFile, data: Uint8Array ): ArrayBuffer {

	const { many: [ nx, ny, nz ], bricks, whole } = page, head = wordsOf( page ) * 2, out = new Uint8Array( head + bricks * BRICK ** 3 );
	if ( whole ) {

		out.set( data );
		return out.buffer;

	}
	out.set( data.subarray( 0, head ) );
	for ( let k = 0; k < bricks; k ++ ) for ( let z = 0; z < OWN; z ++ ) for ( let y = 0; y < OWN; y ++ ) {

		const from = head + ( ( k * OWN + z ) * OWN + y ) * OWN, to = head + ( ( k * BRICK + z ) * BRICK + y ) * BRICK;
		for ( let x = 0; x < OWN; x ++ ) out[ to + x ] = data[ from + x ];

	}
	const which = new Uint16Array( out.buffer, 0, head / 2 ), next = new Uint16Array( 8 );
	for ( let i = 0; i < nx * ny * nz; i ++ ) {

		if ( which[ i ] === 0 ) continue;
		const x = i % nx, y = Math.floor( i / nx ) % ny, z = Math.floor( i / ( nx * ny ) );
		for ( let n = 1; n < 8; n ++ ) {

			const a = x + ( n & 1 ), b = y + ( n >> 1 & 1 ), c = z + ( n >> 2 );
			next[ n ] = a < nx && b < ny && c < nz ? which[ ( c * ny + b ) * nx + a ] : 0;

		}
		for ( let w = 0; w < BRICK; w ++ ) for ( let v = 0; v < BRICK; v ++ ) for ( let u = v === OWN || w === OWN ? 0 : OWN; u < BRICK; u ++ ) {

			const from = next[ ( u === OWN ? 1 : 0 ) + ( v === OWN ? 2 : 0 ) + ( w === OWN ? 4 : 0 ) ];
			if ( from > 0 ) out[ head + ( ( ( which[ i ] - 1 ) * BRICK + w ) * BRICK + v ) * BRICK + u ] = data[ head + ( ( ( from - 1 ) * OWN + w % OWN ) * OWN + v % OWN ) * OWN + u % OWN ];

		}

	}
	return out.buffer;

}

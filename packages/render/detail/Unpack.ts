// Reads packed blocks back (packed.wgsl does it on the graphics card): for the tools that look at what has been built.
import { BLOCK, LOOSE, LOOSE_WORDS, WORDS } from './Pack.ts';

/** How many triangles and corners a block has, whether its triangles are loose, and the first of its thing's materials: by its word 11. */
export const countsOf = ( word: number ): { triangles: number; corners: number; loose: boolean; materials: number } => ( { triangles: word & 255, corners: word >>> 8 & 511, loose: ( word & LOOSE ) !== 0, materials: word >>> 18 } );

export interface Unpacked {
	/** three numbers a corner, in the thing's own room */
	places: Float64Array;
	/** three corners a triangle, and its material */
	index: Uint32Array;
	material: Uint32Array;
	/** the first word of a corner's own numbers, or of its triangle's */
	words: Uint32Array;
	loose: boolean;
}

/** A block of `blocks`, by its number. */
export function unpacked( blocks: Uint32Array, corners: Uint32Array, triangles: Uint32Array, block: number ): Unpacked {

	const o = block * BLOCK, own = new Float32Array( blocks.buffer, blocks.byteOffset + o * 4, BLOCK ), { triangles: n, corners: m, loose, materials } = countsOf( blocks[ o + 11 ] ), first = blocks[ o + 9 ];
	const places = new Float64Array( m * 3 ), words = new Uint32Array( m ), index = new Uint32Array( n * 3 ), material = new Uint32Array( n );
	for ( let c = 0; c < m; c ++ ) {

		const t = c / 3 | 0, w = first + ( loose ? t * LOOSE_WORDS + c % 3 * 2 : c * WORDS );
		words[ c ] = loose ? first + t * LOOSE_WORDS : w;
		places[ c * 3 ] = own[ 12 ] + own[ 15 ] * ( corners[ w ] & 0xffff );
		places[ c * 3 + 1 ] = own[ 13 ] + own[ 15 ] * ( corners[ w ] >>> 16 );
		places[ c * 3 + 2 ] = own[ 14 ] + own[ 15 ] * ( corners[ w + 1 ] & 0xffff );

	}
	for ( let t = 0; t < n; t ++ ) {

		const word = triangles[ blocks[ o + 10 ] + t ];
		for ( let k = 0; k < 3; k ++ ) index[ t * 3 + k ] = loose ? t * 3 + k : word >>> 8 * k & 255;
		material[ t ] = materials + ( word >>> 24 );

	}
	return { places, index, material, words, loose };

}

const fromHalf = ( h: number ): number => { const e = h >> 10 & 31, m = h & 1023; return ( h & 0x8000 ? - 1 : 1 ) * ( e === 0 ? m * 2 ** - 24 : ( 1 + m / 1024 ) * 2 ** ( e - 15 ) ); };
const tenBits = ( v: number, at: number ): number => ( v << 22 - at >> 22 ) / 511;

/** What a block's corner carries but for its place; `first` is the block's first triangle ( `blocks` word 10 ). */
export function carriedAt( { words, loose }: Unpacked, corners: Uint32Array, triangles: Uint32Array, first: number, corner: number ): { normal: number[]; uv: number[]; tone: number[] } {

	const w = words[ corner ], n = corners[ w + ( loose ? 6 : 2 ) ], tones = corners[ w + ( loose ? 7 : 4 ) ];
	let uv = [ 0, 16 ].map( ( at ) => fromHalf( corners[ w + 3 ] >>> at & 0xffff ) );
	if ( loose ) {

		const k = corner % 3, own = triangles[ first + ( corner / 3 | 0 ) ], last = corners[ w + 5 ] >>> 16, two = [ [ corners[ w + 8 ], corners[ w + 8 ] >>> 10 ], [ corners[ w + 8 ] >>> 20, own ], [ own >>> 10, last >>> 5 ] ][ k ];
		uv = two.map( ( q ) => ( q & 1023 ) / 1023 * 2 ** ( ( last & 31 ) - 8 ) );

	}
	return { normal: [ 0, 10, 20 ].map( ( at ) => tenBits( n, at ) ), uv, tone: [ 0, 8, 16, 24 ].map( ( at ) => ( tones >>> at & 255 ) / 255 ) };

}

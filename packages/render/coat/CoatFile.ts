// A beast's coat as a file holds it: every hair that is drawn, where it grows and what it looks like.
//
// The file is a head ( JSON, its length first ) and two tables of rows, one row a piece of hair. A piece has five
// points; a long hair is several pieces one after the other. The hairs lie in the file in a random order, so
// that any first part of them is the same coat, only thinner ( Grown.ts ).

export type Triple = [ number, number, number ];

export interface CoatHead {
	name: string;
	/** how many pieces there are, and how many of them at the beginning are always drawn ( whiskers ) */
	pieces: number;
	first: number;
	/** the box the roots lie in ( m ) */
	lo: Triple;
	size: Triple;
	/** what the longest way from a root to a point is, the thickest radius, the longest hair, and the widest that hairs
	 * stand apart ( m ): the file's numbers are shares of them */
	far: number;
	thick: number;
	long: number;
	room: number;
	/** the radius of a strand that stands for as many hairs as the file left out ( m, the broadest ) */
	wide: number;
	arrays: Record<'points' | 'about' | 'skin', { at: number; count: number; type: 'i16' | 'u8' }>;
}

/** a piece's numbers in either table */
export const POINT_ROW = 20, ABOUT_ROW = 36;
/** a body's numbers a point */
export const SKIN_ROW = 8;

/** A coat, a part of it at a time. */
export interface CoatSource {
	head: CoatHead;
	/** eight a point of the body: its skin's colour ( roots of it, dark where hair lies over it ), how open it lies, how surely
	 * hair grows there, how rough it is, how much a metal, and how much of it is horn */
	skin: Uint8Array;
	/** Those from one place in the random order of the hairs to another. */
	pieces( from: number, to: number ): Promise<{
		/** the five points from the root ( x, y, z each ), the radius where it begins, the root, the radius where it ends */
		points: Int16Array;
		/** bones, shares; the way the skin faces and a number of the hair's own; the colours at the root, the middle and the
		 * tip, with where along the hair the piece begins, where it ends and how long the hair is; how much light comes
		 * through the hair over both ends, how many hairs it stands for, how far they stand apart; how open the
		 * skin lies there, how rough the hair is, how broad a strand it stands for ( the root of a share of `wide` ), and how
		 * much of its light comes from its sides, as into a mane that streams; the shares where the piece ends ( where a hair lies on the skin it goes along
		 * with the skin there ) */
		about: Uint8Array;
	}>;
}

/** so many bytes are read before it is known how long the head is */
const HEAD = 2048;

/** `file`: the bytes of its file from one place to another, null where there is no such file; then there is no coat. */
export async function openCoat( file: ( from: number, to: number ) => Promise<ArrayBuffer | null> ): Promise<CoatSource | null> {

	let begins = await file( 0, HEAD );
	if ( ! begins ) return null;
	const read = async ( from: number, to: number ): Promise<ArrayBuffer> => {

		const part = await file( from, to );
		if ( ! part ) throw new Error( 'a coat went away while it was read' );
		return part;

	};
	const from = 4 + new DataView( begins ).getUint32( 0, true );
	if ( from > HEAD ) begins = await read( 0, from );
	const head = JSON.parse( new TextDecoder().decode( new Uint8Array( begins, 4, from - 4 ) ) ) as CoatHead, { points, about, skin } = head.arrays;
	if ( points.count !== head.pieces * POINT_ROW || about.count !== head.pieces * ABOUT_ROW ) throw new Error( `the coat of ${ head.name } was written for another version: grow it again` );
	return {
		head, skin: new Uint8Array( await read( from + skin.at, from + skin.at + skin.count ) ),
		pieces: async ( a, b ) => {

			const rows = ( at: number, bytes: number ): Promise<ArrayBuffer> => read( from + at + a * bytes, from + at + b * bytes ), [ p, q ] = await Promise.all( [ rows( points.at, POINT_ROW * 2 ), rows( about.at, ABOUT_ROW ) ] );
			return { points: new Int16Array( p ), about: new Uint8Array( q ) };

		},
	};

}

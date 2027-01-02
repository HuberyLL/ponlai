// How the files that a page reads whole before it shows a world are sent over a network: the maps of it from above, its rivers, its lists.
//
// As with its tiles ( squeezed.ts ) only what differs from what was to be expected is told, in planes of bytes, and any packer makes those
// small. A map's number is expected to go on as the three before it do, a row of a list to be like the one before it.
import { MAP, TILE } from './format.ts';
import { RIVER_PIECE } from './rivers.ts';

/** A map: so many numbers a place, each told in steps so long, or bytes as they are, without. A list: rows of so many bytes, as they are. */
type Sort = { map: number; steps?: readonly number[] } | { row: number };
/** `tides`: tools/world/tides.mjs, seconds and a share */
const SORTS = {
	maps: { map: 1, steps: [ 1 / 32 ] }, above: { map: 4 }, tides: { map: 2, steps: [ 1 / 64, 1 / 1024 ] },
	rivers: { row: RIVER_PIECE * 4 }, soil: { row: 4 }, 'tiles.list': { row: TILE * 8 }, 'places.list': { row: 16 },
} as const satisfies Record<string, Sort>;
export type Whole = keyof typeof SORTS;

/** a number of a map lies no farther from what was expected than three bytes tell */
const PLANES = 3;

/** What was to be expected at a place of a map: `at` is asked for what lies before it, on the row and on the one over it. */
const expected = ( v: Int32Array | Uint8Array, k: number, i: number, j: number, of: number ): number => {

	const a = i ? v[ k - of ] : 0, b = j ? v[ k - MAP * of ] : 0;
	return i && j ? a + b - v[ k - MAP * of - of ] : i ? a : b;

};

/** What is to be packed of a file. */
export function sent( name: Whole, bytes: ArrayBuffer ): Uint8Array<ArrayBuffer> {

	const sort: Sort = SORTS[ name ], own = new Uint8Array( bytes ), out = new Uint8Array( 'map' in sort && sort.steps ? MAP * MAP * sort.map * PLANES : own.length );
	if ( 'row' in sort ) {

		const rows = own.length / sort.row;
		for ( let b = 0, to = 0; b < sort.row; b ++ ) for ( let k = b; k < own.length; k += sort.row ) out[ to ++ ] = own[ k ] - ( k >= sort.row ? own[ k - sort.row ] : 0 );
		if ( rows !== Math.floor( rows ) ) throw new Error( `world: ${ name } has no whole number of rows` );
		return out;

	}
	const { map: of, steps } = sort, all = MAP * MAP * of, numbers = steps ? new Int32Array( all ) : own;
	if ( steps ) { const from = new Float32Array( bytes, 0, all ); for ( let k = 0; k < all; k ++ ) numbers[ k ] = Math.round( from[ k ] / steps[ k % of ] ); }
	for ( let c = 0, to = 0; c < of; c ++ ) for ( let j = 0; j < MAP; j ++ ) for ( let i = 0; i < MAP; i ++, to ++ ) {

		const k = ( j * MAP + i ) * of + c, d = numbers[ k ] - expected( numbers, k, i, j, of );
		if ( ! steps ) { out[ to ] = d; continue; }
		const f = d < 0 ? - 2 * d - 1 : 2 * d;
		for ( let p = 0; p < PLANES; p ++ ) out[ p * all + to ] = f >> 8 * p;

	}
	return out;

}

/** The file's bytes again. */
export function got( name: Whole, packed: ArrayBuffer ): ArrayBuffer {

	const sort: Sort = SORTS[ name ], told = new Uint8Array( packed );
	if ( 'row' in sort ) {

		const out = new Uint8Array( told.length );
		for ( let b = 0, from = 0; b < sort.row; b ++ ) for ( let k = b; k < out.length; k += sort.row ) out[ k ] = told[ from ++ ] + ( k >= sort.row ? out[ k - sort.row ] : 0 );
		return out.buffer;

	}
	const { map: of, steps } = sort, all = MAP * MAP * of, numbers = steps ? new Int32Array( all ) : new Uint8Array( all );
	for ( let c = 0, from = 0; c < of; c ++ ) for ( let j = 0; j < MAP; j ++ ) for ( let i = 0; i < MAP; i ++, from ++ ) {

		const k = ( j * MAP + i ) * of + c;
		let d = told[ from ];
		if ( steps ) { const f = d | told[ all + from ] << 8 | told[ 2 * all + from ] << 16; d = f & 1 ? - ( f + 1 ) / 2 : f / 2; }
		numbers[ k ] = expected( numbers, k, i, j, of ) + d;

	}
	if ( ! steps ) return numbers.buffer as ArrayBuffer;
	const out = new Float32Array( numbers.buffer as ArrayBuffer );
	for ( let k = 0; k < all; k ++ ) out[ k ] = numbers[ k ] * steps[ k % of ];
	return out.buffer;

}

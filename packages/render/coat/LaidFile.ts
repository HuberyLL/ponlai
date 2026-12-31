// What is laid on a beast's skin as a file holds it: scales and the plates of its belly, or, in a file of their own, its feathers.
//
// The file is a head ( JSON, its length first ) and its tables. The scales lie in it in a random order, so that any first part of them is the same dress, only thinner. Small feathers are to a file of feathers
// what scales are to the other, and the long ones of wings and tail what plates are.
import type { Fires } from '../effects/ablaze.ts';
import type { Level } from '../detail/Levels.ts';
import { SKIN_ROW, type Triple } from './CoatFile.ts';

export interface LaidHead {
	name: string;
	/** whether it holds feathers */
	feathers?: boolean;
	scales: number;
	/** the points of all plates, and how wide the broadest is ( m ) */
	plates: number;
	broad?: number;
	/** how many rays the widest fin has, or how long the longest feather is ( m ) */
	across?: number;
	/** the box the scales lie in, and the widest of their measures ( m ): the file's numbers are shares of them */
	lo: Triple;
	size: Triple;
	wide: number;
	/** of a bird of fire: which of the long feathers burn, by their order in `plates`, and from how far along each, for each of its fires */
	burns?: Fires<readonly ( readonly [ feather: number, from: number ] )[]>;
	/** what each make of them is like: twenty numbers ( laid.wgsl `Make`; of feathers: feather.wgsl ) */
	makes: number[][];
	/** where in `index` and then in `thinner` the plates' triangles are and those of what is thin, and their thinner ones for afar ( where it has any plates ) */
	levels?: Record<'plates' | 'thin', readonly Level[]>;
	arrays: Partial<Record<'scales' | 'plates' | 'index' | 'thinner' | 'under', { at: number; bytes: number }>>;
}

/** the bytes of a scale and of a point of a plate; how many numbers a make has, and the most makes one beast may wear */
export const SCALE_ROW = 48, PLATE_ROW = 44, QUILL_ROW = 52, MAKE = 20, MAKES = 16;
/** a long feather's points: so many along it, and so many across, the middle one on its shaft */
export const QUILL = { along: 33, across: 7 } as const;

export interface LaidFile {
	head: LaidHead;
	/** its place in the box and its make; the turn of its three ways ( across, along, out ); how wide, long and high it is, and a chance of its own; bones; shares; its colour ( roots ) and how old
	 * the skin is there; another chance, how dusty it is, how much of the sky it sees; the rest is free. Of a feather, from its colour on: the colours of its root, its middle and its edge, each followed by a
	 * number: how much sheen it has, how strong its edge is, how it glows; how much of the sky it sees */
	scales: Uint8Array;
	/** place, the way it faces, bones, shares; across, along and two chances of the plate's; colour and age; dust, sky, make, width. Of a long feather: what feather.wgsl `vs_quill` takes */
	plates: Uint8Array;
	index: Uint32Array;
	thinner: Uint32Array;
	/** eight a point of the body, for its skin where they lie: their mean colour ( roots ), how surely they do, how rough and how much a metal they are */
	under: Uint8Array;
}

export function readLaid( file: ArrayBuffer ): LaidFile {

	const length = new DataView( file ).getUint32( 0, true ), head = JSON.parse( new TextDecoder().decode( new Uint8Array( file, 4, length ) ) ) as LaidHead;
	const part = ( name: keyof LaidHead[ 'arrays' ] ): Uint8Array => { const { at, bytes } = head.arrays[ name ] ?? { at: 0, bytes: 0 }; return new Uint8Array( file, 4 + length + at, bytes ); };
	const scales = part( 'scales' ), plates = part( 'plates' ), corners = ( name: 'index' | 'thinner' ): Uint32Array => { const { buffer, byteOffset, length } = part( name ); return new Uint32Array( buffer, byteOffset, length / 4 ); };
	if ( scales.length !== head.scales * SCALE_ROW || plates.length !== head.plates * ( head.feathers ? QUILL_ROW : PLATE_ROW ) || head.makes.length > MAKES || head.makes.some( ( m ) => m.length !== MAKE ) || ( head.plates > 0 && ! head.levels ) ) throw new Error( `what is laid on ${ head.name } was written for another version: lay them again` );
	return { head, scales, plates, index: corners( 'index' ), thinner: corners( 'thinner' ), under: part( 'under' ) };

}

/** What a body's skin looks like ( CoatFile.ts `skin` ) with that on it: where scales lie it has their colour, for from afar it is all there is of them. */
export function skinUnder( skin: Uint8Array, under: Uint8Array ): Uint8Array {

	const out = Uint8Array.from( skin );
	for ( let i = 0; i < out.length; i += SKIN_ROW ) {

		const lies = under[ i + 3 ] / 255, to = ( at: number, v: number ): void => { out[ i + at ] = Math.round( out[ i + at ] + ( v - out[ i + at ] ) * lies ); };
		for ( let k = 0; k < 3; k ++ ) to( k, under[ i + k ] );
		// ( and it is no bare hide, with cells and wear )
		to( 4, 255 );
		to( 5, under[ i + 4 ] );
		to( 6, under[ i + 5 ] );

	}
	return out;

}

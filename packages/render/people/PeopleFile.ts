// The files people come in, and what is read out of them.
//
// Everybody has the same mesh: the same points, triangles and places on them, so one shared file
// holds the mesh, the masks by which a skin is painted and the skin's tiles, and each person's own
// file holds where their points lie, their numbers, their hair and what they wear. A file is gzip over
// 'PPL2', the byte length of its head, the head (JSON: `numbers`, and for each array its type, its
// place after the head, its shape and how it `lies`) and the arrays. Lengths are metres, x to the
// person's left, y up from the ground, z ahead of the face.

import { fetchAsset } from '../FetchAsset.ts';

export type Triple = [ number, number, number ];
export type Kinds = { uint8: Uint8Array; int8: Int8Array; uint16: Uint16Array; int16: Int16Array; uint32: Uint32Array; float32: Float32Array };
export type Kind = keyof Kinds;
/** `lies`: an array lies row by row, or, where that packs better, as planes (the first number of every
 * row, then the second of every row …), or as planes of steps, each number from the one before it. */
interface Entry { type: Kind; at: number; shape: number[]; lies?: 'planes' | 'steps' }

const KINDS = { uint8: Uint8Array, int8: Int8Array, uint16: Uint16Array, int16: Int16Array, uint32: Uint32Array, float32: Float32Array };

/** A file's numbers and its arrays by name. */
export class PeopleFile<Numbers> {

	readonly numbers: Numbers;
	private readonly data: ArrayBuffer;
	private readonly entries: Record<string, Entry>;
	private readonly start: number;

	/** `data`: the file unpacked. */
	constructor( data: ArrayBuffer, name: string ) {

		this.data = data;
		const magic = String.fromCharCode( ...new Uint8Array( data, 0, 4 ) );
		if ( magic !== 'PPL2' ) throw new Error( `${ name }: not a people file ("${ magic }")` );
		const length = new DataView( data ).getUint32( 4, true );
		const head = JSON.parse( new TextDecoder().decode( new Uint8Array( data, 8, length ) ) ) as { numbers: Numbers; arrays: Record<string, Entry> };
		this.numbers = head.numbers;
		this.entries = head.arrays;
		this.start = 8 + length;

	}

	has( name: string ): boolean {

		return name in this.entries;

	}

	shape( name: string ): number[] {

		return this.entry( name ).shape;

	}

	/** The array row by row: a view of the file, or a copy put back in order. */
	array<K extends Kind>( name: string, type: K ): Kinds[ K ] {

		const e = this.entry( name );
		if ( e.type !== type ) throw new Error( `people file: ${ name } is ${ e.type }, read as ${ type }` );
		const size = e.shape.reduce( ( a, b ) => a * b, 1 ), stored = new KINDS[ type ]( this.data, this.start + e.at, size );
		if ( e.lies === undefined ) return stored as Kinds[ K ];
		const wide = e.shape[ e.shape.length - 1 ], out = new KINDS[ type ]( size );
		for ( let c = 0, k = 0; c < wide; c ++ ) {

			// (whole numbers wrap round their type's ends, as they did when the steps were taken)
			let last = 0;
			for ( let i = c; i < size; i += wide, k ++ ) out[ i ] = last = e.lies === 'steps' ? last + stored[ k ] : stored[ k ];

		}
		return out as Kinds[ K ];

	}

	private entry( name: string ): Entry {

		const e = this.entries[ name ];
		if ( e === undefined ) throw new Error( `people file: no array ${ name }` );
		return e;

	}

}

/** What is the same on everybody. */
export interface SharedNumbers {
	/** the masks' names, in the order they lie in a point's row (`masks`) */
	masks: string[];
	/** the mesh's points, and its corners: a point is split where the skin's sheet is cut */
	points: number;
	corners: number;
	/** how many indices draw a body whose trunk is under a child's dress */
	child: number;
	/** the joints, each after the one it hangs from (-1: none), and the helpers beside them (Skeleton.ts):
	 * a helper turns as the joint `on` does, and by a `share` of how far the joint `by` rolls about the
	 * line from `on` to `to`; and how many knots a person's hanging cloth has (Hanging.ts) */
	bones: { names: string[]; parents: number[]; helpers: [ on: number, by: number, to: number, share: number ][]; knots: number };
	/** what a full mask stands for */
	scale: { pale: number; oil: number; pore: number; moles: number; line: number };
}

/** A box that numbers from 0 to 1 are spread over. */
export interface Box { lo: Triple; size: Triple }

/** What the pigments and a life gave a skin, each from 0 to 1. */
export interface Life { mel: number; blood: number; tan?: number; freckles?: number; moles?: number; scars?: number; rough?: number; oily?: number }

/** One person's numbers. */
export interface PersonNumbers {
	name: string;
	sex: 'woman' | 'man';
	/** a child is always drawn in the dress its file holds, and never the body beneath it */
	child: boolean;
	age: number;
	seed: number;
	/** by what angle the two fields of the skin's unevenness are mixed: each person's own */
	turnOfNoise: number;
	/** the skin's colour (linear) */
	tone: Triple;
	life: Life;
	lips: Triple;
	lipsoft: number;
	uplip: number;
	blush: number;
	lids: number;
	rim: number;
	/** where the hair is parted (cm), how wide and how clear; null: nowhere */
	part: number | null;
	parting: [ number, number ];
	partend: [ number, number ] | null;
	under: number;
	/** the dark line the lashes stand in: how dark above, over it, below; the fold; the wet edge; how broad */
	margin: number[];
	dim: number;
	shine: number;
	gloss: number;
	relief: number;
	specks: number;
	/** the hair's and the brows' colour, as the fibre's: how dark, how brown, how rough */
	hue: number[];
	browhue: number[];
	white: number;
	/** `lets`: how much of the light the lashes let through where they lie thickest */
	eye: {
		centre: [ Triple, Triple ]; radius: [ number, number ]; iris: number[]; pupil: number; limb: number; lidtop: number;
		sclera: Triple; lets: number; kappa: number;
		/** the way from each ball's middle to the flesh in its inner corner, and that flesh's colour */
		corner: [ Triple, Triple ]; flesh: Triple;
	};
	/** the way the head faces and its up */
	ahead: Triple;
	up: Triple;
	/** the box the points' positions are spread over */
	box: Box;
	hair: {
		box: Box;
		/** how many pieces are lashes and brows, which come first; how many there are */
		first: number;
		pieces: number;
		/** how many of a point's units (65535 to the box) one of a bend is, along each axis */
		bend: Triple;
		/** the broadest strand's radius (m), and how many strands each kept one stands for */
		radius: number;
		wide: number;
		/** how far (m) from a kept strand those lie that it stands for, where its point's byte is full */
		spread: number;
		/** the cloud the hair is to the light: a cell's side (m), its corner, its cells, the thickest (1 / m) */
		cell: number;
		lo: Triple;
		cells: Triple;
		thick: number;
	};
	worn: { box: Box; dyes: Triple[] } | null;
	/** what hangs from the belt (Hanging.ts): how many knots its ring has round and down, and by which share of the
	 * way from knot to knot the cloth is longer in each row, for its folds; and from where on down each part of
	 * the hips and legs it feels the skin there (LowerBody.ts) */
	hangs?: { columns: number; rows: number; more: number[]; begins: number[] };
	height: number;
}

export type SharedFile = PeopleFile<SharedNumbers>;
/** One person: a file, or one that is being made to a player's choices (Shaping.ts). */
export type PersonFile = Pick<PeopleFile<PersonNumbers>, 'numbers' | 'has' | 'shape' | 'array'>;

/** A normal from the two numbers a file holds of it: the sphere laid out on a square (Cigolle et al. 2014,
 * "A Survey of Efficient Representations for Independent Unit Vectors", its octahedron). */
export function unfold( u: number, v: number ): Triple {

	const z = 1 - Math.abs( u ) - Math.abs( v ), t = Math.max( - z, 0 );
	const x = u + ( u >= 0 ? - t : t ), y = v + ( v >= 0 ? - t : t ), length = Math.hypot( x, y, z );
	return [ x / length, y / length, z / length ];

}

/** The strands' points, eight to a piece: x, y and z in the hair's box and how far followers stray from
 * there, 16 bits each. In the file a piece is where it begins from the end of the one before, its first
 * step, and by how little each next step differs from the last: bytes, which pack to a third. */
export function strandPoints( person: Pick<PersonFile, 'has' | 'array'> & { numbers: { hair: Pick<PersonNumbers[ 'hair' ], 'pieces' | 'bend'> } } ): Uint16Array {

	if ( person.has( 'strand' ) ) return person.array( 'strand', 'uint16' );
	const { pieces, bend } = person.numbers.hair, begins = person.array( 'begins', 'int16' ), first = person.array( 'first', 'int16' );
	const bends = person.array( 'bends', 'int8' ), strays = person.array( 'strays', 'uint8' ), out = new Uint16Array( pieces * 32 );
	for ( let k = 0; k < strays.length; k ++ ) out[ k * 4 + 3 ] = strays[ k ] * 257;
	for ( let axis = 0; axis < 3; axis ++ ) {

		let p = 0;
		for ( let i = 0; i < pieces; i ++ ) {

			let at = i * 32 + axis, step = first[ i * 3 + axis ];
			out[ at ] = p = ( p + begins[ i * 3 + axis ] ) & 65535;
			out[ at += 4 ] = p += step;
			for ( let k = axis; k < 18; k += 3 ) {

				const next = Math.min( Math.max( p + step + bends[ i * 18 + k ] * bend[ axis ], 0 ), 65535 );
				step = next - p;
				out[ at += 4 ] = p = next;

			}

		}

	}
	return out;

}

/** Reads a file of people by its name. */
export async function read<Numbers>( name: string ): Promise<PeopleFile<Numbers>> {

	const response = await fetchAsset( `people/${ name }.bin` );
	if ( ! response.ok || ! response.body ) throw new Error( `people: no file of ${ name } (${ response.status })` );
	// (a dev server answers for a missing file with its page, which does not unpack)
	const unpacked = new Response( response.body.pipeThrough( new DecompressionStream( 'gzip' ) ) ).arrayBuffer();
	return new PeopleFile<Numbers>( await unpacked.catch( () => {

		throw new Error( `people: ${ name } is not a people file` );

	} ), name );

}

/** What everybody shares, and one person's own file; one that is not there is an error that names it. */
export const readShared = (): Promise<SharedFile> => read<SharedNumbers>( 'shared' );
export const readPerson = ( who: string ): Promise<PersonFile> => read<PersonNumbers>( who );

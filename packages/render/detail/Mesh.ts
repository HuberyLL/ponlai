// What the detail system takes in: triangles with what their corners carry, and where parts stand.
//
// It knows nothing of plants, stones or walls. A thing is one list of corners, one of triangles, a
// material a triangle, and the parts that stand in it many times over, each a thing of its own.

/** The numbers a corner carries, one after another in `Mesh.corners`. */
export const CORNER = {
	/** metres */
	place: 0,
	/** the way the surface faces there; shorter than 1 where it stands for faces that differ */
	normal: 3,
	uv: 6,
	/** four numbers from 0 to 1 that the material reads as it likes */
	tone: 8,
	/** reach from the root, metres; looseness and phase, 0 to 1: how the wind moves it */
	sway: 12,
	size: 15,
} as const;

export interface Mesh {
	corners: Float32Array;
	/** three corners a triangle */
	index: Uint32Array;
	/** a number a triangle: its place in the thing's list of materials */
	material: Uint8Array;
}

export interface Material {
	name: string;
	/** a single sheet, seen from both sides; without it only the side a triangle faces is drawn */
	sheet: boolean;
}

/** One standing of a part: the three rows of its matrix, then what it adds to its corners' reach and multiplies their second tone by. */
export const PART = 14;

export interface Parts<T> {
	kinds: readonly T[];
	/** the kind of each */
	kind: Uint16Array;
	/** PART numbers each */
	at: Float32Array;
}

/** Whether the corners of each triangle have all but their places and where they lie on their picture in common. */
export function apart( v: Float32Array, index: Uint32Array ): boolean {

	for ( let i = 0; i < index.length; i += 3 ) for ( let k = 3; k < CORNER.size; k ++ ) if ( k !== CORNER.uv && k !== CORNER.uv + 1 ) {

		const a = v[ index[ i ] * CORNER.size + k ];
		if ( v[ index[ i + 1 ] * CORNER.size + k ] !== a || v[ index[ i + 2 ] * CORNER.size + k ] !== a ) return false;

	}
	return true;

}

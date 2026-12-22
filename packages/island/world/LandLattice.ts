// The island's land: a bit lattice over the world's square.
//
// The island's land: a bit lattice (`LandLattice`, 0.25 m cells over +-LAND.half, saved with
// `toBytes`) on which the island's generator (IslandShape.ts) draws the one island a world's seed
// and size make, generated once when the world loads (docs/design/game-design.md, "The island").
// Worker-safe (no three). `turn` gives the generators their directions in exact arithmetic.

import { Field2D } from './Field2D.ts';

export const LAND = {
	cell: 0.25, // the land lattice's cell (m)
	// its half extent (m): the largest island (IslandShape.ts WORLD_SIZES) stays within LAND_RADIUS
	// of the centre, and the generator reads the lattice to 40 m beyond that
	half: 256,
} as const;
/** The game's ground cell (m), anchored at -LAND.half (game/sim/grid.ts). */
export const GROUND_CELL = 0.5;

const CELL = LAND.cell;
/** The lattice's cells along a side. */
export const LAND_N = Math.round( 2 * LAND.half / CELL );
const N = LAND_N;
const X0 = - LAND.half;
const ROW_WORDS = N / 32;
const WORDS = N * ROW_WORDS;

// cells [ i0, i1 ) x [ j0, j1 ) of the lattice
export interface Window { i0: number; j0: number; i1: number; j1: number }
export interface Box { xMin: number; zMin: number; xMax: number; zMax: number }

export class LandLattice {

	words: Uint32Array;

	constructor( words = new Uint32Array( WORDS ) ) {

		this.words = words;

	}

	has( i: number, j: number ): boolean {

		const k = j * N + i;
		return ( ( this.words[ k >>> 5 ] >>> ( k & 31 ) ) & 1 ) === 1;

	}

	set( i: number, j: number ): void {

		const k = j * N + i;
		this.words[ k >>> 5 ] |= 1 << ( k & 31 );

	}

	inside( x: number, z: number ): boolean {

		const i = Math.floor( ( x - X0 ) / CELL ), j = Math.floor( ( z - X0 ) / CELL );
		return i >= 0 && j >= 0 && i < N && j < N && this.has( i, j );

	}

	// the land's signed distance (m, negative inside) over a window, by Field2D's exact EDT
	signedDistance( w: Window ): Field2D {

		const nx = w.i1 - w.i0, nz = w.j1 - w.j0;
		const f = new Field2D( X0 + w.i0 * CELL, X0 + w.j0 * CELL, nx, nz, CELL );
		for ( let j = 0; j < nz; j ++ ) for ( let i = 0; i < nx; i ++ ) f.data[ j * nx + i ] = this.has( w.i0 + i, w.j0 + j ) ? - 1 : 1;
		return f.signedDistance();

	}

	// the window of the land's cells
	cells(): Window {

		let i0 = N, j0 = N, i1 = 0, j1 = 0;
		for ( let j = 0; j < N; j ++ ) for ( let q = 0; q < ROW_WORDS; q ++ ) {

			const v = this.words[ j * ROW_WORDS + q ];
			if ( v === 0 ) continue;
			j0 = Math.min( j0, j ); j1 = j + 1;
			i0 = Math.min( i0, q * 32 + 31 - Math.clz32( v & - v ) );
			i1 = Math.max( i1, q * 32 + 32 - Math.clz32( v ) );

		}

		return { i0, j0, i1, j1 };

	}

	bounds(): Box {

		const w = this.cells();
		return { xMin: X0 + w.i0 * CELL, zMin: X0 + w.j0 * CELL, xMax: X0 + w.i1 * CELL, zMax: X0 + w.j1 * CELL };

	}

	toBytes(): Uint8Array {

		return new Uint8Array( this.words.buffer.slice( this.words.byteOffset, this.words.byteOffset + WORDS * 4 ) );

	}

	static fromBytes( bytes: Uint8Array ): LandLattice {

		return new LandLattice( new Uint32Array( bytes.slice( 0, WORDS * 4 ).buffer ) );

	}

}

/** The unit vector a turn of t (whole turns) makes anticlockwise from +x (toward +z), in exact
 * arithmetic: the quarter turn's Taylor series to the 13th and 14th powers (within 1e-11),
 * normalised, then turned by whole quarters. */
export function turn( t: number ): [ number, number ] {

	t -= Math.floor( t );
	const q = Math.floor( t * 4 ), a = ( t * 4 - q ) * ( Math.PI / 2 ), a2 = a * a;
	let s = a * ( 1 - a2 / 6 * ( 1 - a2 / 20 * ( 1 - a2 / 42 * ( 1 - a2 / 72 * ( 1 - a2 / 110 * ( 1 - a2 / 156 ) ) ) ) ) );
	let c = 1 - a2 / 2 * ( 1 - a2 / 12 * ( 1 - a2 / 30 * ( 1 - a2 / 56 * ( 1 - a2 / 90 * ( 1 - a2 / 132 * ( 1 - a2 / 182 ) ) ) ) ) );
	const l = Math.sqrt( s * s + c * c );
	s /= l; c /= l;
	return q === 0 ? [ c, s ] : q === 1 ? [ - s, c ] : q === 2 ? [ - c, - s ] : [ s, - c ];

}

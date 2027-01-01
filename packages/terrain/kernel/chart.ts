// Charts: making them, and reading a coarse one between its cells.
import type { Box } from './sketch.ts';
import type { Chart } from './types.ts';

/** The eight neighbours of a cell, the four across the sides first. */
export const DI = [ 1, - 1, 0, 0, 1, - 1, 1, - 1 ];
export const DJ = [ 0, 0, 1, - 1, 1, 1, - 1, - 1 ];
export const DIAGONAL = 1.4142135623730951;

/** what `part` is where a cell is not only outside but so far off that nothing is asked of it */
export const FAR = - 2;

/** Memory that a chart's arrays lie in: ArrayBuffer, or SharedArrayBuffer for one that others help with */
export type Memory = new ( bytes: number ) => ArrayBufferLike;

export function newChart( cell: number, i0: number, j0: number, w: number, h: number, memory: Memory = ArrayBuffer ): Chart {

	const n = w * h, doubles = (): Float64Array => new Float64Array( new memory( 8 * n ) ), whole = (): Int32Array => new Int32Array( new memory( 4 * n ) ), bytes = (): Uint8Array => new Uint8Array( new memory( n ) );
	return {
		cell, i0, j0, w, h,
		rock: doubles(), low: doubles(), fixed: bytes(), part: whole(), to: whole(), flow: doubles(), order: whole(), tired: new Float32Array( new memory( 4 * n ) ),
		blocks: null, hollows: [], bowls: [], sinks: bytes(), pool: doubles().fill( - Infinity ), loose: doubles(), laid: [],
	};

}

/** An array for each cell of a chart, or so many others, in memory of the same kind as the chart's own. */
export function beside<A>( { rock }: Chart, of: { new ( memory: ArrayBufferLike ): A; BYTES_PER_ELEMENT: number }, length = rock.length ): A {

	return new of( new ( rock.buffer.constructor as Memory )( length * of.BYTES_PER_ELEMENT ) );

}

export const cellX = ( c: Chart, k: number ): number => ( c.i0 + k % c.w + 0.5 ) * c.cell;
export const cellZ = ( c: Chart, k: number ): number => ( c.j0 + Math.floor( k / c.w ) + 0.5 ) * c.cell;

/** the cell a place is in, held to the chart's edge */
export function cellAt( c: Chart, x: number, z: number ): number {

	const i = Math.min( c.w - 1, Math.max( 0, Math.floor( x / c.cell ) - c.i0 ) );
	const j = Math.min( c.h - 1, Math.max( 0, Math.floor( z / c.cell ) - c.j0 ) );
	return j * c.w + i;

}

/** Some of a chart's cells: from the column i0 and the row j0 up to i1 and j1, those left out. */
export interface Cells { i0: number; j0: number; i1: number; j1: number }

/** the cells of a chart whose middles may lie in a box, metres */
export function cellsIn( c: Chart, [ x0, z0, x1, z1 ]: Box ): Cells {

	const held = ( v: number, most: number ): number => Math.min( most, Math.max( 0, v ) ), i0 = held( Math.floor( x0 / c.cell ) - c.i0, c.w ), j0 = held( Math.floor( z0 / c.cell ) - c.j0, c.h );
	return { i0, j0, i1: Math.max( i0, held( Math.ceil( x1 / c.cell ) - c.i0, c.w ) ), j1: Math.max( j0, held( Math.ceil( z1 / c.cell ) - c.j0, c.h ) ) };

}

/** a value between the cells, smooth and never beyond its neighbours' ( cubic B-spline ) */
export function smoothAt( c: Chart, v: ArrayLike<number>, x: number, z: number ): number {

	// the fraction is taken before the chart's own corner, so that it does not hang on which chart is asked
	const fx = x / c.cell - 0.5, fz = z / c.cell - 0.5, u = fx - Math.floor( fx ), w = fz - Math.floor( fz ), i = Math.floor( fx ) - c.i0, j = Math.floor( fz ) - c.j0;
	const a0 = ( 1 - u ) * ( 1 - u ) * ( 1 - u ) / 6, a1 = ( 4 - 6 * u * u + 3 * u * u * u ) / 6, a3 = u * u * u / 6, a2 = 1 - a0 - a1 - a3;
	const b0 = ( 1 - w ) * ( 1 - w ) * ( 1 - w ) / 6, b1 = ( 4 - 6 * w * w + 3 * w * w * w ) / 6, b3 = w * w * w / 6, b2 = 1 - b0 - b1 - b3;
	let sum = 0;
	for ( let q = 0; q < 4; q ++ ) {

		const row = Math.min( c.h - 1, Math.max( 0, j - 1 + q ) ) * c.w, b = q === 0 ? b0 : q === 1 ? b1 : q === 2 ? b2 : b3;
		const p0 = v[ row + Math.min( c.w - 1, Math.max( 0, i - 1 ) ) ], p1 = v[ row + Math.min( c.w - 1, Math.max( 0, i ) ) ];
		const p2 = v[ row + Math.min( c.w - 1, Math.max( 0, i + 1 ) ) ], p3 = v[ row + Math.min( c.w - 1, Math.max( 0, i + 2 ) ) ];
		sum += b * ( a0 * p0 + a1 * p1 + a2 * p2 + a3 * p3 );

	}
	return sum;

}

/** a value between the four nearest cells */
export function linearAt( c: Chart, v: ArrayLike<number>, x: number, z: number ): number {

	const fx = x / c.cell - 0.5, fz = z / c.cell - 0.5, u = fx - Math.floor( fx ), w = fz - Math.floor( fz );
	const i = Math.min( c.w - 2, Math.max( 0, Math.floor( fx ) - c.i0 ) ), j = Math.min( c.h - 2, Math.max( 0, Math.floor( fz ) - c.j0 ) ), k = j * c.w + i;
	return ( v[ k ] * ( 1 - u ) + v[ k + 1 ] * u ) * ( 1 - w ) + ( v[ k + c.w ] * ( 1 - u ) + v[ k + c.w + 1 ] * u ) * w;

}

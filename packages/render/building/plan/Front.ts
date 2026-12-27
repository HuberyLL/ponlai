// A front divided into a grid: the window in a wall, the windows and panels between two floors, the whole side
// of a tower behind glass. All of them are one thing, upright and level lines with something in each cell; they
// differ in how many lines there are and in what fills the cells.
//
// A cell has a name and no more. What a "window" is, whether its sashes slide or swing, whether a "panel" is
// stone or lacquered metal, stands in a list of materials, which also says what runs along the lines.
import type { Vec } from '../../vegetation/grown/Axis.ts';
import type { Hole } from './Courses.ts';
import type { Wall } from './Skeleton.ts';

/** `from`, `to`: its lower line, in the plane its frame is set on; `out`: which way it looks; `across`, `up`: where its lines are, so far along it and so far over it, the first and the last its rim; `of`: what the list knows it by. */
export interface Front { from: Vec; to: Vec; out: Vec; across: number[]; up: number[]; cells: Cell[]; of?: string }
/** What stands between which two of the upright lines and which two of the level ones. */
export interface Cell { as: string; col: readonly [ number, number ]; row: readonly [ number, number ] }

/** The lines between pieces of these sizes, laid one after the other from 0. */
export const after = ( ...sizes: readonly number[] ): number[] => sizes.reduce<number[]>( ( out, l ) => [ ...out, out[ out.length - 1 ] + l ], [ 0 ] );
/** The lines that part a length into like pieces, none longer than `most`. */
export const parted = ( long: number, most: number ): number[] => { const n = Math.max( 1, Math.ceil( long / most - 1e-6 ) ); return Array.from( { length: n + 1 }, ( _, i ) => long * i / n ); };

/** A front of these lines. `as`: what stands in each cell, by its column and its row from below; one row or column of names is said again and again. A name that begins with `=` belongs to the cell on its left, one that begins with `^` to the one under it: together they are one. */
export function gridded( from: Vec, to: Vec, out: Vec, across: number[], up: number[], as: ( col: number, row: number ) => string, of?: string ): Front {

	const cells: Array<{ as: string; col: [ number, number ]; row: [ number, number ] }> = [], at = new Map<string, number>();
	for ( let j = 0; j + 1 < up.length; j ++ ) for ( let i = 0; i + 1 < across.length; i ++ ) {

		const name = as( i, j ), joins = name[ 0 ] === '=' ? at.get( `${ i - 1 } ${ j }` ) : name[ 0 ] === '^' ? at.get( `${ i } ${ j - 1 }` ) : undefined;
		if ( joins !== undefined ) { const c = cells[ joins ]; c.col[ 1 ] = Math.max( c.col[ 1 ], i + 1 ); c.row[ 1 ] = Math.max( c.row[ 1 ], j + 1 ); at.set( `${ i } ${ j }`, joins ); continue; }
		at.set( `${ i } ${ j }`, cells.push( { as: name, col: [ i, i + 1 ], row: [ j, j + 1 ] } ) - 1 );

	}
	return { from, to, out, across, up, cells, of };

}

/** What a wall opens to: its place and size as a hole has them, and how it is divided. */
export interface Opening extends Hole {
	/** the shares of its width and of its height, one if not said; what stands in each cell, row by row from below */
	across?: readonly number[];
	up?: readonly number[];
	as: string | readonly ( readonly string[] )[];
	/** how far behind the wall's face the front stands, metres */
	back?: number;
	of?: string;
}
/** A wall with these openings and the fronts that stand in them. `out` of the wall says which of its faces is the front's. */
export function pierced( wall: Wall, openings: readonly Opening[] ): { walls: Wall[]; fronts: Front[] } {

	const { from, to, out, thick } = wall, long = Math.hypot( to[ 0 ] - from[ 0 ], to[ 2 ] - from[ 2 ] ), d: Vec = [ ( to[ 0 ] - from[ 0 ] ) / long, 0, ( to[ 2 ] - from[ 2 ] ) / long ], lines = ( all: number, shares: readonly number[] = [ 1 ] ) => { const sum = shares.reduce( ( a, b ) => a + b, 0 ); return after( ...shares.map( ( k ) => k / sum * all ) ); };
	// (seen from outside its first column is on the left)
	const left = d[ 0 ] * out[ 2 ] - d[ 2 ] * out[ 0 ] > 0 ? 1 : - 1;
	return {
		walls: [ { ...wall, holes: [ ...wall.holes ?? [], ...openings.map( ( { at, wide, foot, head, rise, ring, rests } ) => ( { at, wide, foot, head, rise, ring, rests } ) ) ] } ],
		fronts: openings.filter( ( { as } ) => as !== 'open' ).map( ( { at, wide, foot, head, across, up, as, back = 0.1, of } ) => {

			const o = thick / 2 - back, place = ( s: number ): Vec => [ from[ 0 ] + d[ 0 ] * s + out[ 0 ] * o, from[ 1 ] + foot, from[ 2 ] + d[ 2 ] * s + out[ 2 ] * o ], ends = [ place( at - wide / 2 ), place( at + wide / 2 ) ];
			return gridded( ends[ left > 0 ? 0 : 1 ], ends[ left > 0 ? 1 : 0 ], out, lines( wide, across ), lines( head - foot, up ), ( i, j ) => typeof as === 'string' ? as : as[ j % as.length ][ i % as[ j % as.length ].length ], of );

		} ),
	};

}

// A window that glides over a grid of cells fixed in the world: what of it is filled, and what is to be filled next.
//
// The light knows only what lies round the camera. What it knows of a cell belongs to the cell, not to its
// place in the picture (levels.wgsl), so when the camera goes on, the window gives up the cells it leaves
// behind and takes in those that lie ahead, a slab at a time. What it holds is always one box, so that a
// shader tells with two corners whether a cell is known.
import type { Vec } from './Directions.ts';

/** Cells from one corner up to another, by their numbers in the world. */
export interface Box { from: Vec; to: Vec }

const each = ( make: ( axis: number ) => number ): Vec => [ make( 0 ), make( 1 ), make( 2 ) ];
const NOTHING: Box = { from: [ 0, 0, 0 ], to: [ 0, 0, 0 ] };

export const roomy = ( { from, to }: Box ): boolean => to.every( ( t, a ) => t > from[ a ] );

export class Window {

	/** its low corner, in cells */
	low: Vec = [ 0, 0, 0 ];
	/** what of it is filled */
	held: Box = NOTHING;
	/** what is being filled now */
	private coming: Box | null = null;

	/** `cell`: how large a cell is, metres; `size`: how many it is wide; `under`: how many of them lie before its middle; `step`: it moves by so many at a time. */
	constructor( readonly cell: number, private readonly size: Vec, private readonly under: Vec, private readonly step: Vec ) {}

	/** Goes to stand round a place, metres, once that has left its middle by more than most of a step; not while a slab is being filled. */
	stand( middle: Vec ): void {

		if ( this.coming ) return;
		const { cell, size, under, step } = this;
		const low = each( ( a ) => {

			const wanted = middle[ a ] / cell - under[ a ];
			return roomy( this.held ) && Math.abs( wanted - this.low[ a ] ) <= 0.75 * step[ a ] ? this.low[ a ] : Math.floor( wanted / step[ a ] + 0.5 ) * step[ a ];

		} );
		this.low = low;
		const left: Box = { from: each( ( a ) => Math.max( this.held.from[ a ], low[ a ] ) ), to: each( ( a ) => Math.min( this.held.to[ a ], low[ a ] + size[ a ] ) ) };
		this.held = roomy( left ) ? left : { from: low, to: low };

	}

	/** What part of its width is not filled, on the side where most is missing. */
	get lacks(): number {

		const { low, held, size } = this;
		return roomy( held ) ? Math.max( ...size.map( ( s, a ) => Math.max( held.from[ a ] - low[ a ], low[ a ] + s - held.to[ a ] ) / s ) ) : 1;

	}

	/** The box to be filled now, or null when nothing is missing. `whole`: all that is, on one side; else no more than a step of it at a time, from the middle on where nothing is yet. The same until `take`. */
	next( whole = false ): Box | null {

		if ( this.coming ) return this.coming;
		const { low, held, size, step } = this, high = each( ( a ) => low[ a ] + size[ a ] );
		if ( ! roomy( held ) ) {

			const x = low[ 0 ] + size[ 0 ] / 2;
			return this.coming = whole ? { from: low, to: high } : { from: [ x, low[ 1 ], low[ 2 ] ], to: [ x + step[ 0 ], high[ 1 ], high[ 2 ] ] };

		}
		const lacks = [ 0, 1, 2 ].flatMap( ( a ) => [ { a, up: false, wide: held.from[ a ] - low[ a ] }, { a, up: true, wide: high[ a ] - held.to[ a ] } ] ).sort( ( x, y ) => y.wide - x.wide )[ 0 ];
		if ( lacks.wide <= 0 ) return null;
		const { a, up } = lacks, from: [ number, number, number ] = [ ...held.from ], to: [ number, number, number ] = [ ...held.to ];
		const wide = whole ? lacks.wide : Math.min( lacks.wide, step[ a ] );
		if ( up ) [ from[ a ], to[ a ] ] = [ held.to[ a ], held.to[ a ] + wide ];
		else [ from[ a ], to[ a ] ] = [ held.from[ a ] - wide, held.from[ a ] ];
		return this.coming = { from, to };

	}

	/** What was to be filled is: it belongs to what the window holds. */
	take(): void {

		const { coming, held } = this;
		if ( ! coming ) return;
		this.held = roomy( held ) ? { from: each( ( a ) => Math.min( held.from[ a ], coming.from[ a ] ) ), to: each( ( a ) => Math.max( held.to[ a ], coming.to[ a ] ) ) } : coming;
		this.coming = null;

	}

	/** Holds nothing any more. */
	empty(): void {

		this.held = { from: this.low, to: this.low };
		this.coming = null;

	}

}

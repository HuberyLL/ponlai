// A long list of numbers that grows without copying itself. Plain code, without three.

// values a slice of a copy, and a list's block
const SLICE = 1 << 14;
const SHIFT = 16, BLOCK = 1 << SHIFT, MASK = BLOCK - 1;

/** A list of numbers (doubles, as a plain array holds them) that grows a block at a time: a plain
 * array copies everything it holds each time it outgrows its store, which for the hundreds of
 * thousands of values a builder pushes took milliseconds in one go (several arrays growing at
 * the same push). */
export class Growing {

	length = 0;
	private readonly blocks: Float64Array[] = [];
	private last = new Float64Array( 0 );
	private at = BLOCK;

	push( ...values: number[] ): void {

		for ( let k = 0; k < values.length; k ++ ) {

			if ( this.at === BLOCK ) {

				this.blocks.push( this.last = new Float64Array( BLOCK ) );
				this.at = 0;

			}
			this.last[ this.at ++ ] = values[ k ];
			this.length ++;

		}

	}

	get( i: number ): number {

		return this.blocks[ i >> SHIFT ][ i & MASK ];

	}

	/** Its values from `start` up to `end` (within one block). */
	slice( start: number, end: number ): Float64Array {

		return this.blocks[ start >> SHIFT ].subarray( start & MASK, ( ( start & MASK ) + end - start ) );

	}

}

export function float32Of( values: Growing ): Float32Array {

	const out = new Float32Array( values.length );
	// (a block holds whole slices; the copy rounds each double to a float, as an assignment does)
	for ( let k = 0; k < values.length; k += SLICE ) out.set( values.slice( k, Math.min( k + SLICE, values.length ) ), k );
	return out;

}

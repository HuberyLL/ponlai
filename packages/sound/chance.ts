// Chance that is the same on every run.

/** A number between 0 and 1 after the other, by a seed ( mulberry32 ). */
export function chance( seed: number ): () => number {

	let a = seed | 0;
	return () => {

		a = a + 0x6d2b79f5 | 0;
		let t = Math.imul( a ^ a >>> 15, 1 | a );
		t = t + Math.imul( t ^ t >>> 7, 61 | t ) ^ t;
		return ( ( t ^ t >>> 14 ) >>> 0 ) / 4294967296;

	};

}

/** Deals the numbers below `many` in turns, each once before any comes again, and never the same twice running. */
export class Deck {

	private left: number[] = [];
	private last = - 1;

	private readonly many: number;
	private readonly next: () => number;

	constructor( many: number, next: () => number ) {

		this.many = many;
		this.next = next;

	}

	deal(): number {

		if ( this.left.length === 0 ) this.left = Array.from( { length: this.many }, ( _, k ) => k );
		// ( the last of one round is not the first of the next )
		const free = this.many > 1 ? this.left.filter( ( k ) => k !== this.last ) : this.left, one = free[ Math.floor( this.next() * free.length ) ] ?? this.left[ 0 ];
		this.left.splice( this.left.indexOf( one ), 1 );
		return this.last = one;

	}

}

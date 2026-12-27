// What is drawn into, for each size a picture is drawn in.
//
// Where time is short a picture is drawn with fewer pixels ( Ease.ts ), and soon after with more again. To make all that is drawn
// into anew each time would itself be a picture that comes late, so what was made for the last few sizes is kept, and let go
// when it has long not been used, or when a window that is being pulled asks for ever new ones.

/** so many sizes are kept, and none longer than for so many pictures that did not use it */
const SIZES = 3, KEPT = 600;

export class Sizes<T> {

	private readonly all: { width: number; height: number; used: number; of: T }[] = [];
	private readonly free: ( of: T ) => void;
	private count = 0;

	constructor( free: ( of: T ) => void ) {

		this.free = free;

	}

	/** What another picture of this size is drawn into. What the picture before it was drawn into is still there. */
	take( width: number, height: number, make: () => T ): T {

		const { all } = this, now = ++ this.count;
		let size = all.find( ( s ) => s.width === width && s.height === height );
		if ( ! size ) all.push( size = { width, height, used: now, of: make() } );
		size.used = now;
		all.sort( ( a, b ) => b.used - a.used );
		while ( all.length > SIZES || all[ all.length - 1 ].used < now - KEPT ) this.free( all.pop()!.of );
		return size.of;

	}

	clear(): void {

		for ( const { of } of this.all.splice( 0 ) ) this.free( of );

	}

}

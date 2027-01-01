// Lines on something that lives, a bird whose feathers burn as it flies. Nobody knows its next second, so such a shape is
// not told ahead as others that move are (Shape.ts `moments`): it keeps the moments just past, for what comes off it came
// off where it was then. Each new one takes the place of the oldest, and only that is written anew (Forms.ts).
//
// Its places are in the world: the event that it belongs to stands at 0 and goes up. Threads of light and what flies off
// know such a shape; the elements' own drawers (elements/) do not.
import type { Shape } from './Shape.ts';

/** How long it is remembered, moments: as long as what flies off it is seen. */
const KEPT = 128;

export class Live implements Shape {

	readonly at: Float32Array;
	readonly off: Float32Array;
	readonly moments = KEPT;
	/** `told`: how many moments there have been; `latest`: the second of the last of them, as the pictures count */
	readonly live = { told: 0, latest: 0 };

	/** `lines` of `long` points each, over a body so many metres large; a moment every `each` seconds. */
	constructor( readonly lines: number, readonly long: number, readonly size: number, readonly each = 1 / 60 ) {

		this.at = new Float32Array( KEPT * lines * long * 3 );
		this.off = new Float32Array( this.at.length );

	}

	/** One more moment. `write` puts its points into `at` and `off`, three numbers each, from place `from` on. */
	goOn( write: ( at: Float32Array, off: Float32Array, from: number ) => void ): void {

		const { at, off, live, lines, long } = this, wide = lines * long * 3, from = live.told % KEPT * wide;
		write( at, off, from );
		// (before the first it was where it is then)
		if ( live.told === 0 ) for ( const all of [ at, off ] ) for ( let m = 1; m < KEPT; m ++ ) all.copyWithin( m * wide, 0, wide );
		live.told ++;

	}

}

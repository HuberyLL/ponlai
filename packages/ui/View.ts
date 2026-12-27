// What is larger than its place is seen through a window: a list that goes on under the page, a map.
//
// A view is which part of it is seen, and how large. The wheel moves it (or, where it may grow, brings
// it nearer about the pointer), a hand pulls it along, and keys bring what they come to into it. It
// eases to where it was sent; pulled, it stays under the hand.
import type { Box, Pane } from './Pen.ts';

const clamp = ( x: number, a: number, b: number ) => Math.min( b, Math.max( a, x ) );
const FAR = 1e5;

export class View {

	/** its window in the picture, units */
	readonly box: Box = { x: 0, y: 0, w: 0, h: 0 };
	/** what of it stands at `mid` of the window now, in its own measure, and how many units one of its own is long */
	x = 0;
	y = 0;
	large = 1;
	private mid: readonly [ number, number ] = [ 0, 0 ];
	private reach: readonly [ number, number, number, number ] = [ 0, 0, 0, 0 ];
	private least = 1;
	private most = 1;
	private to = { x: 0, y: 0, large: 1 };
	/** what stays under the pointer while it grows */
	private pinned: { x: number; y: number; px: number; py: number } | null = null;
	/** what it shows: another thing is shown from its beginning */
	of = '';

	/** A list as high as `high` in a window of this size. */
	list( box: Box, high: number ): void {

		Object.assign( this.box, box );
		this.mid = [ 0, 0 ];
		this.reach = [ 0, 0, 0, Math.max( 0, high - box.h ) ];
		this.least = this.most = this.to.large = 1;
		this.keep();

	}

	/** A piece of land, so many metres wide and high, its middle a little left of the window's: from where all of it is seen to `near` times as large. */
	land( box: Box, wide: number, high: number, near: number ): void {

		Object.assign( this.box, box );
		this.mid = [ box.w / 2, box.h / 2 ];
		this.reach = [ 0, 0, wide, high ];
		this.least = Math.min( box.w * 0.92 / wide, box.h * 0.86 / high );
		this.most = this.least * near;
		this.keep();

	}

	/** At once to this place of it; `near` is 1 where all of it is seen. */
	go( x: number, y: number, near = 1 ): void {

		this.pinned = null;
		this.to = { x, y, large: this.least * near };
		this.keep();
		Object.assign( this, this.to );

	}

	/** Within its bounds, seen so large. A land leaves at most a twelfth of its window empty on a side, and one that fits stands in the middle. */
	private keep( large?: number ): void {

		const { to, reach, box } = this;
		to.large = clamp( to.large, this.least, this.most );
		const edge = this.map ? 0.42 / ( large ?? to.large ) : 0, ex = Math.min( edge * box.w, ( reach[ 2 ] - reach[ 0 ] ) / 2 ), ey = Math.min( edge * box.h, ( reach[ 3 ] - reach[ 1 ] ) / 2 );
		to.x = clamp( to.x, reach[ 0 ] + ex, reach[ 2 ] - ex );
		to.y = clamp( to.y, reach[ 1 ] + ey, reach[ 3 ] - ey );

	}

	/** Where a place of it stands in the picture. */
	place( x: number, y: number ): [ number, number ] {

		return [ this.box.x + this.mid[ 0 ] + ( x - this.x ) * this.large, this.box.y + this.mid[ 1 ] + ( y - this.y ) * this.large ];

	}

	/** What of it stands at a place in the picture. */
	under( px: number, py: number ): [ number, number ] {

		return [ this.x + ( px - this.box.x - this.mid[ 0 ] ) / this.large, this.y + ( py - this.box.y - this.mid[ 1 ] ) / this.large ];

	}

	/** Pulled by a hand, so many units. */
	pull( dx: number, dy: number ): void {

		this.pinned = null;
		this.to.x = this.x - dx / this.large;
		this.to.y = this.y - dy / this.large;
		this.keep( this.large );
		this.x = this.to.x;
		this.y = this.to.y;

	}

	/** The wheel turned so many units with the pointer here: along a list, or nearer and farther. */
	turn( d: number, px: number, py: number ): void {

		if ( this.map ) {

			const ux = px - this.box.x - this.mid[ 0 ], uy = py - this.box.y - this.mid[ 1 ];
			this.pinned = { x: this.x + ux / this.large, y: this.y + uy / this.large, px: ux, py: uy };
			this.to.large *= Math.exp( - d * 0.0016 );

		} else this.to.y += d;
		this.keep();

	}

	/** So that this of it, where it stands in the picture now, is well inside the window. */
	bring( b: Box ): void {

		// (with the next of a list in sight, and round a place some of its land)
		const { box } = this, margin = this.map ? 110 : b.h * 0.7, off = ( at: number, long: number, from: number, room: number ) => Math.min( 0, at - margin - from ) + Math.max( 0, at + long + margin - from - room );
		const dx = off( b.x, b.w, box.x, box.w ), dy = off( b.y, b.h, box.y, box.h );
		if ( ! dx && ! dy ) return;
		this.pinned = null;
		if ( dx ) this.to.x = this.x + dx / this.large;
		if ( dy ) this.to.y = this.y + dy / this.large;
		this.keep();

	}

	step( dt: number ): void {

		const t = 1 - Math.exp( - dt * 3 / 0.2 ), { to, pinned } = this;
		this.large *= ( to.large / this.large ) ** t;
		if ( pinned ) {

			to.x = pinned.x - pinned.px / this.large;
			to.y = pinned.y - pinned.py / this.large;
			this.keep( this.large );
			this.x = to.x;
			this.y = to.y;
			if ( Math.abs( to.large / this.large - 1 ) < 0.001 ) this.pinned = null;

		} else {

			this.x += ( to.x - this.x ) * t;
			this.y += ( to.y - this.y ) * t;

		}

	}

	/** It can be brought nearer: a land, and not a list. */
	get map(): boolean {

		return this.most > this.least;

	}

	/** How far a list is drawn above its window's top. A map is drawn by its places. */
	get up(): number {

		return this.map ? 0 : this.y;

	}

	/** Whether there is more than the window shows, how much of all it shows, and from where. */
	get part(): { from: number; share: number } | null {

		const more = this.reach[ 3 ], all = more + this.box.h;
		return this.map || more <= 0 ? null : { from: this.y / all, share: this.box.h / all };

	}

	/** Its edges, for the pen: soft on the sides where there is more. */
	get pane(): Pane {

		const { box } = this, soft = 38;
		if ( this.map ) return { x0: - FAR, y0: box.y + 30, x1: box.x + box.w + 60, y1: FAR, soft: 150, of: box };
		return { x0: - FAR, y0: box.y - soft + Math.min( soft, this.y ), x1: FAR, y1: box.y + box.h + soft - Math.min( soft, this.reach[ 3 ] - this.y ), soft, of: box };

	}

}

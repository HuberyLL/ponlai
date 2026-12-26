// The sun's squares: what it sees of the world, near the eye finely and farther off more and more coarsely, and which of them
// is drawn when.
//
// The sun hardly moves, so what a square shows holds for a while: until the wind has moved something by one of its texels,
// or the eye has gone over a part of it. So in each picture one piece of one square is drawn and no more, which takes as long
// in every picture, and the one that has waited longest or lies farthest from where it should has the next turn. It is drawn
// where nobody looks, on a layer to spare, and takes the old one's place when all its pieces are there.
import { add, cross, dot, fromRows, type Matrix, planesOf, unit, type Vec, type View } from '../maths.ts';

/** half the side of each, metres; in how many pieces it is drawn; and after how many pictures it should be drawn anew */
export const SQUARES: readonly { half: number; pieces: number; lasts: number }[] = [ { half: 11, pieces: 2, lasts: 4 }, { half: 44, pieces: 2, lasts: 8 }, { half: 180, pieces: 2, lasts: 16 }, { half: 760, pieces: 1, lasts: 32 }, { half: 4600, pieces: 1, lasts: 64 } ];
/** how far over and under what a square shows something may stand that shades it, metres */
const OVER = 2600;
/** by how much more a square is wanted anew for lying wholly beside where it should than for having waited its time */
const BESIDE = 6;

export interface Square { matrix: Matrix; deep: number; layer: number; middle: Vec; since: number }
/** One piece of one of them, to be drawn now: `slot`: its place among the frame's matrices; `first`: there is nothing on its layer yet. */
export interface Turn { k: number; slot: number; square: Square; first: boolean; planes: Float32Array }

export class Squares {

	/** what is looked at: of each the newest that is whole */
	readonly shown: Square[] = [];
	private readonly side: number;
	private spare: number = SQUARES.length;
	private under: { k: number; square: Square; piece: number } | null = null;

	/** `side`: how many texels a square has along each side. */
	constructor( side: number ) {

		this.side = side;

	}

	/** Where a square should lie: before the eye more than behind it; the widest holds all the world. */
	private static middleOf( k: number, view: View ): Vec {

		return k === SQUARES.length - 1 ? [ 0, 0, 0 ] : add( view.eye, view.toward, SQUARES[ k ].half * 0.62 );

	}

	/** One anew. It moves by whole texels, so that edges of shadows stand still. */
	private anew( k: number, view: View, sun: Vec, layer: number, since: number ): Square {

		const { half } = SQUARES[ k ], middle = Squares.middleOf( k, view ), right = unit( cross( [ 0, 0, 1 ], sun ) ), up = cross( sun, right ), texel = 2 * half / this.side, deep = 2 * ( half + OVER );
		const snap = ( v: Vec ): number => Math.round( dot( v, middle ) / texel ) * texel, row = ( v: Vec, at: number, size: number, more = 0 ): number[] => [ v[ 0 ] / size, v[ 1 ] / size, v[ 2 ] / size, - at / size + more ];
		return { matrix: fromRows( [ row( right, snap( right ), half ), row( up, snap( up ), half ), row( sun, dot( sun, middle ), deep, 0.5 ), [ 0, 0, 0, 1 ] ] ), deep, layer, middle, since };

	}

	/** What is to be drawn in picture number `n`; `all`: every square, whole, for nothing that is there is worth anything. */
	turn( view: View, sun: Vec, n: number, all: boolean ): Turn[] {

		const { shown } = this;
		if ( all || shown.length === 0 ) {

			this.under = null;
			this.spare = SQUARES.length;
			return SQUARES.map( ( _, k ) => { const square = shown[ k ] = this.anew( k, view, sun, k, n ); return { k, slot: k, square, first: true, planes: planesOf( square.matrix ) }; } );

		}
		if ( ! this.under ) {

			const wants = SQUARES.map( ( { half, lasts }, k ) => { const to = Squares.middleOf( k, view ), { middle, since } = shown[ k ]; return ( n - since ) / lasts + BESIDE * Math.hypot( to[ 0 ] - middle[ 0 ], to[ 1 ] - middle[ 1 ], to[ 2 ] - middle[ 2 ] ) / half; } ), k = wants.indexOf( Math.max( ...wants ) );
			this.under = { k, square: this.anew( k, view, sun, this.spare, n ), piece: 0 };

		}
		const { under } = this, { k, square } = under, { pieces } = SQUARES[ k ], piece = under.piece ++;
		// ( a piece is a strip of it: what a matrix shows that is so many times as wide )
		const strip = square.matrix.slice();
		for ( let c = 0; c < 4; c ++ ) strip[ c * 4 ] = strip[ c * 4 ] * pieces + ( pieces - 1 - 2 * piece ) * strip[ c * 4 + 3 ];
		if ( under.piece === pieces ) {

			this.spare = shown[ k ].layer;
			shown[ k ] = square;
			this.under = null;

		}
		return [ { k, slot: SQUARES.length, square, first: piece === 0, planes: planesOf( strip ) } ];

	}

}

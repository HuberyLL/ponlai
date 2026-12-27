// The sun's squares: what it sees of the world, near the eye finely and farther off more and more coarsely.
//
// Each lies round the eye, whichever way that looks, so that a place has the same shadow until the eye has gone on. The
// near ones are drawn in every picture, for there one sees leaves stir and their shadows with them. The far ones have
// texels as wide as anything is stirred: there all stands still, so that drawn anew they show what they showed before, and in
// each picture one of them has its turn.
import { cross, dot, fromRows, type Matrix, planesOf, unit, type Vec, type View } from '../maths.ts';

/** half the side of each, metres; for those that have turns: after how many pictures each should be drawn anew */
export const SQUARES: readonly { half: number; lasts?: number }[] = [ { half: 14 }, { half: 56 }, { half: 220, lasts: 2 }, { half: 900, lasts: 8 }, { half: 4600, lasts: 32 } ];
/** how far over and under what a square shows something may stand that shades it, metres */
const OVER = 2600;
/** by how much more a square is wanted anew for lying wholly beside where it should than for having waited its time */
const BESIDE = 40;

export interface Square { k: number; matrix: Matrix; deep: number; planes: Float32Array; middle: Vec; since: number }

export class Squares {

	/** what is looked at */
	readonly shown: Square[] = [];
	private readonly side: number;

	/** `side`: how many texels a square has along each side. */
	constructor( side: number ) {

		this.side = side;

	}

	/** Where a square should lie: the widest holds all the world. */
	private static middleOf( k: number, { eye }: View ): Vec {

		return k === SQUARES.length - 1 ? [ 0, 0, 0 ] : eye;

	}

	/** One anew. It moves by whole texels, so that edges of shadows stand still. */
	private anew( k: number, view: View, sun: Vec, since: number ): Square {

		const { half } = SQUARES[ k ], middle = Squares.middleOf( k, view ), right = unit( cross( [ 0, 0, 1 ], sun ) ), up = cross( sun, right ), texel = 2 * half / this.side, deep = 2 * ( half + OVER );
		const snap = ( v: Vec ): number => Math.round( dot( v, middle ) / texel ) * texel, row = ( v: Vec, at: number, size: number, more = 0 ): number[] => [ v[ 0 ] / size, v[ 1 ] / size, v[ 2 ] / size, - at / size + more ];
		const matrix = fromRows( [ row( right, snap( right ), half ), row( up, snap( up ), half ), row( sun, dot( sun, middle ), deep, 0.5 ), [ 0, 0, 0, 1 ] ] );
		return { k, matrix, deep, planes: planesOf( matrix ), middle: [ ...middle ], since };

	}

	/** What is to be drawn in picture number `n`; `all`: every square, for nothing that is there is worth anything. */
	turn( view: View, sun: Vec, n: number, all: boolean ): Square[] {

		const { shown } = this, wants = SQUARES.map( ( { half, lasts }, k ) => {

			if ( all || ! shown[ k ] || ! lasts ) return Infinity;
			const to = Squares.middleOf( k, view ), { middle, since } = shown[ k ];
			return ( n - since ) / lasts + BESIDE * Math.hypot( to[ 0 ] - middle[ 0 ], to[ 1 ] - middle[ 1 ], to[ 2 ] - middle[ 2 ] ) / half;

		} ), next = wants.indexOf( Math.max( ...wants.filter( Number.isFinite ) ) );
		return wants.flatMap( ( want, k ) => want === Infinity || k === next ? [ shown[ k ] = this.anew( k, view, sun, n ) ] : [] );

	}

}

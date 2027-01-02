// The sun's squares: what it sees of the world far from the eye, more and more coarsely. What lies near has its shadows from the light
// round the eye ( Around.ts ).
//
// Each lies round the eye, whichever way that looks, so that a place has the same shadow until the eye has gone on. Their texels
// are as wide as anything is stirred: there all stands still, so that drawn anew they show what they showed before. So a square is drawn anew
// only when the sun or the eye has gone on by what a texel shows, or the ground that is drawn is another; and one of them at most in a picture.
import { cross, dot, fromRows, type Matrix, planesOf, unit, type Vec, type View } from '../maths.ts';

/** along each side of one, texels */
export const SUNS = 2048;
/** half the side of each, metres, and for how many pictures it lasts while the ground comes in; the last of them holds all of a world that is no wider */
const SIZES: readonly Size[] = [ { half: 900, lasts: 8 }, { half: 4600, lasts: 32 } ];
interface Size { half: number; lasts: number }
/** the most there are of them: a wider world has one more ( picture/frame.wgsl ) */
export const SQUARES = 3;
/** What makes one worth drawing anew: the sun has turned by so much, by which the shadow of what stands 200 m over the ground goes on by a tenth of a metre; the eye has gone so far, over half its side; or it has lasted so many times as long, for whatever nobody tells of. */
const TURNED = 5e-4, GONE = 0.01, OLD = 16;
/** how far over and under what a square shows something may stand that shades it, metres; or so many times as far as the world is high, for the sun when it stands low over mountains */
const OVER = 2600, AWAY = 3.2;

export interface Square { k: number; matrix: Matrix; deep: number; planes: Float32Array; middle: Vec; sun: Vec; ground: number; since: number }

export class Squares {

	/** what is looked at */
	readonly shown: Square[] = [];
	/** those that this world has */
	readonly sizes: readonly Size[];
	private readonly side: number;
	private readonly over: number;

	/** `side`: how many texels a square has along each side; `size` and `high`: how wide and how high the world is, metres. */
	constructor( side: number, size: number, high: number ) {

		this.side = side;
		// ( a corner of the world lies farther from its middle than a side does, and the higher ground of it stands up into the light )
		this.sizes = size / 2 > SIZES[ 1 ].half ? [ ...SIZES, { half: size / 2 * 1.42, lasts: 64 } ] : SIZES;
		this.over = Math.max( OVER, AWAY * high );

	}

	/** Where a square should lie: the widest holds all the world. */
	private middleOf( k: number, { eye }: View ): Vec {

		return k === this.sizes.length - 1 ? [ 0, 0, 0 ] : eye;

	}

	/** One anew. It moves by whole texels, so that edges of shadows stand still. */
	private anew( k: number, view: View, sun: Vec, ground: number, since: number ): Square {

		const { half } = this.sizes[ k ], middle = this.middleOf( k, view ), right = unit( cross( [ 0, 0, 1 ], sun ) ), up = cross( sun, right ), texel = 2 * half / this.side, deep = 2 * ( half + this.over );
		const snap = ( v: Vec ): number => Math.round( dot( v, middle ) / texel ) * texel, row = ( v: Vec, at: number, size: number, more = 0 ): number[] => [ v[ 0 ] / size, v[ 1 ] / size, v[ 2 ] / size, - at / size + more ];
		const matrix = fromRows( [ row( right, snap( right ), half ), row( up, snap( up ), half ), row( sun, dot( sun, middle ), deep, 0.5 ), [ 0, 0, 0, 1 ] ] );
		return { k, matrix, deep, planes: planesOf( matrix ), middle: [ ...middle ], sun: [ ...sun ], ground, since };

	}

	/** What is to be drawn in picture number `n`. `ground`: another number whenever other ground is drawn, or other trees on it; `all`: every square, for nothing that is there is worth anything. */
	turn( view: View, sun: Vec, ground: number, n: number, all: boolean ): Square[] {

		const { shown } = this, wants = this.sizes.map( ( { half, lasts }, k ) => {

			if ( all || ! shown[ k ] ) return Infinity;
			const to = this.middleOf( k, view ), was = shown[ k ], apart = ( a: Vec, b: Vec ): number => Math.hypot( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] );
			return apart( sun, was.sun ) / TURNED + apart( to, was.middle ) / half / GONE + ( n - was.since ) / lasts / ( ground === was.ground ? OLD : 1 );

		} ), next = wants.indexOf( Math.max( 1, ...wants.filter( Number.isFinite ) ) );
		return wants.flatMap( ( want, k ) => want === Infinity || k === next ? [ shown[ k ] = this.anew( k, view, sun, ground, n ) ] : [] );

	}

}

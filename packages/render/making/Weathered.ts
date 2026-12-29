// What a carving as large as a house has besides its form: the joints of the blocks it was put together from, each block
// of a tone of its own, and the dirt that rain and wind leave where a fold or a mouth lies deep.
//
// The skin's own rules (ground/Skin.ts) know how hollow a place is within a few steps of the mesh. A fold as deep as an
// arm is long is hollow at another size: how much of the air before a place is shut in is asked of the body itself.
import { noise3, smoothstep } from '../util/noise.ts';
import { chance } from '../ground/Mass.ts';
import type { Rgb } from '../ground/Skin.ts';
import type { Body } from './Net.ts';

/** The courses a great figure is built in, in the axes it was drawn in, y upward. */
export interface Coursed {
	/** how high a course is and how long a block, metres */
	high: number;
	long: number;
	/** half the breadth of an open joint and how deep it has weathered out, metres. The net has to be able to follow it */
	wide: number;
	deep: number;
	/** how far one block's lightness differs from the next one's, a share */
	differ: number;
}

export interface Weathered {
	courses?: Coursed;
	/** what has settled where the air is shut in: over how many metres that is asked, its colour, how much of the stone it hides at most */
	settled?: { reach: number; colour: Rgb; most: number };
}

export interface Courses {
	/** How deep a place lies in a joint, metres. `far` is the body before it had any. */
	cut: ( x: number, y: number, z: number, far: Body ) => number;
	/** How light the block is that a place belongs to, against the rest. */
	tone: ( x: number, y: number, z: number ) => number;
}

/** Where along a line the borders lie on either side of a place, each shifted a little from where even steps would have it, and which piece that is. */
function within( v: number, step: number, seed: number ): [ off: number, piece: number, border: number ] {

	const border = ( k: number ) => step * ( k + 0.3 * ( chance( Math.imul( k, 19349663 ) ^ seed, 1 ) - 0.5 ) ), k = Math.floor( v / step + 0.5 ), b = border( k ), piece = v < b ? k - 1 : k, other = v < b ? border( k - 1 ) : border( k + 1 );
	return Math.abs( v - b ) < Math.abs( v - other ) ? [ Math.abs( v - b ), piece, k ] : [ Math.abs( v - other ), piece, v < b ? k - 1 : k + 1 ];

}

export function coursed( { high, long, wide, deep, differ }: Coursed, own: number ): Courses {

	const seed = Math.floor( own * 7919 ), room = 1.35 * wide, uprights = ( course: number, axis: number ) => Math.imul( course, 73856093 ) ^ Math.imul( axis + 1, 83492791 ) ^ seed, shift = ( course: number, axis: number ) => long * ( ( course & 1 ) * 0.5 + 0.2 * chance( uprights( course, axis ), 3 ) );
	// (a joint is shut here and washed out there)
	const open = ( x: number, y: number, z: number, o: number ) => 0.75 + 0.75 * noise3( x / ( 9 * wide ) + o, y / ( 9 * wide ), z / ( 9 * wide ) + own );
	return {
		cut: ( x, y, z, far ) => {

			// (never quite level)
			const v = y + 0.25 * wide * noise3( x / long + own, 0.3, z / long ), [ dy, course ] = within( v, high, seed ), [ dx ] = within( x + shift( course, 0 ), long, uprights( course, 0 ) ), [ dz ] = within( z + shift( course, 2 ), long, uprights( course, 2 ) );
			let most = 0;
			for ( const [ d, axis ] of [ [ dy, 1 ], [ dx, 0 ], [ dz, 2 ] ] as const ) {

				if ( d >= room ) continue;
				const w = wide * Math.max( 0.35, Math.min( 1.3, open( x, y, z, 3.1 * axis ) ) ), here = Math.max( 0, 1 - d / w );
				if ( here <= 0 ) continue;
				// (a face that lies along the joint shows the block's broad side and not the joint)
				const e = 0.5 * wide, along = axis === 0 ? far( x + e, y, z ) - far( x - e, y, z ) : axis === 1 ? far( x, y + e, z ) - far( x, y - e, z ) : far( x, y, z + e ) - far( x, y, z - e );
				most = Math.max( most, w / wide * here * smoothstep( 0.85, 0.5, Math.abs( along ) / ( 2 * e ) ) );

			}
			return deep * most;

		},
		tone: ( x, y, z ) => {

			const [ , course ] = within( y, high, seed ), [ , i ] = within( x + shift( course, 0 ), long, uprights( course, 0 ) ), [ , k ] = within( z + shift( course, 2 ), long, uprights( course, 2 ) );
			return 1 + 2 * differ * ( chance( Math.imul( i, 73856093 ) ^ Math.imul( course, 19349663 ) ^ Math.imul( k, 83492791 ) ^ seed, 5 ) - 0.5 );

		},
	};

}

/** How much of the air before a face is shut in, 0 to 1: the body is asked how far away it is from places before the face. */
export function shutIn( far: Body, reach: number, x: number, y: number, z: number, nx: number, ny: number, nz: number ): number {

	let shut = 0;
	for ( const [ r, much ] of [ [ 0.3 * reach, 0.45 ], [ reach, 0.55 ] ] as const ) shut += much * Math.max( 0, 1 - Math.max( 0, far( x + r * nx, y + r * ny, z + r * nz ) ) / r );
	return Math.min( 1, shut );

}

// The ends of two boards cut into one another, so that a box holds without a nail.
//
// Dovetails: on one board they are drawn on its broad face, wider at the end than at the root, so that it cannot be
// pulled off; the other board has between them pins that show the same slant on its end. Both are only forms, of
// numbers, and any board may have them.
import type { Vec } from '../vegetation/grown/Axis.ts';
import type { Point } from './Drawing.ts';
import type { Form, Placed } from './Form.ts';

export interface Dovetails {
	/** how many tails there are along the edge, how wide one is at its end, a share of the room it has, and how much it narrows to its root, a share of the other board's thickness */
	count: number;
	wide: number;
	slant: number;
	/** how much is left open between the two, metres: nobody saws closer */
	loose: number;
}

/** Where the tails lie along an edge from `- high / 2` up: the middle of each, and half its width at its end and at its root. */
function tailsOf( n: Dovetails, high: number, thick: number ): Array<readonly [ middle: number, end: number, root: number ]> {

	const room = high / n.count;
	return Array.from( { length: n.count }, ( _, k ) => [ - high / 2 + ( k + 0.5 ) * room, 0.5 * n.wide * room, 0.5 * n.wide * room - n.slant * thick ] as const );

}

/** A board with tails at both of its ends. `size`: along, up and through, metres, from end to end of the tails; `other`: how thick the boards are that it is joined to. */
export function tailed( size: Readonly<Vec>, other: number, n: Dovetails ): Form {

	const [ long, high, thick ] = size, x = long / 2, h = high / 2, side = tailsOf( n, high, other ), right: Point[] = [];
	for ( const [ m, end, root ] of side ) right.push( [ x - other, m - root ], [ x, m - end ], [ x, m + end ], [ x - other, m + root ] );
	const line: Point[] = [ [ x - other, - h ], ...right, [ x - other, h ], [ - x + other, h ], ...right.map( ( [ a, b ] ): Point => [ - a, b ] ).reverse(), [ - x + other, - h ] ];
	return { kind: 'sawn', line, straight: true, thick };

}

/** The board that goes between two such, its pins showing on their faces. `size`: along with its pins, up and through. */
export function pinned( size: Readonly<Vec>, other: number, n: Dovetails ): Form {

	const [ long, high, thick ] = size, h = high / 2, tails = tailsOf( n, high, thick ), of: Placed[] = [ { form: { kind: 'box', size: [ long - 2 * other, high, thick ] } } ];
	for ( let k = 0; k <= tails.length; k ++ ) {

		const below = tails[ k - 1 ], above = tails[ k ], l = n.loose, a = below ? below[ 0 ] + below[ 1 ] + l : - h, b = above ? above[ 0 ] - above[ 1 ] - l : h, c = below ? below[ 0 ] + below[ 2 ] + l : - h, d = above ? above[ 0 ] - above[ 2 ] - l : h;
		// (drawn on the end of the board: narrow outside, where the tail is wide. It goes a little into the board, so that they are one)
		for ( const s of [ - 1, 1 ] ) of.push( { form: { kind: 'run', line: [ [ thick / 2, a ], [ thick / 2, b ], [ - thick / 2, d ], [ - thick / 2, c ] ], straight: true, long: other + 0.002 }, at: [ s * ( long / 2 - other / 2 - 0.001 ), 0, 0 ] } );

	}
	return { kind: 'joined', of };

}

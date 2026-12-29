// Two blades that turn on one pin: shears, and whatever else shuts on what is between them.
//
// They lie before one, their points along x; `open`: how far, radians. Each half is one piece from its point to its bow,
// so that a list with other bows is a pair of tongs.
import { type HeldItem as Item, type Placed, type Point } from '../../../../packages/render/making.ts';
import { type Hung, type Ornament, type Pieces, type Stuff, filling, made, put, trailing, twice } from './Kit.ts';

export interface Crossed {
	stuff: Stuff;
	/** from the pin to the point, half its breadth there, and how thick */
	long: number;
	half: number;
	thick: number;
	open: number;
	/** behind the pin: a loop for a hand, so long and so broad; `beast`: it ends as a dragon's neck does that bites its own tail */
	bow: { long: number; wide: number; r: number };
	/** on its blades */
	of?: readonly Ornament[];
	pin: Stuff;
	hung?: Hung;
}
export function crossedOf( { stuff, long: L, half: w, thick: t, open, bow: { long: B, wide: W, r }, of = [], pin, hung }: Crossed ): Item {

	const line: Point[] = [ ...twice( [ - 1.3 * w, - 0.8 * w ] ), [ 0, - w ], [ 0.3 * L, - 0.55 * w ], ...twice( [ L, 0.86 * w ] ), [ 0.75 * L, 0.98 * w ], [ 0.3 * L, 1.1 * w ], [ 0, 1.05 * w ], ...twice( [ - 1.3 * w, 0.85 * w ] ) ], edge: Point[] = [ [ 0.06 * L, - 0.96 * w ], [ 0.3 * L, - 0.55 * w ], [ L, 0.86 * w ] ];
	const marks = put( filling( stuff, of, [ 0.5 * L, 0.9 * w ] ).map( ( s ) => ( { ...s, line: s.line.map( ( [ x, y ] ): Point => [ x + 0.36 * L, y + 0.35 * w + 0.12 * w * ( x + 0.36 * L ) / L ] ) } ) ), 'carved', 'front' );
	const loop: Placed = { form: { kind: 'limb', line: [ [ - 0.6 * w, 0, 1.15 * r ], [ - 0.16 * B - w, - 0.1 * W, r ], [ - 0.42 * B, - 0.62 * W, r ], [ - 0.72 * B, - W, 1.05 * r ], [ - 0.98 * B, - 0.82 * W, 1.1 * r ], [ - B, - 0.4 * W, r ], [ - 0.8 * B, - 0.12 * W, 0.95 * r ], [ - 0.52 * B, - 0.1 * W, 0.9 * r ], [ - 0.4 * B, - 0.22 * W, 0.62 * r ] ].map( ( [ x, y, k ] ) => [ x, y, 0, k ] ) } };
	const one = made( stuff, { kind: 'joined', soft: 0.5 * t, of: [ { form: { kind: 'blade', line, thick: t, thins: 0.4, edge: { line: edge, wide: 0.7 * w, as: 'flat', keen: 0.0004 } }, carved: marks }, loop ] } ), pieces: Pieces = {
		near: { ...one, at: [ 0, 0, 0.52 * t ], turn: [ 0, 0, open / 2 ] },
		far: { ...one, at: [ 0, 0, - 0.52 * t ], turn: [ Math.PI, 0, - open / 2 ] },
		pin: { ...made( pin, { kind: 'joined', of: [ { turn: [ 0, - Math.PI / 2, 0 ], form: { kind: 'turned', line: [ [ - 1.6 * t, 0 ], [ - 1.5 * t, 0.3 * w ], ...twice( [ - 1.06 * t, 0.42 * w ], [ - 1.06 * t, 0.2 * w ], [ 1.06 * t, 0.2 * w ], [ 1.06 * t, 0.42 * w ] ), [ 1.5 * t, 0.3 * w ], [ 1.6 * t, 0 ] ] } } ] }, { edge: 0.5 } ) },
	};
	const a = open / 2, c = Math.cos( a ), s = Math.sin( a ), on = ( x: number, y: number ): Point => [ x * c - y * s, x * s + y * c ], from = on( - 0.52 * B, - 0.96 * W ), to = on( - 0.98 * B, - 0.82 * W );
	void to;
	if ( hung ) Object.assign( pieces, trailing( 'tassel', hung, [ ...on( - 0.99 * B, - 0.6 * W ), 0.5 * t ], Math.PI + 0.3, - r ) );
	return { pieces, down: [ 0, 0, - 1 ], grips: { hand: { from: [ from[ 0 ], from[ 1 ], 0.52 * t ], to: [ from[ 0 ] - 0.01, from[ 1 ], 0.52 * t ], palm: [ 0, 1, 0 ], pinched: true } } };

}

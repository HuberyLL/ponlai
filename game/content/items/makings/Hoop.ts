// What goes round and is open: a ring that is thrown, a bracelet, a ring for a finger, the hoop a bell hangs in.
//
// A section carried round an axis that looks at one. Its outside bears the ornament; it may be left open at one place,
// bound over a stretch where it is held, set with stones, and a finger's ring carries its stone in a rim on its top.
import { type Colour, type HeldItem as Item, type Placed, type Point } from '../../../../packages/render/making.ts';
import { sharp } from '../../buildings/Making.ts';
import { braid } from '../Looks.ts';
import { type Hung, type Ornament, type Pieces, type Stuff, FORWARD, TAU, about, filling, put, trailing } from './Kit.ts';

export interface Hoop {
	stuff: Stuff;
	/** to the middle of its section */
	radius: number;
	/** its section: how long along the axis, how thick outward; `keen`: ground to an edge outside */
	section: Point;
	as?: 'round' | 'flat' | 'keen';
	of?: readonly Ornament[];
	times?: number;
	/** left open over so many radians, a head at each end */
	open?: number;
	bound?: { dye: Colour; share: number };
	stones?: { count: number; r: number; of: Stuff };
	/** the stone of a finger's ring */
	bezel?: { r: number; stone: Stuff; petals?: boolean };
	hung?: Hung;
}

export function hoopOf( { stuff, radius: R, section: [ long, thick ], as = 'round', of = [], times = 12, open = 0, bound, stones, bezel, hung }: Hoop ): Item {

	const a = long / 2, t = thick / 2, at = ( u: number, v: number ): Point => [ u * a, R + v * t ], line: Point[] = as === 'flat' ? [ ...sharp( at( - 1, - 2.4 ), at( - 1, 0.55 ) ), at( - 0.95, 1 ), at( - 0.8, 0.55 ), ...sharp( at( - 0.76, 0.6 ), at( 0.76, 0.6 ) ), at( 0.8, 0.55 ), at( 0.95, 1 ), ...sharp( at( 1, 0.55 ), at( 1, - 2.4 ) ) ] : as === 'keen' ? [ ...sharp( at( - 0.06, 1 ), at( 0.06, 1 ), at( 1, - 0.1 ) ), ...sharp( at( 1, - 2.4 ), at( - 1, - 2.4 ) ), ...sharp( at( - 1, - 0.1 ) ) ] : [ ...sharp( at( - 0.98, - 2.4 ) ), ...Array.from( { length: 11 }, ( _, k ): Point => { const w = Math.PI * ( 1 - k / 10 ); return at( Math.cos( w ), Math.sin( w ) ); } ), ...sharp( at( 0.98, - 2.4 ) ) ];
	const out = R + t, room = ( as === 'flat' ? 0.72 : as === 'keen' ? 0.1 : 0.6 ) * long, set: Placed[] = [], pieces: Pieces = {}, mid = - Math.PI / 2;
	const ends = open ? [ 1, - 1 ].map( ( s ): Placed => about( s * ( Math.PI - open / 2 ), R, { form: { kind: 'ball', size: [ 1.35 * long, 1.7 * long, 1.5 * thick ] } } ) ) : [];
	if ( bezel ) set.push( { ...about( mid, out - 0.15 * bezel.r, { form: { kind: 'turned', line: [ [ - 0.3 * bezel.r, 0 ], [ - 0.3 * bezel.r, 0.75 * bezel.r ], [ 0.2 * bezel.r, 1.16 * bezel.r ], ...sharp( [ 0.62 * bezel.r, 1.2 * bezel.r ], [ 0.62 * bezel.r, 1.02 * bezel.r ] ), [ 0.35 * bezel.r, bezel.r ], [ 0.35 * bezel.r, 0 ] ] }, turn: FORWARD } ), soft: 0.3 * thick } );
	pieces.hoop = { by: 'forming', turn: FORWARD, of: { ...stuff.look, fine: Math.min( stuff.look.fine, 0.22 * thick ), form: { kind: 'joined', soft: 0.35 * thick, of: [
		// ( the inside is taken out by itself, so that a finger or a wrist feels nothing of what is cut outside )
		{ form: { kind: 'turned', hollow: true, line, ...open && { arc: TAU - open } }, turn: open ? [ Math.PI / 2, 0, 0 ] : undefined, carved: put( filling( stuff, of, [ TAU * out / times, room ] ), 'carved', 'round', { times } ) }, ...ends, ...set, { form: { kind: 'turned', line: sharp( [ - 1, 0 ], [ - 1, R - 0.9 * t ], [ 1, R - 0.9 * t ], [ 1, 0 ] ) }, less: true, soft: 0.5 * t },
	] } } };
	if ( bezel ) pieces.stone = { by: 'forming', at: [ 0, out + 0.38 * bezel.r, 0 ], of: { ...bezel.stone.look, fine: Math.min( bezel.stone.look.fine, 0.0004 ), form: { kind: 'ball', size: [ 1.98 * bezel.r, 1.25 * bezel.r, 1.98 * bezel.r ] } } };
	if ( stones ) pieces.stones = { by: 'forming', of: { ...stones.of.look, form: { kind: 'ball', size: [ 1.6 * stones.r, 2 * stones.r, 2 * stones.r ] } }, times: Array.from( { length: stones.count }, ( _, k ) => TAU * ( k + 0.5 ) / stones.count ).map( ( w ) => ( { at: [ ( out - 0.25 * stones.r ) * Math.cos( w ), ( out - 0.25 * stones.r ) * Math.sin( w ), 0 ] as const, turn: [ 0, 0, w ] as const } ) ) };
	if ( bound ) { const w = 0.5 * bound.share * TAU * R, step = 0.0054; pieces.bound = { by: 'winding', of: braid( bound.dye, 0.0058, 0.0011 ), on: [ 'hoop' ], round: { within: 2.4 * Math.max( long, thick ), from: [ - w, - R, 0 ], to: [ w, - R, 0 ], up: [ 0, - 1, 0 ], passes: [ { at: 0.006, step, turns: Math.floor( ( 2 * w - 0.012 ) / step ) } ] } }; }
	if ( hung ) Object.assign( pieces, trailing( 'tassel', hung, [ 0, - out, 0 ], - Math.PI / 2 + 0.3, - a ) );
	return { pieces, down: [ 0, 0, - 1 ], grips: { hand: { from: [ - 0.28 * R, - R, 0 ], to: [ 0.28 * R, - R, 0 ], palm: [ 0, 1, 0 ], worn: 0.12 } } };

}

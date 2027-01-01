// What is many of the same, tied: a book of bamboo slips, plates of jade or leaves of gold on two cords, and a book of
// paper sewn at its back.
//
// Slips lie side by side, two cords weave over one and under the next, and from its end the book is rolled up: a slip
// knows only its place along that line. A sewn book is a block of leaves between two covers with a cord through both.
import { type Colour, type HeldItem as Item, type ItemBand as Band, type MadeVec as Vec, type Point, type ThinSheet, type Traced, laid, signOf } from '../../../../packages/render/making.ts';
import { DRAWN, FLAT, silkCord } from '../Looks.ts';
import { type Ornament, type Pieces, type Stuff, filling, inked } from './Kit.ts';

export interface Slips {
	/** one of them, its width and thickness with it */
	slip: Band;
	long: number;
	count: number;
	/** how many lie open; the rest is rolled up */
	open: number;
	/** the radius of the empty middle of the roll */
	r?: number;
	cord: Colour;
	/** where the cords go across it, shares of its length from the middle */
	ties?: readonly number[];
	/** what is written on each of them, in a box so long and so wide, shares */
	written: { of: readonly Ornament[]; ink: Traced; box?: Point; line?: number };
}

export function slipsOf( { slip: of, long, count, open, r: R = 0.0128, cord, ties = [ - 0.315, 0.315 ], written: { of: written, ink, box = [ 0.92, 0.74 ], line = 0.0003 } }: Slips ): Item {

	const { wide, thick } = of, every = wide + 0.0008;
	/** where each lies, seen from the end of the slips: along the table, up, and how far it is turned */
	const places: Array<readonly [ number, number, number ]> = Array.from( { length: open }, ( _, k ) => [ every * k, 0, 0 ] ), step = thick + 0.002, turns = ( count - open ) * every / ( 2 * Math.PI * ( R + step ) );
	let a = - Math.PI / 2, r = R + step * turns;
	const x0 = every * ( open - 0.35 ), y0 = r - 0.0002;
	for ( let k = open; k < count; k ++ ) { const b = a + 0.5 * every / r; places.push( [ x0 + r * Math.cos( b ), y0 + r * Math.sin( b ), b + Math.PI / 2 ] ); a += every / r; r -= step * every / r / 2 / Math.PI; }
	const tie = silkCord( cord, 0.0013, { fine: 0.0015 } ), at = ties.map( ( t ) => t * long ), own: Stuff = { look: undefined as never, up: 0.0001, line, ink }, last = places[ count - 1 ];
	return {
		pieces: {
			...Object.fromEntries( places.map( ( [ z, y, t ], k ) => [ `slip${ k }`, { by: 'laying', old: 0.4, of, line: [ [ - long / 2, y, z ], [ long / 2, y, z ] ], out: [ 0, Math.cos( t ), - Math.sin( t ) ] } as const ] ) ),
			...Object.fromEntries( Array.from( { length: Math.min( count, open + 2 ) }, ( _, k ) => [ `written${ k }`, { by: 'tracing', of: ink, on: `slip${ k }`, strokes: inked( own, filling( own, written.map( ( n ) => ( { first: 700 + 29 * k, ...typeof n === 'string' ? { as: n } : n } ) ), [ box[ 1 ] * wide, box[ 0 ] * long ] ) ) } as const ] ) ),
			...Object.fromEntries( at.flatMap( ( x, i ) => ( [ 1, - 1 ] as const ).map( ( way ) => [ `cord${ i }${ way > 0 ? 'a' : 'b' }`, { by: 'laying', of: tie, line: places.map( ( [ z, y, t ], k ): Vec => { const off = ( k % 2 ? 1 : - 1 ) * way * ( thick / 2 + 0.00075 ); return [ x, y + off * Math.cos( t ), z - off * Math.sin( t ) ]; } ) } as const ] ) ) ),
			ends: { by: 'laying', of: tie, line: [ [ 0, 0.0008, - 0.001 ], [ 0.002, 0.0012, - 0.007 ], [ 0.012, - 0.0006, - 0.022 ], [ 0.034, - 0.0006, - 0.03 ], [ 0.056, - 0.0006, - 0.024 ] ].map( ( [ x, y, z ] ): Vec => [ at[ 0 ] + x, y, z ] ) },
		},
		grips: { roll: { from: [ - 0.03, last[ 1 ], last[ 0 ] ], to: [ 0.03, last[ 1 ], last[ 0 ] ], palm: [ 0, 1, 0 ] } },
	};

}

export interface Sewn {
	size: readonly [ wide: number, high: number, thick: number ];
	cover: ThinSheet;
	leaves: ThinSheet;
	thread: Colour;
	/** the strip its title stands on, and how many signs that has */
	title: { of: ThinSheet; signs: number; first: number };
}
/** A book of folded leaves, sewn through four holes beside its back, which is at the right. */
export function sewnOf( { size: [ wide, high, thick ], cover, leaves, thread, title }: Sewn ): Item {

	const w = wide / 2, h = high / 2, z = thick / 2, sheet = ( of: ThinSheet, at: number, grow: number ) => ( { by: 'laying', of: { ...of, thick: Math.max( 0.0007, of.thick ), wide: wide + grow, along: 0.006 }, out: [ 0, 0, 1 ] as Vec, line: [ - 1, - 0.5, 0, 0.5, 1 ].map( ( t ): Vec => [ 0, t * ( h + grow / 2 ), at ] ) } as const ), edge = w - 0.013, holes = [ - 0.86, - 0.3, 0.3, 0.86 ].map( ( t ) => t * h ), line = silkCord( thread, 0.001, { fine: 0.0006 } ), tall = 0.62 * high, sign = Math.min( 0.021, tall / title.signs );
	const count = Math.max( 6, Math.round( thick / 0.0011 ) ), over = z + 0.0011, round = ( y: number ): Vec[] => [ [ edge, y, over ], [ w + 0.0009, y, over ], [ w + 0.0011, y, 0 ], [ w + 0.0009, y, - over ], [ edge, y, - over ] ];
	return {
		pieces: {
			...Object.fromEntries( Array.from( { length: count }, ( _, k ) => [ `leaf${ k }`, { by: 'laying', of: { ...leaves, thick: 0.8 * thick / count, wide: wide - 0.003 - 0.0007 * ( k * 7 % 3 ), along: 0.01 }, out: [ 0, 0, 1 ], line: [ - 1, 0, 1 ].map( ( t ): Vec => [ 0, t * ( h - 0.0015 - 0.0004 * ( k * 5 % 3 ) ), - z + thick * ( k + 0.5 ) / count ] ) } as const ] ) ),
			front: sheet( cover, z + 0.0002, 0 ), back: sheet( cover, - z - 0.0002, 0 ),
			label: { by: 'laying', of: { ...title.of, thick: 0.0003, wide: 0.24 * wide, along: 0.006 }, out: [ 0, 0, 1 ], line: [ - 1, 0, 1 ].map( ( t ): Vec => [ - 0.31 * wide, 0.13 * high + t * tall / 2, over - 0.0001 ] ) },
			written: { by: 'tracing', of: DRAWN.ink, on: 'label', strokes: Array.from( { length: title.signs }, ( _, k ) => laid( signOf( title.first + k, { size: [ 0.8 * sign, 0.82 * sign ], hand: 'brush', look: FLAT } ), { at: [ 0, ( title.signs / 2 - k - 0.5 ) * sign ] } ) ).flat() },
			...Object.fromEntries( holes.map( ( y, k ) => [ `stitch${ k }`, { by: 'laying', of: line, line: round( y ) } as const ] ) ),
			...Object.fromEntries( [ 1, - 1 ].map( ( s ) => [ `seam${ s }`, { by: 'laying', of: line, line: [ [ edge, - h, s * over ], ...holes.map( ( y ): Vec => [ edge, y, s * over ] ), [ edge, h, s * over ] ] } as const ] ) ),
			...Object.fromEntries( [ 1, - 1 ].map( ( s ) => [ `corner${ s }`, { by: 'laying', of: line, line: [ [ edge, s * holes[ 3 ], over ], [ edge, s * ( h + 0.0009 ), over ], [ edge, s * ( h + 0.0011 ), 0 ], [ edge, s * ( h + 0.0009 ), - over ], [ edge, s * holes[ 3 ], - over ] ] } as const ] ) ),
		} satisfies Pieces,
		down: [ 0, 0, - 1 ], grips: { back: { from: [ w - 0.008, - 0.03, 0 ], to: [ w - 0.008, 0.03, 0 ], palm: [ - 1, 0, 0 ], worn: 0.1 } },
	};

}

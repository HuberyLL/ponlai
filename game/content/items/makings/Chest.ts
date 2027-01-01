// What is square, hollow and shuts: a box of jade for one herb, a case for a sword, a chest with bronze at its corners.
//
// Four walls and a floor in one, and a lid that lifts off or turns on its back edge. Each side bears a face ( Tablet.ts );
// metal goes round the corners and across as straps, and it is always the chest's own outside, a little larger, with
// the chest taken out of it, so that it fits whatever size is asked for.
import { type HeldItem as Item, type MadeVec as Vec, type Placed, type Point, arc, laid } from '../../../../packages/render/making.ts';
import { box, sharp } from '../../buildings/Making.ts';
import { type Hung, type Pieces, type Stuff, FORWARD, TAU, inked, put, trailing } from './Kit.ts';
import { type Face, faceOf } from './Tablet.ts';

export interface Chest {
	stuff: Stuff;
	/** outside, its lid with it: across, up, deep, metres */
	size: Vec;
	wall: number;
	/** how much of its height is the lid's */
	lid: number;
	/** it turns on its back edge, and else is lifted off */
	hinged?: boolean;
	top?: Face;
	front?: Face;
	side?: Face;
	/** it stands on four feet, so high, with a curve cut out between them */
	feet?: number;
	/** metal: how far it reaches over from each corner; straps across it at shares of its width; a lock before it */
	fitted?: { stuff: Stuff; corners?: number; straps?: readonly number[]; lock?: boolean };
	/** what it is lined with */
	lined?: Stuff;
	/** a stone, or a knob, in the middle of its lid */
	set?: { stuff: Stuff; r: number };
	hung?: Hung;
}

export function chestOf( { stuff, size: [ wide, high, deep ], wall, lid, hinged, top, front, side, feet = 0, fitted, lined, set, hung }: Chest ): Item {

	const body = high * ( 1 - lid ) - feet, cover = high * lid, x = wide / 2, z = deep / 2, foot = feet + body / 2, T = 0.0011;
	const drawn = ( f: Face | undefined, room: Point ) => f && { by: f.by ?? 'carved', strokes: faceOf( stuff, f, [ room[ 0 ] - 5 * stuff.line, room[ 1 ] - 5 * stuff.line ] ) };
	// ( the drawing runs over the joint: body and lid each have their part of the one face )
	const tall = high - feet, whole = drawn( front, [ wide, tall ] ), ends = drawn( side, [ deep, tall ] ), over = drawn( top, [ wide, deep ] ), part = ( at: number ) => [ ...whole && whole.by !== 'drawn' ? [ ...put( laid( whole.strokes, { at: [ 0, at ] } ), whole.by, 'front' ), ...put( laid( whole.strokes, { at: [ 0, at ] } ), whole.by, 'back' ) ] : [], ...ends && ends.by !== 'drawn' ? [ ...put( laid( ends.strokes, { at: [ 0, at ] } ), ends.by, 'far' ), ...put( laid( ends.strokes, { at: [ 0, at ] } ), ends.by, 'near' ) ] : [] ];
	const bracket = ( w: number ): Point[] => { const q = w / 2; return [ ...sharp( [ - q, - feet - 0.001 ] ), [ - 0.93 * q, - 0.45 * feet ], [ - 0.8 * q, - 0.32 * feet ], ...sharp( [ - 0.74 * q, - 0.08 * feet ], [ 0.74 * q, - 0.08 * feet ] ), [ 0.8 * q, - 0.32 * feet ], [ 0.93 * q, - 0.45 * feet ], ...sharp( [ q, - feet - 0.001 ] ) ]; };
	const base: Placed[] = [ { form: { kind: 'box', size: [ wide, body, deep ] }, carved: part( ( tall - body ) / 2 ) }, ...feet ? [ box( [ 0.985 * wide, feet + 0.002, 0.985 * deep ], [ 0, - body / 2 - feet / 2, 0 ] ), ...( [ [ wide, 0 ], [ deep, Math.PI / 2 ] ] as const ).map( ( [ w, turn ] ): Placed => ( { form: { kind: 'sawn', line: bracket( 0.86 * w ), thick: 2 }, at: [ 0, - body / 2, 0 ], turn: [ 0, turn, 0 ], less: true } ) ), box( [ wide - 5 * wall, feet, deep - 5 * wall ], [ 0, - body / 2 - feet / 2 - 0.002, 0 ], true ) ] : [], box( [ wide - 2 * wall, body, deep - 2 * wall ], [ 0, wall, 0 ], true ) ];
	const lift = feet + body + 0.0003 + cover / 2, pieces: Pieces = {
		body: { by: 'forming', at: [ 0, foot, 0 ], of: { ...stuff.look, form: { kind: 'joined', of: base } } },
		lid: { by: 'forming', moves: 'lid', at: [ 0, lift, 0 ], of: { ...stuff.look, form: { kind: 'joined', of: [ { form: { kind: 'box', size: [ wide, cover, deep ] }, carved: [ ...part( - ( tall - cover ) / 2 ), ...over && over.by !== 'drawn' ? put( over.strokes, over.by, 'top' ) : [] ] }, box( [ wide - 2 * wall, cover, deep - 2 * wall ], [ 0, - wall, 0 ], true ) ] } } },
		...over?.by === 'drawn' && { lidDrawn: { by: 'tracing', moves: 'lid', of: stuff.ink, onto: [ 'lid' ], at: [ 0, lift + cover, 0 ], turn: [ - Math.PI / 2, 0, 0 ], strokes: inked( stuff, over.strokes ) } },
		...whole?.by === 'drawn' && { bodyDrawn: { by: 'tracing', of: stuff.ink, onto: [ 'body', 'lid' ], times: [ 0, Math.PI ].map( ( t ) => ( { at: [ 0, feet + tall / 2, ( t ? - 1 : 1 ) * deep ] as Vec, turn: [ 0, t, 0 ] as Vec } ) ), strokes: inked( stuff, whole.strokes ) } },
		...lined && { lining: { by: 'forming', at: [ 0, feet + wall + 0.12 * body, 0 ], of: { ...lined.look, warped: { length: 0.02, high: 0.0012 }, form: { kind: 'box', size: [ wide - 2.1 * wall, 0.24 * body, deep - 2.1 * wall ] } } } },
		...set && { set: { by: 'forming', moves: 'lid', at: [ 0, feet + body + cover - 0.1 * set.r, 0 ], of: { ...set.stuff.look, form: { kind: 'ball', size: [ 2 * set.r, 1.3 * set.r, 2 * set.r ] } } } },
	};
	if ( fitted ) {

		const { stuff: metal, corners = 0, straps = [], lock } = fitted, less = ( h: number, grow = 0 ): Placed => box( [ wide + 2 * grow, h + 2 * grow, deep + 2 * grow ], [ 0, 0, 0 ], true );
		// ( a plate over a corner, its edges cut to a point between its nails )
		const over_ = ( h: number, s: 1 | - 1 ): Placed[] => [ ...corners ? [ 1, - 1 ].flatMap( ( a ) => [ 1, - 1 ].map( ( b ): Placed => ( { form: { kind: 'cut', planes: [ [ a, 0, 0, a * a * ( x + T ) ], [ 0, s, 0, h / 2 + T ], [ 0, 0, b, z + T ], [ - a / Math.sqrt( 3 ), - s / Math.sqrt( 3 ), - b / Math.sqrt( 3 ), ( 1.5 * corners - x - h / 2 - z ) / Math.sqrt( 3 ) ] ], low: [ a > 0 ? x - 1.6 * corners : - x - T, s > 0 ? h / 2 - Math.min( h, 1.6 * corners ) : - h / 2 - T, b > 0 ? z - 1.6 * corners : - z - T ], high: [ a > 0 ? x + T : - x + 1.6 * corners, s > 0 ? h / 2 + T : - h / 2 + Math.min( h, 1.6 * corners ), b > 0 ? z + T : - z + 1.6 * corners ] } } ) ) ) : [], ...straps.map( ( t ) => box( [ 0.011, h + 2 * T, deep + 2 * T ], [ ( t - 0.5 ) * wide, 0, 0 ] ) ) ];
		if ( corners || straps.length ) {

			pieces.metal = { by: 'forming', at: [ 0, foot, 0 ], of: { ...metal.look, edge: 0.0004, form: { kind: 'joined', of: [ ...over_( body, - 1 ), less( body, - 0.0002 ), box( [ 2 * wide, 0.02, 2 * deep ], [ 0, body / 2 + 0.01, 0 ], true ) ] } } };
			pieces.lidMetal = { by: 'forming', moves: 'lid', at: [ 0, lift, 0 ], of: { ...metal.look, edge: 0.0004, form: { kind: 'joined', of: [ ...over_( cover, 1 ), less( cover, - 0.0002 ), box( [ 2 * wide, 0.02, 2 * deep ], [ 0, - cover / 2 - 0.01, 0 ], true ) ] } } };

		}
		if ( lock ) {

			const r = 0.16 * high + 0.008, y = feet + body;
			pieces.lock = { by: 'forming', turn: FORWARD, at: [ 0, y - 0.2 * r, z ], of: { ...metal.look, form: { kind: 'joined', soft: 0.0006, of: [ { form: { kind: 'turned', line: [ [ - 0.001, 0 ], ...sharp( [ - 0.001, r ], [ 0.0016, r ] ), [ 0.0022, 0.86 * r ], [ 0.0022, 0 ] ] } }, { form: { kind: 'limb', line: Array.from( { length: 25 }, ( _, k ) => { const a = TAU * k / 24; return [ 0.0055, - 0.36 * r + 0.5 * r * Math.cos( a ), 0.5 * r * Math.sin( a ), 0.09 * r ] as const; } ) } }, { form: { kind: 'ball', size: [ 0.012, 0.26 * r, 0.26 * r ] }, at: [ 0.003, 0.14 * r, 0 ] } ] } } };
			pieces.hasp = { by: 'forming', moves: 'lid', at: [ 0, y + 0.42 * r, z + 0.0021 ], of: { ...metal.look, form: { kind: 'sawn', line: [ ...sharp( [ - 0.3 * r, 0.62 * r ], [ - 0.3 * r, - 0.2 * r ] ), ...arc( 0, - 0.2 * r, 0.3 * r, Math.PI, TAU, 8 ), ...sharp( [ 0.3 * r, 0.62 * r ] ) ], thick: 0.0016 } } };

		}

	}
	if ( hung ) Object.assign( pieces, trailing( 'tassel', hung, [ x, feet + 0.4 * body, 0 ], 0.3, 0 ) );
	return {
		pieces, moves: { lid: hinged ? { about: [ 0, feet + body, - z ], way: [ - 1, 0, 0 ], by: 1.75 } : { about: [ 0, 0, 0 ], way: [ 0, 1, 0 ], by: cover + 0.05, slides: true } }, down: [ 0, - 1, 0 ],
		grips: { sides: { from: [ 0, feet + wall / 2, - 0.012 ], to: [ 0, feet + wall / 2, 0.012 ], palm: [ 0, 1, 0 ], between: true }, lid: { from: [ - 0.02, high - 0.2 * cover, z ], to: [ 0.02, high - 0.2 * cover, z ], palm: [ 0, 0, - 1 ], part: 'lid', worn: 0.15 } },
	};

}

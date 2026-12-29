// A drum: staves in a barrel, a skin over each end held by rows of nails, and what carries it: a stand it leans in, or a
// handle it is swung by, with two balls on cords that beat it.
//
// The barrel lies along z, one of its skins looking at whoever is before it.
import { type HeldItem as Item, type Placed, type Point } from '../../../../packages/render/making.ts';
import { silkCord } from '../Looks.ts';
import { type Hung, type Look, type Ornament, type Pieces, type Stuff, FORWARD, TAU, filling, inked, made, put, trailing, twice } from './Kit.ts';

export interface Drum {
	/** of the skins, of its belly, and from skin to skin */
	r: number;
	belly: number;
	deep: number;
	of: Stuff;
	/** round its belly */
	bands?: ReadonlyArray<{ wide: number; times: number; of: readonly Ornament[] }>;
	skin: Stuff;
	/** painted on both skins */
	drawn?: readonly Ornament[];
	nails: { of: Stuff; count: number; r: number };
	rings?: Stuff;
	stand?: { of: Look; high: number };
	handle?: { of: Look; long: number; beads: Stuff; cord: Hung[ 'dye' ]; hung?: Hung };
}

export function drumOf( { r: R, belly, deep, of, bands = [], skin, drawn, nails, rings, stand, handle }: Drum ): Item {

	const h = deep / 2, y = stand ? stand.high : 0, pieces: Pieces = {}, lap = Math.min( 0.13 * deep, 3.4 * nails.r ), thick = 0.06 * R + 0.0015, wall: Point[] = [ - 1, - 0.7, - 0.35, 0, 0.35, 0.7, 1 ].map( ( u ) => [ u * h, belly - ( belly - R ) * u * u ] ), out = ( z: number ) => belly - ( belly - R ) * ( z / h ) ** 2;
	pieces.barrel = { ...made( of, { kind: 'turned', hollow: true, line: [ ...twice( wall[ 0 ] ), ...wall.slice( 1, - 1 ), ...twice( wall[ 6 ] ), ...[ ...wall ].reverse().flatMap( ( [ x, r ], i ): Point[] => i % 6 ? [ [ x, r - thick ] ] : twice( [ x, r - thick ] ) ) ] }, { edge: 1.4, carved: bands.flatMap( ( b ) => put( filling( of, b.of, [ TAU * belly / b.times, b.wide * deep ] ), 'carved', 'round', { times: b.times } ) ) } ), at: [ 0, y, 0 ], turn: FORWARD };
	// ( a skin goes over the rim and is drawn down behind it )
	const t = 0.012 * R + 0.0008, over: Point[] = [ ...twice( [ h - lap, out( h - lap ) - t ], [ h - lap, out( h - lap ) + t ] ), [ h - 0.5 * lap, out( h - 0.5 * lap ) + t ], [ h - 0.4 * t, R + 0.9 * t ], [ h + 0.8 * t, R + 0.2 * t ], ...twice( [ h + t, R - t ] ), [ h + t, 0.5 * R ], [ h + t, 0 ] ];
	pieces.skins = { ...made( skin, { kind: 'joined', of: [ { form: { kind: 'turned', line: [ [ h - t, 0 ], ...twice( [ h - t, R - 2 * t ] ), ...over ] } } ] }, { edge: 0.6 } ), times: [ 1, - 1 ].map( ( s ) => ( { at: [ 0, y, 0 ] as const, turn: [ 0, - s * Math.PI / 2, 0 ] as const } ) ) };
	if ( drawn ) pieces.drawn = { by: 'tracing', of: skin.ink, onto: [ 'skins' ], strokes: inked( skin, filling( skin, drawn, [ 1.3 * R, 1.3 * R ] ) ), times: [ 1, - 1 ].map( ( s ) => ( { at: [ 0, y, s * ( h + 0.04 ) ] as const, turn: [ 0, s > 0 ? 0 : Math.PI, 0 ] as const } ) ) };
	const z = h - 0.55 * lap, at = out( z ) + t;
	pieces.nails = { ...made( nails.of, { kind: 'ball', size: [ 2 * nails.r, 2 * nails.r, 1.3 * nails.r ] }, { net: Math.min( nails.of.look.fine, 0.3 * nails.r ), edge: 0.3 } ), times: [ 1, - 1 ].flatMap( ( s ) => Array.from( { length: nails.count }, ( _, k ) => { const a = TAU * ( k + 0.5 ) / nails.count; return { at: [ at * Math.sin( a ), y + at * Math.cos( a ), s * z ] as const, turn: [ - Math.PI / 2 + 0, 0, - a ] as const }; } ) ) };
	if ( rings ) pieces.rings = { ...made( rings, { kind: 'joined', soft: 0.001, of: [ { form: { kind: 'ball', size: [ 0.13 * R, 0.13 * R, 0.07 * R ] } }, { form: { kind: 'limb', line: Array.from( { length: 17 }, ( _, k ) => { const a = TAU * k / 16; return [ 0.115 * R * Math.sin( a ), - 0.09 * R + 0.115 * R * Math.cos( a ), 0.045 * R, 0.014 * R ]; } ) } } ] } ), times: [ 1, - 1 ].map( ( s ) => ( { at: [ s * ( belly + 0.004 ), y, 0 ] as const, turn: [ 0, s * Math.PI / 2, 0 ] as const } ) ) };
	if ( stand ) {

		// ( two feet across, a post on each with a cloud's head, and a hollow between them that the barrel lies in )
		const w = 0.036 * R + 0.012, foot = 1.15 * h, x = 0.86 * belly, top = y - 0.25 * R, post = ( s: number ): Placed[] => [ { form: { kind: 'limb', line: [ [ s * ( x + 0.12 * R ), w, 0, 1.3 * w ], [ s * ( x + 0.1 * R ), 0.5 * top, 0, w ], [ s * ( x + 0.2 * R ), top, 0, w ], [ s * ( belly + 0.16 * R ), y + 0.1 * R, 0, 0.9 * w ], [ s * ( belly + 0.26 * R ), y + 0.28 * R, 0, 0.8 * w ], [ s * ( belly + 0.38 * R ), y + 0.24 * R, 0, 0.6 * w ], [ s * ( belly + 0.36 * R ), y + 0.13 * R, 0, 0.45 * w ] ] } }, { form: { kind: 'limb', flat: 1.2, line: [ - 1, - 0.6, 0, 0.6, 1 ].map( ( u ) => [ s * ( x + 0.12 * R ), ( Math.abs( u ) > 0.9 ? 0.9 : 1.05 ) * w, u * foot, ( Math.abs( u ) > 0.9 ? 1.05 : 0.95 ) * w ] ) } } ];
		const cradle = ( c: number ): Placed => ( { form: { kind: 'limb', line: [ - 1, - 0.75, - 0.4, 0, 0.4, 0.75, 1 ].map( ( u ) => { const a = u * 1.25; return [ ( out( c ) + w ) * Math.sin( a ), y - ( out( c ) + w ) * Math.cos( a ), c, w ]; } ) } } );
		pieces.stand = made( stand.of, { kind: 'joined', soft: 0.5 * w, of: [ ...post( 1 ), ...post( - 1 ), cradle( 0 ), { form: { kind: 'limb', line: [ - 1, 0, 1 ].map( ( u ) => [ u * ( x + 0.1 * R ), 0.3 * top, 0, 0.8 * w ] ) } } ] }, { room: [ 3 * belly, 2 * y, 2 * foot ], net: 0.12 * w } );

	}
	if ( handle ) {

		const { of: wood, long, beads, cord, hung } = handle, r = 0.0075;
		pieces.handle = { ...made( wood, { kind: 'turned', line: [ [ - belly - long, 0 ], [ - belly - long, 0.7 * r ], [ - belly - 0.95 * long, 1.35 * r ], [ - belly - 0.86 * long, 0.95 * r ], [ - belly - 0.4 * long, 1.15 * r ], ...twice( [ - belly - 0.05, r ], [ - belly - 0.012, 1.7 * r ] ), ...twice( [ - belly + 0.002, 1.5 * r ] ), ...twice( [ belly - 0.002, 0.8 * r ] ), [ belly + 0.012, 1.3 * r ], [ belly + 0.022, 0 ] ] }, { room: [ 2 * ( belly + long ), 0.04, 0.04 ] } ), turn: [ 0, 0, Math.PI / 2 ] };
		const drop = ( s: number ) => [ [ s * ( belly - 0.001 ), 0, 0 ], [ s * ( belly + 0.02 ), - 0.004, 0.002 ], [ s * ( belly + 0.034 ), - 0.035, 0.004 ], [ s * ( belly + 0.03 ), - 0.066, 0.004 ] ] as const;
		pieces.cords = { by: 'laying', of: silkCord( cord, 0.0022 ), line: drop( 1 ), times: [ { at: [ 0, 0, 0 ] }, { at: [ 0, 0, 0 ], turn: [ 0, Math.PI, 0 ] } ] };
		pieces.beads = { ...made( beads, { kind: 'ball', size: [ 0.019, 0.019, 0.019 ] }, { net: 0.0007 } ), times: [ 1, - 1 ].map( ( s ) => ( { at: [ s * ( belly + 0.03 ), - 0.073, s * 0.004 ] as const } ) ) };
		if ( hung ) Object.assign( pieces, trailing( 'tassel', hung, [ 0, - belly - long + 0.001, 0 ], - Math.PI / 2 + 0.2, - h ) );

	}
	// ( one that stands is taken by a post, one without a stand by its barrel )
	const low = y - 0.25 * R, side = stand ? 0.86 * belly + 0.1 * R : belly - 0.5 * thick;
	return { pieces, down: handle ? [ 0, 0, - 1 ] : stand ? [ 0, - 1, 0 ] : [ 0, 0, - 1 ], grips: { hand: handle ? { from: [ 0, - belly - 0.3 * handle.long, 0 ], to: [ 0, - belly - 0.85 * handle.long, 0 ], palm: [ 0, 0, 1 ], worn: 0.2 } : { from: [ side, 0.55 * low, 0 ], to: [ side, 0.55 * low + 0.02, 0 ], palm: [ - 1, 0, 0 ], pinched: true } } };

}

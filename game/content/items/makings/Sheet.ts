// What is thin and lies flat or is rolled up: slips of paper with a spell on them, a seal that closes a door, a chart of
// a formation, a painting on its rollers, the skin of a beast with a map on it.
//
// A sheet is laid along a line, so one that curls, one that lies over another and one that goes round a roller are the
// same sheet. What stands on it is a list, from its head down, of what a brush or a stamp left there.
import { type HeldItem as Item, type DrawnRound as Round, type DrawnStroke as Stroke, type MadeVec as Vec, type Point, type ThinSheet, type Traced, charmOf, laid, roundOf, sealOf } from '../../../../packages/render/making.ts';
import { box, sharp } from '../../buildings/Making.ts';
import { FLAT, silkCord } from '../Looks.ts';
import { type Hung, type Ornament, type Pieces, type Stuff, TAU, filling, inked, put } from './Kit.ts';

/** What is on it, its middle at shares of the sheet's width and height from the middle, its size as shares of them. */
export interface Mark { as: 'charm' | 'stamp' | 'figure' | Ornament; at?: Point; size: Point; ink: Traced; /** the number of its first sign */ number?: number; /** rings, for a figure, radii as shares of half its width */ rings?: readonly Round[] }
export interface Sheets {
	paper: ThinSheet;
	size: Point;
	marks: readonly Mark[];
	/** how many lie one over another, each turned a little further about their foot, radians; their numbers go on */
	count?: number;
	fan?: number;
	/** how far its end curls up, metres */
	curls?: number;
	clasp?: Stuff;
	/** rollers at its head and its foot, so thick, and how much of the sheet is still on the lower one, metres; the cloth it is mounted on stands out all round it */
	rolled?: { stuff: Stuff; caps: Stuff; r: number; left?: number; mount?: { of: ThinSheet; wide: number } };
	/** rolled up altogether and tied */
	shut?: Hung;
}

/** The stamp of the one who wrote it: four signs in a frame. */
const stamped = ( number: number, s: number ): Stroke[] => [ { ...FLAT, line: ( [ [ - 1, - 1 ], [ 1, - 0.98 ], [ 0.99, 1 ], [ - 1, 0.97 ], [ - 1, - 1 ] ] as const ).map( ( [ x, y ] ): Point => [ s * x, s * y ] ), straight: true, wide: 0.066 * s }, ...[ [ 1, 1 ], [ 1, - 1 ], [ - 1, 1 ], [ - 1, - 1 ] ].flatMap( ( [ x, y ], k ) => laid( sealOf( number + k, { size: [ 0.8 * s, 0.84 * s ], wide: 0.043 * s, look: FLAT } ), { at: [ x * 0.46 * s, y * 0.46 * s ] } ) ) ];

function markOf( { as, size: [ w, h ], number = 1, rings = [] }: Mark, [ wide, high ]: Point, k: number, ink: Traced ): Stroke[] {

	const box_: Point = [ w * wide, h * high ], s = box_[ 0 ] / 2, own: Stuff = { look: undefined as never, up: 0.0001, line: Math.max( 0.00022, 0.02 * box_[ 1 ] ), ink };
	if ( as === 'charm' ) return charmOf( number + 7 * k, { size: box_, weight: 0.025 * box_[ 0 ], look: FLAT } );
	if ( as === 'stamp' ) return stamped( number, s );
	if ( as === 'figure' ) return roundOf( rings.map( ( n ) => ( { ...n, from: n.from * s, to: n.to * s, wide: n.wide * s, r: n.r && n.r * s } ) ), FLAT );
	const n = typeof as === 'string' ? { as } : as;
	return inked( own, filling( own, [ { first: number + 50 * k, ...n } ], box_ ) );

}

export function sheetsOf( { paper, size: [ wide, high ], marks, count = 1, fan = 0.2, curls = 0.012, clasp, rolled, shut }: Sheets ): Item {

	if ( rolled ) return scrollOf( { paper, size: [ wide, high ], marks, rolled, shut } );
	const foot = - high / 2 + 0.012, thick = Math.max( 0.0003, paper.thick ), pieces: Pieces = {}, lean = ( k: number ) => count > 1 ? fan * ( 1 - 2 * k / ( count - 1 ) ) : 0;
	for ( let k = 0; k < count; k ++ ) {

		pieces[ `sheet${ k }` ] = { by: 'laying', of: { ...paper, thick, wide, along: 0.006 }, out: [ 0, 0, 1 ], line: Array.from( { length: 9 }, ( _, i ): Vec => { const f = i / 8; return [ 0, high * ( f - 0.5 ) - foot, curls * f * f * ( 0.6 + 0.4 * k ) ]; } ), at: [ 0, foot, 2 * thick * k ], turn: [ 0, 0, lean( k ) ] };
		marks.forEach( ( m, i ) => { pieces[ `mark${ k }.${ i }` ] = { by: 'tracing', of: m.ink, on: `sheet${ k }`, strokes: laid( markOf( m, [ wide, high ], k, m.ink ), { at: [ ( m.at?.[ 0 ] ?? 0 ) * wide, ( m.at?.[ 1 ] ?? 0 ) * high ] } ) }; } );

	}
	// ( a bar slit along its underside, that they are pushed into )
	if ( clasp ) { const w = 1.16 * wide, z = thick * count; pieces.clasp = { by: 'forming', at: [ 0, foot - 0.002, z ], of: { ...clasp.look, edge: 0.0009, form: { kind: 'joined', of: [ { form: { kind: 'box', size: [ w, 0.0125, 0.0058 + 2 * z ] }, carved: put( filling( clasp, [ 'hooks' ], [ 0.9 * w, 0.0088 ] ), 'carved', 'front' ) }, box( [ 1.2 * w, 0.02, 2.2 * z + 0.0012 ], [ 0, 0.0055, 0 ], true ) ] } } }; }
	return { pieces, down: [ 0, 0, - 1 ], grips: { fingers: { from: [ - 0.3 * wide, foot - 0.006, clasp ? 0.0008 : 0 ], to: [ 0.3 * wide, foot - 0.006, clasp ? 0.0008 : 0 ], palm: [ 0, 0, - 1 ], pinched: ! clasp } } };

}

/** One on two rollers: it lies open between them, its rolls on the table, or is rolled up and tied. */
function scrollOf( { paper, size: [ wide, high ], marks, rolled, shut }: Pick<Sheets, 'paper' | 'size' | 'marks' | 'shut'> & { rolled: NonNullable<Sheets[ 'rolled' ]> } ): Item {

	const { stuff, caps, r, left = 0, mount } = rolled, border = mount?.wide ?? 0, W = wide + 2 * border, whole = high + 2 * border, thick = Math.max( 0.0004, paper.thick ), pieces: Pieces = {};
	/** round a roller: from the table up its far side and on, turn on turn. `s`: which of the two */
	const coil = ( y: number, s: 1 | - 1, long: number ): Array<{ p: Vec; out: Vec }> => { const pack = 1.5 * thick, turns = long / ( TAU * ( r + pack ) ), R = r + pack * Math.max( 1, turns ), n = Math.max( 10, Math.round( 26 * turns ) ); return Array.from( { length: n + 1 }, ( _, i ) => { const a = TAU * turns * i / n, q = R - pack * turns * i / n; return { p: [ 0, y + s * q * Math.sin( a ), R - q * Math.cos( a ) ] as Vec, out: [ 0, - s * Math.sin( a ), Math.cos( a ) ] as Vec }; } ); };
	const around = shut ? whole : left + TAU * r * 1.1, open = shut ? 0 : whole - left, foot = coil( - open / 2, - 1, around ), head = shut ? [] : coil( open / 2, 1, TAU * r * 1.1 );
	const flat = shut ? [] : Array.from( { length: 40 }, ( _, i ) => ( { p: [ 0, ( ( i + 1 ) / 41 - 0.5 ) * open, 0 ] as Vec, out: [ 0, 0, 1 ] as Vec } ) ), run = [ ...[ ...foot ].reverse(), ...flat, ...head ];
	// ( the way its face looks is told at even steps along it )
	const at = [ 0 ]; run.forEach( ( q, i ) => { if ( i ) at.push( at[ i - 1 ] + Math.hypot( q.p[ 1 ] - run[ i - 1 ].p[ 1 ], q.p[ 2 ] - run[ i - 1 ].p[ 2 ] ) ); } );
	const total = at[ at.length - 1 ], N = Math.ceil( total / 0.0025 ), even = Array.from( { length: N + 1 }, ( _, k ) => { const d = total * k / N; let i = 1; while ( i < at.length - 1 && at[ i ] < d ) i ++; const t = ( d - at[ i - 1 ] ) / ( at[ i ] - at[ i - 1 ] || 1 ), mix = ( e: 'p' | 'out' ) => [ 0, 1, 2 ].map( ( c ) => run[ i - 1 ][ e ][ c ] * ( 1 - t ) + run[ i ][ e ][ c ] * t ) as Vec; return { p: mix( 'p' ), out: mix( 'out' ) }; } );
	pieces.mount = { by: 'laying', smooth: false, of: { ...( mount?.of ?? paper ), thick, wide: W, along: 0.003 }, line: even.map( ( q ) => q.p ), out: even.map( ( q ) => q.out ) };
	if ( ! shut ) {

		// ( so far up it lies, from the very foot of the mount: what is below `left` is on the roller )
		const lies = ( v: number ) => v - left - open / 2, from = lies( Math.max( left, border ) ), to = lies( border + high );
		pieces.sheet = { by: 'laying', of: { ...paper, thick, wide, along: 0.006 }, out: [ 0, 0, 1 ], line: Array.from( { length: 21 }, ( _, i ): Vec => [ 0, from + ( to - from ) * i / 20, thick ] ) };
		marks.forEach( ( m, i ) => { pieces[ `mark${ i }` ] = { by: 'tracing', of: m.ink, on: 'sheet', strokes: laid( markOf( m, [ wide, high ], 0, m.ink ), { at: [ ( m.at?.[ 0 ] ?? 0 ) * wide, lies( border + high * ( 0.5 + ( m.at?.[ 1 ] ?? 0 ) ) ) - ( from + to ) / 2 ] } ) }; } );

	}
	const heavy = r + 1.5 * thick * Math.max( 1, around / TAU / r ), rods = shut ? [ [ 0, heavy ] as Point ] : [ [ - open / 2, heavy ] as Point, [ open / 2, r + 1.7 * thick ] as Point ], rod = ( [ y, z ]: Point ) => ( { at: [ 0, y, z ] as Vec } );
	pieces.rods = { by: 'forming', times: rods.map( rod ), of: { ...stuff.look, form: { kind: 'turned', line: [ [ - W / 2 - 0.016, 0 ], ...sharp( [ - W / 2 - 0.016, 0.72 * r ], [ W / 2 + 0.016, 0.72 * r ] ), [ W / 2 + 0.016, 0 ] ] } } };
	const knob = ( s: number ): Point[] => { const l: Point[] = [ [ 0, 0 ], ...sharp( [ 0, 0.8 * r ] ), [ 0.35 * r, 1.05 * r ], [ 0.7 * r, 0.86 * r ], [ 1.1 * r, 1.12 * r ], [ 1.8 * r, 1.22 * r ], [ 2.4 * r, 0.86 * r ], [ 2.7 * r, 0 ] ].map( ( [ x, q ] ) => [ s * ( W / 2 + 0.013 + ( x as number ) ), q ] as Point ); return s > 0 ? l : l.reverse(); };
	pieces.knobs = { by: 'forming', times: rods.map( rod ), of: { ...caps.look, form: { kind: 'joined', of: [ { form: { kind: 'turned', line: knob( 1 ) } }, { form: { kind: 'turned', line: knob( - 1 ) } } ] } } };
	// ( the roll's own edge is a step, so its tie goes round it in rings and not over that )
	if ( shut ) { const q = heavy + 0.0012; pieces.tie = { by: 'laying', closed: true, of: silkCord( shut.dye, 0.0022 ), line: Array.from( { length: 24 }, ( _, k ): Vec => [ 0, q * Math.cos( TAU * k / 24 ), heavy + q * Math.sin( TAU * k / 24 ) ] ), times: [ - 1, 0, 1 ].map( ( k ) => ( { at: [ 0.0022 * k, 0, 0 ] as Vec } ) ) }; }
	return { pieces, down: [ 0, 0, - 1 ], grips: { rod: { from: [ - 0.03, - open / 2, heavy ], to: [ 0.03, - open / 2, heavy ], palm: [ 0, 1, 0 ], worn: 0.1 } } };

}

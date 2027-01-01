// What is all one small thing again and again: a chain, a net, a coil of rope, a string of beads, a cushion of straw
// plaited round and round.
//
// A chain and a coil are told by the line they lie in when they are put down, a net by the bell it hangs in.
import { type Colour, type HeldItem as Item, type LaidRope, type MadeVec as Vec, type Placed, type Point, turnTo } from '../../../../packages/render/making.ts';
import { silkCord, tassel } from '../Looks.ts';
import { type Hung, type Ornament, type Pieces, type Stuff, TAU, filling, made, put, trailing, twice } from './Kit.ts';

/** From within outward, `turns` times round and then straight on for `out`: where something long lies on a table. */
export const spiral = ( from: number, to: number, turns: number, out = 0, z = 0 ): Vec[] => { const n = Math.ceil( 28 * turns ), end = TAU * turns, line = Array.from( { length: n + 1 }, ( _, k ): Vec => { const u = k / n, a = u * end, r = from + ( to - from ) * u; return [ r * Math.cos( a ), r * Math.sin( a ), z ]; } ), last = line[ n ], w: Vec = [ - Math.sin( end ), Math.cos( end ), 0 ]; return out ? [ ...line, ...[ 0.25, 0.5, 0.75, 1 ].map( ( t ): Vec => [ last[ 0 ] + w[ 0 ] * out * t, last[ 1 ] + w[ 1 ] * out * t, z ] ) ] : line; };
/** Places evenly along a line, each with the way on from there. */
function along( line: readonly Vec[], step: number ): Array<{ at: Vec; way: Vec }> {

	const run = [ 0 ];
	for ( let i = 1; i < line.length; i ++ ) run.push( run[ i - 1 ] + Math.hypot( ...[ 0, 1, 2 ].map( ( k ) => line[ i ][ k ] - line[ i - 1 ][ k ] ) ) );
	const n = Math.max( 1, Math.round( run[ run.length - 1 ] / step ) );
	return Array.from( { length: n + 1 }, ( _, q ) => { const s = run[ run.length - 1 ] * q / n, i = Math.min( line.length - 1, Math.max( 1, run.findIndex( ( r ) => r >= s ) ) ), u = ( s - run[ i - 1 ] ) / ( run[ i ] - run[ i - 1 ] ), d = [ 0, 1, 2 ].map( ( k ) => line[ i ][ k ] - line[ i - 1 ][ k ] ), l = Math.hypot( ...d ); return { at: [ 0, 1, 2 ].map( ( k ) => line[ i - 1 ][ k ] + d[ k ] * u ) as Vec, way: d.map( ( v ) => v / l ) as Vec }; } );

}

/** What a chain ends in: something keen to throw, a hook, a cuff for a wrist, a ring. */
export type End = { as: 'dart' | 'hook' | 'cuff' | 'ring'; of: Stuff; size: number };
export interface Chain { of: Stuff; /** a link: how long, how broad, and how thick its wire */ link: readonly [ number, number, number ]; line: readonly Vec[]; ends: readonly [ End, End ] }
export function chained( { of, link: [ long, wide, thick ], line, ends }: Chain ): Item {

	const t = thick / 2, r = wide / 2 - t, h = long / 2 - wide / 2, bow = ( from: number ) => Array.from( { length: 7 }, ( _, k ) => from + Math.PI * k / 6 ), ring = [ ...bow( - Math.PI / 2 ).map( ( a ) => [ h + r * Math.cos( a ), r * Math.sin( a ), 0, t ] as const ), ...bow( Math.PI / 2 ).map( ( a ) => [ - h + r * Math.cos( a ), r * Math.sin( a ), 0, t ] as const ) ];
	const lift = 0.7 * wide / 2, places = along( line, long - 2.25 * thick ), pieces: Pieces = {
		links: { ...made( of, { kind: 'limb', line: [ ...ring, ring[ 0 ] ] }, { net: 0.16 * thick, edge: 0.3 } ), times: places.slice( 1, - 1 ).map( ( { at, way }, k ) => { const s = k % 2 ? 1 : - 1, c = Math.SQRT1_2; return { at: [ at[ 0 ], at[ 1 ], at[ 2 ] + lift ] as const, turn: turnTo( way, [ - way[ 1 ] * c, way[ 0 ] * c, s * c ] ) }; } ) },
	};
	ends.forEach( ( { as, of: stuff, size: S }, e ) => {

		const { at, way } = places[ e ? places.length - 1 : 0 ], x = e ? way : way.map( ( v ) => - v ) as Vec, eye = ( R: number, w: number, from = 0 ): Placed => ( { form: { kind: 'limb', line: Array.from( { length: 17 }, ( _, k ) => { const a = TAU * k / 16; return [ from + R * Math.cos( a ), R * Math.sin( a ), 0, w ] as const; } ) } } ), w = 0.55 * thick, R = 0.55 * wide;
		const forms: Placed[] = as === 'ring' ? [ eye( S, 0.8 * thick, S - 0.5 * thick ) ] : as === 'cuff' ? [ eye( R, w ), { form: { kind: 'joined', of: [ { form: { kind: 'turned', hollow: true, line: twice( [ - 0.45 * S, 0.92 * S ], [ - 0.45 * S, S ], [ - 0.3 * S, 1.04 * S ], [ 0.3 * S, 1.04 * S ], [ 0.45 * S, S ], [ 0.45 * S, 0.92 * S ] ) }, turn: [ 0, Math.PI / 2, 0 ] } ] }, at: [ R + 1.05 * S, 0, 0.45 * S - lift ] } ]
			: as === 'hook' ? [ eye( R, w ), { form: { kind: 'limb', line: [ [ R, 0, 0, w ], [ 0.45 * S, 0, 0, 1.25 * w ], [ 0.86 * S, 0.1 * S, 0, 1.2 * w ], [ S, 0.36 * S, 0, w ], [ 0.82 * S, 0.58 * S, 0, 0.8 * w ], [ 0.56 * S, 0.5 * S, 0, 0.1 * w ] ] } } ]
				: [ eye( R, w ), { form: { kind: 'lofted', side: [ 0, - 1, 0 ], square: 1.15, ends: [ 'round', 'round' ], line: [ [ R, 0, 0, w, w ], [ R + 0.12 * S, 0, 0, 0.9 * w, 0.9 * w ], [ R + 0.24 * S, 0, 0, 0.16 * S, 0.055 * S ], [ R + 0.4 * S, 0, 0, 0.15 * S, 0.06 * S ], [ R + S, 0, 0, 0.004 * S, 0.004 * S ] ] } } ];
		pieces[ `end${ e }` ] = { ...made( stuff, { kind: 'joined', soft: 0.3 * thick, of: forms }, { edge: 0.5 } ), at: [ at[ 0 ], at[ 1 ], at[ 2 ] + lift ], turn: turnTo( x, [ - x[ 1 ], x[ 0 ], 0 ] ) };

	} );
	const first = places[ 0 ].at, w = places[ 0 ].way;
	return { pieces, down: [ 0, 0, - 1 ], grips: { hand: { from: [ first[ 0 ], first[ 1 ], lift ], to: [ first[ 0 ] + 0.02 * w[ 0 ], first[ 1 ] + 0.02 * w[ 1 ], lift ], palm: [ 0, 0, 1 ], pinched: true } } };

}

/** A net as it hangs from a hand: cords that go down from a ring in two families, one winding this way and one that, a knot where two meet, weights along its hem. */
export interface Net { dye: Colour; cord: number; count: number; /** heights and radii from the ring down */ bell: readonly Point[]; /** how far round a cord goes on its way, turns */ winds: number; ring: Stuff; weights: { of: Stuff; r: number } }
export function netted( { dye, cord, count, bell, winds: about, ring, weights }: Net ): Item {

	// ( so far round that the two families meet at the hem too )
	const winds = Math.round( 2 * about * count ) / 2 / count;
	const at = ( u: number ): Point => { const s = u * ( bell.length - 1 ), i = Math.min( bell.length - 2, Math.floor( s ) ), f = s - i, q = ( k: number ) => bell[ Math.max( 0, Math.min( bell.length - 1, k ) ) ], [ a, b, c, d ] = [ q( i - 1 ), q( i ), q( i + 1 ), q( i + 2 ) ], e = ( k: 0 | 1 ) => 0.5 * ( 2 * b[ k ] + ( c[ k ] - a[ k ] ) * f + ( 2 * a[ k ] - 5 * b[ k ] + 4 * c[ k ] - d[ k ] ) * f * f + ( 3 * b[ k ] - a[ k ] - 3 * c[ k ] + d[ k ] ) * f ** 3 ); return [ e( 0 ), e( 1 ) ]; };
	const place = ( u: number, a: number, off = 0 ): Vec => { const [ y, r ] = at( u ); return [ ( r + off ) * Math.sin( a ), y, ( r + off ) * Math.cos( a ) ]; }, N = 48, way = ( s: 1 | - 1 ) => Array.from( { length: N + 1 }, ( _, k ) => place( k / N, s * TAU * winds * k / N, 0.3 * s * cord ) ), rows = 2 * winds * count, times = Array.from( { length: count }, ( _, k ) => ( { at: [ 0, 0, 0 ] as const, turn: [ 0, TAU * k / count, 0 ] as const } ) );
	const pieces: Pieces = {
		left: { by: 'laying', of: silkCord( dye, cord ), line: way( 1 ), times }, right: { by: 'laying', of: silkCord( dye, cord ), line: way( - 1 ), times },
		knots: { ...made( { ...ring, look: silkLook( dye ) }, { kind: 'ball', size: [ 2.3 * cord, 2.3 * cord, 2.1 * cord ] }, { net: 0.35 * cord, edge: 0.2 } ), times: Array.from( { length: Math.floor( rows ) }, ( _, j ) => j + 1 ).filter( ( j ) => j < rows - 0.2 ).flatMap( ( j ) => Array.from( { length: count }, ( _, k ) => ( { at: place( j / rows, TAU * ( k + j / 2 ) / count ), turn: [ 0, 0, 0 ] as const } ) ) ) },
		ring: { ...made( ring, { kind: 'joined', of: [ { form: { kind: 'turned', hollow: true, line: Array.from( { length: 12 }, ( _, k ): Point => { const a = TAU * k / 12; return [ 1.6 * cord * Math.cos( a ), bell[ 0 ][ 1 ] + 1.6 * cord * Math.sin( a ) ]; } ) }, turn: [ 0, 0, Math.PI / 2 ] } ] } ), at: [ 0, bell[ 0 ][ 0 ], 0 ] },
		weights: { ...made( weights.of, { kind: 'turned', line: [ [ - 1.5 * weights.r, 0 ], [ - 1.35 * weights.r, 0.6 * weights.r ], [ - 0.6 * weights.r, weights.r ], [ 0.3 * weights.r, 0.8 * weights.r ], [ 1.3 * weights.r, 0.32 * weights.r ], ...twice( [ 1.5 * weights.r, 0.36 * weights.r ] ), [ 1.5 * weights.r, 0 ] ] } ), times: Array.from( { length: count }, ( _, k ) => { const p = place( 1, TAU * ( k / count + winds ) ); return { at: [ p[ 0 ], p[ 1 ] - 1.1 * weights.r, p[ 2 ] ] as const, turn: [ 0, 0, Math.PI / 2 ] as const }; } ) },
	};
	return { pieces, down: [ 0, - 1, 0 ], grips: { hand: { from: [ - 0.02, bell[ 0 ][ 0 ], bell[ 0 ][ 1 ] ], to: [ 0.02, bell[ 0 ][ 0 ], bell[ 0 ][ 1 ] ], palm: [ 0, - 1, 0 ], pinched: true } } };

}
const silkLook = ( dye: Colour ): Stuff[ 'look' ] => ( { surface: 'dyedSilk', edge: 0.0003, wears: 0, fine: 0.0008, face: {}, torn: {}, marks: [], fresh: { colour: dye, share: 0 }, skin: { beds: [ dye ], band: 40, differ: 0, drift: [ 0.1, 0.04 ], mottle: [], grime: { colour: [ 0.3 * dye[ 0 ], 0.3 * dye[ 1 ], 0.3 * dye[ 2 ] ], most: 0.4, from: 0.2 }, edge: 0, top: 0, coats: [], roughness: [ 0.62, 0.1 ] } } );

/** A rope laid in rings on each other, its two ends capped and tasselled. */
export interface Coil { rope: LaidRope; radius: number; rounds: number; caps: Stuff; hung: Hung }
export function coiledRope( { rope, radius: R, rounds, caps, hung }: Coil ): Item {

	const d = rope.thick, n = 30 * rounds, wide = Math.ceil( Math.sqrt( rounds ) ), high = 0.86 * d, line: Vec[] = Array.from( { length: n + 1 }, ( _, k ) => { const u = k / n * rounds, i = Math.min( rounds - 1, Math.floor( u ) ), f = u - i, slot = ( j: number ): Point => { const layer = Math.floor( j / wide ), q = j % wide; return [ ( layer % 2 ? wide - 1 - q : q ) * d + ( layer % 2 ? 0.5 * d : 0 ), layer * high ]; }, a = slot( i ), b = slot( Math.min( rounds - 1, i + 1 ) ), s = Math.max( 0, ( f - 0.8 ) / 0.2 ), e = s * s * ( 3 - 2 * s ), r = R + a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * e, t = TAU * u; return [ r * Math.cos( t ), 0.94 * r * Math.sin( t ), d / 2 + a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * e ]; } );
	const run = ( from: Vec, way: number, bend: number, long: number, z: number ): Vec[] => { let a = way, [ x, y ] = from; return Array.from( { length: 9 }, ( _, k ): Vec => { a += bend / 9; x += Math.cos( a ) * long / 9; y += Math.sin( a ) * long / 9; const u = ( k + 1 ) / 9; return [ x, y, from[ 2 ] + ( z - from[ 2 ] ) * Math.min( 1, 1.8 * u ) ]; } ); };
	const last = line[ n ], head = run( [ line[ 0 ][ 0 ], line[ 0 ][ 1 ], line[ 0 ][ 2 ] ], - Math.PI / 2, 1.0, 0.55 * R, d / 2 ), tail = run( [ last[ 0 ] + 0.0, last[ 1 ], last[ 2 ] ], Math.PI / 2, - 1.1, 1.5 * R, d / 2 ), all = [ ...[ ...head ].reverse(), ...line, ...tail ], pieces: Pieces = { rope: { by: 'laying', of: rope, line: all } };
	[ all, [ ...all ].reverse() ].forEach( ( l, e ) => {

		const a = l[ l.length - 1 ], b = l[ l.length - 2 ], q = Math.hypot( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ] ), w: Vec = [ ( a[ 0 ] - b[ 0 ] ) / q, ( a[ 1 ] - b[ 1 ] ) / q, 0 ], L = 2.6 * d, on = ( t: number, z = d / 2 ): Vec => [ a[ 0 ] + w[ 0 ] * t, a[ 1 ] + w[ 1 ] * t, z ], T = hung.long ?? 0.08;
		pieces[ `cap${ e }` ] = { ...made( caps, { kind: 'turned', line: [ [ - 0.5 * L, 0 ], ...twice( [ - 0.5 * L, 0.52 * d ], [ - 0.5 * L, 0.66 * d ] ), [ - 0.38 * L, 0.7 * d ], [ - 0.3 * L, 0.6 * d ], [ 0.1 * L, 0.6 * d ], [ 0.2 * L, 0.72 * d ], [ 0.34 * L, 0.6 * d ], [ 0.5 * L, 0.24 * d ], [ 0.52 * L, 0 ] ] } ), at: on( 0 ), turn: turnTo( w, [ - w[ 1 ], w[ 0 ], 0 ] ) };
		Object.assign( pieces, tassel( `tassel${ e }`, { dye: hung.dye, thick: 0.0016, wide: 0.005 + 0.03 * T, cord: [ on( 0.4 * L ), on( 0.5 * L + 0.08 * T, 0.01 ), on( 0.5 * L + 0.2 * T, 0.008 ) ], ends: [ on( 0.5 * L + 0.55 * T, 0.0075 ), on( 0.5 * L + T, 0.005 ) ] } ) );

	} );
	return { pieces, down: [ 0, 0, - 1 ], grips: { hand: { from: [ R + 0.3 * wide * d, - 0.03, 0.4 * d * rounds / wide ], to: [ R + 0.3 * wide * d, 0.03, 0.4 * d * rounds / wide ], palm: [ 0, 0, 1 ], pinched: true } } };

}
/** A cushion: a plait of straw laid round from its middle outward, one such round on the other. */
export function plaited( { rope, radius, layers }: { rope: LaidRope; radius: number; layers: number } ): Item {

	const d = rope.thick, line = spiral( 0.55 * d, radius - d / 2, ( radius - d ) / ( 0.93 * d ), 0, 0 );
	return { pieces: { plait: { by: 'laying', of: rope, line, times: Array.from( { length: layers }, ( _, k ) => ( { at: [ 0, 0, ( k + 0.5 ) * 0.84 * d ] as const, turn: [ 0, 0, 2.2 * k ] as const } ) ) } }, down: [ 0, 0, - 1 ], grips: { hand: { from: [ radius - d / 2, - 0.03, 0.42 * d * layers ], to: [ radius - d / 2, 0.03, 0.42 * d * layers ], palm: [ - 1, 0, 0 ], pinched: true } } };

}

/** Beads on a cord that is tied in a ring: a string to count by, to throw, to wear. */
export interface Beads { of: Stuff; r: number; count: number; carved?: readonly Ornament[]; /** larger ones between them, every so many, and the one it is tied under */ marks?: { of: Stuff; every: number; r: number }; head: { of: Stuff; r: number }; cord: Colour; hung: Hung }
export function beaded( { of, r, count, carved = [], marks, head, cord, hung }: Beads ): Item {

	// ( they lie as a string does that was put down: not quite round )
	const sizes = Array.from( { length: count }, ( _, k ) => marks && k % marks.every === marks.every - 1 ? marks.r : r ), whole = sizes.reduce( ( s, v ) => s + 2.04 * v, 2.04 * head.r ), R = whole / TAU / 0.985, place = ( a: number ): Point => { const q = R * ( 1 + 0.06 * Math.sin( 2 * a + 0.6 ) + 0.03 * Math.sin( 3 * a ) ); return [ q * Math.sin( a ), - q * Math.cos( a ) ]; }, way = ( a: number ) => { const [ p, q ] = [ place( a - 0.01 ), place( a + 0.01 ) ]; return Math.atan2( q[ 1 ] - p[ 1 ], q[ 0 ] - p[ 0 ] ); };
	let run = 1.02 * head.r;
	const at = sizes.map( ( s ) => { run += 1.02 * s; const a = TAU * run / whole; run += 1.02 * s; return { a, s }; } ), bead = ( stuff: Stuff, w: number ) => made( stuff, { kind: 'joined', of: [ { form: { kind: 'turned', smooth: true, line: [ [ - 0.97 * w, 0 ], [ - 0.9 * w, 0.42 * w ], [ - 0.5 * w, 0.88 * w ], [ 0, w ], [ 0.5 * w, 0.88 * w ], [ 0.9 * w, 0.42 * w ], [ 0.97 * w, 0 ] ] }, carved: put( filling( stuff, carved, [ TAU * w / 3, 1.1 * w ] ), 'carved', 'round', { times: 3 } ) } ] }, { net: 0.05 * w, edge: 0.5 } );
	const lie = ( { a, s }: { a: number; s: number }, k: number ) => { const [ x, y ] = place( a ); return { at: [ x, y, s ] as const, turn: [ 0.9 * k, 0, way( a ) ] as const }; }, plain = at.filter( ( n ) => n.s === r ), large = at.filter( ( n ) => n.s !== r ), foot = place( 0 );
	return {
		pieces: {
			beads: { ...bead( of, r ), times: plain.map( lie ) }, ...marks && large.length && { marks: { ...bead( marks.of, marks.r ), times: large.map( lie ) } }, head: { ...bead( head.of, head.r ), times: [ lie( { a: 0, s: head.r }, 0 ) ] },
			cord: { by: 'laying', of: silkCord( cord, 0.0016 ), closed: true, line: at.concat( { a: 0, s: head.r } ).map( ( { a, s } ) => [ ...place( a ), s ] as Vec ) }, ...trailing( 'tassel', hung, [ foot[ 0 ], foot[ 1 ] - 0.9 * head.r, head.r ], - Math.PI / 2 + 0.25, 0 ),
		}, down: [ 0, 0, - 1 ], grips: { hand: { from: [ foot[ 0 ] - 0.4 * head.r, foot[ 1 ], head.r ], to: [ foot[ 0 ] + 0.4 * head.r, foot[ 1 ], head.r ], palm: [ 0, 1, 0 ], pinched: true } },
	};

}

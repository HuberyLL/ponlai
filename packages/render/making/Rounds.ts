// A figure drawn in rings with a ruler and a pair of compasses: the face of a compass, the floor of a place where
// something is called, the lid of a box. From its middle outward it is a list of bands, and every band says what
// goes round in it and how often: lines, ticks, signs of a script, the eight threefold signs of the changes, stars of
// so many points, petals, waves, small rounds with a socket in each where a stone is set.
//
// Every band is the same sector again and again. So a floor eight metres across need not be cut as one: it is laid of
// slabs, as many alike in a ring as its band has sectors, and each slab has its part of the drawing ( `sectorOf` ).
// What fits in a hand is drawn whole ( `roundOf` ).
import { type Point, type Stroke, laid } from './Drawing.ts';
import { arc, disc } from './Motifs.ts';
import { type Hand, signOf } from './Script.ts';

type Look = Omit<Stroke, 'line' | 'wide' | 'filled' | 'straight'>;

export interface Round {
	/** from this radius to that one, metres */
	from: number;
	to: number;
	/** how often it goes round */
	count: number;
	/** `lines`: rings, spread evenly from `from` to `to`; `ticks`: short spokes, every so many of them long; `signs`: one of the script in each; `changes`: three bars, whole or parted, by the number of the sector; `star`: straight lines from each point to the one `skip` further on; `petals`; `waves`; `sockets`: a round for a stone, with a rim; `spokes` */
	as: 'lines' | 'ticks' | 'signs' | 'changes' | 'star' | 'petals' | 'waves' | 'sockets' | 'spokes';
	/** half the width of its lines, metres */
	wide: number;
	rings?: number;
	skip?: number;
	hand?: Hand;
	/** the number of its first sign, or of what it begins with */
	first?: number;
	/** turned by this share of one sector */
	shift?: number;
	/** the radius of a socket */
	r?: number;
}

/** The eight as they were ordered round the middle, one after another from the top: which of the three bars, from the middle outward, are whole. */
const CHANGES = [ 7, 3, 5, 1, 0, 4, 2, 6 ];

/** What one band has in one of its sectors, which lies with its middle on the way up ( toward y ). `most`: how far round at most, radians, a line runs in one piece. */
export function sectorOf( n: Round, sector: number, look: Look ): Stroke[] {

	const { from, to, count, as, wide, rings = 1, skip = 2, hand = 'chisel', first = 0, r = 0.3 * ( n.to - n.from ) } = n, a = Math.PI / count, up = Math.PI / 2, deep = to - from, mid = ( from + to ) / 2;
	const polar = ( q: number, w: number ): Point => [ q * Math.cos( up + w ), q * Math.sin( up + w ) ], bow = ( q: number, u: number, v: number ): Stroke => ( { ...look, line: arc( 0, 0, q, up + u, up + v, Math.max( 3, Math.ceil( Math.abs( v - u ) / 0.12 ) ) ), wide } );
	switch ( as ) {

		case 'lines': return Array.from( { length: rings }, ( _, k ) => bow( rings === 1 ? mid : from + deep * k / ( rings - 1 ), - a, a ) );
		case 'spokes': return [ { ...look, line: [ polar( from, 0 ), polar( to, 0 ) ], straight: true, wide } ];
		case 'ticks': return [ { ...look, line: [ polar( from, 0 ), polar( sector % skip === 0 ? to : from + 0.55 * deep, 0 ) ], straight: true, wide } ];
		case 'signs': { const tall = 0.86 * deep, broad = Math.min( 0.86 * deep, 1.72 * a * mid * 0.9 ); return laid( signOf( first + sector, { size: [ broad, tall ], hand, lines: [ Math.max( 3, Math.min( 7, Math.round( broad / wide / 4 ) ) ), Math.max( 5, Math.min( 9, Math.round( tall / wide / 4 ) ) ) ], look } ), { at: [ 0, mid ] } ); }
		case 'changes': {

			const bits = CHANGES[ ( first + sector ) % 8 ], open = 0.62 * a, gap = 0.16 * open;
			return [ 0, 1, 2 ].flatMap( ( k ) => { const q = from + deep * ( k + 0.5 ) / 3; return bits >> k & 1 ? [ bow( q, - open, open ) ] : [ bow( q, - open, - gap ), bow( q, gap, open ) ]; } );

		}
		case 'star': return [ { ...look, line: [ polar( to, 0 ), polar( to, skip * 2 * a ) ], straight: true, wide } ];
		case 'petals': return [ { ...look, line: [ polar( from, - a ), polar( from + 0.35 * deep, - 0.96 * a ), polar( from + 0.75 * deep, - 0.62 * a ), polar( to, 0 ), polar( to, 0 ), polar( from + 0.75 * deep, 0.62 * a ), polar( from + 0.35 * deep, 0.96 * a ), polar( from, a ) ], wide } ];
		case 'waves': return [ { ...look, line: Array.from( { length: 9 }, ( _, k ) => { const w = - a + k / 4 * a; return polar( mid + 0.42 * deep * Math.cos( Math.PI * w / a ), w ); } ), wide } ];
		case 'sockets': return [ { ...look, line: arc( 0, mid, r + wide, 0, 2 * Math.PI, 20 ), wide }, disc( 0, mid, 0.96 * r, { ...look, high: 1.6 * look.high, swell: 'flat' } ) ];

	}

}

/** A drawing made along x bent round a middle at ( 0, 0 ): its own middle comes to lie so far up from there. What is straight and long is parted, so that it bends too. */
export const bentRound = ( strokes: readonly Stroke[], radius: number ): Stroke[] => strokes.map( ( s ) => {

	const to = ( [ x, y ]: Point ): Point => { const q = radius + y, a = x / radius; return [ q * Math.sin( a ), q * Math.cos( a ) ]; }, line: Point[] = [], wide: number[] = [], w = ( i: number ) => typeof s.wide === 'number' || ! s.wide ? 0 : s.wide[ Math.min( i, s.wide.length - 1 ) ];
	s.line.forEach( ( p, i ) => {

		const q = s.line[ i - 1 ], parts = s.straight && q ? Math.max( 1, Math.ceil( Math.abs( p[ 0 ] - q[ 0 ] ) / radius / 0.05 ) ) : 1;
		for ( let k = 1; k <= parts; k ++ ) { const t = k / parts; line.push( to( q ? [ q[ 0 ] + ( p[ 0 ] - q[ 0 ] ) * t, q[ 1 ] + ( p[ 1 ] - q[ 1 ] ) * t ] : p ) ); wide.push( q ? w( i - 1 ) + ( w( i ) - w( i - 1 ) ) * t : w( i ) ); }

	} );
	return { ...s, line, ...typeof s.wide === 'object' && { wide } };

} );

const shifted = ( { count, shift = 0 }: Round, sector: number ) => - ( sector + shift ) * 2 * Math.PI / count;

/** All of it. */
export const roundOf = ( bands: readonly Round[], look: Look ): Stroke[] => bands.flatMap( ( n ) => Array.from( { length: n.count }, ( _, k ) => laid( sectorOf( n, k, look ), { turn: shifted( n, k ) } ) ).flat() );

/** Where stones are set in it, and how large each may be. */
export const socketsOf = ( bands: readonly Round[] ): Array<{ at: Point; r: number }> => bands.filter( ( n ) => n.as === 'sockets' ).flatMap( ( n ) => Array.from( { length: n.count }, ( _, k ) => { const w = Math.PI / 2 + shifted( n, k ), q = ( n.from + n.to ) / 2; return { at: [ q * Math.cos( w ), q * Math.sin( w ) ] as const, r: n.r ?? 0.3 * ( n.to - n.from ) }; } ) );

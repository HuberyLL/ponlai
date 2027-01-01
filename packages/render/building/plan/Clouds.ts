// Clouds as a mason carves them in the round: banks of curls, each a boss with a scroll cut into it, small ones leaning
// on large ones, and a tail that trails off behind. They lie about the foot of a thing that is meant to float, round a
// column between the coils of a dragon, under a throne.
import { type Rng, mulberry32 } from '../../util/noise.ts';
import { type Vec, unit } from '../../vegetation/grown/Axis.ts';
import type { Carving, Placed } from '../../making/Form.ts';
import type { Station } from '../../making/Lofted.ts';
import { scroll } from '../../making/Motifs.ts';

/** How something is turned so that its front looks along a way, its top toward y as far as it can. */
export const toward = ( [ x, y, z ]: Vec, roll = 0 ): Vec => {

	const l = Math.hypot( x, y, z ) || 1, a = - Math.asin( Math.max( - 1, Math.min( 1, y / l ) ) ), b = Math.atan2( x, z );
	if ( ! roll ) return [ a, b, 0 ];
	// (turned about its own front first: the three angles that do both)
	const [ ca, sa, cb, sb, cr, sr ] = [ Math.cos( a ), Math.sin( a ), Math.cos( b ), Math.sin( b ), Math.cos( roll ), Math.sin( roll ) ], m10 = ca * sr, m00 = cb * cr + sb * sa * sr, m20 = - sb * cr + cb * sa * sr, m21 = sb * sr + cb * sa * cr, m22 = cb * ca;
	return [ Math.atan2( m21, m22 ), Math.asin( Math.max( - 1, Math.min( 1, - m20 ) ) ), Math.atan2( m10, m00 ) ];

};

/** The scroll on a curl's face, for a radius of `r`; `way` 1 winds to the left. */
const wound = ( r: number, way: 1 | - 1, start: number ): Carving[] => [ { on: 'front', step: r / 60, of: [ { line: scroll( 0, 0, 0.86 * r, 0.1 * r, start, way * 1.75 ), wide: 0.105 * r, high: 0.24 * r, cut: true, swell: 'crest' } ] } ];

/** One curl: a boss `r` across from its middle that looks along `n`. */
export const curlOf = ( at: Vec, n: Vec, r: number, way: 1 | - 1 = 1, { deep = 0.55, start = 0.5, soft = 0.06 }: { deep?: number; start?: number; soft?: number } = {} ): Placed => ( { form: { kind: 'ball', size: [ 2 * r, 2 * r, 2 * deep * r ] }, at, turn: toward( n ), soft: soft * r, carved: wound( r, way, start ) } );

/** A cloud: a large curl or two over one another, small ones leaning on their sides, a tail. It is about 2 broad and 1.3 high for a `size` of 1, its middle at 0, its face looks toward + z. */
export function cloudOf( size: number, rng: Rng, tail: - 1 | 0 | 1 = 0 ): Placed[] {

	const out: Placed[] = [], s = size, f: Vec = [ 0, 0, 1 ], odd = ( by: number ) => by * ( 2 * rng() - 1 );
	out.push( { form: { kind: 'ball', size: [ 1.8 * s, 0.7 * s, 0.5 * s ] }, at: [ 0, - 0.12 * s, - 0.12 * s ], soft: 0.08 * s } );
	out.push( curlOf( [ odd( 0.1 ) * s, ( 0.2 + odd( 0.05 ) ) * s, 0 ], f, ( 0.44 + odd( 0.05 ) ) * s, 1 ) );
	for ( const e of [ 1, - 1 ] as const ) out.push( curlOf( [ e * ( 0.55 + odd( 0.05 ) ) * s, ( - 0.08 + odd( 0.06 ) ) * s, 0.03 * s ], [ 0.15 * e, 0, 1 ], ( 0.33 + odd( 0.05 ) ) * s, e, { start: e > 0 ? 0.5 : 2.6 } ), curlOf( [ e * ( 0.24 + odd( 0.04 ) ) * s, ( - 0.28 + odd( 0.04 ) ) * s, 0.1 * s ], f, ( 0.22 + odd( 0.03 ) ) * s, e > 0 ? - 1 : 1, { start: e > 0 ? 3.6 : - 0.5 } ) );
	if ( tail ) out.push( { form: { kind: 'lofted', side: [ 0, 1, 0 ], ends: [ 'round', 'round' ], line: [ [ 0.3 * tail * s, - 0.22 * s, - 0.08 * s, 0.2 * s, 0.14 * s ], [ 0.9 * tail * s, - 0.27 * s, - 0.1 * s, 0.17 * s, 0.12 * s ], [ 1.45 * tail * s, - 0.18 * s, - 0.12 * s, 0.1 * s, 0.09 * s ], [ 1.95 * tail * s, - 0.26 * s, - 0.14 * s, 0.03 * s, 0.05 * s ] ], worked: { folds: [ { line: [ [ 0, 0.15 ], [ 0.02, 0.5 ], [ 0, 0.95 ] ], wide: [ 0.03 * s, 0.012 * s ], high: - 0.05 * s, as: 'groove' }, { line: [ [ 0.5, 0.15 ], [ 0.48, 0.5 ], [ 0.5, 0.95 ] ], wide: [ 0.03 * s, 0.012 * s ], high: - 0.05 * s, as: 'groove' } ] } }, soft: 0.05 * s } );
	return out;

}

/** A bank of curls heaped along a line: large ones below and behind, smaller ones before and on top of them. Each looks away from where the line has its middle, or along `looks`. `high`: how high the heap is over the line, `size`: half the breadth of its largest curl. */
export function bankOf( line: ReadonlyArray<Readonly<Vec>>, { high, size, looks, seed = 1 }: { high: number; size: number; looks?: ( at: Vec ) => Vec; seed?: number } ): Placed[] {

	const rng = mulberry32( seed * 4447 + 7 ), out: Placed[] = [], mid: Vec = [ 0, 1, 2 ].map( ( a ) => line.reduce( ( s, p ) => s + p[ a ], 0 ) / line.length ) as Vec, run = [ 0 ], odd = ( by: number ) => by * ( 2 * rng() - 1 );
	for ( let k = 1; k < line.length; k ++ ) run.push( run[ k - 1 ] + Math.hypot( ...[ 0, 1, 2 ].map( ( a ) => line[ k ][ a ] - line[ k - 1 ][ a ] ) ) );
	const long = run[ run.length - 1 ], at = ( s: number ): Vec => { let k = 1; while ( k < line.length - 1 && run[ k ] < s ) k ++; const t = Math.max( 0, Math.min( 1, ( s - run[ k - 1 ] ) / ( run[ k ] - run[ k - 1 ] || 1 ) ) ); return [ 0, 1, 2 ].map( ( a ) => line[ k - 1 ][ a ] + t * ( line[ k ][ a ] - line[ k - 1 ][ a ] ) ) as Vec; };
	const rows = Math.max( 1, Math.round( high / ( 0.95 * size ) ) );
	for ( let j = rows - 1; j >= 0; j -- ) {

		const r = size * ( 1 - 0.13 * j ), count = Math.max( 1, Math.round( long / ( 1.32 * r ) ) );
		for ( let k = 0; k < count; k ++ ) {

			const p = at( long * ( k + ( j % 2 ? 0.95 : 0.5 ) + odd( 0.16 ) ) / count ), n = unit( looks ? looks( p ) : [ p[ 0 ] - mid[ 0 ], 0, p[ 2 ] - mid[ 2 ] ] ), own = r * ( 0.86 + 0.3 * rng() ), y = 0.62 * size + j * 0.92 * size + odd( 0.1 * size ), into = - 0.3 * j * size + odd( 0.08 * size ), way = rng() < 0.5 ? 1 : - 1;
			out.push( curlOf( [ p[ 0 ] + n[ 0 ] * into, p[ 1 ] + y, p[ 2 ] + n[ 2 ] * into ], [ n[ 0 ] + odd( 0.12 ), 0.16 + odd( 0.1 ) + 0.1 * j, n[ 2 ] + odd( 0.12 ) ], own, way, { start: 6.28 * rng(), deep: 0.8, soft: 0.14 } ) );
			// (a small one leans in the notch between two large ones)
			if ( rng() < 0.75 ) { const q = at( long * ( k + ( j % 2 ? 0.95 : 0.5 ) + 0.5 ) / count ); out.push( curlOf( [ q[ 0 ] + n[ 0 ] * ( into + 0.32 * r ), q[ 1 ] + y - ( 0.42 + odd( 0.1 ) ) * r, q[ 2 ] + n[ 2 ] * ( into + 0.32 * r ) ], n, 0.46 * r, way > 0 ? - 1 : 1, { start: 6.28 * rng() } ) ); }

		}

	}
	return out;

}

/** A lock of hair, a flame, the tuft at a knee: it leaves a place one way, swings to another and ends in a point. `lines` run down its back. */
export function lockOf( from: Vec, way: Vec, swing: Vec, long: number, wide: number, { flat = 0.55, lines = 3, curl = 0.35, soft = 0.1 }: { flat?: number; lines?: number; curl?: number; soft?: number } = {} ): Placed {

	const w = unit( way ), s = unit( swing ), at = ( t: number ): Vec => { const u = 1 - t * 0.35, o = curl * long * t * t, b = - 0.4 * curl * long * Math.sin( Math.PI * t ); return [ 0, 1, 2 ].map( ( a ) => from[ a ] + w[ a ] * long * t * u + s[ a ] * ( o + b ) ) as Vec; };
	const side = unit( [ w[ 1 ] * s[ 2 ] - w[ 2 ] * s[ 1 ], w[ 2 ] * s[ 0 ] - w[ 0 ] * s[ 2 ], w[ 0 ] * s[ 1 ] - w[ 1 ] * s[ 0 ] ] ), across = unit( [ side[ 1 ] * w[ 2 ] - side[ 2 ] * w[ 1 ], side[ 2 ] * w[ 0 ] - side[ 0 ] * w[ 2 ], side[ 0 ] * w[ 1 ] - side[ 1 ] * w[ 0 ] ] );
	const line = [ [ 0, 0.8 ], [ 0.25, 1 ], [ 0.55, 0.92 ], [ 0.82, 0.55 ], [ 1, 0.1 ] ].map( ( [ t, b ] ): Station => [ ...at( t ), wide * b, wide * b * flat ] );
	return { form: { kind: 'lofted', side: across, ends: [ 'round', 'round' ], line, worked: lines ? { strands: [ { count: 2 * lines + 1, deep: 0.16 * wide, waves: 0.01, own: long } ] } : undefined }, soft: soft * wide };

}

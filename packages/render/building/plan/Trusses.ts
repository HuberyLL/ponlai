// The frames of timber that carry a roof from wall to wall, whatever covers it: which pieces each kind has,
// from where to where, how thick.
//
// A frame stands across the house and is known by the one thing it cannot do without: a post in its middle, a
// collar high up, two beams that reach only a little way in from the walls. All are told in the same two
// measures, how far in from the front wall's face and how high over the wall's head, and are cut to whatever
// roof they are given, steep or flat.
import { type Vec, along } from '../../vegetation/grown/Axis.ts';
import type { Corner } from './Roof.ts';
import type { Bar, Post } from './Skeleton.ts';

/**
 * `king`: a tie, a post on its middle up to the ridge, two struts; `crown`: a tie, a short post that carries a beam under the collars, with its four braces; `queen`: a tie and two posts under the purlins; `collar`: no tie, a beam high up on two curved braces; `hammer`: two beams that reach in
 * from the walls and carry posts, arches under and over them; `scissor`: two beams that cross; `cruck`: two bent halves of one tree from the ground to the ridge; `aisle`: two lines of posts inside the house, tied and braced, with what stands on their tie; `pair`: rafters with a collar and nothing else.
 */
export type TrussKind = 'king' | 'crown' | 'queen' | 'collar' | 'hammer' | 'scissor' | 'cruck' | 'aisle' | 'pair';
export interface TrussPlan {
	/** one kind for all, or several by turns */
	as: TrussKind | readonly TrussKind[];
	/** where they stand along the ridge, from the front's left corner; or how far apart at most, and how far the first and the last stand from the ends */
	at?: readonly number[];
	every?: number;
	ends?: number;
	/** how high and how wide the beams, the posts and rafters, the braces are */
	beam?: readonly [ number, number ];
	post?: readonly [ number, number ];
	brace?: readonly [ number, number ];
	/** how far the walls' heads are over the floor: for what stands on that */
	down?: number;
	/** how far in from the walls' faces the inner posts stand, and how high their tie lies over the walls' heads */
	aisle?: number;
	/** how far in the walls' inner faces are */
	wall?: number;
	of?: string;
}
export interface Roofed { corners: readonly Corner[]; /** the height of the walls' heads */ high: number; /** how high the rafters' bed is over them so far in */ over: ( d: number ) => number; deep: number; purlins: readonly number[]; rafter: number; purlin: number; /** from where to where along the ridge there is roof so far in: less where it has hips */ clear?: ( d: number ) => readonly [ number, number ] }

export function trussed( { as, at, every = 3, ends = 0, beam = [ 0.3, 0.25 ], post = [ 0.24, 0.2 ], brace = [ 0.2, 0.11 ], down = 3, aisle = 2, wall = 0.3, of }: TrussPlan, { corners: [ [ x0, z0 ], [ x1, z1 ], [ x2, z2 ] ], high, over, deep, purlin, clear = () => [ 0, Infinity ] }: Roofed ): { bars: Bar[]; posts: Post[] } {

	const long = Math.hypot( x1 - x0, z1 - z0 ), wide = Math.hypot( x2 - x1, z2 - z1 ), u: Vec = [ ( x1 - x0 ) / long, 0, ( z1 - z0 ) / long ], v: Vec = [ ( x2 - x1 ) / wide, 0, ( z2 - z1 ) / wide ], bars: Bar[] = [], posts: Post[] = [];
	/** there is roof there: a frame stands only where it finds its whole height */
	const covered = ( s: number, d: number ) => { const [ a, b ] = clear( d ); return s > a - 0.01 && s < b + 0.01; };
	const n = Math.max( 1, Math.ceil( ( long - 2 * ends ) / every - 1e-6 ) ), places = ( at ?? Array.from( { length: n + 1 }, ( _, k ) => ends + ( long - 2 * ends ) * k / n ).filter( ( s ) => ends || s > 0.5 && s < long - 0.5 ) ).filter( ( s ) => covered( s, deep ) ), kinds = typeof as === 'string' ? [ as ] : as, top = over( deep ), slope = over( deep / 2 ) / ( deep / 2 ), steep = Math.hypot( 1, slope );
	const collarAt = 0.56 * top, collarPlates = kinds.includes( 'crown' );
	places.forEach( ( s, k ) => {

		/** so far in from the front, so high over the walls, so far beside the frame along the ridge */
		const P = ( d: number, h: number, b = 0 ): Vec => [ x0 + v[ 0 ] * d + u[ 0 ] * ( s + b ), high + h, z0 + v[ 2 ] * d + u[ 2 ] * ( s + b ) ], kind = kinds[ k % kinds.length ], in_ = ( h: number ) => h / slope;
		const put = ( name: string, a: Vec, b: Vec, [ h, w ]: readonly [ number, number ], more: Partial<Bar> = {} ) => bars.push( { as: 'beam', of: of ?? name, from: a, to: b, high: h, wide: w, ...more } ), up = ( name: string, d: number, a: number, b: number, size: readonly [ number, number ] ) => put( name, P( d, a ), P( d, b ), size, { as: 'strut', off: v } );
		/** the same on both sides */
		const both = ( f: ( D: ( d: number ) => number, e: 1 | - 1 ) => void ) => { f( ( d ) => d, 1 ); f( ( d ) => 2 * deep - d, - 1 ); };
		// (the back of a rafter lies in the roof's bed)
		const sunk = post[ 0 ] / 2 * steep, rafters = ( from: number, to = deep ) => both( ( D ) => put( 'principal', P( D( from ), over( from ) - sunk ), P( D( to ), over( to ) - sunk ), post, { as: 'strut' } ) );
		const tie = ( h = 0.1 - beam[ 0 ] / 2, from = 0.08 ) => put( 'tie', P( from, h ), P( 2 * deep - from, h ), beam, { as: 'tie' } ), on = 0.1, collar = ( h: number ) => { const from = in_( h + 0.4 * beam[ 0 ] ) + 0.03; put( 'collar', P( from, h ), P( 2 * deep - from, h ), [ 0.8 * beam[ 0 ], 0.8 * beam[ 1 ] ] ); }, under = top - purlin;
		/** a curved piece between two places of the frame, hollow toward the room */
		const bent = ( a: readonly [ number, number ], b: readonly [ number, number ], bow = 0.16 ) => both( ( D, e ) => { const l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), q: Vec = along( [ 0, ( b[ 0 ] - a[ 0 ] ) / l, 0 ], v, - e * ( b[ 1 ] - a[ 1 ] ) / l ); put( 'brace', P( D( a[ 0 ] ), a[ 1 ] ), P( D( b[ 0 ] ), b[ 1 ] ), brace, { as: 'strut', bow: bow * l, off: q } ); } );
		if ( kind === 'king' ) {

			tie();
			rafters( 0.12 );
			up( 'king post', deep, on, under, post );
			both( ( D ) => put( 'brace', P( D( deep - post[ 0 ] / 2 ), on + 0.14 * top ), P( D( 0.52 * deep ), over( 0.52 * deep ) - 2 * sunk ), brace, { as: 'strut' } ) );

		} else if ( kind === 'crown' ) {

			tie();
			const foot = collarAt - 0.2;
			up( 'crown post', deep, on, foot, post );
			const low = on + 0.42 * ( foot - on ), reach = 0.8 * ( foot - low );
			bent( [ deep - post[ 0 ] / 2, low ], [ deep - post[ 0 ] / 2 - reach, collarAt - 0.08 ] );
			for ( const e of [ 1, - 1 ] ) { const a = P( deep, low, e * post[ 1 ] / 2 ), b = P( deep, foot, e * ( post[ 1 ] / 2 + reach ) ), l = Math.hypot( reach, foot - low ); put( 'brace', a, b, brace, { as: 'strut', bow: 0.16 * l, off: along( [ 0, reach / l, 0 ], u, - e * ( foot - low ) / l ) } ); }

		} else if ( kind === 'queen' ) {

			const d = 0.5 * deep;
			tie();
			rafters( 0.12 );
			both( ( D ) => up( 'queen post', D( d ), on, over( d ) - 2 * sunk, post ) );
			put( 'collar', P( d, over( d ) - 2 * sunk - 0.12 ), P( 2 * deep - d, over( d ) - 2 * sunk - 0.12 ), [ 0.75 * beam[ 0 ], 0.75 * beam[ 1 ] ] );

		} else if ( kind === 'collar' ) {

			rafters( 0.12 );
			collar( collarAt );
			bent( [ wall + 0.08, - 0.22 * down ], [ deep - 0.1, collarAt - 0.2 ], 0.2 );

		} else if ( kind === 'hammer' ) {

			const d = Math.max( wall + 0.6, 0.5 * deep );
			rafters( 0.12 );
			collar( 1.12 * collarAt );
			both( ( D ) => { put( 'hammer beam', P( D( 0.1 ), - 0.05 ), P( D( d + 0.14 ), - 0.05 ), beam ); up( 'hammer post', D( d ), 0.1, over( d ) - 2 * sunk, post ); up( 'wall post', D( wall + post[ 0 ] / 2 ), - 0.34 * down, - 0.2, post ); } );
			bent( [ wall + post[ 0 ], - 0.32 * down ], [ d - 0.05, - 0.2 ], 0.18 );
			bent( [ d + post[ 0 ] / 2, 0.16 ], [ deep - 0.08, 1.12 * collarAt - 0.16 ], 0.2 );

		} else if ( kind === 'scissor' ) {

			rafters( 0.12 );
			both( ( D, e ) => put( 'scissor', P( D( 0.35 ), over( 0.35 ) - 2 * sunk, e * 0.06 ), P( D( 2 * deep - 0.38 * deep ), over( 0.38 * deep ) - 2 * sunk, e * 0.06 ), brace, { as: 'strut' } ) );
			collar( 1.25 * collarAt );

		} else if ( kind === 'cruck' ) {

			const foot = wall + 0.18;
			// (bent where the wall ends, straight above and below)
			both( ( D, e ) => { const l = Math.hypot( deep - foot, top + down - 0.3 ), off: Vec = along( [ 0, ( deep - foot ) / l, 0 ], v, - e * ( top + down - 0.3 ) / l ); put( 'cruck', P( D( foot ), - down + 0.2 ), P( D( deep - 0.02 ), top - purlin - 0.12 ), [ 1.5 * post[ 0 ], post[ 1 ] ], { as: 'strut', bow: 0.13 * l, off } ); } );
			tie( 0.02, wall - 0.1 );
			collar( 1.05 * collarAt );

		} else if ( kind === 'aisle' ) {

			const h = over( aisle ) - purlin - beam[ 0 ];
			both( ( D ) => {

				posts.push( { foot: P( D( aisle ), - down ), head: P( D( aisle ), h ), radius: 0.7 * beam[ 0 ], corner: false, of: 'arcade' } );
				put( 'aisle tie', P( D( 0.1 ), - 0.05 ), P( D( aisle ), 0.12 ), [ 0.7 * beam[ 0 ], 0.7 * beam[ 1 ] ] );
				put( 'brace', P( D( 0.25 ), 0.1 ), P( D( aisle ), h - 0.5 ), brace, { as: 'strut' } );
				for ( const e of [ 1, - 1 ] ) { const l = Math.hypot( 1.2, 1.4 ); put( 'brace', P( D( aisle ), h - 1.6, e * 0.7 * beam[ 0 ] ), P( D( aisle ), h - 0.1, e * ( 0.7 * beam[ 0 ] + 1.2 ) ), brace, { as: 'strut', bow: 0.12 * l, off: along( [ 0, 1.2 / l, 0 ], u, - e * 1.4 / l ) } ); }

			} );
			// (it goes past the posts as far as the roof leaves it room)
			{ const from = Math.max( aisle - 0.5, in_( h + beam[ 0 ] ) + 0.03 ); put( 'tie', P( from, h + beam[ 0 ] / 2 ), P( 2 * deep - from, h + beam[ 0 ] / 2 ), beam, { as: 'tie' } ); }
			bent( [ aisle + 0.7 * beam[ 0 ], h - 1.7 ], [ Math.min( deep - 0.1, aisle + 1.7 ), h - 0.05 ] );
			rafters( 0.12 );
			collar( Math.min( top - 0.7, h + 0.55 * ( top - h ) ) );
			// (up to the collar, or to the rafter where that is lower)
			{ const d = aisle + 0.42 * ( deep - aisle ); both( ( D ) => up( 'queen post', D( d ), h + beam[ 0 ], Math.min( h + 0.55 * ( top - h ), over( d ) - 2 * sunk ), [ 0.8 * post[ 0 ], 0.8 * post[ 1 ] ] ) ); }

		} else {

			rafters( 0.05 );
			collar( 1.15 * collarAt );

		}

	} );
	// ---- what runs from one to the next: the beam under the collars, the plates on inner posts
	const from = places[ 0 ], to = places[ places.length - 1 ], run = ( name: string, d: number, h: number, size: readonly [ number, number ], ends: readonly [ number, number ] = [ 0.15, long - 0.15 ] ) => { const p = ( s: number ): Vec => [ x0 + v[ 0 ] * d + u[ 0 ] * s, high + h, z0 + v[ 2 ] * d + u[ 2 ] * s ]; bars.push( { as: 'beam', of: of ?? name, from: p( Math.min( from, ends[ 0 ] ) ), to: p( Math.max( to, ends[ 1 ] ) ), high: size[ 0 ], wide: size[ 1 ] } ); };
	if ( collarPlates && places.length ) {

		const d = collarAt / slope + 0.05, [ first, last ] = clear( d ).map( ( v, i ) => i ? Math.min( long - 0.15, v - 0.1 ) : Math.max( 0.15, v + 0.1 ) );
		run( 'collar purlin', deep, collarAt - 0.1, [ 0.2, 0.18 ], [ first, last ] );
		const count = Math.round( long / 0.55 );
		for ( let i = 0; i < count; i ++ ) { const s = ( i + 0.5 ) * long / count, p = ( a: number ): Vec => [ x0 + v[ 0 ] * a + u[ 0 ] * s, high + collarAt + 0.07, z0 + v[ 2 ] * a + u[ 2 ] * s ]; if ( s > first && s < last ) bars.push( { as: 'beam', of: of ?? 'common collar', from: p( d ), to: p( 2 * deep - d ), high: 0.14, wide: 0.1 } ); }

	}
	if ( kinds.includes( 'aisle' ) && places.length ) for ( const d of [ aisle, 2 * deep - aisle ] ) run( 'arcade plate', d, over( aisle ) - purlin / 2, [ purlin * 1.2, purlin * 1.2 ] );
	return { bars, posts };

}

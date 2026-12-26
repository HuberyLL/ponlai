// What stands and lies out of doors along a line that may turn: a street with its kerbs, its pavements and what is
// painted on it, a fence, poles with wires between them, a scaffold before a wall. As every plan it says where and
// how large, and never of what.
import { type Vec } from '../../vegetation/grown/Axis.ts';
import { type Front, after, gridded, parted } from './Front.ts';
import type { Corner } from './Roof.ts';
import { type Bar, type Floor, type Post, type Rail, type Skeleton, bones } from './Skeleton.ts';

const legsOf = ( line: readonly Corner[] ) => line.slice( 1 ).map( ( q, i ) => { const p = line[ i ], long = Math.hypot( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ] ), d: Corner = [ ( q[ 0 ] - p[ 0 ] ) / long, ( q[ 1 ] - p[ 1 ] ) / long ]; return { p, long, d, right: [ - d[ 1 ], d[ 0 ] ] as Corner }; } );
/** A line beside another, so far to the right of its way, or to the left by less than 0. */
export function aside( line: readonly Corner[], by: number ): Corner[] {

	const legs = legsOf( line );
	return line.map( ( [ x, z ], i ) => { const a = legs[ Math.max( 0, i - 1 ) ].right, b = legs[ Math.min( legs.length - 1, i ) ].right, k = by / ( 1 + a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] ); return [ x + k * ( a[ 0 ] + b[ 0 ] ), z + k * ( a[ 1 ] + b[ 1 ] ) ]; } );

}
/** The strip between two lines beside one. */
const strip = ( line: readonly Corner[], from: number, to: number ): Corner[] => [ ...aside( line, to ), ...aside( line, from ).reverse() ];

export interface StreetPlan {
	line: readonly Corner[];
	/** how wide the carriageway is, each pavement and the kerb between them; how high the kerb stands */
	road?: number;
	walk?: number;
	kerb?: readonly [ wide: number, high: number ];
	/** a broken line down the middle: how long a stroke and a gap are; and lines along both edges */
	dashes?: readonly [ number, number ];
	edged?: boolean;
	/** how far along it one may cross, and how broad that place is */
	crossings?: readonly number[];
	cross?: number;
	/** how far apart its drains and its lamps are; none if not said */
	drains?: number;
	lamps?: number;
	/** lights at its crossings, one for each way, hung over the carriageway */
	signals?: boolean;
}
/** A street. Its parts are called road, walk, mark, drain, kerb, lamp and signal. */
export function street( { line, road = 7, walk = 2.6, kerb: [ broad, high ] = [ 0.15, 0.12 ], dashes = [ 2, 4 ], edged = false, crossings = [], cross = 4, drains, lamps, signals }: StreetPlan ): Skeleton {

	const half = road / 2, floors: Floor[] = [], posts: Post[] = [], bars: Bar[] = [], fronts: Front[] = [], way: Vec = [ 1, 0, 0 ], lay = ( corners: Corner[], top: number, thick: number, of: string, along: Vec = way ) => floors.push( { as: 'floor', corners, holes: [], top, thick, way: along, of } );
	lay( strip( line, - half, half ), 0, 0.25, 'road' );
	if ( walk ) for ( const e of [ 1, - 1 ] ) lay( e > 0 ? strip( line, half + broad, half + broad + walk ) : strip( line, - half - broad - walk, - half - broad ), high, 0.2, 'walk' );
	const rails: Rail[] = [ aside( line, half ), aside( line, - half ).reverse() ].map( ( l ) => ( { as: 'parapet', line: l.map( ( [ x, z ] ): Vec => [ x, 0, z ] ), high, of: 'kerb' } ) );
	let gone = 0;
	for ( const { p, long, d, right } of legsOf( line ) ) {

		const spot = ( a: number, b: number ): Corner => [ p[ 0 ] + d[ 0 ] * a + right[ 0 ] * b, p[ 1 ] + d[ 1 ] * a + right[ 1 ] * b ], box = ( a: number, b: number, l: number, w: number ): Corner[] => [ spot( a, b - w / 2 ), spot( a, b + w / 2 ), spot( a + l, b + w / 2 ), spot( a + l, b - w / 2 ) ], mark = ( corners: Corner[] ) => lay( corners, 0.003, 0.003, 'mark' );
		const here = crossings.map( ( c ) => c - gone ).filter( ( c ) => c > cross / 2 && c < long - cross / 2 ), clear = ( a: number, l: number ) => here.every( ( c ) => a + l < c - cross / 2 - 0.6 || a > c + cross / 2 + 0.6 );
		for ( let a = 0.5 * dashes[ 1 ]; a + dashes[ 0 ] < long; a += dashes[ 0 ] + dashes[ 1 ] ) if ( clear( a, dashes[ 0 ] ) ) mark( box( a, 0, dashes[ 0 ], 0.12 ) );
		if ( edged ) for ( const e of [ 1, - 1 ] ) mark( box( 0, e * ( half - 0.35 ), long, 0.12 ) );
		for ( const c of here ) {

			const n = Math.max( 2, Math.round( ( road - 0.6 ) / 1.05 ) );
			for ( let k = 0; k < n; k ++ ) mark( box( c - cross / 2, ( k + 0.5 - n / 2 ) * 1.05, cross, 0.45 ) );
			// ( where one has to stop: over the half one comes along )
			for ( const e of [ 1, - 1 ] ) mark( box( c - e * ( cross / 2 + 1.4 ) - 0.15, e * half / 2, 0.3, half - 0.3 ) );
			if ( signals ) for ( const e of [ 1, - 1 ] ) {

				// ( beyond the crossing, over the half one comes along, its face to who comes )
				const a = c + e * ( cross / 2 + 0.5 ), foot = spot( a, e * ( half + broad + 0.4 ) ), tip = spot( a, e * half * 0.4 ), back: Vec = [ - e * d[ 0 ], 0, - e * d[ 1 ] ], face = ( b: number ): Vec => { const q = spot( a - e * 0.12, b ); return [ q[ 0 ], 4.75, q[ 1 ] ]; };
				posts.push( { foot: [ foot[ 0 ], high, foot[ 1 ] ], head: [ foot[ 0 ], 5.9, foot[ 1 ] ], radius: 0.08, corner: false, of: 'signal' } );
				bars.push( { as: 'beam', from: [ foot[ 0 ], 5.7, foot[ 1 ] ], to: [ tip[ 0 ], 5.7, tip[ 1 ] ], high: 0.08, wide: 0.08, round: true, of: 'signal' }, { as: 'beam', from: [ tip[ 0 ], 4.74, tip[ 1 ] ], to: [ tip[ 0 ], 5.76, tip[ 1 ] ], high: 0.2, wide: 0.34, of: 'signalbox' } );
				fronts.push( gridded( face( e * ( half * 0.4 + 0.17 ) ), face( e * ( half * 0.4 - 0.17 ) ), back, [ 0, 0.34 ], [ 0, 0.333, 0.667, 1 ], ( _i, j ) => [ 'green', 'amber', 'red' ][ j ], 'signal' ) );

			}

		}
		if ( drains ) for ( let a = drains / 2; a < long; a += drains ) for ( const e of [ 1, - 1 ] ) lay( box( a - 0.3, e * ( half - 0.19 ), 0.6, 0.36 ), 0.004, 0.05, 'drain', [ d[ 0 ], 0, d[ 1 ] ] );
		if ( lamps ) for ( let a = lamps / 2, k = 0; a < long; a += lamps, k ++ ) {

			const e = k % 2 ? - 1 : 1, foot = spot( a, e * ( half + broad + 0.4 ) ), tip = spot( a, e * ( half - 0.9 ) ), end = spot( a, e * ( half - 1.5 ) );
			posts.push( { foot: [ foot[ 0 ], high, foot[ 1 ] ], head: [ foot[ 0 ], 7.2, foot[ 1 ] ], radius: 0.07, corner: false, of: 'lamp' } );
			bars.push( { as: 'beam', from: [ foot[ 0 ], 7.15, foot[ 1 ] ], to: [ tip[ 0 ], 7.5, tip[ 1 ] ], high: 0.06, wide: 0.06, round: true, of: 'lamp' }, { as: 'beam', from: [ tip[ 0 ], 7.5, tip[ 1 ] ], to: [ end[ 0 ], 7.56, end[ 1 ] ], high: 0.09, wide: 0.26, of: 'lamphead' } );

		}
		gone += long;

	}
	return bones( { floors, rails, posts, bars, fronts } );

}

/** Poles along a line and wires that hang between them: `wires` how high each hangs and how far to the right. */
export function poles( line: readonly Corner[], { every = 26, high = 9, wires = [ [ 8.7, - 0.6 ], [ 8.7, 0 ], [ 8.7, 0.6 ], [ 7.2, 0.15 ], [ 6.9, 0.15 ] ] }: { every?: number; high?: number; wires?: ReadonlyArray<readonly [ number, number ]> } = {} ): Skeleton {

	const posts: Post[] = [], bars: Bar[] = [], rails: Rail[] = [], arms = [ ...new Set( wires.filter( ( w ) => Math.abs( w[ 1 ] ) > 0.3 ).map( ( w ) => w[ 0 ] ) ) ];
	legsOf( line ).forEach( ( { p, long, d, right }, i ) => {

		const at = parted( long, every ), put = ( a: number, y: number, b = 0 ): Vec => [ p[ 0 ] + d[ 0 ] * a + right[ 0 ] * b, y, p[ 1 ] + d[ 1 ] * a + right[ 1 ] * b ];
		at.forEach( ( a, k ) => {

			if ( i && ! k ) return;
			posts.push( { foot: put( a, 0 ), head: put( a, high ), radius: 0.14, corner: false, of: 'pole' } );
			for ( const y of arms ) bars.push( { as: 'beam', from: put( a, y - 0.1, - 0.8 ), to: put( a, y - 0.1, 0.8 ), high: 0.09, wide: 0.07, of: 'arm' } );

		} );
		for ( let k = 1; k < at.length; k ++ ) for ( const [ y, b ] of wires ) { const l = at[ k ] - at[ k - 1 ], sag = 0.00075 * l * l; rails.push( { as: 'rail', of: 'wire', high: 0, line: Array.from( { length: 13 }, ( _, j ) => { const t = j / 12; return put( at[ k - 1 ] + t * l, y - 4 * sag * t * ( 1 - t ), b ); } ) } ); }

	} );
	return bones( { posts, bars, rails } );

}

/** Tubes before a wall, on which one stands to work at it: a stage at every lift, rails outside, braces across the face. */
export function scaffold( long: number, high: number, { bay = 1.8, lift = 1.9, wide = 1, off = 0.25 }: { bay?: number; lift?: number; wide?: number; off?: number } = {} ): Skeleton {

	const at = parted( long, bay ).map( ( a ) => a - long / 2 ), lifts = after( ...Array.from( { length: Math.max( 1, Math.round( high / lift ) ) }, () => lift ) ).slice( 1 ), top = lifts[ lifts.length - 1 ] + 1.1, rows = [ off, off + wide ], bars: Bar[] = [], tube = ( from: Vec, to: Vec, of = 'tube' ) => bars.push( { as: 'beam', from, to, high: 0.0483, wide: 0.0483, round: true, of } ), x0 = - long / 2 - 0.2, x1 = long / 2 + 0.2, r = 0.05;
	for ( const y of lifts ) {

		for ( const z of rows ) tube( [ x0, y - 0.1, z + r ], [ x1, y - 0.1, z + r ] );
		for ( const x of at ) tube( [ x + r, y - 0.05, off - 0.15 ], [ x + r, y - 0.05, off + wide + 0.2 ] );
		for ( const h of [ 0.5, 1 ] ) tube( [ x0, y + h, off + wide - r ], [ x1, y + h, off + wide - r ] );
		bars.push( { as: 'beam', from: [ x0, y + 0.11, off + wide - 0.05 ], to: [ x1, y + 0.11, off + wide - 0.05 ], high: 0.2, wide: 0.03, of: 'toeboard' } );

	}
	for ( let k = 0; k * 4 < at.length - 1; k ++ ) lifts.forEach( ( y, j ) => { const a = at[ 4 * k ], b = at[ Math.min( at.length - 1, 4 * k + 2 ) ], [ p, q ] = j % 2 ? [ b, a ] : [ a, b ]; tube( [ p, y - lift + 0.1, off + wide + 2 * r ], [ q, y - 0.1, off + wide + 2 * r ] ); } );
	return bones( {
		posts: at.flatMap( ( x ) => rows.map( ( z ): Post => ( { foot: [ x, 0, z ], head: [ x, z > off ? top : top - 1, z ], radius: 0.02415, corner: false, of: 'tube' } ) ) ), bars,
		floors: lifts.map( ( y ): Floor => ( { as: 'floor', corners: [ [ x0, off + 0.05 ], [ x1, off + 0.05 ], [ x1, off + wide - 0.06 ], [ x0, off + wide - 0.06 ] ], holes: [], top: y + 0.014, thick: 0.038, way: [ 0, 0, 1 ], of: 'stage' } ) ),
	} );

}

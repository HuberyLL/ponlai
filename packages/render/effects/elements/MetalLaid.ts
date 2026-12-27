// How pieces of metal are laid over a shape: side by side and one over the next, as scales grow. A shape only knows its
// lines (Shape.ts), which may lie every way across one another; so the order is made here, once for each shape. It grows
// from one piece outward, as a crystal does: each asks for its six neighbours, and whatever place on the lines is nearest
// to where one should be takes it, if nothing lies there yet. Where the shape bends sharply the pieces are smaller, as they
// are on a fish or a beast in mail.
import { cross, dot, unit, type Vec } from '../../light/Directions.ts';
import type { Shape } from '../Shape.ts';

/** `wide` from one to the next beside it, `long` from one row to the next, metres; no more than `most`. `varied`: by how much some patches have larger pieces than others, 1: twice as large and half as large. `upTo`: how far on they lie on the way that all of them go, 1: all of it. */
export interface Lattice { wide: number; long: number; most: number; varied?: number; upTo?: number }

/** Where pieces lie, `PIECE` numbers each: on which line and how far along it (0 to 1), how it is turned from the way the line has it there (a quaternion: x is across the piece, y ahead, z off the shape), how large it is over what `wide` and `long` say, how far on it is on the way that all of them go (0 to 1), and how much narrower it is than its length says, where the shape is narrow. */
export interface Laid { pieces: Float32Array; count: number }
export const PIECE = 9;

/** The places on a shape's lines, closer together than its pieces. */
interface Places { count: number; line: Float32Array; along: Float32Array; at: Float32Array; ahead: Float32Array; off: Float32Array }

const at3 = ( all: Float32Array, i: number ): Vec => [ all[ i * 3 ], all[ i * 3 + 1 ], all[ i * 3 + 2 ] ];

/** No more places than so many; and a line that leaves a shape at its end, as a flame does, holds no metal from there on: it stands off as steeply as the first of these in the end, and more than the second all the way. */
const PLACES = 160000, STEEP = 0.72, LIFTS = 0.3;

function placesOf( { at, off, long, moments = 1 }: Shape, apart: number ): Places {

	// (a shape that moves is asked in the middle of its time: a wing is open by then)
	const lines = at.length / 3 / long / moments, first = Math.floor( moments / 2 ) * lines * long * 3, runs = Array.from( { length: lines }, ( _, n ) => { const a = first + n * long * 3; return Math.hypot( at[ a + 3 ] - at[ a ], at[ a + 4 ] - at[ a + 1 ], at[ a + 5 ] - at[ a + 2 ] ) * ( long - 1 ); } );
	const whole = runs.reduce( ( a, b ) => a + b, 0 ), step = Math.max( apart, whole / PLACES ), out: number[][] = [ [], [], [], [], [] ];
	for ( let n = 0; n < lines; n ++ ) {

		const many = Math.max( Math.round( runs[ n ] / step ), 1 ), a = first + n * long * 3, leans = ( k: number ) => { const p = a + k * 3; return dot( unit( [ 0, 1, 2 ].map( ( c ) => at[ p + 3 + c ] - at[ p + c ] ) as unknown as Vec ), at3( off, p / 3 + 1 ) ); };
		let last = long - 2;
		if ( leans( last ) > STEEP ) while ( last > 0 && leans( last - 1 ) > LIFTS ) last --;
		for ( let j = 0; j < many; j ++ ) {

			// (each line begins a little farther on than the one before: places on neighbours do not all lie side by side)
			const along = ( j + ( n * 0.618034 ) % 1 ) / many, k = Math.min( Math.floor( along * ( long - 1 ) ), long - 2 ), t = along * ( long - 1 ) - k, p = a + k * 3;
			const mixed = ( all: Float32Array ): Vec => [ 0, 1, 2 ].map( ( c ) => all[ p + c ] + ( all[ p + 3 + c ] - all[ p + c ] ) * t ) as unknown as Vec;
			const ahead = unit( [ 0, 1, 2 ].map( ( c ) => at[ p + 3 + c ] - at[ p + c ] ) as unknown as Vec ), o = unit( mixed( off ) ), up = dot( ahead, o );
			if ( k >= last && last < long - 2 ) break;
			out[ 0 ].push( n );
			out[ 1 ].push( along );
			out[ 2 ].push( ...mixed( at ) );
			out[ 3 ].push( ...ahead );
			out[ 4 ].push( ...unit( o.map( ( v, c ) => v - ahead[ c ] * up ) as unknown as Vec ) );

		}

	}
	const [ line, along, at_, ahead, off_ ] = out.map( ( l ) => Float32Array.from( l ) );
	return { count: line.length, line, along, at: at_, ahead, off: off_ };

}

/** Finds what lies near a place among many. */
class Near {

	private readonly cells = new Map<number, number[]>();
	constructor( private readonly at: Float32Array, private readonly wide: number, count = 0 ) { for ( let i = 0; i < count; i ++ ) this.add( i ); }

	private key( x: number, y: number, z: number ): number { return ( ( x + 512 ) * 1024 + y + 512 ) * 1024 + z + 512; }
	private cell( i: number, a: number ): number { return Math.floor( this.at[ i * 3 + a ] / this.wide ); }

	add( i: number ): void {

		const key = this.key( this.cell( i, 0 ), this.cell( i, 1 ), this.cell( i, 2 ) ), own = this.cells.get( key );
		if ( own ) own.push( i ); else this.cells.set( key, [ i ] );

	}

	/** Asks each that is no farther than `far` from a place, until one says that it is enough. */
	each( [ x, y, z ]: Vec, far: number, ask: ( i: number, off: number ) => boolean | void ): void {

		const [ lo, hi ] = [ - far, far ].map( ( f ) => [ x, y, z ].map( ( v ) => Math.floor( ( v + f ) / this.wide ) ) );
		for ( let a = lo[ 0 ]; a <= hi[ 0 ]; a ++ ) for ( let b = lo[ 1 ]; b <= hi[ 1 ]; b ++ ) for ( let c = lo[ 2 ]; c <= hi[ 2 ]; c ++ ) for ( const i of this.cells.get( this.key( a, b, c ) ) ?? [] ) {

			const off = Math.hypot( this.at[ i * 3 ] - x, this.at[ i * 3 + 1 ] - y, this.at[ i * 3 + 2 ] - z );
			if ( off <= far && ask( i, off ) ) return;

		}

	}

}

/** The way that the fewest of some places lie apart, and how flat they lie: 1 on a plane or a strip of one, 0 as in a ball or a rod; and how broad that plane is. */
function flatness( sum: readonly number[] ): { way: Vec; flat: number; broad: number } {

	// (Jacobi's way with a symmetric matrix of three rows)
	const m = [ [ sum[ 0 ], sum[ 1 ], sum[ 2 ] ], [ sum[ 1 ], sum[ 3 ], sum[ 4 ] ], [ sum[ 2 ], sum[ 4 ], sum[ 5 ] ] ], v = [ [ 1, 0, 0 ], [ 0, 1, 0 ], [ 0, 0, 1 ] ];
	for ( let turn = 0; turn < 8; turn ++ ) for ( const [ p, q ] of [ [ 0, 1 ], [ 0, 2 ], [ 1, 2 ] ] ) {

		if ( Math.abs( m[ p ][ q ] ) < 1e-14 ) continue;
		const a = 0.5 * Math.atan2( 2 * m[ p ][ q ], m[ q ][ q ] - m[ p ][ p ] ), c = Math.cos( a ), s = Math.sin( a );
		for ( let k = 0; k < 3; k ++ ) [ m[ k ][ p ], m[ k ][ q ] ] = [ c * m[ k ][ p ] - s * m[ k ][ q ], s * m[ k ][ p ] + c * m[ k ][ q ] ];
		for ( let k = 0; k < 3; k ++ ) [ m[ p ][ k ], m[ q ][ k ] ] = [ c * m[ p ][ k ] - s * m[ q ][ k ], s * m[ p ][ k ] + c * m[ q ][ k ] ];
		for ( let k = 0; k < 3; k ++ ) [ v[ k ][ p ], v[ k ][ q ] ] = [ c * v[ k ][ p ] - s * v[ k ][ q ], s * v[ k ][ p ] + c * v[ k ][ q ] ];

	}
	const [ least, next ] = [ 0, 1, 2 ].sort( ( a, b ) => m[ a ][ a ] - m[ b ][ b ] );
	return { way: [ v[ 0 ][ least ], v[ 1 ][ least ], v[ 2 ][ least ] ], flat: ( m[ next ][ next ] - m[ least ][ least ] ) / Math.max( m[ next ][ next ], 1e-12 ), broad: Math.sqrt( Math.max( m[ next ][ next ], 0 ) ) };

}

/** A turn, as three ways at right angles say it: four numbers. */
function turnOf( x: Vec, y: Vec, z: Vec ): number[] {

	const [ a, b, c ] = [ x[ 0 ], y[ 1 ], z[ 2 ] ], w = Math.sqrt( Math.max( 1 + a + b + c, 0 ) ) / 2;
	const signed = ( v: number, by: number ) => Math.sqrt( Math.max( v, 0 ) ) / 2 * ( by < 0 ? - 1 : 1 );
	return w > 1e-3 ? [ ( y[ 2 ] - z[ 1 ] ) / ( 4 * w ), ( z[ 0 ] - x[ 2 ] ) / ( 4 * w ), ( x[ 1 ] - y[ 0 ] ) / ( 4 * w ), w ] : a > b && a > c ? [ signed( 1 + a - b - c, 1 ), signed( 1 - a + b - c, x[ 1 ] ), signed( 1 - a - b + c, x[ 2 ] ), 0 ] : [ signed( 1 + a - b - c, y[ 0 ] ), signed( 1 - a + b - c, 1 ), signed( 1 - a - b + c, y[ 2 ] ), 0 ];

}

/** Where lines go every way across one another, as they do in a ball, no two pieces would lie side by side: there all go round one axis. */
const TOGETHER = [ 0.45, 0.75 ];
/** How much smaller they are where a shape bends: a piece is no wider than so much of the ball that would lie there; and never smaller than this part of what they are. */
const BENDS = 0.8, SMALLEST = 0.3;
/** Nearer than this to one another, over how far apart they are to be, no two lie. */
const CLOSE = 0.76;

/** A smooth value from about - 1 to 1 that is another every few times `far`. */
export function patches( [ x, y, z ]: Vec, far: number ): number {

	const [ a, b, c ] = [ x, y, z ].map( ( v ) => 2 * Math.PI * v / far );
	return ( Math.sin( a + 1.3 * Math.sin( 0.83 * b + 1 ) ) + Math.sin( 1.1 * b + 1.7 * Math.sin( 0.9 * c ) + 2 ) + Math.sin( 0.93 * c + 1.5 * Math.sin( 1.07 * a + 3 ) + 4 ) ) / 2.2;

}

/** Lays pieces over a shape. */
export function laid( shape: Shape, { wide, long, most, varied = 0, upTo = 1 }: Lattice ): Laid {

	const places = placesOf( shape, 0.22 * Math.min( wide, long ) ), { count, line, along, at, off } = places, reach = Math.max( wide, long ), near = new Near( at, reach, count );
	if ( count === 0 ) return { pieces: new Float32Array( 0 ), count: 0 };
	const middle = [ 0, 1, 2 ].map( ( a ) => { let sum = 0; for ( let i = 0; i < count; i ++ ) sum += at[ i * 3 + a ]; return sum / count; } ) as unknown as Vec;

	// How a piece would lie at a place: which way ahead, which way off, and how much smaller it is than the largest. Asked once.
	const known = new Map<number, { x: Vec; y: Vec; z: Vec; size: number; swirls: number; fits: number }>();
	const lies = ( i: number ) => {

		const there = known.get( i );
		if ( there ) return there;
		const p = at3( at, i ), own = at3( off, i ), way = [ 0, 0, 0 ], every = [ 0, 0, 0 ], sum = [ 0, 0, 0, 0, 0, 0 ], mean = [ 0, 0, 0 ];
		let n = 0, bends = 0, same = 0;
		near.each( p, reach, ( j, far ) => {

			const q = at3( at, j ), o = at3( off, j ), a = at3( places.ahead, j ), facing = dot( o, own );
			n ++;
			for ( let c = 0; c < 3; c ++ ) mean[ c ] += q[ c ] - p[ c ];
			for ( let r = 0, k = 0; r < 3; r ++ ) for ( let c = r; c < 3; c ++, k ++ ) sum[ k ] += ( q[ r ] - p[ r ] ) * ( q[ c ] - p[ c ] );
			for ( let c = 0; c < 3; c ++ ) every[ c ] += a[ c ];
			if ( facing < 0.2 ) return;
			same ++;
			for ( let c = 0; c < 3; c ++ ) way[ c ] += a[ c ];
			if ( far > 0.2 * reach ) bends += Math.acos( Math.min( facing, 1 ) ) / far / 1.3;

		} );
		for ( let r = 0, k = 0; r < 3; r ++ ) for ( let c = r; c < 3; c ++, k ++ ) sum[ k ] = sum[ k ] / n - mean[ r ] * mean[ c ] / n / n;
		const { way: thin, flat: flat_, broad } = flatness( sum ), facing = dot( thin, own ), flat = broad > 0.12 * wide ? flat_ : 0;
		// (places on one line alone tell of no plane; and on the edge of something thin a piece does not lie across it: it stands on it, and is the edge)
		const edge = flat > 0.6 && Math.abs( facing ) < 0.4, z = edge ? thin : own;
		const agree = Math.hypot( ...way ) / Math.max( same, 1 ), t = Math.min( Math.max( ( agree - TOGETHER[ 0 ] ) / ( TOGETHER[ 1 ] - TOGETHER[ 0 ] ), 0 ), 1 ), swirls = 1 - t * t * ( 3 - 2 * t );
		const round = cross( [ 0.12, 1, 0.3 ], p.map( ( v, c ) => v - middle[ c ] ) as unknown as Vec ), ahead = way.map( ( v, c ) => ( flat > 0.6 ? every[ c ] / n : v / Math.max( same, 1 ) ) * ( 1 - swirls ) + unit( round.map( ( r ) => r + 1e-9 ) as unknown as Vec )[ c ] * swirls );
		const y = unit( ahead.map( ( v, c ) => v - z[ c ] * dot( ahead as unknown as Vec, z ) ) as unknown as Vec ), x = cross( y, z );
		const least = edge || swirls > 0.5 ? 1 : BENDS / Math.max( bends / Math.max( same, 1 ) * wide, 1e-6 ), size = Math.min( Math.max( least, SMALLEST ), 1 ) * 2 ** ( varied * patches( p, 9 * wide ) );
		// How wide the shape itself is there. (Where its lines are merely far apart, there are others farther off, and it is not narrow.)
		const across = ( far: number ): number => {

			let extent = 0;
			near.each( p, far, ( j ) => { const d = at3( at, j ).map( ( v, c ) => v - p[ c ] ) as unknown as Vec; if ( Math.abs( dot( d, y ) ) < long ) extent = Math.max( extent, Math.abs( dot( d, x ) ) ); } );
			return extent;

		};
		const extent = across( reach ), narrow = 1.8 * extent < wide * size && across( 2.2 * reach ) < 1.2 * extent, how = { x, y, z, swirls, size, fits: narrow ? 1.8 * extent / ( wide * size ) : 1 };
		known.set( i, how );
		return how;

	};

	// It grows from one piece to the next.
	const taken: number[] = [], lie = new Near( at, reach );
	const free = ( i: number, close: number ): boolean => {

		const p = at3( at, i ), own = lies( i );
		let yes = true;
		lie.each( p, 1.1 * reach * 2 ** varied, ( j ) => {

			const its = lies( j ), d = at3( at, j ).map( ( v, c ) => v - p[ c ] ) as unknown as Vec, size = 0.5 * ( own.size + its.size );
			if ( dot( own.z, its.z ) < - 0.3 && Math.abs( dot( d, own.z ) ) > 0.15 * wide ) return false;
			const apart = Math.hypot( dot( d, own.x ) / wide, dot( d, own.y ) * 0.866 / long, dot( d, own.z ) / ( 0.6 * wide ) ) / size;
			yes = apart >= close;
			return ! yes;

		} );
		return yes;

	};
	const lay = ( i: number, queue: number[] ) => {

		taken.push( i );
		lie.add( i );
		queue.push( i );

	};
	const nearest = ( wanted: Vec, within: number ): number => {

		let best = - 1, least = within;
		near.each( wanted, least, ( j, far ) => { if ( far < least ) { best = j; least = far; } } );
		return best;

	};
	// (on something narrow it begins in the middle: all the metal there is round a place draws it that way)
	const amid = ( i: number ): number => {

		for ( let turn = 0; turn < 6; turn ++ ) {

			const p = at3( at, i ), mean = [ 0, 0, 0 ];
			let n = 0;
			near.each( p, 0.7 * reach, ( j ) => { n ++; for ( let c = 0; c < 3; c ++ ) mean[ c ] += at[ j * 3 + c ]; } );
			const there = mean.map( ( v ) => v / n ) as unknown as Vec, off_ = Math.hypot( ...there.map( ( v, c ) => v - p[ c ] ) );
			if ( off_ < 0.12 * wide ) break;
			const next = nearest( there, off_ );
			if ( next < 0 ) break;
			i = next;

		}
		return i;

	};
	for ( let first = 0; first < count && taken.length < most; first ++ ) {

		if ( ! free( first, 1 ) ) continue;
		const begins = amid( first );
		if ( ! free( begins, 1 ) ) continue;
		const queue: number[] = [];
		lay( begins, queue );
		for ( let head = 0; head < queue.length && taken.length < most; head ++ ) {

			const p = at3( at, queue[ head ] ), { x, y, size, fits } = lies( queue[ head ] );
			const beside = ( a: number, b: number ): boolean => {

				const next = nearest( p.map( ( v, c ) => v + ( x[ c ] * a * wide + y[ c ] * b * long ) * size ) as unknown as Vec, 0.45 * wide * size );
				if ( next >= 0 && free( next, CLOSE ) ) lay( next, queue );
				return next >= 0;

			};
			beside( 1, 0 );
			beside( - 1, 0 );
			// (each row lies in the gaps of the one before it; where the shape is as narrow as one piece, straight behind it)
			for ( const b of [ 1, - 1 ] ) if ( fits < 0.75 || ! [ beside( 0.5, b ), beside( - 0.5, b ) ].includes( true ) ) beside( 0, b );

		}

	}

	// How far on each is: along the lines where these lie side by side, else round the axis they go about; and where neither says it, along the way the lines go on the whole.
	const swirling = taken.reduce( ( n, i ) => n + lies( i ).swirls, 0 ) / taken.length > 0.5;
	let apart = 0, pairs = 0;
	for ( let k = 0; k < taken.length; k += Math.ceil( taken.length / 200 ) ) near.each( at3( at, taken[ k ] ), 0.7 * wide, ( j ) => { if ( line[ j ] !== line[ taken[ k ] ] ) { apart += Math.abs( along[ j ] - along[ taken[ k ] ] ); pairs ++; } } );
	const flows = [ 0, 0, 0 ];
	for ( let i = 0; i < count; i ++ ) for ( let c = 0; c < 3; c ++ ) flows[ c ] += places.ahead[ i * 3 + c ];
	const flow = unit( flows.map( ( v, c ) => v + ( c === 1 ? 1e-6 : 0 ) ) as unknown as Vec ), far = taken.map( ( i ) => dot( at3( at, i ), flow ) ), lowest = far.reduce( ( a, b ) => Math.min( a, b ) ), highest = far.reduce( ( a, b ) => Math.max( a, b ) );
	const pieces = new Float32Array( taken.length * PIECE );
	let laid_ = 0;
	taken.forEach( ( i, k ) => {

		const { x, y, z, size, fits } = lies( i ), ahead = at3( places.ahead, i ), own = at3( off, i ), side = cross( ahead, own ), within = ( v: Vec ): Vec => [ dot( v, side ), dot( v, ahead ), dot( v, own ) ];
		const [ px, , pz ] = at3( at, i ), on = swirling ? Math.atan2( pz - middle[ 2 ], px - middle[ 0 ] ) / ( 2 * Math.PI ) + 0.5 : apart / Math.max( pairs, 1 ) < 0.08 ? along[ i ] : ( far[ k ] - lowest ) / Math.max( highest - lowest, 1e-6 );
		// (its end is ragged)
		if ( upTo < 1 && on > upTo + 0.05 * patches( at3( at, i ), 5 * wide ) ) return;
		pieces.set( [ line[ i ], along[ i ], ...turnOf( within( x ), within( y ), within( z ) ), size, on, fits ], laid_ * PIECE );
		laid_ ++;

	} );
	return { pieces, count: laid_ };

}

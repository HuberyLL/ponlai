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
	const whole = runs.reduce( ( a, b ) => a + b, 0 ), step = Math.max( apart, whole / PLACES ), many = runs.map( ( run ) => Math.max( Math.round( run / step ), 1 ) ), most = many.reduce( ( a, b ) => a + b, 0 );
	const out: Places = { count: 0, line: new Float32Array( most ), along: new Float32Array( most ), at: new Float32Array( most * 3 ), ahead: new Float32Array( most * 3 ), off: new Float32Array( most * 3 ) };
	for ( let n = 0; n < lines; n ++ ) {

		const a = first + n * long * 3, leans = ( k: number ) => { const p = a + k * 3; return dot( unit( [ at[ p + 3 ] - at[ p ], at[ p + 4 ] - at[ p + 1 ], at[ p + 5 ] - at[ p + 2 ] ] ), at3( off, p / 3 + 1 ) ); };
		let last = long - 2;
		if ( leans( last ) > STEEP ) while ( last > 0 && leans( last - 1 ) > LIFTS ) last --;
		for ( let j = 0; j < many[ n ]; j ++ ) {

			// (each line begins a little farther on than the one before: places on neighbours do not all lie side by side)
			const along = ( j + ( n * 0.618034 ) % 1 ) / many[ n ], k = Math.min( Math.floor( along * ( long - 1 ) ), long - 2 ), t = along * ( long - 1 ) - k, p = a + k * 3, o = out.count * 3;
			if ( k >= last && last < long - 2 ) break;
			const x = at[ p + 3 ] - at[ p ], y = at[ p + 4 ] - at[ p + 1 ], z = at[ p + 5 ] - at[ p + 2 ], l = Math.sqrt( x * x + y * y + z * z );
			const u = off[ p ] + ( off[ p + 3 ] - off[ p ] ) * t, v = off[ p + 1 ] + ( off[ p + 4 ] - off[ p + 1 ] ) * t, w = off[ p + 2 ] + ( off[ p + 5 ] - off[ p + 2 ] ) * t, up = ( u * x + v * y + w * z ) / ( l * l );
			const a_ = u - x * up, b_ = v - y * up, c_ = w - z * up, m = Math.sqrt( a_ * a_ + b_ * b_ + c_ * c_ );
			out.line[ out.count ] = n;
			out.along[ out.count ++ ] = along;
			out.at[ o ] = at[ p ] + x * t;
			out.at[ o + 1 ] = at[ p + 1 ] + y * t;
			out.at[ o + 2 ] = at[ p + 2 ] + z * t;
			out.ahead[ o ] = x / l;
			out.ahead[ o + 1 ] = y / l;
			out.ahead[ o + 2 ] = z / l;
			out.off[ o ] = a_ / m;
			out.off[ o + 1 ] = b_ / m;
			out.off[ o + 2 ] = c_ / m;

		}

	}
	return out;

}

/** Finds what lies near a place among many. They are in boxes, each a chain from one to the next; no more boxes than so many. */
const BOXES = 1 << 18;
class Near {

	/** those it has found last, and how far off each is, times itself */
	readonly found: Int32Array;
	readonly offs: Float64Array;
	private readonly low = [ Infinity, Infinity, Infinity ];
	private readonly many: number[];
	private readonly first: Int32Array;
	private readonly next: Int32Array;

	constructor( private readonly at: Float32Array, private readonly count: number, private wide: number ) {

		const high = [ - Infinity, - Infinity, - Infinity ];
		for ( let i = 0; i < 3 * count; i ++ ) {

			if ( at[ i ] < this.low[ i % 3 ] ) this.low[ i % 3 ] = at[ i ];
			if ( at[ i ] > high[ i % 3 ] ) high[ i % 3 ] = at[ i ];

		}
		const boxes = () => high.map( ( h, a ) => Math.floor( ( h - this.low[ a ] ) / this.wide ) + 1 );
		while ( boxes().reduce( ( a, b ) => a * b ) > BOXES ) this.wide *= 1.3;
		this.many = boxes();
		this.first = new Int32Array( this.many.reduce( ( a, b ) => a * b ) ).fill( - 1 );
		this.next = new Int32Array( count );
		this.found = new Int32Array( count + 1 );
		this.offs = new Float64Array( count + 1 );

	}

	add( i: number ): void {

		const { at, low, many, wide } = this, box = ( Math.floor( ( at[ i * 3 ] - low[ 0 ] ) / wide ) * many[ 1 ] + Math.floor( ( at[ i * 3 + 1 ] - low[ 1 ] ) / wide ) ) * many[ 2 ] + Math.floor( ( at[ i * 3 + 2 ] - low[ 2 ] ) / wide );
		this.next[ i ] = this.first[ box ];
		this.first[ box ] = i;

	}

	/** All of them (the first is found first). */
	filled(): this {

		for ( let i = this.count - 1; i >= 0; i -- ) this.add( i );
		return this;

	}

	/** How many are no farther than `far` from a place. */
	find( x: number, y: number, z: number, far: number ): number {

		const { at, low, many, wide, first, next, found, offs } = this, u0 = ( x - low[ 0 ] ) / wide, v0 = ( y - low[ 1 ] ) / wide, w0 = ( z - low[ 2 ] ) / wide, r = far / wide, most = far * far;
		const a1 = Math.min( Math.floor( u0 + r ), many[ 0 ] - 1 ), b1 = Math.min( Math.floor( v0 + r ), many[ 1 ] - 1 );
		let n = 0;
		for ( let a = Math.max( Math.floor( u0 - r ), 0 ); a <= a1; a ++ ) for ( let b = Math.max( Math.floor( v0 - r ), 0 ); b <= b1; b ++ ) {

			// (of each row of boxes only those that a ball round the place reaches)
			const u = Math.max( a - u0, u0 - a - 1, 0 ), v = Math.max( b - v0, v0 - b - 1, 0 ), h = Math.sqrt( Math.max( r * r - u * u - v * v, 0 ) ), row = ( a * many[ 1 ] + b ) * many[ 2 ], last = row + Math.min( Math.floor( w0 + h ), many[ 2 ] - 1 );
			for ( let box = row + Math.max( Math.floor( w0 - h ), 0 ); box <= last; box ++ ) for ( let i = first[ box ]; i >= 0; i = next[ i ] ) {

				const u = at[ i * 3 ] - x, v = at[ i * 3 + 1 ] - y, w = at[ i * 3 + 2 ] - z, off = u * u + v * v + w * w;
				// (without a branch: which of them are near enough nobody can guess, and a processor that guesses wrong waits)
				found[ n ] = i;
				offs[ n ] = off;
				n += + ( off <= most );

			}

		}
		return n;

	}

}

/** The way that the fewest of some places lie apart, and how flat they lie: 1 on a plane or a strip of one, 0 as in a ball or a rod; and how broad that plane is. */
const PAIRS = [ [ 0, 1 ], [ 0, 2 ], [ 1, 2 ] ] as const, M = new Float64Array( 9 ), V = new Float64Array( 9 );
function flatness( xx: number, xy: number, xz: number, yy: number, yz: number, zz: number ): { way: Vec; flat: number; broad: number } {

	// (Jacobi's way with a symmetric matrix of three rows)
	M.set( [ xx, xy, xz, xy, yy, yz, xz, yz, zz ] );
	V.set( [ 1, 0, 0, 0, 1, 0, 0, 0, 1 ] );
	const turned = ( m: Float64Array, p: number, q: number, c: number, s: number ) => { const a = m[ p ], b = m[ q ]; m[ p ] = c * a - s * b; m[ q ] = s * a + c * b; };
	for ( let turn = 0; turn < 8; turn ++ ) for ( const [ p, q ] of PAIRS ) {

		if ( Math.abs( M[ p * 3 + q ] ) < 1e-14 ) continue;
		const a = 0.5 * Math.atan2( 2 * M[ p * 3 + q ], M[ q * 4 ] - M[ p * 4 ] ), c = Math.cos( a ), s = Math.sin( a );
		for ( let k = 0; k < 3; k ++ ) turned( M, k * 3 + p, k * 3 + q, c, s );
		for ( let k = 0; k < 3; k ++ ) turned( M, p * 3 + k, q * 3 + k, c, s );
		for ( let k = 0; k < 3; k ++ ) turned( V, k * 3 + p, k * 3 + q, c, s );

	}
	const [ least, next ] = [ 0, 1, 2 ].sort( ( a, b ) => M[ a * 4 ] - M[ b * 4 ] );
	return { way: [ V[ least ], V[ 3 + least ], V[ 6 + least ] ], flat: ( M[ next * 4 ] - M[ least * 4 ] ) / Math.max( M[ next * 4 ], 1e-12 ), broad: Math.sqrt( Math.max( M[ next * 4 ], 0 ) ) };

}

/** What the places round one come to, those that `near` has found last: how far off they are, and that by itself; which way ahead; and which way ahead those that face as it does, and how many these are. */
const SUMS = new Float64Array( 16 );
function gather( { at, ahead, off }: Places, { found }: Near, n: number, i: number ): void {

	const px = at[ i * 3 ], py = at[ i * 3 + 1 ], pz = at[ i * 3 + 2 ], ox = off[ i * 3 ], oy = off[ i * 3 + 1 ], oz = off[ i * 3 + 2 ];
	let mx = 0, my = 0, mz = 0, xx = 0, xy = 0, xz = 0, yy = 0, yz = 0, zz = 0, ex = 0, ey = 0, ez = 0, wx = 0, wy = 0, wz = 0, same = 0;
	for ( let k = 0; k < n; k ++ ) {

		const j = 3 * found[ k ], u = at[ j ] - px, v = at[ j + 1 ] - py, w = at[ j + 2 ] - pz, a = ahead[ j ], b = ahead[ j + 1 ], c = ahead[ j + 2 ], facing = off[ j ] * ox + off[ j + 1 ] * oy + off[ j + 2 ] * oz;
		mx += u;
		my += v;
		mz += w;
		xx += u * u;
		xy += u * v;
		xz += u * w;
		yy += v * v;
		yz += v * w;
		zz += w * w;
		ex += a;
		ey += b;
		ez += c;
		if ( facing < 0.2 ) continue;
		same ++;
		wx += a;
		wy += b;
		wz += c;

	}
	SUMS.set( [ mx, my, mz, xx, xy, xz, yy, yz, zz, ex, ey, ez, wx, wy, wz, same ] );

}

/** How fast a shape bends away from a place, summed over those that face as it does and are farther off than `least`. */
function bends( { off }: Places, { found, offs }: Near, n: number, i: number, least: number ): number {

	const ox = off[ i * 3 ], oy = off[ i * 3 + 1 ], oz = off[ i * 3 + 2 ];
	let sum = 0;
	for ( let k = 0; k < n; k ++ ) {

		const j = 3 * found[ k ], facing = off[ j ] * ox + off[ j + 1 ] * oy + off[ j + 2 ] * oz;
		if ( facing >= 0.2 && offs[ k ] > least * least ) sum += Math.acos( Math.min( facing, 1 ) ) / Math.sqrt( offs[ k ] );

	}
	return sum / 1.3;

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

/** Most places are taken, and it need not be asked how a piece would lie there to know it: how one lies near by tells it too, if the place is so much nearer to a piece than two may be. `SURE`: when that is for any place; `GROWS`: before the next piece is laid beside another, which may be nearer; `BESIDE`: as a place knows it that is no farther off than `ROUND` times `wide`. (A little more of any, and some are held for taken that are not.) */
const SURE = 0.7, GROWS = 0.3, BESIDE = 0.75, ROUND = 0.5;

/** A smooth value from about - 1 to 1 that is another every few times `far`. */
export function patches( x: number, y: number, z: number, far: number ): number {

	const by = 2 * Math.PI / far, a = x * by, b = y * by, c = z * by;
	return ( Math.sin( a + 1.3 * Math.sin( 0.83 * b + 1 ) ) + Math.sin( 1.1 * b + 1.7 * Math.sin( 0.9 * c ) + 2 ) + Math.sin( 0.93 * c + 1.5 * Math.sin( 1.07 * a + 3 ) + 4 ) ) / 2.2;

}

/** How a piece would lie at a place: which way is across it, which ahead and which off; how much smaller it is than the largest; and whether the lines go every way there. */
interface Lies { x: Vec; y: Vec; z: Vec; size: number; swirls: number }

/** Lays pieces over a shape. */
export function laid( shape: Shape, { wide, long, most, varied = 0, upTo = 1 }: Lattice ): Laid {

	const places = placesOf( shape, 0.22 * Math.min( wide, long ) ), { count, line, along, at, ahead, off } = places, reach = Math.max( wide, long );
	if ( count === 0 ) return { pieces: new Float32Array( 0 ), count: 0 };
	const near = new Near( at, count, 0.5 * reach ).filled(), middle = [ 0, 0, 0 ], flows = [ 0, 0, 0 ];
	for ( let i = 0; i < 3 * count; i ++ ) {

		middle[ i % 3 ] += at[ i ] / count;
		flows[ i % 3 ] += ahead[ i ];

	}

	// (Each place has hundreds of others round it: there it goes by plain numbers, and no place is asked twice.)
	const known: ( Lies | undefined )[] = new Array( count );
	const lies = ( i: number ): Lies => {

		const there = known[ i ];
		if ( there ) return there;
		const p = at3( at, i ), own = at3( off, i ), [ px, py, pz ] = p, n = near.find( px, py, pz, reach );
		gather( places, near, n, i );
		let [ mx, my, mz, xx, xy, xz, yy, yz, zz, ex, ey, ez, wx, wy, wz, same ] = SUMS;
		mx /= n;
		my /= n;
		mz /= n;
		const { way: thin, flat: flat_, broad } = flatness( xx / n - mx * mx, xy / n - mx * my, xz / n - mx * mz, yy / n - my * my, yz / n - my * mz, zz / n - mz * mz ), flat = broad > 0.12 * wide ? flat_ : 0;
		// (places on one line alone tell of no plane; and on the edge of something thin a piece does not lie across it: it stands on it, and is the edge)
		const edge = flat > 0.6 && Math.abs( dot( thin, own ) ) < 0.4, z = edge ? thin : own;
		same = Math.max( same, 1 );
		const agree = Math.hypot( wx, wy, wz ) / same, t = Math.min( Math.max( ( agree - TOGETHER[ 0 ] ) / ( TOGETHER[ 1 ] - TOGETHER[ 0 ] ), 0 ), 1 ), swirls = 1 - t * t * ( 3 - 2 * t );
		const round = cross( [ 0.12, 1, 0.3 ], [ px - middle[ 0 ], py - middle[ 1 ], pz - middle[ 2 ] ] ), about = unit( [ round[ 0 ] + 1e-9, round[ 1 ] + 1e-9, round[ 2 ] + 1e-9 ] ), all: Vec = flat > 0.6 ? [ ex / n, ey / n, ez / n ] : [ wx / same, wy / same, wz / same ];
		const goes: Vec = [ all[ 0 ] * ( 1 - swirls ) + about[ 0 ] * swirls, all[ 1 ] * ( 1 - swirls ) + about[ 1 ] * swirls, all[ 2 ] * ( 1 - swirls ) + about[ 2 ] * swirls ], up = dot( goes, z );
		const y = unit( [ goes[ 0 ] - z[ 0 ] * up, goes[ 1 ] - z[ 1 ] * up, goes[ 2 ] - z[ 2 ] * up ] ), x = cross( y, z );
		const least = edge || swirls > 0.5 ? 1 : BENDS / Math.max( bends( places, near, n, i, 0.2 * reach ) / same * wide, 1e-6 ), size = Math.min( Math.max( least, SMALLEST ), 1 ) * 2 ** ( varied * patches( px, py, pz, 9 * wide ) );
		return known[ i ] = { x, y, z, swirls, size };

	};

	/** How much narrower a piece has to be, where the shape itself is narrow. (Where its lines are merely far apart, there are others farther off, and it is not.) */
	const fitting = ( i: number ): number => {

		const { x, y, size } = lies( i ), px = at[ i * 3 ], py = at[ i * 3 + 1 ], pz = at[ i * 3 + 2 ];
		const across = ( far: number, enough: number ): number => {

			const n = near.find( px, py, pz, far ), { found } = near;
			let extent = 0;
			for ( let k = 0; k < n && extent < enough; k ++ ) {

				const j = 3 * found[ k ], u = at[ j ] - px, v = at[ j + 1 ] - py, w = at[ j + 2 ] - pz;
				if ( Math.abs( u * y[ 0 ] + v * y[ 1 ] + w * y[ 2 ] ) < long ) extent = Math.max( extent, Math.abs( u * x[ 0 ] + v * x[ 1 ] + w * x[ 2 ] ) );

			}
			return extent;

		};
		const extent = across( reach, wide * size / 1.8 ), fits = 1.8 * extent / ( wide * size );
		return fits < 1 && across( 2.2 * reach, 1.2 * extent ) < 1.2 * extent ? fits : 1;

	};

	/** How far a place is from a piece as that lies, over how far apart two are to be. */
	const apartIn = ( x: Vec, y: Vec, z: Vec, u: number, v: number, w: number ): number => {

		const a = ( u * x[ 0 ] + v * x[ 1 ] + w * x[ 2 ] ) / wide, b = ( u * y[ 0 ] + v * y[ 1 ] + w * y[ 2 ] ) * 0.866 / long, c = ( u * z[ 0 ] + v * z[ 1 ] + w * z[ 2 ] ) / ( 0.6 * wide );
		return Math.sqrt( a * a + b * b + c * c );

	};

	// It grows from one piece to the next.
	const taken: number[] = [], fits: number[] = [], lie = new Near( at, count, reach ), nearly = new Float32Array( count ).fill( Infinity );
	/** Tells the places round `i` how near they are to piece `j`, over how near two may be, if they lie much as `how` does; over how near is sure. */
	const tell = ( { x, y, z, size }: Lies, j: number, i: number, far: number, sure: number ): void => {

		const n = near.find( at[ i * 3 ], at[ i * 3 + 1 ], at[ i * 3 + 2 ], far ), { found } = near, px = at[ j * 3 ], py = at[ j * 3 + 1 ], pz = at[ j * 3 + 2 ];
		for ( let k = 0; k < n; k ++ ) {

			const o = found[ k ] * 3;
			if ( off[ o ] * z[ 0 ] + off[ o + 1 ] * z[ 1 ] + off[ o + 2 ] * z[ 2 ] > 0.5 ) nearly[ found[ k ] ] = Math.min( nearly[ found[ k ] ], apartIn( x, y, z, at[ o ] - px, at[ o + 1 ] - py, at[ o + 2 ] - pz ) / size / sure );

		}

	};
	/** Whether a piece can lie at a place, no nearer than `close` to any other. */
	const free = ( i: number, close: number ): boolean => {

		const own = lies( i ), { x, y, z } = own, px = at[ i * 3 ], py = at[ i * 3 + 1 ], pz = at[ i * 3 + 2 ], n = lie.find( px, py, pz, 1.1 * reach * 2 ** varied );
		for ( let k = 0; k < n; k ++ ) {

			const j = lie.found[ k ], its = lies( j ), a = at[ j * 3 ] - px, b = at[ j * 3 + 1 ] - py, c = at[ j * 3 + 2 ] - pz;
			if ( dot( z, its.z ) < - 0.3 && Math.abs( a * z[ 0 ] + b * z[ 1 ] + c * z[ 2 ] ) > 0.15 * wide ) continue;
			// (where a shape has no way ahead or off at all, this is no number: nothing lies there)
			if ( apartIn( x, y, z, a, b, c ) >= close * 0.5 * ( own.size + its.size ) ) continue;
			tell( own, j, i, ROUND * wide, BESIDE );
			return false;

		}
		return true;

	};
	const lay = ( i: number ) => {

		taken.push( i );
		fits.push( fitting( i ) );
		lie.add( i );
		tell( lies( i ), i, i, SURE * lies( i ).size * Math.max( wide, long / 0.866 ), SURE );

	};
	const nearest = ( x: number, y: number, z: number, within: number ): number => {

		const n = near.find( x, y, z, within );
		let best = - 1, least = within * within;
		for ( let k = 0; k < n; k ++ ) if ( near.offs[ k ] < least ) {

			best = near.found[ k ];
			least = near.offs[ k ];

		}
		return best;

	};
	// (on something narrow it begins in the middle: all the metal there is round a place draws it that way)
	const amid = ( i: number ): number => {

		for ( let turn = 0; turn < 6; turn ++ ) {

			const [ px, py, pz ] = at3( at, i ), n = near.find( px, py, pz, 0.7 * reach );
			let x = 0, y = 0, z = 0;
			for ( let k = 0; k < n; k ++ ) {

				const j = near.found[ k ] * 3;
				x += at[ j ] / n;
				y += at[ j + 1 ] / n;
				z += at[ j + 2 ] / n;

			}
			const far = Math.hypot( x - px, y - py, z - pz ), next = far < 0.12 * wide ? - 1 : nearest( x, y, z, far );
			if ( next < 0 ) break;
			i = next;

		}
		return i;

	};
	for ( let first = 0; first < count && taken.length < most; first ++ ) {

		if ( nearly[ first ] < 1 || ! free( first, 1 ) ) continue;
		const begins = amid( first );
		if ( ! free( begins, 1 ) ) continue;
		lay( begins );
		for ( let k = taken.length - 1; k < taken.length && taken.length < most; k ++ ) {

			const [ px, py, pz ] = at3( at, taken[ k ] ), { x, y, size } = lies( taken[ k ] );
			const beside = ( a: number, b: number ): boolean => {

				const u = a * wide * size, v = b * long * size, next = nearest( px + x[ 0 ] * u + y[ 0 ] * v, py + x[ 1 ] * u + y[ 1 ] * v, pz + x[ 2 ] * u + y[ 2 ] * v, 0.45 * wide * size );
				if ( next >= 0 && nearly[ next ] > GROWS / SURE && free( next, CLOSE ) ) lay( next );
				return next >= 0;

			};
			beside( 1, 0 );
			beside( - 1, 0 );
			// (each row lies in the gaps of the one before it; where the shape is as narrow as one piece, straight behind it)
			for ( const b of [ 1, - 1 ] ) if ( fits[ k ] < 0.75 || ! [ beside( 0.5, b ), beside( - 0.5, b ) ].includes( true ) ) beside( 0, b );

		}

	}

	// How far on each is: along the lines where these lie side by side, else round the axis they go about; and where neither says it, along the way the lines go on the whole.
	const swirling = taken.reduce( ( n, i ) => n + lies( i ).swirls, 0 ) / taken.length > 0.5;
	let apart = 0, pairs = 0;
	for ( let k = 0; k < taken.length; k += Math.ceil( taken.length / 200 ) ) {

		const i = taken[ k ], n = near.find( at[ i * 3 ], at[ i * 3 + 1 ], at[ i * 3 + 2 ], 0.7 * wide );
		for ( let m = 0; m < n; m ++ ) {

			const j = near.found[ m ];
			if ( line[ j ] === line[ i ] ) continue;
			apart += Math.abs( along[ j ] - along[ i ] );
			pairs ++;

		}

	}
	const flow = unit( [ flows[ 0 ], flows[ 1 ] + 1e-6, flows[ 2 ] ] ), far = taken.map( ( i ) => dot( at3( at, i ), flow ) ), lowest = far.reduce( ( a, b ) => Math.min( a, b ) ), highest = far.reduce( ( a, b ) => Math.max( a, b ) );
	const pieces = new Float32Array( taken.length * PIECE );
	let laid_ = 0;
	taken.forEach( ( i, k ) => {

		const { x, y, z, size } = lies( i ), way = at3( ahead, i ), own = at3( off, i ), side = cross( way, own ), within = ( v: Vec ): Vec => [ dot( v, side ), dot( v, way ), dot( v, own ) ];
		const [ px, py, pz ] = at3( at, i ), on = swirling ? Math.atan2( pz - middle[ 2 ], px - middle[ 0 ] ) / ( 2 * Math.PI ) + 0.5 : apart / Math.max( pairs, 1 ) < 0.08 ? along[ i ] : ( far[ k ] - lowest ) / Math.max( highest - lowest, 1e-6 );
		// (its end is ragged)
		if ( upTo < 1 && on > upTo + 0.05 * patches( px, py, pz, 5 * wide ) ) return;
		pieces.set( [ line[ i ], along[ i ], ...turnOf( within( x ), within( y ), within( z ) ), size, on, fits[ k ] ], laid_ * PIECE );
		laid_ ++;

	} );
	return { pieces, count: laid_ };

}

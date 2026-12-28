// The ways that a discharge takes, grown once for each shape and then lit for a moment at a time (ThunderStrikes.ts).
//
// Air breaks down where the field is strongest, and that is before the tips of what has broken down already: so a
// discharge grows as a tree, never as a net, and the same law makes a stroke with a few limbs, a brush of a hundred hairs
// or a fern of frost, by how strongly it keeps to the best place (Niemeyer, Pietronero and Wiesmann, Fractal Dimension of
// Dielectric Breakdown, 1984). The field is summed up from what has grown so far, a charge at each knot, instead of being
// solved for on a grid (Kim, Sewall, Sud and Lin, Fast Simulation of Laplacian Growth, 2007).
//
// It grows over a cloud of knots strewn evenly: over a shape's own lines, so that it creeps over whatever the shape is and
// goes where that goes; or through the open air, for what leaps. What flows in from all its hairs runs together in its
// limbs and in its trunk, as in a river: so each stretch knows what part of all it carries.
//
// A tree is told by its cloud and its own numbers alone, whenever it grows. So it may grow a little in each frame before
// it is needed (`Growing`): it stops now and then, and goes on when it is asked to.
import type { Shape } from '../Shape.ts';

/** Knots strewn evenly, and those round each. `told`: what the shaders read of one, four numbers: a place in the open air, or which line of a shape it is on and how far along (then `at` is where that is at rest). */
export interface Cloud { count: number; at: Float32Array; off: Float32Array | null; along: Float32Array | null; told: Float32Array; /** how sharp the shape is there: 0 flat, 1 a tip */ sharp: Float32Array; gap: number; /** the neighbours of all knots, `NEAR` of each at most, the nearest first, and how far each is, metres; from where to where those of a knot are; without `knows` those of all are found, with it a knot's are once that has been asked */ near: Int32Array; between: Float64Array; starts: Int32Array; ends: Int32Array; knows?: ( n: number ) => void }
/** Of all stretches those that are one tree's: the largest first, so that a part of them is the same tree with fewer hairs. `thins`: how many of them carry at least a half of all, a quarter, and so on, the trunk's own counted always. `long`: how far it is to its farthest tip along it, and `reach`: how far off that is, metres. */
export interface Tree { root: number; tip: number; first: number; count: number; thins: readonly number[]; long: number; reach: number; /** the knots of its trunk, from its root on */ way: readonly number[] }

/** How one grows: how many stretches, how strongly it keeps to the best place (a whole number), how much rather it goes one way (`toward`: that way; without, the way the shape's lines go, or against it if below 0), how straight it goes on, how many of a knot's neighbours may be its own, and how far off its root it has done, metres. */
export interface Growth { many: number; keeps: number; drawn: number; straight: number; toward?: readonly [ number, number, number ]; crowded: number; until?: number }

/** What grows with many a stop, so that little is done from one to the next. */
export type Growing<T> = Generator<undefined, T, undefined>;
/** Takes the stretches of a tree that has grown, `STRETCH` numbers each, and where they lie among all there are. */
export type Takes = ( first: number, stretches: Float32Array ) => void;

/** Neighbours a knot knows of. */
const NEAR = 14;
/** Numbers to a stretch: from which knot to which, a number of its own, whether the trunk; what part of the whole it carries at either end; how far from the root either end is, metres. */
export const STRETCH = 8;

/** How far one knot is from another. (Written out: it is asked for some hundred thousand times.) */
function apart( at: Float32Array, n: number, m: number ): number {

	const x = at[ n * 3 ] - at[ m * 3 ], y = at[ n * 3 + 1 ] - at[ m * 3 + 1 ], z = at[ n * 3 + 2 ] - at[ m * 3 + 2 ];
	return Math.sqrt( x * x + y * y + z * z );

}

/** After how many places in a row that were taken there is hardly any room left. */
const FULL = 8000;
/** Cells share so many places in a list. Where two have the same one no harm is done, for how far a knot is is asked anyway. */
const SLOTS = 1 << 14;
const slotOf = ( i: number, j: number, k: number ) => ( Math.imul( i, 73856093 ) ^ Math.imul( j, 19349663 ) ^ Math.imul( k, 83492791 ) ) & ( SLOTS - 1 );

/** Numbers by chance, many at once, the same ones that `lots` gives one after the other: where some hundred thousand are asked for that takes a fifth of the time. */
class Lots {

	/** the next ones after each `draw` */
	readonly all = new Float64Array( 3072 );
	private state: number;

	constructor( seed: number ) { this.state = Math.imul( seed + 1, 2654435761 ); }

	draw(): void {

		const { all } = this;
		let s = this.state;
		for ( let i = 0; i < all.length; i ++ ) {

			s = ( Math.imul( s, 1664525 ) + 1013904223 ) | 0;
			let x = Math.imul( s ^ ( s >>> 16 ), 73244475 );
			x = Math.imul( x ^ ( x >>> 16 ), 73244475 );
			all[ i ] = ( ( x ^ ( x >>> 16 ) ) >>> 0 ) / 4294967296;

		}
		this.state = s;

	}

}

/** Places of which none lies within a gap of another. They lie in cells two gaps wide. */
class Strewn {

	count = 0;
	/** exactly where: a hair more or less decides which come after. Behind the last is where one is written that asks for room (no number that is not whole goes through a call here: there are so many that each would be a thing to be cleared away) */
	readonly at: Float64Array;
	/** the knot that came last to a cell, and for each the one that came before it */
	readonly last = new Int32Array( SLOTS ).fill( - 1 );
	readonly before: Int32Array;

	constructor( readonly gap: number, readonly most: number ) {

		this.at = new Float64Array( most * 3 + 3 );
		this.before = new Int32Array( most );

	}

	/** Keeps the place that is written behind the last if there is none within a gap of it, and says - 1; or else which one there is. */
	put(): number {

		const { at, last, before, gap, count } = this, cell = 2 * gap, near = gap * gap, x = at[ count * 3 ], y = at[ count * 3 + 1 ], z = at[ count * 3 + 2 ];
		// (what is nearer than a gap lies in its own cell, or in those on the side of it where the place is)
		const i = Math.floor( x / cell ), j = Math.floor( y / cell ), k = Math.floor( z / cell ), u = Math.floor( ( x - gap ) / cell ) < i ? i - 1 : i + 1, v = Math.floor( ( y - gap ) / cell ) < j ? j - 1 : j + 1, w = Math.floor( ( z - gap ) / cell ) < k ? k - 1 : k + 1;
		for ( let c = 0; c < 8; c ++ ) for ( let n = last[ slotOf( c & 1 ? u : i, c & 2 ? v : j, c & 4 ? w : k ) ]; n >= 0; n = before[ n ] ) {

			const a = at[ n * 3 ] - x, b = at[ n * 3 + 1 ] - y, c = at[ n * 3 + 2 ] - z;
			if ( a * a + b * b + c * c < near ) return n;

		}
		const own = slotOf( i, j, k );
		before[ count ] = last[ own ];
		last[ own ] = count;
		this.count ++;
		return - 1;

	}

}

/** The cells round one, that itself among them. */
const [ ROUND_I, ROUND_J, ROUND_K ] = [ 9, 3, 1 ].map( ( each ) => Int32Array.from( { length: 27 }, ( _, c ) => Math.floor( c / each ) % 3 - 1 ) );

/** The neighbours of places that were strewn: the nearest of each, no farther than two gaps. */
class Neighbours {

	readonly count: number;
	/** where the knots are, as all else has it */
	readonly at: Float32Array;
	readonly near: Int32Array;
	readonly between: Float64Array;
	private readonly reach: number;
	private readonly off: Float64Array | null;
	private readonly exact: Float64Array;
	/** all that share a place in the list side by side, where they are quickly gone through: where those of each begin, who each is and where, and in which cell */
	private readonly starts = new Int32Array( SLOTS + 1 );
	private readonly order: Int32Array;
	private readonly places: Float64Array;
	private readonly cells: Int32Array;
	/** how many of each there are so far, and how far off exactly */
	private readonly many: Uint8Array;
	private readonly fars: Float64Array;
	private readonly far = new Float64Array( 1 );

	/** `off`: which way is off the shape at each. */
	constructor( { count, at, last, before, gap }: Strewn, off: Float64Array | Float32Array | null ) {

		this.count = count;
		this.off = off === null ? null : Float64Array.from( off.subarray( 0, count * 3 ) );
		this.reach = 2 * gap;
		this.exact = at;
		this.at = Float32Array.from( at.subarray( 0, count * 3 ) );
		this.near = new Int32Array( count * NEAR ).fill( - 1 );
		this.between = new Float64Array( count * NEAR );
		this.order = new Int32Array( count );
		this.places = new Float64Array( count * 3 );
		this.cells = new Int32Array( count * 3 );
		this.many = new Uint8Array( count );
		this.fars = new Float64Array( count * NEAR );
		let to = 0;
		for ( let slot = 0; slot < SLOTS; slot ++ ) {

			for ( let n = last[ slot ]; n >= 0; n = before[ n ] ) this.lies( n, to ++ );
			this.starts[ slot + 1 ] = to;

		}

	}

	private lies( n: number, to: number ): void {

		const { exact, order, places, cells, reach } = this;
		order[ to ] = n;
		for ( let a = 0; a < 3; a ++ ) { places[ to * 3 + a ] = exact[ n * 3 + a ]; cells[ to * 3 + a ] = Math.floor( exact[ n * 3 + a ] / reach ); }

	}

	/** Finds those of all knots: each two that are near each other once, from the one of them whose cell comes first. */
	findAll(): this {

		for ( let s = 0; s < this.count; s ++ ) this.among( s, 13, true );
		for ( let n = 0; n < this.count; n ++ ) this.measures( n );
		return this;

	}

	/** Finds those of one knot, and says how many they are. */
	find( n: number ): number {

		// (where it lies in the list)
		let s = this.starts[ slotOf( Math.floor( this.exact[ n * 3 ] / this.reach ), Math.floor( this.exact[ n * 3 + 1 ] / this.reach ), Math.floor( this.exact[ n * 3 + 2 ] / this.reach ) ) ];
		while ( this.order[ s ] !== n ) s ++;
		this.among( s, 0, false );
		this.measures( n );
		return this.many[ n ];

	}

	/** Puts those in the cells round that of a knot, the `s`th of the list, among its nearest, and it among theirs if `both`. The cells are counted from 0 to 26, its own is the 13th: those before `from` are left out, and so is, of its own, what comes before it if `both`. */
	private among( s: number, from: number, both: boolean ): void {

		const { places, starts, order, cells, off, reach } = this, n = order[ s ], x = places[ s * 3 ], y = places[ s * 3 + 1 ], z = places[ s * 3 + 2 ], i0 = cells[ s * 3 ], j0 = cells[ s * 3 + 1 ], k0 = cells[ s * 3 + 2 ], most = reach * reach;
		for ( let c = from; c < 27; c ++ ) {

			const i = i0 + ROUND_I[ c ], j = j0 + ROUND_J[ c ], k = k0 + ROUND_K[ c ], slot = slotOf( i, j, k ), end = starts[ slot + 1 ];
			for ( let o = both && c === 13 ? s + 1 : starts[ slot ]; o < end; o ++ ) {

				const a = places[ o * 3 ] - x, b = places[ o * 3 + 1 ] - y, c = places[ o * 3 + 2 ] - z, d = a * a + b * b + c * c;
				if ( d >= most || o === s || cells[ o * 3 ] !== i || cells[ o * 3 + 1 ] !== j || cells[ o * 3 + 2 ] !== k ) continue;
				// (not through what is thin to its other side)
				const m = order[ o ];
				if ( off !== null && off[ n * 3 ] * off[ m * 3 ] + off[ n * 3 + 1 ] * off[ m * 3 + 1 ] + off[ n * 3 + 2 ] * off[ m * 3 + 2 ] < - 0.3 ) continue;
				this.far[ 0 ] = Math.sqrt( d );
				this.puts( n, m );
				if ( both ) this.puts( m, n );

			}

		}

	}

	/** Puts one that is `far` off among the nearest of another. */
	private puts( n: number, m: number ): void {

		const { near, fars, many } = this, far = this.far[ 0 ], first = n * NEAR;
		let place = first + many[ n ];
		if ( many[ n ] < NEAR ) many[ n ] ++; else if ( far > fars[ -- place ] || ( far === fars[ place ] && m > near[ place ] ) ) return;
		for ( ; place > first && ( fars[ place - 1 ] > far || ( fars[ place - 1 ] === far && near[ place - 1 ] > m ) ); place -- ) { fars[ place ] = fars[ place - 1 ]; near[ place ] = near[ place - 1 ]; }
		fars[ place ] = far;
		near[ place ] = m;

	}

	private measures( n: number ): void { for ( let k = n * NEAR; k < n * NEAR + this.many[ n ]; k ++ ) this.between[ k ] = apart( this.at, n, this.near[ k ] ); }

	/** How sharp the shape is at a knot: how far all its neighbours lie to one side of it. */
	sharpness( n: number ): number {

		const { exact, near, fars } = this, many = this.many[ n ], x = exact[ n * 3 ], y = exact[ n * 3 + 1 ], z = exact[ n * 3 + 2 ];
		let u = 0, v = 0, w = 0;
		for ( let k = n * NEAR; k < n * NEAR + many; k ++ ) {

			const m = near[ k ] * 3, far = fars[ k ];
			u += ( exact[ m ] - x ) / far / many;
			v += ( exact[ m + 1 ] - y ) / far / many;
			w += ( exact[ m + 2 ] - z ) / far / many;

		}
		return Math.min( 1, Math.hypot( u, v, w ) * 1.4 );

	}

}

/** Places thrown at a shape's lines, as it is halfway through its moments, until there is no more room: which line each is on, and how far along. */
class Thrown {

	readonly all: Strewn;
	/** which way is off the shape at each place, and which along its lines; and its line, and how far along that */
	readonly off: Float64Array;
	readonly along: Float32Array;
	readonly told: Float32Array;
	private readonly many: number;
	private readonly spans: number;
	private readonly from: number;
	/** Most places are refused, and those need not even be looked at: of each short bit of a line it is known if all of it lies within a gap of one knot. So many bits there are between two points of a line */
	private readonly bits: number;
	private readonly full: Uint8Array;

	constructor( private readonly shape: Shape, gap: number, most: number ) {

		const { at, long, moments = 1 } = shape;
		this.all = new Strewn( gap, most );
		this.off = new Float64Array( most * 3 );
		this.along = new Float32Array( most * 3 );
		this.told = new Float32Array( most * 4 );
		this.many = at.length / 3 / long / moments;
		this.spans = long - 1;
		this.from = ( moments >> 1 ) * this.many * long;
		let far = 0;
		for ( let line = 0; line < this.many; line ++ ) far += apart( at, this.from + line * long + ( long >> 1 ), this.from + line * long + ( long >> 1 ) - 1 ) / this.many;
		this.bits = Math.min( Math.max( Math.round( 5 * far / gap ), 1 ), 12 );
		this.full = new Uint8Array( this.many * this.spans * this.bits );
		const lot = new Lots( 17 );
		for ( let left = 12 * most, room = FULL; left > 0 && room > 0 && this.all.count < most; left -= lot.all.length / 2 ) { lot.draw(); room = this.throws( lot.all, left, room, most ); }

	}

	/** Throws one place after another, two numbers each, `left` at most, until there are `most` or so many in a row were refused that none is left of `room`; gives what is. */
	private throws( lot: Float64Array, left: number, room: number, most: number ): number {

		const { all, full, many, spans, bits } = this, end = Math.min( lot.length, 2 * left );
		for ( let l = 0; l < end && room > 0 && all.count < most; l += 2 ) {

			const line = Math.floor( lot[ l ] * many );
			room = full[ line * spans * bits + Math.floor( lot[ l + 1 ] * spans * bits ) ] === 0 && this.puts( line, lot, l + 1 ) ? FULL : room - 1;

		}
		return room;

	}

	/** Whether there is room for a place on a line, as far along as the `n`th of these says. */
	private puts( line: number, alongs: Float64Array, n: number ): boolean {

		const { all, shape: { at, long }, spans } = this, { count } = all, along = alongs[ n ], x = along * spans, i = Math.floor( x ), t = x - i, a = ( this.from + line * long + i ) * 3;
		for ( let k = 0; k < 3; k ++ ) all.at[ count * 3 + k ] = at[ a + k ] + ( at[ a + 3 + k ] - at[ a + k ] ) * t;
		const by = all.put(), free = by < 0;
		if ( free ) this.lies( count, line, alongs, n );
		this.fills( line, Math.floor( x * this.bits ), free ? count : by, 1 );
		this.fills( line, Math.floor( x * this.bits ) - 1, free ? count : by, - 1 );
		return free;

	}

	/** Writes down what is known of a place that is kept. */
	private lies( to: number, line: number, alongs: Float64Array, n: number ): void {

		const { shape: { at, off, long }, off: offs, along, told } = this, x = alongs[ n ] * this.spans, i = Math.floor( x ), t = x - i, p = this.from + line * long + i, far = Math.max( apart( at, p, p + 1 ), 1e-9 );
		for ( let k = 0; k < 3; k ++ ) {

			const a = p * 3 + k;
			offs[ to * 3 + k ] = off[ a ] + ( off[ a + 3 ] - off[ a ] ) * t;
			along[ to * 3 + k ] = ( at[ a + 3 ] - at[ a ] ) / far;

		}
		told[ to * 4 ] = line;
		told[ to * 4 + 1 ] = alongs[ n ];

	}

	/** Writes down which bits of a line from one on, one way or the other, lie all within a gap of a knot. */
	private fills( line: number, from: number, by: number, way: number ): void {

		const { full, bits, spans, all: { at: knots, gap }, shape: { at, long } } = this, row = line * spans * bits, x = knots[ by * 3 ], y = knots[ by * 3 + 1 ], z = knots[ by * 3 + 2 ], sure = gap * gap * ( 1 - 1e-9 );
		for ( let b = from; b >= 0 && b < spans * bits && full[ row + b ] === 0; b += way ) {

			const i = Math.floor( b / bits ), a = ( this.from + line * long + i ) * 3, s = ( b - i * bits ) / bits, t = s + 1 / bits, px = at[ a ] - x, py = at[ a + 1 ] - y, pz = at[ a + 2 ] - z, qx = at[ a + 3 ] - at[ a ], qy = at[ a + 4 ] - at[ a + 1 ], qz = at[ a + 5 ] - at[ a + 2 ];
			if ( ( px + qx * s ) ** 2 + ( py + qy * s ) ** 2 + ( pz + qz * s ) ** 2 >= sure || ( px + qx * t ) ** 2 + ( py + qy * t ) ** 2 + ( pz + qz * t ) ** 2 >= sure ) return;
			full[ row + b ] = 1;

		}

	}

}

/** Which knots lie outside, 1, with no more than one neighbour farther out: all else is inside. */
function outsideOf( { count, at, near, between }: Neighbours, off: Float32Array ): Uint8Array {

	const outside = new Uint8Array( count );
	for ( let n = 0; n < count; n ++ ) {

		let out = 0;
		for ( let k = n * NEAR; k < n * NEAR + NEAR && near[ k ] >= 0; k ++ ) {

			const m = near[ k ];
			if ( ( at[ m * 3 ] - at[ n * 3 ] ) * off[ n * 3 ] + ( at[ m * 3 + 1 ] - at[ n * 3 + 1 ] ) * off[ n * 3 + 1 ] + ( at[ m * 3 + 2 ] - at[ n * 3 + 2 ] ) * off[ n * 3 + 2 ] > 0.6 * between[ k ] ) out ++;

		}
		if ( out < 2 ) outside[ n ] = 1;

	}
	return outside;

}

/** Those that hang together, one part after the other. Bits that hang on nothing are left out: a discharge there would hang in the air. */
function wholeOf( { count, near }: Neighbours, left: Uint8Array ): Int32Array {

	const whole = new Int32Array( count );
	let many = 0, all = 0;
	for ( let n = 0; n < count; n ++ ) all += left[ n ];
	for ( let first = 0; first < count; first ++ ) {

		if ( left[ first ] === 0 ) continue;
		let end = many;
		whole[ end ++ ] = first;
		left[ first ] = 0;
		for ( let i = many; i < end; i ++ ) for ( let k = whole[ i ] * NEAR; k < whole[ i ] * NEAR + NEAR && near[ k ] >= 0; k ++ ) if ( left[ near[ k ] ] === 1 ) { left[ near[ k ] ] = 0; whole[ end ++ ] = near[ k ]; }
		if ( end - many > Math.min( 40, 0.1 * all ) ) many = end;

	}
	return whole.subarray( 0, many );

}

/** Places over a shape's skin, a gap apart: wherever its lines are, but for what lies inside, with more of it farther out. */
interface Lain { all: Strewn; off: Float32Array; along: Float32Array; told: Float32Array }
function lain( shape: Shape, gap: number, most: number ): Lain {

	const { all: thrown, off: offs, along, told } = new Thrown( shape, gap, most ), beside = new Neighbours( thrown, offs ).findAll(), off = Float32Array.from( offs.subarray( 0, thrown.count * 3 ) ), whole = wholeOf( beside, outsideOf( beside, off ) );
	const all = new Strewn( gap, whole.length ), out = { all, off: new Float32Array( whole.length * 3 ), along: new Float32Array( whole.length * 3 ), told: new Float32Array( whole.length * 4 ) };
	for ( let i = 0; i < whole.length; i ++ ) moved( { all: thrown, off, along, told }, whole[ i ], beside.at, out );
	return out;

}

/** Puts one of some places among others, if there is room. */
function moved( from: Lain, n: number, at: Float32Array, { all, off, along, told }: Lain ): void {

	const to = all.count;
	for ( let k = 0; k < 3; k ++ ) all.at[ to * 3 + k ] = at[ n * 3 + k ];
	if ( all.put() >= 0 ) return;
	for ( let k = 0; k < 3; k ++ ) { off[ to * 3 + k ] = from.off[ n * 3 + k ]; along[ to * 3 + k ] = from.along[ n * 3 + k ]; }
	for ( let k = 0; k < 4; k ++ ) told[ to * 4 + k ] = from.told[ n * 4 + k ];

}

/** Knots over a shape, a few fingers apart; `closer`: how far apart they shall be if that has made so many, no more than they were. */
export function over( shape: Shape, wide: number, most: number, closer: ( count: number ) => number ): Cloud {

	const rough = lain( shape, wide, most ), gap = closer( rough.all.count ), { all, off, along, told: tolds } = gap < wide ? lain( shape, gap, most ) : rough, beside = new Neighbours( all, off ).findAll(), { count, at, near, between } = beside, told = tolds.slice( 0, count * 4 ), sharp = new Float32Array( count );
	for ( let n = 0; n < count; n ++ ) sharp[ n ] = beside.sharpness( n );
	if ( ( shape.moments ?? 1 ) > 1 ) partedBy( shape, told, near, gap );
	return { count, at, ...packed( near, between ), sharp, off: off.slice( 0, count * 3 ), along: along.slice( 0, count * 3 ), told, gap };

}

/** The neighbours of all knots side by side, without the places that are empty: they are gone through over and over. */
function packed( near: Int32Array, between: Float64Array ): Pick<Cloud, 'near' | 'between' | 'starts' | 'ends'> {

	const count = near.length / NEAR, all = new Int32Array( near.length ), far = new Float64Array( near.length ), starts = new Int32Array( count ), ends = new Int32Array( count );
	let to = 0;
	for ( let n = 0; n < count; n ++ ) {

		starts[ n ] = to;
		for ( let k = n * NEAR; k < n * NEAR + NEAR; k ++ ) if ( near[ k ] >= 0 ) { all[ to ] = near[ k ]; far[ to ++ ] = between[ k ]; }
		ends[ n ] = to;

	}
	return { near: all, between: far, starts, ends };

}

/** Lines that lie side by side now and draw apart at another moment, as those of two feathers do, are not one skin; but each part hangs from the rest where it stays closest to it. */
function partedBy( { at, long, moments = 1 }: Shape, told: Float32Array, near: Int32Array, gap: number ): void {

	const count = told.length / 4, lines = at.length / 3 / long / moments, was = near.slice(), drift = new Float32Array( near.length ), often = Int32Array.from( [ moments >> 1, ...[ 0.12, 0.3, 0.7, 0.88 ].map( ( part ) => Math.floor( part * moments ) ) ], ( moment ) => moment * lines * long ), part = new Int32Array( count );
	for ( let n = 0; n < count; n ++ ) part[ n ] = n;
	for ( let n = 0; n < count; n ++ ) { drifted( n, at, told, near, often, long, drift ); hangs( n, near, drift, 4 * gap, part ); }
	const cut: number[] = [];
	for ( let i = 0; i < near.length; i ++ ) if ( drift[ i ] > 4 * gap ) { near[ i ] = - 1; if ( drift[ i ] <= 12 * gap && partOf( part, Math.floor( i / NEAR ) ) !== partOf( part, was[ i ] ) ) cut.push( i ); }
	for ( const i of cut.sort( ( a, b ) => drift[ a ] - drift[ b ] || a - b ) ) {

		const n = Math.floor( i / NEAR ), m = was[ i ];
		if ( partOf( part, n ) === partOf( part, m ) ) continue;
		part[ partOf( part, n ) ] = partOf( part, m );
		near[ i ] = m;
		for ( let k = m * NEAR; k < m * NEAR + NEAR; k ++ ) if ( was[ k ] === n ) near[ k ] = n;

	}

}

/** How far a knot draws apart from each of its neighbours at the most, at other moments than the first of those told. */
function drifted( n: number, at: Float32Array, told: Float32Array, near: Int32Array, often: Int32Array, long: number, drift: Float32Array ): void {

	const line = told[ n * 4 ], where = line * long + Math.round( told[ n * 4 + 1 ] * ( long - 1 ) );
	for ( let i = n * NEAR; i < n * NEAR + NEAR && near[ i ] >= 0; i ++ ) {

		const aside = ( told[ near[ i ] * 4 ] - line ) * long * 3;
		if ( aside === 0 ) continue;
		let now = 0, most = 0;
		for ( let m = 0; m < often.length; m ++ ) {

			const p = ( often[ m ] + where ) * 3, x = at[ p ] - at[ p + aside ], y = at[ p + 1 ] - at[ p + aside + 1 ], z = at[ p + 2 ] - at[ p + aside + 2 ], far = Math.sqrt( x * x + y * y + z * z );
			if ( m === 0 ) now = far; else most = Math.max( most, Math.abs( far - now ) );

		}
		drift[ i ] = most;

	}

}

/** Which part a knot belongs to: each says one that is of the same, and the last of them itself. */
function partOf( part: Int32Array, n: number ): number {

	while ( part[ n ] !== n ) n = part[ n ] = part[ part[ n ] ];
	return n;

}

/** Makes a knot one part with those neighbours that do not draw apart from it. */
function hangs( n: number, near: Int32Array, drift: Float32Array, most: number, part: Int32Array ): void {

	for ( let i = n * NEAR; i < n * NEAR + NEAR && near[ i ] >= 0; i ++ ) if ( drift[ i ] <= most ) part[ partOf( part, n ) ] = partOf( part, near[ i ] );

}

/** Knots in the open air, for what leaps from 0 up to about 1: far more room than it needs, so that nothing but its own field bends it. `slim`: how wide that is, over how high. */
export function above( slim: number, gap: number, most: number, seed: number ): Cloud {

	const lot = new Lots( seed ), all = new Strewn( gap, most );
	all.put();
	for ( let thrown = 0, room = FULL; thrown < 6 * most && room > 0 && all.count < most; ) {

		lot.draw();
		for ( let l = 0; l < lot.all.length && thrown < 6 * most && room > 0 && all.count < most; l += 3, thrown ++ ) {

			// (instead of the first there is the one where all begins)
			if ( thrown === 0 ) continue;
			const y = 1.3 * Math.cbrt( lot.all[ l ] ) - 0.02, far = ( 0.05 + slim * Math.max( y, 0 ) ) * Math.sqrt( lot.all[ l + 1 ] ), a = 2 * Math.PI * lot.all[ l + 2 ];
			all.at[ all.count * 3 ] = Math.cos( a ) * far;
			all.at[ all.count * 3 + 1 ] = y;
			all.at[ all.count * 3 + 2 ] = Math.sin( a ) * far;
			room = all.put() < 0 ? FULL : room - 1;

		}

	}
	// (there are far more than what grows here ever comes to: the neighbours of each are found when it does)
	const beside = new Neighbours( all, null ), { count, at, near, between } = beside, told = new Float32Array( count * 4 ), starts = new Int32Array( count ), ends = new Int32Array( count );
	for ( let n = 0; n < count; n ++ ) { starts[ n ] = n * NEAR; for ( let a = 0; a < 3; a ++ ) told[ n * 4 + a ] = at[ n * 3 + a ]; }
	return { count, at, near, between, starts, ends, sharp: new Float32Array( count ), off: null, along: null, told, gap, knows: ( n ) => { if ( ends[ n ] === 0 ) ends[ n ] = starts[ n ] + beside.find( n ); } };

}

/** How many stretches grow from one stop to the next. */
const STOPS = 16;

/** Where one tree grows over a cloud. */
class Bed {

	/** the knots that are its own, in their order, from which one each comes and how far it is from there; - 2 for all that are not */
	readonly grown: Int32Array;
	readonly parent: Int32Array;
	readonly back: Float64Array;
	all = 0;
	/** what it may grow to next: which knots, where they are, how strong the field is there, and how good a place each is by itself; and how good they are now, each summed up on those before it */
	readonly edge: Int32Array;
	readonly places: Float64Array;
	readonly field: Float64Array;
	readonly luck: Float64Array;
	readonly odds: Float64Array;
	edges = 0;
	/** the weakest and the strongest the field is there, unless one of those that had them has been taken away since */
	private low = Infinity;
	private high = - Infinity;
	private known = false;
	/** which of those a knot is, one more than that, and how many of its neighbours are grown */
	readonly where: Int32Array;
	readonly beside: Uint8Array;

	constructor( private readonly cloud: Cloud, private readonly root: number, private readonly growth: Growth, private readonly lot: () => number ) {

		const { count } = cloud;
		this.grown = new Int32Array( growth.many + 1 );
		this.parent = new Int32Array( count ).fill( - 2 );
		this.back = new Float64Array( count );
		this.edge = new Int32Array( count );
		this.places = new Float64Array( count * 3 );
		this.field = new Float64Array( count );
		this.luck = new Float64Array( count );
		this.odds = new Float64Array( count );
		this.where = new Int32Array( count );
		this.beside = new Uint8Array( count );
		this.joins( root, - 1 );

	}

	/** Whether there is anything left for it to grow to. */
	get goesOn(): boolean {

		const { all, grown, root, cloud: { at }, growth: { many, until = Infinity } } = this;
		return all <= many && this.edges > 0 && apart( at, grown[ all - 1 ], root ) < until;

	}

	/** Grows by one stretch. */
	grow(): void {

		const { edge, odds, parent, back, cloud: { at, near, between, starts, ends, gap, knows } } = this, pick = this.lot() * this.weighs();
		let i = 0;
		while ( i < this.edges - 1 && odds[ i ] < pick ) i ++;
		// (it goes on from the neighbour from which it has to bend least)
		const m = edge[ i ];
		knows?.( m );
		let best = - 1, well = - Infinity;
		for ( let k = starts[ m ]; k < ends[ m ]; k ++ ) {

			const n = near[ k ];
			if ( parent[ n ] === - 2 ) continue;
			const p = parent[ n ], d = Math.max( back[ n ], 1e-9 ), far = between[ k ], good = ( p < 0 ? 1 : ( ( at[ m * 3 ] - at[ n * 3 ] ) * ( ( at[ n * 3 ] - at[ p * 3 ] ) / d ) + ( at[ m * 3 + 1 ] - at[ n * 3 + 1 ] ) * ( ( at[ n * 3 + 1 ] - at[ p * 3 + 1 ] ) / d ) + ( at[ m * 3 + 2 ] - at[ n * 3 + 2 ] ) * ( ( at[ n * 3 + 2 ] - at[ p * 3 + 2 ] ) / d ) ) / Math.max( far, 1e-9 ) ) - 0.5 * far / gap;
			if ( good > well ) { well = good; best = n; }

		}
		this.drops( i );
		if ( best >= 0 ) this.joins( m, best );

	}

	/** Sums up how good all places are that it may grow to. */
	private weighs(): number {

		const { field, luck, odds, edges, growth: { keeps } } = this;
		let sum = 0;
		if ( ! this.known ) { this.low = field.subarray( 0, edges ).reduce( ( a, b ) => Math.min( a, b ) ); this.high = field.subarray( 0, edges ).reduce( ( a, b ) => Math.max( a, b ) ); }
		const { low, high } = this, wide = 1 / Math.max( high - low, 1e-9 );
		for ( let k = 0; k < edges; k ++ ) {

			const good = ( field[ k ] - low ) * wide + 1e-3;
			let by = luck[ k ];
			for ( let times = 0; times < keeps; times ++ ) by *= good;
			odds[ k ] = sum += by;

		}
		return sum;

	}

	private drops( i: number ): void {

		const { edge, places, field, luck, where } = this, last = -- this.edges;
		where[ edge[ i ] ] = 0;
		if ( field[ i ] === this.low || field[ i ] === this.high ) this.known = false;
		if ( i === last ) return;
		edge[ i ] = edge[ last ];
		field[ i ] = field[ last ];
		luck[ i ] = luck[ last ];
		for ( let a = 0; a < 3; a ++ ) places[ i * 3 + a ] = places[ last * 3 + a ];
		where[ edge[ i ] ] = i + 1;

	}

	/** Makes a knot its own that comes from another: the field falls all round it, and there is more that it may grow to. */
	private joins( n: number, from: number ): void {

		const { parent, back, where, beside, growth: { crowded }, cloud: { at, near, starts, ends, knows } } = this;
		parent[ n ] = from;
		back[ n ] = from < 0 ? 0 : apart( at, n, from );
		this.grown[ this.all ++ ] = n;
		knows?.( n );
		this.weakens( n );
		for ( let k = starts[ n ]; k < ends[ n ]; k ++ ) {

			const m = near[ k ];
			if ( parent[ m ] !== - 2 ) continue;
			if ( ++ beside[ m ] > crowded ) { if ( where[ m ] > 0 ) this.drops( where[ m ] - 1 ); } else if ( where[ m ] === 0 ) this.opens( m, n );

		}

	}

	/** What the charge at a knot takes of the field everywhere else. */
	private weakens( n: number ): void {

		const { places, field, edges, cloud: { at, gap } } = this, half = 0.5 * gap, x = at[ n * 3 ], y = at[ n * 3 + 1 ], z = at[ n * 3 + 2 ];
		let low = Infinity, high = - Infinity;
		for ( let i = 0; i < edges; i ++ ) {

			const a = x - places[ i * 3 ], b = y - places[ i * 3 + 1 ], c = z - places[ i * 3 + 2 ], v = field[ i ] + ( 1 - half / Math.max( Math.sqrt( a * a + b * b + c * c ), half ) );
			field[ i ] = v;
			if ( v < low ) low = v;
			if ( v > high ) high = v;

		}
		this.low = low;
		this.high = high;
		this.known = true;

	}

	/** A knot it may grow to from now on, beside one that is its own. */
	private opens( m: number, n: number ): void {

		const { root, grown, all, parent, back, edges, places, cloud: { at, along, gap }, growth: { toward, drawn, straight } } = this, half = 0.5 * gap, x = at[ m * 3 ], y = at[ m * 3 + 1 ], z = at[ m * 3 + 2 ], p = parent[ n ];
		const goes = ( ( x - at[ root * 3 ] ) * ( toward ? toward[ 0 ] : along ? along[ m * 3 ] : 0 ) + ( y - at[ root * 3 + 1 ] ) * ( toward ? toward[ 1 ] : along ? along[ m * 3 + 1 ] : 1 ) + ( z - at[ root * 3 + 2 ] ) * ( toward ? toward[ 2 ] : along ? along[ m * 3 + 2 ] : 0 ) ) / Math.max( apart( at, root, m ), 1e-9 );
		// (it goes on rather the way it came: long straight parts and now and then a sharp turn, and limbs that leave at a narrow angle)
		let on = 1;
		if ( p >= 0 ) { const d = 1 / Math.max( back[ n ], 1e-9 ); on = 0.5 + 0.5 * ( ( ( x - at[ n * 3 ] ) * ( ( at[ n * 3 ] - at[ p * 3 ] ) * d ) + ( y - at[ n * 3 + 1 ] ) * ( ( at[ n * 3 + 1 ] - at[ p * 3 + 1 ] ) * d ) + ( z - at[ n * 3 + 2 ] ) * ( ( at[ n * 3 + 2 ] - at[ p * 3 + 2 ] ) * d ) ) / Math.max( apart( at, n, m ), 1e-9 ) ); }
		// (what has grown long ago is far off, where the field is smooth: a few of its charges stand for all)
		const step = Math.ceil( all / 48 );
		let sum = 0, asked = 0;
		for ( let g = all - 1; g >= 0; g -= step, asked ++ ) { const o = grown[ g ] * 3, a = at[ o ] - x, b = at[ o + 1 ] - y, c = at[ o + 2 ] - z; sum += 1 - half / Math.max( Math.sqrt( a * a + b * b + c * c ), half ); }
		this.edge[ edges ] = m;
		places[ edges * 3 ] = x;
		places[ edges * 3 + 1 ] = y;
		places[ edges * 3 + 2 ] = z;
		this.luck[ edges ] = ( 0.25 + 1.5 * this.lot() ) * Math.max( 1 + drawn * goes, 0.02 ) ** 3 * Math.max( on, 0.05 ) ** straight;
		const field = this.field[ edges ] = sum * all / asked;
		this.low = Math.min( this.low, field );
		this.high = Math.max( this.high, field );
		this.where[ m ] = ++ this.edges;

	}

}

/** Grows one tree over a cloud from a knot on; `first`: where its stretches are to lie among all. */
export function* branched( cloud: Cloud, root: number, growth: Growth, lot: () => number, first: number, takes: Takes ): Growing<Tree> {

	const bed = new Bed( cloud, root, growth, lot );
	for ( let turn = 1; bed.goesOn; turn ++ ) { if ( turn % STOPS === 0 ) yield; bed.grow(); }
	yield;
	return told( cloud, bed.grown.subarray( 0, bed.all ), bed.parent, bed.back, lot, first, takes );

}

/** Writes down what has grown: from its tips back, what each stretch carries, and from its root on, how far it is there. `back`: how far each knot is from the one it comes from. */
function told( { count, at }: Cloud, grown: Int32Array, parent: Int32Array, back: Float64Array, lot: () => number, first: number, takes: Takes ): Tree {

	const root = grown[ 0 ], all = grown.length, carries = new Int32Array( count ), long = new Float64Array( count ), trunk = new Uint8Array( count ), heir = new Int32Array( count ).fill( - 1 );
	for ( const n of grown ) carries[ n ] = 1;
	for ( let i = all - 1; i > 0; i -- ) carries[ parent[ grown[ i ] ] ] += carries[ grown[ i ] ];
	let tip = root, reach = 0, longest = 0;
	for ( let i = 1; i < all; i ++ ) {

		const n = grown[ i ], far = apart( at, n, root );
		long[ n ] = long[ parent[ n ] ] + back[ n ];
		if ( long[ n ] > longest ) longest = long[ n ];
		if ( far > reach ) { reach = far; tip = n; }

	}
	const way: number[] = [];
	for ( let n = tip; n !== root; n = parent[ n ] ) { trunk[ n ] = 1; way.push( n ); }
	way.push( root );
	way.reverse();
	// (the largest limb goes on as wide as what it comes from; the others begin as narrow as they are)
	const others = grown.slice( 1 );
	for ( const n of others ) { const p = parent[ n ], h = heir[ p ]; if ( h < 0 || trunk[ n ] || ( ! trunk[ h ] && carries[ n ] > carries[ h ] ) ) heir[ p ] = n; }
	const stretches = new Float32Array( others.length * STRETCH ), whole = new Uint32Array( stretches.buffer ), thins = new Array<number>( 10 ).fill( 0 );
	others.sort( ( a, b ) => trunk[ b ] - trunk[ a ] || carries[ b ] - carries[ a ] || a - b ).forEach( ( n, i ) => {

		// (which knots it joins are whole numbers)
		const p = parent[ n ], own = carries[ n ] / all, o = i * STRETCH;
		whole[ o ] = p;
		whole[ o + 1 ] = n;
		whole[ o + 2 ] = Math.floor( lot() * 65536 );
		whole[ o + 3 ] = trunk[ n ];
		stretches[ o + 4 ] = heir[ p ] === n ? carries[ p ] / all : own;
		stretches[ o + 5 ] = own;
		stretches[ o + 6 ] = long[ p ];
		stretches[ o + 7 ] = long[ n ];
		for ( let k = 0; k < thins.length; k ++ ) if ( trunk[ n ] || own >= 0.5 ** ( k + 1 ) ) thins[ k ] ++;

	} );
	takes( first, stretches );
	return { root, tip, first, count: others.length, thins, long: longest, reach, way };

}

/** The easiest ways from some knots to all others: how far it is to each that way, and from which one comes to it; the last that is come to, and how many are. */
interface Ways { long: Float32Array; by: Int32Array; last: number; met: number }
/** Finds them, `hard` telling how hard it is to pass a knot. It has done when it has come to the knot `to`, if one is told: what lies before that is found by then. */
function easiest( { count, near, between, starts, ends: tails, gap }: Cloud, from: readonly number[], hard: Float64Array, to = - 1 ): Ways {

	// (sorted roughly, by a third of a gap: what comes a little too late is put right when it does. A shelf holds those that
	// came to it, in their order: which was the first, and for each the next)
	const long = new Float32Array( count ).fill( Infinity ), by = new Int32Array( count ).fill( - 1 ), done = new Uint8Array( count );
	let heads = new Int32Array( 1024 ).fill( - 1 ), ends = new Int32Array( 1024 ), knots = new Int32Array( count * 2 + from.length ), nexts = new Int32Array( knots.length ), used = 0, top = 0, last = from[ 0 ], met = 0;
	for ( const n of from ) { long[ n ] = 0; knots[ used ] = n; nexts[ used ] = used + 1; used ++; }
	nexts[ used - 1 ] = - 1;
	heads[ 0 ] = 0;
	ends[ 0 ] = used - 1;
	for ( let shelf = 0; shelf <= top; shelf ++ ) for ( let i = heads[ shelf ]; i >= 0; i = nexts[ i ] ) {

		const n = knots[ i ];
		if ( done[ n ] ) continue;
		done[ n ] = 1;
		met ++;
		last = n;
		if ( n === to ) return { long, by, last, met };
		const so = long[ n ], tail = tails[ n ];
		for ( let k = starts[ n ]; k < tail; k ++ ) {

			const m = near[ k ], way = so + between[ k ] * hard[ m ];
			if ( way >= long[ m ] || done[ m ] ) continue;
			long[ m ] = way;
			by[ m ] = n;
			const on = Math.max( Math.floor( 3 * way / gap ), shelf );
			if ( on >= heads.length ) { heads = more( heads, 2 * on, - 1 ); ends = more( ends, 2 * on, 0 ); }
			if ( used === knots.length ) { knots = more( knots, 2 * used, 0 ); nexts = more( nexts, 2 * used, 0 ); }
			knots[ used ] = m;
			nexts[ used ] = - 1;
			if ( heads[ on ] < 0 ) heads[ on ] = used; else nexts[ ends[ on ] ] = used;
			ends[ on ] = used ++;
			if ( on > top ) top = on;

		}

	}
	return { long, by, last, met };

}

/** The same list with more room, filled with something. */
function more( list: Int32Array, room: number, by: number ): Int32Array<ArrayBuffer> {

	const all = new Int32Array( room ).fill( by, list.length );
	all.set( list );
	return all;

}

const back = ( by: Int32Array, to: number ): number[] => { const way = [ to ]; while ( by[ way[ way.length - 1 ] ] >= 0 ) way.push( by[ way[ way.length - 1 ] ] ); return way.reverse(); };

/** How hard it is to pass each knot once those nearer than `near` to a post of a way are all but shut; `far`: how far along the way each post is. */
function shut( at: Float32Array, hard: Float64Array, posts: Int32Array, far: Float64Array, near: number ): Float64Array {

	const out = hard.slice();
	for ( let n = 0; n < out.length; n ++ ) for ( let i = 0; i < posts.length; ) {

		// (as far as one post is from being near enough, so far along the way no other can be)
		const d = apart( at, n, posts[ i ] ), to = far[ i ] + ( d - near ) * ( 1 - 1e-9 );
		if ( d < near ) { out[ n ] *= 40; break; }
		do i ++; while ( i < posts.length && far[ i ] < to );

	}
	return out;

}

/** The easiest way from one knot to another; where the shape closes on itself it comes back the other way. `known`: the easiest ways from the first, if they are. */
function* there( cloud: Cloud, a: number, b: number, hard: Float64Array, known?: Ways ): Growing<number[]> {

	const { at } = cloud, { long, by } = known ?? easiest( cloud, [ a ], hard, b ), out = back( by, b ), far = out.map( () => 0 );
	if ( ! known ) yield;
	for ( let i = 1; i < out.length; i ++ ) far[ i ] = far[ i - 1 ] + apart( at, out[ i - 1 ], out[ i ] );
	const whole = far[ out.length - 1 ], posts = out.map( ( _, i ) => i ).filter( ( i ) => i % 3 === 0 && Math.abs( far[ i ] / whole - 0.5 ) < 0.28 ), other = shut( at, hard, Int32Array.from( posts, ( i ) => out[ i ] ), Float64Array.from( posts, ( i ) => far[ i ] ), 0.14 * whole );
	yield;
	const home = easiest( cloud, [ b ], other, a );
	return home.long[ a ] < 3 * long[ b ] ? [ ...out, ...back( home.by, a ).slice( 1 ) ] : out;

}

/** What each part of a cloud is told by, if it hangs together and is no mere bit of it: the two knots that are farthest from each other over it, the first where its lines begin; and the ends of what stands off the way between them, the longest first, as the feathers do of a wing (after Sato, Bitter, Bender, Kaufman and Nakajima, TEASAR: Tree-structure Extraction Algorithm for Accurate and Robust Skeletons, 2000). */
export type Frame = readonly { a: number; b: number; ribs: readonly number[] }[];
/** The most ribs of a part, and how long the shortest is, over the longest way there. */
const RIBS = 10, SHORTEST = 0.15;
export function* framed( cloud: Cloud ): Growing<Frame> {

	const { count, along, at } = cloud, even = new Float64Array( count ).fill( 1 ), seen = new Uint8Array( count ), out: { a: number; b: number; ribs: number[] }[] = [], middle = [ 0, 1, 2 ].map( ( k ) => { let sum = 0; for ( let n = 0; n < count; n ++ ) sum += at[ n * 3 + k ]; return sum / count; } ), off = ( n: number ) => Math.hypot( ...middle.map( ( m, k ) => at[ n * 3 + k ] - m ) );
	for ( let n = 0; n < count; n ++ ) {

		if ( seen[ n ] ) continue;
		const all = easiest( cloud, [ n ], even );
		for ( let m = 0; m < count; m ++ ) if ( all.long[ m ] < Infinity ) seen[ m ] = 1;
		if ( all.met < 0.04 * count ) continue;
		yield;
		const a = all.last, ways = easiest( cloud, [ a ], even ), { last, by, long } = ways;
		// (a great part among others belongs to them where it is nearest to them, as a wing does at its shoulder)
		let b = last;
		if ( all.met > 0.25 * count && all.met < 0.75 * count ) for ( let n = 0; n < count; n ++ ) if ( long[ n ] < Infinity && long[ n ] > 0.8 * long[ last ] && off( n ) < off( b ) ) b = n;
		const way = back( by, b );
		const goes = along ? way.slice( 1 ).reduce( ( sum, n, i ) => sum + [ 0, 1, 2 ].reduce( ( s, k ) => s + along[ n * 3 + k ] * ( at[ n * 3 + k ] - at[ way[ i ] * 3 + k ] ), 0 ), 0 ) : 1;
		yield;
		const told = yield* there( cloud, a, b, even, ways ), ribs: number[] = [];
		while ( ribs.length < RIBS ) {

			yield;
			const over = easiest( cloud, told, even );
			if ( over.long[ over.last ] < SHORTEST * long[ b ] ) break;
			ribs.push( over.last );
			told.push( ...back( over.by, over.last ) );

		}
		out.push( goes < 0 ? { a: b, b: a, ribs } : { a, b, ribs } );

	}
	return out;

}

/** One arc of those a shape is told by: `rib`: 0 for one that goes all along a part, else the how manyth rib of it. */
export interface Bone { tree: Tree; rib: number }
/** Which arcs a shape is told by, in their order: those of each part, first the one along it and then its ribs. */
export const bonesOf = ( frame: Frame ): number[] => frame.flatMap( ( { ribs } ) => [ 0, ...ribs.map( ( _, i ) => i + 1 ) ] );

/** How arcs go over a cloud: how hard it is to pass each knot, by chance and harder at edges; and the easiest way along each part, so that it is as crooked as a discharge and yet goes where the shape goes. What chance it leaves is for its stretches. */
export interface Course { hard: Float64Array; along: readonly ( readonly number[] )[]; lot: () => number }
/** Finds one; `strays`: how much it goes by chance, 0 not at all. */
export function* coursed( cloud: Cloud, frame: Frame, strays: number, lot: () => number ): Growing<Course> {

	const { count, sharp } = cloud, hard = new Float64Array( count ), along: number[][] = [];
	for ( let n = 0; n < count; n ++ ) hard[ n ] = Math.fround( ( 1 + strays * ( 3 * lot() ** 3 - 0.7 ) ) * ( 1 + 5 * sharp[ n ] ) );
	for ( const { a, b } of frame ) { yield; along.push( yield* there( cloud, a, b, hard ) ); }
	return { hard, along, lot };

}

/** The arcs along each part of a cloud, and those that go off them along its ribs. All together have no more than `most` stretches. */
export function* boned( cloud: Cloud, frame: Frame, { hard, along, lot }: Course, first: number, most: number, takes: Takes ): Growing<Bone[]> {

	const { at } = cloud, out: Bone[] = [];
	let all = 0;
	const drawn = ( way: readonly number[], rib: number ) => {

		const many = way.length - 1, count = Math.min( many, most - all ), stretches = new Float32Array( many * STRETCH ), whole = new Uint32Array( stretches.buffer );
		let long = 0;
		for ( let i = 0; i < many; i ++ ) {

			// (one along a rib thins out to its end)
			const o = i * STRETCH, far = apart( at, way[ i ], way[ i + 1 ] );
			whole[ o ] = way[ i ];
			whole[ o + 1 ] = way[ i + 1 ];
			whole[ o + 2 ] = Math.floor( lot() * 65536 );
			whole[ o + 3 ] = 1;
			stretches[ o + 4 ] = rib ? 1 - 0.95 * i / many : 1;
			stretches[ o + 5 ] = rib ? 1 - 0.95 * ( i + 1 ) / many : 1;
			stretches[ o + 6 ] = long;
			stretches[ o + 7 ] = long += far;

		}
		takes( first + all, stretches.subarray( 0, count * STRETCH ) );
		out.push( { rib, tree: { root: way[ 0 ], tip: way[ many ], first: first + all, count, thins: [ count ], long, reach: apart( at, way[ 0 ], way[ many ] ), way } } );
		all += count;

	};
	for ( const [ part, { ribs } ] of frame.entries() ) {

		const told = along[ part ].slice();
		drawn( along[ part ], 0 );
		for ( const [ i, end ] of ribs.entries() ) {

			yield;
			const way = back( easiest( cloud, told, hard, end ).by, end );
			drawn( way, i + 1 );
			told.push( ...way );

		}

	}
	return out;

}

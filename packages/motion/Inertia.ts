import { COUNT, J, STANDARD, chain } from './Skeleton.ts';
import type { Pose } from './Library.ts';
import { fromVector, mul, toVector, type Floats } from './quat.ts';

// A body's inertia: how it goes on when what it follows changes.
//
// When the capture a body follows changes, the body does not. What it differs by from the new capture, in where each
// joint is and in how fast it turns, is kept as an offset, and the offset dies away. So a pose never jumps and
// neither does its speed, whatever the two motions are, and only one capture is ever played at a time (Bollo,
// "Inertialization: High-Performance Animation Transitions in Gears of War", GDC 2018).
//
// It dies away as a person goes from one place to another: with the least jerk there can be, gently off and gently
// to rest (Flash and Hogan, "The Coordination of Arm Movements", 1985), and in as long as it takes for no part to be
// pushed harder than a person at ease pushes. So what is far takes longer, and nothing darts. A part that already
// comes to where it is to be keeps the speed it has; any other speed it is first brought to rest from, as a person who
// thinks better of it stops his hand and then goes back at ease. All that a body does of its own beside the captured
// motion goes so (`Off`): passing into another, a step to stand elsewhere, a hand on its way to another place on a load.

const LN2 = 0.6931471805599453;
/** how hard a body pushes what it moves of its own (legs, or rad, a second a second); the least time that takes, and the
 * time in which it is brought to rest from what it went on with (s) */
export const PUSH = 6;
const SOON = 0.15, HALTS = 0.15;
/** the hardest push on the way of the least jerk from rest to rest, where that is 1 long and takes 1 s */
const HARDEST = 10 / Math.sqrt( 3 );
/** the parts of a body whose way tells how far a pose is from another; and the seconds over which their speed is read */
const ENDS = [ J.hips, J.head, J.leftHand, J.rightHand, J.leftFoot, J.rightFoot ].map( ( j ) => j * 3 ), H = 1 / 60;

const _a = new Float64Array( 4 ), _b = new Float64Array( 4 ), _v = new Float64Array( 3 );

/** How fast a pose changes: each joint's turning (rad/s, about its parent's axes) and the hips' going
 * (legs a second). */
export interface Rates { turns: Float32Array; hips: Float32Array }
export const newRates = (): Rates => ( { turns: new Float32Array( COUNT * 3 ), hips: new Float32Array( 3 ) } );

/** The rates between two poses `dt` seconds apart. */
export function ratesOf( before: Pose, after: Pose, dt: number, out: Rates ): void {

	for ( let j = 0; j < COUNT; j ++ ) {

		const o = j * 4;
		_a.set( [ - before.turns[ o ], - before.turns[ o + 1 ], - before.turns[ o + 2 ], before.turns[ o + 3 ] ] );
		mul( _b, 0, after.turns, o, _a, 0 );
		toVector( _v, 0, _b, 0 );
		for ( let k = 0; k < 3; k ++ ) out.turns[ j * 3 + k ] = _v[ k ] / dt;

	}
	for ( let k = 0; k < 3; k ++ ) out.hips[ k ] = ( after.hips[ k ] - before.hips[ k ] ) / dt;

}

/** A critically damped spring's step toward nothing, in place: `x` and its rate `v`. */
export function decay( x: Floats, v: Floats, i: number, half: number, dt: number ): void {

	const w = 2 * LN2 / half, y = v[ i ] + x[ i ] * w, e = Math.exp( - w * dt );
	x[ i ] = e * ( x[ i ] + y * dt );
	v[ i ] = e * ( v[ i ] - y * w * dt );

}

/** A step on the way of the least jerk toward nothing, there and at rest in `left` seconds, in place: `x`, its rate `v`
 * and the rate `a` of that. */
export function away( x: Floats, v: Floats, a: Floats, i: number, left: number, dt: number ): void {

	if ( ! ( left > dt ) ) {

		x[ i ] = v[ i ] = a[ i ] = 0;
		return;

	}
	const u = dt / left, p = x[ i ], q = v[ i ] * left, r = a[ i ] * left * left / 2, c = - 10 * p - 6 * q - 3 * r, d = 15 * p + 8 * q + 3 * r, e = - 6 * p - 3 * q - r;
	x[ i ] = p + u * ( q + u * ( r + u * ( c + u * ( d + u * e ) ) ) );
	v[ i ] = ( q + u * ( 2 * r + u * ( 3 * c + u * ( 4 * d + u * 5 * e ) ) ) ) / left;
	a[ i ] = ( 2 * r + u * ( 6 * c + u * ( 12 * d + u * 20 * e ) ) ) / left / left;

}

/** Seconds in which something goes so `far` from rest to rest, pushed no harder than `push`, and how far it goes in so many. */
export const timeFor = ( far: number, push = PUSH ): number => Math.sqrt( HARDEST * far / push );
/** How much of a way that is gone so is behind one, at a share of its time. */
export const gone = ( t: number ): number => t <= 0 ? 0 : t >= 1 ? 1 : t * t * t * ( 10 + t * ( 6 * t - 15 ) );

/** How fast what is off by three numbers (`off`, from `i` on) and changes at `rate` comes nearer, so far as it may go on so:
 * no faster than `most` for how far off it is, over which it would go past. */
function comes( off: ArrayLike<number>, rate: ArrayLike<number>, i: number, most: ( far: number ) => number ): number {

	const far = Math.hypot( off[ i ], off[ i + 1 ], off[ i + 2 ] ), c = far > 0 ? - ( off[ i ] * rate[ i ] + off[ i + 1 ] * rate[ i + 1 ] + off[ i + 2 ] * rate[ i + 2 ] ) / far : 0;
	return c > 0 && c <= most( far ) ? c / far : 0;

}

/** The seconds in which that is there and at rest, pushed no harder than `push`. */
function takes( off: ArrayLike<number>, rate: ArrayLike<number>, i: number, push: number ): number {

	const c = comes( off, rate, i, ( far ) => Math.sqrt( 5.7 * far * push ) );
	let far = 0, fast = 0;
	for ( let k = i; k < i + 3; k ++ ) {

		far += ( off[ k ] + ( rate[ k ] + c * off[ k ] ) * HALTS / 2 ) ** 2;
		fast += ( c * off[ k ] ) ** 2;

	}
	return Math.max( ( Math.sqrt( 3.5 * fast + 23.1 * Math.sqrt( far ) * push ) - 1.87 * Math.sqrt( fast ) ) / push / 2, SOON );

}

/** What something is off what it is to be, in threes of numbers (a way, or a turn as the axis times the angle), until it
 * is that. It is the sum of two that each go away with the least jerk: what it is to come back by, from rest or at the
 * speed it already comes at; and what it goes on by until it is at rest from any other speed. */
export class Off {

	/** how much it is off, and how fast that changes */
	readonly by: Float64Array;
	readonly rate: Float64Array;
	/** seconds until it is there, and those it had for that */
	left = 0;
	all = 0;
	private halts = 0;
	// both, with the rate of each and the rate of that
	private readonly way: readonly Float64Array[];
	private readonly halt: readonly Float64Array[];
	private readonly push: number;

	/** `push`: how hard it is pushed at the most (a second a second) */
	constructor( n: number, push = PUSH ) {

		const some = () => new Float64Array( Math.ceil( n / 3 ) * 3 );
		this.push = push;
		this.by = some();
		this.rate = some();
		this.way = [ some(), some(), some() ];
		this.halt = [ some(), some(), some() ];

	}

	reset(): void {

		for ( const a of [ this.by, this.rate, ...this.way, ...this.halt ] ) a.fill( 0 );
		this.left = this.halts = 0;

	}

	/** The share of what it now is off that it still will be in `time` seconds. */
	later( time: number ): number {

		const { left, all } = this;
		return left > time ? ( 1 - gone( 1 - ( left - time ) / all ) ) / ( 1 - gone( 1 - left / all ) ) : 0;

	}

	/** The seconds it takes from as it now is, where each number stands for `each` (legs, or rad). */
	needs( each = 1 ): number {

		let time = SOON;
		for ( let i = 0; i < this.by.length; i += 3 ) time = Math.max( time, takes( this.by, this.rate, i, this.push / each ) );
		return time;

	}

	/** It is off by `by` and changes at `rate`, whatever it was and did: it sets off from there, to be there in `time` seconds. */
	go( time = this.needs() ): void {

		const { by, rate, way, halt } = this, h = this.halts = Math.min( HALTS, time );
		this.left = this.all = time;
		for ( let i = 0; i < by.length; i += 3 ) {

			const c = comes( by, rate, i, ( far ) => 2.5 * far / time );
			for ( let k = i; k < i + 3; k ++ ) {

				const on = rate[ k ] + c * by[ k ], push = way[ 2 ][ k ] + halt[ 2 ][ k ], further = on * h / 2 + push * h * h / 12;
				way[ 0 ][ k ] = by[ k ] + further;
				way[ 1 ][ k ] = - c * by[ k ];
				way[ 2 ][ k ] = 0;
				halt[ 0 ][ k ] = - further;
				halt[ 1 ][ k ] = on;
				halt[ 2 ][ k ] = push;

			}

		}

	}

	step( dt: number ): void {

		const { by, rate, way, halt } = this;
		if ( ! ( this.left > 0 ) ) return;
		for ( let i = 0; i < by.length; i ++ ) {

			away( way[ 0 ], way[ 1 ], way[ 2 ], i, this.left, dt );
			away( halt[ 0 ], halt[ 1 ], halt[ 2 ], i, this.halts, dt );
			by[ i ] = way[ 0 ][ i ] + halt[ 0 ][ i ];
			rate[ i ] = way[ 1 ][ i ] + halt[ 1 ][ i ];

		}
		this.left -= dt;
		this.halts -= dt;

	}

}

/** What is laid over a motion, `n` numbers worked out anew each step. Where they jump it goes on from what was shown, and
 * the difference goes away. */
export class Passing {

	readonly now: Float64Array;
	private readonly off: Off;

	/** `push`: how hard a difference is pushed at the most (a second a second) */
	constructor( n: number, push = PUSH ) {

		this.now = new Float64Array( n );
		this.off = new Off( n, push );

	}

	/** The seconds until it is what it is to be. */
	get left(): number {

		return this.off.left;

	}

	/** How much of its time it has behind it, from 0 to 1. */
	get gone(): number {

		return this.off.left > 0 ? 1 - this.off.left / this.off.all : 1;

	}

	/** The share of what it now is off that it still will be in `time` seconds. */
	later( time: number ): number {

		return this.off.later( time );

	}

	/** It is to be so in no more than `time` seconds. */
	within( time: number ): void {

		this.off.left = Math.min( this.off.left, time );

	}

	/** As it is to be, at once. */
	set( to: ArrayLike<number> | null = null ): void {

		this.off.reset();
		if ( to ) this.now.set( to );
		else this.now.fill( 0 );

	}

	/** The seconds it would take from here (or from where it is said to be) to be so, where each of its numbers stands for
	 * `each` (legs, or rad). */
	needs( to: ArrayLike<number>, each = 1, from: ArrayLike<number> = this.now ): number {

		const { now, off } = this;
		_by.set( off.by );
		for ( let i = 0; i < now.length; i ++ ) off.by[ i ] = from[ i ] - to[ i ];
		const time = off.needs( each );
		off.by.set( _by.subarray( 0, off.by.length ) );
		return time;

	}

	/** `to`: what it is to be. `from`: what was shown, where that is not what it goes on from, and how much quicker that
	 * changes than what it is to be, a second, is `rate` (null: no quicker; what goes on from itself, `now`, keeps its own).
	 * `time`: the seconds it has from now on, where that is not for its way to say. */
	step( dt: number, to: ArrayLike<number>, from: ArrayLike<number> | null = null, rate: ArrayLike<number> | null = null, time: number | null = null ): void {

		const { now, off } = this;
		if ( from ) {

			if ( from !== now ) {

				off.reset();
				if ( rate ) for ( let i = 0; i < now.length; i ++ ) off.rate[ i ] = rate[ i ];

			}
			for ( let i = 0; i < now.length; i ++ ) off.by[ i ] = from[ i ] - to[ i ];
			off.go( time ?? undefined );

		} else {

			if ( time !== null ) off.left = time + dt;
			off.step( dt );

		}
		for ( let i = 0; i < now.length; i ++ ) now[ i ] = to[ i ] + off.by[ i ];

	}

}

const _by = new Float64Array( 12 );

export class Inertia {

	// what the pose is off the capture's: each joint's turn, as the axis times the angle, and then the hips' place
	private readonly off = new Off( COUNT * 3 + 3 );

	reset(): void {

		this.off.reset();

	}

	/** From the capture `was` to the capture `is`, each a pose and its rates at this moment. `quick`: how much quicker than
	 * the captured body's its time runs. */
	pass( was: Pose, wasRates: Rates, is: Pose, isRates: Rates, quick: number ): void {

		const { off } = this, { by, rate } = off;
		for ( let j = 0; j < COUNT; j ++ ) {

			const o = j * 4, t = j * 3;
			fromVector( _a, 0, by, t );
			mul( _a, 0, _a, 0, was.turns, o );
			_b.set( [ - is.turns[ o ], - is.turns[ o + 1 ], - is.turns[ o + 2 ], is.turns[ o + 3 ] ] );
			mul( _a, 0, _a, 0, _b, 0 );
			toVector( by, t, _a, 0 );
			for ( let k = 0; k < 3; k ++ ) rate[ t + k ] += wasRates.turns[ t + k ] - isRates.turns[ t + k ];

		}
		for ( let k = 0; k < 3; k ++ ) {

			by[ HIPS + k ] += was.hips[ k ] - is.hips[ k ];
			rate[ HIPS + k ] += wasRates.hips[ k ] - isRates.hips[ k ];

		}
		// as long as the part takes that takes the longest
		this.ends( is, null, _is );
		this.ends( is, 0, _now );
		this.ends( is, H, _next );
		for ( let i = 0; i < _is.length; i ++ ) {

			_next[ i ] = ( _next[ i ] - _now[ i ] ) / H;
			_now[ i ] -= _is[ i ];

		}
		off.go( ENDS.reduce( ( time, e ) => Math.max( time, takes( _now, _next, e, PUSH * quick * quick ) ), 0 ) );

	}

	// where the parts of a body are in a pose, or `on` seconds after it is so far off that
	private ends( pose: Pose, on: number | null, places: Float32Array ): void {

		const { by, rate } = this.off;
		_pose.turns.set( pose.turns );
		_pose.hips.set( pose.hips );
		if ( on !== null ) {

			for ( let i = 0; i < by.length; i ++ ) _off[ i ] = by[ i ] + rate[ i ] * on;
			laid( _off, _pose );

		}
		places.set( _pose.hips );
		chain( _pose.turns, STANDARD, _turns, places );

	}

	step( dt: number ): void {

		this.off.step( dt );

	}

	/** The body's pose: the capture's, and what is left of the difference. */
	apply( pose: Pose ): void {

		if ( this.off.left > 0 ) laid( this.off.by, pose );

	}

}

const HIPS = COUNT * 3;
const _pose: Pose = { turns: new Float32Array( COUNT * 4 ), hips: new Float32Array( 3 ) }, _off = new Float64Array( COUNT * 3 + 3 ), _turns = new Float32Array( COUNT * 4 );
const _is = new Float32Array( COUNT * 3 ), _now = new Float32Array( COUNT * 3 ), _next = new Float32Array( COUNT * 3 );

function laid( off: Float64Array, { turns, hips }: Pose ): void {

	for ( let j = 0; j < COUNT; j ++ ) {

		fromVector( _a, 0, off, j * 3 );
		mul( turns, j * 4, _a, 0, turns, j * 4 );

	}
	for ( let k = 0; k < 3; k ++ ) hips[ k ] += off[ HIPS + k ];

}

import { COUNT, J, JOINTS, STANDARD, chain, gazeOf } from './Skeleton.ts';
import type { Pose as Whole } from './Library.ts';
import { between, from, fromVector, mul, toVector, turn, wrap, type Floats } from './quat.ts';

// A body's inertia: how it goes on when what it follows changes.
//
// When the capture a body follows changes, the body does not. What it differs by from the new capture, in where each
// joint is and in how fast it turns, is kept as an offset, and the offset dies away. So a pose never jumps and
// neither does its speed, whatever the two motions are, and only one capture is ever played at a time (Bollo,
// "Inertialization: High-Performance Animation Transitions in Gears of War", GDC 2018).
//
// What the pose differs by is kept bone by bone, as where the bone points, seen from what it hangs from, and how it is turned
// about its own length. Taken as one turn the two go together, and a hand is thrown aside on its way. Where it points is told by
// the turn that brings it there from the middle of all the ways its joint lets it (Grassia, "Practical Parameterization of
// Rotations Using the Exponential Map", 1998), so that it goes from one way to another as a joint does, past that middle. The
// shortest way between two that are nearly opposite may lead anywhere: that of a forearm that hangs, up to the other shoulder,
// leads through the trunk.
//
// It dies away as a person goes from one place to another: with the least jerk there can be, gently off and gently
// to rest (Flash and Hogan, "The Coordination of Arm Movements", 1985), and in as long as it takes for no part to be
// pushed harder than a person at ease pushes. So what is far takes longer, and nothing darts. A part that already
// comes to where it is to be keeps the speed it has; any other speed it is first brought to rest from, as a person who
// thinks better of it stops his hand and then goes back at ease. All that a body does of its own beside the captured
// motion goes so (`Off`): passing into another, a step to stand elsewhere, a hand on its way to another place on a load.

/** a pose but for its fingers, which hang on nothing else (Fingers.ts `Play`) */
type Pose = Pick<Whole, 'turns' | 'hips'>;

const LN2 = 0.6931471805599453;
/** how hard a body pushes what it moves of its own (legs, or rad, a second a second); the least time that takes, and the
 * time in which it is brought to rest from what it went on with (s) */
export const PUSH = 6;
const SOON = 0.15, HALTS = 0.15;
/** the hardest push on the way of the least jerk from rest to rest, where that is 1 long and takes 1 s */
export const HARDEST = 10 / Math.sqrt( 3 );
/** and that of a speed that dies away so, for one of 1 in a time of 1 (`strays`) */
const VEERS = 3.94;
/** the parts of a body whose way tells how far a pose is from another, what is before its eyes the last; and the seconds over which their speed is read */
const ENDS = [ J.hips, J.head, J.leftHand, J.rightHand, J.leftFoot, J.rightFoot, J.leftLowerArm, J.rightLowerArm, COUNT ].map( ( j ) => j * 3 ), H = 1 / 60;
/** how hard what a change adds turns a bone at the most (rad a second a second) */
const TURNS = 30;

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
/** And how far something is off, in shares of that time, that is off by nothing as it begins and goes away at one of them in one, and is back at rest
 * when it is over. */
export const strays = ( t: number ): number => t <= 0 || t >= 1 ? 0 : t * ( 1 - t * t * ( 6 + t * ( 3 * t - 8 ) ) );
/** Seconds in which both are over that begin at once, pushed no harder than `push` in all: being so `far` off, and going off so `fast`. */
export const timeOver = ( far: number, fast: number, push = PUSH ): number => ( VEERS * fast + Math.sqrt( ( VEERS * fast ) ** 2 + 4 * push * HARDEST * far ) ) / 2 / push;

/** How fast what is off by three numbers (`off`, from `i` on) and changes at `rate` comes nearer, so far as it may go on so:
 * no faster than `most` for how far off it is, over which it would go past. */
function comes( off: ArrayLike<number>, rate: ArrayLike<number>, i: number, most: ( far: number ) => number ): number {

	const far = Math.hypot( off[ i ], off[ i + 1 ], off[ i + 2 ] ), c = far > 0 ? - ( off[ i ] * rate[ i ] + off[ i + 1 ] * rate[ i + 1 ] + off[ i + 2 ] * rate[ i + 2 ] ) / far : 0;
	return c > 0 && c <= most( far ) ? c / far : 0;

}

/** The seconds in which that is there and at rest, pushed no harder than `push`. */
export function takes( off: ArrayLike<number>, rate: ArrayLike<number>, i: number, push: number ): number {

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

/** What a pose is off another by: of each joint, where its bone points (by its turn from the middle of its ways, as the axis times
 * the angle) and how it is turned about its own length, a forearm from its upper arm too; and then where the hips are. */
const EACH = 6, HIPS = COUNT * EACH, ALL = HIPS + 3;
/** which of the two each of those numbers is of: 0 its hips and legs, 1 what is over them */
const PART: readonly number[] = Array.from( { length: ALL }, ( _, i ) => i < HIPS && i >= EACH && ! /Leg|Foot|Toes/.test( JOINTS[ Math.floor( i / EACH ) ] ) ? 1 : 0 ), OF: readonly number[] = ENDS.map( ( e ) => e < HIPS / EACH * 3 ? PART[ e / 3 * EACH ] : 1 );
/** along which axis each joint's bone lies at the T pose */
const ALONG: readonly number[] = JOINTS.map( ( name ) => /Shoulder|Arm|Hand/.test( name ) ? 0 : /Foot|Toes/.test( name ) ? 2 : 1 ), AXES = [ 1, 0, 0, 0, 1, 0, 0, 0, 1 ];
/** Each joint is seen from its parent, but a forearm from the chest. (How an upper arm is turned about its length nobody sees as
 * long as the elbow is straight. If its forearm went with that, the hand would be thrown aside as the elbow bends.) How
 * it is turned about its length is told from the chest and from the upper arm (`lay`): the first alone may take one that is turned as a person's
 * is in both captures right round against its upper arm between them, which no elbow lets it, and the second alone spins it where the elbow is bent
 * all the way.) */
const FOREARMS = [ J.leftLowerArm, J.rightLowerArm ];
/** Which way that axis lies in the middle of all the ways its joint lets it: as at the T pose, but for an arm, whose is before the
 * body. */
const MIDDLE: readonly number[] = JOINTS.flatMap( ( name, j ) => {

	const to = /LowerArm/.test( name ) ? [ 0, 0, 1 ] : /UpperArm/.test( name ) ? [ 0.5, - 0.3, 0.8 ] : null, long = to ? Math.hypot( ...to ) : 1;
	return to ? to.map( ( v, k ) => ( /^left/.test( name ) || k === 0 ? v : - v ) / long ) : AXES.slice( ALONG[ j ] * 3, ALONG[ j ] * 3 + 3 );

} );

/** how a forearm is turned about its length, from its upper arm */
const rollOf = ( turns: ArrayLike<number>, j: number ): number => 2 * Math.atan2( turns[ j * 4 ], turns[ j * 4 + 3 ] );

function see( turns: ArrayLike<number>, out: Float64Array ): void {

	out.set( turns );
	for ( const f of FOREARMS ) for ( let up = f - 1; up > f - 3; up -- ) mul( out, f * 4, turns, up * 4, out, f * 4 );

}

export class Inertia {

	// what the pose is off the capture's: its hips and legs, and what is over them (each has nothing of the other's)
	private readonly off = [ new Off( ALL ), new Off( ALL ) ] as const;

	reset(): void {

		for ( const off of this.off ) off.reset();

	}

	/** Whether it is off it at all. */
	private get left(): boolean {

		return this.off[ 0 ].left > 0 || this.off[ 1 ].left > 0;

	}

	/** From the capture `was` to the capture `is`, each a pose and its rates at this moment. `quick`: how much quicker than
	 * the captured body's its time runs. `parted`: what is over its hips goes by another moment than its legs, so each of the two is there in a
	 * time of its own; `over`: and it is only that that passes, while the legs go on with what they are at. */
	pass( was: Pose, wasRates: Rates, is: Pose, isRates: Rates, quick: number, parted = false, over = false ): void {

		const by = _was, rate = _wasRate;
		// what is shown against what the new capture has, now and a moment on
		this.shown( was, 0, _now );
		onward( was, wasRates, _pose );
		this.shown( _pose, H, _next );
		onward( is, isRates, _pose );
		less( _now, is, by );
		less( _next, _pose, rate );
		for ( let i = 0; i < ALL; i ++ ) rate[ i ] = ( i < HIPS && i % EACH > 2 ? wrap( rate[ i ] - by[ i ] ) : rate[ i ] - by[ i ] ) / H;
		// as long as the part takes that takes the longest
		places( _now, _nowAt );
		places( _next, _nextAt );
		places( is, _isAt );
		places( _pose, _onAt );
		for ( let i = 0; i < _nowAt.length; i ++ ) {

			_nowAt[ i ] -= _isAt[ i ];
			_nextAt[ i ] = ( _nextAt[ i ] - _onAt[ i ] - _nowAt[ i ] ) / H;

		}
		const times = [ 0, 0 ];
		ENDS.forEach( ( e, i ) => times[ OF[ i ] ] = Math.max( times[ OF[ i ] ], takes( _nowAt, _nextAt, e, PUSH * quick * quick ) ) );
		for ( let i = 0; i < HIPS; i += 3 ) times[ PART[ i ] ] = Math.max( times[ PART[ i ] ], takes( by, rate, i, TURNS * quick * quick ) );
		this.off.forEach( ( off, part ) => {

			if ( over && ! part ) return;
			for ( let i = 0; i < ALL; i ++ ) {

				off.by[ i ] = PART[ i ] === part ? by[ i ] : 0;
				off.rate[ i ] = PART[ i ] === part ? rate[ i ] : 0;

			}
			off.go( parted ? times[ part ] : Math.max( ...times ) );

		} );

	}

	// a capture's pose as it is shown, so many seconds on
	private shown( pose: Pose, on: number, out: Pose ): void {

		const { off } = this;
		copy( pose, out );
		if ( ! this.left ) return;
		for ( let i = 0; i < ALL; i ++ ) _off[ i ] = off[ PART[ i ] ].by[ i ] + off[ PART[ i ] ].rate[ i ] * on;
		lay( _off, out );

	}

	step( dt: number ): void {

		for ( const off of this.off ) off.step( dt );

	}

	/** How far the parts of a body are off where the capture's pose has them, and how fast that changes (legs, legs a second: of
	 * each of `ENDS`). Returns whether they are off it at all. */
	parts( pose: Pose, way: Float32Array, rate: Float32Array ): boolean {

		if ( ! this.left ) return false;
		this.shown( pose, 0, _now );
		this.shown( pose, H, _next );
		places( _now, _nowAt );
		places( _next, _nextAt );
		places( pose, _isAt );
		ENDS.forEach( ( e, i ) => {

			for ( let k = 0; k < 3; k ++ ) {

				way[ i * 3 + k ] = _nowAt[ e + k ] - _isAt[ e + k ];
				rate[ i * 3 + k ] = ( _nextAt[ e + k ] - _nowAt[ e + k ] ) / H;

			}

		} );
		return true;

	}

	/** The body's pose: the capture's, and what is left of the difference. */
	apply( pose: Pose ): void {

		if ( ! this.left ) return;
		for ( let i = 0; i < ALL; i ++ ) _off[ i ] = this.off[ PART[ i ] ].by[ i ];
		lay( _off, pose );

	}

}

const newPose = (): Pose => ( { turns: new Float32Array( COUNT * 4 ), hips: new Float32Array( 3 ) } );
const _pose = newPose(), _now = newPose(), _next = newPose(), _off = new Float64Array( ALL ), _was = new Float64Array( ALL ), _wasRate = new Float64Array( ALL ), _turns = new Float32Array( COUNT * 4 ), _p = new Float64Array( COUNT * 4 ), _q = new Float64Array( COUNT * 4 ), _u = new Float64Array( 3 ), _w = new Float64Array( 3 );
const _nowAt = new Float32Array( COUNT * 3 + 3 ), _nextAt = new Float32Array( COUNT * 3 + 3 ), _isAt = new Float32Array( COUNT * 3 + 3 ), _onAt = new Float32Array( COUNT * 3 + 3 );

function copy( from: Pose, to: Pose ): void {

	to.turns.set( from.turns );
	to.hips.set( from.hips );

}

// where the parts of a body are in a pose, and what is before its eyes
function places( { turns, hips }: Pose, out: Float32Array ): void {

	out.set( hips );
	chain( turns, STANDARD, _turns, out );
	gazeOf( _turns, out, out, COUNT * 3 );

}

// a pose a moment on, as it changes
function onward( pose: Pose, rates: Rates, out: Pose ): void {

	for ( let j = 0; j < COUNT; j ++ ) {

		for ( let k = 0; k < 3; k ++ ) _v[ k ] = rates.turns[ j * 3 + k ] * H;
		fromVector( _a, 0, _v, 0 );
		mul( out.turns, j * 4, _a, 0, pose.turns, j * 4 );

	}
	for ( let k = 0; k < 3; k ++ ) out.hips[ k ] = pose.hips[ k ] + rates.hips[ k ] * H;

}

// How each joint's axis is turned from the middle of its ways, and that as the axis times the angle.
function swung( turns: ArrayLike<number>, j: number, out: Float64Array, by: Float64Array, i: number ): void {

	turn( _u, 0, turns, j * 4, AXES, ALONG[ j ] * 3 );
	between( out, 0, MIDDLE, j * 3, _u, 0 );
	toVector( by, i, out, 0 );

}

// what a pose is off another by
function less( pose: Pose, other: Pose, out: Float64Array ): void {

	see( pose.turns, _p );
	see( other.turns, _q );
	for ( let j = 0; j < COUNT; j ++ ) {

		const o = j * 4, t = j * EACH, axis = ALONG[ j ];
		swung( _q, j, _b, _w, 0 );
		swung( _p, j, _a, out, t );
		for ( let k = 0; k < 3; k ++ ) out[ t + k ] -= _w[ k ];
		from( _b, 0, _b, 0, _q, o );
		mul( _a, 0, _a, 0, _b, 0 );
		from( _b, 0, _a, 0, _p, o );
		out[ t + 3 ] = wrap( 2 * Math.atan2( _b[ axis ], _b[ 3 ] ) );

	}
	for ( const f of FOREARMS ) out[ f * EACH + 4 ] = wrap( rollOf( pose.turns, f ) - rollOf( other.turns, f ) );
	for ( let k = 0; k < 3; k ++ ) out[ HIPS + k ] = pose.hips[ k ] - other.hips[ k ];

}

// and that laid over a pose
function lay( off: Float64Array, { turns, hips }: Pose ): void {

	see( turns, _q );
	for ( let j = 0; j < COUNT; j ++ ) {

		const o = j * 4, t = j * EACH;
		swung( _q, j, _a, _w, 0 );
		from( _q, o, _a, 0, _q, o );
		for ( let k = 0; k < 3; k ++ ) _w[ k ] += off[ t + k ];
		fromVector( _a, 0, _w, 0 );
		mul( _q, o, _a, 0, _q, o );
		_b.fill( 0 );
		_b[ ALONG[ j ] ] = Math.sin( off[ t + 3 ] / 2 );
		_b[ 3 ] = Math.cos( off[ t + 3 ] / 2 );
		mul( _q, o, _q, o, _b, 0 );

	}
	for ( const f of FOREARMS ) {

		for ( let up = f - 2; up < f; up ++ ) from( _q, f * 4, _q, up * 4, _q, f * 4 );
		// (how far what the chest sees is from what the upper arm does, about its length: all of that goes where the elbow is straight, for there the two
		// bones turn as one; the more it is bent the more of it stays, up to a rad)
		const apart = rollOf( _q, f ) - rollOf( turns, f ) - off[ f * EACH + 4 ], more = wrap( Math.sin( apart ) * ( _q[ f * 4 + 1 ] ** 2 + _q[ f * 4 + 2 ] ** 2 ) - apart );
		_b.fill( 0 );
		_b[ 0 ] = Math.sin( more / 2 );
		_b[ 3 ] = Math.cos( more / 2 );
		mul( _q, f * 4, _q, f * 4, _b, 0 );

	}
	turns.set( _q );
	for ( let k = 0; k < 3; k ++ ) hips[ k ] += off[ HIPS + k ];

}

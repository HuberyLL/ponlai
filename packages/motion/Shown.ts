import type { BodyFigure, BodyPlace } from './Performer.ts';
import { newLying, singly, type Hold, type Load } from './Load.ts';
import { smooth } from './Feet.ts';
import { BENDS } from './Fingers.ts';
import { laidOver } from './Fit.ts';
import { inHand, pointOf, toolOf, type Held } from './Hands.ts';
import { PALM, type Tool } from './Library.ts';
import { bend } from './Limb.ts';
import { addTurn, between, mul, normalize, partOf, turn } from './quat.ts';
import { COUNT, J } from './Skeleton.ts';
import { Space } from './Space.ts';

// What is seen of a body: what it did a moment ago, as smoothly as a person does it.
//
// A body is worked out thirty times a second, each time by itself fitted to all that is asked of it (Fit.ts). What that
// changes of the captured pose comes and goes as quickly as a hand passes a hip, and would be seen as a jerk. So the
// body is worked out a little ahead of what is seen of it (`AHEAD`), and the change seen at a time is the mean of those
// around it, of as many after it as before: it sets in before it is needed, is over when it is, and lags behind
// nothing. (In motion editing this is per-frame inverse kinematics with filtering: Lee and Shin, "A Hierarchical Approach
// to Interactive Motion Editing for Human-like Figures", SIGGRAPH 1999; Gleicher, "Comparing Constraint-Based Motion
// Editing Methods", Graphical Models 63, 2001.) The captured pose under it goes through its moments as quickly as it was.
//
// A foot that stands is where the moments have it to the last bit all the same (`Moment.ends`): the leg bends the little that
// is missing. No arm is bent so for a hand. An arm often hangs nearly straight, and there a hair's breadth at the hand is an
// inch at the elbow, which would jerk. So it is what the hands hold that goes with them, as they are seen (`goesWith`).
//
// So a motion is the same at any number of frames a second, and costs as much.

/** seconds between two moments of a body, and how far they are worked out ahead of what is seen */
export const STEP = 1 / 30;
/** how many moments before and after it the change seen at a time is the mean of */
const AROUND = 4;
export const AHEAD = AROUND * STEP;
const KEPT = 2 * AROUND + 3;

/** the numbers of a change: each joint's turn, the hips' way, and the way and the turn of what is held (from `OFF` on) */
const HIPS = COUNT * 4, CHANGES = HIPS + 10;
export const OFF = HIPS + 3;

/** A body as it was worked out for a moment. Lengths are in legs, and places its own space's, where nothing else is said. */
export class Moment {

	/** where it is (x, z; m) and the way it faces; how high the ground is there (m), and how much that rises ahead and to
	 * its left (Space.ts) */
	readonly place = new Float64Array( 6 );
	/** the pose given (Fit.ts `laidOver`), where its hips are, and what the fit changed of it, and of where the hands
	 * would have what they hold */
	readonly local = new Float64Array( COUNT * 4 );
	readonly hips = new Float64Array( 3 );
	readonly change = Float64Array.from( { length: CHANGES }, ( _, i ) => i < HIPS && i % 4 === 3 || i === CHANGES - 1 ? 1 : 0 );
	/** where the hands and the ankles are, the left one first: a hand on the thing, seen from that, and an ankle in the world (m);
	 * and how firmly the hands of both have hold of it, and the feet stand, from 0 to 1. And how long each leg may be */
	readonly ends = new Float64Array( 12 );
	readonly firm = new Float64Array( 4 );
	readonly long = new Float64Array( 2 );
	/** the thing it has to do with, and how it holds that: in one hand (Hands.ts `Held`), or where both would have it: its
	 * middle and its turn */
	load: Load | null = null;
	hold: Hold | null = null;
	held = false;
	lead = 1;
	readonly within = Float64Array.of( 0, 0, 0, 1 );
	tasted = 0;
	readonly carried = Float64Array.of( 0, 0, 0, 0, 0, 0, 1 );
	/** where it is: its middle and its turn in the world (m); and how near it is to where it lies, from 0 (there it goes with the
	 * hands as they are seen) to 1 (it is where this says) */
	readonly at = Float64Array.of( 0, 0, 0, 0, 0, 0, 1 );
	near = 1;
	/** how much further than the figure rests its fingers' joints are bent, and how far each leans aside (Fingers.ts) */
	readonly bends = new Float64Array( BENDS );
	/** the way of moving it shows (null: between two), and the one it shows over its hips where that is another (Above.ts); and the library's
	 * moment it follows */
	way: string | null = null;
	above: string | null = null;
	take = '';
	frame = 0;
	mirrored = false;

}

export class Shown {

	/** the pose the figure takes: each joint's turn in the body's space, and its place there (m); and how much further
	 * than the figure rests its fingers' joints are bent, and how far each leans aside (Fingers.ts) */
	readonly turns = new Float32Array( COUNT * 4 );
	readonly places = new Float32Array( COUNT * 3 );
	readonly bends = new Float64Array( BENDS );
	/** what it has to do with, and whether its hands hold it; the middle of that (world, m), and its turn there */
	load: Load | null = null;
	held = false;
	readonly at = new Float64Array( 3 );
	readonly turned = Float64Array.of( 0, 0, 0, 1 );
	/** the way of moving it shows (null: between two), the one it shows over its hips where that is another, and the moment of the library it
	 * follows, for a check or a page that shows it */
	way: string | null = null;
	above: string | null = null;
	readonly moment = { frame: 0, mirrored: false, take: '' };


	private readonly space = new Space();
	private readonly kept = Array.from( { length: KEPT }, () => new Moment() );
	private last = 0;
	private count = 0;
	private leg = 1;
	private mine: Tool = PALM;

	/** Where the body is, and which way it faces. */
	get place(): Readonly<BodyPlace> {

		return this.space.place;

	}

	/** The ground under it (m), and how it leans with that (Space.ts). */
	get height(): number {

		return this.space.height;

	}

	get tilt(): Readonly<ArrayLike<number>> {

		return this.space.tilt;

	}

	/** That lean as a turn: the rig has the figure lean by it. */
	get leans(): Readonly<ArrayLike<number>> {

		return this.space.leans;

	}

	/** A body put somewhere else. */
	reset(): void {

		this.count = 0;

	}

	/** Where the middle of something is that lies in a hand and reaches so `deep` from the palm (world, m). */
	palm( hand: number, deep: number, out: Float64Array ): Float64Array {

		const { turns, places, space, leg, mine } = this, j = hand ? J.rightHand : J.leftHand;
		_p.set( [ hand ? - mine[ 0 ] : mine[ 0 ], mine[ 1 ] - deep / leg, mine[ 2 ] ] );
		turn( _p, 0, turns, j * 4, _p, 0 );
		for ( let k = 0; k < 3; k ++ ) _p[ k ] += places[ j * 3 + k ] / leg;
		space.outOf( out, 0, _p, 0 );
		return out;

	}

	/** The next moment, to be written. */
	next(): Moment {

		this.last = ( this.last + 1 ) % KEPT;
		this.count = Math.min( this.count + 1, KEPT );
		return this.kept[ this.last ];

	}

	// the one so many before the last (as long as there is one)
	private back( n: number ): Moment {

		return this.kept[ ( this.last - Math.min( Math.max( n, 0 ), this.count - 1 ) + KEPT ) % KEPT ];

	}

	/** The body `early` seconds before the last moment. */
	see( figure: BodyFigure, early: number ): void {

		const { leg, offsets, palm } = figure, { turns, places, bends, moment, space } = this, b = early / STEP, n = Math.ceil( b - 1e-6 ), u = Math.max( n - b, 0 );
		const m0 = this.back( n + 1 ), m1 = this.back( n ), m2 = this.back( n - 1 ), m3 = this.back( n - 2 ), m = u < 0.5 ? m1 : m2;
		cubic( u );

		// where it is, and the pose given
		through( _place, 0, m0.place, m1.place, m2.place, m3.place, 0, 6 );
		_at.x = _place[ 0 ];
		_at.z = _place[ 1 ];
		_at.turn = _place[ 2 ];
		this.leg = leg;
		this.mine = palm ?? PALM;
		space.set( _at, _place[ 3 ], _place[ 4 ], _place[ 5 ], leg );
		through( _hips, 0, m0.hips, m1.hips, m2.hips, m3.hips, 0, 3 );
		for ( let j = 0; j < COUNT; j ++ ) turning( _local, j * 4, m0.local, m1.local, m2.local, m3.local, j * 4 );
		// what is changed of it, of all the moments around (and of where a thing is held, of those in which it is)
		let all = 0, holding = 0;
		_change.fill( 0 );
		for ( let k = Math.ceil( b - AROUND ); k <= b + AROUND; k ++ ) {

			const { change, load, held } = this.back( k ), by = 1 + Math.cos( Math.PI * ( k - b ) / AROUND ), too = held && load === m.load;
			for ( let j = 0; j < HIPS; j += 4 ) addTurn( _change, j, change, j, m.change, j, by );
			for ( let i = HIPS; i < ( too ? OFF + 3 : OFF ); i ++ ) _change[ i ] += change[ i ] * by;
			if ( too ) addTurn( _change, OFF + 3, change, OFF + 3, m.change, OFF + 3, by );
			all += by;
			if ( too ) holding += by;

		}
		for ( let j = 0; j < HIPS; j += 4 ) normalize( _change, j );
		for ( let i = HIPS; i < OFF + 3; i ++ ) _change[ i ] /= i < OFF ? all : holding || 1;
		if ( holding ) normalize( _change, OFF + 3 );
		else _change[ CHANGES - 1 ] = 1;
		for ( let k = 0; k < 3; k ++ ) places[ k ] = _hips[ k ] + _change[ HIPS + k ];
		laidOver( _local, _change, offsets, turns, places );

		// the feet that stand
		for ( let i = 0; i < 2; i ++ ) {

			const by = smooth( m1.firm[ 2 + i ] + ( m2.firm[ 2 + i ] - m1.firm[ 2 + i ] ) * u ), thigh = i ? J.rightUpperLeg : J.leftUpperLeg, ankle = thigh + 2, toes = thigh + 3;
			if ( ! by ) continue;
			through( _p, 0, m0.ends, m1.ends, m2.ends, m3.ends, 6 + i * 3, 3 );
			space.into( _p, 0, _p, 0 );
			for ( let k = 0; k < 3; k ++ ) _p[ k ] = places[ ankle * 3 + k ] + ( _p[ k ] - places[ ankle * 3 + k ] ) * by;
			bend( turns, places, offsets, thigh, thigh + 1, ankle, _p, [ 1, 0, 0 ], m1.long[ i ] + ( m2.long[ i ] - m1.long[ i ] ) * u );
			turn( places, toes * 3, turns, ankle * 4, offsets, toes * 3 );
			for ( let k = 0; k < 3; k ++ ) places[ toes * 3 + k ] += places[ ankle * 3 + k ];

		}
		this.load = m.load;
		this.held = false;
		if ( m.load ) this.hands( m, m0, m1, m2, m3, u, figure );
		through( bends, 0, m0.bends, m1.bends, m2.bends, m3.bends, 0, bends.length );
		for ( let k = 0; k < places.length; k ++ ) places[ k ] *= leg;
		this.way = m.way;
		this.above = m.above;
		moment.frame = m.frame;
		moment.mirrored = m.mirrored;
		moment.take = m.take;

	}

	// What it has to do with, as the nearest moment has it.
	private hands( { load, hold, lead }: Moment, m0: Moment, m1: Moment, m2: Moment, m3: Moment, u: number, { leg }: BodyFigure ): void {

		const { turns, places, space, at, turned } = this, one = singly( hold! );
		// (through the moments that have to do with it)
		if ( m1.load !== load ) m1 = m2;
		if ( m2.load !== load ) m2 = m1;
		if ( m0.load !== load ) m0 = m1;
		if ( m3.load !== load ) m3 = m2;
		// where it is in the world (it stops as it is laid down)
		const w0 = m0.held === m1.held ? m0 : m1, w3 = m3.held === m2.held ? m3 : m2;
		through( at, 0, w0.at, m1.at, m2.at, w3.at, 0, 3 );
		turning( turned, 0, w0.at, m1.at, m2.at, w3.at, 3 );
		this.held = m1.held || m2.held;
		if ( ! this.held ) return;
		space.into( _lies, 0, at, 0 );
		space.turnInto( _lies, 3, turned, 0 );

		// as it is held (in the moments it is): in the one hand, as that now is, or where both have it
		const h1 = m1.held ? m1 : m2, h2 = m2.held ? m2 : m1, h0 = m0.held ? m0 : h1, h3 = m3.held ? m3 : h2, { mid, turned: way } = _held;
		if ( one ) {

			Object.assign( _grip, { load, hold, lead, within: u < 0.5 ? h1.within : h2.within, tasted: h1.tasted + ( h2.tasted - h1.tasted ) * u, palm: this.mine } );
			inHand( _grip, leg, space.up, turns, places, _held );

		} else {

			through( mid, 0, h0.carried, h1.carried, h2.carried, h3.carried, 0, 3 );
			turning( way, 0, h0.carried, h1.carried, h2.carried, h3.carried, 3 );

		}
		for ( let k = 0; k < 3; k ++ ) _thing[ k ] = mid[ k ] + _change[ OFF + k ];
		mul( _thing, 3, _change, OFF + 3, way, 0 );
		if ( ! one ) for ( let i = 0; i < 2; i ++ ) {

			through( _places, i * 3, h0.ends, h1.ends, h2.ends, h3.ends, i * 3, 3 );
			pointOf( turns, places, i, toolOf( hold, this.mine ), _points, i * 3 );
			_firm[ i ] = h1.firm[ i ] + ( h2.firm[ i ] - h1.firm[ i ] ) * u;

		}
		if ( ! one ) goesWith( _thing, _places, _points, _firm );
		// (and where it is in the world, the nearer it is to where it lies)
		const near = m1.near + ( m2.near - m1.near ) * u, side = alike( _lies, _thing, 3 );
		for ( let k = 0; k < 7; k ++ ) _thing[ k ] += ( _lies[ k ] * ( k < 3 ? 1 : side ) - _thing[ k ] ) * near;
		normalize( _thing, 3 );
		space.outOf( at, 0, _thing, 0 );
		space.turnOut( turned, 0, _thing, 3 );

	}

}

// A thing, its middle and its turn, brought to where both hands have it: `places` of it, seen from it, to the `points` where the hands
// are, by their middle and the way from the one to the other. `firm`: how firmly each has hold of it.
function goesWith( thing: Float64Array, places: Float64Array, points: Float64Array, firm: ArrayLike<number> ): void {

	const all = firm[ 0 ] + firm[ 1 ];
	if ( ! ( all > 0 ) ) return;
	turn( places, 0, thing, 3, places, 0 );
	turn( places, 3, thing, 3, places, 3 );
	let from = 0, to = 0;
	for ( let k = 0; k < 3; k ++ ) {

		from += ( _p[ k ] = places[ 3 + k ] - places[ k ] ) ** 2;
		to += ( _v[ k ] = points[ 3 + k ] - points[ k ] ) ** 2;

	}
	for ( let k = 0; k < 3; k ++ ) {

		_p[ k ] /= Math.sqrt( from ) || 1;
		_v[ k ] /= Math.sqrt( to ) || 1;

	}
	between( _q, 0, _p, 0, _v, 0 );
	partOf( _q, 0, _q, 0, Math.min( firm[ 0 ], firm[ 1 ] ) );
	mul( thing, 3, _q, 0, thing, 3 );
	for ( let k = 0; k < 3; k ++ ) thing[ k ] = 0;
	for ( let i = 0; i < 2; i ++ ) {

		turn( _p, 0, _q, 0, places, i * 3 );
		for ( let k = 0; k < 3; k ++ ) thing[ k ] += ( points[ i * 3 + k ] - _p[ k ] ) * firm[ i ] / all;

	}

}

// ---- between moments: a cubic through them (Catmull and Rom's), `u` of the way from the second to the third

const _c = new Float64Array( 4 );
function cubic( u: number ): void {

	const uu = u * u, uuu = uu * u;
	_c[ 0 ] = uu - ( u + uuu ) / 2;
	_c[ 1 ] = 1 - 2.5 * uu + 1.5 * uuu;
	_c[ 2 ] = u / 2 + 2 * uu - 1.5 * uuu;
	_c[ 3 ] = ( uuu - uu ) / 2;

}

function through( out: Float64Array, o: number, a: Float64Array, b: Float64Array, c: Float64Array, d: Float64Array, i: number, size: number ): void {

	for ( let k = 0; k < size; k ++ ) out[ o + k ] = a[ i + k ] * _c[ 0 ] + b[ i + k ] * _c[ 1 ] + c[ i + k ] * _c[ 2 ] + d[ i + k ] * _c[ 3 ];

}

/** The same of a turn. */
function turning( out: Float64Array, o: number, a: Float64Array, b: Float64Array, c: Float64Array, d: Float64Array, i: number ): void {

	const sa = alike( a, b, i ) * _c[ 0 ], sc = alike( c, b, i ) * _c[ 2 ], sd = alike( d, b, i ) * _c[ 3 ];
	for ( let k = 0; k < 4; k ++ ) out[ o + k ] = a[ i + k ] * sa + b[ i + k ] * _c[ 1 ] + c[ i + k ] * sc + d[ i + k ] * sd;
	normalize( out, o );

}

/** which of a turn's two ways of being written is the nearer to another's */
const alike = ( a: Float64Array, b: Float64Array, o: number ): number => a[ o ] * b[ o ] + a[ o + 1 ] * b[ o + 1 ] + a[ o + 2 ] * b[ o + 2 ] + a[ o + 3 ] * b[ o + 3 ] < 0 ? - 1 : 1;

const _place = new Float64Array( 6 ), _at: BodyPlace = { x: 0, z: 0, turn: 0 }, _hips = new Float64Array( 3 ), _local = new Float64Array( COUNT * 4 ), _change = new Float64Array( CHANGES );
const _held = newLying(), _grip: Held = { load: null, hold: null, lead: 1, within: [ 0, 0, 0, 1 ], tasted: 0, palm: PALM }, _thing = new Float64Array( 7 ), _lies = new Float64Array( 7 ), _p = new Float64Array( 3 ), _v = new Float64Array( 3 ), _q = new Float64Array( 4 );
const _places = new Float64Array( 6 ), _points = new Float64Array( 6 ), _firm = new Float64Array( 2 );

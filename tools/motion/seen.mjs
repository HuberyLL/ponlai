// What a check reads of a body as it is seen, frame by frame: how each joint goes and turns, how its hands are bent, how
// they have hold of what they hold, and how that lies.
//
// The checks of how people move (verify-holds.mjs, verify-moves.mjs, tools/game/verify-bodies.mjs) judge what is drawn
// (packages/motion Shown.ts). They read it here, so that each measure is one and the same in all of them. A module; it is no
// command of its own:
//
//   const seen = new Seen( 1 / 60, performer.body );
//   performer.step( … );
//   seen.read( performer.shown );
//   seen.jump; // how much a joint's speed changed since the last frame, and whose
//
// Lengths are in m and times in s, unless one says legs (packages/motion Skeleton.ts).
import { SOLE } from '../../packages/motion/Feet.ts';
import { gapTo, lowest } from '../../packages/motion/Load.ts';
import { PALM } from '../../packages/motion/Library.ts';
import { COUNT, J, JOINTS, PARENT } from '../../packages/motion/Skeleton.ts';
import { Space } from '../../packages/motion/Space.ts';
import { from, seenFrom, toVector, turn, wrap } from '../../packages/motion/quat.ts';

export const HANDS = [ J.leftHand, J.rightHand ];
const FEET = [ J.leftFoot, J.rightFoot ], BALL = 1;
/** how far to each side what is in the ground is still in it (m): it is not where it is hardly past an edge */
const AROUND = [ [ 0, 0 ], [ 0.05, 0 ], [ - 0.05, 0 ], [ 0, 0.05 ], [ 0, - 0.05 ] ];
/** how thick a hand is, where the way to a thing is looked for from its back (legs) */
const THICK = 0.04;
const AXES = [ [ 1, 0, 0 ], [ 0, 1, 0 ], [ 0, 0, 1 ] ];

/** how far apart two of a list's points are, its numbers three by three */
export const apart = ( a, b, o ) => Math.hypot( a[ o ] - b[ o ], a[ o + 1 ] - b[ o + 1 ], a[ o + 2 ] - b[ o + 2 ] );

export class Seen {

	/** the frame that was read last, and what the body has to do with in it */
	shown = null;
	load = null;
	/** each joint's place in the world; how fast it goes and how fast it turns from the one before it (null: not known yet) */
	at = null;
	rate = null;
	spin = null;
	/** the most a joint's speed (m/s) and its turning (rad/s) changed by since the last frame, and whose it is; and how much the
	 * speed of what the body has to do with did */
	jump = [ 0, '' ];
	jerk = [ 0, '' ];
	flung = 0;
	/** the most a hand is turned about its forearm, a forearm about its own length, and a hand bent from it (rad) */
	wrung = 0;
	rolled = 0;
	bent = 0;
	#dt;
	#leg;
	#sole;
	#space = new Space();
	#soles = null;
	#treads = null;
	#bends = null;
	#thing = null;

	/** A body seen every `dt` seconds: its legs' length (m), and where its feet turn about, if not where a person's do
	 * (packages/motion Performer.ts `BodyFigure`). */
	constructor( dt, { leg, ankle = null } ) {

		this.#dt = dt;
		this.#leg = leg;
		this.#sole = SOLE.map( ( [ x, y, z ] ) => [ x, y - ( ankle?.[ 0 ] ?? 0 ), z - ( ankle?.[ 1 ] ?? 0 ) ] );

	}

	/** The next frame. `load`: what the body has to do with, where that is another thing than it takes it for. */
	read( shown, load = shown.load ) {

		const { place, height, tilt, turns, places } = shown, dt = this.#dt, space = this.#space, { at: was, rate: went, spin: spun } = this, bent = this.#bends, thing = this.#thing;
		this.shown = shown;
		this.load = load;
		space.set( place, height, tilt[ 0 ], tilt[ 1 ], 1 );
		const at = this.at = new Float64Array( COUNT * 3 ), bends = this.#bends = new Float64Array( COUNT * 4 );
		for ( let j = 0; j < COUNT; j ++ ) {

			space.outOf( at, j * 3, places, j * 3 );
			if ( j ) from( bends, j * 4, turns, PARENT[ j ] * 4, turns, j * 4 );

		}
		this.rate = was && at.map( ( x, i ) => ( x - was[ i ] ) / dt );
		this.#treads = this.#soles;
		this.#soles = FEET.map( ( j ) => this.#sole.map( ( p ) => {

			turn( _v, 0, turns, j * 4, p, 0 );
			return this.world( _v.map( ( x, k ) => x * this.#leg + places[ j * 3 + k ] ) );

		} ) );
		this.spin = null;
		if ( bent ) {

			this.spin = new Float64Array( COUNT * 3 );
			for ( let j = 1; j < COUNT; j ++ ) {

				from( _q, 0, bent, j * 4, bends, j * 4 );
				toVector( this.spin, j * 3, _q, 0 );

			}
			for ( let i = 0; i < COUNT * 3; i ++ ) this.spin[ i ] /= dt;

		}
		this.jump = went ? this.#most( this.rate, went ) : [ 0, '' ];
		this.jerk = spun ? this.#most( this.spin, spun ) : [ 0, '' ];

		// (a hand's turn about its forearm, and what is left of its bend without that)
		const roll = ( o ) => Math.abs( wrap( 2 * Math.atan2( bends[ o ], bends[ o + 3 ] ) ) ), hands = HANDS.map( ( j ) => j * 4 );
		this.wrung = Math.max( ...hands.map( roll ) );
		this.rolled = Math.max( ...hands.map( ( o ) => roll( o - 4 ) ) );
		this.bent = Math.max( ...hands.map( ( o ) => 2 * Math.acos( Math.min( Math.hypot( bends[ o ], bends[ o + 3 ] ), 1 ) ) ) );

		const now = this.#thing = load && { load, at: Float64Array.from( shown.at ), rate: null };
		this.flung = 0;
		if ( now && thing?.load === load ) {

			now.rate = now.at.map( ( x, k ) => ( x - thing.at[ k ] ) / dt );
			if ( thing.rate ) this.flung = apart( now.rate, thing.rate, 0 );

		}
		return this;

	}

	#most( now, was ) {

		let most = 0, whose = 0;
		for ( let j = 0; j < COUNT; j ++ ) {

			const by = apart( now, was, j * 3 );
			if ( by > most ) most = by, whose = j;

		}
		return [ most, JOINTS[ whose ] ];

	}

	/** A point of the body's space in the world, and one of the world seen from the body. */
	world( p, out = new Float64Array( 3 ) ) {

		this.#space.outOf( out, 0, p, 0 );
		return out;

	}

	body( p, out = new Float64Array( 3 ) ) {

		this.#space.into( out, 0, p, 0 );
		return out;

	}

	/** How far a point of the body's space is from what the body has to do with (less than 0: in it). `held`: from its handle, if it
	 * has one. */
	gap( p, held = false ) {

		const { load, shown: { at, turned } } = this;
		this.world( p, _v );
		for ( let k = 0; k < 3; k ++ ) _v[ k ] -= at[ k ];
		seenFrom( _v, 0, turned, 0, _v, 0 );
		return gapTo( load, _v[ 0 ], _v[ 1 ], _v[ 2 ], held );

	}

	/** How a foot (0 the left one) is on the ground (its height at a point of the world): how high the lowest of its sole is over
	 * it, how fast that goes along it, and how deep the ball of the foot is in it: so far down, and to every side. */
	foot( i, ground ) {

		const over = this.#soles[ i ].map( ( p ) => p[ 1 ] - ground( p[ 0 ], p[ 2 ] ) ), low = over.indexOf( Math.min( ...over ) ), now = this.#soles[ i ][ low ], was = this.#treads?.[ i ][ low ] ?? now, [ x, y, z ] = this.#soles[ i ][ BALL ];
		return { over: over[ low ], goes: Math.hypot( now[ 0 ] - was[ 0 ], now[ 2 ] - was[ 2 ] ) / this.#dt, sunk: Math.min( ...AROUND.map( ( [ a, b ] ) => ground( x + a, z + b ) - y ) ) };

	}

	/** How a hand (0 the left one) is at that: how far its palm is from it, and how squarely it faces it, from 1 to -1 (away from
	 * it). `tool`: which point of the hand is meant (legs; the left one's, from the wrist); `alone`: it holds it by itself, by
	 * the handle if there is one. */
	palm( i, tool = PALM, alone = false ) {

		const { turns, places } = this.shown, leg = this.#leg, j = HANDS[ i ], p = [ i ? - tool[ 0 ] : tool[ 0 ], tool[ 1 ], tool[ 2 ] ?? 0 ];
		turn( p, 0, turns, j * 4, p, 0 );
		for ( let k = 0; k < 3; k ++ ) p[ k ] = p[ k ] * leg + places[ j * 3 + k ];
		const off = this.gap( p, alone ), h = 1e-3;
		turn( _w, 0, turns, j * 4, [ 0, - 1, 0 ], 0 );
		// (the way to it from the back of the hand: down the slope of how far it is from there)
		const back = p.map( ( x, k ) => x - _w[ k ] * THICK * leg ), here = this.gap( back, alone ), slope = AXES.map( ( axis ) => ( here - this.gap( back.map( ( x, k ) => x + axis[ k ] * h ), alone ) ) / h );
		return { off, faces: slope.reduce( ( sum, x, k ) => sum + x * _w[ k ], 0 ) / ( Math.hypot( ...slope ) || 1 ) };

	}

	/** How high over the ground (its height at a point of the world) each of the points it would touch it with first is. */
	lies( ground ) {

		const { load, shown: { at, turned } } = this;
		AXES.forEach( ( axis, k ) => turn( _axes, k * 3, turned, 0, axis, 0 ) );
		return Array.from( { length: lowest( load, _axes, _low ) }, ( _, p ) => at[ 1 ] + _low[ p * 3 + 1 ] - ground( at[ 0 ] + _low[ p * 3 ], at[ 2 ] + _low[ p * 3 + 2 ] ) );

	}

}

const _q = new Float64Array( 4 ), _v = new Float64Array( 3 ), _w = new Float64Array( 3 ), _axes = new Float64Array( 9 ), _low = new Float64Array( 12 );

import { J, QUAT } from '../motion/index.ts';
import { clamp } from './Hands.ts';
import { Spring } from './Spring.ts';
import { BENT, EACH, LIMB, LIMBS, SIDE, askedOf, atLeast, jointsOf, newJoints, reachFor, reaches, type Stance } from './Stance.ts';

// Feet that meet the ground and go no deeper.
//
// A stance hangs from its hips, and so does all that it passes through on its way to another (Flow.ts): neither knows where the ground is. Whoever
// comes down touches it with his soles, and his hips go on for as long as his knees take to stop them. So a foot that would be in the
// ground is lifted out of it, turned as it was, and the knee has what that takes.
//
// Nor does a body on its way from one stance to another know that a foot of its own stands: the leg passes over with all the rest, and the foot
// would slide with it. So one that is on the ground stays where it came down until the stance he goes to lifts it (Planted).

/** how high an ankle is over the sole (legs) */
export const ANKLE = 0.074;
/** how far its heel is behind the ankle, and the tip of its toes before the ball of the foot (legs) */
export const HEEL = 0.05;
export const TIP = 0.065;
/** how wide it is to either side of its middle at each of these (legs): who gets up from crossed legs stands on its edge at first */
const WIDE = [ 0.034, 0.048, 0.042 ] as const;
/** from how near the ground on a foot gives way to it (legs), of who stands and of who comes to it or leaves it: a knee that is all but straight would be
 * bent at a stroke */
const SOFT = 0.022, SOFTER = 0.08;
/** and how much sooner it does to one that comes down fast (s): it has less time to stop */
const SOONER = 0.012;

/** how near the ground a sole is that comes to stand, how near to where it is meant to (legs), and how much faster than that it goes at the most
 * (m/s): one that is farther off or quicker has still to get there */
const LANDS = 0.05, NEARS = 0.3, SWINGS = 3;
/** how fast a foot goes over the ground at the most that stands there and turns or rolls (m/s) */
const CREEPS = 0.3;
/** how long it takes to go no more than it is meant to (s), how far from that it stands at the most (legs), farther off it is dragged, and how
 * quickly one that is lifted gets there (1/s) */
const STOPS = 0.035, DRAGS = 0.35, LIFTS = 10;
/** how far from where it is meant to a foot stands at the most (legs) before he takes a step (`steps`), how near it comes to stand, how quickly it gets there (1/s), and from how far on
 * it does not wait for the other one to stand: of who goes about, and of who stands so for what he does with his whole body, and may have to hop into that; and how high it goes for that (so much of how far it
 * has to go, and at the most; legs) */
const EASY = { steps: DRAGS, near: NEARS, lifts: LIFTS, hops: Infinity };
export const SURE = { steps: 0.1, near: 0.05, lifts: 18, hops: 0.3 };
/** and of who comes to stand ready: one foot after the other, unless that is farther than a foot is left behind */
export const CALM = { steps: 0.08, near: 0.05, lifts: 24, hops: 0.33 };
const HOPS = 0.4, HOPPED = 0.11;
/** how soon a leg stretches that the ground has kept bent (1/s) */
const STRETCHES = 12;
/** how high a foot goes over the ground that has still to get to where it is to stand (legs): so much of how far that is, once the other one stands already, and
 * at the most; one that swings, which is so much faster than it may come to stand, and at least so far from where it is meant to be; and how quickly it is
 * lifted for that (1/s) */
const OVER = 0.3, HIGHEST = 0.07, CLEARS = 0.05, OFF = 0.1, RISES = 30;

/** how much lower than he is meant to be he is at the most whose feet stand farther off (legs), and how quickly he gets there (1/s) */
const LOWEST = 0.06, SINKS = 25;

const _to = new Float64Array( 3 ), _foot = new Float64Array( 4 );
const joints = newJoints(), _meant = newJoints();

/** How high the lowest of a foot is (a leg's number in LIMBS; legs): its heel, the ball of it or the tip of its toes, or an edge of it there. */
export function soleOf( { turns, places }: { turns: ArrayLike<number>; places: ArrayLike<number> }, offsets: ArrayLike<number>, l: number ): number {

	const { end } = LIMBS[ l ], toes = end + 1, ball = ANKLE + offsets[ toes * 3 + 1 ];
	let low = Infinity;
	for ( const [ joint, by, up, ahead, wide ] of [ [ end, end, ANKLE, - HEEL, WIDE[ 0 ] ], [ toes, end, ball, 0, WIDE[ 1 ] ], [ toes, toes, ball, TIP, WIDE[ 2 ] ] ] ) {

		_to.set( [ 0, - up, ahead ] );
		QUAT.turn( _to, 0, turns, by * 4, _to, 0 );
		const down = _to[ 1 ];
		_to.set( [ wide, 0, 0 ] );
		QUAT.turn( _to, 0, turns, by * 4, _to, 0 );
		low = Math.min( low, places[ joint * 3 + 1 ] + down - Math.abs( _to[ 1 ] ) );

	}
	return low;

}

/** How high the soles of a stance are (legs). */
export function solesOf( stance: Readonly<Stance>, offsets: ArrayLike<number>, out: Float64Array ): void {

	jointsOf( stance, { offsets }, joints );
	for ( const i of [ 0, 1 ] ) out[ i ] = soleOf( joints, offsets, i + 2 );

}

/** Lifts the feet of a stance out of the ground, which is so much higher than where the body is (`ground`, legs), all the way or a share of it (`by`), and
 * sooner as he comes down faster (`falls`, legs/s). Who walks has his feet as deep as his steps have them: their soles are so high (`meant`, legs), and
 * that counts all of it or a `share`. `lifted`: by how much each was lifted a step ago. */
export function tread( stance: Stance, offsets: ArrayLike<number>, ground: number, falls: number, by: number, meant: ArrayLike<number>, share: number, lifted: Float64Array, dt: number ): void {

	const soft = SOFTER + ( SOFT - SOFTER ) * share + falls * SOONER * ( 1 - share );
	jointsOf( stance, { offsets }, joints );
	for ( const i of [ 0, 1 ] ) {

		// (a leg that the ground no longer keeps bent, as a blow throws him up from it, stretches in its own time)
		const l = i + 2, up = lifted[ i ] = Math.max( by * ( atLeast( ground - soleOf( joints, offsets, l ), 0, soft ) - share * atLeast( ground - meant[ i ], 0, soft ) ), lifted[ i ] * Math.exp( - dt * STRETCHES ) );
		if ( up > 1e-5 ) shift( stance, offsets, l, 0, up, 0 );

	}

}

// A foot of a stance (whose joints are in `joints`) so much farther aside, up and ahead, turned as it was. It tells which share of the way from the hip
// to there its leg gets.
function shift( stance: Stance, offsets: ArrayLike<number>, l: number, x: number, y: number, z: number ): number {

	const { turns, places } = joints, { numbers } = stance, { root, mid, end } = LIMBS[ l ], n = LIMB + l * EACH, by = [ x, y, z ];
	const length = Math.hypot( offsets[ mid * 3 ], offsets[ mid * 3 + 1 ], offsets[ mid * 3 + 2 ] ) + Math.hypot( offsets[ end * 3 ], offsets[ end * 3 + 1 ], offsets[ end * 3 + 2 ] );
	for ( let k = 0; k < 3; k ++ ) _to[ k ] = ( places[ end * 3 + k ] - places[ root * 3 + k ] ) / length;
	// (as far as it was already it reaches: told so twice, a knee that is all but straight would be bent by a hair's breadth)
	const was = Math.hypot( _to[ 0 ], _to[ 1 ], _to[ 2 ] );
	for ( let k = 0; k < 3; k ++ ) _to[ k ] += by[ k ] / length;
	const far = Math.hypot( _to[ 0 ], _to[ 1 ], _to[ 2 ] ), gets = Math.min( Math.max( reaches( far, true ), was ), far ) / far;
	for ( let k = 0; k < 3; k ++ ) _to[ k ] *= gets;
	QUAT.seenFrom( _to, 0, turns, J.hips * 4, _to, 0 );
	QUAT.from( _foot, 0, turns, J.hips * 4, turns, end * 4 );
	reachFor( stance, l, offsets, _to, _foot, numbers[ n + SIDE ] );
	numbers[ n + BENT ] = askedOf( l, numbers[ n + BENT ] );
	return gets;

}

/** A foot that is brought past the other is no lower over the ground than so (`least`), from `soft` higher on (legs), as far as that counts yet (`by`: 0 to 1): its knee bends for it. */
export function overIt( stance: Stance, offsets: ArrayLike<number>, l: number, least: number, soft: number, by: number ): void {

	jointsOf( stance, { offsets }, joints );
	const sole = soleOf( joints, offsets, l );
	if ( sole < least + soft ) shift( stance, offsets, l, 0, ( atLeast( sole, least, soft ) - sole ) * by, 0 );

}

/** The feet that stand, and where. */
export class Planted {

	// where the ball of each stands, and how much faster it goes there still than it is meant to (world: m, m/s); where it was, and where it was meant to
	// be; and by how much it is off where its leg has it (m: x, z), and higher (m)
	private readonly feet = [ 0, 1 ].map( () => ( { stands: false, x: 0, z: 0, vx: 0, vz: 0, was: [ NaN, NaN ], meant: [ NaN, NaN ], far: 0, off: new Spring( 2, LIFTS, 1 ), up: new Spring( 1, RISES, 1 ) } ) );

	// how much lower he is for them (legs)
	private readonly sinks = new Spring( 1, SINKS, 1 );

	reset(): void {

		this.sinks.reset( 0 );
		for ( const foot of this.feet ) {

			foot.stands = false;
			foot.was.fill( NaN );
			foot.meant.fill( NaN );
			foot.off.reset( 0, 0 );
			foot.up.reset( 0 );

		}

	}

	/** How far from where his steps have it a foot stands (world: m). */
	strays( i: number, out: { x: number; z: number } ): void {

		const { stands, off: { at } } = this.feet[ i ];
		out.x = stands ? at[ 0 ] : 0;
		out.z = stands ? at[ 1 ] : 0;

	}

	/** Whether a foot stands where it is, and is not on a step to where it is meant to. */
	stands( i: number ): boolean { return this.feet[ i ].stands; }

	/** What it goes by is another movement from now on. */
	anew(): void { for ( const { meant } of this.feet ) meant.fill( NaN ); }

	/** One step of a body that is at `place`, on its way to a stance that is `meant`. `stands` is whether each foot does as he steps (null: it is
	 * not on the ground), `how` how near to where it is meant to. */
	step( dt: number, stance: Stance, meant: Readonly<Stance>, offsets: ArrayLike<number>, leg: number, place: { x: number; z: number; turn: number }, stands: readonly boolean[] | null, { steps: from, near, lifts, hops } = EASY ): void {

		if ( ! stands && this.feet.every( ( { off: { at }, up } ) => Math.hypot( at[ 0 ], at[ 1 ], up.at[ 0 ], this.sinks.at[ 0 ] ) < 1e-4 ) ) {

			this.reset();
			return;

		}
		jointsOf( meant, { offsets }, _meant );
		jointsOf( stance, { offsets }, joints );
		const s = Math.sin( place.turn ), c = Math.cos( place.turn );
		const world = ( { places }: { places: ArrayLike<number> }, j: number ) => [ place.x + ( places[ j * 3 ] * c + places[ j * 3 + 2 ] * s ) * leg, place.z + ( places[ j * 3 + 2 ] * c - places[ j * 3 ] * s ) * leg ];
		this.feet.forEach( ( foot, i ) => {

			const { up, was, meant } = foot, { at, rate } = foot.off, l = i + 2, ball = LIMBS[ l ].end + 1, [ wx, wz ] = world( joints, ball ), to = world( _meant, ball );
			// (how fast it is meant to go: it has its reasons where it does not stand quite still. One that goes faster than that is on its way to where it
			// stands, and what stands already does not go there with it)
			const known = meant[ 0 ] === meant[ 0 ], came = was[ 0 ] === was[ 0 ], mx = known ? ( to[ 0 ] - meant[ 0 ] ) / dt : 0, mz = known ? ( to[ 1 ] - meant[ 1 ] ) / dt : 0;
			const creeps = Math.min( CREEPS / Math.max( Math.hypot( mx, mz ), 1e-6 ), 1 ), vx = mx * creeps, vz = mz * creeps;
			const own = [ wx + at[ 0 ], wz + at[ 1 ] ], fast = came ? [ ( own[ 0 ] - was[ 0 ] ) / dt - vx, ( own[ 1 ] - was[ 1 ] ) / dt - vz ] : [ 0, 0 ];
			const off = Math.hypot( own[ 0 ] - to[ 0 ], own[ 1 ] - to[ 1 ] ) / leg, sole = soleOf( joints, offsets, l );
			// (one that stands farther from there than a foot can is not dragged over the ground while the other one holds him: he takes a step)
			const other = this.feet[ 1 - i ], steps = foot.stands && ( off > from && other.stands && off >= other.far || off > hops );
			if ( ! stands?.[ i ] || steps || ! foot.stands && ( sole > LANDS || off > near || Math.hypot( fast[ 0 ], fast[ 1 ] ) > SWINGS ) ) {

				foot.stands = false;
				foot.off.quick = lifts;
				foot.off.step( dt, 0, 0 );
				const goes = came && stands ? Math.hypot( own[ 0 ] - was[ 0 ], own[ 1 ] - was[ 1 ] ) / dt : 0;
				const over = Math.max( hops < Infinity ? clamp( ( off - near ) * HOPS, 0, HOPPED ) : stands?.[ i ] && other.stands ? clamp( ( off - near ) * OVER, 0, HIGHEST ) : 0, clamp( goes / SWINGS - 1, 0, 1 ) * clamp( off / OFF, 0, 1 ) * CLEARS );
				up.step( dt, over > 0 ? Math.max( over - sole, 0 ) * leg : 0 );

			} else {

				if ( ! foot.stands ) {

					foot.stands = true;
					[ foot.x, foot.z ] = came ? was : own;
					[ foot.vx, foot.vz ] = fast;

				}
				const k = Math.exp( - dt / STOPS );
				foot.vx *= k;
				foot.vz *= k;
				const dx = foot.x + ( vx + foot.vx ) * dt - wx, dz = foot.z + ( vz + foot.vz ) * dt - wz, by = Math.min( DRAGS * leg / Math.hypot( dx, dz ), 1 );
				foot.x = wx + dx * by;
				foot.z = wz + dz * by;
				// (once it is lifted it goes on as it went)
				rate[ 0 ] = ( dx * by - at[ 0 ] ) / dt;
				rate[ 1 ] = ( dz * by - at[ 1 ] ) / dt;
				at[ 0 ] = dx * by;
				at[ 1 ] = dz * by;
				up.step( dt, 0 );

			}
			foot.far = off;
			meant[ 0 ] = to[ 0 ];
			meant[ 1 ] = to[ 1 ];

		} );
		// (who stands farther from his feet than he is meant to is lower by what his legs then lack: his knees would be all but straight, and a hair's
		// breadth is a hand's at a knee that is)
		const { places } = joints, { sinks } = this, far = this.feet.map( ( { stands: on, off: { at } }, i ) => {

			const { root, end } = LIMBS[ i + 2 ], [ x, y, z ] = [ 0, 1, 2 ].map( ( k ) => places[ end * 3 + k ] - places[ root * 3 + k ] ), ax = x + ( at[ 0 ] * c - at[ 1 ] * s ) / leg, az = z + ( at[ 0 ] * s + at[ 1 ] * c ) / leg;
			return on ? - y - Math.sqrt( Math.max( x * x + y * y + z * z - ax * ax - az * az, 0 ) ) : 0;

		} );
		sinks.step( dt, clamp( Math.max( ...far ), 0, LOWEST ) );
		const down = Math.max( sinks.at[ 0 ], 0 );
		stance.numbers[ 1 ] -= down;
		this.feet.forEach( ( foot, i ) => {

			const { up, was, off: { at } } = foot, l = i + 2, { root, end } = LIMBS[ l ], x = ( at[ 0 ] * c - at[ 1 ] * s ) / leg, z = ( at[ 0 ] * s + at[ 1 ] * c ) / leg;
			if ( Math.hypot( x, z, up.at[ 0 ], down ) > 1e-5 ) {

				const gets = shift( stance, offsets, l, x, up.at[ 0 ] / leg + down, z );
				// (one that is lifted is only as far behind as its leg is long: his knee would be straight until the meant one is well bent, and then bend
				// at a stroke)
				const h = root * 3, e = end * 3, bx = ( places[ e ] - places[ h ] + x ) * gets - places[ e ] + places[ h ], bz = ( places[ e + 2 ] - places[ h + 2 ] + z ) * gets - places[ e + 2 ] + places[ h + 2 ];
				if ( ! foot.stands && gets < 1 && Math.hypot( bx, bz ) < Math.hypot( x, z ) ) at[ 0 ] = ( bx * c + bz * s ) * leg, at[ 1 ] = ( bz * c - bx * s ) * leg;

			}
			[ was[ 0 ], was[ 1 ] ] = world( joints, end + 1 );
			was[ 0 ] += at[ 0 ];
			was[ 1 ] += at[ 1 ];

		} );

	}

}

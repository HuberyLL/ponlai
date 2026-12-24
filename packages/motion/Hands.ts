import type { Figure, Place } from './Performer.ts';
import type { Fingers } from './Fingers.ts';
import { Arms, LOWER, lengthOf, newContact, pointOf } from './Arm.ts';
import { Grasp } from './Fingers.ts';
import { PALM, palmsOf, past, type Library, type Pose } from './Library.ts';
import { BEARS, FINGERS, SCOOPS, barOf, foldsOf, gapTo, holdOf, lieOn, newBar, over, palmOn, singly, surface, weightOf, type Bar, type Hold, type Load } from './Load.ts';
import { smooth, type Ground } from './Feet.ts';
import { decay } from './Inertia.ts';
import { J, PARENT } from './Skeleton.ts';
import { folded } from './Choice.ts';
import { between, from, fromVector, mul, normalize, seenFrom, toVector, turn, wrap } from './quat.ts';

// A body's hands and the load they hold: worked out together, so that neither is ever put where the
// other is not.
//
// How a load is held is its own to say (Load.ts). What the hands do about it is the same for every one: while
// they have hold of it, it is where they carry it; while they do not, it lies where it was let go of. It passes
// from one to the other as a body does from one capture to another, by an offset that dies away, and from the
// hands to the ground on their way down. The hands come to its surface just before they take hold and leave
// it just after they let go (Arm.ts), and their fingers close on it (Fingers.ts), so a load of any size is
// held by what it is, whatever the captured person held.
//
// Where the hands carry it:
//
// - what takes both is where the captured hands hold theirs: between the palms and along them, and for a load
//   that people shoulder over the shoulder once the hand that leads is up there, round the front of it on the
//   way. The captures say when hands have hold of something (Library.ts `contact`);
// - what one hand holds goes with that hand, whatever else the body does. The arm is held as a captured one
//   that carries something so (`carry`), the more the heavier it is, and swings on with the steps for the rest;
//   the hand keeps upright what would spill, and level what is long; and it keeps clear of the leg. The body
//   goes down for it by the captures of one hand going down, which touch something at a moment (`touched`).
//
// A load that lies lower than the captured hands go is reached with the whole body: the hips go down
// (`stoop`) as far as a squat, and the back bows for the rest. What the captured hands end over it by is
// made up over all their way down, in step with it (`HIGH`), and given back on their way up: a body
// that bends a little further than the captured one does so from the start.
//
// What the hands have further to go than the captured ones takes them longer: a load that lies lower than
// the captured one did, or goes up on a shoulder, is not lifted in the time the other took. The capture
// is played as much slower (`pace`) as they would else go quicker than it has them go.
//
// A free hand that the capture brings to its own mouth is brought to the figure's, however long the
// figure's arms are; and one that holds something brings the near rim of that there.

/** frames before a hold, and after it, over which a hand comes to the load's side and leaves it */
const NEAR = 10;
/** frames before letting go over which the load comes down to the ground */
const LAY = 14;
/** how far off the place it is to lie at a load is still brought there by the hands alone as they lay
 * it (m, rad) */
const AIMED = 0.2, ASKEW = 0.4;
/** seconds in which what a load is off its place in the hands by halves, and off its way up on the
 * shoulder, and what a hand's share in the load is off as it comes to it, as it leaves it, and as it comes
 * to steady it on the other's shoulder, wherever the body goes on from then */
const SETTLES = 0.2, SWINGS = 0.14, LAG = 0.02, LEAVES = 0.07, STEADIES = 0.12;
/** how high the leading hand is from its shoulder (legs) as a load begins to go up on it, and as it lies
 * there; how far over the joint and beside the middle of the head it then lies (legs), and how much its
 * front end is down, under the hand on it (rad) */
const RISES = - 0.45, UP = - 0.05, OVER = 0.07, HEAD = 0.11, TIPPED = 0.12;
/** the palms are this far behind the middle of what they hold between them at most (legs) */
const BEHIND = 0.05;
/** how high over the ground a load is clear of the feet, and by how much more it gives way to them
 * (legs) */
const FOOT = 0.15;
/** the legs' bones and half their thickness, how far at most a load is held ahead for them (legs), the
 * seconds in which what it is off that by halves, the share of an arm it is held out to at
 * most, and how much lower the shoulders may go for that (legs) */
const LIMBS = [ [ J.leftUpperLeg * 3, J.leftLowerLeg * 3, 0.075 ], [ J.rightUpperLeg * 3, J.rightLowerLeg * 3, 0.075 ], [ J.leftLowerLeg * 3, J.leftFoot * 3, 0.055 ], [ J.rightLowerLeg * 3, J.rightFoot * 3, 0.055 ] ] as const, GIVEN = 0.3, GIVES = 0.05, REACHED = 0.95, LEANS = 0.12;
/** the chest's own depth before its joint (legs) */
const BELLY = 0.14;
/** how much lower than the captured one a body goes on bent knees, until its hips are as low as in a squat
 * (legs), and the rest by bowing, by how much at most (rad); seconds in which what the back is off its bow by
 * halves */
const SQUAT = 0.34, BOWS = 1.25, STRAIGHTENS = 0.07;
/** how high the captured hands are as they begin to go lower than they did for a load, and by how much at
 * least they are on their way to it then (legs) */
const HIGH = 0.9, DEEP = 0.25;
/** how much a hand tends to come from above to what lies on the ground, the share of its half width out to
 * which the palms lie under what is too wide to be held by its sides, half the width from which that is so, how
 * far in under the rim they lie of what is kept level on them, and how far from its edge a palm begins to turn
 * round that (legs), and the seconds in which the palms are half way in under it */
const GROUNDED = 0.6, PALMS = 0.6, SPANNED = 0.36, RIM = 0.015, EDGE = 0.06, GOES = 0.06;
/** which way the palms on what lies on the shoulder face, inward and up: the leading one on its outer side, the other
 * under it */
const STEADIED = [ [ 0.83, 0.55 ], [ 0.2, 1 ] ] as const;
/** how much quicker than the captured hands (legs a second) these, or what they hold, may go, and the seconds
 * in which the pace is half way to what that asks for, and the least it is */
const QUICKER = 0.15, PACED = 0.03, SLOWEST = 0.3;
/** where the mouth is from the head's joint (legs: up, ahead), how near it a hand is at it, and how near the
 * captured one is with what it holds there; how far back what one drinks from is tipped (rad) */
const MOUTH = [ 0.03, 0.11 ] as const, AT_MOUTH = 0.32, SIPS = 0.13, TIPS = 0.7;
/** a hand's share in a load under which it is off it */
const FREE = 0.02;
/** where a left hand holds a thing, from its wrist (legs): in the palm, at the roots of the bent fingers, and
 * between the tips of the fingers and the thumb */
const IN: Readonly<Record<'palm' | 'hook' | 'tips', readonly [ number, number, number ]>> = { palm: [ PALM[ 0 ] + 0.03, PALM[ 1 ], 0 ], hook: [ 0.15, - 0.022, 0 ], tips: [ 0.165, - 0.03, 0.02 ] };
const BOTH = [ PALM[ 0 ], PALM[ 1 ], 0 ] as const;
/** how much of an arm's swing a load takes away: what is kept upright; and at least, by each kg, by each leg of
 * its length, and at most. Seconds in which the arm is half way to how it carries */
const LEVEL = 0.9, STEADY = 0.3, BY_WEIGHT = 0.12, BY_LENGTH = 0.25, STEADIEST = 0.92, CARRIES = 0.16;
/** how far before and behind a leg what hangs beside it still makes way for it, and the room between them (legs) */
const PASSES = 0.15, ROOM = 0.015;

/** What the hands are fitted to: a body on its feet (`turns`, `places`: legs, from the ground under it). */
export interface Holding {
	library: Library;
	body: Figure;
	place: Readonly<Place>;
	/** the ground under the body (m) */
	height: number;
	turns: Float32Array;
	places: Float32Array;
	/** the capture's joints' places (Feet.ts) */
	captured: Float32Array;
	frame: number;
	mirrored: boolean;
	/** whether its hands are to go for the load, or to let go of it */
	busy: boolean;
	/** how much lower than the capture has it the body is for them already (legs) */
	stooped: number;
	/** how high the captured hands are as they take the load, or let go of it (legs), if the capture goes
	 * there, and whether it is another moment's than the last step's */
	meets: number | null;
	passed: boolean;
	/** frames until they do (Infinity: they do not), and where the load is to lie once they let go of it (null:
	 * wherever they bring it) */
	until: number;
	lies: Readonly<Place> | null;
	/** whether the hand that goes down alone has just touched what it went for */
	touched: boolean;
	leftHanded: boolean;
}

export class Hands {

	/** what the body has to do with: in its hands or on the ground, and how it holds it */
	load: Load | null = null;
	hold: Hold | null = null;
	held = false;
	/** the middle of the load (world, m) and its turn there; the way its length lies (rad, 0 along +z) and how
	 * much its front end is up */
	readonly at = new Float64Array( 3 );
	readonly turned = Float64Array.of( 0, 0, 0, 1 );
	turn = 0;
	tip = 0;
	/** how much lower the hips are to go for the hands to reach (legs) */
	stoop = 0;
	/** how quickly the capture is to be played, of its own speed */
	pace = 1;
	/** the fingers (Fingers.ts) */
	readonly grasp = new Grasp();
	private readonly arms = new Arms();
	// where the captured palms, and these and the load in them, were from the body (legs)
	private readonly path = new Float64Array( 6 );
	private readonly gone = new Float64Array( 9 );
	// how the load lies in both hands: its length from the line between them (rad); and in one: its turn, seen from
	// the hand
	private fold = 0;
	private readonly within = Float64Array.of( 0, 0, 0, 1 );
	// what it is off its place in the hands by (world: x, y, z, and a turn as the axis times the angle)
	private readonly gap = new Float64Array( 6 );
	private readonly gapRate = new Float64Array( 6 );
	// how much higher it is, not to be in the ground (m)
	private readonly lifted = new Float64Array( 1 );
	private readonly liftedRate = new Float64Array( 1 );
	// how much further from the body it is, not to have the legs in it (legs)
	private readonly given = new Float64Array( 1 );
	private readonly givenRate = new Float64Array( 1 );
	// how far the palms have come in under it, from 0 to 1
	private readonly borne = new Float64Array( 1 );
	private readonly borneRate = new Float64Array( 1 );
	// how far up on the shoulder it is, from 0 to 1
	private readonly raised = new Float64Array( 1 );
	private readonly raisedRate = new Float64Array( 1 );
	private readonly was = new Float64Array( 7 );
	// whether that is known from the last step, and whether the body was only just put here
	private known = false;
	private fresh = true;
	private readonly lies = new Float64Array( 2 );
	// the turn it has on the shoulder from the body's
	private over = 0;
	// the figure's own size (m), and how near the mouth what one hand holds is, from 0 to 1
	private leg = 1;
	private tasted = 0;
	// whether what it last went for was one hand's
	private alone = false;
	// whether it has let go of the load and its hands are on their way from it still. (A capture's hands
	// may be on theirs where this body, which goes on from there, never held a thing.)
	private leaves = false;
	// each hand's share in the load
	private readonly share = new Float64Array( 2 );
	private readonly shareRate = new Float64Array( 2 );
	// how much of an arm's way is that of one that carries something in its hand
	private readonly carries = new Float64Array( 1 );
	private readonly carriesRate = new Float64Array( 1 );
	// how high the captured hands are where they meet the load, how much lower this body's then are, by
	// how much they now are, and what that is off by since the capture is another (legs)
	private meets: number | null = null;
	private deeper = 0;
	private lowered = 0;
	private readonly loweredOff = new Float64Array( 1 );
	private readonly loweredRate = new Float64Array( 1 );
	// how much lower than that the body goes for an arm too short for its load (legs)
	private readonly more = new Float64Array( 1 );
	private readonly moreRate = new Float64Array( 1 );
	// how far it bows for them (rad)
	private readonly bent = new Float64Array( 1 );
	private readonly bentRate = new Float64Array( 1 );
	// how much lower each shoulder is for the bow (legs)
	private readonly bowed = new Float64Array( 2 );

	/** The hands of a body put somewhere else, holding a load already or empty. */
	reset( load: Load | null, leg: number, held: boolean ): void {

		this.has( load, leg );
		this.held = held;
		this.known = false;
		this.fresh = true;
		this.leaves = held;
		this.stoop = 0;
		this.pace = 1;
		this.over = this.deeper = this.lowered = 0;
		this.meets = null;
		for ( const a of [ this.gap, this.gapRate, this.share, this.shareRate, this.loweredOff, this.loweredRate, this.more, this.moreRate, this.bent, this.bentRate, this.raised, this.raisedRate, this.carries, this.carriesRate, this.lifted, this.liftedRate, this.given, this.givenRate, this.borne, this.borneRate ] ) a.fill( 0 );
		this.bowed.fill( 0 );
		this.arms.reset();
		this.grasp.reset();
		this.within.set( UNTURNED );
		if ( held ) this.share.fill( 1 );
		if ( held && this.single ) this.carries[ 0 ] = 1;
		if ( load ) this.fold = foldsOf( load ) === 2 ? Math.PI / 2 : 0;

	}

	/** Another load than it had, or none, for a body whose legs are so long (m). */
	has( load: Load | null, leg: number ): void {

		this.load = load;
		this.hold = load && holdOf( load, leg );
		this.leg = leg;

	}

	/** Whether one hand holds it, or is to. */
	get single(): boolean {

		return this.hold !== null && singly( this.hold );

	}

	/** Whether they are off the load. */
	get off(): boolean {

		return ! this.held && Math.max( this.share[ 0 ], this.share[ 1 ] ) < FREE;

	}

	/** Lay the load on the ground, along which its length lies. */
	lay( x: number, z: number, turned: number, ground: Ground ): void {

		this.at[ 0 ] = x;
		this.at[ 2 ] = z;
		this.turn = turned;
		this.rest( ground );
		this.at[ 1 ] = this.lies[ 0 ];
		this.tip = this.lies[ 1 ];
		lying( this.turned, this.turn, this.tip );

	}

	// how the load lies on the ground under where it is now: how high its middle is, and `lieOn`'s tip
	private rest( ground: Ground ): void {

		const { load, at, lies } = this;
		lieOn( ground, at[ 0 ], at[ 2 ], this.turn, load?.half[ 2 ] ?? 0, lies );
		lies[ 0 ] += load?.half[ 1 ] ?? 0;

	}

	/** The arm of the hand that holds something alone, as one that carries it, over what the capture has it do:
	 * the pose is a body's joints' turns from their parents'. `free`: the capture's arm is to do as it does. */
	carry( dt: number, pose: Pose, { arms }: Library, leg: number, side: number, free: boolean ): void {

		const { carries, load } = this, to = load && this.held && this.single && ! free ? 1 : 0;
		carries[ 0 ] -= to;
		decay( carries, this.carriesRate, 0, CARRIES, dt );
		carries[ 0 ] += to;
		if ( ! load || ! ( carries[ 0 ] > 1e-3 ) ) return;
		const upright = load.open && this.hold !== 'hang', arm = upright ? arms.level : arms.hang, by = Math.min( carries[ 0 ], 1 ) * ( upright ? LEVEL : Math.min( STEADY + weightOf( load ) * BY_WEIGHT + load.half[ 2 ] / leg * BY_LENGTH, STEADIEST ) );
		if ( ! arm ) return;
		const first = side ? J.rightShoulder : J.leftShoulder, { turns } = pose;
		// (what is carried hangs: however the chest leans, the arm is held as on an upright one)
		mul( _q, 0, turns, J.hips * 4, turns, J.spine * 4 );
		mul( _q, 0, _q, 0, turns, J.chest * 4 );
		turn( _w, 0, _q, 0, UPWARD, 0 );
		between( _o, 0, _w, 0, UPWARD, 0 );
		mul( _o, 0, _o, 0, _q, 0 );
		for ( let i = 0; i < 4; i ++ ) {

			for ( let k = 0; k < 4; k ++ ) _own[ k ] = arm[ i * 4 + k ] * ( side === 0 && ( k === 1 || k === 2 ) ? - 1 : 1 );
			if ( i < 2 ) mul( _o, 0, _o, 0, _own, 0 );
			if ( i === 1 ) from( _own, 0, _q, 0, _o, 0 );
			mix( turns, ( first + i ) * 4, turns, ( first + i ) * 4, _own, by );
			if ( i === 0 ) mul( _q, 0, _q, 0, turns, first * 4 );

		}

	}

	fit( seconds: number, by: Holding, ground: Ground ): void {

		// (what dies away in the hands does so in their time)
		const dt = seconds * this.pace;
		const { library, body, place, height, turns, places, captured, frame, mirrored, busy, stooped, meets, passed, until, lies, touched, leftHanded } = by;
		const leg = this.leg = body.leg, C = Math.cos( place.turn ), S = Math.sin( place.turn ), { load, at, turned, share, gap, gapRate, was, single } = this, had = this.known && this.held, lead = leftHanded ? 0 : 1;
		if ( load && single ) this.arms.loose( lead, share[ lead ], turns, places, body );
		if ( load && single && this.held ) this.steer( dt, lead, turns, places, captured, body );
		palmsOf( turns, places, _p, 0 );
		_c.set( _p );
		for ( const k of [ 1, 4 ] ) _c[ k ] += stooped;
		if ( load ) this.alone = single;
		this.deepen( dt, meets, passed, ( this.alone ? _p[ lead * 3 + 1 ] : ( _p[ 1 ] + _p[ 4 ] ) / 2 ) + stooped, by, ground );
		const lower = Math.min( Math.max( this.lowered, 0 ) + Math.max( this.more[ 0 ], 0 ), LOWER );
		let need = 0;
		if ( load ) {

			const holds = single ? this.held !== touched : library.contact[ frame ] >> 2 > 0, down = this.held && until < Infinity ? smooth( 1 - until / LAY ) : 0;
			const across = Math.atan2( _p[ 5 ] - _p[ 2 ], _p[ 0 ] - _p[ 3 ] );
			let high = 0;
			if ( single ) {

				if ( ! this.held ) this.grip( lead, place, turns );
				this.inHand( lead, turns, places );

			} else {

				this.bear( dt, height );
				high = this.inHands( dt, by, across, holds, down );

			}
			_h[ 1 ] += stooped - this.lowered;
			_now[ 0 ] = place.x + ( _h[ 0 ] * C + _h[ 2 ] * S ) * leg;
			_now[ 1 ] = height + _h[ 1 ] * leg;
			_now[ 2 ] = place.z + ( _h[ 2 ] * C - _h[ 0 ] * S ) * leg;
			_yaw[ 1 ] = Math.sin( place.turn / 2 );
			_yaw[ 3 ] = Math.cos( place.turn / 2 );
			mul( _now, 3, _yaw, 0, _o, 0 );
			if ( holds ) {

				if ( ! this.held && this.known ) {

					// it is taken from where it lies, at rest there
					for ( let k = 0; k < 3; k ++ ) gap[ k ] = at[ k ] - _now[ k ];
					since( gap, 3, turned, 0, _now, 3 );
					since( _w, 0, _now, 3, was, 3 );
					for ( let k = 0; k < 3; k ++ ) {

						gapRate[ k ] = dt > 0 ? - ( _now[ k ] - was[ k ] ) / dt : 0;
						gapRate[ k + 3 ] = dt > 0 ? - _w[ k ] / dt : 0;

					}

				} else for ( let k = 0; k < 6; k ++ ) decay( gap, gapRate, k, SETTLES, dt );
				for ( let k = 0; k < 3; k ++ ) at[ k ] = _now[ k ] + gap[ k ];
				fromVector( _q, 0, gap, 3 );
				mul( turned, 0, _q, 0, _now, 3 );
				normalize( turned, 0 );
				// (never in the ground, however low the hand is)
				at[ 1 ] += this.kept( dt, ground( at[ 0 ], at[ 2 ] ) + this.reachOf( turned, 1 ) - at[ 1 ] );
				this.heading();
				// and set down on the ground as the hands go down with it
				if ( down > 0 ) {

					if ( lies ) {

						const x = lies.x - at[ 0 ], z = lies.z - at[ 2 ], near = Math.min( AIMED / Math.max( Math.hypot( x, z ), 1e-6 ), 1 ) * down;
						at[ 0 ] += x * near;
						at[ 2 ] += z * near;
						this.turn += Math.min( Math.max( folded( lies.turn - this.turn, foldsOf( load ) ), - ASKEW ), ASKEW );

					}
					this.rest( ground );
					at[ 1 ] += ( this.lies[ 0 ] - at[ 1 ] ) * down;
					lying( _q, this.turn, this.lies[ 1 ] );
					mix( turned, 0, turned, 0, _q, down );
					this.heading();

				}

			} else if ( this.held ) this.lay( at[ 0 ], at[ 2 ], this.turn, ground );
			this.held = holds;
			was.set( _now );
			this.known = true;

			this.bow( dt, lower - stooped, turns, places, body );

			// the hands on it, wherever it now is
			const x = ( at[ 0 ] - place.x ) / leg, z = ( at[ 2 ] - place.z ) / leg;
			_mid[ 0 ] = x * C - z * S;
			_mid[ 1 ] = ( at[ 1 ] - height ) / leg;
			_mid[ 2 ] = x * S + z * C;
			_yaw[ 1 ] *= - 1;
			mul( _o, 0, _yaw, 0, turned, 0 );
			const o = frame * 2, any = Math.min( library.grip[ o ], library.grip[ o + 1 ] );
			this.leaves = holds || this.leaves && any < NEAR;
			for ( let i = 0; i < 2; i ++ ) {

				const own = library.grip[ o + ( mirrored ? 1 - i : i ) ];
				const goal = single ? i !== lead ? 0 : holds ? 1 : smooth( 1 - until / NEAR ) : busy || this.leaves ? smooth( 1 - ( any + ( own - any ) * high ) / NEAR ) : 0;
				share[ i ] -= goal;
				// (the hand that steadies it on the shoulder comes to it at any time, and at leisure)
				if ( dt > 0 ) decay( share, this.shareRate, i, share[ i ] > 0 ? LEAVES : LAG + ( i === lead ? 0 : ( STEADIES - LAG ) * high ), dt );
				share[ i ] += goal;
				if ( share[ i ] < 1e-3 ) {

					this.arms.free( i );
					continue;

				}
				_g.held = single && this.held;
				if ( single ) this.onBar();
				else if ( this.hold === 'arms' || this.hold === 'shoulder' ) this.onLength( i, high, i === lead );
				else this.onSide( i );
				need = Math.max( need, this.arms.reach( dt, i, _g, share[ i ], stooped + this.bowed[ i ], turns, places, body ) );

			}

		} else {

			this.held = false;
			share.fill( 0 );
			this.shareRate.fill( 0 );
			this.bow( dt, lower - stooped, turns, places, body );

		}
		const { more } = this, short = Math.max( need - Math.max( this.lowered, 0 ), 0 );
		more[ 0 ] -= short;
		if ( dt > 0 ) decay( more, this.moreRate, 0, 0.06, dt );
		more[ 0 ] += short;
		this.stoop = Math.min( Math.max( this.lowered, 0 ) + Math.max( more[ 0 ], 0 ), LOWER, Math.max( places[ 1 ] + stooped - SQUAT, 0 ) );
		for ( let i = 0; i < 2; i ++ ) this.eat( dt, i, 1 - share[ i ], turns, places, captured, body );
		palmsOf( turns, places, _t, 0 );
		if ( load ) _t.set( _mid, 6 );
		if ( body.fingers ) this.clasp( seconds, body.fingers, turns, places );
		this.takeTime( seconds, load !== null, had && this.held );

	}

	// the way the load's length lies, and how much its front end is up
	private heading(): void {

		turn( _w, 0, this.turned, 0, AHEAD, 0 );
		this.turn = Math.atan2( _w[ 0 ], _w[ 2 ] );
		this.tip = Math.asin( Math.min( Math.max( _w[ 1 ], - 1 ), 1 ) );

	}

	// how much higher it is than the hands have it, which would have it `deep` in the ground (m): that dies away
	// once they no longer do
	private kept( dt: number, deep: number ): number {

		const { lifted, liftedRate } = this, was = lifted[ 0 ];
		decay( lifted, liftedRate, 0, LAG * 3, dt );
		if ( deep > lifted[ 0 ] && deep > 0 ) {

			lifted[ 0 ] = deep;
			liftedRate[ 0 ] = dt > 0 ? ( deep - was ) / dt : 0;

		}
		return lifted[ 0 ];

	}

	// how far the load, turned so, reaches from its middle along an axis (m)
	private reachOf( turned: ArrayLike<number>, axis: number ): number {

		let far = 0;
		for ( let k = 0; k < 3; k ++ ) {

			_w.fill( 0 );
			_w[ k ] = this.load!.half[ k ];
			turn( _w, 0, turned, 0, _w, 0 );
			far += Math.abs( _w[ axis ] );

		}
		return far;

	}

	// ---- where the hands carry it: its middle into `_h` and its turn into `_o`, in the body's space (legs)

	// Between both hands, or on the shoulder. Returns how far up on it, from 0 to 1.
	private inHands( dt: number, { places, body, place, stooped, leftHanded }: Holding, across: number, holds: boolean, down: number ): number {

		const load = this.load!, { leg } = body, { raised } = this, lead = leftHanded ? 0 : 1, joint = ( lead ? J.rightUpperArm : J.leftUpperArm ) * 3;
		// (a long load swings round as it goes up there and comes down: it takes its time)
		const goes = holds && this.hold === 'shoulder' ? smooth( ( _p[ lead * 3 + 1 ] - places[ joint + 1 ] - RISES ) / ( UP - RISES ) ) : 0;
		raised[ 0 ] -= goes;
		if ( this.known && holds ) decay( raised, this.raisedRate, 0, SWINGS, dt );
		else raised[ 0 ] = this.raisedRate[ 0 ] = 0;
		raised[ 0 ] += goes;
		const high = Math.min( Math.max( raised[ 0 ], 0 ), 1 );
		if ( this.off ) {

			// (by which of its sides is settled before the hands are at it)
			const turned = wrap( this.turn - place.turn - across ), quarter = Math.PI / 2;
			this.fold = foldsOf( load ) === 2 ? Math.sign( turned || 1 ) * quarter : Math.round( turned / quarter ) * quarter;

		}
		const side = Math.abs( Math.cos( this.fold ) ) > 0.5, deep = load.half[ side ? 2 : 0 ] / leg, tall = load.half[ 1 ] / leg, turned = across + this.fold;
		// (its end on the other side goes to the front of the shoulder, each hand on its own side of it all the way)
		if ( high < 1e-3 || ! this.known ) this.over = Math.round( ( turned + ( lead ? - 1 : 1 ) * Math.PI / 2 ) / Math.PI ) * Math.PI;
		// along the captured hands
		const sunk = stooped - this.lowered;
		_h[ 0 ] = ( _p[ 0 ] + _p[ 3 ] ) / 2;
		_h[ 1 ] = ( _p[ 1 ] + _p[ 4 ] ) / 2;
		_h[ 2 ] = ( _p[ 2 ] + _p[ 5 ] ) / 2;
		// (over the hands that come to bear it from under it, clear of the ground)
		const lies = this.hold === 'arms' || this.hold === 'shoulder', off = this.under( load.half[ side ? 0 : 2 ] / leg ) ? this.borne[ 0 ] : 0;
		_h[ 1 ] += lies ? tall * ( SCOOPS[ 0 ] + ( BEARS[ 0 ] - SCOOPS[ 0 ] ) * off ) : - over( tall ) + ( tall + over( tall ) ) * off;
		_h[ 2 ] += lies ? deep * ( SCOOPS[ 1 ] + ( BEARS[ 1 ] - SCOOPS[ 1 ] ) * off ) : Math.min( BEHIND, deep / 2 );
		// (clear of the belly, unless it is well under it)
		const chest = J.chest * 3, clear = places[ chest + 2 ] + BELLY + deep;
		_h[ 2 ] += Math.max( clear - _h[ 2 ], 0 ) * ( 1 - smooth( ( places[ chest + 1 ] - _h[ 1 ] + this.lowered - 0.35 ) / 0.2 ) );
		// (and before the feet where it is as low as they are, and where it comes to lie)
		const low = Math.max( 1 - smooth( ( _h[ 1 ] + sunk - tall - FOOT ) / FOOT ), down ), more = low > 0 ? Math.max( past( places, _h[ 0 ], _h[ 2 ], across ) + deep, 0 ) * low : 0;
		_h[ 0 ] += Math.sin( across ) * more;
		_h[ 2 ] += Math.cos( across ) * more;
		// (and before the knees and the thighs that would be in it)
		// (as far as the arms go)
		const wide = load.half[ side ? 0 : 2 ] / leg, U = J.leftUpperArm * 3, { offsets } = body, arm = lengthOf( offsets, U ) * REACHED;
		const aside = Math.max( wide - Math.abs( places[ U ] - places[ J.rightUpperArm * 3 ] ) / 2, 0 ), room = Math.sqrt( Math.max( arm ** 2 - aside ** 2 - Math.max( places[ U + 1 ] - _h[ 1 ] - over( tall ) - LEANS, 0 ) ** 2, 0 ) ) + ( places[ U + 2 ] + places[ J.rightUpperArm * 3 + 2 ] ) / 2 - _h[ 2 ];
		const further = this.gives( dt, Math.min( this.legs( places, _h[ 0 ], _h[ 1 ] + sunk, _h[ 2 ], across, wide, tall, deep ), Math.max( room, 0 ) ) * ( 1 - high ) );
		_h[ 0 ] += Math.sin( across ) * further;
		_h[ 2 ] += Math.cos( across ) * further;
		if ( high > 0 ) {

			// from before the body to over the shoulder, clear of the head, going round the joint
			const way = lead ? - 1 : 1, aside = way * Math.max( places[ joint ] * way, places[ J.head * 3 ] * way + HEAD + load.half[ 0 ] / leg );
			_h[ 0 ] -= aside;
			_h[ 1 ] -= places[ joint + 1 ] + this.lowered;
			_h[ 2 ] -= places[ joint + 2 ];
			const far = Math.hypot( _h[ 0 ], _h[ 1 ], _h[ 2 ] ), flat = Math.hypot( _h[ 0 ], _h[ 2 ] ) || 1, now = Math.atan2( _h[ 1 ], flat );
			const rise = now + ( Math.PI / 2 - now ) * high, out = far + ( OVER + tall - far ) * high, c = out * Math.cos( rise ) / flat;
			_h[ 0 ] = _h[ 0 ] * c + aside;
			_h[ 1 ] = out * Math.sin( rise ) + places[ joint + 1 ] + this.lowered;
			_h[ 2 ] = _h[ 2 ] * c + places[ joint + 2 ];

		}
		lying( _o, turned + wrap( this.over - turned ) * high, - TIPPED * high * Math.cos( this.over ) );
		return high;

	}

	// how far the palms are under what they bear so: all the way once it is clear of the ground, at `height`
	private bear( dt: number, height: number ): void {

		const { borne } = this, to = this.held ? smooth( ( ( this.at[ 1 ] - height ) - this.load!.half[ 1 ] ) / this.leg / FOOT ) : 0;
		borne[ 0 ] -= to;
		if ( this.known ) decay( borne, this.borneRate, 0, GOES, dt );
		else borne[ 0 ] = 0;
		borne[ 0 ] += to;

	}

	// Whether the palms bear a load, half as wide as this to them, from under it once it is off the ground.
	private under( wide: number ): boolean {

		return this.hold === 'palms' || this.hold === 'arms' || this.hold === 'shoulder' || wide > SPANNED;

	}

	// How far the load now gives way to the legs, that is to by `to`.
	private gives( dt: number, to: number ): number {

		const { given } = this;
		given[ 0 ] -= to;
		if ( this.known ) decay( given, this.givenRate, 0, GIVES, dt );
		else given[ 0 ] = 0;
		return given[ 0 ] += to;

	}

	// How much further the way `across` points (ahead: 0; to the left: a quarter turn) a load at `x, y, z`, half so
	// wide, tall and, that way, deep, is to be not to have the legs in it.
	private legs( places: Float32Array, x: number, y: number, z: number, across: number, wide: number, tall: number, deep: number ): number {

		const s = Math.sin( across ), c = Math.cos( across );
		let most = 0;
		for ( const [ a, b, thick ] of LIMBS ) for ( let u = 0.125; u < 1; u += 0.25 ) {

			const X = places[ a ] + ( places[ b ] - places[ a ] ) * u - x, Y = places[ a + 1 ] + ( places[ b + 1 ] - places[ a + 1 ] ) * u - y, Z = places[ a + 2 ] + ( places[ b + 2 ] - places[ a + 2 ] ) * u - z;
			const over = smooth( ( tall + thick - Math.abs( Y ) ) / thick ), beside = smooth( ( wide + thick - Math.abs( X * c - Z * s ) ) / thick );
			most = Math.max( most, ( X * s + Z * c + thick + deep ) * over * beside );

		}
		return Math.min( most, GIVEN );

	}

	// The hand that holds something alone, before what it holds follows it: at the mouth with what it brings there,
	// clear of the leg, and turned to keep it level.
	private steer( dt: number, side: number, turns: Float32Array, places: Float32Array, captured: Float32Array, body: Figure ): void {

		const { leg } = this, by = Math.min( Math.max( this.carries[ 0 ], 0 ), 1 ), hand = side ? J.rightHand : J.leftHand, flip = side ? - 1 : 1;
		this.tasted = this.eat( dt, side, 1 - by, turns, places, captured, body );
		if ( by < 1e-3 ) return;
		const { way } = barOf( this.load!, _bar );
		if ( way[ 0 ] || way[ 1 ] || way[ 2 ] ) {

			// (its thumb up on what stands, and along the body, whichever way it is nearer to, on what lies; and the
			// less the more it points across: it never flips over)
			turn( _w, 0, turns, hand * 4, THUMB, 0 );
			const ahead = _w[ 2 ];
			_w.set( way[ 1 ] ? UPWARD : ahead < 0 ? BACK : AHEAD );
			this.arms.point( side, _w, way[ 1 ] ? by : by * smooth( Math.abs( ahead ) * 2 ), turns );

		}
		this.inHand( side, turns, places );
		// (clear of the leg, however that swings by it)
		const aside = this.gives( dt, this.legs( places, _h[ 0 ], _h[ 1 ], _h[ 2 ], flip * Math.PI / 2, this.reachOf( _o, 2 ) / leg + PASSES, this.reachOf( _o, 1 ) / leg, this.reachOf( _o, 0 ) / leg + ROOM ) * by );
		if ( aside > 1e-4 ) this.arms.aside( side, this.tool, aside, turns, places );

	}

	// How the hand would have hold of what lies there, now: its thumb along it.
	private grip( side: number, place: Readonly<Place>, turns: Float32Array ): void {

		const { way } = barOf( this.load!, _bar ), { within } = this;
		_yaw[ 1 ] = - Math.sin( place.turn / 2 );
		_yaw[ 3 ] = Math.cos( place.turn / 2 );
		mul( within, 0, _yaw, 0, this.turned, 0 );
		from( within, 0, turns, ( side ? J.rightHand : J.leftHand ) * 4, within, 0 );
		if ( ! way[ 0 ] && ! way[ 1 ] && ! way[ 2 ] ) return;
		turn( _w, 0, within, 0, way, 0 );
		// (what stands is held with the thumb up)
		between( _q, 0, _w, 0, _w[ 2 ] < 0 && ! way[ 1 ] ? BACK : AHEAD, 0 );
		mul( within, 0, _q, 0, within, 0 );

	}

	// In the hand that holds it alone: on the side of the palm, wherever that is.
	private inHand( side: number, turns: Float32Array, places: Float32Array ): void {

		const load = this.load!, { leg } = this, bar = barOf( load, _bar ), hand = ( side ? J.rightHand : J.leftHand ) * 4;
		mul( _o, 0, turns, hand, this.within, 0 );
		if ( load.open || this.hold === 'hang' ) {

			// (upright, but as one drinks from it)
			const tips = load.open ? TIPS * this.tasted : 0;
			turn( _w, 0, _o, 0, UPWARD, 0 );
			_v[ 0 ] = 0;
			_v[ 1 ] = Math.cos( tips );
			_v[ 2 ] = - Math.sin( tips );
			between( _q, 0, _w, 0, _v, 0 );
			mul( _o, 0, _q, 0, _o, 0 );

		}
		normalize( _o, 0 );
		pointOf( turns, places, side, this.tool, _h );
		turn( _v, 0, turns, hand, DOWN, 0 );
		turn( _w, 0, _o, 0, bar.way, 0 );
		const on = _v[ 0 ] * _w[ 0 ] + _v[ 1 ] * _w[ 1 ] + _v[ 2 ] * _w[ 2 ];
		for ( let k = 0; k < 3; k ++ ) _v[ k ] -= _w[ k ] * on;
		const l = Math.hypot( _v[ 0 ], _v[ 1 ], _v[ 2 ] ) || 1;
		for ( let k = 0; k < 3; k ++ ) _v[ k ] /= l;
		seenFrom( _w, 0, _o, 0, _v, 0 );
		const far = surface( bar, _w[ 0 ], _w[ 1 ], _w[ 2 ] ) / leg + this.apart;
		turn( _w, 0, _o, 0, bar.at, 0 );
		for ( let k = 0; k < 3; k ++ ) _h[ k ] += _v[ k ] * far - _w[ k ] / leg;

	}

	// the point of the hand that holds something alone, and how far from it the thing's surface is
	get tool(): readonly [ number, number, number ] {

		return this.hold === 'fingers' ? IN.tips : this.hold === 'hang' ? IN.hook : IN.palm;

	}

	get apart(): number {

		return this.hold === 'fingers' ? FINGERS : 0;

	}

	// ---- what the hands touch of it, where it now is (`_mid`, `_o`), into `_g`

	// One hand closes round it.
	private onBar(): void {

		const load = this.load!, { leg } = this, bar = barOf( load, _bar );
		_g.tool = this.tool;
		_g.off = this.apart;
		this.bar( bar );
		turn( _g.at, 0, _o, 0, bar.at, 0 );
		for ( let k = 0; k < 3; k ++ ) _g.at[ k ] = _mid[ k ] + _g.at[ k ] / leg;
		// (from above while it lies on the ground; its thumb up on what stands)
		_g.tends = - GROUNDED * ( 1 - smooth( ( _mid[ 1 ] - load.half[ 1 ] / leg ) / FOOT ) );
		_g.up = bar.way[ 1 ] !== 0;

	}

	// Both along its length, each where it is, from whichever side it comes.
	private onLength( side: number, high: number, leads: boolean ): void {

		const load = this.load!, { leg } = this, bar = barOf( load, _bar ), long = load.half[ 2 ] / leg, o = side * 3;
		_g.tool = BOTH;
		_g.off = 0;
		this.bar( bar );
		const { along } = _g, at = Math.min( Math.max( ( _p[ o ] - _mid[ 0 ] ) * along[ 0 ] + ( _p[ o + 2 ] - _mid[ 2 ] ) * along[ 2 ], - long ), long );
		for ( let k = 0; k < 3; k ++ ) _g.at[ k ] = _mid[ k ] + along[ k ] * at;
		// (from before the body under it, the thumb to the hand's own side)
		const off = this.borne[ 0 ];
		const [ inward, up ] = STEADIED[ leads ? 0 : 1 ];
		_g.face[ 0 ] = ( side ? 1 : - 1 ) * inward * high;
		_g.face[ 1 ] = ( SCOOPS[ 0 ] + ( BEARS[ 0 ] - SCOOPS[ 0 ] ) * off ) * ( 1 - high ) + up * high;
		_g.face[ 2 ] = ( SCOOPS[ 1 ] + ( BEARS[ 1 ] - SCOOPS[ 1 ] ) * off ) * ( 1 - high );
		const way = ( side ? - 1 : 1 ) * Math.sign( this.fold );
		for ( let k = 0; k < 3; k ++ ) along[ k ] *= way;

	}

	private bar( bar: Bar ): void {

		_g.bar = bar;
		_g.leg = this.leg;
		_g.turns = _o;
		_g.face.fill( 0 );
		turn( _g.along, 0, _o, 0, bar.way, 0 );

	}

	// The palms on its two sides, or under it: one wider than the arms go round, and one that lies on them. From
	// the one to the other they go along its surface, down the side and in under it.
	private onSide( side: number ): void {

		const load = this.load!, { leg, fold } = this, own = Math.abs( Math.cos( fold ) ) > 0.5, wide = load.half[ own ? 0 : 2 ] / leg, deep = load.half[ own ? 2 : 0 ] / leg, tall = load.half[ 1 ] / leg;
		const apart = Math.hypot( _p[ 0 ] - _p[ 3 ], _p[ 2 ] - _p[ 5 ] ) / 2, lies = this.hold === 'palms', far = lies ? Math.max( wide - RIM, wide / 2 ) : Math.min( apart, wide * PALMS ), up = over( tall );
		const under = this.under( wide ) ? this.borne[ 0 ] : 0;
		const gone = ( up + tall + wide - far ) * under - up - tall, by = smooth( gone / EDGE / 2 + 0.5 ), out = wide - Math.max( gone, 0 ), high = - Math.min( Math.max( gone + tall, - up ), tall );
		// (the way to the hand, and ahead, along the load's own axes)
		const c = Math.cos( fold ), s = Math.sin( fold ), x = side ? - c : c, z = side ? - s : s, back = Math.min( BEHIND, deep / 2 ) * ( 1 - under );
		_w.set( [ x * out + s * back, high, z * out - c * back ] );
		_v.set( [ x * ( 1 - by ), - by, z * ( 1 - by ) ] );
		this.onto( _w, _v );
		for ( let k = 0; k < 3; k ++ ) _v[ k ] *= - 1;
		_g.tool = BOTH;
		_g.bar = null;
		_g.along.fill( 0 );
		turn( _g.face, 0, _o, 0, _v, 0 );
		turn( _g.at, 0, _o, 0, _w, 0 );
		for ( let k = 0; k < 3; k ++ ) _g.at[ k ] += _mid[ k ];

	}

	// A point of the load's box, and the way that faces there, brought onto its surface. (The way is that of a little
	// before it, where it turns gradually round every edge.)
	private onto( at: Float64Array, out: Float64Array ): void {

		const load = this.load!, { leg } = this, l = Math.hypot( out[ 0 ], out[ 1 ], out[ 2 ] ) || 1;
		const x = ( at[ 0 ] + out[ 0 ] / l * EDGE ) * leg, y = ( at[ 1 ] + out[ 1 ] / l * EDGE ) * leg, z = ( at[ 2 ] + out[ 2 ] / l * EDGE ) * leg, here = gapTo( load, x, y, z ), h = 1e-3;
		out[ 0 ] = gapTo( load, x + h, y, z ) - here;
		out[ 1 ] = gapTo( load, x, y + h, z ) - here;
		out[ 2 ] = gapTo( load, x, y, z + h ) - here;
		const steep = Math.hypot( out[ 0 ], out[ 1 ], out[ 2 ] ) || 1;
		for ( let k = 0; k < 3; k ++ ) out[ k ] /= steep;
		let far = here;
		for ( let n = 0; n < 4; n ++ ) far += gapTo( load, x - out[ 0 ] * far, y - out[ 1 ] * far, z - out[ 2 ] * far );
		at[ 0 ] = ( x - out[ 0 ] * far ) / leg;
		at[ 1 ] = ( y - out[ 1 ] * far ) / leg;
		at[ 2 ] = ( z - out[ 2 ] * far ) / leg;

	}

	// The fingers of each hand, closed on the load by its share in it.
	private clasp( dt: number, fingers: readonly [ Fingers, Fingers ], turns: Float32Array, places: Float32Array ): void {

		const { load, share, leg, single } = this;
		for ( let i = 0; i < 2; i ++ ) {

			const hand = i ? J.rightHand : J.leftHand;
			if ( ! load || share[ i ] < 1e-3 ) {

				this.grasp.close( dt, i, fingers[ i ], 0, null, this.fresh );
				continue;

			}
			// (the hand's space seen from the load)
			from( _q, 0, _o, 0, turns, hand * 4 );
			for ( let k = 0; k < 3; k ++ ) _w[ k ] = places[ hand * 3 + k ] - _mid[ k ];
			seenFrom( _u, 0, _o, 0, _w, 0 );
			this.grasp.close( dt, i, fingers[ i ], share[ i ], ( x, y, z ) => {

				_v[ 0 ] = x;
				_v[ 1 ] = y;
				_v[ 2 ] = z;
				turn( _v, 0, _q, 0, _v, 0 );
				return gapTo( load, ( _v[ 0 ] + _u[ 0 ] ) * leg, ( _v[ 1 ] + _u[ 1 ] ) * leg, ( _v[ 2 ] + _u[ 2 ] ) * leg, single ) / leg;

			}, this.fresh );

		}

	}

	// The pace at which these hands and the load they hold go no quicker than the captured hands, by how far
	// each has just gone.
	private takeTime( dt: number, busy: boolean, holding: boolean ): void {

		const { path, gone } = this, far = ( a: Float64Array, b: Float64Array, o: number ) => Math.hypot( a[ o ] - b[ o ], a[ o + 1 ] - b[ o + 1 ], a[ o + 2 ] - b[ o + 2 ] );
		if ( dt > 0 && ! this.fresh ) {

			const own = Math.max( far( _c, path, 0 ), far( _c, path, 3 ) ), now = Math.max( far( _t, gone, 0 ), far( _t, gone, 3 ), holding ? far( _t, gone, 6 ) : 0 );
			// (what it goes at now is at the pace it is played at)
			const most = own + QUICKER * this.pace * dt, to = busy && now > most ? Math.max( most / now, SLOWEST ) : 1;
			this.pace += ( to - this.pace ) * ( 1 - 2 ** ( - dt / PACED ) );

		}
		path.set( _c );
		gone.set( _t );
		this.fresh = false;

	}

	// How much lower than the captured hands, now `high` (legs), this body's are to be. As they meet the load
	// they are at it; until then, and as they come up from it, by as much of that as the captured hands
	// are down there. Where what they go for changes, or lies otherwise, the body passes to that.
	private deepen( dt: number, meets: number | null, passed: boolean, high: number, { body, height, until, lies }: Holding, ground: Ground ): void {

		const { load, at, loweredOff: off, loweredRate: rate } = this, asked = this.asked( high );
		if ( meets !== null || passed || ! load ) this.meets = load ? meets : null;
		if ( load && this.meets !== null && ( ! this.held || until < Infinity ) ) {

			// (where it lies, or is to lie)
			let y = at[ 1 ];
			if ( this.held ) {

				const { x, z, turn: way } = lies ?? { x: at[ 0 ], z: at[ 2 ], turn: this.turn };
				lieOn( ground, x, z, way, load.half[ 2 ], _l );
				y = _l[ 0 ] + load.half[ 1 ];

			}
			this.deeper = this.meets - ( y - load.half[ 1 ] - height ) / body.leg - palmOn( load, this.hold!, body.leg );

		}
		const now = this.asked( high );
		if ( ! this.fresh ) off[ 0 ] += asked - now;
		if ( dt > 0 ) decay( off, rate, 0, SETTLES, dt );
		this.lowered = now + off[ 0 ];

	}

	private asked( high: number ): number {

		return this.meets === null ? 0 : this.deeper * smooth( ( HIGH - high ) / Math.max( HIGH - this.meets, DEEP ) );

	}

	// The body bows until its shoulders are lower by `by` (legs): half of it from the waist and half from
	// the chest, its head held up against it.
	private bow( dt: number, by: number, turns: Float32Array, places: Float32Array, body: Figure ): void {

		const { bowed, bent } = this, s = J.spine * 3, c = J.chest * 3, shoulders = [ J.leftUpperArm * 3, J.rightUpperArm * 3 ];
		bowed.fill( 0 );
		const up = ( places[ shoulders[ 0 ] + 1 ] + places[ shoulders[ 1 ] + 1 ] ) / 2 - places[ c + 1 ], ahead = ( places[ shoulders[ 0 ] + 2 ] + places[ shoulders[ 1 ] + 2 ] ) / 2 - places[ c + 2 ], cu = places[ c + 1 ] - places[ s + 1 ], ca = places[ c + 2 ] - places[ s + 2 ];
		let least = 0, most = by > 0 ? BOWS : 0;
		for ( let n = 0; n < 12 && by > 0; n ++ ) {

			const a = ( least + most ) / 2, falls = up + cu - ( up * Math.cos( a ) - ahead * Math.sin( a ) + cu * Math.cos( a / 2 ) - ca * Math.sin( a / 2 ) );
			if ( falls < by ) least = a;
			else most = a;

		}
		// (as the knees come to bend for it instead, what is left to bow for is gone at once: a back
		// straightens in its own time)
		bent[ 0 ] -= least;
		if ( dt > 0 ) decay( bent, this.bentRate, 0, STRAIGHTENS, dt );
		bent[ 0 ] += least;
		const bows = bent[ 0 ];
		if ( Math.abs( bows ) < 1e-3 ) return;
		for ( let i = 0; i < 2; i ++ ) bowed[ i ] = places[ shoulders[ i ] + 1 ];
		for ( let j = J.spine; j <= J.rightHand; j ++ ) {

			const a = j === J.spine || j === J.head ? bows / 2 : bows, p = PARENT[ j ];
			_nod[ 0 ] = Math.sin( a / 2 );
			_nod[ 3 ] = Math.cos( a / 2 );
			mul( turns, j * 4, _nod, 0, turns, j * 4 );
			if ( j === J.spine ) continue;
			turn( places, j * 3, turns, p * 4, body.offsets, j * 3 );
			for ( let k = 0; k < 3; k ++ ) places[ j * 3 + k ] += places[ p * 3 + k ];

		}
		for ( let i = 0; i < 2; i ++ ) bowed[ i ] -= places[ shoulders[ i ] + 1 ];

	}

	// A hand the capture has at its mouth is brought to the figure's by a share of it, or what it holds is, the near
	// side of its rim to the lips. Returns how near.
	private eat( dt: number, side: number, share: number, turns: Float32Array, places: Float32Array, captured: Float32Array, body: Figure ): number {

		if ( share < 1e-3 ) return 0;
		_w[ 0 ] = 0;
		_w[ 1 ] = MOUTH[ 0 ];
		_w[ 2 ] = MOUTH[ 1 ];
		turn( _m, 0, turns, J.head * 4, _w, 0 );
		palmsOf( turns, captured, _r, 0 );
		for ( let k = 0; k < 3; k ++ ) _u[ k ] = _r[ side * 3 + k ] - captured[ J.head * 3 + k ] - _m[ k ];
		const far = Math.hypot( _u[ 0 ], _u[ 1 ], _u[ 2 ] ), near = smooth( ( AT_MOUTH - far ) / AT_MOUTH * 2 ) * share;
		if ( near < 1e-3 ) return 0;
		_g.tool = BOTH;
		_g.bar = null;
		_g.face.fill( 0 );
		_g.along.fill( 0 );
		_g.held = false;
		let off = 1;
		_v.fill( 0 );
		if ( this.held && this.single ) {

			const load = this.load!, { leg } = this;
			this.inHand( side, turns, places );
			// (from the palm to the rim: of what stands the side toward the face, of a fruit what is nearest to it)
			turn( _w, 0, _o, 0, UPWARD, 0 );
			const up = load.open ? load.half[ 1 ] / leg : 0, back = load.half[ 2 ] / leg;
			pointOf( turns, places, side, BOTH, _n );
			for ( let k = 0; k < 3; k ++ ) _v[ k ] = _h[ k ] + _w[ k ] * up - _n[ k ];
			_v[ 2 ] -= back;
			off = Math.max( far - SIPS, 0 ) / Math.max( far, 1e-6 );

		}
		for ( let k = 0; k < 3; k ++ ) _g.at[ k ] = places[ J.head * 3 + k ] + _m[ k ] + _u[ k ] * off - _v[ k ];
		this.arms.reach( dt, side, _g, near, 0, turns, places, body );
		return near;

	}

}

const UPWARD = [ 0, 1, 0 ] as const, DOWN = [ 0, - 1, 0 ] as const, AHEAD = [ 0, 0, 1 ] as const, BACK = [ 0, 0, - 1 ] as const, THUMB = AHEAD, UNTURNED = [ 0, 0, 0, 1 ] as const;

/** The turn of a thing whose length lies along `turn` (rad, 0 along +z), its front end up by `tip`. */
function lying( out: Float64Array, turn: number, tip: number ): void {

	const s = Math.sin( turn / 2 ), c = Math.cos( turn / 2 ), t = Math.sin( - tip / 2 ), u = Math.cos( tip / 2 );
	out[ 0 ] = c * t;
	out[ 1 ] = s * u;
	out[ 2 ] = - s * t;
	out[ 3 ] = c * u;

}

/** What turns b into a, as the axis times the angle: out = a b^-1. */
function since( out: Float64Array, o: number, a: ArrayLike<number>, i: number, b: ArrayLike<number>, j: number ): void {

	for ( let k = 0; k < 3; k ++ ) _r[ k ] = - b[ j + k ];
	_r[ 3 ] = b[ j + 3 ];
	mul( _r, 0, a, i, _r, 0 );
	toVector( out, o, _r, 0 );

}

/** From the turn a to b by a share of the way, the shorter one. */
function mix( out: Float32Array | Float64Array, o: number, a: ArrayLike<number>, i: number, b: ArrayLike<number>, by: number ): void {

	from( _r, 0, a, i, b, 0 );
	toVector( _r, 0, _r, 0 );
	for ( let k = 0; k < 3; k ++ ) _r[ k ] *= by;
	fromVector( _r, 0, _r, 0 );
	mul( out, o, a, i, _r, 0 );
	normalize( out, o );

}

const _g = newContact(), _bar = newBar();
const _q = new Float64Array( 4 ), _own = new Float64Array( 4 ), _o = new Float64Array( 4 ), _r = new Float64Array( 6 );
// (turns about the way up and about the way across alone: their other axes stay 0)
const _yaw = new Float64Array( 4 ), _nod = new Float64Array( 4 );
const _u = new Float64Array( 3 ), _v = new Float64Array( 3 ), _w = new Float64Array( 3 ), _n = new Float64Array( 3 ), _m = new Float64Array( 3 ), _h = new Float64Array( 3 ), _mid = new Float64Array( 3 ), _l = new Float64Array( 2 );
const _c = new Float64Array( 6 ), _t = new Float64Array( 9 ), _p = new Float64Array( 6 ), _now = new Float64Array( 7 );

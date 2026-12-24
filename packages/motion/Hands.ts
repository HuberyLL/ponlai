import type { Figure, Load, Place } from './Performer.ts';
import { PALM, palmsOf, past, type Library } from './Library.ts';
import { smooth, type Ground } from './Feet.ts';
import { decay } from './Inertia.ts';
import { bend } from './Limb.ts';
import { J, PARENT } from './Skeleton.ts';
import { folded } from './Choice.ts';
import { between, from, mul, turn, wrap } from './quat.ts';

// A body's hands and the load they hold: worked out together, so that neither is ever put where the
// other is not.
//
// The captures say when hands have hold of something (Library.ts `contact`). While they do, the load
// is where the captured hands hold it: between the palms and along them, and for a load that people
// shoulder over the shoulder once the hand that leads is up there, round the front of it on the way.
// While they do not, it lies where it was let go of. It passes from one to the other as a body does
// from one capture to another, by an offset that dies away, and from the hands to the ground on their
// way down. The hands come to its sides just before they take hold and leave them just after they let
// go, so a load of any size is held by its sides, whatever the captured person held.
//
// A load that lies lower than the captured hands go is reached with the whole body: the hips go down
// (`stoop`) as far as a squat, and the back bows for the rest. What the captured hands end over it by is
// made up over all their way down, in step with it (`HIGH`), and given back on their way up: a body
// that bends a little further than the captured one does so from the start.
//
// An arm brought to a load carries its hand along, as the captured one was held on its forearm; the palm
// is then turned to lie on the load's face, and what that turns the hand about the forearm by is shared
// with the forearm. A hand held to the way it faced in the capture would be wrung as the arm goes
// elsewhere under it.
//
// What the hands have further to go than the captured ones takes them longer: a load that lies lower than
// the captured one did, or goes up on a shoulder, is not lifted in the time the other took. The capture
// is played as much slower (`pace`) as they would else go quicker than it has them go.
//
// A free hand that the capture brings to its own mouth is brought to the figure's, however long the
// figure's arms are.

/** frames before a hold, and after it, over which a hand comes to the load's side and leaves it */
const NEAR = 10;
/** frames before letting go over which the load comes down to the ground */
const LAY = 14;
/** how far off the place it is to lie at a load is still brought there by the hands alone as they lay
 * it (m, rad) */
const AIMED = 0.2, ASKEW = 0.4;
/** seconds in which what a load is off its place in the hands by halves, and off its way up on the
 * shoulder, and what a hand's share in the load is off as it comes to it, and as it leaves it,
 * wherever the body goes on from then */
const SETTLES = 0.2, SWINGS = 0.14, LAG = 0.02, LEAVES = 0.07;
/** how high the leading hand is from its shoulder (legs) as a load begins to go up on it, and as it lies
 * there; how far over the joint and beside the middle of the head it then lies (legs), and how much its
 * front end is down, under the hand on it (rad) */
const RISES = - 0.45, UP = - 0.05, OVER = 0.07, HEAD = 0.11, TIPPED = 0.12;
/** the palms are this far over and behind the middle of what they hold between them (legs) */
const ABOVE = 0.06, BEHIND = 0.05;
/** how high over the ground a load is clear of the feet, and by how much more it gives way to them
 * (legs) */
const FOOT = 0.15;
/** the chest's own depth before its joint (legs) */
const BELLY = 0.14;
/** the share of an arm it is stretched to at most before the body goes lower, and how much lower the
 * shoulders then go (legs): on bent knees until its hips are as low as in a squat, and the rest by bowing,
 * by how much at most (rad); seconds in which what the back is off its bow by halves */
const STRETCH = 0.96, LOWER = 0.55, SQUAT = 0.42, BOWS = 0.9, STRAIGHTENS = 0.07;
/** how high the captured hands are as they begin to go lower than they did for a load, and by how much at
 * least they are on their way to it then (legs) */
const HIGH = 0.9, DEEP = 0.25;
/** how far a wrist bends at most on a load, and an arm turns about its length from the upper arm to the hand,
 * but for how far the captured one does; and about how far a hand is turned at most for its palm to lie on
 * it (rad) */
const WRIST = 1, SPAN = 2.2, TURNS = 0.9;
/** which way a palm on a bar tends to face, beside the way its arm brings it: under one that lies before
 * the body, and on the outer side and the top of one on the shoulder, as the captured ones are (inward, up) */
const BORNE = 0.5, STEADIED = [ 0.5, - 0.25 ] as const;
/** how much quicker than the captured hands (legs a second) these, or what they hold, may go, and the seconds
 * in which the pace is half way to what that asks for, and the least it is */
const QUICKER = 0.15, PACED = 0.03, SLOWEST = 0.3;
/** how often an arm and its hand are fitted to each other */
const FITS = 2;
/** where the mouth is from the head's joint (legs: up, ahead), and how near it a hand is at it */
const MOUTH = [ 0.03, 0.11 ] as const, AT_MOUTH = 0.32;
/** a hand's share in a load under which it is off it */
const FREE = 0.02;
/** a load this much longer than wide is held along its length; others by any two sides */
const LONG = 1.6;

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
	/** frames until they let go (Infinity: they do not), and where the load is to lie then (null:
	 * wherever they bring it) */
	until: number;
	lies: Readonly<Place> | null;
	leftHanded: boolean;
}

/** How a thing lies on the ground, its length along `turn` (rad, 0 along +z) and `long` to each side of its
 * middle (m), into `out`: how high its underside is there, and how much its front end is up (rad). It lies
 * along the ground's rise from one end to the other, on what stands out of it between them. */
export function lieOn( ground: Ground, x: number, z: number, turn: number, long: number, out: Float64Array ): void {

	const dx = Math.sin( turn ) * long, dz = Math.cos( turn ) * long, front = ground( x + dx, z + dz ), back = ground( x - dx, z - dz );
	out[ 0 ] = Math.max( ground( x, z ), ( front + back ) / 2 );
	out[ 1 ] = long > 0 ? Math.atan2( front - back, long * 2 ) : 0;

}

export class Hands {

	/** what the body has to do with: in its hands or on the ground */
	load: Load | null = null;
	held = false;
	/** the middle of the load (world, m), the way its length lies (rad, 0 along +z) and how much its
	 * front end is up */
	readonly at = new Float64Array( 3 );
	turn = 0;
	tip = 0;
	/** how much lower the hips are to go for the hands to reach (legs) */
	stoop = 0;
	/** how quickly the capture is to be played, of its own speed */
	pace = 1;
	// where the captured palms, and these and the load in them, were from the body (legs)
	private readonly path = new Float64Array( 6 );
	private readonly gone = new Float64Array( 9 );
	// how the load lies in the hands: its length from the line between them (rad)
	private fold = 0;
	// what it is off its place in the hands by (world: x, y, z, turn, tip)
	private readonly gap = new Float64Array( 5 );
	private readonly gapRate = new Float64Array( 5 );
	// how far up on the shoulder it is, from 0 to 1
	private readonly raised = new Float64Array( 1 );
	private readonly raisedRate = new Float64Array( 1 );
	private readonly was = new Float64Array( 5 );
	// whether that is known from the last step, and whether the body was only just put here
	private known = false;
	private fresh = true;
	private readonly lies = new Float64Array( 2 );
	// the turn it has on the shoulder from the body's
	private over = 0;
	// whether it has let go of the load and its hands are on their way from it still. (A capture's hands
	// may be on theirs where this body, which goes on from there, never held a thing.)
	private leaves = false;
	// each hand's share in the load
	private readonly share = new Float64Array( 2 );
	private readonly shareRate = new Float64Array( 2 );
	// from which side each hand lies on a bar: the way its palm faces square to it, level and up
	private readonly round = new Float64Array( 4 );
	private readonly roundRate = new Float64Array( 4 );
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
	reset( load: Load | null, held: boolean ): void {

		this.load = load;
		this.held = held;
		this.known = false;
		this.fresh = true;
		this.leaves = held;
		this.stoop = 0;
		this.pace = 1;
		this.over = this.deeper = this.lowered = 0;
		this.meets = null;
		for ( const a of [ this.gap, this.gapRate, this.share, this.shareRate, this.round, this.roundRate, this.loweredOff, this.loweredRate, this.more, this.moreRate, this.bent, this.bentRate, this.raised, this.raisedRate ] ) a.fill( 0 );
		this.bowed.fill( 0 );
		if ( held ) this.share.fill( 1 );
		if ( load ) this.fold = foldsOf( load ) === 2 ? Math.PI / 2 : 0;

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

	}

	// how the load lies on the ground under where it is now: how high its middle is, and `lieOn`'s tip
	private rest( ground: Ground ): void {

		const { load, at, lies } = this;
		lieOn( ground, at[ 0 ], at[ 2 ], this.turn, load?.half[ 2 ] ?? 0, lies );
		lies[ 0 ] += load?.half[ 1 ] ?? 0;

	}

	fit( seconds: number, by: Holding, ground: Ground ): void {

		// (what dies away in the hands does so in their time)
		const dt = seconds * this.pace;
		const { library, body, place, height, turns, places, captured, frame, mirrored, busy, stooped, meets, passed, until, lies, leftHanded } = by;
		const leg = body.leg, C = Math.cos( place.turn ), S = Math.sin( place.turn ), { load, at, share, gap, gapRate, was } = this, had = this.known && this.held;
		palmsOf( turns, places, _p, 0 );
		_c.set( _p );
		for ( const k of [ 1, 4 ] ) _c[ k ] += stooped;
		this.deepen( dt, meets, passed, ( _p[ 1 ] + _p[ 4 ] ) / 2 + stooped, by, ground );
		const lower = Math.min( Math.max( this.lowered, 0 ) + Math.max( this.more[ 0 ], 0 ), LOWER );
		let need = 0;
		if ( load ) {

			const holds = library.contact[ frame ] >> 2 > 0, lead = leftHanded ? 0 : 1, joint = ( lead ? J.rightUpperArm : J.leftUpperArm ) * 3;
			// (a long load swings round as it goes up there and comes down: it takes its time)
			const { raised } = this, goes = holds && load.way === 'shoulder' ? smooth( ( _p[ lead * 3 + 1 ] - places[ joint + 1 ] - RISES ) / ( UP - RISES ) ) : 0;
			raised[ 0 ] -= goes;
			if ( this.known && holds ) decay( raised, this.raisedRate, 0, SWINGS, dt );
			else raised[ 0 ] = this.raisedRate[ 0 ] = 0;
			raised[ 0 ] += goes;
			const high = Math.min( Math.max( raised[ 0 ], 0 ), 1 );
			// where the captured hands have it: along them, or over the shoulder
			const across = Math.atan2( _p[ 5 ] - _p[ 2 ], _p[ 0 ] - _p[ 3 ] );
			if ( this.off ) {

				// (by which of its sides is settled before the hands are at it)
				const turned = wrap( this.turn - place.turn - across ), quarter = Math.PI / 2;
				this.fold = foldsOf( load ) === 2 ? Math.sign( turned || 1 ) * quarter : Math.round( turned / quarter ) * quarter;

			}
			const side = Math.abs( Math.cos( this.fold ) ) > 0.5, wide = load.half[ side ? 0 : 2 ] / leg, deep = load.half[ side ? 2 : 0 ] / leg, tall = load.half[ 1 ] / leg;
			const turned = across + this.fold;
			if ( high < 1e-3 || ! this.known ) this.over = turned + folded( - turned, 2 );
			_h[ 0 ] = ( _p[ 0 ] + _p[ 3 ] ) / 2;
			_h[ 1 ] = ( _p[ 1 ] + _p[ 4 ] ) / 2 - over( tall ) + stooped - this.lowered;
			_h[ 2 ] = ( _p[ 2 ] + _p[ 5 ] ) / 2 + Math.min( BEHIND, deep / 2 );
			// (clear of the belly, unless it is well under it)
			const chest = J.chest * 3, clear = places[ chest + 2 ] + BELLY + deep;
			_h[ 2 ] += Math.max( clear - _h[ 2 ], 0 ) * ( 1 - smooth( ( places[ chest + 1 ] + stooped - _h[ 1 ] - 0.35 ) / 0.2 ) );
			// (and before the feet where it is as low as they are, and where it comes to lie)
			const down = holds ? smooth( 1 - until / LAY ) : 0, low = Math.max( 1 - smooth( ( _h[ 1 ] - tall - FOOT ) / FOOT ), down ), more = low > 0 ? Math.max( past( places, _h[ 0 ], _h[ 2 ], across ) + deep, 0 ) * low : 0;
			_h[ 0 ] += Math.sin( across ) * more;
			_h[ 2 ] += Math.cos( across ) * more;
			if ( high > 0 ) {

				// from before the body to over the shoulder, clear of the head, going round the joint
				const way = lead ? - 1 : 1, aside = way * Math.max( places[ joint ] * way, places[ J.head * 3 ] * way + HEAD + load.half[ 0 ] / leg );
				_h[ 0 ] -= aside;
				_h[ 1 ] -= places[ joint + 1 ] + stooped;
				_h[ 2 ] -= places[ joint + 2 ];
				const far = Math.hypot( _h[ 0 ], _h[ 1 ], _h[ 2 ] ), flat = Math.hypot( _h[ 0 ], _h[ 2 ] ) || 1, now = Math.atan2( _h[ 1 ], flat );
				const rise = now + ( Math.PI / 2 - now ) * high, out = far + ( OVER + tall - far ) * high, c = out * Math.cos( rise ) / flat;
				_h[ 0 ] = _h[ 0 ] * c + aside;
				_h[ 1 ] = out * Math.sin( rise ) + places[ joint + 1 ] + stooped;
				_h[ 2 ] = _h[ 2 ] * c + places[ joint + 2 ];

			}
			_now[ 0 ] = place.x + ( _h[ 0 ] * C + _h[ 2 ] * S ) * leg;
			_now[ 1 ] = height + _h[ 1 ] * leg;
			_now[ 2 ] = place.z + ( _h[ 2 ] * C - _h[ 0 ] * S ) * leg;
			_now[ 3 ] = place.turn + turned + wrap( this.over - turned ) * high;
			_now[ 4 ] = - TIPPED * high * Math.cos( this.over );
			if ( holds ) {

				if ( ! this.held && this.known ) {

					// it is taken from where it lies, at rest there
					for ( let k = 0; k < 3; k ++ ) gap[ k ] = at[ k ] - _now[ k ];
					gap[ 3 ] = wrap( this.turn - _now[ 3 ] );
					gap[ 4 ] = this.tip - _now[ 4 ];
					for ( let k = 0; k < 5; k ++ ) gapRate[ k ] = dt > 0 ? - ( k === 3 ? wrap( _now[ 3 ] - was[ 3 ] ) : _now[ k ] - was[ k ] ) / dt : 0;

				} else for ( let k = 0; k < 5; k ++ ) decay( gap, gapRate, k, SETTLES, dt );
				// and set down on the ground as the hands go down with it
				for ( let k = 0; k < 3; k ++ ) at[ k ] = _now[ k ] + gap[ k ];
				this.turn = _now[ 3 ] + gap[ 3 ];
				this.tip = _now[ 4 ] + gap[ 4 ];
				if ( down > 0 ) {

					if ( lies ) {

						const x = lies.x - at[ 0 ], z = lies.z - at[ 2 ], near = Math.min( AIMED / Math.max( Math.hypot( x, z ), 1e-6 ), 1 ) * down;
						at[ 0 ] += x * near;
						at[ 2 ] += z * near;
						this.turn += Math.min( Math.max( folded( lies.turn - this.turn, foldsOf( load ) ), - ASKEW ), ASKEW ) * down;

					}
					this.rest( ground );
					at[ 1 ] += ( this.lies[ 0 ] - at[ 1 ] ) * down;
					this.tip += ( this.lies[ 1 ] - this.tip ) * down;

				}

			} else if ( this.held ) this.lay( at[ 0 ], at[ 2 ], this.turn, ground );
			this.held = holds;
			was.set( _now );
			this.known = true;

			this.bow( dt, lower - stooped, turns, places, body );

			// the hands on its sides, wherever it now is
			const x = ( at[ 0 ] - place.x ) / leg, z = ( at[ 2 ] - place.z ) / leg, y = ( at[ 1 ] - height ) / leg, mx = x * C - z * S, mz = x * S + z * C;
			const along = this.turn - place.turn - this.fold, ca = Math.cos( along ), sa = Math.sin( along ), apart = Math.hypot( _p[ 0 ] - _p[ 3 ], _p[ 2 ] - _p[ 5 ] ) / 2;
			// (one longer than the hands are apart is held from under it)
			const under = smooth( ( wide - apart - 0.02 ) / 0.1 ), far = wide + ( Math.min( apart, wide ) - wide ) * under;
			// a bar is held round it, wherever along it each hand is and from whichever side it comes
			const bar = foldsOf( load ) === 2 || load.way === 'shoulder', way = this.turn - place.turn, flat = Math.cos( this.tip ), ax = Math.sin( way ) * flat, ay = Math.sin( this.tip ), az = Math.cos( way ) * flat, long = load.half[ 2 ] / leg;
			const o = frame * 2, any = Math.min( library.grip[ o ], library.grip[ o + 1 ] );
			this.leaves = holds || this.leaves && any < NEAR;
			for ( let i = 0; i < 2; i ++ ) {

				const own = library.grip[ o + ( mirrored ? 1 - i : i ) ];
				const goal = busy || this.leaves ? smooth( 1 - ( any + ( own - any ) * high ) / NEAR ) : 0;
				share[ i ] -= goal;
				if ( dt > 0 ) decay( share, this.shareRate, i, share[ i ] > 0 ? LEAVES : LAG, dt );
				share[ i ] += goal;
				if ( share[ i ] < 1e-3 ) {

					this.round.fill( 0, i * 2, i * 2 + 2 );
					this.roundRate.fill( 0, i * 2, i * 2 + 2 );
					continue;

				}
				if ( bar ) {

					const q = i * 3, length = Math.min( Math.max( ( _p[ q ] - mx ) * ax + ( _p[ q + 2 ] - mz ) * az, - long ), long );
					_g.at.set( [ mx + ax * length, y + ay * length, mz + az * length ] );
					_g.way.set( [ ax, ay, az ] );
					_g.thick = load.half[ 0 ] / leg;
					_g.tall = tall;
					// (one clear of the ground)
					_g.tends[ 0 ] = ( i ? 1 : - 1 ) * STEADIED[ 0 ] * high;
					_g.tends[ 1 ] = BORNE * ( 1 - high ) * smooth( ( y - tall - FOOT ) / FOOT ) + STEADIED[ 1 ] * high;

				} else {

					// (the palm lies on the side it holds, or under it)
					const s = i ? - 1 : 1, up = over( tall ) * ( 1 - under ) - tall * under, back = Math.min( BEHIND, deep / 2 ) * ( 1 - under );
					_g.at.set( [ mx + ca * far * s - sa * back, y + up, mz - sa * far * s - ca * back ] );
					_g.way.set( [ - ca * s * ( 1 - under ), under, sa * s * ( 1 - under ) ] );
					_g.thick = 0;

				}
				need = Math.max( need, this.reach( dt, i, _g, share[ i ], stooped, turns, places, body ) );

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
		this.eat( dt, turns, places, captured, body );
		palmsOf( turns, places, _t, 0 );
		if ( load ) {

			const x = ( at[ 0 ] - place.x ) / leg, z = ( at[ 2 ] - place.z ) / leg;
			_t[ 6 ] = x * C - z * S;
			_t[ 7 ] = ( at[ 1 ] - height ) / leg;
			_t[ 8 ] = x * S + z * C;

		}
		this.takeTime( seconds, load !== null, had && this.held );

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
			this.deeper = this.meets - ( y - height ) / body.leg - over( load.half[ 1 ] / body.leg );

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
			_q4[ 0 ] = Math.sin( a / 2 );
			_q4[ 3 ] = Math.cos( a / 2 );
			mul( turns, j * 4, _q4, 0, turns, j * 4 );
			if ( j === J.spine ) continue;
			turn( places, j * 3, turns, p * 4, body.offsets, j * 3 );
			for ( let k = 0; k < 3; k ++ ) places[ j * 3 + k ] += places[ p * 3 + k ];

		}
		for ( let i = 0; i < 2; i ++ ) bowed[ i ] -= places[ shoulders[ i ] + 1 ];

	}

	// A palm brought to what it is to hold, and to lie on it. Returns how much lower the body would have to
	// be for the arm to reach it.
	private reach( dt: number, side: number, grip: Grip, share: number, stooped: number, turns: Float32Array, places: Float32Array, body: Figure ): number {

		const upper = side ? J.rightUpperArm : J.leftUpperArm, fore = upper + 1, hand = upper + 2, { offsets } = body, U = upper * 3;
		const length = Math.hypot( offsets[ U + 3 ], offsets[ U + 4 ], offsets[ U + 5 ] ) + Math.hypot( offsets[ U + 6 ], offsets[ U + 7 ], offsets[ U + 8 ] ), arm = STRETCH * length;
		from( _own, 0, turns, upper * 4, turns, fore * 4 );
		const turned = wrap( rollOf( _own ) );
		from( _own, 0, turns, fore * 4, turns, hand * 4 );
		for ( let k = 0; k < 3; k ++ ) _was[ k ] = places[ hand * 3 + k ];
		// (an arm hangs as straight as it does, and is held back from it as far as it is brought to the load)
		const hung = Math.hypot( _was[ 0 ] - places[ U ], _was[ 1 ] - places[ U + 1 ], _was[ 2 ] - places[ U + 2 ] ), own = hung * ( 1 - share );
		let lower = 0, lies = grip.thick === 0 && grip.way.some( Boolean ), before = 0;
		if ( lies ) _n.set( grip.way );
		else _n.fill( 0 );
		// (where the wrist is to be depends on how the hand lies, and that on where the arm goes)
		for ( let n = 0; n <= FITS; n ++ ) {

			_v[ 0 ] = side ? - PALM[ 0 ] : PALM[ 0 ];
			_v[ 1 ] = PALM[ 1 ];
			_v[ 2 ] = 0;
			turn( _v, 0, turns, hand * 4, _v, 0 );
			for ( let k = 0; k < 3; k ++ ) _v[ k ] = grip.at[ k ] - _n[ k ] * before - _v[ k ];
			const flat = Math.min( Math.hypot( _v[ 0 ] - places[ U ], _v[ 2 ] - places[ U + 2 ] ), arm * 0.95 );
			// (the body is already as much lower as it was)
			lower = places[ U + 1 ] + stooped + this.bowed[ side ] - _v[ 1 ] - Math.sqrt( arm * arm - flat * flat );
			for ( let k = 0; k < 3; k ++ ) _v[ k ] = _was[ k ] * ( 1 - share ) + _v[ k ] * share;
			bend( turns, places, offsets, upper, fore, hand, _v, [ 0, side ? 1 : - 1, 0 ], own );
			mul( turns, hand * 4, turns, fore * 4, _own, 0 );
			if ( n === 0 && grip.thick > 0 ) {

				before = this.come( dt, side, grip, turns, hand );
				lies = true;

			}
			if ( lies ) this.face( turns, fore, hand, share, turned );

		}
		// the forearm turns with the hand by half of what that now turns more
		from( _q4, 0, turns, fore * 4, turns, hand * 4 );
		const rolled = wrap( rollOf( _q4 ) - rollOf( _own ) ) / 4;
		_q4[ 0 ] = Math.sin( rolled );
		_q4[ 1 ] = _q4[ 2 ] = 0;
		_q4[ 3 ] = Math.cos( rolled );
		mul( turns, fore * 4, turns, fore * 4, _q4, 0 );
		return Math.min( Math.max( lower, 0 ), LOWER ) * share;

	}

	// From which side a hand comes to a bar: from the one its arm brings it to, and it stays there but for
	// what the arm goes round it. Into `_n`; returns how far before the bar's middle its face then is.
	private come( dt: number, side: number, { way, thick, tall, tends }: Grip, turns: Float32Array, hand: number ): number {

		const { round, roundRate } = this, o = side * 2, flat = Math.hypot( way[ 0 ], way[ 2 ] ) || 1, x = way[ 2 ] / flat, z = - way[ 0 ] / flat;
		// (square to it: level, and up)
		const ux = - way[ 0 ] * way[ 1 ] / flat, uy = flat, uz = - way[ 2 ] * way[ 1 ] / flat;
		_v[ 0 ] = _v[ 2 ] = 0;
		_v[ 1 ] = - 1;
		turn( _v, 0, turns, hand * 4, _v, 0 );
		for ( let k = 0; k < 2; k ++ ) _v[ k ] += tends[ k ];
		const level = _v[ 0 ] * x + _v[ 2 ] * z, up = _v[ 0 ] * ux + _v[ 1 ] * uy + _v[ 2 ] * uz;
		if ( round[ o ] === 0 && round[ o + 1 ] === 0 ) round.set( [ level, up ], o );
		for ( const [ k, to ] of [ level, up ].entries() ) {

			round[ o + k ] -= to;
			if ( dt > 0 ) decay( round, roundRate, o + k, SETTLES, dt );
			round[ o + k ] += to;

		}
		const l = Math.hypot( round[ o ], round[ o + 1 ] ) || 1, a = round[ o ] / l, b = round[ o + 1 ] / l;
		_n[ 0 ] = x * a + ux * b;
		_n[ 1 ] = uy * b;
		_n[ 2 ] = z * a + uz * b;
		return 1 / Math.hypot( a / thick, b / tall );

	}

	// a hand's palm turned to face the way `_n` by a share of it, as far as the wrist lets it and the arm,
	// whose forearm is `turned` about its length already
	private face( turns: Float32Array, fore: number, hand: number, share: number, turned: number ): void {

		_v[ 0 ] = _v[ 2 ] = 0;
		_v[ 1 ] = - 1;
		turn( _v, 0, turns, hand * 4, _v, 0 );
		between( _q4, 0, _v, 0, _n, 0 );
		const sine = Math.hypot( _q4[ 0 ], _q4[ 1 ], _q4[ 2 ] ), off = 2 * Math.atan2( sine, Math.abs( _q4[ 3 ] ) ), half = TURNS * Math.tanh( off / TURNS ) * share / 2, by = sine > 1e-9 ? Math.sin( half ) / sine : 0;
		for ( let k = 0; k < 3; k ++ ) _q4[ k ] *= by;
		_q4[ 3 ] = Math.cos( half );
		mul( turns, hand * 4, _q4, 0, turns, hand * 4 );
		// the hand's own bend from the forearm, apart from its turn about it
		from( _q4, 0, turns, fore * 4, turns, hand * 4 );
		const roll = rollOf( _q4 ), own = rollOf( _own ), more = wrap( roll - own ), all = turned + own, bends = bendOf( _q4 ), bent = Math.min( bends, Math.max( WRIST, bendOf( _own ) ) );
		// (what turns it further round than the captured one is, the nearer to all an arm turns the less)
		const room = Math.max( SPAN - Math.abs( all ), 1e-3 ), on = more * all > 0 ? room * Math.tanh( more / room ) : more;
		if ( bent === bends && on === more ) return;
		const swing = _s4, to = bends > 1e-6 ? Math.sin( bent / 2 ) / Math.sin( bends / 2 ) : 0;
		mul( swing, 0, _q4, 0, [ - Math.sin( roll / 2 ), 0, 0, Math.cos( roll / 2 ) ], 0 );
		swing[ 0 ] = 0;
		swing[ 1 ] *= to;
		swing[ 2 ] *= to;
		swing[ 3 ] = Math.cos( bent / 2 );
		mul( _q4, 0, swing, 0, [ Math.sin( ( own + on ) / 2 ), 0, 0, Math.cos( ( own + on ) / 2 ) ], 0 );
		mul( turns, hand * 4, turns, fore * 4, _q4, 0 );

	}

	private eat( dt: number, turns: Float32Array, places: Float32Array, captured: Float32Array, body: Figure ): void {

		_w[ 0 ] = 0;
		_w[ 1 ] = MOUTH[ 0 ];
		_w[ 2 ] = MOUTH[ 1 ];
		turn( _m, 0, turns, J.head * 4, _w, 0 );
		palmsOf( turns, captured, _q, 0 );
		for ( let i = 0; i < 2; i ++ ) {

			let far = 0;
			for ( let k = 0; k < 3; k ++ ) {

				const off = _q[ i * 3 + k ] - captured[ J.head * 3 + k ] - _m[ k ];
				far += off ** 2;
				_g.at[ k ] = off + places[ J.head * 3 + k ] + _m[ k ];

			}
			_g.way.fill( 0 );
			_g.thick = 0;
			const near = smooth( ( AT_MOUTH - Math.sqrt( far ) ) / AT_MOUTH * 2 ) * ( 1 - this.share[ i ] );
			if ( near > 1e-3 ) this.reach( dt, i, _g, near, 0, turns, places, body );

		}

	}

}

/** In how many ways round a load is the same to the hands that take it by its sides. */
export function foldsOf( { half }: Load ): number {

	return Math.max( half[ 0 ], half[ 2 ] ) > Math.min( half[ 0 ], half[ 2 ] ) * LONG ? 2 : 4;

}

/** What a palm is brought to: a point of a face, which faces `way` into it; or, where it is `thick`, a bar
 * along `way` that is so thick to its sides and so `tall` (half, legs), whose middle is at the point: the
 * palm lies on it from the side its arm brings it to, and from the one that it `tends` to face (to the
 * body's side, up). No way: a point alone. */
interface Grip { at: Float64Array; way: Float64Array; thick: number; tall: number; tends: Float64Array }

/** how far over a load's middle the palms are, on one half as high as `tall` (legs) */
const over = ( tall: number ) => Math.min( ABOVE, tall / 2 );
/** how high over the ground they are on a load that lies on it */
export const gripOf = ( tall: number ): number => tall + over( tall );
/** how far a hand is turned about its forearm, along the arm (x), and how far it bends from it (rad), by its
 * turn from the forearm's */
const rollOf = ( q: ArrayLike<number> ) => 2 * Math.atan2( q[ 0 ], q[ 3 ] );
const bendOf = ( q: ArrayLike<number> ) => 2 * Math.acos( Math.min( Math.hypot( q[ 0 ], q[ 3 ] ), 1 ) );

const _g: Grip = { at: new Float64Array( 3 ), way: new Float64Array( 3 ), thick: 0, tall: 0, tends: new Float64Array( 2 ) };
const _own = new Float64Array( 4 ), _s4 = new Float64Array( 4 ), _was = new Float64Array( 3 ), _v = new Float64Array( 3 ), _n = new Float64Array( 3 ), _l = new Float64Array( 2 );
const _c = new Float64Array( 6 ), _t = new Float64Array( 9 ), _p = new Float64Array( 6 ), _q = new Float64Array( 6 ), _h = new Float64Array( 3 ), _w = new Float64Array( 3 ), _m = new Float64Array( 3 ), _now = new Float64Array( 5 ), _q4 = new Float64Array( 4 );

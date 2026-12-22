// How an islander's figure follows its body over the ground: its place, its heading and its gait.
//
// The simulation moves a body in straight pieces at one speed: it starts and stops within a tick
// and takes a corner at once, and a figure drawn at the body's place looks stiff however good its
// clips are. So the figure follows the body's place and facing through critically damped springs,
// which start and end at rest (a first-order approach starts at its fastest rate), a little behind
// the body (its speed times LAG seconds).
//
// Its gait is read from the speed it is drawn at, never from the simulation's state, so its feet
// neither slide as it slows into a stop nor march on the spot once it stands. The moving share of
// the pose (`walk`) has a spring of its own, and is never so small that the rest of the pose, on
// planted feet, covers more than SLIDE metres a second.
//
// While its islander sits or lies its body may walk on (the rules stand a sleeper up and send it
// off at once). Once up, the figure catches up at no more than `limit` and ACCELERATION, over a few
// strides rather than in a leap; the spring alone never meets either, so they change nothing else.
//
// A figure that sets off from a stand starts as a person does: its stride's share comes in first
// and its speed follows, so that the ground it covers on feet still planted is at most SLIDE metres
// a second, and it gathers speed at no more than START_ACCELERATION, reaching its walk over about
// its first step. A stop needs no such limit: the spring sheds the speed over about half a second.
//
// Its clock is the game's, so a paused game holds it. Each spring's step is the exact solution for
// a target that holds still over the frame, so a long frame cannot overshoot or diverge. Nothing
// here knows three.js: tools/game/verify-gait.mjs steps it with the simulation and reads what it
// would draw.

/** seconds the figure trails its body by at a steady walk (the place's spring settles in about
 * twice that) */
export const LAG = 0.24;
/** the same for the heading: a turn takes about twice this */
export const TURN_LAG = 0.2;
/** the quickest the figure turns (rad/s), on the spot or walking: people's turning in a walking
 * U-turn peaks at about 204 deg/s under 30 and 179 deg/s on average over all ages (Weston et al.,
 * "Turning speed as a more responsive metric of age-related decline in mobility", Clinical
 * Biomechanics 2024) */
export const TURN_RATE = 3.5;
/** the most speed the figure gathers or sheds in a second (m/s^2): above the spring's own on a
 * walk from rest, so only a catch-up meets it */
export const ACCELERATION = 12;
/** the most speed a figure gathers in a second as it starts from a stand (m/s^2): its usual walk
 * (1.31 m/s) over its first step (0.51 s at 117 steps a minute, the usual pace's cadence: Murtagh
 * et al., Sports Medicine 2021), about 2.6 */
export const START_ACCELERATION = 2.5;
/** the most ground a figure covers in a second on its planted feet (m/s), starting, stopping or
 * walking slowly: over a start or a stop of a second or so, a few centimetres, as much as a planted
 * foot of a captured person slides */
export const SLIDE = 0.05;
const POSE_LAG = 0.12;
// The walk's share of the pose by the drawn speed over the figure's stride speed: none below
// STILL (a figure settling into its stop stands), the whole of it from STRIDING on, and at least
// what keeps the slide under SLIDE.
const STILL = 0.06, STRIDING = 0.5;
// the stride's share under which a figure stands: it starts from rest from there
const STANDING = 0.01;

const wrap = ( a: number ) => a - 2 * Math.PI * Math.round( a / ( 2 * Math.PI ) );

export class Gait {

	/** m, and rad about the vertical, 0 along +z */
	x = 0;
	z = 0;
	heading = 0;
	/** as drawn, m per second of the game's pace */
	speed = 0;
	/** 0 standing, 1 walking or jogging */
	walk = 0;
	/** false until `place` has put it at its body */
	placed = false;
	private vx = 0;
	private vz = 0;
	private turn = 0;
	private walkRate = 0;
	// starting from rest
	private rising = false;
	/** false: it starts at the spring's pace, its feet sliding, a fault
	 * tools/game/verify-gait.mjs plants */
	startsFromRest = true;

	place( x: number, z: number, heading: number ): void {

		this.x = x;
		this.z = z;
		this.heading = heading;
		this.vx = this.vz = this.turn = this.speed = this.walk = this.walkRate = 0;
		this.placed = true;
		this.rising = false;

	}

	/** `dt` in seconds of the game's pace. `stride`: metres a second the figure's walk clip
	 * covers. `limit`: m/s. `still`: without walking (a posture's move). `carry`: the share of
	 * the pose its stride may take (the rest is a posture's or a movement's, going out). */
	follow( x: number, z: number, heading: number, dt: number, stride: number, limit = Infinity, still = false, carry = 1 ): void {

		if ( ! ( dt > 0 ) ) return;
		if ( this.startsFromRest && this.walk < STANDING ) this.rising = true;
		// y: the offset from the target; y( t ) = ( y0 + c t ) e^( -w t ) with c = v0 + w y0
		const x0 = this.x, z0 = this.z, vx0 = this.vx, vz0 = this.vz;
		let w = 2 / LAG, e = Math.exp( - w * dt );
		let y = this.x - x, c = this.vx + w * y;
		this.x = x + ( y + c * dt ) * e;
		this.vx = ( this.vx - w * c * dt ) * e;
		y = this.z - z;
		c = this.vz + w * y;
		this.z = z + ( y + c * dt ) * e;
		this.vz = ( this.vz - w * c * dt ) * e;
		// at most `limit`, then at most ACCELERATION from the last frame's (a limit that drops is
		// met by slowing at that rate). Starting from rest, the stride's share comes in for the
		// speed wanted, and the speed is held to what that share carries and to a person's start.
		const v = Math.hypot( this.vx, this.vz );
		const rising = this.rising && ! still;
		if ( rising ) this.stride( Math.min( v, limit ) / stride, dt );
		const carried = 1 - carry * this.walk, most = Math.min( limit, rising && carried > 0 ? SLIDE / carried : Infinity );
		let vx = this.vx * ( v > most ? most / v : 1 ), vz = this.vz * ( v > most ? most / v : 1 );
		const dv = Math.hypot( vx - vx0, vz - vz0 ), gather = rising ? START_ACCELERATION : ACCELERATION;
		if ( dv > gather * dt ) {

			vx = vx0 + ( vx - vx0 ) * gather * dt / dv;
			vz = vz0 + ( vz - vz0 ) * gather * dt / dv;

		}
		// the start is over once neither of its limits holds the figure back
		if ( rising && v <= most && dv <= gather * dt ) this.rising = false;
		if ( vx !== this.vx || vz !== this.vz ) {

			this.vx = vx;
			this.vz = vz;
			this.x = x0 + ( vx0 + vx ) / 2 * dt;
			this.z = z0 + ( vz0 + vz ) / 2 * dt;

		}
		this.speed = Math.hypot( this.vx, this.vz );
		w = 2 / TURN_LAG;
		e = Math.exp( - w * dt );
		const h0 = this.heading, turn0 = this.turn;
		y = wrap( this.heading - heading );
		c = this.turn + w * y;
		this.heading = wrap( heading + ( y + c * dt ) * e );
		this.turn = ( this.turn - w * c * dt ) * e;
		if ( Math.abs( this.turn ) > TURN_RATE ) this.turn = Math.sign( this.turn ) * TURN_RATE;
		const turned = Math.abs( this.turn ) === TURN_RATE ? ( turn0 + this.turn ) / 2 * dt : wrap( this.heading - h0 );
		this.heading = wrap( h0 + Math.min( Math.max( turned, - TURN_RATE * dt ), TURN_RATE * dt ) );
		if ( ! rising ) this.stride( still ? 0 : this.speed / stride, dt, still ? 0 : this.speed );

	}

	// `share`: the speed over the stride's; `speed` in m/s, for which the share is at least what
	// keeps the rest of the pose from sliding more than SLIDE.
	private stride( share: number, dt: number, speed = 0 ): void {

		const t = Math.min( Math.max( ( share - STILL ) / ( STRIDING - STILL ), 0 ), 1 );
		const w = 2 / POSE_LAG, e = Math.exp( - w * dt );
		const y = this.walk - Math.max( t * t * ( 3 - 2 * t ), this.startsFromRest ? 1 - SLIDE / Math.max( speed, SLIDE ) : 0 ), c = this.walkRate + w * y;
		this.walk = Math.min( Math.max( this.walk - y + ( y + c * dt ) * e, 0 ), 1 );
		this.walkRate = ( this.walkRate - w * c * dt ) * e;

	}

}

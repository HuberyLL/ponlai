// How an islander's figure follows its body over the ground: its place, its heading and its gait.
//
// The simulation moves a body in straight pieces at one speed: it starts and stops within a tick
// and takes a corner of its path at once. A figure drawn at the body's place leaves at full
// speed, stops dead and pivots on the spot, which reads as stiff however good its clips are. So
// the figure follows the body's place and facing through critically damped springs, which start
// and end at rest (a first-order approach starts at its fastest rate): it gathers speed over its
// first steps, slows into its stop and rounds a corner, a little behind the body (its speed times
// LAG seconds).
// Its gait is read from the speed it is drawn at, never from the simulation's state: the moving
// share of the pose (`walk`) grows with that speed, through a spring of its own so that the pose
// changes over a few tenths of a second however quickly the speed does. Pose.ts makes the pose
// of it: the stride advances by the ground the figure covers, so its feet neither slide as it
// slows nor march on the spot once it stands, and the stride it stopped in fades into the stand
// where it is.
// Its clock is the game's (a paused game holds it), and a new view starts at rest at its body
// (`place`), so a game just loaded shows its islanders where they are.
// While its islander sits or lies (Pose.ts `holds`) the figure is not walking: it stays where it
// sat down, or is drawn onto the bed it lies on, its pose's walk kept out (`still`). Its body may
// have walked on meanwhile (the rules stand a sleeper up and send it off at once); once the figure
// is up it follows at no more than `limit`, a little quicker than its body, gathering speed at no
// more than ACCELERATION, and catches up over a few strides rather than in a leap. The spring
// alone never runs faster than the body it follows, nor gathers speed that fast, so the limits
// change nothing else.
// A figure that stands up out of a posture or a movement starts to walk from rest as a person does
// (`rise`): its stride's share comes in first and its speed follows it, so that the ground it
// covers on feet still planted (its speed times the share of its pose that is not the stride: the
// stand, and the posture or movement going out) is at most START_SLIDE metres a second, and it
// gathers speed at no more than START_ACCELERATION, reaching its walk over its first step or two.
// The start ends at the first frame that neither limit holds the figure back.
// Each spring's step is the exact solution for a target that holds still over the frame, so a
// long frame cannot overshoot or diverge. Nothing here knows three.js:
// tools/game/verify-gait.mjs steps it with the simulation and reads what it would draw.

/** seconds the figure trails its body by at a steady walk (the place's spring settles in about
 * twice that) */
export const LAG = 0.24;
/** the same for the heading: a turn takes about twice this */
export const TURN_LAG = 0.2;
/** the most speed the figure gathers or sheds in a second (m/s^2): above the spring's own on a
 * walk from rest, so only a catch-up meets it */
export const ACCELERATION = 12;
/** the most speed a figure gathers in a second as it starts from rest after a posture (m/s^2): a
 * person's first step from standing reaches about nine tenths of their walking speed (1.2 to
 * 1.8 m/s) in about half a second */
export const START_ACCELERATION = 2.5;
/** the most ground a figure starting from rest covers in a second on its planted feet (m/s): over
 * a start of a second or so, a few centimetres, as much as a planted foot of a captured person
 * slides */
export const START_SLIDE = 0.05;
/** and for the walk's share of the pose */
const POSE_LAG = 0.12;
// The walk's share of the pose by the drawn speed over the figure's stride speed: none below
// STILL (a figure settling into its stop stands), the whole of it from STRIDING on.
const STILL = 0.06, STRIDING = 0.5;

const wrap = ( a: number ) => a - 2 * Math.PI * Math.round( a / ( 2 * Math.PI ) );

export class Gait {

	/** where the figure is drawn (m) and the way it faces (rad about the vertical, 0 along +z) */
	x = 0;
	z = 0;
	heading = 0;
	/** its speed over the ground as drawn (m per second of the game's pace) */
	speed = 0;
	/** the moving share of its pose (0 standing, 1 walking or jogging) */
	walk = 0;
	/** false until `place` has put it at its body */
	placed = false;
	private vx = 0;
	private vz = 0;
	private turn = 0;
	private walkRate = 0;
	// starting from rest after a posture
	private rising = false;

	/** Stand at the body, at rest. */
	place( x: number, z: number, heading: number ): void {

		this.x = x;
		this.z = z;
		this.heading = heading;
		this.vx = this.vz = this.turn = this.speed = this.walk = this.walkRate = 0;
		this.placed = true;
		this.rising = false;

	}

	/** Start from rest at the next step, as out of a posture or a movement. */
	rise(): void {

		this.rising = true;

	}

	/** Follow the body (its place and the way it faces) for `dt` seconds of the game's pace, as a
	 * figure whose walk clip covers `stride` metres a second: at most `limit` m/s, and, `still`,
	 * without walking (a posture's move); `carry`: the share of the pose its stride may take (the
	 * rest a posture's or a movement's, going out). */
	follow( x: number, z: number, heading: number, dt: number, stride: number, limit = Infinity, still = false, carry = 1 ): void {

		if ( ! ( dt > 0 ) ) return;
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
		// met by slowing at that rate): the speed held to them, and the step taken at it. Starting
		// from rest, the stride's share comes in for the speed wanted, and the speed is held to
		// what the stride's share carries and to a person's start.
		const v = Math.hypot( this.vx, this.vz );
		const rising = this.rising && ! still;
		if ( rising ) this.stride( Math.min( v, limit ) / stride, dt );
		const carried = 1 - carry * this.walk, most = Math.min( limit, rising && carried > 0 ? START_SLIDE / carried : Infinity );
		let vx = this.vx * ( v > most ? most / v : 1 ), vz = this.vz * ( v > most ? most / v : 1 );
		const dv = Math.hypot( vx - vx0, vz - vz0 ), gather = rising ? START_ACCELERATION : ACCELERATION;
		if ( dv > gather * dt ) {

			vx = vx0 + ( vx - vx0 ) * gather * dt / dv;
			vz = vz0 + ( vz - vz0 ) * gather * dt / dv;

		}
		// (the start is over once neither of its limits holds the figure back)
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
		y = wrap( this.heading - heading );
		c = this.turn + w * y;
		this.heading = wrap( heading + ( y + c * dt ) * e );
		this.turn = ( this.turn - w * c * dt ) * e;
		if ( ! rising ) this.stride( still ? 0 : this.speed / stride, dt );

	}

	// The walk's share of the pose for a speed of `share` of the stride's, through its spring.
	private stride( share: number, dt: number ): void {

		const t = Math.min( Math.max( ( share - STILL ) / ( STRIDING - STILL ), 0 ), 1 );
		const w = 2 / POSE_LAG, e = Math.exp( - w * dt );
		const y = this.walk - t * t * ( 3 - 2 * t ), c = this.walkRate + w * y;
		this.walk = Math.min( Math.max( this.walk - y + ( y + c * dt ) * e, 0 ), 1 );
		this.walkRate = ( this.walkRate - w * c * dt ) * e;

	}

}

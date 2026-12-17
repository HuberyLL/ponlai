import type { Motion } from '../sim/registry.ts';
import type { Villager } from '../sim/types.ts';
import { Gait } from './Gait.ts';
import { Pose, type Posture, type Strides } from './Pose.ts';

// Where an islander's figure is drawn each frame, its heading and its pose, from its body and how it rests.
//
// The figure follows its body through Gait.ts and is posed by Pose.ts; this joins the two with how
// the body rests at a place (`Rest`, GameView `restOf`):
// - it faces what it works at, the fire it sits by, or along the bed it lies on;
// - lying or sitting is a posture of the pose, taken once the figure stands still where it is to
//   take it: a seat of its own (by a fire: the figure walks the step from its body to it first,
//   then sits or lies down facing the fire), else where it stands; while a posture is taken (Pose
//   `holds`) the figure stays where it took it, and on a bed is drawn onto the deck (its place
//   moved without walking, its height lifted onto the deck through a spring), so it lies down onto
//   the bed rather than appearing on it;
// - once up it follows its body again at no more than CATCH_UP times its body's speed as it last
//   walked (or its walk's), so a body the rules sent off as it woke is caught up over a few strides;
// - a view that begins with its islander resting shows the posture already taken (`fresh`).
// Nothing here knows three.js: VillagerView.ts draws it, tools/game/verify-gait.mjs steps it with
// the simulation and reads what it would draw.

/** Where a body rests while its islander does something at a place: in a posture (lying,
 * sitting), on a bed's deck (a point and the turn along it), at a seat of its own (a point and the
 * way it faces, walked to before the posture is taken), or at work facing a point. */
export interface Rest {
	posture?: Posture;
	bed?: { x: number; y: number; z: number; turn: number };
	seat?: { x: number; z: number; turn: number };
	face?: { x: number; z: number };
}

/** how near its seat (m) a figure takes its posture there */
export const SEATED = 0.1;

/** A figure's own measures, for its pose: its strides and each of its clips' length (s). */
export interface Measures { strides: Strides; lengths: Readonly<Record<string, number>> }

/** seconds the figure's lift off the ground (onto a bed) trails its target by */
export const LIFT_LAG = 0.3;
/** how much quicker than its body (or its walk) a figure catches up after a posture */
export const CATCH_UP = 1.3;

const spring = ( value: number, rate: number, target: number, lag: number, dt: number ): [ number, number ] => {

	const w = 2 / lag, e = Math.exp( - w * dt );
	const y = value - target, c = rate + w * y;
	return [ target + ( y + c * dt ) * e, ( rate - w * c * dt ) * e ];

};

export class Drawn {

	readonly gait: Gait;
	readonly pose: Pose;
	/** where the figure's feet are drawn (m) and the way it faces (rad about the vertical, 0 along +z) */
	x = 0;
	y = 0;
	z = 0;
	heading = 0;
	// a figure just put on: it takes the posture its islander is in at once
	private fresh = true;
	// where a posture holds the figure (on a bed with the deck's height and the turn), and its lift
	// off the ground with that lift's rate
	private spot: { x: number; z: number; y?: number; turn?: number } | null = null;
	private lift = 0;
	private liftRate = 0;
	// the body's speed as it last walked (m per second of the game's pace)
	private pace = 0;

	/** (a check gives other ways of following and posing: tools/game/verify-gait.mjs) */
	constructor( gait = new Gait(), pose = new Pose() ) {

		this.gait = gait;
		this.pose = pose;

	}

	/** A figure is put on: it stands, and takes its islander's posture at the next step. */
	reset(): void {

		this.pose.reset();
		this.fresh = true;

	}

	/**
	 * A frame of `dt` seconds of the game's pace: the body `v` between its last two ticks (`alpha`),
	 * resting as `rest` says; `figure`: its measures (null: a stand-in, which only follows);
	 * `ticksPerSecond`: game ticks a second of the game's pace; `height`: the ground's height;
	 * `kindOf`: the kind of place a place id names, for its work's movement.
	 */
	step( v: Readonly<Villager>, alpha: number, rest: Rest | null, dt: number, figure: Measures | null, ticksPerSecond: number, height: ( x: number, z: number ) => number, kindOf?: ( place: unknown ) => string | undefined ): void {

		const gait = this.gait, pose = this.pose;
		const x = v.prev.x + ( v.pos.x - v.prev.x ) * alpha;
		const z = v.prev.z + ( v.pos.z - v.prev.z ) * alpha;
		let heading = Math.atan2( v.facing.x, v.facing.z );
		const bed = rest?.bed ?? null;
		// a seat not yet taken: the figure walks to it (along its way, facing as the seat does once there)
		const seat = rest?.posture && rest.seat && ! pose.holds ? rest.seat : null;
		const off = seat ? Math.hypot( seat.x - gait.x, seat.z - gait.z ) : 0;
		const posture: Posture | null = rest?.posture && off <= SEATED ? rest.posture : null;
		const toward = rest?.face;
		if ( bed ) heading = bed.turn;
		else if ( seat ) heading = off > 0.3 ? Math.atan2( seat.x - gait.x, seat.z - gait.z ) : seat.turn;
		else if ( rest?.seat ) heading = rest.seat.turn;
		else if ( toward && Math.hypot( toward.x - x, toward.z - z ) > 0.05 ) heading = Math.atan2( toward.x - x, toward.z - z );
		const at = bed ?? rest?.seat;
		if ( ! gait.placed ) gait.place( at?.x ?? x, at?.z ?? z, at?.turn ?? heading );
		if ( this.fresh && figure ) {

			this.fresh = false;
			if ( rest?.posture ) {

				pose.settle( rest.posture, figure.lengths );
				this.spot = bed ? { ...bed } : at ? { ...at } : { x: gait.x, z: gait.z };
				gait.place( this.spot.x, this.spot.z, this.spot.turn ?? heading );
				this.lift = bed ? bed.y - height( bed.x, bed.z ) : 0;
				this.liftRate = 0;

			}

		}
		// a posture holds the figure where it took it (on a bed, its deck); else it follows its body
		const stride = figure ? figure.strides.walk : 1;
		if ( pose.holds && bed && this.spot ) Object.assign( this.spot, bed );
		const spot = pose.holds ? this.spot : null;
		if ( spot ) gait.follow( spot.x, spot.z, spot.turn ?? heading, dt, stride, Infinity, true );
		// (the step to a seat at a walk: no quicker than its body walks, or its walk's own speed)
		else if ( seat ) gait.follow( seat.x, seat.z, heading, dt, stride, Math.max( this.pace, stride ) );
		else {

			// (at the body's speed as it last walked: one that stopped is still caught up as quickly)
			const body = Math.hypot( v.pos.x - v.prev.x, v.pos.z - v.prev.z ) * ticksPerSecond;
			if ( body > 0 ) this.pace = body;
			gait.follow( x, z, heading, dt, stride, CATCH_UP * Math.max( this.pace, stride ) );

		}
		const ground = height( gait.x, gait.z );
		if ( dt > 0 ) [ this.lift, this.liftRate ] = spring( this.lift, this.liftRate, spot && spot.y !== undefined ? spot.y - ground : 0, LIFT_LAG, dt );
		this.x = gait.x;
		this.z = gait.z;
		this.y = ground + this.lift;
		this.heading = gait.heading;
		if ( ! figure ) return;
		// the pose by the speed drawn, the work under way and the posture
		const was = pose.posture;
		const work: Motion | null = pose.read( v, kindOf );
		pose.follow( gait.walk, gait.speed, figure.strides, work, posture, figure.lengths, dt );
		if ( pose.posture && ! was ) this.spot = bed ? { ...bed } : { x: gait.x, z: gait.z, turn: gait.heading };
		if ( ! pose.holds ) this.spot = null;

	}

}

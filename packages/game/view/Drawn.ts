import type { Motion } from '../sim/registry.ts';
import type { Villager } from '../sim/types.ts';
import type { Blends } from './Blend.ts';
import { Gait } from './Gait.ts';
import { FAST_WALK, Pose, type Posture, type Strides } from './Pose.ts';

// Where an islander's figure is drawn each frame, its heading and its pose, from its body and how it rests.
//
// The figure follows its body through Gait.ts and is posed by Pose.ts; this joins the two with how
// the body rests at a place (`Rest`, GameView `restOf`):
//
// - it faces the way it goes while it is more than a hand's breadth from its body (or its seat),
//   and sets off at its whole pace only once it faces about that way, so it never goes sideways or
//   backwards; near enough, it faces as its body or its seat does, or at what it works at;
// - it takes a posture only once it stands still where it is to take it, facing as it is to. While
//   a posture is held (Pose `holds`) the figure stays where it took it, so the clip alone moves it
//   and it never slides into or out of a posture;
// - it follows its body at no more than CATCH_UP times its body's speed as it last walked, and no
//   quicker than a fast walk (Pose.ts FAST_WALK) unless its body itself goes quicker, so a body the
//   rules sent off as it woke is caught up over a few strides, walking.
//
// Nothing here knows three.js: tools/game/verify-gait.mjs steps it with the simulation, and the
// motion preview (app/motions/) with a body of its own (`step` reads only the body's place, facing
// and actions).

/** Where a body rests while its islander does something at a place: in a posture, at a seat of
 * its own (a point and the way it faces, walked to before the posture is taken: by a fire, or on
 * a bed's deck), or at work facing a point. */
export interface Rest {
	posture?: Posture;
	seat?: { x: number; z: number; turn: number };
	face?: { x: number; z: number };
}

/** how near its seat (m), and how near the seat's way (rad), a figure takes its posture there */
export const SEATED = 0.1, SQUARED = 0.25;
/** the distances from its body (m) from which a figure faces the way to it rather than as its
 * body does: wholly from TOWARD, blending in from NEAR */
const NEAR = 0.04, TOWARD = 0.15;
/** the cosine of the angle between the way a figure faces and the way it goes from which it goes
 * at its whole pace; it sets off from SETTING_OFF (about 66 degrees) */
const ALIGNED = 0.75, SETTING_OFF = 0;

/** `lengths` in seconds, by clip; `blends`: between two of its clips' frames. */
export interface Measures { strides: Strides; lengths: Readonly<Record<string, number>>; blends: Blends }

/** seconds the figure's lift off the ground trails what is under its feet by, as it steps on or
 * off a bed's deck */
export const LIFT_LAG = 0.15;
/** how much quicker than its body (or its walk) a figure catches up after a posture: a fast walk,
 * which the walk alone plays */
export const CATCH_UP = FAST_WALK;

const wrap = ( a: number ) => a - 2 * Math.PI * Math.round( a / ( 2 * Math.PI ) );
const smooth = ( a: number, b: number, x: number ) => {

	const t = Math.min( Math.max( ( x - a ) / ( b - a ), 0 ), 1 );
	return t * t * ( 3 - 2 * t );

};

const spring = ( value: number, rate: number, target: number, lag: number, dt: number ): [ number, number ] => {

	const w = 2 / lag, e = Math.exp( - w * dt );
	const y = value - target, c = rate + w * y;
	return [ target + ( y + c * dt ) * e, ( rate - w * c * dt ) * e ];

};

export class Drawn {

	readonly gait: Gait;
	readonly pose: Pose;
	/** the figure's feet (m) and the way it faces (rad about the vertical, 0 along +z) */
	x = 0;
	y = 0;
	z = 0;
	heading = 0;
	// a figure just put on: it takes the posture its islander is in at once
	private fresh = true;
	// where a posture holds the figure, and its lift off the ground with that lift's rate
	private spot: { x: number; z: number; turn?: number } | null = null;
	private lift = 0;
	private liftRate = 0;
	// the body's speed as it last walked (m per second of the game's pace)
	private pace = 0;
	/** false: it faces as its body does, a fault tools/game/verify-gait.mjs plants */
	facesWay = true;

	/** a check gives other ways of following and posing (tools/game/verify-gait.mjs) */
	constructor( gait = new Gait(), pose = new Pose() ) {

		this.gait = gait;
		this.pose = pose;

	}

	/** It stands, and takes its islander's posture at the next step. */
	reset(): void {

		this.pose.reset();
		this.fresh = true;

	}

	/**
	 * A frame of `dt` seconds of the game's pace: the body `v` between its last two ticks
	 * (`alpha`). `figure`: null for a stand-in, which only follows. `ticksPerSecond`: game ticks a
	 * second of the game's pace. `height`: the ground's. `above`: how high above the ground what
	 * stands there is to stand on (a bed's deck; else 0). `kindOf`: the kind of place a place id
	 * names, for its work's movement.
	 */
	step( v: Readonly<Pick<Villager, 'pos' | 'prev' | 'path' | 'facing' | 'action' | 'last'>>, alpha: number, rest: Rest | null, dt: number, figure: Measures | null, ticksPerSecond: number, height: ( x: number, z: number ) => number, above: ( x: number, z: number ) => number = () => 0, kindOf?: ( place: unknown ) => string | undefined ): void {

		const gait = this.gait, pose = this.pose;
		const x = v.prev.x + ( v.pos.x - v.prev.x ) * alpha;
		const z = v.prev.z + ( v.pos.z - v.prev.z ) * alpha;
		let heading = Math.atan2( v.facing.x, v.facing.z );
		// a seat not yet taken: the figure walks to it, then turns as the seat faces
		const seat = rest?.posture && rest.seat && ! pose.holds ? rest.seat : null;
		const goal = seat ?? { x, z };
		const off = Math.hypot( goal.x - gait.x, goal.z - gait.z );
		const posture: Posture | null = rest?.posture && ( ! seat || ( off <= SEATED && Math.abs( wrap( gait.heading - seat.turn ) ) <= SQUARED ) ) ? rest.posture : null;
		const toward = rest?.face;
		if ( rest?.seat ) heading = rest.seat.turn;
		else if ( toward && Math.hypot( toward.x - x, toward.z - z ) > 0.05 ) heading = Math.atan2( toward.x - x, toward.z - z );
		// a step or more from where it is going, it faces the way it goes; and it sets off only as
		// it turns that way (a figure facing away turns first, then walks)
		const way = Math.atan2( goal.x - gait.x, goal.z - gait.z );
		const faces = this.facesWay && gait.placed && ! pose.holds;
		if ( faces ) heading += wrap( way - heading ) * smooth( NEAR, TOWARD, off );
		const setOff = faces && off > NEAR ? smooth( SETTING_OFF, ALIGNED, Math.cos( wrap( gait.heading - way ) ) ) : 1;
		const at = rest?.seat;
		if ( ! gait.placed ) gait.place( at?.x ?? x, at?.z ?? z, at?.turn ?? heading );
		if ( this.fresh && figure ) {

			this.fresh = false;
			if ( rest?.posture ) {

				pose.settle( rest.posture, figure.lengths );
				this.spot = at ? { ...at } : { x: gait.x, z: gait.z };
				gait.place( this.spot.x, this.spot.z, this.spot.turn ?? heading );

			}
			this.lift = above( gait.x, gait.z );
			this.liftRate = 0;

		}
		const stride = figure ? figure.strides.walk : 1, pace = this.pace || stride;

		const spot = pose.holds ? this.spot : null;
		// its stride may take the share of the pose a posture or a movement going out leaves it
		const carry = 1 - pose.still - pose.was - pose.act;
		if ( spot ) gait.follow( spot.x, spot.z, spot.turn ?? heading, dt, stride, Infinity, true );
		// the step to a seat at its body's pace, or before its body first walks, its walk's own
		else if ( seat ) gait.follow( seat.x, seat.z, heading, dt, stride, pace * setOff, false, carry );
		else {

			// read from a full tick's step, not the last one's that ends its path, so one that
			// stopped is still caught up as quickly
			const body = Math.hypot( v.pos.x - v.prev.x, v.pos.z - v.prev.z ) * ticksPerSecond;
			if ( body > 0 && v.path ) this.pace = body;
			const most = Math.max( this.pace, Math.min( CATCH_UP * this.pace, FAST_WALK * stride ) ) || CATCH_UP * stride;
			gait.follow( x, z, heading, dt, stride, most * setOff, false, carry );

		}
		const ground = height( gait.x, gait.z );
		if ( dt > 0 ) [ this.lift, this.liftRate ] = spring( this.lift, this.liftRate, above( gait.x, gait.z ), LIFT_LAG, dt );
		this.x = gait.x;
		this.z = gait.z;
		this.y = ground + this.lift;
		this.heading = gait.heading;
		if ( ! figure ) return;
		const was = pose.posture;
		const work: Motion | null = pose.read( v, kindOf );
		pose.follow( gait.walk, gait.speed, figure.strides, work, posture, figure.lengths, figure.blends, dt );
		if ( pose.posture && ! was ) this.spot = { x: gait.x, z: gait.z, turn: gait.heading };
		if ( ! pose.holds ) this.spot = null;

	}

}

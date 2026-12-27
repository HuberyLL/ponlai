// Someone who walks about in the yard: where they are, how fast they go, and the figure that shows it.
import { bareLook, loadMotions, loadVillager, PROPORTIONS } from '../../packages/island/index.ts';
import { Performer, type MotionChoice, type Intent } from '../../packages/motion/index.ts';
import type { SubjectPose, Vec3 } from '../../packages/camera/index.ts';
import { groundHeight, walk } from './yard.ts';

export const WALK = 1.45, RUN = 3.6;
// how fast someone gets to their pace (m/s²), and how long they take to turn (s)
const GATHER = 7, TURN = 0.11;
// from this pace on they run (m/s)
const RUNS = 2.3;
// how far the place they are to be at is ahead of the body at most (m): a body sets off and stops as people do, and it waits for it
const LEADS = 0.5;

type Figure = Awaited<ReturnType<typeof loadVillager>>;

export class Walker {

	at: Vec3 = { x: 0, y: groundHeight( 0, 0 ), z: 0 };
	facing = 0;
	/** the way they are to go now, over the ground (m/s) */
	private readonly going = { x: 0, z: 0 };
	/** what the camera is told of them */
	readonly pose: SubjectPose = { x: 0, y: 0, z: 0, height: 1.7, facing: 0 };
	/** a place they walk to on their own, at `pace` */
	goal: { x: number; z: number; pace: number; near: number } | null = null;
	readonly figure: Figure;
	private readonly performer: Performer;
	// where the body is to be: where they are now, and on from there as they go now
	private readonly to = { x: 0, z: 0, turn: 0 };
	private readonly intent: Intent = { way: 'free', by: 'free', to: this.to, where: ( ahead, out ) => {

		out[ 0 ] = this.at.x + this.going.x * ahead;
		out[ 1 ] = this.at.z + this.going.z * ahead;

	} };
	// what is under a foot: the ground, or as high as they stand over it (on a step, a wall)
	private readonly ground = ( x: number, z: number ): number => groundHeight( x, z ) + this.pose.y - groundHeight( this.at.x, this.at.z );
	private stuck = 0;
	private sent = false;

	private constructor( figure: Figure, motions: MotionChoice ) {

		this.figure = figure;
		this.pose.height = figure.height;
		this.performer = new Performer( motions, figure.rig.body );
		this.put();

	}

	static async load( look: number, sex: 'male' | 'female' ): Promise<Walker> {

		const dress = bareLook( look, { shorts: true } );
		// (running is of the further set)
		const [ figure, motions ] = await Promise.all( [ loadVillager( dress.base, dress.parts, PROPORTIONS[ dress.build ?? 'real' ], { sex, age: 26 } ), loadMotions( sex, true ) ] );
		return new Walker( figure, motions );

	}

	get pace(): number { return Math.hypot( this.going.x, this.going.z ); }

	place( x: number, z: number, facing = this.facing ): void {

		this.at = walk( { x, y: groundHeight( x, z ) + 0.05, z }, 0, 0 );
		this.facing = facing;
		this.going.x = this.going.z = 0;
		this.goal = null;
		this.put();

	}

	private put(): void {

		this.pose.y = this.at.y;
		this.performer.put( { x: this.at.x, z: this.at.z, turn: this.facing }, 'free', 0, null, this.ground );

	}

	/** One step with the wish to go by ( x, z ) m/s; `face` keeps them facing one way. */
	step( dt: number, wish: { x: number; z: number }, face: number | null = null ): void {

		const { going, goal } = this;
		let { x, z } = wish;
		if ( x !== 0 || z !== 0 ) this.goal = null;
		else if ( goal ) {

			const dx = goal.x - this.at.x, dz = goal.z - this.at.z, l = Math.hypot( dx, dz );
			// (slowing down in time to stop there, and giving up against a wall)
			const pace = Math.min( goal.pace, Math.sqrt( 2 * GATHER * 0.6 * Math.max( l - goal.near, 0 ) ) );
			this.stuck = this.pace < 0.15 ? this.stuck + dt : 0;
			if ( l < goal.near + 0.05 || this.stuck > 1 ) { this.goal = null; this.stuck = 0; } else { x = dx / l * pace; z = dz / l * pace; }

		}
		const wx = x - going.x, wz = z - going.z, w = Math.hypot( wx, wz ), k = w > 0 ? Math.min( GATHER * dt / w, 1 ) : 0;
		going.x += wx * k;
		going.z += wz * k;
		const from = this.at, { pace, performer: { place } } = this, sent = x !== 0 || z !== 0;
		if ( this.sent && ! sent && ! goal ) {

			// (who is let go of stops where a person does who went as fast)
			const to = this.performer.stops();
			this.at = walk( from, to.x - from.x, to.z - from.z );
			going.x = going.z = 0;

		} else if ( dt > 0 && pace > 1e-3 ) {

			const leads = ( ( from.x - place.x ) * going.x + ( from.z - place.z ) * going.z ) / pace, by = Math.min( Math.max( 2 - 2 * leads / LEADS, 0 ), 1 ) * dt;
			if ( by > 0 ) {

				this.at = walk( from, going.x * by, going.z * by );
				// (what a wall takes from the pace is gone)
				going.x = ( this.at.x - from.x ) / by;
				going.z = ( this.at.z - from.z ) / by;

			}

		}
		this.sent = sent;
		if ( face !== null ) this.facing = face;
		else if ( Math.hypot( x, z ) > 0.1 ) this.turnTo( Math.atan2( x, z ), dt );

	}

	turnTo( facing: number, dt: number ): void {

		const way = facing - this.facing;
		this.facing += Math.atan2( Math.sin( way ), Math.cos( way ) ) * ( 1 - Math.exp( - dt / TURN ) );

	}

	/** The figure as it now stands, `dt` seconds on. */
	show( dt: number ): void {

		const { figure: { rig, group }, performer, intent, to, pose, at } = this;
		to.x = at.x;
		to.z = at.z;
		to.turn = this.facing;
		intent.by = intent.way = this.pace > RUNS ? 'run' : 'free';
		// (up a step at a leg's pace, not at once)
		pose.y = pose.y === 0 || Math.abs( at.y - pose.y ) > 0.7 ? at.y : pose.y + ( at.y - pose.y ) * ( 1 - Math.exp( - dt / 0.07 ) );
		performer.step( dt, intent, this.ground );
		const { shown } = performer;
		rig.pose( shown );
		pose.x = shown.place.x;
		pose.z = shown.place.z;
		pose.facing = shown.place.turn;
		group.position.set( shown.place.x, shown.height, shown.place.z );
		group.rotation.y = shown.place.turn;
		group.updateMatrixWorld( true );

	}

}

export const angleTo = ( a: Readonly<Vec3>, b: Readonly<Vec3> ): number => Math.atan2( b.x - a.x, b.z - a.z );

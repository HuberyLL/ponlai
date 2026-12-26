// Someone who walks about in the yard: where they are, how fast they go, and the figure that shows it.
import { animate, bareLook, loadVillager, PROPORTIONS } from '../../packages/island/index.ts';
import type { SubjectPose, Vec3 } from '../../packages/camera/index.ts';
import { groundHeight, walk } from './yard.ts';

export const WALK = 1.45, RUN = 3.6;
// how fast someone gets to their pace (m/s²), and how long they take to turn (s)
const GATHER = 7, TURN = 0.11;
// a clip passes to the next in this long (s)
const PASS = 0.22;

type Figure = Awaited<ReturnType<typeof loadVillager>>;

export class Walker {

	at: Vec3 = { x: 0, y: groundHeight( 0, 0 ), z: 0 };
	facing = 0;
	/** the way they go now, over the ground (m/s) */
	private readonly going = { x: 0, z: 0 };
	/** what the camera is told of them */
	readonly pose: SubjectPose = { x: 0, y: 0, z: 0, height: 1.7, facing: 0 };
	/** a place they walk to on their own, at `pace` */
	goal: { x: number; z: number; pace: number; near: number } | null = null;
	readonly figure: Figure;
	// the share of each clip
	private readonly share = { Idle: 1, Walk: 0, Jog: 0 };
	private stuck = 0;

	private constructor( figure: Figure ) {

		this.figure = figure;
		this.pose.height = figure.height;
		for ( const name of [ 'Idle', 'Walk', 'Jog' ] as const ) figure.actions[ name ].play().setEffectiveWeight( name === 'Idle' ? 1 : 0 );

	}

	static async load( look: number, sex: 'male' | 'female' ): Promise<Walker> {

		const dress = bareLook( look, { shorts: true } );
		return new Walker( await loadVillager( dress.base, dress.parts, PROPORTIONS[ dress.build ?? 'real' ], { sex, age: 26 } ) );

	}

	get pace(): number { return Math.hypot( this.going.x, this.going.z ); }

	place( x: number, z: number, facing = this.facing ): void {

		this.at = walk( { x, y: groundHeight( x, z ) + 0.05, z }, 0, 0 );
		this.facing = facing;
		this.going.x = this.going.z = 0;
		this.goal = null;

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
		const from = this.at;
		if ( dt > 0 && this.pace > 1e-3 ) {

			this.at = walk( from, going.x * dt, going.z * dt );
			// (what a wall takes from the pace is gone)
			going.x = ( this.at.x - from.x ) / dt;
			going.z = ( this.at.z - from.z ) / dt;

		}
		if ( face !== null ) this.facing = face;
		else if ( Math.hypot( x, z ) > 0.1 ) this.turnTo( Math.atan2( x, z ), dt );

	}

	turnTo( facing: number, dt: number ): void {

		const way = facing - this.facing;
		this.facing += Math.atan2( Math.sin( way ), Math.cos( way ) ) * ( 1 - Math.exp( - dt / TURN ) );

	}

	/** The figure as it now stands, `dt` seconds on in its clips. */
	show( dt: number ): void {

		const { figure, share, pose, at, pace } = this, { actions, group } = figure;
		const wants = pace < 0.25 ? 'Idle' : pace < 2.3 ? 'Walk' : 'Jog';
		for ( const name of [ 'Idle', 'Walk', 'Jog' ] as const ) {

			share[ name ] = Math.min( Math.max( share[ name ] + ( name === wants ? 1 : - 1 ) * dt / PASS, 0 ), 1 );
			actions[ name ].setEffectiveWeight( share[ name ] );

		}
		actions.Walk.timeScale = Math.max( pace, 0.4 ) / figure.strideSpeed;
		actions.Jog.timeScale = Math.max( pace, 1.5 ) / figure.jogSpeed;
		animate( figure, dt );
		pose.x = at.x;
		// (up a step at a leg's pace, not at once)
		pose.y = pose.y === 0 || Math.abs( at.y - pose.y ) > 0.7 ? at.y : pose.y + ( at.y - pose.y ) * ( 1 - Math.exp( - dt / 0.07 ) );
		pose.z = at.z;
		pose.facing = this.facing;
		group.position.set( pose.x, pose.y, pose.z );
		group.rotation.y = this.facing;
		group.updateMatrixWorld( true );

	}

}

export const angleTo = ( a: Readonly<Vec3>, b: Readonly<Vec3> ): number => Math.atan2( b.x - a.x, b.z - a.z );

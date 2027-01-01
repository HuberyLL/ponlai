// How a long body bends itself when it fights: a dragon, a fish, a snake.
//
// It lies on a way of its own, and that goes on ( LongBody.ts, OnBelly.ts ); what a move tells of it ( Moves.ts ) is laid over that link by
// link. Its front, from its head to where it is held, rises, is laid in an S and thrown out of it, and turns to whom it is at, whatever way
// the rest lies. Its end is swung from there on, and as a whip is: the tip comes after the root. Where it is held it stays, so that nothing
// of what the one end does is seen at the other.
import type { Fight } from './Fight.ts';
import { about, add, after, angle, blend, clamp, cross, dot, ease, facing, size, Spring, sub, times, turned, unit, type Turn, type Vec } from './turns.ts';

const UP: Vec = [ 0, 1, 0 ];
/** how far its front turns to whom it is at, to a side and up ( rad ), how much later the tip of its end swings than the root and its end rolls than its head ( s ), and for how long that is kept */
const AIMS = [ 1.15, 0.8 ], LAGS = 0.34, ROLLS = 0.5, KEEPS = 1.2;

export class Bent {

	private readonly fight: Fight;
	/** how far each joint is along it, of its length, and the one where it is held */
	private readonly along: readonly number[];
	private readonly held: number;
	/** how much of all that its front does, and its end: a fish has no neck */
	private readonly supple: readonly [ number, number ];
	private readonly aim = [ new Spring(), new Spring() ] as const;
	private readonly past: { t: number; lash: number; tail: number; roll: number }[] = [];
	private time = 0;
	private on = false;
	/** how fast it turns about its own length ( rad/s ) */
	rolls = 0;

	/** `held`: how far along it is held */
	constructor( fight: Fight, along: readonly number[], held: number, supple: readonly [ number, number ] ) {

		const long = along[ along.length - 1 ];
		this.fight = fight;
		this.along = along.map( ( s ) => s / long );
		this.held = Math.max( 1, this.along.findIndex( ( s ) => s >= held ) );
		this.supple = supple;

	}
	/** `at`, `way`: where its head is and goes by itself; `to`: whom it is at. */
	step( dt: number, at: Vec, way: Vec, to: Vec | null ): void {

		const { fight, aim, past } = this, { slow } = fight.body, d = to && fight.does ? unit( sub( to, at ) ) : null, yaw = d ? angle( Math.atan2( d[ 0 ], d[ 2 ] ) - Math.atan2( way[ 0 ], way[ 2 ] ) ) : 0;
		this.time += dt;
		// (whom it has behind it, it does not turn to)
		aim[ 0 ].step( Math.abs( yaw ) > 2.4 ? 0 : clamp( yaw, - AIMS[ 0 ], AIMS[ 0 ] ), 1.5 / slow, dt );
		aim[ 1 ].step( d && Math.abs( yaw ) < 2.4 ? clamp( Math.asin( clamp( d[ 1 ], - 1, 1 ) ) - Math.asin( clamp( way[ 1 ], - 1, 1 ) ), - AIMS[ 1 ], AIMS[ 1 ] ) : 0, 1.5 / slow, dt );
		this.rolls = past.length ? ( fight.of( 'roll' ) - past[ past.length - 1 ].roll ) / Math.max( dt, 1e-3 ) : 0;
		past.push( { t: this.time, lash: fight.of( 'lash' ), tail: fight.of( 'tail' ), roll: fight.of( 'roll' ) } );
		while ( past.length > 2 && past[ 1 ].t < this.time - KEEPS * slow ) past.shift();
		this.on = !! fight.does || past.some( ( p ) => Math.abs( p.lash ) + Math.abs( p.tail ) + Math.abs( Math.sin( p.roll / 2 ) ) > 1e-4 ) || Math.abs( aim[ 0 ].value ) + Math.abs( aim[ 1 ].value ) > 1e-4 || [ 'rears', 'coils', 'neck', 'neckYaw' ].some( ( p ) => Math.abs( fight.of( p as 'neck' ) ) > 1e-4 );

	}
	/** What its end was told so long ago ( s ). */
	private then( ago: number ): { lash: number; tail: number; roll: number } {

		const { past } = this, t = this.time - ago;
		let i = past.length - 1;
		while ( i > 0 && past[ i ].t > t ) i --;
		const a = past[ i ], b = past[ Math.min( i + 1, past.length - 1 ) ], k = b.t > a.t ? clamp( ( t - a.t ) / ( b.t - a.t ), 0, 1 ) : 0, by = ( x: number, y: number ) => x + ( y - x ) * k;
		return { lash: by( a.lash, b.lash ), tail: by( a.tail, b.tail ), roll: by( a.roll, b.roll ) };

	}
	/** Its joints and which way is up at each, from its head to the tip of its end, bent as the move has it. */
	lay( joints: readonly Vec[], ups: readonly Vec[] ): { joints: Vec[]; ups: Vec[] } {

		if ( ! this.on ) return { joints: [ ...joints ], ups: [ ...ups ] };
		const { fight, along, held, aim, supple: [ front, end ] } = this, { slow } = fight.body, n = joints.length, out = [ ...joints ], turnedUps = [ ...ups ], from = along[ held ], rears = front * fight.of( 'rears' ), coils = front * fight.of( 'coils' ), neck = front * fight.of( 'neck' ), sways = front * fight.of( 'neckYaw' ), shakes = fight.of( 'shakes' );
		const bent = ( i: number ): Vec => {

			const link = sub( joints[ i ], joints[ i + 1 ] ), long = size( link ), way = times( link, 1 / ( long || 1 ) ), z = ( along[ i ] + along[ i + 1 ] ) / 2;
			let yaw = 0, pitch = 0;
			if ( i < held ) {

				// (it rises where it is held, and levels out again towards its head)
				const f = z / from, near = 1 - f, on = ease( 0, 0.75, near );
				yaw = coils * 1.35 * Math.sin( 2 * Math.PI * f ) * ease( 0, 0.24, near ) + sways * on + front * aim[ 0 ].value * on + 0.05 * shakes * Math.sin( 40 * this.time / slow + 9 * f ) * near;
				pitch = rears * 1.3 * Math.sin( Math.PI * near ** 0.85 ) ** 1.3 + neck * on ** 1.5 + front * aim[ 1 ].value * on ** 1.5;

			} else {

				const f = ( z - from ) / ( 1 - from ), then = this.then( LAGS * slow * f ), k = end * ease( - 0.1, 0.7, f );
				yaw = - then.lash * k;
				pitch = - then.tail * k;

			}
			const { roll } = this.then( ROLLS * front * front * slow * z ), up = unit( sub( UP, times( way, way[ 1 ] ) ) ), flat = unit( blend( up, ups[ i ], ease( 0.6, 0.92, Math.abs( way[ 1 ] ) ) ) ), a = turned( about( flat, yaw ), way ), side = unit( cross( flat, a ) ), b = turned( about( side, - pitch ), a );
			turnedUps[ i ] = turned( about( b, roll ), lifted( ups[ i ], way, b ) );
			return times( b, long );

		};
		for ( let i = held - 1; i >= 0; i -- ) out[ i ] = add( out[ i + 1 ], bent( i ) );
		for ( let i = held; i < n - 1; i ++ ) out[ i + 1 ] = sub( out[ i ], bent( i ) );
		return { joints: out, ups: turnedUps };

	}
	/** How its head is turned beside where it looks. */
	get head(): Turn { const { fight } = this, shakes = fight.of( 'shakes' ); return facing( fight.of( 'headYaw' ), fight.of( 'head' ) + 0.03 * shakes * Math.sin( 46 * this.time / fight.body.slow ), fight.of( 'headRoll' ) ); }

}
/** What is up on a way, once that is turned to another. */
export function lifted( up: Vec, from: Vec, to: Vec ): Vec {

	const axis = cross( from, to ), s = size( axis ), v = s > 1e-6 ? turned( after( about( times( axis, 1 / s ), Math.atan2( s, dot( from, to ) ) ), [ 0, 0, 0, 1 ] ), up ) : up;
	return unit( sub( v, times( to, dot( v, to ) ) ) );

}

// The motions a kind has, by name: how it holds itself at any moment of one.
import { held, resting, tracksOf } from './Act.ts';
import { matricesOf, type Skeleton } from './Bones.ts';
import type { Kind } from './Creature.ts';
import { gaitOf, straight, type Course, type Gait } from './Gait.ts';
import { stand, type Stance, type Stood } from './Stance.ts';
import { trailOf, type Carriage, type Carried } from './Trail.ts';
import type { Vec } from './Vec.ts';

export interface Motion {
	/** how long it lasts, or how long it is worth watching */
	seconds: number;
	loop: boolean;
	stance: ( t: number ) => Stance;
	/** where each foot is that is on the ground, for measuring */
	down: ( t: number ) => ( Vec | null )[];
	/** the point of the ground under its middle */
	middle: ( t: number ) => Vec;
	carried: ( t: number ) => Carriage;
}

const TAU = 2 * Math.PI;

export function motionOf( kind: Kind, s: Skeleton, name: string, along?: Course ): Motion {

	const { build, gaits, acts } = kind, act = acts?.[ name ], gait: Gait | undefined = gaits?.[ act ? act.gait ?? '' : name ];
	if ( ! build || ! act && ! gait ) throw new Error( `${ kind.name } has no motion '${ name }'` );
	const seconds = act?.seconds ?? 4 / gait!.pace, loop = act ? !! act.loop : true;
	// (whole breaths in a loop, or its end would not meet its beginning)
	const breath = kind.breath && ( loop ? Math.max( 1, Math.round( kind.breath * seconds ) ) / seconds : kind.breath );
	const tracks = act ? tracksOf( act ) : {}, breathe = ( t: number ) => breath ? 0.5 - 0.5 * Math.cos( TAU * ( t * breath + 0.12 * Math.sin( TAU * t * breath ) ) ) : 0, course = gait && ( along ?? straight( gait ) );
	const base = gait ? gaitOf( s, build, gait, course! ) : () => resting( s, build ), treads = gait && build.legs.flatMap( ( _, l ) => [ 0, 1 ].map( ( k ) => ( { g: l ? gait.fore : gait.hind, k } ) ) );
	const carry: Carried = gait?.trail ?? [ 0, 0, 0, 0 ];
	return {
		seconds, loop,
		stance: ( t ) => ( { ...held( base( t ), tracks, t ), breath: breathe( t ) } ),
		down: ( t ) => { const feet = base( t ).feet; return treads ? treads.map( ( { g, k }, i ) => { const p = course!.strides( t ) - g.falls[ k ]; return p - Math.floor( p ) < 0.4 * g.down ? feet[ i ].at : null; } ) : feet.map( () => null ); },
		middle: ( t ) => { const p = course ? course.line( course.gone( t ) ) : { x: 0, z: 0 }; return [ p.x, 0, p.z ]; },
		carried: ( t ) => { const v = tracks.trail?.( t ); return { trail: carry.map( ( c, i ) => c + ( v?.[ i ] ?? 0 ) ) as Carried, fan: tracks.fan?.( t )[ 0 ] ?? 0 }; },
	};

}

/** A motion played: every call of the step it gives moves on by `dt` and says where the bones are. */
export function play( kind: Kind, s: Skeleton, motion: Motion, dt: number, from = 0 ) {

	const trails = ( kind.trails ?? [] ).flatMap( ( trail ) => {

		// (whole swings in a motion that goes round; the two of a pair do not swing together)
		const { sway, late = 0 } = trail, own = sway && motion.loop ? { ...trail, sway: { ...sway, often: Math.max( 1, Math.round( sway.often * motion.seconds ) ) / motion.seconds } } : trail;
		return ( trail.both ? [ 1, - 1 ] : [ 1 ] ).map( ( side ) => ( { late, step: trailOf( s, side < 0 && own.sway ? { ...own, sway: { ...own.sway, from: own.sway.from + 0.37 } } : own, side ) } ) );

	} );
	let k = 0;
	return (): { t: number; stood: Stood; matrices: Float32Array } => {

		const t = from + k ++ * dt, stood = stand( s, kind.build!, motion.stance( t ) );
		for ( const { late, step } of trails ) step( stood.pose, stood.at, motion.carried( t - late ), t, dt );
		return { t, stood, get matrices() { return matricesOf( s, stood.at, stood.swell ); } };

	};

}

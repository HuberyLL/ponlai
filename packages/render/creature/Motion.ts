// The motions a kind has, by name: how it holds itself at any moment of one.
import { held, resting, tracksOf } from './Act.ts';
import { matricesOf, type Skeleton } from './Bones.ts';
import type { Creature } from './Creature.ts';
import { flightOf } from './Flight.ts';
import { gaitOf, straight, type Course, type Gait } from './Gait.ts';
import { stand, type Stance, type Stood } from './Stance.ts';
import { lineOf, swimOf } from './Swim.ts';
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

export function motionOf( kind: Creature, s: Skeleton, name: string, along?: Course ): Motion {

	const { build, gaits, flights, swims, acts } = kind, act = acts?.[ name ], way = act ? act.gait ?? '' : name, gait: Gait | undefined = gaits?.[ way ], flight = flights?.[ way ], swim = swims?.[ way ];
	if ( ! act && ! gait && ! flight && ! swim ) throw new Error( `${ kind.name } has no motion '${ name }'` );
	const line = swim && lineOf( swim ), seconds = act?.seconds ?? ( swim ? swim.speed ? line!.all / swim.speed : 5 : 4 / ( gait?.pace ?? flight!.beats ) ), loop = act ? !! act.loop : true;
	// (whole breaths in a loop, or its end would not meet its beginning)
	const breath = kind.breath && ( loop ? Math.max( 1, Math.round( kind.breath * seconds ) ) / seconds : kind.breath );
	const tracks = act ? tracksOf( act ) : {}, breathe = ( t: number ) => breath ? 0.5 - 0.5 * Math.cos( TAU * ( t * breath + 0.12 * Math.sin( TAU * t * breath ) ) ) : 0, course = gait ? along ?? straight( gait ) : flight && ( along ?? { line: ( z: number ) => ( { x: 0, z, yaw: 0 } ), gone: ( t: number ) => t * flight.speed, strides: ( t: number ) => t * flight.beats } );
	const base = gait ? gaitOf( s, build, gait, course! ) : flight ? flightOf( s, build, flight, course! ) : swim ? swimOf( s, build, swim ) : () => resting( s, build ), treads = gait && build.legs.flatMap( ( _, l, all ) => [ 0, 1 ].map( ( k ) => ( { g: l === 0 ? gait.hind : l < all.length - 1 ? gait.mid ?? gait.fore : gait.fore, k } ) ) );
	const carry: Carried = gait?.trail ?? flight?.trail ?? swim?.trail ?? [ 0, 0, 0, 0 ];
	// ( whole blinks in a loop, not quite evenly apart; a lid falls faster than it rises )
	const [ often, takes ] = kind.blink ?? [ 0.22, 0.26 ], blinks = kind.eyes ? Math.max( 1, Math.round( often * seconds ) ) : 0, blink = ( t: number ) => { let shut = 0; for ( let k = 0; k < blinks; k ++ ) { const at = ( k + 0.62 + 0.2 * Math.sin( 7 * k + 1 ) ) / blinks * seconds, d = loop ? t - at - Math.round( ( t - at ) / seconds ) * seconds : t - at; shut = Math.max( shut, d < 0 ? 1 + d / ( 0.35 * takes ) : 1 - d / ( 0.65 * takes ) ); } return shut * shut * ( 3 - 2 * shut ); };
	return {
		seconds, loop,
		stance: ( t ) => { const s = held( base( t ), tracks, t ); return { ...s, breath: breathe( t ), lids: 1 - ( 1 - ( kind.lids ?? 0 ) ) * ( 1 - ( s.lids ?? 0 ) ) * ( 1 - blink( t ) ) }; },
		down: ( t ) => { const feet = base( t ).feet; return treads ? treads.map( ( { g, k }, i ) => { const p = course!.strides( t ) - g.falls[ k ]; return p - Math.floor( p ) < 0.4 * g.down ? feet[ i ].at : null; } ) : feet.map( () => null ); },
		middle: ( t ) => { if ( line ) return [ 0, 0, line.way( swim!.speed * t ) ]; const p = course ? course.line( course.gone( t ) ) : { x: 0, z: 0 }; return [ p.x, 0, p.z ]; },
		carried: ( t ) => { const v = tracks.trail?.( t ); return { trail: carry.map( ( c, i ) => c + ( v?.[ i ] ?? 0 ) ) as Carried, fan: tracks.fan?.( t )[ 0 ] ?? 0 }; },
	};

}

/** A motion played: every call of the step it gives moves on by `dt` and says where the bones are. */
export function play( kind: Creature, s: Skeleton, motion: Motion, dt: number, from = 0 ) {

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

// How a bird goes through the air: from a few numbers of its wing-beat to how it holds itself at any moment.
//
// The wing goes down spread and with its front edge low, and is drawn up half shut; the hand, which is light
// and long, comes after the arm. The body is lowest in the middle of the stroke that carries it.
import type { Skeleton } from './Bones.ts';
import type { Course } from './Gait.ts';
import type { Build, Footing, Span, Stance } from './Stance.ts';
import { add, euler, turned, type Vec } from './Vec.ts';

/** Lengths in the kind's unit, angles in degrees. */
export interface Flight {
	/** how far it goes in a second, and how high over the ground its hips are */
	speed: number;
	high: number;
	/** wing-beats a second, and the share of one that the wing goes down */
	beats: number;
	down: number;
	/** how high the wing stands in the middle of its way, and how far it goes up and down from there */
	lift: [ number, number ];
	/** how far the hand bends after the arm; how far the wing is shut on its way up, 0 to 1 */
	tip: number;
	shut: number;
	/** how far its front edge turns down on the way down, and how far it is brought forward */
	twist: number;
	sweep: number;
	/** by how much of a beat every further pair of wings comes after the one before it */
	after?: number;
	/** how far the body rises and sinks */
	heave: number;
	/** how the trunk, the neck and the head are held: nose down */
	body: [ trunk: number, neck: number, head: number ];
	/** where the toes' joint is held, from the hips' ( outward, up, ahead ), and the pitch of the foot and of the toes */
	feet: { at: Vec; slope: number; toes: number };
	/** the tail's lift, and how wide its feathers are spread */
	tail: [ number, number ];
	/** how what it trails is carried: turn at the root and bend over the rest, lifted, then to the left */
	trail?: [ number, number, number, number ];
}

const DEG = Math.PI / 180;

/** The wing at a share of the beat, from its highest on. */
export function beat( f: Flight, share: number ): Span {

	const p = share - Math.floor( share ), falls = p < f.down, s = Math.PI * ( falls ? p / f.down : ( p - f.down ) / ( 1 - f.down ) ), force = Math.sin( s );
	return {
		open: falls ? 1 : 1 - f.shut * force ** 2,
		lift: ( f.lift[ 0 ] + f.lift[ 1 ] * Math.cos( s ) * ( falls ? 1 : - 1 ) ) * DEG,
		tip: ( falls ? force : - 1.5 * force ) * f.tip * DEG,
		sweep: ( falls ? - force : 0.7 * force ) * f.sweep * DEG,
		twist: ( falls ? - force : 0.6 * force ) * f.twist * DEG,
	};

}

export function flightOf( s: Skeleton, build: Build, f: Flight, course: Course ): ( t: number ) => Stance {

	const hips = s.from[ s.find( build.trunk[ 0 ] ) ], [ trunk, neck, head ] = f.body.map( ( v ) => v * DEG );
	return ( t ) => {

		const share = t * f.beats, on = course.line( course.gone( t ) + hips[ 2 ] ), w = 2 * Math.PI * share, sway = Math.sin( w - 0.5 ), pitch = trunk + 1.6 * DEG * sway, way = euler( pitch, on.yaw );
		const at: Vec = [ on.x, f.high - f.heave * Math.sin( w ), on.z ];
		const feet = [ 1, - 1 ].map( ( side ): Footing => ( { at: add( at, turned( way, [ f.feet.at[ 0 ] * side, f.feet.at[ 1 ], f.feet.at[ 2 ] ] ) ), yaw: on.yaw, slope: pitch + f.feet.slope * DEG, toes: pitch + f.feet.toes * DEG } ) );
		return {
			at, feet, hips: { pitch, yaw: on.yaw, roll: 0 }, shoulders: { pitch: trunk - 1.2 * DEG * sway, yaw: on.yaw, roll: 0 },
			// ( the head keeps level: the neck takes up what the body does )
			neck: { pitch: neck - 2 * DEG * sway, yaw: on.yaw, roll: 0 }, head: { pitch: head, yaw: on.yaw, roll: 0 },
			wings: ( build.wings ?? [] ).flatMap( ( _, pair ) => { const w = beat( f, share - pair * ( f.after ?? 0 ) ); return [ w, w ]; } ), tail: [ - ( f.tail[ 0 ] + 3 * Math.sin( w + 0.6 ) ) * DEG, 0, f.tail[ 1 ] ],
		};

	};

}

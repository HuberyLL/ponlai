import { J, QUAT, type ShapeName } from '../motion/index.ts';
import type { HandPose, LegPose } from './Poses.ts';
import { T, about, facing, foreOf, gives, reachFor, reaches, type Stance, type V3 } from './Stance.ts';

// The words of Poses.ts made a stance's numbers.

const { mul, partOf, turn, wrap } = QUAT;
export const DEG = Math.PI / 180;
export const X: V3 = [ 1, 0, 0 ], Y: V3 = [ 0, 1, 0 ], Z: V3 = [ 0, 0, 1 ];
export const clamp = ( v: number, low: number, high: number ): number => Math.min( Math.max( v, low ), high );
export const smooth = ( t: number ): number => t <= 0 ? 0 : t >= 1 ? 1 : t * t * ( 3 - 2 * t );
export const mix = ( a: number, b: number, t: number ): number => a + ( b - a ) * t;

/** A leg between two poses. (A hand has none: from one to another it goes by itself, Flow.ts.) */
export function mixLeg( a: LegPose, b: LegPose, t: number ): LegPose {

	return { ahead: mix( a.ahead, b.ahead, t ), aside: mix( a.aside, b.aside, t ), knee: mix( a.knee, b.knee, t ), stretch: mix( a.stretch, b.stretch, t ) };

}

const _q = new Float64Array( 4 ), _r = new Float64Array( 4 ), _s = new Float64Array( 4 ), _v = new Float64Array( 3 ), _f = new Float64Array( 3 ), _p = new Float64Array( 3 ), _fore = new Float64Array( 3 );

/** A turn of the chest or the hips told by angles: to the left, bowed ahead, down to the left side (rad). */
export function turned( out: Float64Array, o: number, left: number, bow: number, aside: number ): void {

	about( _q, 0, Y, left );
	about( _r, 0, X, bow );
	mul( _q, 0, _q, 0, _r, 0 );
	about( _r, 0, Z, - aside );
	mul( out, o, _q, 0, _r, 0 );

}

/** how far a figure's shoulder is from its middle (in its arm's lengths) */
const broad = ( offsets: ArrayLike<number> ): number => ( Math.abs( offsets[ J.leftShoulder * 3 ] ) + Math.abs( offsets[ J.leftUpperArm * 3 ] ) ) / ( Math.abs( offsets[ J.leftLowerArm * 3 ] ) + Math.abs( offsets[ J.leftHand * 3 ] ) );
/** how far round to its other side a hand is held before the breast at most (rad): further on is the breast itself */
const ACROSS = 1.2;
/** how far a hand that is held for something is bent from its forearm at the most, and one that is not (rad), and which share of that as far as it is told to: the
 * way a hand points is told from the chest, and where its forearm comes from is the figure's own */
const FIRM = 1.25, EASY = 0.62, FREELY = 0.55;
/** the shapes of a hand that is not held for anything */
const LOOSE: ReadonlySet<ShapeName | null> = new Set<ShapeName | null>( [ null, 'loose', 'soft', 'orchid' ] );

/** A hand's pose given to a stance: `side` 1 the left, -1 the right. `aim`: the way the body aims, as the chest sees it. The shoulder goes
 * with the arm as shoulders do. */
export function putHand( stance: Stance, offsets: ArrayLike<number>, side: 1 | - 1, pose: HandPose, aim: Float64Array, shrug = 0 ): void {

	const l = side > 0 ? 0 : 1, at: V3 = pose.joined ? [ pose.at[ 0 ] - broad( offsets ), pose.at[ 1 ], pose.at[ 2 ] ] : pose.at;
	partOf( _s, 0, aim, 0, pose.aimed ?? 0 );
	const seen = ( out: Float64Array, v: V3 ) => {

		_v[ 0 ] = v[ 0 ] * side;
		_v[ 1 ] = v[ 1 ];
		_v[ 2 ] = v[ 2 ];
		turn( out, 0, _s, 0, _v, 0 );

	};
	// (a hand that is across the breast already goes round with what the body aims at only as far as it can)
	const { aimed = 0 } = pose, [ x, , z ] = at, from = Math.atan2( - x, z );
	seen( _f, at );
	const round = wrap( Math.atan2( - _f[ 0 ] * side, _f[ 2 ] ) - from ), free = Math.max( ACROSS - from, 0 );
	if ( aimed && round > free ) partOf( _s, 0, aim, 0, aimed * free / round );
	seen( _f, pose.fingers );
	const fl = Math.hypot( _f[ 0 ], _f[ 1 ], _f[ 2 ] );
	for ( let k = 0; k < 3; k ++ ) _f[ k ] /= fl;
	seen( _p, pose.palm );
	const along = _p[ 0 ] * _f[ 0 ] + _p[ 1 ] * _f[ 1 ] + _p[ 2 ] * _f[ 2 ];
	for ( let k = 0; k < 3; k ++ ) _p[ k ] -= _f[ k ] * along;
	const pl = Math.hypot( _p[ 0 ], _p[ 1 ], _p[ 2 ] );
	for ( let k = 0; k < 3; k ++ ) _p[ k ] /= pl;
	const hand = new Float64Array( 4 ), to = new Float64Array( 3 ), elbow = ( pose.elbow ?? 0 ) * DEG * side;
	seen( to, at );
	const far = Math.hypot( to[ 0 ], to[ 1 ], to[ 2 ] ), high = to[ 1 ], before = to[ 2 ];
	for ( let k = 0; k < 3; k ++ ) to[ k ] *= reaches( far ) / far;
	reachFor( stance, l, offsets, to, null, elbow );
	// (a wrist gives only so far, and a hand that has nothing to do goes on from its forearm, hardly bent)
	foreOf( stance, l, offsets, _fore );
	const bent = Math.acos( clamp( _fore[ 0 ] * _f[ 0 ] + _fore[ 1 ] * _f[ 1 ] + _fore[ 2 ] * _f[ 2 ], - 1, 1 ) ), most = LOOSE.has( pose.shape ) && ! pose.on ? EASY : FIRM, has = gives( bent, most, FREELY );
	facing( hand, 0, [ side, 0, 0 ], [ 0, - 1, 0 ], _f, _p );
	if ( bent - has > 1e-6 ) {

		QUAT.between( _r, 0, _f, 0, _fore, 0 );
		partOf( _r, 0, _r, 0, 1 - has / bent );
		mul( hand, 0, _r, 0, hand, 0 );

	}
	reachFor( stance, l, offsets, to, hand, elbow );
	// (the blade bone and the collar bone: a third of what an arm is raised over the shoulder is theirs, and they come along ahead and back)
	const raised = clamp( ( high + 0.3 ) * 24, 0, 27 ) * DEG + shrug, ahead = ( before > 0.4 ? clamp( ( before - 0.4 ) * 30, 0, 17 ) : clamp( before * 26, - 14, 0 ) ) * DEG, t = T.leftShoulder + l;
	about( _q, 0, Y, - side * ahead );
	about( _r, 0, Z, side * raised );
	mul( stance.turns, t * 4, _q, 0, _r, 0 );

}

/** the share of a leg that the thigh is */
const THIGH = 0.509;

/** A leg in the air given to a stance. */
export function putLeg( stance: Stance, offsets: ArrayLike<number>, side: 1 | - 1, { ahead, aside, knee, stretch }: LegPose ): void {

	const a = - ahead * DEG, k = knee * DEG, z = side * aside * DEG, to = new Float64Array( 3 ), toward = new Float64Array( 3 );
	about( _q, 0, Z, z );
	const way = ( angle: number, share: number ) => {

		_v[ 0 ] = 0;
		_v[ 1 ] = - Math.cos( angle );
		_v[ 2 ] = - Math.sin( angle );
		turn( _v, 0, _q, 0, _v, 0 );
		for ( let i = 0; i < 3; i ++ ) to[ i ] += _v[ i ] * share;

	};
	way( a, THIGH );
	way( a + k, 1 - THIGH );
	turn( toward, 0, _q, 0, [ 0, - Math.sin( a ), Math.cos( a ) ], 0 );
	about( _r, 0, X, a + k + stretch * DEG );
	mul( _r, 0, _q, 0, _r, 0 );
	reachFor( stance, side > 0 ? 2 : 3, offsets, to, _r.slice(), toward as unknown as V3 );

}

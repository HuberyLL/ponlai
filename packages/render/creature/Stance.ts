// How a creature holds itself at one moment, and the pose of its bones that follows.
//
// Given are the hips, the shoulders, the neck, the head and where each foot is; the legs between them
// are solved. So a foot stays exactly where it stands, whatever the body does above it.
import { place, restPose, type Placed, type Pose, type Skeleton } from './Bones.ts';
import { add, after, back, cross, euler, size, squareTo, sub, times, turnAbout, turned, unit, type Turn, type Vec } from './Vec.ts';

/** One leg's bones, from the body down; the left one stands for both. */
export interface Leg {
	/** the blade that glides on the ribs, where the leg has one */
	blade?: string;
	upper: string;
	lower: string;
	foot: string;
	toes: string;
}

/** The bones the motions move by name. */
export interface Build {
	/** the trunk from the hips to the shoulders */
	trunk: string[];
	neck: string[];
	head: string;
	jaw?: string;
	ears?: string;
	eyes?: string;
	legs: Leg[];
	/** how much each bone's flesh widens and deepens with a breath, shares */
	swells?: Record<string, [ number, number ]>;
}

/** A turn by its angles, radians: nose down, to the left, left side up. */
export interface Bearing { pitch: number; yaw: number; roll: number }

export interface Footing {
	/** the joint the toes hang on, in the world */
	at: Vec;
	/** the way the foot heads, and how it leans aside */
	yaw: number;
	roll?: number;
	/** how far the foot's long bone, and the toes, are pitched from rest, radians: their upper end forward */
	slope: number;
	toes: number;
	/** the blade: swung forward, radians, and lifted against the ribs */
	blade?: number;
	lift?: number;
}

export interface Stance {
	/** where the hips' joint is, in the world */
	at: Vec;
	hips: Bearing;
	shoulders: Bearing;
	neck: Bearing;
	head: Bearing;
	/** each leg's left foot, then its right */
	feet: Footing[];
	/** the left ear and the right one, from rest: turned back, and out */
	ears?: [ number, number ][];
	jaw?: number;
	/** where the eyes look, from the head's own way */
	gaze?: [ number, number ];
	/** 0 open to 1 shut */
	lids?: number;
	/** the breath in the chest, 0 to 1 */
	breath?: number;
}

const level = ( b: Bearing ) => euler( b.pitch, b.yaw, b.roll );
const between = ( a: Bearing, b: Bearing, t: number ): Bearing => ( { pitch: a.pitch + ( b.pitch - a.pitch ) * t, yaw: a.yaw + ( b.yaw - a.yaw ) * t, roll: a.roll + ( b.roll - a.roll ) * t } );

/** The turn that carries the pair of square unit vectors a, n into b, m. */
function carry( a: Vec, n: Vec, b: Vec, m: Vec ): Turn {

	const c = cross( a, n ), d = cross( b, m );
	const R = [ 0, 1, 2 ].map( ( i ) => [ 0, 1, 2 ].map( ( j ) => b[ i ] * a[ j ] + m[ i ] * n[ j ] + d[ i ] * c[ j ] ) ), t = R[ 0 ][ 0 ] + R[ 1 ][ 1 ] + R[ 2 ][ 2 ];
	if ( t > 0 ) { const s = 2 * Math.sqrt( 1 + t ); return [ ( R[ 2 ][ 1 ] - R[ 1 ][ 2 ] ) / s, ( R[ 0 ][ 2 ] - R[ 2 ][ 0 ] ) / s, ( R[ 1 ][ 0 ] - R[ 0 ][ 1 ] ) / s, s / 4 ]; }
	const i = R[ 0 ][ 0 ] > R[ 1 ][ 1 ] && R[ 0 ][ 0 ] > R[ 2 ][ 2 ] ? 0 : R[ 1 ][ 1 ] > R[ 2 ][ 2 ] ? 1 : 2, j = ( i + 1 ) % 3, k = ( i + 2 ) % 3, s = 2 * Math.sqrt( Math.max( 1e-12, 1 + R[ i ][ i ] - R[ j ][ j ] - R[ k ][ k ] ) ), q: Turn = [ 0, 0, 0, ( R[ k ][ j ] - R[ j ][ k ] ) / s ];
	q[ i ] = s / 4; q[ j ] = ( R[ j ][ i ] + R[ i ][ j ] ) / s; q[ k ] = ( R[ k ][ i ] + R[ i ][ k ] ) / s;
	return q;

}

export interface Stood {
	pose: Pose;
	at: Placed;
	/** how far each leg is drawn out, 1 straight: over 1 it cannot reach its foot */
	drawn: number[];
	/** each bone's flesh, wider and deeper by these shares */
	swell?: ( [ number, number ] | null )[];
}

export function stand( s: Skeleton, build: Build, stance: Stance ): Stood {

	const pose = restPose( s ), world: Turn[] = [], from: Vec[] = [];
	const drawn: number[] = [], given = new Map<number, Turn>(), slid = new Map<number, Vec>();
	build.trunk.forEach( ( b, i, all ) => given.set( s.find( b ), level( between( stance.hips, stance.shoulders, all.length > 1 ? i / ( all.length - 1 ) : 1 ) ) ) );
	build.neck.forEach( ( b, i, all ) => given.set( s.find( b ), level( between( stance.shoulders, stance.neck, ( i + 1 ) / all.length ) ) ) );
	given.set( s.find( build.head ), level( stance.head ) );
	const heading = euler( 0, stance.shoulders.yaw );
	// (bones come after their parents: when a leg's first bone is reached, what it hangs on is placed)
	const leg = new Map<number, { leg: Leg; foot: Footing; side: number; which: number }>();
	build.legs.forEach( ( l, i ) => [ 1, - 1 ].forEach( ( side, k ) => { if ( stance.feet[ i * 2 + k ] ) leg.set( s.find( l.blade ?? l.upper, side ), { leg: l, foot: stance.feet[ i * 2 + k ], side, which: i * 2 + k } ); } ) );
	for ( let i = 0; i < s.names.length; i ++ ) {

		const p = s.parent[ i ];
		from.push( p < 0 ? stance.at : add( from[ p ], turned( world[ p ], sub( s.from[ i ], s.from[ p ] ) ) ) );
		const l = leg.get( i );
		if ( l ) {

			const { side, foot } = l, up = s.find( l.leg.upper, side ), low = s.find( l.leg.lower, side ), paw = s.find( l.leg.foot, side ), toes = s.find( l.leg.toes, side ), on = world[ p ];
			let hang = from[ i ];
			if ( l.leg.blade ) {

				given.set( i, after( on, turnAbout( [ 1, 0, 0 ], - ( foot.blade ?? 0 ) ) ) );
				if ( foot.lift ) { hang = add( hang, turned( on, [ 0, foot.lift, 0 ] ) ); from[ i ] = hang; slid.set( i, [ 0, foot.lift, 0 ] ); }
				hang = add( hang, turned( given.get( i )!, sub( s.from[ up ], s.from[ i ] ) ) );

			}
			const way = euler( 0, foot.yaw, foot.roll ?? 0 ), shank = after( way, euler( foot.slope ) );
			given.set( paw, shank );
			given.set( toes, after( way, euler( foot.toes ) ) );
			// the two long bones, in the plane they rest in, swung to the foot
			const heel = sub( foot.at, turned( shank, sub( s.from[ toes ], s.from[ paw ] ) ) );
			const a = sub( s.from[ low ], s.from[ up ] ), b = sub( s.from[ paw ], s.from[ low ] ), A = size( a ), B = size( b ), reach = sub( heel, hang ), D = size( reach );
			drawn[ l.which ] = D / ( A + B );
			const d = Math.min( D, ( A + B ) * 0.9995 ), e = unit( reach ), rest = unit( sub( s.from[ paw ], s.from[ up ] ) ), out0 = squareTo( a, rest );
			// (the way the hinge points: as at rest, turned with what the leg hangs on)
			const out = squareTo( turned( l.leg.blade ? heading : on, out0 ), e ), c = ( A * A + d * d - B * B ) / ( 2 * A * d ), h = Math.sqrt( Math.max( 0, 1 - c * c ) );
			const u = add( times( e, c ), out, h ), hinge = add( hang, u, A ), v = unit( sub( add( hang, e, d ), hinge ) ), n = cross( e, out ), n0 = cross( rest, out0 );
			given.set( up, carry( unit( a ), n0, u, n ) );
			given.set( low, carry( unit( b ), squareTo( n0, unit( b ) ), v, squareTo( n, v ) ) );

		}
		const w = given.get( i ) ?? ( p < 0 ? level( stance.hips ) : world[ p ] );
		world.push( w );
		pose.turns[ i ] = p < 0 ? w : after( back( world[ p ] ), w );

	}
	// what hangs on the head keeps to it, but for its own small turns
	const own = ( name: string, side: number, t: Turn ) => { pose.turns[ s.find( name, side ) ] = t; };
	if ( build.jaw && stance.jaw ) own( build.jaw, 1, euler( stance.jaw ) );
	if ( build.ears && stance.ears ) stance.ears.forEach( ( [ turn, tilt ], k ) => { const side = k ? - 1 : 1, i = s.find( build.ears!, side ), axis = unit( sub( s.to[ i ], s.from[ i ] ) ); own( build.ears!, side, after( turnAbout( [ 0, 0, 1 ], - side * tilt ), turnAbout( axis, side * turn ) ) ); } );
	if ( build.eyes && stance.gaze ) for ( const side of [ 1, - 1 ] ) own( build.eyes, side, euler( stance.gaze[ 1 ], stance.gaze[ 0 ] ) );
	pose.move = sub( stance.at, s.from[ 0 ] );
	if ( slid.size ) pose.slides = s.names.map( ( _, i ) => slid.get( i ) ?? null );
	const swell = build.swells && stance.breath ? s.names.map( ( n ): [ number, number ] | null => { const w = build.swells![ n.replace( /\.[LR]$/, '' ) ]; return w ? [ w[ 0 ] * stance.breath!, w[ 1 ] * stance.breath! ] : null; } ) : undefined;
	return { pose, at: place( s, pose ), drawn, swell };

}

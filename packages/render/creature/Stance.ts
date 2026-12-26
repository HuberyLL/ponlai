// How a creature holds itself at one moment, and the pose of its bones that follows.
//
// Given are the hips, the shoulders, the neck, the head and where each foot is; the legs between them
// are solved. So a foot stays exactly where it stands, whatever the body does above it.
import { place, restPose, type Placed, type Pose, type Skeleton } from './Bones.ts';
import { add, after, back, cross, euler, size, squareTo, sub, times, turnAbout, turned, unit, STILL, type Turn, type Vec } from './Vec.ts';

/** One leg's bones, from the body down; the left one stands for both. */
export interface Leg {
	/** the blade that glides on the ribs, where the leg has one */
	blade?: string;
	upper: string;
	lower: string;
	foot: string;
	toes: string;
}

/**
 * A wing, of the left side. It rests spread out level; its three bones and every long feather turn in the wing's own
 * plane, as a real one's do, and folded that plane is rolled down against the flank. Angles in degrees, in that plane
 * from straight aside ( 0 ) to straight back ( 90 ).
 */
export interface Wing {
	/** the upper arm, the forearm, the hand */
	arm: [ string, string, string ];
	/** the names of the long feathers' bones, from the wing's tip in; those of one name are numbered from 1 */
	quills: string[];
	/** Folded: which way each of the three points, and the outermost and the innermost feather; how far the plane is rolled down, and how it slopes to the rear; how far the shoulder stands off the body, and each feather on the one under it, the kind's unit. */
	shut: { arm: Vec; quills: [ number, number ]; roll: number; slope: number; out: number; stack: number };
	/** Spread: which way each of the three points, for a wing that does not rest as it is spread; its feathers go with them. */
	wide?: Vec;
}

/** The long feathers of a tail: the bone they stand on, and their own bones' name, numbered from the outermost in. */
export interface Fanned { on: string; quill: string }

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
	/** what is stiff on its trunk: a turtle's shell */
	shell?: string;
	/** its wings, the foremost pair first, and the feathers of a bird's tail */
	wings?: Wing[];
	fan?: Fanned;
	/** how much each bone's flesh widens and deepens with a breath, shares */
	swells?: Record<string, [ number, number ]>;
}

/** How a wing is held, radians. `open`: 0 folded, 1 spread as it rests; `lift`: raised over the level, and `tip`: the hand still more; `sweep`: drawn back; `twist`: its front edge up. */
export interface Span { open: number; lift: number; tip: number; sweep: number; twist: number }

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
	/** the left wing and the right one, and so on for every pair; what is not said of a pair is as with the first, and folded where nothing is said */
	wings?: Span[];
	/** the tail: lifted, turned to the left, and how wide its feathers are spread against how they rest */
	tail?: [ number, number, number ];
	/** a bone's turn in the world where the motion sets it itself, by the turn of the one it hangs on; else null */
	own?: ( bone: number, parent: Turn ) => Turn | null;
}

const level = ( b: Bearing ) => euler( b.pitch, b.yaw, b.roll );
const between = ( a: Bearing, b: Bearing, t: number ): Bearing => ( { pitch: a.pitch + ( b.pitch - a.pitch ) * t, yaw: a.yaw + ( b.yaw - a.yaw ) * t, roll: a.roll + ( b.roll - a.roll ) * t } );

/**
 * How each of a neck's bones is turned. As a whole it heads where the stance says, but it leaves the shoulders
 * and comes to the head in one curve, each joint taking its share: a neck that kept straight would fold at the
 * throat whenever the head is held level over it.
 */
function curved( shoulders: Bearing, neck: Bearing, head: Bearing, many: number ): Bearing[] {

	const at = Array.from( { length: many }, ( _, i ) => ( i + 1 ) / ( many + 1 ) ), arch = at.reduce( ( s, t ) => s + t * ( 1 - t ), 0 ) / many;
	const run = ( a: number, all: number, b: number ) => at.map( ( t ) => a + ( b - a ) * t + ( all - ( a + b ) / 2 ) * t * ( 1 - t ) / arch );
	const [ pitch, yaw, roll ] = ( [ 'pitch', 'yaw', 'roll' ] as const ).map( ( k ) => run( shoulders[ k ], neck[ k ], head[ k ] ) );
	return at.map( ( _, i ) => ( { pitch: pitch[ i ], yaw: yaw[ i ], roll: roll[ i ] } ) );

}

/** The turn that carries the pair of square unit vectors a, n into b, m. */
export function carry( a: Vec, n: Vec, b: Vec, m: Vec ): Turn {

	const c = cross( a, n ), d = cross( b, m );
	const R = [ 0, 1, 2 ].map( ( i ) => [ 0, 1, 2 ].map( ( j ) => b[ i ] * a[ j ] + m[ i ] * n[ j ] + d[ i ] * c[ j ] ) ), t = R[ 0 ][ 0 ] + R[ 1 ][ 1 ] + R[ 2 ][ 2 ];
	if ( t > 0 ) { const s = 2 * Math.sqrt( 1 + t ); return [ ( R[ 2 ][ 1 ] - R[ 1 ][ 2 ] ) / s, ( R[ 0 ][ 2 ] - R[ 2 ][ 0 ] ) / s, ( R[ 1 ][ 0 ] - R[ 0 ][ 1 ] ) / s, s / 4 ]; }
	const i = R[ 0 ][ 0 ] > R[ 1 ][ 1 ] && R[ 0 ][ 0 ] > R[ 2 ][ 2 ] ? 0 : R[ 1 ][ 1 ] > R[ 2 ][ 2 ] ? 1 : 2, j = ( i + 1 ) % 3, k = ( i + 2 ) % 3, s = 2 * Math.sqrt( Math.max( 1e-12, 1 + R[ i ][ i ] - R[ j ][ j ] - R[ k ][ k ] ) ), q: Turn = [ 0, 0, 0, ( R[ k ][ j ] - R[ j ][ k ] ) / s ];
	q[ i ] = s / 4; q[ j ] = ( R[ j ][ i ] + R[ i ][ j ] ) / s; q[ k ] = ( R[ k ][ i ] + R[ i ][ k ] ) / s;
	return q;

}

const FOLDED: Span = { open: 0, lift: 0, tip: 0, sweep: 0, twist: 0 }, DEG = Math.PI / 180;

/** The bones whose names are `name` and a number, on one side, from 1 on. */
export function numbered( s: Skeleton, name: string, side: number ): number[] {

	const all: number[] = [];
	for ( let k = 1; ; k ++ ) { const i = s.names.indexOf( `${ name }${ k }.${ side > 0 ? 'L' : 'R' }` ); if ( i < 0 ) return all; all.push( i ); }

}

/** How a wing's bones and its feathers are turned, and how far each has slid over the next, by the turn of the breast that it hangs on. */
function winged( s: Skeleton, { arm, quills, shut, wide }: Wing, { open, lift, tip, sweep, twist }: Span, side: number, on: Turn ) {

	const out = new Map<number, { turn: Turn; slide: Vec }>(), bones = arm.map( ( b ) => s.find( b, side ) ), feathers = quills.flatMap( ( q ) => numbered( s, q, side ) );
	const rest = ( i: number ) => { const d = sub( s.to[ i ], s.from[ i ] ); return Math.atan2( - d[ 2 ], Math.abs( d[ 0 ] ) ); }, sloped = after( on, turnAbout( [ 1, 0, 0 ], - shut.slope * DEG * ( 1 - open ) ) );
	const plane = ( hand: number ) => after( after( sloped, turnAbout( [ 0, 0, 1 ], side * ( ( 1 - open ) * - shut.roll * DEG + open * ( lift + hand * tip ) ) ) ), turnAbout( [ 1, 0, 0 ], - twist ) );
	const planes = [ plane( 0 ), plane( 0 ), plane( 1 ) ], put = ( i: number, k: number, folded: number, slide: Vec ) => out.set( i, { turn: after( planes[ k ], turnAbout( [ 0, 1, 0 ], side * ( ( folded * DEG - rest( i ) ) * ( 1 - open ) + ( wide ? wide[ k ] * DEG - rest( bones[ k ] ) : 0 ) * open + sweep ) ) ), slide } );
	bones.forEach( ( i, k ) => put( i, k, shut.arm[ k ], k ? [ 0, 0, 0 ] : turned( on, [ side * shut.out * ( 1 - open ), 0, 0 ] ) ) );
	feathers.forEach( ( i, q ) => { const k = Math.max( 0, bones.indexOf( s.parent[ i ] ) ), t = feathers.length > 1 ? q / ( feathers.length - 1 ) : 0; put( i, k, shut.quills[ 0 ] + ( shut.quills[ 1 ] - shut.quills[ 0 ] ) * t, turned( planes[ k ], [ 0, shut.stack * q * ( 1 - open ), 0 ] ) ); } );
	return out;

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
	curved( stance.shoulders, stance.neck, stance.head, build.neck.length ).forEach( ( b, i ) => given.set( s.find( build.neck[ i ] ), level( b ) ) );
	given.set( s.find( build.head ), level( stance.head ) );
	const heading = euler( 0, stance.shoulders.yaw );
	// (bones come after their parents: when a leg's first bone is reached, what it hangs on is placed)
	const leg = new Map<number, { leg: Leg; foot: Footing; side: number; which: number }>();
	build.legs.forEach( ( l, i ) => [ 1, - 1 ].forEach( ( side, k ) => { if ( stance.feet[ i * 2 + k ] ) leg.set( s.find( l.blade ?? l.upper, side ), { leg: l, foot: stance.feet[ i * 2 + k ], side, which: i * 2 + k } ); } ) );
	const wings = new Map( ( build.wings ?? [] ).flatMap( ( wing, pair ) => [ 1, - 1 ].map( ( side ) => [ s.find( wing.arm[ 0 ], side ), { wing, pair, side } ] as const ) ) ), slides = new Map<number, Vec>(), tail = build.fan && s.find( build.fan.on );
	for ( let i = 0; i < s.names.length; i ++ ) {

		const p = s.parent[ i ];
		from.push( p < 0 ? stance.at : add( from[ p ], turned( world[ p ], sub( s.from[ i ], s.from[ p ] ) ) ) );
		const spreads = wings.get( i );
		if ( spreads ) { const { wing, pair, side } = spreads, k = side > 0 ? 0 : 1; for ( const [ b, { turn, slide } ] of winged( s, wing, stance.wings?.[ pair * 2 + k ] ?? stance.wings?.[ k ] ?? FOLDED, side, world[ p ] ) ) { given.set( b, turn ); slides.set( b, slide ); } }
		const slide = slides.get( i );
		if ( slide ) { from[ i ] = add( from[ i ], slide ); slid.set( i, turned( back( world[ p ] ), slide ) ); }
		if ( i === tail && stance.tail ) {

			// (its feathers turn in the tail's own plane, away from its middle)
			const [ lift, turn, wide ] = stance.tail, on = after( world[ p ], euler( lift, turn ) );
			given.set( i, on );
			for ( const side of [ 1, - 1 ] ) for ( const q of numbered( s, build.fan!.quill, side ) ) { const d = sub( s.to[ q ], s.from[ q ] ); given.set( q, after( on, turnAbout( [ 0, 1, 0 ], - side * Math.atan2( Math.abs( d[ 0 ] ), - d[ 2 ] ) * ( wide - 1 ) ) ) ); }

		}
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
		const w = stance.own?.( i, p < 0 ? [ ...STILL ] as Turn : world[ p ] ) ?? given.get( i ) ?? ( p < 0 ? level( stance.hips ) : world[ p ] );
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

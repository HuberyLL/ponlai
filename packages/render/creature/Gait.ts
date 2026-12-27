// How a creature goes: from a course over the ground and a few numbers of its gait to how it holds
// itself at any moment.
//
// Every foot comes down where the body will be when it stands over it, and stays there until it is
// lifted; so nothing slides, on a bend and while it speeds up or slows down as on a straight line. What
// the trunk, the blades, the neck and the head do follows from the feet: each leg that bears weight
// carries its own corner up and to its side.
import type { Skeleton } from './Bones.ts';
import type { Bearing, Build, Footing, Stance } from './Stance.ts';
import { clamp, euler, mix, sub, turned, type Vec } from './Vec.ts';

/** A closed curve over a stride: [ share of the stride, value ] in rising order. */
export type Round = [ number, number ][];

/** What one pair of legs does over its stride, from the moment the foot comes down. Lengths in the kind's unit, angles in degrees. */
export interface Tread {
	/** when the left foot comes down and when the right one, in shares of the stride */
	falls: [ number, number ];
	/** the share of the stride a foot is down */
	down: number;
	/** how high the toes are lifted, and how early: 0.5 in the middle of the swing */
	lift: number;
	crest: number;
	/** the foot stands so far before where it rests under the body, and its track is so much narrower than at rest ( 0 to 1 ) */
	ahead: number;
	narrow: number;
	/** the pitch of the foot's long bone and of the toes, from rest, their upper end forward */
	slope: Round;
	toes: Round;
	/** the blade's swing to either side, and how far it is pushed up when the leg bears */
	blade?: number;
	push?: number;
	/** the trunk over these legs: its rise when one bears ( `beats`: once a stride where the pair lands together, else twice ), its lean over it, its turn after the foot that reaches, its tilt */
	rise: number;
	beats?: 1 | 2;
	sway: number;
	yaw: number;
	roll: number;
}

export interface Gait {
	/** how far the body goes in a stride */
	stride: number;
	/** strides a second */
	pace: number;
	hind: Tread;
	/** the pairs between them, of a beast with more than four legs */
	mid?: Tread;
	fore: Tread;
	/** the trunk is carried so much lower than at rest */
	low: number;
	/** the back's bend and stretch, once a stride: degrees, and when it is most bent */
	arch?: [ number, number ];
	/** the neck lowered and the nose lowered, from rest, degrees; how much of the body's rise the neck keeps from the head */
	neck: number;
	nose: number;
	steady: number;
	/** the head's own nod, twice a stride */
	nod: number;
	/** how what it trails is carried: turn at the root and bend over the rest, lifted, then to the left, degrees */
	trail?: [ number, number, number, number ];
}

/** A smooth closed curve through the points, never beyond them. */
export function around( points: Round ): ( s: number ) => number {

	const n = points.length, at = points.map( ( p ) => p[ 0 ] ), v = points.map( ( p ) => p[ 1 ] );
	const gap = at.map( ( a, i ) => i < n - 1 ? at[ i + 1 ] - a : at[ 0 ] + 1 - a ), rate = v.map( ( a, i ) => ( v[ ( i + 1 ) % n ] - a ) / gap[ i ] );
	const m = v.map( ( _, i ) => { const a = rate[ ( i + n - 1 ) % n ], b = rate[ i ]; return a * b <= 0 ? 0 : 2 * a * b / ( a + b ); } );
	return ( s ) => {

		let x = s - Math.floor( s );
		if ( x < at[ 0 ] ) x += 1;
		let i = n - 1;
		while ( at[ i ] > x ) i --;
		const j = ( i + 1 ) % n, h = gap[ i ], t = ( x - at[ i ] ) / h, u = 1 - t;
		return v[ i ] * ( 1 + 2 * t ) * u * u + m[ i ] * h * t * u * u + v[ j ] * ( 1 + 2 * u ) * t * t - m[ j ] * h * u * t * t;

	};

}

/** A course over the ground: the line it follows by the way gone, how far it has gone and how many strides it has made by a time. */
export interface Course {
	line: ( gone: number ) => { x: number; z: number; yaw: number };
	gone: ( t: number ) => number;
	strides: ( t: number ) => number;
}

/** Straight ahead at the gait's own pace. */
export const straight = ( g: Gait ): Course => ( { line: ( s ) => ( { x: 0, z: s, yaw: 0 } ), gone: ( t ) => t * g.pace * g.stride, strides: ( t ) => t * g.pace } );

const DEG = Math.PI / 180, TAU = 2 * Math.PI;

/** The way a foot travels from print to print: at rest at both ends, even between. */
const travel = ( u: number ) => { const q = 2 * u - 1; return ( u - ( q ** 5 + 1 ) / 10 ) / 0.8; };
/** The foot's height over its swing: 1 at `crest`. */
const hop = ( u: number, crest: number ) => { const a = 1.35, b = a * ( 1 - crest ) / crest; return ( u / crest ) ** a * ( ( 1 - u ) / ( 1 - crest ) ) ** b; };

export function gaitOf( s: Skeleton, build: Build, gait: Gait, course: Course ): ( t: number ) => Stance {

	const treads = build.legs.map( ( _, i, all ) => i === 0 ? gait.hind : i < all.length - 1 ? gait.mid ?? gait.fore : gait.fore ), hips = s.from[ s.find( build.trunk[ 0 ] ) ], ways = build.trunk.map( ( b ) => s.from[ s.find( b ) ][ 2 ] );
	const curves = treads.map( ( t ) => ( { slope: around( t.slope ), toes: around( t.toes ) } ) );
	const rest = build.legs.map( ( l ) => { const i = s.find( l.toes ); return { joint: s.from[ i ], tip: s.to[ i ] }; } );
	// where the pair's legs hang along the trunk
	const over = build.legs.map( ( l ) => s.from[ s.find( l.upper ) ][ 2 ] );
	const timeAt = ( strides: number, near: number ) => {

		let low = near - 4 / gait.pace, high = near + 4 / gait.pace;
		for ( let i = 0; i < 44; i ++ ) { const m = ( low + high ) / 2; if ( course.strides( m ) < strides ) low = m; else high = m; }
		return ( low + high ) / 2;

	};
	/** The print a foot makes in its `k`-th stride: where its toes end, and the way it heads. */
	const print = ( leg: number, side: number, k: number, t: number ) => {

		const g = treads[ leg ], when = timeAt( k + g.falls[ side > 0 ? 0 : 1 ] + g.down / 2, t ), home = rest[ leg ].tip, on = course.line( course.gone( when ) + home[ 2 ] + g.ahead );
		const x = home[ 0 ] * ( 1 - g.narrow ) * side;
		return { tip: [ on.x + Math.cos( on.yaw ) * x, home[ 1 ], on.z - Math.sin( on.yaw ) * x ] as Vec, yaw: on.yaw };

	};
	return ( t ) => {

		const strides = course.strides( t ), gone = course.gone( t ), feet: Footing[] = [];
		// what the legs of a pair do to the trunk over them
		const corner = build.legs.map( () => ( { rise: 0, sway: 0, yaw: 0, roll: 0 } ) );
		build.legs.forEach( ( _, l ) => [ 1, - 1 ].forEach( ( side ) => {

			const g = treads[ l ], phase = strides - g.falls[ side > 0 ? 0 : 1 ], k = Math.floor( phase ), p = phase - k, c = curves[ l ], slope = c.slope( p ) * DEG, toes = c.toes( p ) * DEG;
			const here = print( l, side, k, t );
			let tip = here.tip, yaw = here.yaw;
			if ( p > g.down ) {

				const next = print( l, side, k + 1, t ), u = ( p - g.down ) / ( 1 - g.down ), w = travel( u );
				yaw = mix( here.yaw, next.yaw, w );
				tip = [ mix( here.tip[ 0 ], next.tip[ 0 ], w ), mix( here.tip[ 1 ], next.tip[ 1 ], w ) + g.lift * hop( clamp( u, 0, 1 ), g.crest ), mix( here.tip[ 2 ], next.tip[ 2 ], w ) ];
				// (toes held up: then the pad is the lowest, and is what the height counts from)
				const long = rest[ l ].tip[ 2 ] - rest[ l ].joint[ 2 ];
				if ( toes < 0 ) tip[ 1 ] += - Math.sin( toes ) * long;

			}
			const way = euler( 0, yaw ), pitched = turned( way, turned( euler( toes ), sub( rest[ l ].tip, rest[ l ].joint ) ) ), at = sub( tip, pitched );
			const on = course.line( gone + over[ l ] ), fore = ( at[ 0 ] - on.x ) * Math.sin( on.yaw ) + ( at[ 2 ] - on.z ) * Math.cos( on.yaw ), reach = ( fore - ( rest[ l ].joint[ 2 ] - over[ l ] ) - g.ahead ) / ( 0.5 * gait.stride * g.down ), bearing = p < g.down ? Math.sin( Math.PI * p / g.down ) ** 2 : 0;
			feet.push( { at, yaw, slope, toes, blade: ( g.blade ?? 0 ) * DEG * clamp( reach, - 1.4, 1.4 ), lift: ( g.push ?? 0 ) * ( bearing - g.down / 2 ) } );
			const mid = TAU * ( p - g.down / 2 ), q = corner[ l ];
			q.rise += 0.5 * g.rise * ( Math.cos( mid ) + ( g.beats === 1 ? 0 : Math.cos( 2 * mid ) ) );
			q.sway += 0.5 * g.sway * side * Math.cos( mid );
			q.roll += 0.5 * g.roll * DEG * side * Math.cos( mid );
			q.yaw -= 0.5 * g.yaw * DEG * side * Math.cos( TAU * p );

		} ) );
		const [ h, f ] = [ corner[ 0 ], corner[ corner.length - 1 ] ], long = over[ over.length - 1 ] - over[ 0 ];
		const at = course.line( gone + hips[ 2 ] ), ahead = course.line( gone + ways[ ways.length - 1 ] ), tilt = - Math.atan2( f.rise - h.rise, long );
		const bend = gait.arch ? gait.arch[ 0 ] * DEG * Math.cos( TAU * ( strides - gait.arch[ 1 ] ) ) : 0;
		// (the hips' joint lies behind the hind legs' own middle: a tilt about that middle moves it)
		const drop = Math.sin( tilt ) * ( over[ 0 ] - hips[ 2 ] );
		const shoulders: Bearing = { pitch: tilt + bend, yaw: ahead.yaw + f.yaw, roll: f.roll }, neckLong = Math.hypot( ...sub( s.from[ s.find( build.head ) ], s.from[ s.find( build.neck[ 0 ] ) ] ) );
		const nose = course.line( gone + ways[ ways.length - 1 ] + 1.5 * neckLong ).yaw, keep = gait.steady * f.rise / ( 0.8 * neckLong );
		return {
			at: [ at.x + Math.cos( at.yaw ) * h.sway, hips[ 1 ] - gait.low + h.rise + drop, at.z - Math.sin( at.yaw ) * h.sway ],
			hips: { pitch: tilt - bend, yaw: at.yaw + h.yaw, roll: h.roll }, shoulders,
			neck: { pitch: gait.neck * DEG + keep, yaw: mix( ahead.yaw, nose, 0.6 ) + 0.15 * f.yaw, roll: 0.3 * f.roll },
			head: { pitch: gait.nose * DEG + gait.nod * DEG * Math.cos( 2 * TAU * ( strides - gait.fore.falls[ 0 ] - 0.12 ) ), yaw: nose, roll: 0 },
			feet,
		};

	};

}

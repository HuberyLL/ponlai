// The legs of one that flies: they trail behind it in the air, reach for the ground as it comes down, and stand.
//
// Its thighs are in its body, so a leg is two bones and a foot: from the knee back to the heel, which is what looks like a
// knee turned round, and on to the toes. Of one whose legs hang under it anyway, all of it is the same but smaller.
import type { BodyHead, Bones } from './Body.ts';
import type { GroundAt } from './FourLegs.ts';
import { about, add, after, angle, back, clamp, cross, dot, ease, facing, laid, mix, size, slerp, STILL, sub, times, turned, unit, type Turn, type Vec } from './turns.ts';

/** `flat`: how its foot is turned from how it trails when it stands; `sole`: how high the foot's joint is then */
export interface BirdLeg { bones: [ number, number, number ]; tip: Vec; flat: Turn; sole: number }

const LEFT: Vec = [ 1, 0, 0 ], AHEAD: Vec = [ 0, 0, 1 ];

interface Leg extends BirdLeg {
	upper: number;
	lower: number;
	ways: [ Vec, Vec ];
	/** which way its heel is out of the line from knee to foot */
	bends: number;
	/** how far up in front it may turn before it is taken to have come from behind ( rad ) */
	most: number;
	/** where the foot stands from the middle of the body, level */
	under: Vec;
}

/** How one stands: over which place, heading where, and each foot's joint. */
export interface Stance { x: number; z: number; yaw: number; feet: Vec[] }

export class BirdLegs {

	/** how its body is pitched as it stands ( rad ), and how far its legs are drawn out then ( 1: straight ) */
	readonly pitch: number;
	readonly easy: number;
	/** the length of a leg ( m ) */
	readonly long: number;
	private readonly legs: Leg[];
	private readonly knees: Vec[];

	/** `middle`: what of its body its place is told by. */
	constructor( body: BodyHead & { legs: BirdLeg[]; neck: number[]; wings: { long: number }[] }, middle: Vec ) {

		const { at: p } = body, trails = body.legs.some( ( { bones: [ a, , c ] } ) => p[ c ][ 2 ] - p[ a ][ 2 ] < - Math.abs( p[ c ][ 1 ] - p[ a ][ 1 ] ) );
		this.long = body.legs.reduce( ( s, { bones: [ a, b, c ] } ) => s + size( sub( p[ b ], p[ a ] ) ) + size( sub( p[ c ], p[ b ] ) ), 0 ) / body.legs.length;
		// (one with a long neck stands more level, or its head would be behind its feet; and one on short legs, or its wings would be in the ground)
		const pitch = this.pitch = trails ? Math.min( body.neck.length > 5 ? 0.36 : 0.48, 1.6 * this.long / body.wings[ 0 ].long ) : 0, stands = facing( 0, pitch );
		this.knees = body.legs.map( ( { bones: [ a ] } ) => sub( p[ a ], middle ) );
		this.legs = body.legs.map( ( l ): Leg => {

			const [ a, b, c ] = l.bones, u = sub( p[ b ], p[ a ] ), v = sub( p[ c ], p[ b ] ), way = unit( sub( p[ c ], p[ a ] ) ), knee = turned( stands, sub( p[ a ], middle ) ), foot = turned( stands, sub( p[ c ], middle ) );
			return { ...l, upper: size( u ), lower: size( v ), ways: [ unit( u ), unit( v ) ], most: trails ? 0.5 * Math.PI : Math.PI, bends: trails || dot( u, cross( LEFT, way ) ) > 0 ? 1 : - 1,
				under: trails ? [ knee[ 0 ], 0, 0.55 * knee[ 2 ] ] : [ foot[ 0 ], 0, foot[ 2 ] ] };

		} );
		this.easy = trails ? 0.86 : 0.96;

	}

	/** Where its feet go when it stands at a place. */
	stance( x: number, z: number, yaw: number, ground: GroundAt ): Stance {

		const q = facing( yaw );
		return { x, z, yaw, feet: this.legs.map( ( { under, sole } ) => { const o = turned( q, under ), fx = x + o[ 0 ], fz = z + o[ 2 ]; return [ fx, ground( fx, fz ) + sole, fz ]; } ) };

	}

	/** Where the middle of its body is over its feet, its legs drawn out so far. */
	over( { x, z, yaw, feet }: Stance, out: number, pitch = this.pitch ): Vec {

		const q = facing( yaw, pitch );
		let y = Infinity;
		this.legs.forEach( ( { upper, lower }, l ) => {

			const k = turned( q, this.knees[ l ] ), aside = Math.hypot( x + k[ 0 ] - feet[ l ][ 0 ], z + k[ 2 ] - feet[ l ][ 2 ] ), long = out * ( upper + lower );
			y = Math.min( y, feet[ l ][ 1 ] + Math.sqrt( Math.max( long * long - aside * aside, 0.04 * long * long ) ) - k[ 1 ] );

		} );
		return [ x, y, z ];

	}

	/** `grips`: how far a leg has come from trailing ( 0 ) to standing ( 1 ); `trails`: how a bone of it is turned in the air; `struck`: how far one on that side is put out before the body: a half drawn up under it, 1 struck out. */
	lay( bones: Bones, root: Vec, trunk: Turn, stance: Stance | null, grips: ( leg: number ) => number, trails: ( leg: number, bone: number ) => Turn, struck: ( side: number ) => number = () => 0 ): void {

		const { rest } = bones, left = turned( trunk, LEFT );
		this.legs.forEach( ( { bones: ids, upper: a, lower: b, ways, bends, flat, most }, l ) => {

			const free = ids.map( ( _, j ) => trails( l, j ) ), w = stance ? grips( l ) : 0, out = clamp( struck( Math.abs( this.knees[ l ][ 0 ] ) < 0.02 * this.long ? 0 : Math.sign( this.knees[ l ][ 0 ] ) ), 0, 1.15 );
			// (its foot at a place from its knee, and turned so)
			const reach = ( to: Vec, foot: Turn ): Turn[] => {

				const d = drawn( size( to ), Math.abs( a - b ) + 0.12 * Math.min( a, b ), a + b ), way = unit( to ), x = ( a * a - b * b + d * d ) / ( 2 * d ), h = Math.sqrt( Math.max( a * a - x * x, 0 ) ), heel = add( times( way, x ), unit( cross( left, way ) ), bends * h );
				const side = unit( sub( left, times( way, dot( left, way ) ) ) );
				return [ laid( ways[ 0 ], LEFT, unit( heel ), side ), laid( ways[ 1 ], LEFT, unit( sub( times( way, d ), heel ) ), side ), foot ];

			};
			let pose = free;
			if ( w > 1e-4 && stance ) {

				const set = reach( sub( stance.feet[ l ], add( root, turned( trunk, sub( rest[ ids[ 0 ] ], rest[ 0 ] ) ) ) ), after( facing( stance.yaw ), flat ) );
				pose = w > 0.9999 ? set : set.map( ( q, j ) => after( free[ j ], down( after( back( free[ j ] ), q ), w, most ) ) );

			}
			if ( out > 1e-4 ) {

				// (drawn up it is folded under the breast; struck out it is almost straight before it, the sole ahead)
				const k = ease( 0, 0.5, out ), far = ease( 0.45, 1, out ), tilt = mix( 0.3, 1.2, far ), set = reach( turned( trunk, times( [ 0, - Math.cos( tilt ), Math.sin( tilt ) ], mix( 0.52, 0.95, far ) * ( a + b ) ) ), after( trunk, after( about( LEFT, - mix( 0.15, 1.15, far ) ), flat ) ) ), from = pose;
				pose = set.map( ( q, j ) => k > 0.9999 ? q : w > 0.5 ? slerp( from[ j ], q, k ) : after( from[ j ], down( after( back( from[ j ] ), q ), k, most ) ) );

			}
			ids.forEach( ( id, j ) => bones.point( id, pose[ j ] ) );

		} );

	}

}

/** From one stance to the next: a foot at a time, or all of them at once, with a leap. */
export class Hop {

	since = 0;
	readonly lasts: number;
	private readonly from: Stance;
	private readonly to: Stance;
	private readonly high: number;
	private readonly leaps: boolean;

	/** `high`: how far up a foot is lifted ( m ) */
	constructor( from: Stance, to: Stance, lasts: number, high: number, leaps: boolean ) { this.from = from; this.to = to; this.lasts = lasts; this.high = high; this.leaps = leaps; }
	step( dt: number ): Stance {

		this.since += dt;
		const { from, to, high, leaps } = this, u = clamp( this.since / this.lasts, 0, 1 ), n = from.feet.length, e = ease( 0, 1, u );
		return { x: mix( from.x, to.x, e ), z: mix( from.z, to.z, e ), yaw: from.yaw + angle( to.yaw - from.yaw ) * e, feet: from.feet.map( ( p, i ) => {

			const a = leaps || n === 1 ? 0.12 : 0.45 * i / ( n - 1 ), v = clamp( ( u - a ) / ( leaps || n === 1 ? 0.76 : 0.55 ), 0, 1 ), k = ease( 0, 1, v );
			return [ mix( p[ 0 ], to.feet[ i ][ 0 ], k ), mix( p[ 1 ], to.feet[ i ][ 1 ], k ) + high * 4 * v * ( 1 - v ), mix( p[ 2 ], to.feet[ i ][ 2 ], k ) ];

		} ) };

	}
	get done(): boolean { return this.since >= this.lasts; }

}

/** How far a leg reaches for what is so far away: never quite straight, and it comes to that slowly, or its heel would snap. */
function drawn( far: number, least: number, long: number ): number { const from = 0.94 * long, room = 0.05 * long; return far < from ? Math.max( far, least ) : from + room * ( 1 - Math.exp( ( from - far ) / room ) ); }

/** A part of a turn that goes through more than a half round, always down and ahead and never over its back. */
function down( r: Turn, part: number, most: number ): Turn {

	let a = 2 * Math.atan2( r[ 0 ], r[ 3 ] );
	while ( a > most ) a -= 2 * Math.PI;
	while ( a <= most - 2 * Math.PI ) a += 2 * Math.PI;
	return after( slerp( STILL, after( r, about( LEFT, - a ) ), part ), about( LEFT, a * part ) );

}

/** The way down to a place: from the way it has in the air to the one it touches the ground with, as even as can be. */
export class Descent {

	readonly seconds: number;
	private readonly k: Vec[];

	constructor( from: { at: Vec; v: Vec; a: Vec }, to: { at: Vec; v: Vec }, seconds: number ) {

		const T = this.seconds = seconds, d = [ 0, 1, 2 ].map( ( i ) => {

			const p = from.at[ i ], v = from.v[ i ] * T, a = from.a[ i ] * T * T, s = to.at[ i ] - p - v - a / 2, u = to.v[ i ] * T - v - a, w = - a;
			return [ p, v, a / 2, 10 * s - 4 * u + w / 2, - 15 * s + 7 * u - w, 6 * s - 3 * u + w / 2 ];

		} );
		this.k = [ 0, 1, 2, 3, 4, 5 ].map( ( n ) => [ d[ 0 ][ n ], d[ 1 ][ n ], d[ 2 ][ n ] ] );

	}
	at( t: number ): { at: Vec; v: Vec; a: Vec } {

		const { k, seconds: T } = this, u = clamp( t / T, 0, 1 ), sum = ( f: ( n: number ) => number ) => k.reduce( ( s, c, n ) => add( s, c, f( n ) ), [ 0, 0, 0 ] as Vec );
		return { at: sum( ( n ) => u ** n ), v: times( sum( ( n ) => n ? n * u ** ( n - 1 ) : 0 ), 1 / T ), a: times( sum( ( n ) => n > 1 ? n * ( n - 1 ) * u ** ( n - 2 ) : 0 ), 1 / T / T ) };

	}

}

/** The way ahead of one that heads somewhere. */
export const ahead = ( yaw: number, rises = 0 ): Vec => turned( facing( yaw, rises ), AHEAD );

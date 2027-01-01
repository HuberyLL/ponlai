// Those that are about, to one that goes or flies among them: where each is and how much room it takes up, and whether a way that one
// could take runs into any of them.
//
// Who goes on the ground lies along the way it looks, far longer than broad, and so do those it meets: each is told as a few rounds one
// behind the other. Both go on meanwhile, so what counts is not how near they are but whether they would touch, and how soon: the one that
// chooses its way comes round to it as it is able to, faster or slower, and the others go on as they do.
import type { Means } from './Goer.ts';
import { angle, clamp, type Vec } from './turns.ts';

/** A round of the ground that a body is over, from its place: how far ahead along the way it looks, how far off to its left, how large ( m ). */
export interface Round { ahead: number; aside: number; r: number }
/** How one lies on the ground, wings, tails and all, as it is just now: a few rounds one behind the other. */
export type Lies = readonly Round[];

/** Another that is about: where its middle is, how much room it takes up all round in the air, and how far up and down ( m ); how it lies on the ground, and how far from its middle that reaches, which way it looks ( rad ) and how fast it goes ( m/s ). */
export interface Passer { x: number; y: number; z: number; room: number; tall: number; lies: Lies; reach: number; heading: number; speed: number }

interface Placed { x: number; z: number; heading: number; speed: number }

/** the times at which it is looked at whether they touch ( s ), and how far off one passes another ( m ) */
const WHEN = [ 0.25, 0.6, 1, 1.5, 2.1, 2.8, 3.6 ], SOON = 4, GAP = 0.5;
/** how far from the middle of a round of one's body its flesh is struck, of the round: a round is as broad as what stands out of it; and how much farther off a part of it counts for each metre that it is from its middle */
const INTO = 0.8, TRUNK = 0.6;
/** the most rounds that a body is told by */
const MOST = 5;
const G = 9.81;

// ( how far off to its left each part of its length begins and ends: every animal asks at every step )
const from = new Float64Array( MOST ), to = new Float64Array( MOST );
/** How one lies whose joints are `at`; `flesh`: how thick it is about them ( m ). */
export function lying( at: readonly Readonly<Vec>[], { x, z, heading }: { x: number; z: number; heading: number }, flesh: number ): Lies {

	const s = Math.sin( heading ), c = Math.cos( heading );
	let low = Infinity, high = - Infinity;
	for ( const p of at ) { const ahead = ( p[ 0 ] - x ) * s + ( p[ 2 ] - z ) * c; if ( ahead < low ) low = ahead; if ( ahead > high ) high = ahead; }
	const long = high - low, n = Math.min( MOST, Math.max( 1, Math.ceil( long / ( 3 * flesh ) ) ) ), each = Math.max( long / n, 1e-6 ), lies: Round[] = [];
	from.fill( Infinity );
	to.fill( - Infinity );
	for ( const p of at ) {

		const k = Math.min( n - 1, Math.floor( ( ( p[ 0 ] - x ) * s + ( p[ 2 ] - z ) * c - low ) / each ) ), aside = ( p[ 0 ] - x ) * c - ( p[ 2 ] - z ) * s;
		if ( aside < from[ k ] ) from[ k ] = aside;
		if ( aside > to[ k ] ) to[ k ] = aside;

	}
	for ( let k = 0; k < n; k ++ ) if ( from[ k ] <= to[ k ] ) lies.push( { ahead: low + ( k + 0.5 ) * each, aside: ( from[ k ] + to[ k ] ) / 2, r: Math.max( ( to[ k ] - from[ k ] ) / 2 + flesh, each / 2 ) } );
	return lies;

}
/** The one of them that is nearest to a place, and no farther from it than `far` ( m ). */
export function nearest( others: readonly Passer[], [ x, y, z ]: Readonly<Vec>, far: number ): Passer | null {

	let who: Passer | null = null, least = far * far;
	for ( const o of others ) { const d = ( o.x - x ) ** 2 + ( o.y - y ) ** 2 + ( o.z - z ) ** 2; if ( d < least ) { least = d; who = o; } }
	return who;

}
/** Where a blow from a place finds one: not in the middle of a long body but on the side of it that is turned there, as high as its middle; and on its trunk rather than its tail, however long that is. One in the air is told by its middle: about that there is but wing. */
export function struckAt( { x, y, z, lies, heading }: Passer, from: Readonly<Vec>, aloft: boolean ): Vec {

	if ( aloft ) return [ x, y, z ];
	const s = Math.sin( heading ), c = Math.cos( heading ), at: Vec = [ 0, y, 0 ];
	const parts = lies.map( ( { ahead, aside, r } ) => {

		const px = x + ahead * s + aside * c, pz = z + ahead * c - aside * s, dx = from[ 0 ] - px, dz = from[ 2 ] - pz, far = Math.hypot( dx, dz ), to = Math.min( INTO * r / Math.max( far, 1e-3 ), 1 );
		return { r, costs: far - r + TRUNK * Math.abs( ahead ), x: px + dx * to, z: pz + dz * to };

	} ), least = Math.min( ...parts.map( ( { costs } ) => costs ) );
	// ( where two parts of it are as near it is between them, so that it never leaps from one to the other )
	let all = 0;
	for ( const p of parts ) { const w = Math.exp( - 3 * ( p.costs - least ) / p.r ); all += w; at[ 0 ] += w * p.x; at[ 2 ] += w * p.z; }
	return [ at[ 0 ] / all, y, at[ 2 ] / all ];

}
/** Whom one keeps its eyes on: the nearest to it, and then that one for as long as it is in sight. */
export class Stares {

	private seen: Vec | null = null;
	/** Where they are; null: nobody is there, or it does not `mind` them. */
	at( from: Vec, others: readonly Passer[], sight: number, minds: boolean ): Vec | null {

		const who = minds ? nearest( others, this.seen ?? from, sight ) : null, there: Vec | null = who && [ who.x, who.y, who.z ];
		return this.seen = there && Math.hypot( there[ 0 ] - from[ 0 ], there[ 1 ] - from[ 1 ], there[ 2 ] - from[ 2 ] ) < 1.3 * sight ? there : null;

	}

}
/** How far from its middle one reaches that lies so. */
export const reachOf = ( lies: Lies ): number => Math.max( ...lies.map( ( { ahead, aside, r } ) => Math.hypot( ahead, aside ) + r ) );

export class Passers {

	private readonly at: Placed;
	private readonly means: Means;
	private readonly own: Lies;
	/** the rounds of the others: where, how large, and how each goes on ( m/s ) */
	private readonly others: { x: number; z: number; r: number; vx: number; vz: number }[];

	/** `most`: the fastest that it may go meanwhile ( m/s ) */
	constructor( at: Placed, lies: Lies, means: Means, most: number, others: readonly Passer[] ) {

		this.at = at;
		this.means = means;
		this.own = lies;
		const own = reachOf( lies ) + GAP + SOON * Math.max( most, at.speed );
		// ( there may be hundreds of them, and most are far off )
		this.others = others.filter( ( { x, z, reach, speed } ) => { const far = own + reach + SOON * speed, dx = x - at.x, dz = z - at.z; return dx * dx + dz * dz < far * far; } ).flatMap( ( { x, z, lies, heading, speed } ) => {

			const s = Math.sin( heading ), c = Math.cos( heading );
			return lies.map( ( { ahead, aside, r } ) => ( { x: x + s * ahead + c * aside, z: z + c * ahead - s * aside, r, vx: s * speed, vz: c * speed } ) );

		} );

	}
	get none(): boolean { return this.others.length === 0; }

	/** How much it would run into others if it turned to that way and that speed: 0 not within the time it looks ahead; the sooner and the deeper the more. */
	meets( heading: number, speed: number ): number {

		const { at, means, own, others } = this;
		let { x, z, heading: way, speed: goes } = at, was = 0, sum = 0;
		for ( const t of WHEN ) {

			// ( it turns as fast as its speed lets it )
			const dt = t - was, turns = Math.min( means.turns, means.bends * G / Math.max( goes, 0.1 ) ), from = way;
			way += clamp( angle( heading - way ), - turns * dt, turns * dt );
			goes += clamp( speed - goes, - means.brakes * G * dt, means.starts * G * dt );
			const mid = from + angle( way - from ) / 2, s = Math.sin( way ), c = Math.cos( way );
			x += Math.sin( mid ) * goes * dt;
			z += Math.cos( mid ) * goes * dt;
			was = t;
			let deep = 0;
			for ( const o of others ) {

				const ox = o.x + o.vx * t - x, oz = o.z + o.vz * t - z;
				for ( const { ahead, aside, r } of own ) { const room = o.r + r + GAP, d = ( ox - s * ahead - c * aside ) ** 2 + ( oz - c * ahead + s * aside ) ** 2; if ( d < room * room ) deep = Math.max( deep, 1.3 - Math.sqrt( d ) / room ); }

			}
			sum += deep * ( 1 - t / SOON );

		}
		return sum;

	}
	/** Whether it could stand at a place whichever way it looked, and touch nobody. */
	free( x: number, z: number ): boolean { const own = reachOf( this.own ); return this.others.every( ( o ) => Math.hypot( o.x - x, o.z - z ) > o.r + own + GAP ); }

}

import { OUT, SOFT, type Fit } from './Fit.ts';
import { smooth, type Ground } from './Feet.ts';
import { byUp, fromUp, outOf, overGround, reachOf, sideOf, type Load, type Lying } from './Load.ts';
import { Passing } from './Inertia.ts';
import { seenFrom, turn } from './quat.ts';
import type { Space } from './Space.ts';
import { PARTS, PERSON, gapFrom, middleOf, pastPart, placeOn, ringAt, ringReach, type Volume } from './Volume.ts';

// What of a body touches what: as the captured person's does, whatever the figure's proportions.
//
// A person is never in himself, nor in the ground; a figure that takes over the turns of his joints is. So what a
// pose says is read twice: how each joint is turned, and how far each part of the body is from the others and from the
// ground. That is read off the captured person, thickness and all, and asked of the figure (Fit.ts):
//
// - no two parts come nearer than the captured ones do, or, where those are well apart, than `CLEAR`, but that flesh that
//   lies on flesh gives way (`GIVES`); and the one is on the side of the other that the captured one is on, however deep in
//   it the pose has it: so what passes by another part goes round it as the captured one does, and never comes out on its
//   other side;
// - a hand that is at the face is at the same place of the figure's own, two hands that have hold of one thing are as
//   far from each other, a hand that lies on the body lies on it, on the captured side of it, and what is on the ground
//   is on it;
// - each part is on the side of the thing it holds, or that lies there, that the captured one is furthest out by, and an
//   arm on the side its hand is at (`clear`). When that becomes another, the part goes round the thing to it, never through;
//   and round what lies on the ground over it, never under.
//
// The second is a matter of degree (`Near`): it comes on from further off than a touch, and what is asked for goes from
// the place the pose has a part at to the one it is to have as it does. So the way there is the captured one's too, a
// little longer or shorter all along, and nothing jumps at its end.
//
// What is to be is read from the pose that is given, and never from what the fit makes of it: that would answer to itself,
// and a body could stay as it once came to be, however bad.
//
// The library's build asks the same of the body all its motions are kept on, when it gives that a performer's movement
// (tools/motion/standard.mjs): he is the captured person then, with his own thickness.

/** legs: parts that are further apart than this in the capture may come as near as this; and those that lie on each other as a
 * matter of course give way by so much, as flesh does: a leg that had to go round the other at each step would jerk */
const CLEAR = 0.02, GIVES = 0.015;
/** how much it matters to be at each other as the captured parts are, against what a joint's turn costs (Fit.ts), and the
 * degree from which it does in full */
const AT = 60, FULL = 0.1;
/** how near (legs) a part comes to what is held or lies there, and how deep in it a hand is that has hold of it */
const BESIDE = 0.008, HOLDS = 0.012;
/** how deep in each other the captured parts may count to be (legs), a mean person's thickness being but a mean one's */
const DEEP = 0.015;
/** how near (legs) two parts are for one to be at the other all the way, and from how near on it begins to be; two hands
 * by their palms' middles */
interface Near { whole: number; from: number }
const FACE: Near = { whole: 0.04, from: 0.24 }, BODY: Near = { whole: 0.02, from: 0.14 }, HANDS: Near = { whole: 0.2, from: 0.5 }, GROUND: Near = { whole: 0.01, from: 0.12 };
/** seconds before or after in which a hand is at a thing too that it is at: what it only goes past, however near, it is not at */
const RESTS = 0.3;
/** of all that a hand is at only what it is nearest to counts: how much further off (legs) something else counts for a
 * third as much */
const NEXT = 0.015;

/** how much alike (a cosine) the way out of a part and the captured side of it are, for that way to be taken; how deep
 * (legs) one is in it for the captured side to be all that counts; and how near the captured one is to it for that side to count at
 * all where this one is hardly in it */
const ALIKE = 0.6, PASSES = 0.1;
export const INTO = 0.05;
/** by how much further out of a thing (legs) the captured part is on another side of it than the one the figure's is to be
 * on, for that to be the other one; and by how much in one step (rad) it is another, to which it then goes round it */
export const STAYS = 0.1, ANOTHER = 0.35;

const degree = ( far: number, { whole, from }: Near ): number => far < from ? 1 - smooth( ( far - whole ) / ( from - whole ) ) : 0;

/** the parts, by their names in Volume.ts `PARTS` */
const PELVIS = 0, WAIST = 1, CHEST = 2, NECK = 3, HEAD = 4, LEFT = 5, RIGHT = 11, UPPER = 0, FORE = 1, HAND = 2, THIGH = 3, SHIN = 4, FOOT = 5;
/** where a part is looked at: which of its rings; a hand at its palm, its knuckles and the tips of its fingers */
const stations: { part: number; ring: number }[] = [];
const station = ( part: number, ring: number ): number => {

	const i = stations.findIndex( ( s ) => s.part === part && s.ring === ring );
	return i >= 0 ? i : stations.push( { part, ring } ) - 1;

};
const PALM = 1, KNUCKLES = 3, TIPS = 5, HELD = [ PALM, KNUCKLES, TIPS ] as const;

/** A station and the part it is kept out of. `near`: how near (legs) it may come to that however far off the captured one is. `hand`: the hand (0 the left)
 * that may lie on that part, and which of the things it may be at that is. */
interface Pair { a: number; b: number; near: number; hand: number; group: number }
const GROUPS = 4, TO_FACE = GROUPS * 2, TO_HAND = TO_FACE + 2, NEARS = TO_HAND + 1;
const PAIRS: readonly Pair[] = [ LEFT, RIGHT ].flatMap( ( own, hand ) => {

	const other = LEFT + RIGHT - own, out: Pair[] = [], pairs = ( part: number, rings: readonly number[], bs: readonly number[], near = CLEAR, group = - 1 ) => {

		for ( const ring of rings ) for ( const b of bs ) out.push( { a: station( part, ring ), b, near, hand: group < 0 ? - 1 : hand, group: hand * GROUPS + group } );

	};
	pairs( own + HAND, HELD, [ PELVIS, WAIST, CHEST ], CLEAR, 0 );
	pairs( own + HAND, HELD, [ own + THIGH, own + SHIN ], CLEAR, 1 );
	pairs( own + HAND, HELD, [ other + THIGH, other + SHIN ], CLEAR, 2 );
	pairs( own + HAND, HELD, [ other + UPPER, other + FORE ], CLEAR, 3 );
	pairs( own + HAND, HELD, [ NECK, HEAD, other + HAND, own + FOOT, other + FOOT ] );
	pairs( own + FORE, [ 1, 3, 5 ], [ PELVIS, WAIST, CHEST, NECK, HEAD, own + THIGH, other + THIGH, own + SHIN, other + SHIN, other + UPPER, other + FORE, other + HAND ] );
	// (an upper arm hangs against the trunk, and is on it, not in it)
	pairs( own + UPPER, [ 3, 5 ], [ WAIST, CHEST ], 0 );
	pairs( own + THIGH, [ 2, 3, 4, 5 ], [ WAIST, CHEST ], - GIVES );
	// (where the thighs begin they are never apart)
	pairs( own + THIGH, [ 3, 4, 5 ], [ other + THIGH ], - GIVES );
	pairs( own + THIGH, [ 2, 3, 4, 5 ], [ other + SHIN, other + FOOT ], - GIVES );
	pairs( own + SHIN, [ 1, 3, 5 ], [ PELVIS, WAIST, CHEST ] );
	// (crossed, they are as thin as one of these is from the next: between two of them it would be seen by neither)
	pairs( own + SHIN, [ 1, 2, 3, 4, 5 ], [ other + THIGH, other + SHIN, other + FOOT ], - GIVES );
	pairs( own + FOOT, [ 1, 4 ], [ PELVIS ] );
	// (from the heel on: where feet lie on each other it is the first to)
	pairs( own + FOOT, [ 0, 1, 3, 4 ], [ other + THIGH, other + SHIN, other + FOOT ], - GIVES );
	return out;

} );
/** what is behind that which is carried before the body */
const TRUNK: ReadonlySet<number> = new Set( [ PELVIS, WAIST, CHEST, LEFT + THIGH, RIGHT + THIGH ] );
/** what of each hand is at the face as the captured one's is */
const AT_FACE = [ LEFT, RIGHT ].map( ( s ) => [ PALM, TIPS ].map( ( ring ) => station( s + HAND, ring ) ) );
/** what may lie on the ground */
const LOW: readonly number[] = [
	...[ 0, 1, 2, 4 ].map( ( r ) => station( PELVIS, r ) ), ...[ 1, 4 ].flatMap( ( r ) => [ station( WAIST, r ), station( CHEST, r ) ] ), ...[ 1, 3 ].map( ( r ) => station( HEAD, r ) ),
	...[ LEFT, RIGHT ].flatMap( ( s ) => ( [ [ UPPER, 3 ], [ UPPER, 5 ], [ FORE, 3 ], [ FORE, 5 ], [ HAND, PALM ], [ HAND, KNUCKLES ], [ HAND, TIPS ], [ THIGH, 1 ], [ THIGH, 3 ], [ THIGH, 5 ], [ SHIN, 0 ], [ SHIN, 2 ], [ SHIN, 4 ], [ SHIN, 5 ] ] as const ).map( ( [ p, r ] ) => station( s + p, r ) ) ),
];
const STATIONS: readonly { part: number; ring: number }[] = stations;
/** which hand a station is of (-1: none) */
const HAND_OF = STATIONS.map( ( { part } ) => part === LEFT + HAND ? 0 : part === RIGHT + HAND ? 1 : - 1 );
/** and which one's arm */
const ARM_OF = STATIONS.map( ( { part } ) => part >= LEFT + UPPER && part <= LEFT + HAND ? 0 : part >= RIGHT + UPPER && part <= RIGHT + HAND ? 1 : - 1 );
/** the first and the last station of each part (none: it is looked at nowhere) */
const ENDS: readonly ( readonly number[] )[] = PARTS.map( ( _, part ) => {

	const own = STATIONS.map( ( _, i ) => i ).filter( ( i ) => STATIONS[ i ].part === part ).sort( ( a, b ) => STATIONS[ a ].ring - STATIONS[ b ].ring );
	return own.length ? [ own[ 0 ], own[ own.length - 1 ] ] : own;

} );

/** what of a body is kept out of another one, its arms and what it kicks with, and out of what of that; how far (legs) one of its parts reaches from its joint at the
 * most, and what is about it */
const LIMBS = STATIONS.map( ( _, i ) => i ).filter( ( i ) => ARM_OF[ i ] >= 0 || [ LEFT + SHIN, RIGHT + SHIN, LEFT + FOOT, RIGHT + FOOT ].includes( STATIONS[ i ].part ) ), OTHERS = [ PELVIS, WAIST, CHEST, NECK, HEAD, LEFT + UPPER, LEFT + FORE, RIGHT + UPPER, RIGHT + FORE, LEFT + THIGH, RIGHT + THIGH ], REACH = 0.7;

/** Another body beside this one: where that stands, how it is, and at which part of it each hand of this one is (-1: none). */
export interface Beside { volume: Volume; space: Space; bodily: { turns: ArrayLike<number>; places: ArrayLike<number> }; on: readonly number[] }

/** Where a body's parts are: its joints' turns and places, its thickness, and the middles of what is looked at. */
class Body {

	turns: ArrayLike<number> = [];
	places: ArrayLike<number> = [];
	volume: Volume = PERSON;
	/** the stations' middles, and the parts' */
	readonly at = new Float64Array( STATIONS.length * 3 );
	private readonly middle = new Float64Array( PARTS.length * 3 );

	look( turns: ArrayLike<number>, places: ArrayLike<number>, volume: Volume ): void {

		this.turns = turns;
		this.places = places;
		this.volume = volume;
		STATIONS.forEach( ( { part, ring }, i ) => ringAt( volume[ part ], ring, turns, places, this.at, i * 3 ) );
		volume.forEach( ( part, i ) => middleOf( part, turns, places, this.middle, i * 3 ) );

	}

	/** Whether a station is near enough to a part for it to matter. */
	near( a: number, b: number, far: number ): boolean {

		const { at, middle, volume } = this, { part, ring } = STATIONS[ a ], { rings } = volume[ part ], x = at[ a * 3 ] - middle[ b * 3 ], y = at[ a * 3 + 1 ] - middle[ b * 3 + 1 ], z = at[ a * 3 + 2 ] - middle[ b * 3 + 2 ], most = volume[ b ].most + Math.max( rings[ ring * 4 + 2 ], rings[ ring * 4 + 3 ] ) + far;
		return x * x + y * y + z * z < most * most;

	}

	/** How far a station's skin is from a part's. The way out of that at it goes into `_n`, how far the station's skin is
	 * from its middle there into `reached`, and which place of the part is nearest into `spot`. */
	gap( a: number, b: number, spot?: Float64Array ): number {

		const { at, turns, places, volume } = this, { part, ring } = STATIONS[ a ], far = gapFrom( volume[ b ], turns, places, at[ a * 3 ], at[ a * 3 + 1 ], at[ a * 3 + 2 ], _n, spot );
		return far - ( reached = ringReach( volume[ part ], ring, turns, _n ) );

	}

	/** How high a station's skin is, over 0. */
	high( a: number ): number {

		const { part, ring } = STATIONS[ a ];
		return this.at[ a * 3 + 1 ] - ( reached = ringReach( this.volume[ part ], ring, this.turns, UPWARD ) );

	}

}

let reached = 0;

export class Touches {

	private readonly person = new Body();
	private readonly figure = new Body();
	// by pair: how far apart the captured ones are, to what degree the one lies on the other, and how far apart the
	// figure's then are to be
	private readonly apart = new Float64Array( PAIRS.length );
	private readonly lies = new Float64Array( PAIRS.length );
	private readonly to = new Float64Array( PAIRS.length );
	// and which side of the other the captured one is on, seen from that one's joint, once it is asked for
	private readonly side = new Float64Array( PAIRS.length * 3 );
	private readonly sided = new Uint8Array( PAIRS.length );
	// by part: which side of the thing it has to do with (`thing`) it is to be on, seen from that (`goal`), and on its way
	// round it to that (`round`); and how many steps ago that was last asked for
	private readonly goal = new Float64Array( PARTS.length * 3 );
	private readonly since = new Float64Array( PARTS.length * 3 );
	private readonly sides = PARTS.map( () => new Passing( 3 ) );
	private readonly round = new Float64Array( PARTS.length * 3 );
	private readonly asked = new Uint8Array( PARTS.length );
	// and whether its way to that is told by how far it is turned from straight up, as it is where the thing lies on the ground
	private readonly low = new Uint8Array( PARTS.length );
	// by station of an arm: the way there from the middle of its palm, in the pose given
	private readonly arms = new Float64Array( STATIONS.length * 3 );
	private thing: Load | null = null;
	private dt = 0;
	// how near each hand is to what it may be at, now, and as the captured one was and will be: by group, to the face and to the
	// other hand
	private readonly then = new Body();
	private readonly nears = [ 0, 1, 2 ].map( () => new Float64Array( NEARS ) );
	private readonly sum = new Float64Array( GROUPS * 2 );
	// the same by station and the ground
	private readonly high = new Float64Array( LOW.length );
	private readonly down = new Float64Array( LOW.length );
	private readonly downTo = new Float64Array( LOW.length );
	private free: ArrayLike<number> = [ 1, 1 ];
	// to what degree each hand is at the face, and where its palm and its finger tips are to be from the head's middle
	private readonly face = new Float64Array( 2 );
	private readonly faceTo = new Float64Array( 12 );
	// and both hands at one thing, and where the left palm is to be from the right one
	private both = 0;
	private readonly bothTo = new Float64Array( 3 );
	private readonly own: Volume;
	// how near the ground each is for that to be where it lies: nearer than a standing body has it
	private readonly grounds: readonly Near[];

	/** `own`: how thick the captured person is (legs). */
	constructor( own: Volume = PERSON ) {

		this.own = own;
		this.grounds = LOW.map( ( a ) => ( { whole: GROUND.whole, from: Math.min( GROUND.from, own[ STATIONS[ a ].part ].stands[ STATIONS[ a ].ring ] ) } ) );

	}

	/** A body put somewhere else. */
	reset(): void {

		this.thing = null;

	}

	/**
	 * Read what is to be asked of a figure in a pose: from the captured person in his (a standard body's joints' turns and
	 * places), and from where the figure's own parts are in it. `free`: how far each hand is free to be where the captured
	 * one is (1), not at something of its own (0). `then`: his pose so many seconds before or after.
	 */
	read( dt: number, turned: ArrayLike<number>, captured: ArrayLike<number>, turns: ArrayLike<number>, places: ArrayLike<number>, volume: Volume, ground: Ground, free: ArrayLike<number>, then: ( seconds: number ) => { turns: ArrayLike<number>; places: ArrayLike<number> } ): void {

		const { person, figure, apart, lies, to, sum, high, down, downTo, face, faceTo, bothTo, nears: [ least, before, after ] } = this;
		person.look( turned, captured, this.own );
		figure.look( turns, places, volume );
		STATIONS.forEach( ( _, a ) => {

			const palm = ARM_OF[ a ] < 0 ? a * 3 : AT_FACE[ ARM_OF[ a ] ][ 0 ] * 3;
			for ( let k = 0; k < 3; k ++ ) this.arms[ a * 3 + k ] = figure.at[ a * 3 + k ] - figure.at[ palm + k ];

		} );
		this.sided.fill( 0 );
		this.dt = dt;
		this.free = free;
		for ( let part = 0; part < PARTS.length; part ++ ) this.asked[ part ] = Math.min( this.asked[ part ] + 1, 2 );
		for ( let i = 0; i < PAIRS.length; i ++ ) {

			const { a, b, hand } = PAIRS[ i ];
			if ( hand < 0 ) apart[ i ] = person.near( a, b, CLEAR ) ? person.gap( a, b ) : Infinity;

		}
		this.look( person, least, apart );
		let known = false;
		const at = ( k: number, near: Near ): number => {

			const by = degree( least[ k ], near );
			if ( ! by ) return by;
			if ( ! known ) for ( const [ seconds, out ] of [ [ - RESTS, before ], [ RESTS, after ] ] as const ) {

				const pose = then( seconds );
				this.then.look( pose.turns, pose.places, this.own );
				this.look( this.then, out, null );

			}
			known = true;
			return Math.min( by, Math.max( degree( before[ k ], near ), degree( after[ k ], near ) ) );

		};
		sum.fill( 0 );
		for ( let i = 0; i < PAIRS.length; i ++ ) {

			const { hand, group } = PAIRS[ i ];
			lies[ i ] = hand < 0 || ! ( least[ group ] < BODY.from ) || apart[ i ] === Infinity ? 0 : Math.exp( ( least[ group ] - apart[ i ] ) / NEXT );
			if ( lies[ i ] ) sum[ group ] += lies[ i ];

		}
		for ( let i = 0; i < PAIRS.length; i ++ ) {

			const { hand, group } = PAIRS[ i ];
			if ( ! lies[ i ] ) continue;
			const by = at( group, BODY ) * free[ hand ], now = this.past( i, volume, turns, places );
			to[ i ] = now + ( Math.max( apart[ i ], 0 ) - now ) * by;
			lies[ i ] *= Math.min( by / FULL, 1 ) / sum[ group ];

		}
		for ( let i = 0; i < LOW.length; i ++ ) {

			const a = LOW[ i ], own = high[ i ] = person.high( a ), hand = HAND_OF[ a ], by = down[ i ] = degree( own, this.grounds[ i ] ) * ( hand < 0 ? 1 : free[ hand ] );
			if ( ! by ) continue;
			const now = figure.high( a ) - ground( figure.at[ a * 3 ], figure.at[ a * 3 + 2 ] );
			downTo[ i ] = now + ( Math.max( own, 0 ) - now ) * by;

		}
		for ( let hand = 0; hand < 2; hand ++ ) {

			const by = face[ hand ] = at( TO_FACE + hand, FACE ) * free[ hand ];
			if ( by ) AT_FACE[ hand ].forEach( ( a, k ) => {

				// by the same place of the figure's head as it is by his own, and as far from it the same way
				const { part, ring } = STATIONS[ a ], o = ( hand * 2 + k ) * 3;
				person.gap( a, HEAD, _spot );
				placeOn( person.volume[ HEAD ], turned, captured, _spot, 0, _s );
				let l = 0;
				for ( let c = 0; c < 3; c ++ ) l += ( _n[ c ] = person.at[ a * 3 + c ] - _s[ c ] ) ** 2;
				l = Math.sqrt( l ) || 1;
				for ( let c = 0; c < 3; c ++ ) _n[ c ] /= l;
				l -= ringReach( person.volume[ part ], ring, turned, _n );
				seenBy( turned, turns, volume[ HEAD ].joint, _n );
				l = Math.max( l, 0 ) + ringReach( volume[ part ], ring, turns, _n );
				placeOn( volume[ HEAD ], turns, places, _spot, 0, _s );
				for ( let c = 0; c < 3; c ++ ) {

					const now = figure.at[ a * 3 + c ];
					faceTo[ o + c ] = now + ( _s[ c ] + _n[ c ] * l - now ) * by - places[ volume[ HEAD ].joint * 3 + c ];

				}

			} );

		}
		const [ [ l ], [ r ] ] = AT_FACE, off = ( { at }: Body, k: number ) => at[ l * 3 + k ] - at[ r * 3 + k ];
		this.both = at( TO_HAND, HANDS ) * free[ 0 ] * free[ 1 ];
		if ( this.both ) for ( let k = 0; k < 3; k ++ ) bothTo[ k ] = off( figure, k ) + ( off( person, k ) - off( figure, k ) ) * this.both;

	}

	// How near each hand of a captured pose is to what it may be at, into `out`; and each pair apart.
	private look( body: Body, out: Float64Array, apart: Float64Array | null ): void {

		out.fill( Infinity );
		for ( let i = 0; i < PAIRS.length; i ++ ) {

			const { a, b, hand, group } = PAIRS[ i ];
			if ( hand < 0 ) continue;
			const far = body.near( a, b, BODY.from ) ? body.gap( a, b ) : Infinity;
			if ( apart ) apart[ i ] = far;
			out[ group ] = Math.min( out[ group ], far );

		}
		AT_FACE.forEach( ( own, hand ) => {

			for ( const a of own ) if ( body.near( a, HEAD, FACE.from ) ) out[ TO_FACE + hand ] = Math.min( out[ TO_FACE + hand ], body.gap( a, HEAD ) );

		} );
		const [ [ l ], [ r ] ] = AT_FACE, { at } = body;
		out[ TO_HAND ] = Math.hypot( at[ l * 3 ] - at[ r * 3 ], at[ l * 3 + 1 ] - at[ r * 3 + 1 ], at[ l * 3 + 2 ] - at[ r * 3 + 2 ] );

	}

	/** Ask it of the pose as it now is. */
	ask( fit: Fit, volume: Volume, ground: Ground ): void {

		const { figure, apart, lies, to, high, down, downTo, free, face, faceTo, bothTo } = this, { turns, places } = fit, { at } = figure;
		figure.look( turns, places, volume );
		for ( let i = 0; i < PAIRS.length; i ++ ) {

			const { a, b, near } = PAIRS[ i ], by = lies[ i ], on = PARTS[ STATIONS[ a ].part ];
			if ( ! by && ! figure.near( a, b, CLEAR + SOFT ) ) continue;
			const least = Math.min( Math.max( apart[ i ], - DEEP ), near );
			if ( by ) {

				const now = this.past( i, volume, turns, places );
				for ( let k = 0; k < 3; k ++ ) _p[ k ] = at[ a * 3 + k ] - _n[ k ] * reached;
				fit.pull( on, _p[ 0 ], _p[ 1 ], _p[ 2 ], _n, 1 );
				fit.pull( PARTS[ b ], _p[ 0 ], _p[ 1 ], _p[ 2 ], _n, - 1 );
				fit.end( now - Math.max( to[ i ], least ), AT * by );

			}
			const now = figure.gap( a, b );
			if ( now >= least + SOFT ) continue;
			const over = this.beside( i, now, volume, turns, places ) - least;
			if ( over >= SOFT ) continue;
			for ( let k = 0; k < 3; k ++ ) _p[ k ] = at[ a * 3 + k ] - _n[ k ] * reached;
			fit.pull( on, _p[ 0 ], _p[ 1 ], _p[ 2 ], _n, 1 );
			fit.pull( PARTS[ b ], _p[ 0 ], _p[ 1 ], _p[ 2 ], _n, - 1 );
			fit.keep( over, OUT );

		}
		for ( let i = 0; i < LOW.length; i ++ ) {

			const a = LOW[ i ], by = down[ i ], x = at[ a * 3 ], z = at[ a * 3 + 2 ];
			if ( ! by && at[ a * 3 + 1 ] > 0.25 ) continue;
			// (a hand at a thing may be at the ground it lies on, and what is as near the ground when it stands, as an ankle may be)
			const { part, ring } = STATIONS[ a ], now = figure.high( a ) - ground( x, z ), hand = HAND_OF[ a ], least = Math.min( Math.max( high[ i ], - DEEP ), hand < 0 ? CLEAR : CLEAR * free[ hand ], volume[ part ].stands[ ring ] - SOFT );
			if ( by ) {

				fit.pull( PARTS[ part ], x, at[ a * 3 + 1 ] - reached, z, UPWARD, 1 );
				fit.end( now - Math.max( downTo[ i ], least ), AT * Math.min( by / FULL, 1 ) );

			}
			if ( now >= least + SOFT ) continue;
			fit.pull( PARTS[ part ], x, at[ a * 3 + 1 ] - reached, z, UPWARD, 1 );
			fit.keep( now - least, OUT );

		}
		for ( let hand = 0; hand < 2; hand ++ ) if ( face[ hand ] ) AT_FACE[ hand ].forEach( ( a, k ) => {

			const o = ( hand * 2 + k ) * 3, joint = volume[ HEAD ].joint;
			this.apartBy( fit, a, joint, at[ a * 3 ], at[ a * 3 + 1 ], at[ a * 3 + 2 ], at[ a * 3 ] - places[ joint * 3 ] - faceTo[ o ], at[ a * 3 + 1 ] - places[ joint * 3 + 1 ] - faceTo[ o + 1 ], at[ a * 3 + 2 ] - places[ joint * 3 + 2 ] - faceTo[ o + 2 ], AT * Math.min( face[ hand ] / FULL, 1 ) );

		} );
		if ( this.both ) {

			const [ [ l ], [ r ] ] = AT_FACE, off = ( k: number ) => at[ l * 3 + k ] - at[ r * 3 + k ] - bothTo[ k ];
			this.apartBy( fit, l, PARTS[ STATIONS[ r ].part ], at[ r * 3 ], at[ r * 3 + 1 ], at[ r * 3 + 2 ], off( 0 ), off( 1 ), off( 2 ), AT * Math.min( this.both / FULL, 1 ) );

		}

	}

	/** Keep its limbs out of another body (Together.ts), but for a palm and the part it is at: `on`, by the hand. To be asked after `ask`; `from`: the
	 * space this one is in. */
	leave( fit: Fit, from: Space, { volume, bodily: { turns, places }, space, on }: Beside ): void {

		const { figure, person } = this;
		for ( const a of LIMBS ) for ( const b of OTHERS ) {

			const { part, ring } = STATIONS[ a ];
			// (its palm lies on it, and so may the knuckles and the finger tips, but none is in it)
			const lies = HAND_OF[ a ] >= 0 && on[ HAND_OF[ a ] ] === b;
			if ( lies && ring === PALM ) continue;
			from.outOf( _at, 0, figure.at, a * 3 );
			space.into( _at, 0, _at, 0 );
			const x = _at[ 0 ] - places[ PARTS[ b ] * 3 ], y = _at[ 1 ] - places[ PARTS[ b ] * 3 + 1 ], z = _at[ 2 ] - places[ PARTS[ b ] * 3 + 2 ];
			if ( x * x + y * y + z * z > REACH * REACH ) continue;
			// (how far it is out of that by the way in `_n`, as the other has it, or by the shortest one, which is then in `_n`)
			const by = ( body: Body, shortest: boolean ) => {

				from.outOf( _at, 0, body.at, a * 3 );
				space.into( _at, 0, _at, 0 );
				const far = ( shortest ? gapFrom : pastPart )( volume[ b ], turns, places, _at[ 0 ], _at[ 1 ], _at[ 2 ], _n );
				turn( _w, 0, space.turned, 0, _n, 0 );
				seenFrom( _w, 0, from.turned, 0, _w, 0 );
				// (the other's lengths are in its own legs)
				return far * space.leg / from.leg - ( reached = ringReach( body.volume[ part ], ring, body.turns, _w ) );

			}, apart = by( person, true );
			_c.set( _n );
			// (as deep in it as the pose given has it, up to a little: two who lean on each other touch; and on the side of it that the
			// pose given is on, as with its own parts, or it would stay on whichever it was pushed to once)
			const least = Math.min( Math.max( apart, - DEEP ), lies ? - GIVES : CLEAR ), out = by( figure, true );
			const now = aside( _n, _c, out, Math.max( smooth( - out / INTO ), 1 - smooth( apart / PASSES ) ), () => by( figure, false ) );
			if ( now >= least + SOFT ) continue;
			for ( let k = 0; k < 3; k ++ ) _p[ k ] = figure.at[ a * 3 + k ] - _w[ k ] * reached;
			fit.pull( PARTS[ part ], _p[ 0 ], _p[ 1 ], _p[ 2 ], _w, 1 );
			fit.keep( now - least, OUT );

		}

	}

	// Which side of the other the captured one of a pair is on, as the figure has that: into `_c`.
	private sideFor( i: number, turns: ArrayLike<number> ): void {

		const { person, side, sided } = this, { a, b } = PAIRS[ i ], joint = PARTS[ b ] * 4;
		if ( ! sided[ i ] ) {

			_c.set( _n );
			const was = reached;
			person.gap( a, b );
			seenFrom( side, i * 3, person.turns, joint, _n, 0 );
			_n.set( _c );
			reached = was;
			sided[ i ] = 1;

		}
		turn( _c, 0, turns, joint, side, i * 3 );

	}

	// How far a pair of the figure is apart by the way in `_n`; what the station reaches that way goes into `reached`.
	private by( i: number, volume: Volume, turns: ArrayLike<number>, places: ArrayLike<number> ): number {

		const { at } = this.figure, { a, b } = PAIRS[ i ], { part, ring } = STATIONS[ a ];
		reached = ringReach( volume[ part ], ring, turns, _n );
		return pastPart( volume[ b ], turns, places, at[ a * 3 ], at[ a * 3 + 1 ], at[ a * 3 + 2 ], _n ) - reached;

	}

	// The same by the captured side, which is then in `_n`.
	private past( i: number, volume: Volume, turns: ArrayLike<number>, places: ArrayLike<number> ): number {

		this.sideFor( i, turns );
		_n.set( _c );
		return this.by( i, volume, turns, places );

	}

	// How far a station is out of a part (`now`, by the shortest way, which is in `_n`), on the captured side of it: where the
	// shortest way leads elsewhere, by that side, which is then in `_n`, as is what the station reaches that way in
	// `reached`. That is where the captured one is near it, or this one deep in it: an arm that comes to lie over the other
	// one would else be hung up on the wrong side of it, and drop through later.
	private beside( i: number, now: number, volume: Volume, turns: ArrayLike<number>, places: ArrayLike<number> ): number {

		if ( now >= 0 ) return now;
		this.sideFor( i, turns );
		return aside( _n, _c, now, Math.max( smooth( - now / INTO ), 1 - smooth( this.apart[ i ] / PASSES ) ), () => this.by( i, volume, turns, places ) );

	}

	/** What both hands carry before the body, where the captured person would have it (`given`), moved on ahead until it is out of his trunk
	 * and his thighs. He holds nothing there, or something else, with his arms as those who carry have theirs: a wide thing would be in
	 * his hips by that, and from inside nobody can say which side of it they are on. */
	before( given: Lying, load: Load, leg: number ): void {

		const { person } = this, { mid, turned } = given, reach = ( way: ArrayLike<number> ) => {

			seenFrom( _p, 0, turned, 0, way, 0 );
			return reachOf( load, _p[ 0 ], _p[ 1 ], _p[ 2 ] ) / leg;

		};
		const wide = reach( SIDEWARD ), tall = reach( UPWARD ), long = reach( FORWARD );
		STATIONS.forEach( ( { part, ring }, a ) => {

			const x = person.at[ a * 3 ], y = person.at[ a * 3 + 1 ], z = person.at[ a * 3 + 2 ];
			if ( ! TRUNK.has( part ) || Math.abs( x - mid[ 0 ] ) > wide || Math.abs( y - mid[ 1 ] ) > tall ) return;
			mid[ 2 ] = Math.max( mid[ 2 ], z + ringReach( person.volume[ part ], ring, person.turns, FORWARD ) + long );

		} );

	}

	/** Ask of the pose as it now is (`ask` has looked at it) that the body and a thing stay out of each other: what it holds,
	 * which goes with a joint of it or by itself (`goes`: Fit.ts), or what lies there (null). `low`: whether nothing gets under
	 * it, for it lies on the ground or is hardly off that. `now`: where the thing is and how it is turned (legs), and `given`:
	 * where it would be if the captured person had it. A part is to be on the side of it that his is on; an arm on the one it
	 * comes to its hand's place on it from (`spots`), by its share, and as long as it is hardly in it by the shortest way out.
	 * Where one is on another side, it goes round the thing to that, and never through it; an arm is there by the time its hand
	 * is (`comes`: the seconds that has until then). */
	clear( fit: Fit, load: Load, leg: number, now: Lying, given: Lying, goes: number | null, low: boolean, share: ArrayLike<number>, spots: readonly { on: ArrayLike<number> }[], comes: ArrayLike<number> ): void {

		const { at, turns, volume } = this.figure, { round, asked } = this, { mid, turned } = now, most = Math.hypot( load.half[ 0 ], load.half[ 1 ], load.half[ 2 ] ) / leg;
		if ( load !== this.thing ) asked.fill( 2 );
		this.thing = load;
		const under = low ? _under : null;
		seenFrom( _under, 0, turned, 0, DOWNWARD, 0 );
		[ LEFT, RIGHT ].forEach( ( own, hand ) => {

			if ( comes[ hand ] < Infinity ) for ( const part of [ own + UPPER, own + FORE ] ) if ( asked[ part ] ) this.sideTo( part, load, leg, now, given, under, share, spots, comes );

		} );
		for ( let a = 0; a < STATIONS.length; a ++ ) {

			const { part, ring } = STATIONS[ a ], { rings } = volume[ part ], hand = HAND_OF[ a ], wide = Math.max( rings[ ring * 4 + 2 ], rings[ ring * 4 + 3 ] ) + BESIDE + SOFT;
			if ( PARTS[ part ] === goes ) continue;
			for ( let k = 0; k < 3; k ++ ) _p[ k ] = at[ a * 3 + k ] - mid[ k ];
			if ( _p[ 0 ] * _p[ 0 ] + _p[ 1 ] * _p[ 1 ] + _p[ 2 ] * _p[ 2 ] > ( most + wide ) ** 2 ) continue;
			seenFrom( _p, 0, turned, 0, _p, 0 );
			let far = outOf( load, leg, _p, _s );
			if ( far > wide ) continue;
			if ( under && _s[ 0 ] * under[ 0 ] + _s[ 1 ] * under[ 1 ] + _s[ 2 ] * under[ 2 ] > 0 ) {

				const l = overGround( _s, under ) || 1;
				for ( let k = 0; k < 3; k ++ ) _s[ k ] /= l;
				far = _p[ 0 ] * _s[ 0 ] + _p[ 1 ] * _s[ 1 ] + _p[ 2 ] * _s[ 2 ] - reachOf( load, _s[ 0 ], _s[ 1 ], _s[ 2 ] ) / leg;

			}
			const own = hand < 0 ? 0 : share[ hand ];
			// (how far it reaches the way that is in `_s`, which goes into `_n` as it is in the world)
			let reach = 0;
			const reaches = () => {

				turn( _n, 0, turned, 0, _s, 0 );
				return reach = ringReach( volume[ part ], ring, turns, _n );

			};
			let over = far - reaches();
			if ( over >= BESIDE + SOFT ) continue;
			if ( asked[ part ] ) this.sideTo( part, load, leg, now, given, under, share, spots, comes );
			over = aside( _s, round.subarray( part * 3, part * 3 + 3 ), over, ARM_OF[ a ] < 0 ? 1 : smooth( - over / INTO ), () => _p[ 0 ] * _s[ 0 ] + _p[ 1 ] * _s[ 1 ] + _p[ 2 ] * _s[ 2 ] - reachOf( load, _s[ 0 ], _s[ 1 ], _s[ 2 ] ) / leg - reaches() ) - BESIDE + ( BESIDE + HOLDS ) * own;
			if ( over >= SOFT ) continue;
			for ( let k = 0; k < 3; k ++ ) _p[ k ] = at[ a * 3 + k ] - _n[ k ] * reach;
			fit.pull( PARTS[ part ], _p[ 0 ], _p[ 1 ], _p[ 2 ], _n, 1 );
			if ( goes !== null ) fit.pull( goes, _p[ 0 ], _p[ 1 ], _p[ 2 ], _n, - 1 );
			fit.keep( over, OUT * ( 1 - own * own ) );

		}

	}

	// Which side of a thing a part is to be on, in this step: the one by which the captured one is furthest out of it.
	private sideTo( part: number, load: Load, leg: number, { mid, turned }: Lying, given: Lying, under: ArrayLike<number> | null, share: ArrayLike<number>, spots: readonly { on: ArrayLike<number> }[], comes: ArrayLike<number> ): void {

		const { person, figure: { at, turns, volume }, arms, round, goal, asked, dt } = this, side = this.sides[ part ], o = part * 3, own = ARM_OF[ ENDS[ part ][ 0 ] ];
		// (it goes round it as any part goes that far)
		const goes = ( from: ArrayLike<number> | null ) => side.step( dt, _c, from, null, Math.min( from ? side.needs( _c, Math.hypot( load.half[ 0 ], load.half[ 1 ], load.half[ 2 ] ) / leg, from ) : Math.max( side.left - dt, 0 ), own < 0 ? Infinity : comes[ own ] ) );
		ENDS[ part ].forEach( ( e, i ) => {

			const arm = ARM_OF[ e ], own = arm < 0 ? 0 : comes[ arm ] < Infinity ? 1 : Math.min( share[ arm ], 1 ), out = i ? _b : _a;
			for ( let k = 0; k < 3; k ++ ) out[ k ] = person.at[ e * 3 + k ] - given.mid[ k ];
			seenFrom( out, 0, given.turned, 0, out, 0 );
			if ( ! own ) return;
			seenFrom( _c, 0, given.turned, 0, arms, e * 3 );
			for ( let k = 0; k < 3; k ++ ) out[ k ] += ( spots[ arm ].on[ k ] + _c[ k ] - out[ k ] ) * own;

		} );
		const known = asked[ part ] < 2, lies = under ? 1 : 0, told = ( way: Float64Array, to: ArrayLike<number> | null = null ) => under ? fromUp( way, under, to ) : way;
		sideOf( load, leg, _a, _b, _c, under, known ? goal.subarray( o, o + 3 ) : null, STAYS );
		goal.set( _c, o );
		const { since } = this, another = ! known || _c[ 0 ] * since[ o ] + _c[ 1 ] * since[ o + 1 ] + _c[ 2 ] * since[ o + 2 ] < Math.cos( ANOTHER );
		if ( another ) since.set( _c, o );
		told( _c );
		if ( ! known ) {

			// (it comes to it on the side it is on)
			let out = true;
			ENDS[ part ].forEach( ( e, i ) => {

				const from = i ? _b : _a;
				for ( let k = 0; k < 3; k ++ ) from[ k ] = at[ e * 3 + k ] - mid[ k ];
				seenFrom( from, 0, turned, 0, from, 0 );
				const far = outOf( load, leg, from, _d );
				turn( _e, 0, turned, 0, _d, 0 );
				if ( far < ringReach( volume[ part ], STATIONS[ e ].ring, turns, _e ) - DEEP ) out = false;

			} );
			if ( out ) {

				sideOf( load, leg, _a, _b, _d, under );
				goes( told( _d, _c ) );

			} else side.set( _c );

		} else if ( this.low[ part ] !== lies ) {

			_d.set( round.subarray( o, o + 3 ) );
			goes( told( _d, _c ) );

		} else goes( another ? side.now : null );
		this.low[ part ] = lies;
		asked[ part ] = 0;
		_d.set( side.now );
		const l = under ? 1 : Math.hypot( _d[ 0 ], _d[ 1 ], _d[ 2 ] );
		if ( under ) byUp( _d, under );
		for ( let k = 0; k < 3; k ++ ) round[ o + k ] = l > 0.1 ? _d[ k ] / l : goal[ o + k ];

	}

	// a station is `x, y, z` further from a point that goes with a joint than it is to be
	private apartBy( fit: Fit, a: number, joint: number, px: number, py: number, pz: number, x: number, y: number, z: number, weight: number ): void {

		const { at } = this.figure, on = PARTS[ STATIONS[ a ].part ], off = [ x, y, z ];
		for ( let k = 0; k < 3; k ++ ) {

			fit.pull( on, at[ a * 3 ], at[ a * 3 + 1 ], at[ a * 3 + 2 ], AXES[ k ], 1 );
			fit.pull( joint, px, py, pz, AXES[ k ], - 1 );
			fit.end( off[ k ], weight );

		}

	}

}

/** The shortest way out of something, `out`, turned toward the side of it that one is to be on, where it leads elsewhere, by
 * a share of that (`share`). `now`: how far out one is by it; returns how far by the way it is then, which `past` says. */
function aside( out: Float64Array, side: ArrayLike<number>, now: number, share: number, past: () => number ): number {

	const alike = out[ 0 ] * side[ 0 ] + out[ 1 ] * side[ 1 ] + out[ 2 ] * side[ 2 ];
	if ( alike >= ALIKE || ! ( share > 0 ) ) return now;
	const by = smooth( ( ALIKE - alike ) / ALIKE ) * share;
	let l = 0;
	for ( let k = 0; k < 3; k ++ ) l += ( out[ k ] += ( side[ k ] - out[ k ] ) * by ) ** 2;
	l = Math.sqrt( l ) || 1;
	for ( let k = 0; k < 3; k ++ ) out[ k ] /= l;
	return now + ( past() - now ) * by;

}

/** A way seen from a joint of one body, as the other's has it: in place. */
function seenBy( was: ArrayLike<number>, is: ArrayLike<number>, joint: number, way: Float64Array ): void {

	seenFrom( way, 0, was, joint * 4, way, 0 );
	turn( way, 0, is, joint * 4, way, 0 );

}

const SIDEWARD = [ 1, 0, 0 ] as const, UPWARD = [ 0, 1, 0 ] as const, DOWNWARD = [ 0, - 1, 0 ] as const, FORWARD = [ 0, 0, 1 ] as const, AXES = [ SIDEWARD, UPWARD, FORWARD ] as const;
const _at = new Float64Array( 3 ), _n = new Float64Array( 3 ), _d = new Float64Array( 3 ), _e = new Float64Array( 3 ), _a = new Float64Array( 3 ), _b = new Float64Array( 3 ), _c = new Float64Array( 3 ), _w = new Float64Array( 3 ), _p = new Float64Array( 3 ), _s = new Float64Array( 3 ), _under = new Float64Array( 3 ), _spot = new Float64Array( 4 );

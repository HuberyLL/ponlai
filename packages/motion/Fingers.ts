import { Passing, decay } from './Inertia.ts';
import { smooth } from './Feet.ts';

// A hand's fingers: as the captured ones are, or as the hand is asked to have them, and closed until they touch what it holds.
//
// An empty hand has a shape (`Shape`): the captured one's where fingers were captured, or one that is asked for by itself (Shapes.ts),
// whatever the arm does. Where there is neither it hangs as it rests (Rig.ts). A shape is told as a hand is seen, by where each
// finger points from the palm and how far its joints are bent, never by a skeleton's own turns: so any hand takes it. It passes from one
// to another as all a body moves of its own does (`Play`, Inertia.ts).
//
// What a hand holds is another matter: no captured hand could fit every thing. A finger is three bones in one plane that bend one
// way. It closes from open, all its joints together, until a part of it touches; what is nearer the palm then
// stays, and the rest closes on until it touches too. So one rule lays a hand flat on a box, curls it round
// a stick and puts the finger tips on a fruit. A finger that finds nothing hangs half closed.
//
// A hand on its way to a thing opens a little wider than that, and closes as it comes to it.

/** A finger of a hand at the T pose, in the hand's space (legs): from the wrist to its first joint, the way it
 * points when straight and the way it bends to, its bones' lengths, how far each is bent as the figure rests (rad),
 * and half its thickness. */
export interface Finger { base: ArrayLike<number>; straight: ArrayLike<number>; bends: ArrayLike<number>; lengths: ArrayLike<number>; rest: ArrayLike<number>; thick: number }
/** a hand's fingers, the thumb first */
export type Fingers = readonly Finger[];

export const FINGERS_A_HAND = 5, BONES = 3;
/** Where in the numbers of a body's fingers (`Grasp.bends`) those are that say how far each finger leans aside, after how far each of its
 * joints is bent; where those that say how far each thumb is turned about its own length; and how many there are in all. */
export const ASIDE = 2 * FINGERS_A_HAND * BONES, ALONG = ASIDE + 2 * FINGERS_A_HAND, BENDS = ALONG + 2;
/** The point before the palm of a left hand that its thumb bends to (legs, from the wrist), wherever its first bone lies: for that a
 * thumb turns about its length as it goes across the palm, by no more than so much (rad). */
export const OPPOSED = [ 0.16, - 0.09, 0 ] as const;
const TURNS = 1.2;
/** A hand's shape: of each finger, the thumb first, how far its first bone leans toward the thumb's side and how far it is bent
 * from ahead toward the palm, and how far the next two are bent from the one before (rad). The same numbers are the same shape of either hand. */
export type Shape = ArrayLike<number>;
export const TOLD = 1 + BONES, SHAPE = FINGERS_A_HAND * TOLD;
/** how hard a finger is pushed as a hand passes from one shape to another (rad a second a second): it is light, and quicker than an arm */
const PUSH = 60;
/** how far each joint is bent open and shut (rad), a thumb's and another finger's */
const THUMB = [ [ - 0.35, - 0.1, - 0.1 ], [ 0.75, 0.7, 1 ] ] as const, FINGER = [ [ - 0.2, 0, 0 ], [ 1.45, 1.75, 1.1 ] ] as const;
/** the share a finger that finds nothing to touch is closed by */
const IDLE = 0.5;
/** steps a finger closes in, and halvings of the one in which it touches */
const STEPS = 12, FINE = 4;
/** how much wider than it closes a hand opens on its way (rad), and the seconds in which a finger is half way */
const WIDER = 0.4, CLOSES = 0.035;

const _angle = new Float64Array( BONES ), _open = new Float64Array( BONES );

/** How near each of a finger's bones, bent so, comes to what it is to touch: the first one that touches it (-1: none). */
function touches( { base, straight, bends, lengths, thick }: Finger, from: number, gap: ( x: number, y: number, z: number ) => number ): number {

	let x = base[ 0 ], y = base[ 1 ], z = base[ 2 ], a = 0;
	for ( let k = 0; k < BONES; k ++ ) {

		a += _angle[ k ];
		const c = Math.cos( a ), s = Math.sin( a ), dx = straight[ 0 ] * c + bends[ 0 ] * s, dy = straight[ 1 ] * c + bends[ 1 ] * s, dz = straight[ 2 ] * c + bends[ 2 ] * s, l = lengths[ k ];
		if ( k >= from ) for ( const u of [ 0.5, 1 ] ) if ( gap( x + dx * l * u, y + dy * l * u, z + dz * l * u ) < thick ) return k;
		x += dx * l;
		y += dy * l;
		z += dz * l;

	}
	return - 1;

}

const _way = new Float64Array( 3 ), _axis = new Float64Array( 3 );

// `_way`, turned about an axis of length one (`_axis`)
function turned( by: number ): void {

	const c = Math.cos( by ), s = Math.sin( by ), [ x, y, z ] = _way, [ a, b, d ] = _axis, along = ( a * x + b * y + d * z ) * ( 1 - c );
	_way[ 0 ] = x * c + ( b * z - d * y ) * s + a * along;
	_way[ 1 ] = y * c + ( d * x - a * z ) * s + b * along;
	_way[ 2 ] = z * c + ( a * y - b * x ) * s + d * along;

}

/** Where the tip of a hand's finger is (0 the left hand; 0 the thumb), bent as `Grasp.bends` has it (`bends`, from `o` on): in the hand's space (legs). */
export function fingerTip( { base, straight, bends: down, lengths, rest }: Finger, side: number, finger: number, bends: ArrayLike<number>, o: number, out: Float64Array ): void {

	const own = side * FINGERS_A_HAND + finger;
	let a = 0;
	_way.fill( 0 );
	for ( let k = 0; k < BONES; k ++ ) {

		a += rest[ k ] + bends[ o + own * BONES + k ];
		for ( let n = 0; n < 3; n ++ ) _way[ n ] += lengths[ k ] * ( straight[ n ] * Math.cos( a ) + down[ n ] * Math.sin( a ) );

	}
	// (then aside with its first bone, and about that: as a rig turns it, Rig.ts)
	const first = rest[ 0 ] + bends[ o + own * BONES ], c = Math.cos( first ), s = Math.sin( first ), aside = bends[ o + ASIDE + own ];
	const about = finger ? 0 : bends[ o + ALONG + side ], lean = [ 0, 1, 2 ].map( ( n ) => straight[ n ] * s - down[ n ] * c );
	if ( about ) {

		// (about where it points before it leans is the same as about where it points after)
		for ( let n = 0; n < 3; n ++ ) _axis[ n ] = straight[ n ] * c + down[ n ] * s;
		turned( about );

	}
	_axis.set( lean );
	turned( aside );
	for ( let n = 0; n < 3; n ++ ) out[ n ] = base[ n ] + _way[ n ];

}

/** How a figure's own fingers are for a hand (0 the left one) to have a shape (`shape`, from `o` on): into `out`, as `Grasp.bends` has them. */
export function shaped( fingers: Fingers, side: number, shape: Shape, o: number, out: Float64Array ): void {

	fingers.forEach( ( { base, straight, bends, lengths, rest }, i ) => {

		const from = o + i * TOLD, to = side * FINGERS_A_HAND + i, lean = Math.cos( shape[ from ] ), ahead = Math.cos( shape[ from + 1 ] ) * lean * ( side ? - 1 : 1 ), up = - Math.sin( shape[ from + 1 ] ) * lean, aside = Math.sin( shape[ from ] );
		// (where its first bone points, in the plane this figure's finger bends in and out of it)
		const across = ahead * ( straight[ 1 ] * bends[ 2 ] - straight[ 2 ] * bends[ 1 ] ) + up * ( straight[ 2 ] * bends[ 0 ] - straight[ 0 ] * bends[ 2 ] ) + aside * ( straight[ 0 ] * bends[ 1 ] - straight[ 1 ] * bends[ 0 ] );
		out[ ASIDE + to ] = Math.asin( Math.min( Math.max( across, - 1 ), 1 ) );
		out[ to * BONES ] = Math.atan2( ahead * bends[ 0 ] + up * bends[ 1 ] + aside * bends[ 2 ], ahead * straight[ 0 ] + up * straight[ 1 ] + aside * straight[ 2 ] ) - rest[ 0 ];
		for ( let k = 1; k < BONES; k ++ ) out[ to * BONES + k ] = shape[ from + 1 + k ] - rest[ k ];
		if ( i ) return;
		// (from the way it would bend as it lies to the way to there, about its first bone)
		const bent = out[ to * BONES ] + rest[ 0 ], c = Math.cos( bent ), s = Math.sin( bent ), way = [ ahead, up, aside ], by = [ 0, 1, 2 ].map( ( k ) => bends[ k ] * c - straight[ k ] * s ), off = way.map( ( v, k ) => ( k ? OPPOSED[ k ] : OPPOSED[ 0 ] * ( side ? - 1 : 1 ) ) - base[ k ] - v * lengths[ 0 ] );
		const about = Math.atan2( way.reduce( ( sum, v, k ) => sum + v * ( by[ ( k + 1 ) % 3 ] * off[ ( k + 2 ) % 3 ] - by[ ( k + 2 ) % 3 ] * off[ ( k + 1 ) % 3 ] ), 0 ), by.reduce( ( sum, v, k ) => sum + v * off[ k ], 0 ) );
		out[ ALONG + side ] = Math.min( Math.max( about, - TURNS ), TURNS );

	} );

}

/** The shapes a body's hands go through, as they are seen: passing from one to another they keep their pose and their speed. */
export class Play {

	private readonly passing = new Passing( BENDS, PUSH );
	private readonly was = new Float64Array( BENDS );
	private readonly rate = new Float64Array( BENDS );
	private readonly before = new Float64Array( BENDS );

	/** as `Grasp.bends` */
	get bends(): Float64Array {

		return this.passing.now;

	}

	/** `to`: what the fingers are to be now, and `soon`: a step on, if that is another shape than the one they had until now (null: it is not).
	 * `at once`: they were not shown before. */
	step( dt: number, to: ArrayLike<number>, soon: ArrayLike<number> | null, atOnce: boolean ): void {

		const { passing, was, rate, before } = this;
		before.set( passing.now );
		if ( atOnce ) {

			passing.set( to );
			rate.fill( 0 );
			return;

		}
		if ( soon ) {

			for ( let i = 0; i < BENDS; i ++ ) was[ i ] = before[ i ] + rate[ i ] * dt;
			for ( let i = 0; i < BENDS; i ++ ) rate[ i ] -= ( soon[ i ] - to[ i ] ) / dt;
			passing.step( dt, to, was, rate );

		} else passing.step( dt, to );
		for ( let i = 0; i < BENDS; i ++ ) rate[ i ] = ( passing.now[ i ] - before[ i ] ) / dt;

	}

}

export class Grasp {

	/** how much further than the figure rests each joint of the left hand's fingers, and then of the right's, is bent, how far each
	 * finger leans aside, toward the axis it bends about (`ASIDE`), and how far each thumb is turned about its length (`ALONG`; rad) */
	readonly bends = new Float64Array( BENDS );
	// what of that is for what the hands hold, and how fast it changes
	private readonly on = new Float64Array( BENDS );
	private readonly rate = new Float64Array( BENDS );
	private readonly to = new Float64Array( BONES );

	reset(): void {

		this.bends.fill( 0 );
		this.on.fill( 0 );
		this.rate.fill( 0 );

	}

	/** The fingers of a hand that is on its way to a thing by a `share`, or lets go of it. `gap`: how far a point
	 * of the hand's space is from it (legs). `at once`: they were not shown before. `free`: how they are as long as the hand is empty. */
	close( dt: number, side: number, fingers: Fingers, share: number, gap: ( ( x: number, y: number, z: number ) => number ) | null, atOnce: boolean, free: ArrayLike<number> ): void {

		const { bends, on: held, rate, to } = this, goes = ( i: number, to: number ) => {

			held[ i ] -= to;
			if ( atOnce ) held[ i ] = rate[ i ] = 0;
			else if ( dt > 0 ) decay( held, rate, i, CLOSES, dt );
			held[ i ] += to;
			bends[ i ] = free[ i ] + held[ i ];

		};
		for ( let i = 0; i < FINGERS_A_HAND; i ++ ) {

			const finger = fingers[ i ], o = ( side * FINGERS_A_HAND + i ) * BONES, [ open, shut ] = i ? FINGER : THUMB;
			let near = 0;
			to.fill( 0 );
			if ( share > 0 && gap ) {

				this.shut( finger, open, shut, gap );
				const on = smooth( ( share - 0.6 ) / 0.4 );
				near = smooth( share * 2 );
				for ( let k = 0; k < BONES; k ++ ) to[ k ] = ( Math.max( _angle[ k ] - WIDER * ( 1 - on ) / ( k + 1 ), _open[ k ] ) - finger.rest[ k ] - free[ o + k ] ) * near;

			}
			for ( let k = 0; k < BONES; k ++ ) goes( o + k, to[ k ] );
			const aside = ASIDE + side * FINGERS_A_HAND + i;
			goes( aside, - free[ aside ] * near );
			if ( ! i ) goes( ALONG + side, - free[ ALONG + side ] * near );

		}

	}

	// a finger's joints as it has closed on the thing, into `_angle`
	private shut( finger: Finger, open: readonly number[], shut: readonly number[], gap: ( x: number, y: number, z: number ) => number ): void {

		_open.set( open );
		const at = ( from: number, t: number ) => {

			for ( let k = from; k < BONES; k ++ ) _angle[ k ] = open[ k ] + ( shut[ k ] - open[ k ] ) * t;

		};
		let from = 0, was = 0;
		at( 0, 0 );
		for ( let n = 1; n <= STEPS && from < BONES; n ++ ) {

			at( from, n / STEPS );
			let touched = touches( finger, from, gap );
			while ( touched >= 0 ) {

				// (as far as it goes without going into it)
				let least = was, most = n / STEPS;
				for ( let i = 0; i < FINE; i ++ ) {

					const t = ( least + most ) / 2;
					at( from, t );
					if ( touches( finger, from, gap ) >= 0 ) most = t;
					else least = t;

				}
				at( from, least );
				from = touched + 1;
				if ( from >= BONES ) return;
				at( from, n / STEPS );
				touched = touches( finger, from, gap );
				was = least;

			}
			was = n / STEPS;

		}
		if ( from === 0 ) at( 0, IDLE );

	}

}

import type { Figure, Load, Place } from './Performer.ts';
import { PALM, palmsOf, past, type Library } from './Library.ts';
import { smooth, type Ground } from './Feet.ts';
import { decay } from './Inertia.ts';
import { bend } from './Limb.ts';
import { J, PARENT } from './Skeleton.ts';
import { folded } from './Choice.ts';
import { mul, turn, wrap } from './quat.ts';

// A body's hands and the load they hold: worked out together, so that neither is ever put where the
// other is not.
//
// The captures say when hands have hold of something (Library.ts `contact`). While they do, the load
// is where the captured hands hold it: between the palms and along them, and for a load that people
// shoulder over the shoulder once the hand that leads is up there, round the front of it on the way.
// While they do not, it lies where it was let go of. It passes from one to the other as a body does
// from one capture to another, by an offset that dies away, and from the hands to the ground on their
// way down. The hands come to its sides just before they take hold and leave them just after they let
// go, so a load of any size is held by its sides, whatever the captured person held.
//
// A load that lies lower than the captured hands go is reached with the whole body: the hips go down
// (`stoop`) as far as a squat, and the back bows for the rest.
//
// A free hand that the capture brings to its own mouth is brought to the figure's, however long the
// figure's arms are.

/** frames before a hold, and after it, over which a hand comes to the load's side and leaves it */
const NEAR = 10;
/** frames before letting go over which the load comes down to the ground */
const LAY = 14;
/** how far off the place it is to lie at a load is still brought there by the hands alone as they lay
 * it (m, rad) */
const AIMED = 0.2, ASKEW = 0.4;
/** seconds in which what a load is off its place in the hands by halves, and off its way up on the
 * shoulder, and what a hand's share in the load is off as it comes to it, and as it leaves it,
 * wherever the body goes on from then */
const SETTLES = 0.2, SWINGS = 0.14, LAG = 0.02, LEAVES = 0.07;
/** how high the leading hand is from its shoulder (legs) as a load begins to go up on it, and as it lies
 * there; how far over the joint and beside the middle of the head it then lies (legs), and how much its
 * front end is down, under the hand on it (rad) */
const RISES = - 0.45, UP = - 0.05, OVER = 0.07, HEAD = 0.11, TIPPED = 0.12;
/** the palms are this far over and behind the middle of what they hold between them (legs) */
const ABOVE = 0.06, BEHIND = 0.05;
/** how high over the ground a load is clear of the feet, and by how much more it gives way to them
 * (legs) */
const FOOT = 0.15;
/** the chest's own depth before its joint (legs) */
const BELLY = 0.14;
/** the share of an arm it is stretched to at most before the body goes lower, and how much lower the
 * shoulders then go (legs): on bent knees until its hips are as low as in a squat, and the rest by bowing,
 * by how much at most (rad); seconds in which what the back is off its bow by halves */
const STRETCH = 0.96, LOWER = 0.55, SQUAT = 0.42, BOWS = 0.9, STRAIGHTENS = 0.07;
/** where the mouth is from the head's joint (legs: up, ahead), and how near it a hand is at it */
const MOUTH = [ 0.03, 0.11 ] as const, AT_MOUTH = 0.32;
/** a hand's share in a load under which it is off it */
const FREE = 0.02;
/** a load this much longer than wide is held along its length; others by any two sides */
const LONG = 1.6;

/** What the hands are fitted to: a body on its feet (`turns`, `places`: legs, from the ground under it). */
export interface Holding {
	library: Library;
	body: Figure;
	place: Readonly<Place>;
	/** the ground under the body (m) */
	height: number;
	turns: Float32Array;
	places: Float32Array;
	/** the capture's joints' places (Feet.ts) */
	captured: Float32Array;
	frame: number;
	mirrored: boolean;
	/** whether its hands are to go for the load, or to let go of it */
	busy: boolean;
	/** how much lower than the capture has it the body is for them already (legs) */
	stooped: number;
	/** frames until they let go (Infinity: they do not), and where the load is to lie then (null:
	 * wherever they bring it) */
	until: number;
	lies: Readonly<Place> | null;
	leftHanded: boolean;
}

/** How a thing lies on the ground, its length along `turn` (rad, 0 along +z) and `long` to each side of its
 * middle (m), into `out`: how high its underside is there, and how much its front end is up (rad). It lies
 * along the ground's rise from one end to the other, on what stands out of it between them. */
export function lieOn( ground: Ground, x: number, z: number, turn: number, long: number, out: Float64Array ): void {

	const dx = Math.sin( turn ) * long, dz = Math.cos( turn ) * long, front = ground( x + dx, z + dz ), back = ground( x - dx, z - dz );
	out[ 0 ] = Math.max( ground( x, z ), ( front + back ) / 2 );
	out[ 1 ] = long > 0 ? Math.atan2( front - back, long * 2 ) : 0;

}

export class Hands {

	/** what the body has to do with: in its hands or on the ground */
	load: Load | null = null;
	held = false;
	/** the middle of the load (world, m), the way its length lies (rad, 0 along +z) and how much its
	 * front end is up */
	readonly at = new Float64Array( 3 );
	turn = 0;
	tip = 0;
	/** how much lower the hips are to go for the hands to reach (legs) */
	stoop = 0;
	// how the load lies in the hands: its length from the line between them (rad)
	private fold = 0;
	// what it is off its place in the hands by (world: x, y, z, turn, tip)
	private readonly gap = new Float64Array( 5 );
	private readonly gapRate = new Float64Array( 5 );
	// how far up on the shoulder it is, from 0 to 1
	private readonly raised = new Float64Array( 1 );
	private readonly raisedRate = new Float64Array( 1 );
	private readonly was = new Float64Array( 5 );
	private known = false;
	private readonly lies = new Float64Array( 2 );
	// the turn it has on the shoulder from the body's
	private over = 0;
	// whether it has let go of the load and its hands are on their way from it still. (A capture's hands
	// may be on theirs where this body, which goes on from there, never held a thing.)
	private leaves = false;
	// each hand's share in the load
	private readonly share = new Float64Array( 2 );
	private readonly shareRate = new Float64Array( 2 );
	private readonly lower = new Float64Array( 1 );
	private readonly lowerRate = new Float64Array( 1 );
	// how far it bows for them (rad)
	private readonly bent = new Float64Array( 1 );
	private readonly bentRate = new Float64Array( 1 );
	// how much lower each shoulder is for the bow (legs)
	private readonly bowed = new Float64Array( 2 );

	/** The hands of a body put somewhere else, holding a load already or empty. */
	reset( load: Load | null, held: boolean ): void {

		this.load = load;
		this.held = held;
		this.known = false;
		this.leaves = held;
		this.stoop = 0;
		this.over = 0;
		for ( const a of [ this.gap, this.gapRate, this.share, this.shareRate, this.lower, this.lowerRate, this.bent, this.bentRate, this.raised, this.raisedRate ] ) a.fill( 0 );
		this.bowed.fill( 0 );
		if ( held ) this.share.fill( 1 );
		if ( load ) this.fold = foldsOf( load ) === 2 ? Math.PI / 2 : 0;

	}

	/** Whether they are off the load. */
	get off(): boolean {

		return ! this.held && Math.max( this.share[ 0 ], this.share[ 1 ] ) < FREE;

	}

	/** Lay the load on the ground, along which its length lies. */
	lay( x: number, z: number, turned: number, ground: Ground ): void {

		this.at[ 0 ] = x;
		this.at[ 2 ] = z;
		this.turn = turned;
		this.rest( ground );
		this.at[ 1 ] = this.lies[ 0 ];
		this.tip = this.lies[ 1 ];

	}

	// how the load lies on the ground under where it is now: how high its middle is, and `lieOn`'s tip
	private rest( ground: Ground ): void {

		const { load, at, lies } = this;
		lieOn( ground, at[ 0 ], at[ 2 ], this.turn, load?.half[ 2 ] ?? 0, lies );
		lies[ 0 ] += load?.half[ 1 ] ?? 0;

	}

	fit( dt: number, by: Holding, ground: Ground ): void {

		const { library, body, place, height, turns, places, captured, frame, mirrored, busy, stooped, until, lies, leftHanded } = by;
		const leg = body.leg, C = Math.cos( place.turn ), S = Math.sin( place.turn ), { load, at, share, gap, gapRate, was } = this;
		palmsOf( turns, places, _p, 0 );
		const lower = Math.min( Math.max( this.lower[ 0 ], 0 ), LOWER );
		let need = 0;
		if ( load ) {

			const holds = library.contact[ frame ] >> 2 > 0, lead = leftHanded ? 0 : 1, joint = ( lead ? J.rightUpperArm : J.leftUpperArm ) * 3;
			// (a long load swings round as it goes up there and comes down: it takes its time)
			const { raised } = this, goes = holds && load.way === 'shoulder' ? smooth( ( _p[ lead * 3 + 1 ] - places[ joint + 1 ] - RISES ) / ( UP - RISES ) ) : 0;
			raised[ 0 ] -= goes;
			if ( this.known && holds ) decay( raised, this.raisedRate, 0, SWINGS, dt );
			else raised[ 0 ] = this.raisedRate[ 0 ] = 0;
			raised[ 0 ] += goes;
			const high = Math.min( Math.max( raised[ 0 ], 0 ), 1 );
			// where the captured hands have it: along them, or over the shoulder
			const across = Math.atan2( _p[ 5 ] - _p[ 2 ], _p[ 0 ] - _p[ 3 ] );
			if ( this.off ) {

				// (by which of its sides is settled before the hands are at it)
				const turned = wrap( this.turn - place.turn - across ), quarter = Math.PI / 2;
				this.fold = foldsOf( load ) === 2 ? Math.sign( turned || 1 ) * quarter : Math.round( turned / quarter ) * quarter;

			}
			const side = Math.abs( Math.cos( this.fold ) ) > 0.5, wide = load.half[ side ? 0 : 2 ] / leg, deep = load.half[ side ? 2 : 0 ] / leg, tall = load.half[ 1 ] / leg;
			const turned = across + this.fold;
			if ( high < 1e-3 || ! this.known ) this.over = turned + folded( - turned, 2 );
			_h[ 0 ] = ( _p[ 0 ] + _p[ 3 ] ) / 2;
			_h[ 1 ] = ( _p[ 1 ] + _p[ 4 ] ) / 2 - Math.min( ABOVE, tall / 2 ) + stooped;
			_h[ 2 ] = ( _p[ 2 ] + _p[ 5 ] ) / 2 + Math.min( BEHIND, deep / 2 );
			// (clear of the belly, unless it is well under it)
			const chest = J.chest * 3, clear = places[ chest + 2 ] + BELLY + deep;
			_h[ 2 ] += Math.max( clear - _h[ 2 ], 0 ) * ( 1 - smooth( ( places[ chest + 1 ] + stooped - _h[ 1 ] - 0.35 ) / 0.2 ) );
			// (and before the feet where it is as low as they are, and where it comes to lie)
			const down = holds ? smooth( 1 - until / LAY ) : 0, low = Math.max( 1 - smooth( ( _h[ 1 ] - tall - FOOT ) / FOOT ), down ), more = low > 0 ? Math.max( past( places, _h[ 0 ], _h[ 2 ], across ) + deep, 0 ) * low : 0;
			_h[ 0 ] += Math.sin( across ) * more;
			_h[ 2 ] += Math.cos( across ) * more;
			if ( high > 0 ) {

				// from before the body to over the shoulder, clear of the head, going round the joint
				const way = lead ? - 1 : 1, aside = way * Math.max( places[ joint ] * way, places[ J.head * 3 ] * way + HEAD + load.half[ 0 ] / leg );
				_h[ 0 ] -= aside;
				_h[ 1 ] -= places[ joint + 1 ] + stooped;
				_h[ 2 ] -= places[ joint + 2 ];
				const far = Math.hypot( _h[ 0 ], _h[ 1 ], _h[ 2 ] ), flat = Math.hypot( _h[ 0 ], _h[ 2 ] ) || 1, now = Math.atan2( _h[ 1 ], flat );
				const rise = now + ( Math.PI / 2 - now ) * high, out = far + ( OVER + tall - far ) * high, c = out * Math.cos( rise ) / flat;
				_h[ 0 ] = _h[ 0 ] * c + aside;
				_h[ 1 ] = out * Math.sin( rise ) + places[ joint + 1 ] + stooped;
				_h[ 2 ] = _h[ 2 ] * c + places[ joint + 2 ];

			}
			_now[ 0 ] = place.x + ( _h[ 0 ] * C + _h[ 2 ] * S ) * leg;
			_now[ 1 ] = height + _h[ 1 ] * leg;
			_now[ 2 ] = place.z + ( _h[ 2 ] * C - _h[ 0 ] * S ) * leg;
			_now[ 3 ] = place.turn + turned + wrap( this.over - turned ) * high;
			_now[ 4 ] = - TIPPED * high * Math.cos( this.over );
			if ( holds ) {

				if ( ! this.held && this.known ) {

					// it is taken from where it lies, at rest there
					for ( let k = 0; k < 3; k ++ ) gap[ k ] = at[ k ] - _now[ k ];
					gap[ 3 ] = wrap( this.turn - _now[ 3 ] );
					gap[ 4 ] = this.tip - _now[ 4 ];
					for ( let k = 0; k < 5; k ++ ) gapRate[ k ] = dt > 0 ? - ( k === 3 ? wrap( _now[ 3 ] - was[ 3 ] ) : _now[ k ] - was[ k ] ) / dt : 0;

				} else for ( let k = 0; k < 5; k ++ ) decay( gap, gapRate, k, SETTLES, dt );
				// and set down on the ground as the hands go down with it
				for ( let k = 0; k < 3; k ++ ) at[ k ] = _now[ k ] + gap[ k ];
				this.turn = _now[ 3 ] + gap[ 3 ];
				this.tip = _now[ 4 ] + gap[ 4 ];
				if ( down > 0 ) {

					if ( lies ) {

						const x = lies.x - at[ 0 ], z = lies.z - at[ 2 ], near = Math.min( AIMED / Math.max( Math.hypot( x, z ), 1e-6 ), 1 ) * down;
						at[ 0 ] += x * near;
						at[ 2 ] += z * near;
						this.turn += Math.min( Math.max( folded( lies.turn - this.turn, foldsOf( load ) ), - ASKEW ), ASKEW ) * down;

					}
					this.rest( ground );
					at[ 1 ] += ( this.lies[ 0 ] - at[ 1 ] ) * down;
					this.tip += ( this.lies[ 1 ] - this.tip ) * down;

				}

			} else if ( this.held ) this.lay( at[ 0 ], at[ 2 ], this.turn, ground );
			this.held = holds;
			was.set( _now );
			this.known = true;

			this.bow( dt, lower - stooped, turns, places, body );

			// the hands on its sides, wherever it now is
			const x = ( at[ 0 ] - place.x ) / leg, z = ( at[ 2 ] - place.z ) / leg, y = ( at[ 1 ] - height ) / leg, mx = x * C - z * S, mz = x * S + z * C;
			const along = this.turn - place.turn - this.fold, ca = Math.cos( along ), sa = Math.sin( along ), apart = Math.hypot( _p[ 0 ] - _p[ 3 ], _p[ 2 ] - _p[ 5 ] ) / 2;
			// (one longer than the hands are apart is held from under it)
			const under = smooth( ( wide - apart - 0.02 ) / 0.1 ), far = wide + ( Math.min( apart, wide ) - wide ) * under;
			const o = frame * 2, any = Math.min( library.grip[ o ], library.grip[ o + 1 ] );
			this.leaves = holds || this.leaves && any < NEAR;
			for ( let i = 0; i < 2; i ++ ) {

				const own = library.grip[ o + ( mirrored ? 1 - i : i ) ];
				const goal = busy || this.leaves ? smooth( 1 - ( any + ( own - any ) * high ) / NEAR ) : 0;
				share[ i ] -= goal;
				if ( dt > 0 ) decay( share, this.shareRate, i, share[ i ] > 0 ? LEAVES : LAG, dt );
				share[ i ] += goal;
				if ( share[ i ] < 1e-3 ) continue;
				const s = i ? - 1 : 1, up = Math.min( ABOVE, tall / 2 ) * ( 1 - under ) - tall * under, back = Math.min( BEHIND, deep / 2 ) * ( 1 - under );
				_t[ 0 ] = mx + ca * far * s - sa * back;
				_t[ 1 ] = y + up;
				_t[ 2 ] = mz - sa * far * s - ca * back;
				if ( high > 1e-3 ) {

					// on the shoulder a hand steadies it on its own side of it, as high and as far
					// along it as the capture has the palm
					const q = i * 3, c2 = Math.cos( this.turn - place.turn ), s2 = Math.sin( this.turn - place.turn );
					const length = Math.min( Math.max( ( _p[ q ] - mx ) * s2 + ( _p[ q + 2 ] - mz ) * c2, - load.half[ 2 ] / leg ), load.half[ 2 ] / leg );
					const axis = y + length * Math.sin( this.tip ), rise = ( _p[ q + 1 ] - axis ) / tall;
					const thick = load.half[ 0 ] / leg, outer = s * c2, round = Math.hypot( outer, rise ) || 1;
					_w[ 0 ] = mx + outer / round * thick * c2 + length * s2;
					_w[ 1 ] = axis + rise / round * tall;
					_w[ 2 ] = mz - outer / round * thick * s2 + length * c2;
					for ( let k = 0; k < 3; k ++ ) _t[ k ] += ( _w[ k ] - _t[ k ] ) * high;

				}
				need = Math.max( need, this.reach( i, _t, share[ i ], stooped, turns, places, body ) );

			}

		} else {

			this.held = false;
			share.fill( 0 );
			this.shareRate.fill( 0 );
			this.bow( dt, lower - stooped, turns, places, body );

		}
		this.lower[ 0 ] -= need;
		if ( dt > 0 ) decay( this.lower, this.lowerRate, 0, 0.06, dt );
		this.lower[ 0 ] += need;
		this.stoop = Math.min( Math.max( this.lower[ 0 ], 0 ), LOWER, Math.max( places[ 1 ] + stooped - SQUAT, 0 ) );
		this.eat( turns, places, captured, body );

	}

	// The body bows until its shoulders are lower by `by` (legs): half of it from the waist and half from
	// the chest, its head held up against it.
	private bow( dt: number, by: number, turns: Float32Array, places: Float32Array, body: Figure ): void {

		const { bowed, bent } = this, s = J.spine * 3, c = J.chest * 3, shoulders = [ J.leftUpperArm * 3, J.rightUpperArm * 3 ];
		bowed.fill( 0 );
		const up = ( places[ shoulders[ 0 ] + 1 ] + places[ shoulders[ 1 ] + 1 ] ) / 2 - places[ c + 1 ], ahead = ( places[ shoulders[ 0 ] + 2 ] + places[ shoulders[ 1 ] + 2 ] ) / 2 - places[ c + 2 ], cu = places[ c + 1 ] - places[ s + 1 ], ca = places[ c + 2 ] - places[ s + 2 ];
		let least = 0, most = by > 0 ? BOWS : 0;
		for ( let n = 0; n < 12 && by > 0; n ++ ) {

			const a = ( least + most ) / 2, falls = up + cu - ( up * Math.cos( a ) - ahead * Math.sin( a ) + cu * Math.cos( a / 2 ) - ca * Math.sin( a / 2 ) );
			if ( falls < by ) least = a;
			else most = a;

		}
		// (as the knees come to bend for it instead, what is left to bow for is gone at once: a back
		// straightens in its own time)
		bent[ 0 ] -= least;
		if ( dt > 0 ) decay( bent, this.bentRate, 0, STRAIGHTENS, dt );
		bent[ 0 ] += least;
		const bows = bent[ 0 ];
		if ( Math.abs( bows ) < 1e-3 ) return;
		for ( let i = 0; i < 2; i ++ ) bowed[ i ] = places[ shoulders[ i ] + 1 ];
		for ( let j = J.spine; j <= J.rightHand; j ++ ) {

			const a = j === J.spine || j === J.head ? bows / 2 : bows, p = PARENT[ j ];
			_q4[ 0 ] = Math.sin( a / 2 );
			_q4[ 3 ] = Math.cos( a / 2 );
			mul( turns, j * 4, _q4, 0, turns, j * 4 );
			if ( j === J.spine ) continue;
			turn( places, j * 3, turns, p * 4, body.offsets, j * 3 );
			for ( let k = 0; k < 3; k ++ ) places[ j * 3 + k ] += places[ p * 3 + k ];

		}
		for ( let i = 0; i < 2; i ++ ) bowed[ i ] -= places[ shoulders[ i ] + 1 ];

	}

	// a palm brought to a point (legs, from the body's place); returns how much lower the body would have
	// to be for the arm to reach it
	private reach( side: number, target: ArrayLike<number>, share: number, stooped: number, turns: Float32Array, places: Float32Array, body: Figure ): number {

		const upper = side ? J.rightUpperArm : J.leftUpperArm, hand = upper + 2, { offsets } = body;
		_w[ 0 ] = side ? - PALM[ 0 ] : PALM[ 0 ];
		_w[ 1 ] = PALM[ 1 ];
		_w[ 2 ] = 0;
		turn( _w, 0, turns, hand * 4, _w, 0 );
		for ( let k = 0; k < 3; k ++ ) _w[ k ] = target[ k ] - _w[ k ];
		const arm = STRETCH * ( Math.hypot( offsets[ upper * 3 + 3 ], offsets[ upper * 3 + 4 ], offsets[ upper * 3 + 5 ] ) + Math.hypot( offsets[ hand * 3 ], offsets[ hand * 3 + 1 ], offsets[ hand * 3 + 2 ] ) );
		const flat = Math.min( Math.hypot( _w[ 0 ] - places[ upper * 3 ], _w[ 2 ] - places[ upper * 3 + 2 ] ), arm * 0.95 );
		// (the body is already as much lower as it was)
		const lower = places[ upper * 3 + 1 ] + stooped + this.bowed[ side ] - _w[ 1 ] - Math.sqrt( arm * arm - flat * flat );
		for ( let k = 0; k < 3; k ++ ) _w[ k ] = places[ hand * 3 + k ] * ( 1 - share ) + _w[ k ] * share;
		bend( turns, places, offsets, upper, upper + 1, hand, _w, [ 0, side ? 1 : - 1, 0 ] );
		return Math.min( Math.max( lower, 0 ), LOWER ) * share;

	}

	private eat( turns: Float32Array, places: Float32Array, captured: Float32Array, body: Figure ): void {

		_w[ 0 ] = 0;
		_w[ 1 ] = MOUTH[ 0 ];
		_w[ 2 ] = MOUTH[ 1 ];
		turn( _m, 0, turns, J.head * 4, _w, 0 );
		palmsOf( turns, captured, _q, 0 );
		for ( let i = 0; i < 2; i ++ ) {

			let far = 0;
			for ( let k = 0; k < 3; k ++ ) {

				_t[ k ] = _q[ i * 3 + k ] - captured[ J.head * 3 + k ] - _m[ k ];
				far += _t[ k ] ** 2;
				_t[ k ] += places[ J.head * 3 + k ] + _m[ k ];

			}
			const near = smooth( ( AT_MOUTH - Math.sqrt( far ) ) / AT_MOUTH * 2 ) * ( 1 - this.share[ i ] );
			if ( near > 1e-3 ) this.reach( i, _t, near, 0, turns, places, body );

		}

	}

}

/** In how many ways round a load is the same to the hands that take it by its sides. */
export function foldsOf( { half }: Load ): number {

	return Math.max( half[ 0 ], half[ 2 ] ) > Math.min( half[ 0 ], half[ 2 ] ) * LONG ? 2 : 4;

}

const _p = new Float64Array( 6 ), _q = new Float64Array( 6 ), _h = new Float64Array( 3 ), _t = new Float64Array( 3 ), _w = new Float64Array( 3 ), _m = new Float64Array( 3 ), _now = new Float64Array( 5 ), _q4 = new Float64Array( 4 );

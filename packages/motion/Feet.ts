import type { Place, Figure } from './Performer.ts';
import type { Pose } from './Library.ts';
import { decay } from './Inertia.ts';
import { bend } from './Limb.ts';
import { chain, COUNT, J, STANDARD } from './Skeleton.ts';
import { turn } from './quat.ts';

// A body's feet on the ground as it lies: each stands on its own ground, and the legs are bent to them.
//
// A foot stands or is in the air. Where the capture's foot stands, the body's does, where it came down,
// and does not move until the capture's is lifted. When the body goes on by another capture its feet
// may stand elsewhere than that one's: near enough they stay, and otherwise step there, one after the
// other. So no foot is ever drawn over the ground.

/** legs: a foot that stands further than this from the capture's steps there, and waits for the other to
 * stand first unless it is as far again */
const SLIP = 0.15;
/** such a step's seconds, and how high it goes (legs): at least, for each leg of its length, and at most;
 * and the seconds in which the foot is half way to that height */
const STEP = 0.28, LOW = 0.03, HIGH = 0.25, MOST = 0.09, LIFTS = 0.03;
/** how slow the capture's foot goes (m/s) once it is put down, and the seconds in which what a foot in the
 * air is off the capture's by halves */
const LANDS = 0.4, FREE = 0.11;
/** how high the hips are (legs) once a body is wholly down on the ground (on its feet from twice that),
 * and the steepest it leans (m a metre) */
const DOWN = 0.3, STEEP = 0.6;
/** the share of its length up to which a leg is as straight as the captured one, and to which it is stretched
 * before the hips go lower: nearer to its whole length the least shift of a foot would jerk the knee */
const STRAIGHT = 0.985;

export const smooth = ( t: number ) => t <= 0 ? 0 : t >= 1 ? 1 : t * t * ( 3 - 2 * t );

export type Ground = ( x: number, z: number ) => number;

/** What the feet are fitted to: the figure, where it is, and its pose, written into `turns` and `places`
 * (legs, from the ground under the body). */
export interface Stepping {
	body: Figure;
	place: Readonly<Place>;
	pose: Pose;
	turns: Float32Array;
	places: Float32Array;
	/** how the capture goes, seen from the place (m/s), and by how much longer than its steps the
	 * body's are */
	going: ArrayLike<number>;
	stride: number;
	/** the capture's planted feet (1 the left, 2 the right), and how much higher than the ground under its
	 * root each foot's own is (legs) */
	planted: number;
	treads: ArrayLike<number>;
	/** how much lower the hips are to go for the hands' sake (legs) */
	stoop: number;
}

export class Feet {

	/** the ground under the body (m) */
	height = 0;
	/** how much lower the hips went for the hands (legs) */
	stooped = 0;
	/** Performer.ts `tilt` */
	readonly tilt = new Float64Array( 2 );
	/** the capture's joints' places (legs): the standard body's */
	readonly captured = new Float32Array( COUNT * 3 );
	/** whether each foot stands, and what it is off the capture's by (world: x, z in m) */
	readonly planted = [ false, false ];
	readonly foot = [ new Float64Array( 2 ), new Float64Array( 2 ) ];
	private readonly footRate = [ new Float64Array( 2 ), new Float64Array( 2 ) ];
	// where its toes stand (world)
	private readonly stood = [ new Float64Array( 2 ), new Float64Array( 2 ) ];
	private readonly raw = [ new Float64Array( 2 ), new Float64Array( 2 ) ];
	// how far through a step of its own a foot is (-1: in none), and what it was off by at its start
	private readonly step = [ - 1, - 1 ];
	private readonly stepFrom = [ new Float64Array( 2 ), new Float64Array( 2 ) ];
	private readonly lift = new Float64Array( 2 );
	private readonly liftRate = new Float64Array( 2 );
	private readonly under = new Float64Array( 2 );
	private readonly underRate = new Float64Array( 2 );
	private readonly drop = new Float64Array( 1 );
	private readonly dropRate = new Float64Array( 1 );
	private readonly rise = new Float64Array( 2 );
	private readonly riseRate = new Float64Array( 2 );
	private fresh = true;

	/** The feet of a body put somewhere else. */
	reset(): void {

		for ( const a of [ ...this.foot, ...this.footRate, this.underRate, this.lift, this.liftRate, this.drop, this.dropRate, this.riseRate ] ) a.fill( 0 );
		this.planted.fill( false );
		this.step.fill( - 1 );
		this.fresh = true;

	}

	fit( dt: number, { body, place, pose, turns, places, going, stride, planted: bits, treads, stoop }: Stepping, ground: Ground ): void {

		const leg = body.leg, own = STANDARD, C = Math.cos( place.turn ), S = Math.sin( place.turn ), { captured } = this;
		// the capture's body, for where its feet are
		captured.set( pose.hips );
		chain( pose.turns, own, turns, captured );
		// the figure's
		const hips = _hips;
		for ( let k = 0; k < 3; k ++ ) hips[ k ] = pose.hips[ k ];
		const X = ( x: number, z: number ) => place.x + ( x * C + z * S ) * leg, Z = ( x: number, z: number ) => place.z + ( z * C - x * S ) * leg;
		// (how far the body is on its feet: down on the ground it takes no steps, and has nowhere lower to go)
		const up = smooth( ( hips[ 1 ] - DOWN ) / DOWN );
		this.lean( dt, body, place, ground, 1 - up );
		const { tilt } = this;
		let low = 0;
		for ( let i = 0; i < 2; i ++ ) {

			const ankle = i ? J.rightFoot : J.leftFoot, toes = i ? J.rightToes : J.leftToes, thigh = i ? J.rightUpperLeg : J.leftUpperLeg, target = _feet[ i ], off = this.foot[ i ], offRate = this.footRate[ i ], stood = this.stood[ i ];
			// where the figure's foot turns about, its sole on the ground the capture's is on: as far
			// aside as its own hips are wide
			const wide = body.offsets[ thigh * 3 ] - own[ thigh * 3 ];
			_v[ 0 ] = 0;
			_v[ 1 ] = body.ankle?.[ 0 ] ?? 0;
			_v[ 2 ] = body.ankle?.[ 1 ] ?? 0;
			turn( _v, 0, turns, ankle * 4, _v, 0 );
			for ( let k = 0; k < 3; k ++ ) target[ k ] = captured[ ankle * 3 + k ] + _v[ k ] + ( k === 0 ? wide : 0 );
			target[ 1 ] -= treads[ i ];
			const pace = Math.hypot( going[ 0 ], going[ 1 ] );
			if ( pace > 1e-3 ) {

				const ux = going[ 0 ] / pace, uz = going[ 1 ] / pace, more = ( ( target[ 0 ] - hips[ 0 ] ) * ux + ( target[ 2 ] - hips[ 2 ] ) * uz ) * stride * up;
				target[ 0 ] += ux * more;
				target[ 2 ] += uz * more;

			}
			turn( _v, 0, turns, ankle * 4, body.offsets, toes * 3 );
			// the toes in the world, and the ground there and under the ankle
			const tx = X( target[ 0 ] + _v[ 0 ], target[ 2 ] + _v[ 2 ] ), tz = Z( target[ 0 ] + _v[ 0 ], target[ 2 ] + _v[ 2 ] );
			const on = ( bits >> i & 1 ) === 1, raw = this.raw[ i ];
			const rx = this.fresh ? 0 : ( tx - raw[ 0 ] ) / dt, rz = this.fresh ? 0 : ( tz - raw[ 1 ] ) / dt;
			raw[ 0 ] = tx;
			raw[ 1 ] = tz;
			const speed = Math.hypot( rx, rz );
			let lift = 0;
			if ( ! on ) {

				this.planted[ i ] = false;
				this.step[ i ] = - 1;

			} else if ( this.planted[ i ] ) {

				const slip = Math.hypot( stood[ 0 ] - tx, stood[ 1 ] - tz ) / leg;
				if ( slip > SLIP && ( this.planted[ 1 - i ] || slip > SLIP * 2 ) ) {

					this.planted[ i ] = false;
					this.step[ i ] = 0;

				}

			} else if ( this.step[ i ] < 0 && ( this.fresh || Math.hypot( off[ 0 ], off[ 1 ] ) > SLIP * leg ) ) this.step[ i ] = this.fresh ? 1 : 0;
			if ( this.step[ i ] === 0 ) this.stepFrom[ i ].set( off.subarray( 0, 2 ) );
			if ( on && ! this.planted[ i ] && speed < LANDS && ( this.step[ i ] < 0 || this.step[ i ] >= 1 ) ) {

				stood[ 0 ] = tx + off[ 0 ];
				stood[ 1 ] = tz + off[ 1 ];
				this.planted[ i ] = true;
				this.step[ i ] = - 1;

			}
			if ( this.planted[ i ] ) {

				const nx = stood[ 0 ] - tx, nz = stood[ 1 ] - tz;
				offRate[ 0 ] = this.fresh ? 0 : ( nx - off[ 0 ] ) / dt;
				offRate[ 1 ] = this.fresh ? 0 : ( nz - off[ 1 ] ) / dt;
				off[ 0 ] = nx;
				off[ 1 ] = nz;

			} else if ( this.step[ i ] >= 0 ) {

				const from = this.stepFrom[ i ], t = this.step[ i ] = Math.min( this.step[ i ] + dt / STEP, 1 ), left = 1 - t * t * t * ( t * ( t * 6 - 15 ) + 10 );
				for ( let k = 0; k < 2; k ++ ) {

					offRate[ k ] = ( from[ k ] * left - off[ k ] ) / dt;
					off[ k ] = from[ k ] * left;

				}
				lift = Math.min( LOW + HIGH * Math.hypot( from[ 0 ], from[ 1 ] ) / leg, MOST ) * Math.sin( Math.PI * t ) ** 0.8;

			} else {

				decay( off, offRate, 0, FREE, dt );
				decay( off, offRate, 1, FREE, dt );
				// (the capture's foot is down, but it is still on its way there)
				if ( on ) lift = LOW;

			}
			this.lift[ i ] -= lift;
			decay( this.lift, this.liftRate, i, LIFTS, dt );
			this.lift[ i ] += lift;
			target[ 1 ] += this.lift[ i ];
			if ( body.tip ) {

				_w[ 0 ] = 0;
				_w[ 1 ] = body.tip[ 0 ];
				_w[ 2 ] = body.tip[ 1 ];
				turn( _w, 0, turns, ankle * 4, _w, 0 );
				target[ 1 ] += Math.max( - ( target[ 1 ] + _w[ 1 ] ), 0 );

			}
			target[ 0 ] += ( off[ 0 ] * C - off[ 1 ] * S ) / leg;
			target[ 2 ] += ( off[ 0 ] * S + off[ 1 ] * C ) / leg;
			const fx = target[ 0 ] + _v[ 0 ], fz = target[ 2 ] + _v[ 2 ];
			this.ease( i, ground( X( fx, fz ), Z( fx, fz ) ) - ( fz * tilt[ 0 ] + fx * tilt[ 1 ] ) * leg, dt );
			low += this.under[ i ] / 2;

		}
		this.height = low;
		// each foot by its own ground, and the hips lower where a leg would not reach
		let need = 0;
		for ( let i = 0; i < 2; i ++ ) {

			const thigh = i ? J.rightUpperLeg : J.leftUpperLeg, target = _feet[ i ];
			target[ 1 ] += ( this.under[ i ] - low ) / leg;
			turn( _v, 0, turns, 0, body.offsets, thigh * 3 );
			const x = target[ 0 ] - hips[ 0 ] - _v[ 0 ], z = target[ 2 ] - hips[ 2 ] - _v[ 2 ], y = hips[ 1 ] + _v[ 1 ] - target[ 1 ];
			const length = lengthOf( body.offsets, thigh );
			const most = length * STRAIGHT, flat = Math.min( Math.hypot( x, z ), most * 0.995 ), far = Math.hypot( flat, y );
			if ( far > most ) need = Math.max( need, y - Math.sqrt( most ** 2 - flat * flat ) );

		}
		need *= up;
		this.drop[ 0 ] -= need;
		if ( this.fresh ) this.drop[ 0 ] = 0;
		else decay( this.drop, this.dropRate, 0, 0.08, dt );
		this.drop[ 0 ] += need;
		this.stooped = stoop * up;
		hips[ 1 ] -= Math.max( this.drop[ 0 ], 0 ) + this.stooped;

		places.set( hips );
		chain( pose.turns, body.offsets, turns, places );
		for ( let i = 0; i < 2; i ++ ) {

			const thigh = i ? J.rightUpperLeg : J.leftUpperLeg;
			bend( turns, places, body.offsets, thigh, thigh + 1, thigh + 2, _feet[ i ], [ 1, 0, 0 ], Math.min( legOf( captured, thigh ), STRAIGHT ) * lengthOf( body.offsets, thigh ) );
			turn( places, ( thigh + 3 ) * 3, turns, ( thigh + 2 ) * 4, body.offsets, ( thigh + 3 ) * 3 );
			for ( let k = 0; k < 3; k ++ ) places[ ( thigh + 3 ) * 3 + k ] += places[ ( thigh + 2 ) * 3 + k ];

		}
		this.fresh = false;

	}

	// how the ground rises under a body that is down on it, by `share`
	private lean( dt: number, body: Figure, place: Readonly<Place>, ground: Ground, share: number ): void {

		const { tilt, rise, riseRate } = this;
		if ( share > 0 || rise[ 0 ] || rise[ 1 ] ) {

			const h = 0.45 * body.leg, s = Math.sin( place.turn ) * h, c = Math.cos( place.turn ) * h;
			const { x, z } = place, most = ( v: number ) => Math.min( Math.max( v / h / 2, - STEEP ), STEEP );
			const now = [ most( ground( x + s, z + c ) - ground( x - s, z - c ) ), most( ground( x + c, z - s ) - ground( x - c, z + s ) ) ];
			for ( let k = 0; k < 2; k ++ ) {

				rise[ k ] -= now[ k ];
				if ( this.fresh ) rise[ k ] = riseRate[ k ] = 0;
				else decay( rise, riseRate, k, 0.15, dt );
				rise[ k ] += now[ k ];

			}

		}
		tilt[ 0 ] = rise[ 0 ] * share;
		tilt[ 1 ] = rise[ 1 ] * share;

	}

	// the ground under a foot, without a jump where it steps up or down
	private ease( i: number, height: number, dt: number ): void {

		if ( this.fresh ) {

			this.under[ i ] = height;
			this.underRate[ i ] = 0;
			return;

		}
		this.under[ i ] -= height;
		decay( this.under, this.underRate, i, 0.06, dt );
		this.under[ i ] += height;

	}

}

/** how long a body's leg is, from its `thigh` on, and how far the standard body's is stretched, of its length */
const lengthOf = ( o: ArrayLike<number>, thigh: number ) => Math.hypot( o[ thigh * 3 + 3 ], o[ thigh * 3 + 4 ], o[ thigh * 3 + 5 ] ) + Math.hypot( o[ thigh * 3 + 6 ], o[ thigh * 3 + 7 ], o[ thigh * 3 + 8 ] );
const legOf = ( at: ArrayLike<number>, thigh: number ) => Math.min( Math.hypot( at[ thigh * 3 + 6 ] - at[ thigh * 3 ], at[ thigh * 3 + 7 ] - at[ thigh * 3 + 1 ], at[ thigh * 3 + 8 ] - at[ thigh * 3 + 2 ] ) / LEG, 1 );
const LEG = lengthOf( STANDARD, J.leftUpperLeg );

const _v = new Float64Array( 3 ), _w = new Float64Array( 3 ), _hips = new Float64Array( 3 ), _feet = [ new Float64Array( 3 ), new Float64Array( 3 ) ];

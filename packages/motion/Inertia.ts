import { COUNT } from './Skeleton.ts';
import type { Pose } from './Library.ts';
import { fromVector, mul, toVector, type Floats } from './quat.ts';

// A body's inertia: the one place where a motion passes into another.
//
// When the capture a body follows changes, the body does not. What it differs by from the new
// capture, in where each joint is and in how fast it turns, is kept as an offset, and the offset
// dies away as a critically damped spring does. So a pose never jumps and neither does its speed,
// whatever the two motions are, and only one capture is ever played at a time
// (Bollo, "Inertialization: High-Performance Animation Transitions in Gears of War", GDC 2018, in
// the spring form of Holden, "Spring-It-On: The Game Developer's Spring-Roll-Call", 2021).

const LN2 = 0.6931471805599453;
/** seconds in which the offset of two near poses, and of two far apart, halves */
const NEAR = 0.07, FAR = 0.2;
/** the mean turn of the joints (rad) from which two poses are far apart */
const APART = 0.6;

const _a = new Float64Array( 4 ), _b = new Float64Array( 4 ), _v = new Float64Array( 3 );

/** How fast a pose changes: each joint's turning (rad/s, about its parent's axes) and the hips' going
 * (legs a second). */
export interface Rates { turns: Float32Array; hips: Float32Array }
export const newRates = (): Rates => ( { turns: new Float32Array( COUNT * 3 ), hips: new Float32Array( 3 ) } );

/** The rates between two poses `dt` seconds apart. */
export function ratesOf( before: Pose, after: Pose, dt: number, out: Rates ): void {

	for ( let j = 0; j < COUNT; j ++ ) {

		const o = j * 4;
		_a.set( [ - before.turns[ o ], - before.turns[ o + 1 ], - before.turns[ o + 2 ], before.turns[ o + 3 ] ] );
		mul( _b, 0, after.turns, o, _a, 0 );
		toVector( _v, 0, _b, 0 );
		for ( let k = 0; k < 3; k ++ ) out.turns[ j * 3 + k ] = _v[ k ] / dt;

	}
	for ( let k = 0; k < 3; k ++ ) out.hips[ k ] = ( after.hips[ k ] - before.hips[ k ] ) / dt;

}

/** A critically damped spring's step toward nothing, in place: `x` and its rate `v`. */
export function decay( x: Floats, v: Floats, i: number, half: number, dt: number ): void {

	const w = 2 * LN2 / half, y = v[ i ] + x[ i ] * w, e = Math.exp( - w * dt );
	x[ i ] = e * ( x[ i ] + y * dt );
	v[ i ] = e * ( v[ i ] - y * w * dt );

}

export class Inertia {

	private readonly turns = new Float64Array( COUNT * 3 );
	private readonly rates = new Float64Array( COUNT * 3 );
	private readonly hips = new Float64Array( 3 );
	private readonly hipsRate = new Float64Array( 3 );
	private half = NEAR;

	reset(): void {

		for ( const a of [ this.turns, this.rates, this.hips, this.hipsRate ] ) a.fill( 0 );

	}

	/** From the capture `was` to the capture `is`, each a pose and its rates at this moment. Returns
	 * the seconds in which the difference halves. */
	pass( was: Pose, wasRates: Rates, is: Pose, isRates: Rates ): number {

		let apart = 0;
		for ( let j = 0; j < COUNT; j ++ ) {

			const o = j * 4, t = j * 3;
			fromVector( _a, 0, this.turns, t );
			mul( _a, 0, _a, 0, was.turns, o );
			_b.set( [ - is.turns[ o ], - is.turns[ o + 1 ], - is.turns[ o + 2 ], is.turns[ o + 3 ] ] );
			mul( _a, 0, _a, 0, _b, 0 );
			toVector( this.turns, t, _a, 0 );
			for ( let k = 0; k < 3; k ++ ) this.rates[ t + k ] += wasRates.turns[ t + k ] - isRates.turns[ t + k ];
			apart += Math.hypot( this.turns[ t ], this.turns[ t + 1 ], this.turns[ t + 2 ] ) / COUNT;

		}
		for ( let k = 0; k < 3; k ++ ) {

			this.hips[ k ] += was.hips[ k ] - is.hips[ k ];
			this.hipsRate[ k ] += wasRates.hips[ k ] - isRates.hips[ k ];

		}
		return this.half = NEAR + ( FAR - NEAR ) * Math.min( apart / APART, 1 );

	}

	step( dt: number ): void {

		for ( let i = 0; i < COUNT * 3; i ++ ) decay( this.turns, this.rates, i, this.half, dt );
		for ( let k = 0; k < 3; k ++ ) decay( this.hips, this.hipsRate, k, this.half, dt );

	}

	/** The body's pose: the capture's, and what is left of the difference. */
	apply( pose: Pose ): void {

		for ( let j = 0; j < COUNT; j ++ ) {

			fromVector( _a, 0, this.turns, j * 3 );
			mul( pose.turns, j * 4, _a, 0, pose.turns, j * 4 );

		}
		for ( let k = 0; k < 3; k ++ ) pose.hips[ k ] += this.hips[ k ];

	}

}

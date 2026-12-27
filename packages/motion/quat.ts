// Turns and vectors in flat arrays: the motion package's arithmetic.
//
// A body has some twenty joints and is posed every frame, so nothing here allocates: every function
// writes into an array at an offset. A quaternion is x, y, z, w. An output may be one of the inputs.

export type Floats = Float32Array | Float64Array | number[];

/** out = a b: b's turn, then a's. */
export function mul( out: Floats, o: number, a: ArrayLike<number>, i: number, b: ArrayLike<number>, j: number ): void {

	const ax = a[ i ], ay = a[ i + 1 ], az = a[ i + 2 ], aw = a[ i + 3 ];
	const bx = b[ j ], by = b[ j + 1 ], bz = b[ j + 2 ], bw = b[ j + 3 ];
	out[ o ] = aw * bx + ax * bw + ay * bz - az * by;
	out[ o + 1 ] = aw * by - ax * bz + ay * bw + az * bx;
	out[ o + 2 ] = aw * bz + ax * by - ay * bx + az * bw;
	out[ o + 3 ] = aw * bw - ax * bx - ay * by - az * bz;

}

/** out = a^-1 b: b as seen from a. */
export function from( out: Floats, o: number, a: ArrayLike<number>, i: number, b: ArrayLike<number>, j: number ): void {

	const ax = - a[ i ], ay = - a[ i + 1 ], az = - a[ i + 2 ], aw = a[ i + 3 ];
	const bx = b[ j ], by = b[ j + 1 ], bz = b[ j + 2 ], bw = b[ j + 3 ];
	out[ o ] = aw * bx + ax * bw + ay * bz - az * by;
	out[ o + 1 ] = aw * by - ax * bz + ay * bw + az * bx;
	out[ o + 2 ] = aw * bz + ax * by - ay * bx + az * bw;
	out[ o + 3 ] = aw * bw - ax * bx - ay * by - az * bz;

}

/** out = q v q^-1. */
export function turn( out: Floats, o: number, q: ArrayLike<number>, i: number, v: ArrayLike<number>, j: number ): void {

	const x = q[ i ], y = q[ i + 1 ], z = q[ i + 2 ], w = q[ i + 3 ], vx = v[ j ], vy = v[ j + 1 ], vz = v[ j + 2 ];
	const tx = 2 * ( y * vz - z * vy ), ty = 2 * ( z * vx - x * vz ), tz = 2 * ( x * vy - y * vx );
	out[ o ] = vx + w * tx + y * tz - z * ty;
	out[ o + 1 ] = vy + w * ty + z * tx - x * tz;
	out[ o + 2 ] = vz + w * tz + x * ty - y * tx;

}

/** out = q^-1 v q: v as seen from q. */
export function seenFrom( out: Floats, o: number, q: ArrayLike<number>, i: number, v: ArrayLike<number>, j: number ): void {

	const x = - q[ i ], y = - q[ i + 1 ], z = - q[ i + 2 ], w = q[ i + 3 ], vx = v[ j ], vy = v[ j + 1 ], vz = v[ j + 2 ];
	const tx = 2 * ( y * vz - z * vy ), ty = 2 * ( z * vx - x * vz ), tz = 2 * ( x * vy - y * vx );
	out[ o ] = vx + w * tx + y * tz - z * ty;
	out[ o + 1 ] = vy + w * ty + z * tx - x * tz;
	out[ o + 2 ] = vz + w * tz + x * ty - y * tx;

}

export function normalize( q: Floats, o: number ): void {

	const l = Math.hypot( q[ o ], q[ o + 1 ], q[ o + 2 ], q[ o + 3 ] ) || 1;
	for ( let k = 0; k < 4; k ++ ) q[ o + k ] /= l;

}

/** A turn as the axis times the angle (rad), the shorter way. */
export function toVector( out: Floats, o: number, q: ArrayLike<number>, i: number ): void {

	const s = q[ i + 3 ] < 0 ? - 1 : 1, l = Math.hypot( q[ i ], q[ i + 1 ], q[ i + 2 ] );
	const k = l < 1e-8 ? 2 * s : 2 * Math.atan2( l, s * q[ i + 3 ] ) / l * s;
	out[ o ] = q[ i ] * k;
	out[ o + 1 ] = q[ i + 1 ] * k;
	out[ o + 2 ] = q[ i + 2 ] * k;

}

export function fromVector( out: Floats, o: number, v: ArrayLike<number>, i: number ): void {

	const x = v[ i ], y = v[ i + 1 ], z = v[ i + 2 ], a = Math.hypot( x, y, z ), k = a < 1e-8 ? 0.5 : Math.sin( a / 2 ) / a;
	out[ o ] = x * k;
	out[ o + 1 ] = y * k;
	out[ o + 2 ] = z * k;
	out[ o + 3 ] = Math.cos( a / 2 );

}

/** So much of a turn, about the same axis, the shorter way. */
export function partOf( out: Floats, o: number, q: ArrayLike<number>, i: number, share: number ): void {

	toVector( _v, 0, q, i );
	for ( let k = 0; k < 3; k ++ ) _v[ k ] *= share;
	fromVector( out, o, _v, 0 );

}

/** Adds a turn, `by` times, to a sum of turns that are all no further than half round from `like`: their mean, once that is
 * normalized. (A turn is written in two ways, one the other's opposite: each is taken as it is the nearer to `like`.) */
export function addTurn( sum: Floats, o: number, q: ArrayLike<number>, i: number, like: ArrayLike<number>, j: number, by: number ): void {

	const s = q[ i ] * like[ j ] + q[ i + 1 ] * like[ j + 1 ] + q[ i + 2 ] * like[ j + 2 ] + q[ i + 3 ] * like[ j + 3 ] < 0 ? - by : by;
	for ( let k = 0; k < 4; k ++ ) sum[ o + k ] += q[ i + k ] * s;

}

const _v = new Float64Array( 3 );

/** The least turn that brings the direction a onto b (unit vectors). */
export function between( out: Floats, o: number, a: ArrayLike<number>, i: number, b: ArrayLike<number>, j: number ): void {

	const ax = a[ i ], ay = a[ i + 1 ], az = a[ i + 2 ], bx = b[ j ], by = b[ j + 1 ], bz = b[ j + 2 ];
	const w = 1 + ax * bx + ay * by + az * bz;
	if ( w < 1e-6 ) {

		// opposite: half a turn about any axis square to a
		const flat = Math.abs( ax ) > Math.abs( az );
		out[ o ] = flat ? - ay : 0;
		out[ o + 1 ] = flat ? ax : - az;
		out[ o + 2 ] = flat ? 0 : ay;
		out[ o + 3 ] = 0;

	} else {

		out[ o ] = ay * bz - az * by;
		out[ o + 1 ] = az * bx - ax * bz;
		out[ o + 2 ] = ax * by - ay * bx;
		out[ o + 3 ] = w;

	}
	normalize( out, o );

}

/** An angle brought into [ -pi, pi ). */
export const wrap = ( a: number ): number => a - 2 * Math.PI * Math.floor( a / ( 2 * Math.PI ) + 0.5 );

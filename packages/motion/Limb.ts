import { between, mul, turn, type Floats } from './quat.ts';

// A limb of two bones bent so that its end comes to a point: a leg to where its foot stands, an arm
// to what its hand holds.
//
// A knee and an elbow are hinges, and which way one lies goes with the bone above it. So the limb is opened or
// closed about that alone, until it is as long as the way to the point, and then turned as one to point there:
// its middle joint stays out to the side it is on, however straight the limb is. A point it can only just
// reach is approached softly, so a limb never snaps straight; one that is let be as long as it is in the
// capture stays so, however straight.

/** the share of a limb's length over which it nears its whole length, and the least it leaves of it */
const SOFT = 0.08, LEAST = 2e-4;

const _q = new Float64Array( 4 ), _u = new Float64Array( 3 ), _w = new Float64Array( 3 ), _x = new Float64Array( 3 ), _h = new Float64Array( 3 );

const unit = ( v: Float64Array ) => {

	const l = Math.hypot( v[ 0 ], v[ 1 ], v[ 2 ] ) || 1;
	for ( let k = 0; k < 3; k ++ ) v[ k ] /= l;

};
const dot = ( a: Float64Array, b: Float64Array ): number => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ];

/** How far a limb of a length, let be as long as `own`, reaches toward a point `far` away. */
function reach( far: number, length: number, own: number ): number {

	const soft = Math.max( Math.min( length * SOFT, length - own ), length * LEAST ), near = length - soft;
	return far <= near ? far : length - soft * Math.exp( - ( far - near ) / soft );

}

/**
 * Turns and places are the whole body's, in one space (Skeleton.ts `chain`): `root`, `mid` and `end`
 * the limb's joints in it, `offsets` the joints' places from their parents. `target`: where the end
 * is to come. `hinge`: the axis the middle joint bends about at the T pose, to the side a
 * person's does. The end keeps its own turn. The turns of `root` and `mid`, and the places of `mid` and
 * `end`, are written. `own`: how long the limb may be without being held back from it; as long as it is, if not said.
 */
export function bend( turns: Floats, places: Floats, offsets: ArrayLike<number>, root: number, mid: number, end: number, target: ArrayLike<number>, hinge: readonly [ number, number, number ], own?: number ): void {

	const upper = _u, lower = _w;
	turn( upper, 0, turns, root * 4, offsets, mid * 3 );
	turn( lower, 0, turns, mid * 4, offsets, end * 3 );
	turn( _h, 0, turns, root * 4, hinge, 0 );
	const aa = dot( upper, upper ), bb = dot( lower, lower ), ab = dot( upper, lower ), a = Math.sqrt( aa ), b = Math.sqrt( bb );
	const way = Math.hypot( target[ 0 ] - places[ root * 3 ], target[ 1 ] - places[ root * 3 + 1 ], target[ 2 ] - places[ root * 3 + 2 ] );
	const far = Math.max( reach( way, a + b, own ?? Math.sqrt( aa + bb + 2 * ab ) ), Math.abs( a - b ) * 1.02 );
	// how far about the hinge the lower bone is from the upper one, and is to be for the limb to be so long (what of
	// them is along the hinge stays)
	const u = dot( upper, _h ), l = dot( lower, _h );
	const is = Math.atan2( _h[ 0 ] * ( upper[ 1 ] * lower[ 2 ] - upper[ 2 ] * lower[ 1 ] ) + _h[ 1 ] * ( upper[ 2 ] * lower[ 0 ] - upper[ 0 ] * lower[ 2 ] ) + _h[ 2 ] * ( upper[ 0 ] * lower[ 1 ] - upper[ 1 ] * lower[ 0 ] ), ab - u * l );
	const want = Math.acos( Math.min( Math.max( ( ( far * far - aa - bb ) / 2 - u * l ) / Math.sqrt( ( aa - u * u ) * ( bb - l * l ) ), - 1 ), 1 ) );
	const s = Math.sin( ( want - is ) / 2 );
	for ( let k = 0; k < 3; k ++ ) _q[ k ] = _h[ k ] * s;
	_q[ 3 ] = Math.cos( ( want - is ) / 2 );
	mul( turns, mid * 4, _q, 0, turns, mid * 4 );
	// and turned as one toward the point
	turn( lower, 0, turns, mid * 4, offsets, end * 3 );
	for ( let k = 0; k < 3; k ++ ) {

		_x[ k ] = upper[ k ] + lower[ k ];
		_w[ k ] = target[ k ] - places[ root * 3 + k ];

	}
	unit( _x );
	unit( _w );
	between( _q, 0, _x, 0, _w, 0 );
	mul( turns, root * 4, _q, 0, turns, root * 4 );
	mul( turns, mid * 4, _q, 0, turns, mid * 4 );
	turn( places, mid * 3, turns, root * 4, offsets, mid * 3 );
	for ( let k = 0; k < 3; k ++ ) places[ mid * 3 + k ] += places[ root * 3 + k ];
	turn( places, end * 3, turns, mid * 4, offsets, end * 3 );
	for ( let k = 0; k < 3; k ++ ) places[ end * 3 + k ] += places[ mid * 3 + k ];

}

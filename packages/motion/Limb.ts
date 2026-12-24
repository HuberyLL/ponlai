import { between, mul, turn, type Floats } from './quat.ts';

// A limb of two bones bent so that its end comes to a point: a leg to where its foot stands, an arm
// to what its hand holds.
//
// The limb keeps the way it bends in the capture: it is opened or closed at its middle joint, about
// the axis it already bends about, until it is as long as the way to the point, and then turned as
// one to point there. A point it can only just reach is approached softly, so a limb never snaps
// straight; one that is let be as long as it is in the capture stays so, however straight.

/** the share of a limb's length over which it nears its whole length, and the least it leaves of it */
const SOFT = 0.08, LEAST = 2e-4;

const _q = new Float64Array( 4 ), _u = new Float64Array( 3 ), _w = new Float64Array( 3 ), _x = new Float64Array( 3 );

const unit = ( v: Float64Array ) => {

	const l = Math.hypot( v[ 0 ], v[ 1 ], v[ 2 ] ) || 1;
	for ( let k = 0; k < 3; k ++ ) v[ k ] /= l;
	return l;

};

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
	const a = unit( upper ), b = unit( lower );
	const way = Math.hypot( target[ 0 ] - places[ root * 3 ], target[ 1 ] - places[ root * 3 + 1 ], target[ 2 ] - places[ root * 3 + 2 ] );
	// the angle between the bones now, and the one at which the limb is as long as it reaches
	const cos = Math.min( Math.max( upper[ 0 ] * lower[ 0 ] + upper[ 1 ] * lower[ 1 ] + upper[ 2 ] * lower[ 2 ], - 1 ), 1 );
	const far = Math.max( reach( way, a + b, own ?? Math.sqrt( a * a + b * b + 2 * a * b * cos ) ), Math.abs( a - b ) * 1.02 );
	const want = Math.acos( Math.min( Math.max( ( far * far - a * a - b * b ) / ( 2 * a * b ), - 1 ), 1 ) );
	// the axis it bends about: the bones' own, held to the hinge where they are nearly in line
	// (as the upper bone has the hinge: a forearm turns about its own length with its hand)
	turn( _x, 0, turns, root * 4, hinge, 0 );
	const cx = upper[ 1 ] * lower[ 2 ] - upper[ 2 ] * lower[ 1 ], cy = upper[ 2 ] * lower[ 0 ] - upper[ 0 ] * lower[ 2 ], cz = upper[ 0 ] * lower[ 1 ] - upper[ 1 ] * lower[ 0 ];
	// (bent backwards a little, as a capture may have a straight limb, it is brought to bend its own way)
	const side = cx * _x[ 0 ] + cy * _x[ 1 ] + cz * _x[ 2 ] < 0 ? - 1 : 1, open = want - Math.acos( cos ) * side;
	_x[ 0 ] = cx * side + _x[ 0 ] * 0.15;
	_x[ 1 ] = cy * side + _x[ 1 ] * 0.15;
	_x[ 2 ] = cz * side + _x[ 2 ] * 0.15;
	unit( _x );
	const s = Math.sin( open / 2 );
	_q[ 0 ] = _x[ 0 ] * s;
	_q[ 1 ] = _x[ 1 ] * s;
	_q[ 2 ] = _x[ 2 ] * s;
	_q[ 3 ] = Math.cos( open / 2 );
	mul( turns, mid * 4, _q, 0, turns, mid * 4 );
	// and turned as one toward the point
	turn( lower, 0, turns, mid * 4, offsets, end * 3 );
	for ( let k = 0; k < 3; k ++ ) {

		_x[ k ] = upper[ k ] * a + lower[ k ];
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

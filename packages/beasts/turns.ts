// The arithmetic of the beasts' motion: points and turns as short arrays, and the springs that everything
// that is not a foot on the ground goes by.
//
// x is a beast's left, y is up, z is ahead. A turn is a quaternion x, y, z, w.
export type Vec = [ number, number, number ];
export type Turn = [ number, number, number, number ];

export const STILL: Readonly<Turn> = [ 0, 0, 0, 1 ];
export const add = ( a: Readonly<Vec>, b: Readonly<Vec>, k = 1 ): Vec => [ a[ 0 ] + b[ 0 ] * k, a[ 1 ] + b[ 1 ] * k, a[ 2 ] + b[ 2 ] * k ];
export const sub = ( a: Readonly<Vec>, b: Readonly<Vec> ): Vec => [ a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ];
export const times = ( a: Readonly<Vec>, k: number ): Vec => [ a[ 0 ] * k, a[ 1 ] * k, a[ 2 ] * k ];
export const dot = ( a: Readonly<Vec>, b: Readonly<Vec> ) => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ];
export const cross = ( a: Readonly<Vec>, b: Readonly<Vec> ): Vec => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];
export const size = ( a: Readonly<Vec> ) => Math.hypot( a[ 0 ], a[ 1 ], a[ 2 ] );
export const unit = ( a: Readonly<Vec> ): Vec => times( a, 1 / ( size( a ) || 1 ) );
export const mix = ( a: number, b: number, k: number ) => a + ( b - a ) * k;
export const blend = ( a: Readonly<Vec>, b: Readonly<Vec>, k: number ): Vec => [ mix( a[ 0 ], b[ 0 ], k ), mix( a[ 1 ], b[ 1 ], k ), mix( a[ 2 ], b[ 2 ], k ) ];
export const clamp = ( x: number, low: number, high: number ) => x < low ? low : x > high ? high : x;
/** 0 to 1 as x goes from a to b, without a corner at either end. */
export const ease = ( a: number, b: number, x: number ) => { const t = clamp( ( x - a ) / ( b - a ), 0, 1 ); return t * t * ( 3 - 2 * t ); };
/** The part of a round, 0 to 1. */
export const part = ( x: number ) => x - Math.floor( x );
/** The shorter way from one part of a round to another, - 0.5 to 0.5. */
export const round = ( x: number ) => x - Math.round( x );
/** The shorter way of an angle, - pi to pi. */
export const angle = ( a: number ) => a - Math.round( a / ( 2 * Math.PI ) ) * 2 * Math.PI;
export const RAD = Math.PI / 180;

/** a b: b's turn, then a's. */
export const after = ( a: Readonly<Turn>, b: Readonly<Turn> ): Turn => [
	a[ 3 ] * b[ 0 ] + a[ 0 ] * b[ 3 ] + a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ],
	a[ 3 ] * b[ 1 ] - a[ 0 ] * b[ 2 ] + a[ 1 ] * b[ 3 ] + a[ 2 ] * b[ 0 ],
	a[ 3 ] * b[ 2 ] + a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] + a[ 2 ] * b[ 3 ],
	a[ 3 ] * b[ 3 ] - a[ 0 ] * b[ 0 ] - a[ 1 ] * b[ 1 ] - a[ 2 ] * b[ 2 ],
];
export const back = ( a: Readonly<Turn> ): Turn => [ - a[ 0 ], - a[ 1 ], - a[ 2 ], a[ 3 ] ];
export function turned( q: Readonly<Turn>, v: Readonly<Vec> ): Vec {

	const [ x, y, z, w ] = q, tx = 2 * ( y * v[ 2 ] - z * v[ 1 ] ), ty = 2 * ( z * v[ 0 ] - x * v[ 2 ] ), tz = 2 * ( x * v[ 1 ] - y * v[ 0 ] );
	return [ v[ 0 ] + w * tx + y * tz - z * ty, v[ 1 ] + w * ty + z * tx - x * tz, v[ 2 ] + w * tz + x * ty - y * tx ];

}
export const about = ( axis: Readonly<Vec>, a: number ): Turn => { const s = Math.sin( a / 2 ); return [ axis[ 0 ] * s, axis[ 1 ] * s, axis[ 2 ] * s, Math.cos( a / 2 ) ]; };
/** To the left, nose up, left side up ( rad ). */
export function facing( yaw: number, pitch = 0, roll = 0 ): Turn {

	return after( after( about( [ 0, 1, 0 ], yaw ), about( [ 1, 0, 0 ], - pitch ) ), about( [ 0, 0, 1 ], roll ) );

}
/** The smallest turn that takes one direction to another. */
export function between( a: Readonly<Vec>, b: Readonly<Vec> ): Turn {

	const d = dot( a, b );
	if ( d < - 0.999999 ) { const o = unit( cross( a, Math.abs( a[ 0 ] ) < 0.9 ? [ 1, 0, 0 ] : [ 0, 1, 0 ] ) ); return [ o[ 0 ], o[ 1 ], o[ 2 ], 0 ]; }
	const c = cross( a, b ), w = 1 + d, l = 1 / Math.hypot( c[ 0 ], c[ 1 ], c[ 2 ], w );
	return [ c[ 0 ] * l, c[ 1 ] * l, c[ 2 ] * l, w * l ];

}
export function slerp( a: Readonly<Turn>, b: Readonly<Turn>, k: number ): Turn {

	let d = a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ] + a[ 3 ] * b[ 3 ];
	const s = d < 0 ? - 1 : 1;
	d *= s;
	let p = 1 - k, q = k;
	if ( d < 0.9995 ) { const o = Math.acos( d ), n = Math.sin( o ); p = Math.sin( p * o ) / n; q = Math.sin( q * o ) / n; }
	q *= s;
	const r: Turn = [ a[ 0 ] * p + b[ 0 ] * q, a[ 1 ] * p + b[ 1 ] * q, a[ 2 ] * p + b[ 2 ] * q, a[ 3 ] * p + b[ 3 ] * q ], l = 1 / Math.hypot( r[ 0 ], r[ 1 ], r[ 2 ], r[ 3 ] );
	return [ r[ 0 ] * l, r[ 1 ] * l, r[ 2 ] * l, r[ 3 ] * l ];

}
/** The turn whose axes are these three, each square to the others. */
export function axes( x: Readonly<Vec>, y: Readonly<Vec>, z: Readonly<Vec> ): Turn {

	const t = x[ 0 ] + y[ 1 ] + z[ 2 ];
	let q: Turn;
	if ( t > 0 ) { const s = 2 * Math.sqrt( t + 1 ); q = [ ( y[ 2 ] - z[ 1 ] ) / s, ( z[ 0 ] - x[ 2 ] ) / s, ( x[ 1 ] - y[ 0 ] ) / s, s / 4 ]; }
	else if ( x[ 0 ] > y[ 1 ] && x[ 0 ] > z[ 2 ] ) { const s = 2 * Math.sqrt( 1 + x[ 0 ] - y[ 1 ] - z[ 2 ] ); q = [ s / 4, ( y[ 0 ] + x[ 1 ] ) / s, ( z[ 0 ] + x[ 2 ] ) / s, ( y[ 2 ] - z[ 1 ] ) / s ]; }
	else if ( y[ 1 ] > z[ 2 ] ) { const s = 2 * Math.sqrt( 1 + y[ 1 ] - x[ 0 ] - z[ 2 ] ); q = [ ( y[ 0 ] + x[ 1 ] ) / s, s / 4, ( z[ 1 ] + y[ 2 ] ) / s, ( z[ 0 ] - x[ 2 ] ) / s ]; }
	else { const s = 2 * Math.sqrt( 1 + z[ 2 ] - x[ 0 ] - y[ 1 ] ); q = [ ( z[ 0 ] + x[ 2 ] ) / s, ( z[ 1 ] + y[ 2 ] ) / s, s / 4, ( x[ 1 ] - y[ 0 ] ) / s ]; }
	return q;

}
/** The turn that takes a bone from how it lay ( its way, and its side ) to how it is to lie, its side kept as near as may be. */
export function laid( way0: Readonly<Vec>, side0: Readonly<Vec>, way: Readonly<Vec>, side: Readonly<Vec> ): Turn {

	const frame = ( w: Readonly<Vec>, s: Readonly<Vec> ): Turn => { const c = unit( cross( w, s ) ); return axes( cross( c, w ), c, w ); };
	return after( frame( way, side ), back( frame( way0, side0 ) ) );

}

/** A number that follows another as a weight on a spring does: `rate` times a second, and 1 `damp`: without swinging past. */
export class Spring {

	value: number;
	speed = 0;
	constructor( value = 0 ) { this.value = value; }
	step( to: number, rate: number, dt: number, damp = 1 ): number {

		// (solved for the end of the step, so that no rate is too fast for it)
		const w = 2 * Math.PI * rate, f = 1 + 2 * dt * damp * w, k = w * w * dt;
		this.speed = ( this.speed + k * ( to - this.value ) ) / ( f + k * dt );
		return this.value += this.speed * dt;

	}
	put( value: number ): void { this.value = value; this.speed = 0; }

}

/** Even noise that comes back the same for the same seed: slow wandering between - 1 and 1. */
export function wander( t: number, seed: number ): number {

	const at = ( i: number ) => { const s = Math.sin( i * 127.1 + seed * 311.7 ) * 43758.5453; return ( s - Math.floor( s ) ) * 2 - 1; };
	const i = Math.floor( t ), u = t - i, k = u * u * u * ( u * ( u * 6 - 15 ) + 10 );
	return mix( at( i ), at( i + 1 ), k );

}

/** A flick now and then, by itself: over to one side and back past the middle to the other, - 1 to 1. `late`: by how much of it something farther out follows. */
export function flick( t: number, seed: number, late = 0 ): number {

	const k = Math.floor( t ), much = wander( k, seed ), since = ( t - k - 0.12 - 0.3 * late ) / 0.5;
	return Math.abs( much ) < 0.3 || since <= 0 || since >= 1 ? 0 : much * Math.sin( Math.PI * since ) ** 2 * Math.sin( 4 * Math.PI * since );

}

/** Nothing below 0 and `x` above it, one going over into the other within about `wide`. */
export const soft = ( x: number, wide: number ): number => wide * Math.log1p( Math.exp( Math.min( x / wide, 60 ) ) ) + Math.max( 0, x - 60 * wide );
/** Chances that come out the same for the same seed. */
export function chances( seed: number ): () => number {

	let a = seed >>> 0;
	return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul( a ^ a >>> 15, 1 | a ); t = t + Math.imul( t ^ t >>> 7, 61 | t ) ^ t; return ( ( t ^ t >>> 14 ) >>> 0 ) / 4294967296; };

}

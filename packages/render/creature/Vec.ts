// The small vector arithmetic the creatures are grown with: plain numbers, without three, so that a
// worker, Node and the browser run it alike.
export type Vec = [ number, number, number ];

export const dot = ( a: Readonly<Vec>, b: Readonly<Vec> ) => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ];
export const cross = ( a: Readonly<Vec>, b: Readonly<Vec> ): Vec => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];
export const add = ( a: Readonly<Vec>, b: Readonly<Vec>, k = 1 ): Vec => [ a[ 0 ] + b[ 0 ] * k, a[ 1 ] + b[ 1 ] * k, a[ 2 ] + b[ 2 ] * k ];
export const sub = ( a: Readonly<Vec>, b: Readonly<Vec> ): Vec => [ a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ];
export const times = ( a: Readonly<Vec>, k: number ): Vec => [ a[ 0 ] * k, a[ 1 ] * k, a[ 2 ] * k ];
export const size = ( a: Readonly<Vec> ) => Math.hypot( a[ 0 ], a[ 1 ], a[ 2 ] );
export const mix = ( a: number, b: number, t: number ) => a + ( b - a ) * t;
export const blend = ( a: Readonly<Vec>, b: Readonly<Vec>, t: number ): Vec => [ mix( a[ 0 ], b[ 0 ], t ), mix( a[ 1 ], b[ 1 ], t ), mix( a[ 2 ], b[ 2 ], t ) ];
export const clamp = ( x: number, low: number, high: number ) => x < low ? low : x > high ? high : x;

export function smooth( low: number, high: number, x: number ) {

	const t = clamp( ( x - low ) / ( high - low ), 0, 1 );
	return t * t * ( 3 - 2 * t );

}

export function unit( a: Readonly<Vec> ): Vec {

	const l = size( a ) || 1;
	return [ a[ 0 ] / l, a[ 1 ] / l, a[ 2 ] / l ];

}

/** The part of `v` square to the unit `t`, as a unit vector; any square one where `v` lies along `t`. */
export function squareTo( v: Readonly<Vec>, t: Readonly<Vec> ): Vec {

	const q = add( v, t, - dot( v, t ) );
	if ( size( q ) > 1e-5 ) return unit( q );
	return unit( cross( t, Math.abs( t[ 0 ] ) < 0.8 ? [ 1, 0, 0 ] : [ 0, 0, 1 ] ) );

}

/** A turn, as a quaternion x, y, z, w. */
export type Turn = [ number, number, number, number ];
export const STILL: Readonly<Turn> = [ 0, 0, 0, 1 ];

export function turnAbout( axis: Readonly<Vec>, angle: number ): Turn {

	const s = Math.sin( angle / 2 );
	return [ axis[ 0 ] * s, axis[ 1 ] * s, axis[ 2 ] * s, Math.cos( angle / 2 ) ];

}

/** `b` first, then `a`. */
export const after = ( a: Readonly<Turn>, b: Readonly<Turn> ): Turn => [
	a[ 3 ] * b[ 0 ] + a[ 0 ] * b[ 3 ] + a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ],
	a[ 3 ] * b[ 1 ] - a[ 0 ] * b[ 2 ] + a[ 1 ] * b[ 3 ] + a[ 2 ] * b[ 0 ],
	a[ 3 ] * b[ 2 ] + a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] + a[ 2 ] * b[ 3 ],
	a[ 3 ] * b[ 3 ] - a[ 0 ] * b[ 0 ] - a[ 1 ] * b[ 1 ] - a[ 2 ] * b[ 2 ],
];
export const back = ( a: Readonly<Turn> ): Turn => [ - a[ 0 ], - a[ 1 ], - a[ 2 ], a[ 3 ] ];

export function turned( q: Readonly<Turn>, v: Readonly<Vec> ): Vec {

	const u: Vec = [ q[ 0 ], q[ 1 ], q[ 2 ] ], c = cross( u, v ), d = cross( u, add( c, v, q[ 3 ] ) );
	return add( v, d, 2 );

}

/** Pitch about the left ( nose down positive ), then yaw about up ( to the left positive ), then roll about forward. */
export const euler = ( pitch: number, yaw = 0, roll = 0 ): Turn => after( turnAbout( [ 0, 1, 0 ], yaw ), after( turnAbout( [ 1, 0, 0 ], pitch ), turnAbout( [ 0, 0, 1 ], roll ) ) );

/** The shortest turn from the unit `a` to the unit `b`. */
export function turnBetween( a: Readonly<Vec>, b: Readonly<Vec> ): Turn {

	const w = 1 + dot( a, b );
	if ( w < 1e-6 ) return turnAbout( squareTo( [ 1, 0, 0 ], a ), Math.PI );
	const c = cross( a, b ), l = Math.hypot( c[ 0 ], c[ 1 ], c[ 2 ], w );
	return [ c[ 0 ] / l, c[ 1 ] / l, c[ 2 ] / l, w / l ];

}

export function slerp( a: Readonly<Turn>, b: Readonly<Turn>, t: number ): Turn {

	let c = a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ] + a[ 3 ] * b[ 3 ];
	const s = c < 0 ? - 1 : 1;
	c = Math.min( 1, c * s );
	const w = Math.acos( c ), k = Math.sin( w ), p = k < 1e-5 ? 1 - t : Math.sin( ( 1 - t ) * w ) / k, q = ( k < 1e-5 ? t : Math.sin( t * w ) / k ) * s;
	const r: Turn = [ a[ 0 ] * p + b[ 0 ] * q, a[ 1 ] * p + b[ 1 ] * q, a[ 2 ] * p + b[ 2 ] * q, a[ 3 ] * p + b[ 3 ] * q ];
	const l = Math.hypot( ...r );
	return [ r[ 0 ] / l, r[ 1 ] / l, r[ 2 ] / l, r[ 3 ] / l ];

}

/** A smooth curve through the values at the rising places `at`, without rising or falling beyond them. */
export function throughout( at: readonly number[], values: readonly number[] ): ( x: number ) => number {

	const n = at.length;
	if ( n === 1 ) return () => values[ 0 ];
	const slope = Array.from( { length: n - 1 }, ( _, i ) => ( values[ i + 1 ] - values[ i ] ) / ( at[ i + 1 ] - at[ i ] ) );
	const m = at.map( ( _, i ) => {

		if ( i === 0 ) return slope[ 0 ];
		if ( i === n - 1 ) return slope[ n - 2 ];
		const a = slope[ i - 1 ], b = slope[ i ];
		return a * b <= 0 ? 0 : 2 * a * b / ( a + b );

	} );
	return ( x ) => {

		if ( x <= at[ 0 ] ) return values[ 0 ];
		if ( x >= at[ n - 1 ] ) return values[ n - 1 ];
		let i = 0;
		while ( x > at[ i + 1 ] ) i ++;
		const h = at[ i + 1 ] - at[ i ], t = ( x - at[ i ] ) / h, u = 1 - t;
		return values[ i ] * ( 1 + 2 * t ) * u * u + m[ i ] * h * t * u * u + values[ i + 1 ] * ( 1 + 2 * u ) * t * t - m[ i + 1 ] * h * u * t * t;

	};

}

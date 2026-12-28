// The few sums a view needs. A matrix is sixteen numbers, column by column, as the graphics card reads them.
export type Vec = [ number, number, number ];
export type Matrix = Float32Array;

/** A number that goes after another one without a start or a stop that is seen: how fast it goes changes by and by as well. `pace`: how much of the way it goes in a second, about. */
export class Follows {

	/** where it is; null: nowhere yet, and what it is told next is where it begins */
	value: number | null = null;
	private speed = 0;

	constructor( private readonly pace: number ) {}

	/** Forgets where it was. */
	jump(): void {

		this.value = null;
		this.speed = 0;

	}

	/** ( a spring that is damped just so far that it does not swing: exact for any step ) */
	after( goal: number, seconds: number ): number {

		if ( this.value === null ) return this.value = goal;
		const { pace, speed } = this, off = this.value - goal, on = ( speed + pace * off ) * seconds, left = Math.exp( - pace * seconds );
		this.speed = ( speed - pace * on ) * left;
		return this.value = goal + ( off + on ) * left;

	}

}

export const add = ( a: Readonly<Vec>, b: Readonly<Vec>, k = 1 ): Vec => [ a[ 0 ] + b[ 0 ] * k, a[ 1 ] + b[ 1 ] * k, a[ 2 ] + b[ 2 ] * k ];
export const dot = ( a: Readonly<Vec>, b: Readonly<Vec> ): number => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ];
export const cross = ( a: Readonly<Vec>, b: Readonly<Vec> ): Vec => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];
export const unit = ( a: Readonly<Vec> ): Vec => {

	const l = Math.hypot( ...a ) || 1;
	return [ a[ 0 ] / l, a[ 1 ] / l, a[ 2 ] / l ];

};

/** from its rows */
export const fromRows = ( rows: readonly ( readonly number[] )[] ): Matrix => Float32Array.from( { length: 16 }, ( _, k ) => rows[ k % 4 ][ k >> 2 ] );

export function times( a: Matrix, b: Matrix ): Matrix {

	const m = new Float32Array( 16 );
	for ( let c = 0; c < 4; c ++ ) for ( let r = 0; r < 4; r ++ ) m[ c * 4 + r ] = a[ r ] * b[ c * 4 ] + a[ 4 + r ] * b[ c * 4 + 1 ] + a[ 8 + r ] * b[ c * 4 + 2 ] + a[ 12 + r ] * b[ c * 4 + 3 ];
	return m;

}

/** Six planes, four numbers each, that face inwards: what a matrix shows lies on the inner side of all of them. The far one is left open. */
export function planesOf( m: Matrix ): Float32Array {

	const row = ( r: number ): number[] => [ m[ r ], m[ 4 + r ], m[ 8 + r ], m[ 12 + r ] ], [ x, y, z, w ] = [ 0, 1, 2, 3 ].map( row ), out = new Float32Array( 24 );
	[ w.map( ( v, k ) => v + x[ k ] ), w.map( ( v, k ) => v - x[ k ] ), w.map( ( v, k ) => v + y[ k ] ), w.map( ( v, k ) => v - y[ k ] ), w.map( ( v, k ) => v - z[ k ] ), z ].forEach( ( p, k ) => {

		const l = Math.hypot( p[ 0 ], p[ 1 ], p[ 2 ] );
		out.set( l > 1e-9 ? p.map( ( v ) => v / l ) : [ 0, 0, 0, 1 ], k * 4 );

	} );
	return out;

}

/** whether any of a box may be on the inner side of all planes */
export function shows( planes: ArrayLike<number>, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number ): boolean {

	for ( let k = 0; k < planes.length; k += 4 ) {

		const a = planes[ k ], b = planes[ k + 1 ], c = planes[ k + 2 ];
		if ( a * ( a > 0 ? x1 : x0 ) + b * ( b > 0 ? y1 : y0 ) + c * ( c > 0 ? z1 : z0 ) + planes[ k + 3 ] < 0 ) return false;

	}
	return true;

}

/** What is seen from a place: the ways of the picture, the matrices, and how many pixels a metre is at a metre's distance. */
export interface View { eye: Vec; toward: Vec; right: Vec; up: Vec; half: number; wide: number; near: number; focal: number; clip: Matrix; back: Matrix }

/** `turn` and `lift` are in radians, `angle` is the picture's height as an angle in degrees; `shift` moves the picture by parts of its width and height. The nearer has the larger depth, and there is no farthest. `lean`: how far the eye is laid over to its left, in radians. */
export function viewFrom( eye: Vec, turn: number, lift: number, angle: number, width: number, height: number, shift: readonly [ number, number ] = [ 0, 0 ], near = 0.08, lean = 0 ): View {

	const toward: Vec = [ Math.sin( turn ) * Math.cos( lift ), Math.sin( lift ), - Math.cos( turn ) * Math.cos( lift ) ], level: Vec = [ Math.cos( turn ), 0, Math.sin( turn ) ], over = cross( level, toward ), right = lean ? add( level.map( ( v ) => v * Math.cos( lean ) ) as Vec, over, Math.sin( lean ) ) : level, up = lean ? cross( right, toward ) : over;
	const half = Math.tan( angle * Math.PI / 360 ), wide = half * width / height, [ jx, jy ] = shift.map( ( v ) => v * 2 );
	const row = ( v: Vec, size: number, j: number ): number[] => [ 0, 1, 2 ].map( ( k ) => v[ k ] / size + toward[ k ] * j ).concat( - dot( v, eye ) / size - dot( toward, eye ) * j );
	const clip = fromRows( [ row( right, wide, jx ), row( up, half, jy ), [ 0, 0, 0, near ], [ ...toward, - dot( toward, eye ) ] ] );
	// back from a place in the picture ( x, y, depth, 1 ) to a place in the world, still to be divided by its last number
	const back = fromRows( [ 0, 1, 2 ].map( ( k ) => [ right[ k ] * wide, up[ k ] * half, eye[ k ] / near, toward[ k ] - right[ k ] * wide * jx - up[ k ] * half * jy ] ).concat( [ [ 0, 0, 1 / near, 0 ] ] ) );
	return { eye, toward, right, up, half, wide, near, focal: height / 2 / half, clip, back };

}

/** Halton's evenly spread numbers */
export function halton( i: number, base: number ): number {

	let f = 1, r = 0;
	for ( let k = i; k > 0; k = Math.floor( k / base ) ) { f /= base; r += f * ( k % base ); }
	return r;

}

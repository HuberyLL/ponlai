import type { Ground } from './Feet.ts';

// What a body holds, and how it is held: read from the thing itself.
//
// A thing says its size, its weight and its shape, and where its handle is if it has one. From these follows how
// a person takes it (`holdOf`): in the fingers, in the fist, by its handle, on the palms, by its sides, in the
// arms or on the shoulder. Nothing here knows of any one thing, and no motion is made for one: a new
// thing needs its size and its weight, and is held as a person of the body's size would hold it.
//
// What a hand touches is the thing's surface (`surface`, `gapTo`), not its box: a palm lies on a jar's
// side and fingers close round a stick, however thick either is.

/** A handle: its middle from the thing's own and half its thickness (m), and which of the thing's axes it runs
 * along (0 x, 1 y, 2 z). */
export interface Handle { at: readonly [ number, number, number ]; thick: number; axis: 0 | 1 | 2 }

/**
 * How a thing is held. In one hand: in the `fingers` (a fruit), in the `fist` (a cup, a stick, an axe),
 * hanging by its handle (`hang`: a basket). In both, before the body: on the `palms` (a bowl, a tray), by
 * its `sides` (a box), in the `arms` (a bundle of wood). On the `shoulder` (a log).
 */
export type Hold = 'fingers' | 'fist' | 'hang' | 'palms' | 'sides' | 'arms' | 'shoulder';

/** What a body carries. */
export interface Load {
	/** which load it is: another one is taken up anew */
	readonly id: string;
	/** half its size, as it lies on the ground (m): its length along z */
	readonly half: readonly [ number, number, number ];
	/** kg; as wood of its size weighs, if not said */
	readonly weight?: number;
	/** what it fills of its size: all of it, or it is round, standing (a jar), lying along its length (a log), or
	 * every way (a fruit) */
	readonly shape?: 'box' | 'jar' | 'roll' | 'ball';
	/** it is kept upright: what is in it would spill */
	readonly open?: boolean;
	readonly handle?: Handle;
	/** how it is held, if not as its shape, size and weight say */
	readonly hold?: Hold;
	/** the way of moving with it, if not the first the library shows of such a hold */
	readonly way?: string;
}

/** kg a cubic metre, of a thing that does not say its weight */
const DENSITY = 400;
/** the hip joints' height of the person the weights below are for (m): another's strength goes as the cube of it */
const GROWN = 0.92;
/** kg one hand carries as a matter of course, and from which a long thing goes on the shoulder */
const LIGHT = 4, HEAVY = 8;
/** kg one hand carries by a handle over the thing, the arm hanging straight */
const HUNG = 16;
/** half the size of what the fingers alone hold, and half the thickness a hand closes round (legs) */
const SMALL = 0.034, GRASPED = 0.055;
/** a thing this much longer than wide is held along its length; others by any two sides */
const LONG = 1.6;
/** half as long as this (legs) a thing goes on the shoulder, however light */
const UNWIELDY = 1.1;
/** the share of its width up to which a thing's height makes it flat */
const FLAT = 0.35;

export const weightOf = ( { half, weight }: Load ): number => weight ?? half[ 0 ] * half[ 1 ] * half[ 2 ] * 8 * DENSITY;

/** How a body whose legs are `leg` long (m) holds a thing. */
export function holdOf( load: Load, leg: number ): Hold {

	const { half: [ wide, tall, long ], handle, open, shape = 'box' } = load, strong = ( leg / GROWN ) ** 3, weight = weightOf( load ), light = weight <= LIGHT * strong;
	if ( load.hold ) return load.hold;
	// (a handle over its middle is one it hangs by; else it is the part of it to close a hand round)
	if ( handle && handle.at[ 1 ] > tall / 2 ) return weight <= HUNG * strong ? 'hang' : 'sides';
	if ( light && Math.max( wide, tall, long ) / leg <= SMALL ) return 'fingers';
	const lies = long > Math.max( wide, tall ) * LONG && shape !== 'jar';
	if ( lies && ( long / leg > UNWIELDY || weight >= HEAVY * strong ) ) return 'shoulder';
	if ( light && ( handle || ( lies || shape === 'ball' ? Math.max( wide, tall ) : Math.max( wide, long ) ) / leg <= GRASPED ) ) return 'fist';
	if ( lies ) return 'arms';
	return open || tall < Math.min( wide, long ) * FLAT ? 'palms' : 'sides';

}

/** Whether a hold is one hand's. */
export const singly = ( hold: Hold ): boolean => hold === 'fingers' || hold === 'fist' || hold === 'hang';

/** In how many ways round a thing is the same to the hands that take it. */
export function foldsOf( { half }: Load ): number {

	return Math.max( half[ 0 ], half[ 2 ] ) > Math.min( half[ 0 ], half[ 2 ] ) * LONG ? 2 : 4;

}

/** What a hand closes round: its middle from the thing's own, half its size (m; without end along the way it
 * runs), and that way (x, y, z of the thing; all 0: it has none, as a fruit). */
export interface Bar { at: Float64Array; half: Float64Array; way: Float64Array; round: boolean }
export const newBar = (): Bar => ( { at: new Float64Array( 3 ), half: new Float64Array( 3 ), way: new Float64Array( 3 ), round: true } );

/** The part of a thing that a hand holds. */
export function barOf( { half, handle, shape = 'box' }: Load, out: Bar ): Bar {

	// (what has no handle is held along its longest side; what stands is held round, as a jar is)
	const way = handle ? handle.axis : shape === 'ball' ? null : half[ 2 ] > Math.max( half[ 0 ], half[ 1 ] ) * 1.2 && shape !== 'jar' ? 2 : 1;
	out.at.fill( 0 );
	if ( handle ) out.at.set( handle.at );
	out.half.set( handle ? [ handle.thick, handle.thick, handle.thick ] : half );
	out.way.fill( 0 );
	if ( way !== null ) {

		out.way[ way ] = 1;
		out.half[ way ] = Infinity;

	}
	out.round = handle !== undefined || shape !== 'box';
	return out;

}

/** How far from its middle the surface of a bar is, the way `x, y, z` (a unit vector along the thing's axes). */
export function surface( { half, round }: Bar, x: number, y: number, z: number ): number {

	const a = Math.abs( x ) / half[ 0 ], b = Math.abs( y ) / half[ 1 ], c = Math.abs( z ) / half[ 2 ];
	return 1 / Math.max( round ? Math.hypot( a, b, c ) : Math.max( a, b, c ), 1e-6 );

}

/** How far a point is from an ellipse about 0, half as wide and as tall as said (less than 0: in it). */
function ring( x: number, y: number, wide: number, tall: number ): number {

	const k = Math.hypot( x / wide, y / tall ), slope = Math.hypot( x / wide ** 2, y / tall ** 2 );
	return slope < 1e-9 ? - Math.min( wide, tall ) : k * ( k - 1 ) / slope;

}

const outside = ( a: number, b: number ) => Math.hypot( Math.max( a, 0 ), Math.max( b, 0 ) ) + Math.min( Math.max( a, b ), 0 );

/** How far a point (from the thing's middle, along its axes, m) is from its surface; less than 0 in it. `held`:
 * from the handle it is held by, if it has one, however near the rest of it is. */
export function gapTo( { half: [ wide, tall, long ], shape, handle }: Load, x: number, y: number, z: number, held = false ): number {

	if ( held && handle ) {

		const p = [ x - handle.at[ 0 ], y - handle.at[ 1 ], z - handle.at[ 2 ] ];
		p[ handle.axis ] = 0;
		return Math.hypot( p[ 0 ], p[ 1 ], p[ 2 ] ) - handle.thick;

	}
	if ( shape === 'jar' ) return outside( ring( x, z, wide, long ), Math.abs( y ) - tall );
	if ( shape === 'roll' ) return outside( ring( x, y, wide, tall ), Math.abs( z ) - long );
	if ( shape === 'ball' ) {

		const k = Math.hypot( x / wide, y / tall, z / long ), slope = Math.hypot( x / wide ** 2, y / tall ** 2, z / long ** 2 );
		return slope < 1e-9 ? - Math.min( wide, tall, long ) : k * ( k - 1 ) / slope;

	}
	const a = Math.abs( x ) - wide, b = Math.abs( y ) - tall, c = Math.abs( z ) - long;
	return Math.hypot( Math.max( a, 0 ), Math.max( b, 0 ), Math.max( c, 0 ) ) + Math.min( Math.max( a, b, c ), 0 );

}

/** Where something is: its middle (legs) and its turn, in a body's space. */
export interface Lying { mid: Float64Array; turned: Float64Array }
export const newLying = (): Lying => ( { mid: new Float64Array( 3 ), turned: Float64Array.of( 0, 0, 0, 1 ) } );

/** How far a point (from the thing's middle, along its axes) is out of it, and the shortest way out, into `out`; the
 * lengths are legs `leg` long (m). */
export function outOf( load: Load, leg: number, p: ArrayLike<number>, out: Float64Array ): number {

	const x = p[ 0 ] * leg, y = p[ 1 ] * leg, z = p[ 2 ] * leg, h = 1e-3, far = gapTo( load, x, y, z );
	out[ 0 ] = gapTo( load, x + h, y, z ) - far;
	out[ 1 ] = gapTo( load, x, y + h, z ) - far;
	out[ 2 ] = gapTo( load, x, y, z + h ) - far;
	const steep = Math.hypot( out[ 0 ], out[ 1 ], out[ 2 ] ) || 1;
	for ( let k = 0; k < 3; k ++ ) out[ k ] /= steep;
	return far / leg;

}

/** A way out of a thing that lies on the ground, made level where it leads into that: nothing is under it. `under`: the way to the
 * ground, seen from the thing. Returns how long what is left of it is. */
export function overGround( out: Float64Array, under: ArrayLike<number> ): number {

	const down = Math.max( out[ 0 ] * under[ 0 ] + out[ 1 ] * under[ 1 ] + out[ 2 ] * under[ 2 ], 0 );
	for ( let k = 0; k < 3; k ++ ) out[ k ] -= under[ k ] * down;
	return Math.hypot( out[ 0 ], out[ 1 ], out[ 2 ] );

}

/** A way out of a thing that lies on the ground, told by how far it is turned from straight up and to where (rad), in place: of the two
 * ways round that end there, the nearer one to another told so (`to`). And back. All that lead out of it are within a quarter turn of
 * that; so what passes from one to another, so told, goes over the thing, and never under it. */
export function fromUp( way: Float64Array, under: ArrayLike<number>, to: ArrayLike<number> | null = null ): Float64Array {

	const up = - level( way, under ), l = Math.hypot( way[ 0 ], way[ 1 ], way[ 2 ] ), far = Math.atan2( l, up ), on = to ? way[ 0 ] * to[ 0 ] + way[ 1 ] * to[ 1 ] + way[ 2 ] * to[ 2 ] : 0;
	const by = l > 1e-9 ? ( on < ( far - Math.PI ) * l ? far - Math.PI * 2 : far ) / l : 1;
	for ( let k = 0; k < 3; k ++ ) way[ k ] *= by;
	return way;

}
export function byUp( way: Float64Array, under: ArrayLike<number> ): Float64Array {

	level( way, under );
	const l = Math.hypot( way[ 0 ], way[ 1 ], way[ 2 ] ), by = l > 1e-9 ? Math.sin( l ) / l : 1, up = Math.cos( l );
	for ( let k = 0; k < 3; k ++ ) way[ k ] = way[ k ] * by - under[ k ] * up;
	return way;

}
// what of a way leads into the ground is taken off it, and returned
function level( way: Float64Array, under: ArrayLike<number> ): number {

	const down = way[ 0 ] * under[ 0 ] + way[ 1 ] * under[ 1 ] + way[ 2 ] * under[ 2 ];
	for ( let k = 0; k < 3; k ++ ) way[ k ] -= under[ k ] * down;
	return down;

}

/** Which side of a thing a part of a body is on that goes from one point to another (from its middle, along its axes;
 * legs): the way by which all of it is furthest out of it, or least far in, into `out`. `under`: the way to the ground it lies on,
 * if it does. The one it was on (`now`) stays it for as long as none is further by `stays`. */
export function sideOf( load: Load, leg: number, a: ArrayLike<number>, b: ArrayLike<number>, out: Float64Array, under: ArrayLike<number> | null, now: ArrayLike<number> | null = null, stays = 0 ): void {

	const { half, shape = 'box' } = load, long = shape === 'jar' ? 1 : 2;
	let best = - Infinity;
	const by = ( x: number, y: number, z: number ) => {

		_v[ 0 ] = x;
		_v[ 1 ] = y;
		_v[ 2 ] = z;
		const l = under ? overGround( _v, under ) : Math.hypot( x, y, z );
		if ( l < 1e-6 ) return;
		x = _v[ 0 ] / l;
		y = _v[ 1 ] / l;
		z = _v[ 2 ] / l;
		const over = Math.min( a[ 0 ] * x + a[ 1 ] * y + a[ 2 ] * z, b[ 0 ] * x + b[ 1 ] * y + b[ 2 ] * z ) - reachOf( load, x, y, z ) / leg + ( now ? ( x * now[ 0 ] + y * now[ 1 ] + z * now[ 2 ] ) * stays : 0 );
		if ( over <= best ) return;
		best = over;
		out[ 0 ] = x;
		out[ 1 ] = y;
		out[ 2 ] = z;

	};
	if ( shape === 'box' ) {

		// (a side of it, or past one of its edges)
		const x = b[ 0 ] - a[ 0 ], y = b[ 1 ] - a[ 1 ], z = b[ 2 ] - a[ 2 ];
		for ( const s of [ 1, - 1 ] ) {

			by( s, 0, 0 );
			by( 0, s, 0 );
			by( 0, 0, s );
			by( 0, z * s, - y * s );
			by( - z * s, 0, x * s );
			by( y * s, - x * s, 0 );

		}
		return;

	}
	// (from its middle line, or its middle, to what of the part is nearest to that)
	let on = 0, all = 0;
	for ( let k = 0; k < 3; k ++ ) {

		if ( k === long && shape !== 'ball' ) continue;
		const d = ( b[ k ] - a[ k ] ) / half[ k ];
		on -= a[ k ] / half[ k ] * d;
		all += d * d;

	}
	const u = all > 1e-9 ? Math.min( Math.max( on / all, 0 ), 1 ) : 0;
	for ( let k = 0; k < 3; k ++ ) _w[ k ] = k === long && shape !== 'ball' ? 0 : ( a[ k ] + ( b[ k ] - a[ k ] ) * u ) / half[ k ] ** 2;
	by( _w[ 0 ], _w[ 1 ], _w[ 2 ] );
	if ( shape === 'ball' ) return;
	for ( const s of [ 1, - 1 ] ) by( 0, long === 1 ? s : 0, long === 2 ? s : 0 );

}

/** How far a thing reaches from its middle, some way (a unit vector along its axes; m). */
export function reachOf( { half: [ wide, tall, long ], shape }: Load, x: number, y: number, z: number ): number {

	if ( shape === 'ball' ) return Math.hypot( x * wide, y * tall, z * long );
	if ( shape === 'jar' ) return Math.hypot( x * wide, z * long ) + Math.abs( y ) * tall;
	if ( shape === 'roll' ) return Math.hypot( x * wide, y * tall ) + Math.abs( z ) * long;
	return Math.abs( x ) * wide + Math.abs( y ) * tall + Math.abs( z ) * long;

}

/** the palms are this far over the middle of what they hold between them at most, and over its underside: what
 * is tall is held low, for it to be clear of the legs (legs) */
const ABOVE = 0.06, HANGS = 0.17;
/** how far over a load's middle the palms are, on one half as high as `tall` (legs) */
export const over = ( tall: number ): number => Math.min( ABOVE, tall / 2, HANGS - tall );
/** how far from the palm the middle of what the fingers hold is, beyond half its size (legs) */
export const FINGERS = 0.012;

/** how high over the ground the middle of a palm is, at the least, whose fingers reach down to it (legs) */
const HANGS_DOWN = 0.1;

/** which way the palms face under what lies in the arms, up and ahead: while it is on the ground, and off it */
export const SCOOPS = [ 0.3, 0.95 ] as const, BEARS = [ 0.99, 0.15 ] as const;

/** How high over the ground a palm is on a load that lies on it (legs). */
export function palmOn( load: Load, hold: Hold, leg: number ): number {

	const tall = load.half[ 1 ] / leg;
	if ( ! singly( hold ) ) return Math.max( tall + ( hold === 'arms' || hold === 'shoulder' ? - tall * SCOOPS[ 0 ] : over( tall ) ), HANGS_DOWN );
	const { at, half, way } = barOf( load, _bar );
	// (on what lies, or beside what stands)
	return ( at[ 1 ] + ( way[ 1 ] ? 0 : half[ 1 ] ) ) / leg + tall + ( hold === 'fingers' ? FINGERS : 0 );

}

/** Which way of a thing (a unit vector along its axes, in place) is up once it lies on the ground that was let go of with
 * this one up, and how high its middle is there (m). What stands does; what is round lies as it comes to; any other
 * falls on the side that its middle is over. */
export function restOf( { half: [ wide, tall, long ], shape = 'box', open, handle }: Load, up: Float64Array ): number {

	if ( shape === 'ball' ) return Math.hypot( up[ 0 ] * wide, up[ 1 ] * tall, up[ 2 ] * long );
	let [ x, y ] = up;
	if ( shape === 'jar' || open || handle && handle.at[ 1 ] > tall / 2 ) up.set( [ 0, 1, 0 ] );
	else if ( shape === 'roll' && Math.hypot( x, y ) > 1e-6 ) up.set( [ x, y, 0 ].map( ( v ) => v / Math.hypot( x, y ) ) );
	else up.set( Math.abs( x ) * tall > Math.abs( y ) * wide ? [ Math.sign( x ), 0, 0 ] : [ 0, Math.sign( y ) || 1, 0 ] );
	[ x, y ] = up;
	return Math.hypot( x * wide, y * tall );

}

/** The room a load takes on the ground (legs): how far it reaches to either side of its middle, along what one hand has
 * hold of or from the one hand to the other, and across that; how high it is; and whether both hands have it. */
export interface Lay { long: number; deep: number; high: number; both: boolean }

/** How a thing lies there, for one hand or for both, with legs so long (m). */
export function layOf( load: Load, alone: boolean, leg: number ): Lay {

	const { half: [ wide, tall, long ] } = load, most = Math.max( wide, long ) / leg, both = ! alone, high = 2 * tall / leg;
	if ( both ) return { long: most, deep: foldsOf( load ) === 2 ? Math.min( wide, long ) / leg : most, high, both };
	const { at, way } = barOf( load, _bar );
	if ( way[ 2 ] ) return { long: ( long + Math.abs( at[ 2 ] ) ) / leg, deep: wide / leg, high, both };
	if ( way[ 0 ] ) return { long: ( wide + Math.abs( at[ 0 ] ) ) / leg, deep: long / leg, high, both };
	return { long: most, deep: most, high, both };

}

/** The points of a thing that would touch the ground first (from its middle, m), turned as it is (`axes`: its own three
 * ways as they are then, one after the other): the lower corners of a box, both ends of what is round, the least point of
 * a ball. Returns how many. */
export function lowest( { half, shape = 'box' }: Load, axes: ArrayLike<number>, out: Float64Array ): number {

	const up = ( i: number ) => axes[ i * 3 + 1 ], n = shape === 'ball' ? 1 : shape === 'roll' ? 2 : 4;
	out.fill( 0, 0, n * 3 );
	const add = ( p: number, i: number, by: number ) => {

		for ( let k = 0; k < 3; k ++ ) out[ p * 3 + k ] += axes[ i * 3 + k ] * by;

	};
	if ( n < 4 ) {

		// (what is round is lowest where its surface faces down)
		const across = n === 1 ? 3 : 2;
		let far = 0;
		for ( let i = 0; i < across; i ++ ) far += ( up( i ) * half[ i ] ) ** 2;
		far = Math.sqrt( far ) || 1;
		for ( let p = 0; p < n; p ++ ) {

			for ( let i = 0; i < across; i ++ ) add( p, i, - up( i ) * half[ i ] ** 2 / far );
			if ( n === 2 ) add( p, 2, p ? half[ 2 ] : - half[ 2 ] );

		}
		return n;

	}
	// (the face that is most below; of what stands round, the square within its rim)
	let low = 0;
	for ( let i = 1; i < 3; i ++ ) if ( Math.abs( up( i ) ) > Math.abs( up( low ) ) ) low = i;
	const a = ( low + 1 ) % 3, b = ( low + 2 ) % 3, wide = shape === 'jar' && low === 1 ? Math.SQRT1_2 : 1;
	for ( let p = 0; p < 4; p ++ ) {

		add( p, low, up( low ) > 0 ? - half[ low ] : half[ low ] );
		add( p, a, ( p & 1 ? 1 : - 1 ) * half[ a ] * wide );
		add( p, b, ( p & 2 ? 1 : - 1 ) * half[ b ] * wide );

	}
	return n;

}

/** How a thing lies on the ground, its length along `turn` (rad, 0 along +z) and `long` to each side of its
 * middle (m), into `out`: how high its underside is there, and how much its front end is up (rad). It lies
 * along the ground's rise from one end to the other, on what stands out of it between them. */
export function lieOn( ground: Ground, x: number, z: number, turn: number, long: number, out: Float64Array ): void {

	const dx = Math.sin( turn ) * long, dz = Math.cos( turn ) * long, front = ground( x + dx, z + dz ), back = ground( x - dx, z - dz );
	out[ 0 ] = Math.max( ground( x, z ), ( front + back ) / 2 );
	out[ 1 ] = long > 0 ? Math.atan2( front - back, long * 2 ) : 0;

}

/** How far the ground under a thing that lies there, its length along `turn`, and close about it (ABOUT), is from being level or a slope (m):
 * there a corner of it would stand off the ground, or in it. */
export function unevenUnder( { half }: Load, ground: Ground, x: number, z: number, turn: number ): number {

	const c = Math.cos( turn ), s = Math.sin( turn ), middle = ground( x, z ), long = half[ 2 ] + ABOUT;
	let most = 0;
	for ( const side of [ half[ 0 ] + ABOUT, - half[ 0 ] - ABOUT ] ) {

		const dx = side * c + long * s, dz = long * c - side * s;
		most = Math.max( most, Math.abs( middle - ( ground( x + dx, z + dz ) + ground( x - dx, z - dz ) ) / 2 ) );

	}
	return most;

}

/** how far off the place it was to lie at a thing may come to lie (m) */
const ABOUT = 0.1;

const _bar = newBar(), _v = new Float64Array( 3 ), _w = new Float64Array( 3 );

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

/** the palms are this far over the middle of what they hold between them at most, and over its underside: what
 * is tall is held low, for it to be clear of the legs (legs) */
const ABOVE = 0.06, HANGS = 0.17;
/** how far over a load's middle the palms are, on one half as high as `tall` (legs) */
export const over = ( tall: number ): number => Math.min( ABOVE, tall / 2, HANGS - tall );
/** how far from the palm the middle of what the fingers hold is, beyond half its size (legs) */
export const FINGERS = 0.012;

/** which way the palms face under what lies in the arms, up and ahead: while it is on the ground, and off it */
export const SCOOPS = [ 0.3, 0.95 ] as const, BEARS = [ 0.99, 0.15 ] as const;

/** How high over the ground a palm is on a load that lies on it (legs). */
export function palmOn( load: Load, hold: Hold, leg: number ): number {

	const tall = load.half[ 1 ] / leg;
	if ( ! singly( hold ) ) return tall + ( hold === 'arms' || hold === 'shoulder' ? - tall * SCOOPS[ 0 ] : over( tall ) );
	const { at, half, way } = barOf( load, _bar );
	// (on what lies, or beside what stands)
	return ( at[ 1 ] + ( way[ 1 ] ? 0 : half[ 1 ] ) ) / leg + tall + ( hold === 'fingers' ? FINGERS : 0 );

}

/** How a thing lies on the ground, its length along `turn` (rad, 0 along +z) and `long` to each side of its
 * middle (m), into `out`: how high its underside is there, and how much its front end is up (rad). It lies
 * along the ground's rise from one end to the other, on what stands out of it between them. */
export function lieOn( ground: Ground, x: number, z: number, turn: number, long: number, out: Float64Array ): void {

	const dx = Math.sin( turn ) * long, dz = Math.cos( turn ) * long, front = ground( x + dx, z + dz ), back = ground( x - dx, z - dz );
	out[ 0 ] = Math.max( ground( x, z ), ( front + back ) / 2 );
	out[ 1 ] = long > 0 ? Math.atan2( front - back, long * 2 ) : 0;

}

const _bar = newBar();

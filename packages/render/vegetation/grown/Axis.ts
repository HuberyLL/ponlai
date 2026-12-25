// A line of growth: a stem, a midrib, a vine or a limb as points, each with its direction and its face.
//
// Every part of a grown plant stands on one (`growAxis`), so one set of numbers (`Bend`) bends them
// all: the curve it grows with, what its weight pulls it down by, its slow swings and its twist.
// Plain numbers, without three: a worker, Node and the browser run it alike.
import type { Rng } from '../../util/noise.ts';

export type Vec = [ number, number, number ];

export const UP: Readonly<Vec> = [ 0, 1, 0 ];
/** The angle between one leaf and the next round a stem, radians. */
export const GOLDEN = Math.PI * ( 3 - Math.sqrt( 5 ) );

export const dot = ( a: Readonly<Vec>, b: Readonly<Vec> ) => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ];
export const cross = ( a: Readonly<Vec>, b: Readonly<Vec> ): Vec => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];
/** `a + b * k` */
export const along = ( a: Readonly<Vec>, b: Readonly<Vec>, k: number ): Vec => [ a[ 0 ] + b[ 0 ] * k, a[ 1 ] + b[ 1 ] * k, a[ 2 ] + b[ 2 ] * k ];
export const mix = ( a: number, b: number, t: number ) => a + ( b - a ) * t;

export function unit( a: Readonly<Vec> ): Vec {

	const l = Math.hypot( a[ 0 ], a[ 1 ], a[ 2 ] ) || 1;
	return [ a[ 0 ] / l, a[ 1 ] / l, a[ 2 ] / l ];

}

/** `v` turned about the unit `axis`. */
export function turn( v: Readonly<Vec>, axis: Readonly<Vec>, angle: number ): Vec {

	const c = Math.cos( angle ), s = Math.sin( angle ), k = dot( axis, v ) * ( 1 - c ), w = cross( axis, v );
	return [ v[ 0 ] * c + w[ 0 ] * s + axis[ 0 ] * k, v[ 1 ] * c + w[ 1 ] * s + axis[ 1 ] * k, v[ 2 ] * c + w[ 2 ] * s + axis[ 2 ] * k ];

}

/** The part of `v` square to the unit `t`, as a unit vector; any square one where `v` lies along `t`. */
export function squareTo( v: Readonly<Vec>, t: Readonly<Vec> ): Vec {

	const q = along( v, t, - dot( v, t ) );
	if ( Math.hypot( ...q ) > 1e-4 ) return unit( q );
	return unit( cross( t, Math.abs( t[ 0 ] ) < 0.8 ? [ 1, 0, 0 ] : [ 0, 0, 1 ] ) );

}

/** A normal deviate from two draws of the stream. */
export const gauss = ( rng: Rng ) => Math.sqrt( - 2 * Math.log( 1 - rng() ) ) * Math.cos( 2 * Math.PI * rng() );
/** A size's factor: `spread` is its usual share more or less. */
export const vary = ( rng: Rng, spread: number ) => Math.exp( Math.max( - 2.5, Math.min( 2.5, gauss( rng ) ) ) * spread );

/** How a line bends on its way. Angles in radians over the whole length. */
export interface Bend {
	/** in the plane of its face: a positive one lays the tip back, away from the face */
	arc?: number;
	/** by its own weight, were it to stand out level all the way */
	weight?: number;
	/** where along it the bend gathers: 0 evenly, 1 toward the tip, -0.5 at the foot */
	limp?: number;
	/** sideways, in its face's own plane: a sickle leaf's */
	sweep?: number;
	/** its slow swings to either side, and how many of them its length holds */
	wander?: number;
	waves?: number;
	/** its face's turn about the line; of a leaf or a shoot, to either side by chance */
	twist?: number;
	/** its end wound up over its face, as a fern's young frond: how many turns, each closer than the last, and where along it they set in */
	coil?: { turns: number; from: number };
	/** where it comes down it goes into the ground and roots again; without this it comes to lie on it */
	roots?: boolean;
}

export interface Axis {
	/** steps + 1 of each, from the foot */
	p: Vec[];
	/** its direction there */
	t: Vec[];
	/** the way its face looks, square to the direction */
	n: Vec[];
	steps: number;
	length: number;
}

const DOWN: Readonly<Vec> = [ 0, - 1, 0 ];
/** the radius of the bend with which a line comes to lie on what it touches, as a share of its length */
const SETTLES = 0.25;

/** A direction and its face, `high` over what the line may not go under (1: the bend's radius over it); in one step it may come down by `most` of that radius. */
function rested( t: Vec, n: Vec, high: number, most: number ): [ Vec, Vec ] {

	const least = high > 0 ? - Math.min( high < 1 ? Math.sqrt( high * ( 2 - high ) ) : 1, high / most ) : Math.min( 0.5, - high / most );
	if ( t[ 1 ] >= least ) return [ t, n ];
	// (on the way it was going; what hung straight down goes the way its face looked, so that it lies on its back)
	const way = unit( [ t[ 0 ] + 0.2 * n[ 0 ], 0, t[ 2 ] + 0.2 * n[ 2 ] ] ), level = Math.sqrt( 1 - least * least ), to: Vec = [ way[ 0 ] * level, least, way[ 2 ] * level ];
	const about = cross( t, to ), s = Math.hypot( ...about ), face = s > 1e-6 ? turn( n, unit( about ), Math.atan2( s, dot( t, to ) ) ) : n;
	// its face rolls round to the sky, or to the ground if it looked there
	const sky = squareTo( UP, to ), k = 0.5 * ( 1 - Math.max( 0, Math.min( 1, high ) ) ), side = dot( face, sky ) < 0 ? - k : k;
	return [ to, squareTo( along( [ face[ 0 ] * ( 1 - k ), face[ 1 ] * ( 1 - k ), face[ 2 ] * ( 1 - k ) ], sky, side ), to ) ];

}

/** The line from `foot` toward `toward` with its upper face toward `face`. Where it would go under the height `floor`, it comes to rest there and runs on over it. */
export function growAxis( foot: Readonly<Vec>, toward: Readonly<Vec>, face: Readonly<Vec>, length: number, steps: number, bend: Bend, rng: Rng, floor?: number ): Axis {

	const swings: [ number, number ] = [ rng() * 6.283, rng() * 6.283 ], free = lineOf( foot, toward, face, length, steps, bend, swings );
	if ( floor === undefined || bend.coil || bend.roots ) return free;
	// (a line that stays over it is left as it grew)
	const over = overIt( foot, floor );
	return free.p.every( ( p ) => p[ 1 ] >= over( p[ 1 ] ) - 1e-6 ) ? free : lineOf( foot, toward, face, length, steps, bend, swings, floor );

}

/** The height a line's next point may not go under, asked from its foot on: `floor`, but its own foot as long as it has not risen over that. */
function overIt( foot: Readonly<Vec>, floor: number ): ( y: number ) => number {

	let clear = foot[ 1 ] >= floor;
	return ( y ) => ( clear ||= y >= floor ) ? floor : foot[ 1 ];

}

function lineOf( foot: Readonly<Vec>, toward: Readonly<Vec>, face: Readonly<Vec>, length: number, steps: number, bend: Bend, [ phase, other ]: readonly [ number, number ], floor?: number ): Axis {

	let t = unit( toward ), n = squareTo( face, t ), p: Vec = [ foot[ 0 ], foot[ 1 ], foot[ 2 ] ];
	const axis: Axis = { p: [ p ], t: [ t ], n: [ n ], steps, length };
	const { arc = 0, weight = 0, limp = 0, sweep = 0, wander = 0, waves = 1.5, twist = 0, coil } = bend;
	/** how far it is wound up at a place along it, radians */
	const wound = ( u: number ) => coil && u > coil.from ? - 6.283 * coil.turns * Math.log( 1 - 0.92 * ( u - coil.from ) / ( 1 - coil.from ) ) / Math.log( 12.5 ) : 0;
	const ds = 1 / steps, stride = length / steps, radius = Math.max( SETTLES * length, 1.5 * stride ), over = floor === undefined ? undefined : overIt( foot, floor );
	for ( let i = 0; i < steps; i ++ ) {

		// (the share of the bend within the step, exact: a bend that gathers at the foot has no value there)
		const share = ( ( i + 1 ) * ds ) ** ( 1 + limp ) - ( i * ds ) ** ( 1 + limp );
		const side = cross( t, n );
		if ( arc !== 0 ) {

			t = turn( t, side, - arc * share );
			n = turn( n, side, - arc * share );

		}
		if ( weight !== 0 ) {

			const about = cross( t, DOWN ), lever = Math.hypot( ...about );
			if ( lever > 1e-5 ) {

				const u = unit( about ), a = Math.min( weight * share * lever, Math.acos( Math.max( - 1, Math.min( 1, - t[ 1 ] ) ) ) );
				t = turn( t, u, a );
				n = turn( n, u, a );

			}

		}
		if ( coil ) {

			const a = wound( ( i + 1 ) * ds ) - wound( i * ds );
			t = turn( t, side, a );
			n = turn( n, side, a );

		}
		if ( sweep !== 0 ) t = turn( t, n, sweep * share );
		if ( wander !== 0 ) {

			const w = 6.283 * waves, q = ( i + 0.5 ) * ds;
			const a = wander * w * Math.cos( w * q + phase ) * ds, b = 0.6 * wander * w * 1.37 * Math.cos( w * 1.37 * q + other ) * ds;
			t = turn( turn( t, n, a ), side, b );

		}
		if ( twist !== 0 ) n = turn( n, t, twist * ds );
		t = unit( t );
		n = squareTo( n, t );
		if ( over ) [ t, n ] = rested( t, n, ( p[ 1 ] - over( p[ 1 ] ) ) / radius, stride / radius );
		p = along( p, t, stride );
		axis.p.push( p );
		axis.t.push( t );
		axis.n.push( n );

	}
	return axis;

}

/** The place at `u` (0 the foot, 1 the tip), between two stations. */
export function axisAt( axis: Axis, u: number ): { p: Vec; t: Vec; n: Vec } {

	const x = Math.max( 0, Math.min( 1, u ) ) * axis.steps, i = Math.min( Math.floor( x ), axis.steps - 1 ), f = x - i;
	const lerp = ( a: Vec, b: Vec ): Vec => [ mix( a[ 0 ], b[ 0 ], f ), mix( a[ 1 ], b[ 1 ], f ), mix( a[ 2 ], b[ 2 ], f ) ];
	const t = unit( lerp( axis.t[ i ], axis.t[ i + 1 ] ) );
	return { p: lerp( axis.p[ i ], axis.p[ i + 1 ] ), t, n: squareTo( lerp( axis.n[ i ], axis.n[ i + 1 ] ), t ) };

}

/** The same line, but nowhere bent tighter than a stem of that radius can be without folding into itself: where it would be, it is drawn out; elsewhere it stays as it is. */
export function eased( points: readonly Vec[], radius: number | ( ( i: number ) => number ), least = 1.6 ): Vec[] {

	const line = points.map( ( p ): Vec => [ ...p ] ), thick = typeof radius === 'number' ? () => radius : radius;
	for ( let pass = 0, tight = 1; tight && pass < 600; pass ++ ) {

		tight = 0;
		for ( let i = 1; i < line.length - 1; i ++ ) {

			const [ a, b, c ] = [ line[ i - 1 ], line[ i ], line[ i + 1 ] ], u: Vec = [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ], v: Vec = [ c[ 0 ] - b[ 0 ], c[ 1 ] - b[ 1 ], c[ 2 ] - b[ 2 ] ];
			const across = cross( u, v ), turn = Math.atan2( Math.hypot( ...across ), u[ 0 ] * v[ 0 ] + u[ 1 ] * v[ 1 ] + u[ 2 ] * v[ 2 ] );
			if ( turn * least * thick( i ) <= ( Math.hypot( ...u ) + Math.hypot( ...v ) ) / 2 ) continue;
			for ( let k = 0; k < 3; k ++ ) b[ k ] = 0.4 * b[ k ] + 0.3 * ( a[ k ] + c[ k ] );
			tight ++;

		}

	}
	return line;

}

/** The line through `points`, its face carried along it without turning. */
export function axisThrough( points: Vec[], face: Readonly<Vec> ): Axis {

	const steps = points.length - 1, axis: Axis = { p: points, t: [], n: [], steps, length: 0 };
	let n = face;
	for ( let i = 0; i <= steps; i ++ ) {

		const a = points[ Math.max( i - 1, 0 ) ], b = points[ Math.min( i + 1, steps ) ], t = unit( [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ] );
		n = squareTo( n, t );
		axis.t.push( t );
		axis.n.push( n as Vec );
		if ( i > 0 ) axis.length += Math.hypot( points[ i ][ 0 ] - points[ i - 1 ][ 0 ], points[ i ][ 1 ] - points[ i - 1 ][ 1 ], points[ i ][ 2 ] - points[ i - 1 ][ 2 ] );

	}
	return axis;

}

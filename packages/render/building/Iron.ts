// Iron from the forge: a nail, the strap of a hinge, the hook it turns on.
//
// All are drawn out of a bar under the hammer, so they are bars whose thickness changes on the way: a nail
// runs out to its point under a head of four or five blows, a strap is wide at the pin, rolled round it, and
// ends in a lobe with a tip. The marks of the blows, the scale of the fire and the rust are their face's own
// (Solid.ts).
import { mulberry32, noise3, smax, type Rng } from '../util/noise.ts';
import { type Vec, gauss, mix } from '../vegetation/grown/Axis.ts';
import type { GrownMesh } from '../vegetation/grown/GrownMesh.ts';
import type { Span } from '../vegetation/grown/Ring.ts';
import { type Body, netOf } from './Net.ts';
import { type Face, growSolid } from './Solid.ts';

/** It lies along x: its point at the far end, the top of its head just before 0. */
export interface Nail extends Face {
	/** from under its head to its point, how thick it is there and here, and how far it may be bent, metres */
	long: number;
	thick: Span;
	bent: number;
	/** how wide and how high the head is, metres, and how many blows made it */
	head: { wide: number; high: number; blows: number };
}

/** The strap of a hinge. It lies along x from the pin's middle at 0, its back on 0, its face toward y; the pin stands along z. */
export interface Strap extends Face {
	/** from the pin to the lobe's middle, how wide it is at the pin and before the lobe, how thick, metres */
	long: number;
	wide: Span;
	thick: number;
	/** the lobe at its end: its radius, and how far the tip stands out beyond it, metres */
	lobe: { radius: number; tip: number };
	/** the pin's radius, metres */
	pin: number;
	/** the holes for its nails: how far from the pin each is, and their radius, metres */
	holes: { at: readonly number[]; radius: number };
}

const bar = ( mesh: GrownMesh, n: Face, body: Body, low: Vec, high: Vec, seed: number ) => growSolid( mesh, n, {
	net: netOf( body, low, high, n.fine ), half: [ ( high[ 0 ] - low[ 0 ] ) / 2, ( high[ 1 ] - low[ 1 ] ) / 2, ( high[ 2 ] - low[ 2 ] ) / 2 ],
	at: ( x, y, z, look, to ) => { to.set( [ x, y, z, look[ 0 ], look[ 1 ], look[ 2 ], 0, 0 ] ); },
}, seed );

/** A line under the hammer is never quite straight: how far it strays at a place, metres. */
const strays = ( rng: Rng, far: number, length: number ) => {

	const o = rng() * 100;
	return ( x: number ) => far * noise3( x / length + o, 1.7, 3.1 );

};

export function growNail( mesh: GrownMesh, n: Nail, seed: number ): void {

	const rng = mulberry32( seed ), { long, thick, head } = n, bend = [ n.bent * gauss( rng ), n.bent * gauss( rng ) ], turn = rng() * 6.283, lean = Math.atan2( head.high - 0.0009, head.wide / 2 ), C = Math.cos( lean ), S = Math.sin( lean );
	const blows = Array.from( { length: head.blows }, ( _, i ) => { const a = turn + ( i + 0.35 * gauss( rng ) ) / head.blows * 6.283; return { y: Math.cos( a ), z: Math.sin( a ), off: head.high * ( 0.9 + 0.25 * rng() ) * C }; } ), aside = [ 0.12 * head.wide * gauss( rng ), 0.12 * head.wide * gauss( rng ) ], own = rng() * 100;
	bar( mesh, n, ( x, y, z ) => {

		const t = Math.max( 0, x / long ), w = mix( thick[ 0 ], thick[ 1 ], Math.min( 1, t ) ** 1.5 ) / 2, Y = y - bend[ 0 ] * t * t * ( 1.6 - 0.6 * t ), Z = z - bend[ 1 ] * t * t;
		const shank = Math.max( smax( Math.abs( Y ) - w, Math.abs( Z ) - w, 0.0009 ), - 0.0005 - x, x - long );
		let top = Math.max( Math.hypot( y - aside[ 0 ], z - aside[ 1 ] ) - head.wide / 2 * ( 1 + 0.16 * noise3( y / head.wide * 2 + own, z / head.wide * 2, 1.3 ) ), x - 0.0006 );
		for ( const b of blows ) top = smax( top, - x * C + ( b.y * y + b.z * z ) * S - b.off, 0.0005 );
		return Math.min( shank, top );

	}, [ - 1.3 * head.high - 0.001, - 0.7 * head.wide - Math.abs( bend[ 0 ] ), - 0.7 * head.wide - Math.abs( bend[ 1 ] ) ], [ long + 0.001, 0.7 * head.wide + Math.abs( bend[ 0 ] ), 0.7 * head.wide + Math.abs( bend[ 1 ] ) ], seed );

}

export function growStrap( mesh: GrownMesh, n: Strap, seed: number ): void {

	const rng = mulberry32( seed ), { long, wide, thick, lobe, pin, holes } = n, side = [ strays( rng, 0.0011, 0.05 ), strays( rng, 0.0011, 0.05 ) ], back = strays( rng, 0.0005, 0.08 ), rise = pin + thick, far = long + lobe.radius + lobe.tip;
	bar( mesh, n, ( x, y, z ) => {

		const w = mix( wide[ 0 ], wide[ 1 ], Math.max( 0, x ) / long ) / 2 + side[ z > 0 ? 0 : 1 ]( x );
		// (seen from its face: the strap, the lobe, the tip drawn out of it)
		const plan = Math.min( Math.max( Math.abs( z ) - w, - x, x - long ), Math.hypot( x - long, z ) - lobe.radius * ( 1 + 0.05 * noise3( x / 0.012, z / 0.012, 7.7 ) ), Math.max( long - x, 0.8 * ( Math.abs( z ) - ( far - x ) * 0.62 ) ) ), Y = y - back( x );
		let d = smax( plan, Math.abs( Y - thick / 2 ) - thick / 2 * ( 1 - 0.25 * Math.max( 0, x / far ) ), 0.0016 );
		for ( const at of holes.at ) d = smax( d, holes.radius - Math.hypot( x - at, z ), 0.0008 );
		const eye = smax( Math.abs( Math.hypot( x, y - rise ) - pin - thick / 2 ) - thick / 2, Math.abs( z ) - wide[ 0 ] / 2 - side[ z > 0 ? 0 : 1 ]( 0 ), 0.0016 );
		return Math.min( d, eye );

	}, [ - rise - 0.002, - 0.002, - wide[ 0 ] / 2 - 0.003 ], [ far + 0.001, 2 * rise + 0.002, Math.max( wide[ 0 ] / 2, lobe.radius ) + 0.004 ], seed );

}

/** The hook a strap turns on: its pin through the strap's eye, along z, on an arm that is driven into the post behind it. */
export function growHook( mesh: GrownMesh, n: Strap, seed: number ): void {

	const { pin, thick, wide } = n, rise = pin + thick, half = wide[ 0 ] / 2, arm = 0.8 * pin, deep = 0.04;
	bar( mesh, n, ( x, y, z ) => {

		const stem = smax( Math.hypot( x, y - rise ) - 0.93 * pin, Math.abs( z + 0.5 * arm ) - half - 0.009 - 0.5 * arm, 0.0022 ), foot = Math.max( smax( Math.abs( x ) - 1.05 * arm, Math.abs( z + half + 0.004 + arm ) - arm, 0.0024 ), y - rise - 0.5 * pin, - deep - y );
		return Math.min( stem, foot );

	}, [ - 1.4 * pin, - deep - 0.001, - half - 0.014 - 2.2 * arm ], [ 1.4 * pin, rise + 1.2 * pin, half + 0.012 ], seed );

}

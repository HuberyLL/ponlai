// A look at a flight before it is filmed: a few of its pictures, so coarse that hundreds can be judged a second.
//
// Each picture is a few hundred sight lines (Land.ts). What they meet says what a trained eye asks of a picture
// of a land: how much sky it has, whether it has a foreground, a middle and a distance, how the light falls,
// whether its subject is seen, where in the frame and how large, and how fast all of it passes.
import { axes, axesOf } from '../Framing.ts';
import type { Vec3 } from '../Vec.ts';
import type { Aloft, Flight } from './Flight.ts';
import type { Land } from './Land.ts';
import type { Sight } from './scout.ts';

export interface Look {
	/** shares of the picture: the sky, water, dry land, and where the land has ended with nothing there */
	sky: number; water: number; dry: number; nothing: number;
	/** how far off the nearest tenth of it is, and its middle (m) */
	near: number; middle: number;
	/** how many depths it has: 1 all of it as far off, more the more it is spread from near to far */
	layers: number;
	/** the share of the land in it that the sun reaches, and how far the sun stands from behind the camera: 0 there, 1 beside it, 2 in its face */
	lit: number; sun: number;
	/** the subject: the share of it that is in the picture with nothing before it, its middle, and how much of the frame's height it takes */
	seen: number; x: number; y: number; size: number;
	/** how fast what is seen passes (radians a second): the middle and the fastest tenth, from the camera's way alone; and how fast the view turns */
	flow: number; rush: number; turn: number;
}

const ACROSS = 24, DOWN = 10;
// how far off everything is in a picture of nothing but sky (m)
const SKY = 1e5;
const _axes = axes();

export function lookAt( land: Land, view: Aloft, goes: Readonly<Vec3>, turn: number, aspect: number, sun: Readonly<Vec3>, sight: Sight | null ): Look {

	const { right, up, ahead } = axesOf( view, _axes ), { position: eye } = view, t = Math.tan( view.fov / 2 ), n = ACROSS * DOWN, far: number[] = [], flows: number[] = [];
	let sky = 0, water = 0, nothing = 0, lit = 0, ground = 0;
	for ( let j = 0; j < DOWN; j ++ ) for ( let i = 0; i < ACROSS; i ++ ) {

		const u = ( ( i + 0.5 ) / ACROSS * 2 - 1 ) * t * aspect, v = ( 1 - ( j + 0.5 ) / DOWN * 2 ) * t, l = Math.sqrt( 1 + u * u + v * v );
		const way = { x: ( ahead.x + right.x * u + up.x * v ) / l, y: ( ahead.y + right.y * u + up.y * v ) / l, z: ( ahead.z + right.z * u + up.z * v ) / l };
		let d = land.see( eye, way ), wet = false;
		if ( d === Infinity ) {

			// (the sea goes on beyond the map)
			if ( way.y < - 0.002 && land.sea !== null ) { d = ( eye.y - land.sea ) / - way.y; wet = true; } else if ( way.y < - 0.01 ) { nothing ++; continue; } else { sky ++; continue; }

		}
		const x = eye.x + way.x * d, z = eye.z + way.z * d;
		// (a rough flight may graze a crown)
		d = Math.max( d, 0.5 );
		far.push( d );
		const across = goes.x * way.x + goes.y * way.y + goes.z * way.z;
		flows.push( Math.sqrt( Math.max( goes.x ** 2 + goes.y ** 2 + goes.z ** 2 - across ** 2, 0 ) ) / d );
		if ( wet || land.wet( x, z ) ) { water ++; continue; }
		ground ++;
		if ( ( i + j ) % 2 || sun.y <= 0 ) continue;
		const y = land.top( x, z ), slope = ( land.top( x + 6, z ) - land.top( x - 6, z ) ) / 12, rise = ( land.top( x, z + 6 ) - land.top( x, z - 6 ) ) / 12;
		if ( sun.y - slope * sun.x - rise * sun.z > 0 && land.see( { x: x + sun.x * 8, y: y + 3 + sun.y * 8, z: z + sun.z * 8 }, sun, 3000 ) === Infinity ) lit += 2;

	}
	far.sort( ( a, b ) => a - b );
	flows.sort( ( a, b ) => a - b );
	// how evenly the depths are taken up, each two and a half times as far as the one before
	const bins = new Map<number, number>();
	for ( const d of far ) { const b = Math.floor( Math.log( d ) / Math.log( 2.5 ) ); bins.set( b, ( bins.get( b ) ?? 0 ) + 1 ); }
	let layers = 0;
	for ( const c of bins.values() ) layers -= c / far.length * Math.log( c / far.length );

	// the subject
	let seen = 0, sx = 0, sy = 0, low = Infinity, high = - Infinity;
	for ( const p of sight?.body ?? [] ) {

		const dx = p.x - eye.x, dy = p.y + 2 - eye.y, dz = p.z - eye.z, depth = dx * ahead.x + dy * ahead.y + dz * ahead.z;
		if ( depth <= 1 ) continue;
		const x = ( dx * right.x + dy * right.y + dz * right.z ) / depth / t / aspect, y = ( dx * up.x + dy * up.y + dz * up.z ) / depth / t;
		if ( Math.abs( x ) > 1 || Math.abs( y ) > 1 || ! land.sees( eye, { x: p.x, y: p.y + 2, z: p.z }, 30 ) ) continue;
		seen ++;
		sx += x;
		sy += y;
		low = Math.min( low, y );
		high = Math.max( high, y );

	}
	return {
		sky: sky / n, water: water / n, dry: ground / n, nothing: nothing / n, near: far[ Math.floor( far.length * 0.1 ) ] ?? SKY, middle: far[ far.length >> 1 ] ?? SKY, layers: far.length ? Math.exp( layers ) : 0,
		lit: ground ? Math.min( lit / ground, 1 ) : 1, sun: 1 + ( ahead.x * sun.x + ahead.z * sun.z ) / Math.max( Math.hypot( ahead.x, ahead.z ) * Math.hypot( sun.x, sun.z ), 1e-6 ),
		seen: sight ? seen / sight.body.length : 0, x: seen ? sx / seen : 0, y: seen ? sy / seen : 0, size: seen > 1 ? ( high - low ) / 2 : 0,
		flow: flows[ flows.length >> 1 ] ?? 0, rush: flows[ Math.floor( flows.length * 0.9 ) ] ?? 0, turn,
	};

}

/** A flight's pictures at even times, its first and its last among them. */
export function glance( land: Land, flight: Flight, aspect: number, sun: Readonly<Vec3>, sight: Sight | null, count = 5 ): Look[] {

	return Array.from( { length: count }, ( _, k ) => {

		const time = Math.min( Math.max( k / ( count - 1 ) * flight.long, 0.17 ), flight.long - 0.17 ), a = flight.at( time - 0.17 ), b = flight.at( time + 0.17 ), d = 0.34;
		const goes = { x: ( b.position.x - a.position.x ) / d, y: ( b.position.y - a.position.y ) / d, z: ( b.position.z - a.position.z ) / d };
		return lookAt( land, flight.at( time ), goes, Math.hypot( ( b.yaw - a.yaw ) * Math.cos( b.pitch ), b.pitch - a.pitch ) / d, aspect, sun, sight );

	} );

}

/** What a picture should be: one of its numbers at one of the looks (all of them when left out) from `low` to `high`, and
 * how far outside it is no use any more. */
export interface Wish { of: keyof Look; at?: number; low?: number; high?: number; soft: number; weight?: number }

/** How well a flight's pictures are what is wished for, 0 to 1. */
export function judge( looks: readonly Look[], wishes: readonly Wish[] ): number {

	let sum = 0, all = 0;
	for ( const { of, at, low = - Infinity, high = Infinity, soft, weight = 1 } of wishes ) for ( const look of at === undefined ? looks : [ looks[ at ] ] ) {

		const v = look[ of ], off = Math.max( low - v, v - high, 0 ) / soft, share = weight / ( at === undefined ? looks.length : 1 );
		sum -= share * Math.min( off * off, 9 );
		all += share;

	}
	return Math.exp( sum / all * 2 );

}

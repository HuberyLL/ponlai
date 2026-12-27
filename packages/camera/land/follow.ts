// Films something that moves: a bird, a ship, a rider, whatever goes its own way over a land.
//
// First a way is found for the one who moves, one that is worth following: toward a sight, over what gives the picture
// depth. Then the camera goes with them. It keeps a place by them that may change as it goes on,
// and it is heavier than they are, so it comes after what they do a moment late and evens it out; that is what
// makes them seem alive and the camera seem real.
//
// As with the moves (moves.ts), nothing here knows a land. Each way of following gives plans from a few numbers,
// they are looked at in rough pictures, and the best is taken.
import { RAD, clamp, vec, wrap, type Vec3 } from '../Vec.ts';
import { HOURS, lots, type Shooting } from './film.ts';
import { evened, fly, type Aloft, type Flight } from './Flight.ts';
import { glance, judge, type Wish } from './glance.ts';
import type { Land } from './Land.ts';
import { scout, type Sight } from './scout.ts';

/** Who moves: how fast (m/s), how large (m), and how high over what lies under them they like to go (m). */
export interface Mover { speed: number; size: number; over: readonly [ number, number ] }

export type FollowName = 'behind';

export interface Follow { how: FollowName; mover: Mover; long?: number; hours?: readonly number[]; seed?: number }

/** What it became: the camera's flight, the way of the one it follows, what they go toward, and the hour. */
export interface Followed { flight: Flight; mover: Flight; sight: Sight; hour: number; worth: number }

/** Where the camera is, seen from the one it follows, at a share of the time: so many of their sizes behind, to their right and over
 * them; and where in the frame they stand. */
interface Place { at: number; back: number; side: number; up: number; x: number; y: number }

interface Way { long: number; fov( u: readonly number[] ): number; places( u: readonly number[] ): Place[]; wishes: readonly Wish[] }

const mix = ( a: number, b: number, u: number ): number => a + ( b - a ) * u;
const ease = ( t: number ): number => { const c = clamp( t, 0, 1 ); return c * c * ( 3 - 2 * c ); };

const LANDS: readonly Wish[] = [
	{ of: 'nothing', high: 0, soft: 0.02, weight: 3 },
	{ of: 'layers', low: 3, soft: 1.4, weight: 1.5 },
	{ of: 'lit', low: 0.35, high: 0.9, soft: 0.3 },
	{ of: 'sun', low: 0.35, high: 1.6, soft: 0.5 },
	{ of: 'turn', high: 0.22, soft: 0.12, weight: 1.5 },
];
// something near enough under or beside them to slide by
const NEAR: Wish = { of: 'near', high: 45, soft: 60, weight: 1.5 };

// numbers 5 to 9 of a plan are the camera's; those before are the way of the one who moves
// (another way to follow is another line here, written when a scene asks for it)
export const WAYS: Readonly<Record<FollowName, Way>> = {
	/** Behind and a little over them: we go where they go. */
	behind: { long: 10, fov: ( u ) => mix( 36, 48, u[ 5 ] ), places: ( u ) => [ { at: 0, back: mix( 3, 5, u[ 6 ] ), side: mix( - 1.2, 1.2, u[ 7 ] ), up: mix( 0.7, 1.8, u[ 8 ] ), x: 0, y: - 0.12 }, { at: 1, back: mix( 3.6, 6.5, u[ 6 ] ), side: mix( - 1.2, 1.2, u[ 9 ] ), up: mix( 0.8, 2.2, u[ 8 ] ), x: 0, y: - 0.2 } ], wishes: [ ...LANDS, { of: 'sky', low: 0.14, high: 0.42, soft: 0.14, weight: 2 }, { of: 'seen', at: 4, low: 0.6, soft: 0.4, weight: 1.5 }, NEAR, { of: 'middle', low: 200, soft: 200 } ] },
};

// numbers a second in the tables here; how far the camera evens out the place and the heading of the one it follows (s)
const RATE = 30, HEAVY = { place: 0.5, heading: 1.3, gaze: 0.35 };

/** The camera that goes with a flight. */
function beside( land: Land, mover: Flight, way: Way, u: readonly number[], size: number, rough: boolean ): Flight | null {

	const { long } = mover, rate = rough ? 6 : RATE, n = Math.round( long * rate ), places = way.places( u ), fov = way.fov( u ) * RAD, t = Math.tan( fov / 2 );
	const rows = { x: new Float64Array( n + 1 ), y: new Float64Array( n + 1 ), z: new Float64Array( n + 1 ), h: new Float64Array( n + 1 ) };
	for ( let k = 0; k <= n; k ++ ) {

		const time = k / rate, a = mover.at( Math.max( time - 0.1, 0 ) ).position, b = mover.at( Math.min( time + 0.1, long ) ).position, p = mover.at( time ).position, h = Math.atan2( b.x - a.x, b.z - a.z );
		rows.x[ k ] = p.x;
		rows.y[ k ] = p.y;
		rows.z[ k ] = p.z;
		rows.h[ k ] = k ? rows.h[ k - 1 ] + wrap( h - rows.h[ k - 1 ] ) : h;

	}
	const own = { x: rows.x.slice(), y: rows.y.slice(), z: rows.z.slice() }, heavy = { x: evened( rows.x, HEAVY.place * rate ), y: evened( rows.y, HEAVY.place * rate ), z: evened( rows.z, HEAVY.place * rate ), h: evened( rows.h, HEAVY.heading * rate ) };
	const placeAt = ( s: number ): Place => {

		let i = 0;
		while ( i + 1 < places.length && places[ i + 1 ].at <= s ) i ++;
		const a = places[ i ], b = places[ i + 1 ] ?? a, k = b.at > a.at ? ease( ( s - a.at ) / ( b.at - a.at ) ) : 0;
		return { at: s, back: mix( a.back, b.back, k ), side: mix( a.side, b.side, k ), up: mix( a.up, b.up, k ), x: mix( a.x, b.x, k ), y: mix( a.y, b.y, k ) };

	};
	const from = ( k: number, p: Place ): Vec3 => { const s = Math.sin( heavy.h[ k ] ), c = Math.cos( heavy.h[ k ] ); return vec( heavy.x[ k ] + ( - s * p.back - c * p.side ) * size, heavy.y[ k ] + p.up * size, heavy.z[ k ] + ( - c * p.back + s * p.side ) * size ); };
	const x = new Float64Array( n + 1 ), y = x.slice(), z = x.slice(), yaw = x.slice(), pitch = x.slice();
	for ( let k = 0; k <= n; k ++ ) { const p = from( k, placeAt( k / n ) ); x[ k ] = p.x; y[ k ] = p.y; z[ k ] = p.z; }
	// clear of the land: lifted where it has to be, and before and after it
	const room = Math.min( size * 0.8, 3 ), lift = new Float64Array( n + 1 );
	for ( let k = 0; k <= n; k ++ ) { const lack = room - ( y[ k ] - land.above( x[ k ], z[ k ], room ) ); if ( lack > 6 * size ) return null; for ( let i = Math.max( k - Math.round( rate * 1.2 ), 0 ); lack > 0 && i <= Math.min( k + Math.round( rate * 1.2 ), n ); i ++ ) lift[ i ] = Math.max( lift[ i ], lack ); }
	const raised = evened( lift, 0.5 * rate );
	for ( let k = 0; k <= n; k ++ ) y[ k ] += Math.max( raised[ k ], 0 );
	for ( let k = 0; k <= n; k ++ ) {

		const p = placeAt( k / n ), dx = own.x[ k ] - x[ k ], dy = own.y[ k ] - y[ k ], dz = own.z[ k ] - z[ k ], a = Math.atan2( - dx, - dz ) + Math.atan( p.x * t * 2.39 );
		yaw[ k ] = k ? yaw[ k - 1 ] + wrap( a - yaw[ k - 1 ] ) : a;
		pitch[ k ] = - Math.atan2( dy, Math.hypot( dx, dz ) ) + Math.atan( p.y * t );

	}
	const turns = evened( yaw, HEAVY.gaze * rate ), tilts = evened( pitch, HEAVY.gaze * rate ), at = ( row: Float64Array, u: number ): number => {

		const i = Math.min( Math.floor( u ), n - 1 ), f = u - i, q = ( k: number ) => k < 0 ? 2 * row[ 0 ] - row[ 1 ] : k > n ? 2 * row[ n ] - row[ n - 1 ] : row[ k ], a = q( i - 1 ), b = q( i ), c = q( i + 1 ), d = q( i + 2 );
		return b + f / 2 * ( c - a + f * ( 2 * a - 5 * b + 4 * c - d + f * ( 3 * ( b - c ) + d - a ) ) );

	};
	return { plan: { ...mover.plan, name: 'follow' }, long, length: mover.length, way: mover.way, gone: ( time ) => clamp( time / long, 0, 1 ), at( time ): Aloft {

		const k = clamp( time * rate, 0, n );
		return { position: vec( at( x, k ), at( y, k ), at( z, k ) ), yaw: at( turns, k ), pitch: clamp( at( tilts, k ), - 89 * RAD, 89 * RAD ), roll: 0, fov };

	} };

}

/** How well the one who is followed is seen all along: in the frame, and nothing before them. */
function kept( land: Land, camera: Flight, mover: Flight, size: number, aspect: number ): number {

	let good = 0;
	for ( let k = 0; k <= 12; k ++ ) {

		const time = k / 12 * camera.long, v = camera.at( time ), p = mover.at( time ).position, dx = p.x - v.position.x, dy = p.y - v.position.y, dz = p.z - v.position.z, d = Math.hypot( dx, dy, dz ), t = Math.tan( v.fov / 2 );
		const off = Math.hypot( wrap( Math.atan2( - dx, - dz ) - v.yaw ) * Math.cos( v.pitch ) / Math.atan( t * aspect ), ( Math.atan2( dy, Math.hypot( dx, dz ) ) + v.pitch ) / Math.atan( t ) );
		if ( d > size * 0.7 && off < 0.75 && land.sees( v.position, p, size ) ) good ++;

	}
	return ( good / 13 ) ** 2;

}

export function follow( land: Land, { how, mover, long: asked, hours = HOURS, seed = 1 }: Follow, { aspect, sunAt, sights = scout( land ), tries = 260 }: Shooting ): Followed | null {

	const way = WAYS[ how ], long = asked ?? way.long, lot = lots( seed * 6007 + how.length * 7907 );
	const both = ( u: readonly number[], sight: Sight, rough: boolean ): { flight: Flight; mover: Flight } | null => {

		// toward the sight from a side of it, in a wide bend, as fast as they go
		const far = mover.speed * long, a = sight.facing + mix( - 1.6, 1.6, u[ 0 ] ), end = mix( 60, 900, u[ 1 ] ), bow = mix( - 0.35, 0.35, u[ 2 ] ), over = mix( mover.over[ 0 ], mover.over[ 1 ], u[ 3 ] ), rise = mix( - 0.35, 0.5, u[ 4 ] ), n = Math.max( Math.round( far / 45 ), 4 ), line: Vec3[] = [];
		for ( let k = 0; k <= n; k ++ ) { const s = k / n, l = end + far * ( 1 - s ), b = a + bow * ( s - 0.5 ) * far / Math.max( l, 200 ); line.push( vec( sight.at.x + Math.sin( b ) * l, 0, sight.at.z + Math.cos( b ) * l ) ); }
		// (as high as what lies about there asks for, not over each tree anew)
		const ground = Float64Array.from( line, ( p ) => land.above( p.x, p.z, 25 ) ), soft = evened( ground, 1.2 );
		line.forEach( ( p, k ) => { p.y = Math.max( soft[ k ], ground[ k ] ) + over * ( 1 + rise * k / n ); } );
		const goes = fly( land, { name: 'goes', long, way: line, gaze: [ { at: 0, to: 'ahead' } ], fov: 40, clear: Math.min( mover.over[ 0 ], 6 ), near: 0 }, rough );
		if ( ! goes || Math.abs( goes.length / long / mover.speed - 1 ) > 0.3 ) return null;
		const flight = beside( land, goes, way, u, mover.size, rough );
		return flight && { flight, mover: goes };

	};
	const worthOf = ( u: readonly number[], sight: Sight, hour: number ): number => {

		const made = both( u, sight, true );
		return made ? judge( glance( land, made.flight, aspect, sunAt( hour ), sight ), way.wishes ) * kept( land, made.flight, made.mover, mover.size, aspect ) * ( 0.85 + 0.15 * sight.worth ) : 0;

	};
	let best: { u: number[]; sight: Sight; hour: number; worth: number } | null = null;
	for ( let k = 0; k < tries * 1.3; k ++ ) {

		const near: boolean = best !== null && k > tries, u: number[] = Array.from( { length: 10 }, ( _, q ) => near ? clamp( best!.u[ q ] + ( lot() + lot() + lot() - 1.5 ) * 0.16, 0, 1 ) : lot() ), sight: Sight = near ? best!.sight : sights[ k % sights.length ], hour: number = near ? best!.hour : hours[ Math.floor( lot() * hours.length ) ], worth: number = worthOf( u, sight, hour );
		if ( worth > ( best?.worth ?? 0 ) ) best = { u, sight, hour, worth };

	}
	if ( ! best ) return null;
	const made = both( best.u, best.sight, false );
	return made && { ...made, sight: best.sight, hour: best.hour, worth: best.worth };

}

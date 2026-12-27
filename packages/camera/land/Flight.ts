// A camera's way over the land: where it goes, what it looks at and how fast, worked out before it starts.
//
// A plan says the way as a few places, the gaze as what is looked at when, and the lens. The flight makes of it
// what a heavy machine in good hands would do:
//
// - The way is a curve without a kink in its bends (a cubic B-spline), lifted until it is clear of the land.
// - The pace is told in the picture, not in metres: a camera seems fast when what is near passes fast, so it
//   goes as fast as its distance to that allows. A way out from a detail to a whole coast then grows by the
//   same share every second, and a low pass over water slows of itself where the shore comes near.
// - The gaze passes from one thing to the next without a start or a stop, since it is evened out over the
//   time around it, before and after alike.
// - It leans into its bends a little, as whatever flies does.
import { RAD, clamp, vec, wrap, type Vec3 } from '../Vec.ts';
import type { Land } from './Land.ts';

/** What is looked at from a share `at` of the time on: straight on along the way, a place, or a direction (degrees;
 * `yaw` counter-clockwise from -z, `pitch` down). `up` lifts the gaze over it (degrees), and `x` and `y` are where in
 * the frame it stands. */
export interface Gaze { at: number; to: 'ahead' | Vec3 | { yaw: number; pitch: number }; up?: number; x?: number; y?: number }

export interface Plan {
	name: string;
	/** how long it takes (s) */
	long: number;
	/** the places it goes by (m); one alone and the camera stands */
	way: readonly Vec3[];
	gaze: readonly Gaze[];
	/** the shares the gaze and the lens go by are of the way, not of the time: for a flight of several parts */
	by?: 'way';
	/** the vertical field of view (degrees), or the first and the last, or what it is at which share */
	fov: number | readonly [ number, number ] | readonly { at: number; to: number }[];
	/** how far it keeps from everything (m), all the way or at each of its places */
	clear: number | readonly number[];
	/** how much the pace goes by what is near: 0 so many metres a second all the way, 1 all of it */
	near?: number;
	/** it starts, or ends, standing still; else it is under way as the picture begins and ends */
	rests?: { start?: boolean; end?: boolean };
	/** how much the pace is held back or urged on at shares of the way, for a flight of several parts */
	urge?: readonly { at: number; by: number }[];
}

/** The camera at a time of the flight. */
export interface Aloft { position: Vec3; yaw: number; pitch: number; roll: number; fov: number }

export interface Flight {
	readonly plan: Plan;
	readonly long: number;
	/** metres it goes */
	readonly length: number;
	at( time: number ): Aloft;
	/** the share of the way that lies behind at a time */
	gone( time: number ): number;
	/** the places it goes by, once it is clear of the land */
	readonly way: readonly Vec3[];
}

// numbers a second in the table a flight is, and how far its gaze and its pace are evened out (s)
const RATE = 30, EVEN = { gaze: 0.6, pace: 0.45, lean: 0.7 };
// the share of a bend's pull it leans into, and at most how far (radians)
const LEAN = 0.4, MOST = 11 * RAD;
// how the land lies round it is felt along these (across, up, ahead)
const FEEL = [ [ 0, - 1, 0 ], [ 0, - 0.7, 0.7 ], [ 0, - 0.35, 0.94 ], [ 0.8, - 0.4, 0.45 ], [ - 0.8, - 0.4, 0.45 ], [ 0.94, - 0.05, 0.34 ], [ - 0.94, - 0.05, 0.34 ], [ 0, - 0.08, 1 ] ] as const;
const FARTHEST = 6000;

/** A point of the cubic B-spline through the neighbourhood of `p`; its ends are the first and the last. */
function curve( p: readonly Vec3[], u: number ): Vec3 {

	const n = p.length - 1, i = Math.min( Math.floor( u * n ), n - 1 ), t = u * n - i, s = 1 - t;
	const at = ( k: number ): Vec3 => k < 0 ? { x: 2 * p[ 0 ].x - p[ 1 ].x, y: 2 * p[ 0 ].y - p[ 1 ].y, z: 2 * p[ 0 ].z - p[ 1 ].z } : k > n ? { x: 2 * p[ n ].x - p[ n - 1 ].x, y: 2 * p[ n ].y - p[ n - 1 ].y, z: 2 * p[ n ].z - p[ n - 1 ].z } : p[ k ];
	const a = at( i - 1 ), b = at( i ), c = at( i + 1 ), d = at( i + 2 ), w = [ s * s * s / 6, ( 3 * t * t * t - 6 * t * t + 4 ) / 6, ( - 3 * t * t * t + 3 * t * t + 3 * t + 1 ) / 6, t * t * t / 6 ];
	return vec( w[ 0 ] * a.x + w[ 1 ] * b.x + w[ 2 ] * c.x + w[ 3 ] * d.x, w[ 0 ] * a.y + w[ 1 ] * b.y + w[ 2 ] * c.y + w[ 3 ] * d.y, w[ 0 ] * a.z + w[ 1 ] * b.z + w[ 2 ] * c.z + w[ 3 ] * d.z );

}

/** Evens a row of numbers out over `width` places either side; its ends stay, and it goes on beyond them as it came, or
 * comes to rest there. */
export function evened( row: Float64Array, width: number, rests: { start?: boolean; end?: boolean } = {} ): Float64Array {

	const n = row.length, r = Math.min( Math.ceil( width * 2.5 ), n - 1 ), out = new Float64Array( n ), k = Array.from( { length: r + 1 }, ( _, i ) => Math.exp( - 0.5 * ( i / Math.max( width, 1e-6 ) ) ** 2 ) );
	const at = ( i: number ) => i < 0 ? rests.start ? row[ - i ] : 2 * row[ 0 ] - row[ - i ] : i >= n ? rests.end ? row[ 2 * n - 2 - i ] : 2 * row[ n - 1 ] - row[ 2 * n - 2 - i ] : row[ i ], sum = k.reduce( ( s, v, i ) => s + ( i ? 2 * v : v ), 0 );
	for ( let i = 0; i < n; i ++ ) {

		let v = k[ 0 ] * row[ i ];
		for ( let j = 1; j <= r; j ++ ) v += k[ j ] * ( at( i - j ) + at( i + j ) );
		out[ i ] = v / sum;

	}
	// (coming to rest it falls short of its end by a little, which all of it makes up)
	const a = out[ 0 ], b = out[ n - 1 ];
	if ( ( rests.start || rests.end ) && b !== a ) for ( let i = 0; i < n; i ++ ) out[ i ] = row[ 0 ] + ( out[ i ] - a ) / ( b - a ) * ( row[ n - 1 ] - row[ 0 ] );
	return out;

}

/** How far a flight keeps from everything at a share of its places (m). */
export function roomAt( clear: Plan[ 'clear' ], u: number ): number {

	if ( typeof clear === 'number' ) return clear;
	const i = Math.min( Math.floor( u * ( clear.length - 1 ) ), clear.length - 2 ), t = u * ( clear.length - 1 ) - i;
	return clear[ i ] + ( clear[ i + 1 ] - clear[ i ] ) * t;

}

/** Lifts a way until all of it is `clear` of the land, or null where that cannot be. */
export function lifted( land: Land, way: readonly Vec3[], clear: number | readonly number[], rough = false ): Vec3[] | null {

	const p = way.map( ( v ) => ( { ...v } ) ), n = p.length - 1, along = p.reduce( ( l, v, k ) => k ? l + Math.hypot( v.x - p[ k - 1 ].x, v.y - p[ k - 1 ].y, v.z - p[ k - 1 ].z ) : 0, 0 ), steps = Math.min( Math.max( n * 6, 24, Math.ceil( along / ( rough ? 24 : 7 ) ) ), 1500 );
	for ( let round = 0; round < 24; round ++ ) {

		let worst = 0;
		const lift = new Float64Array( n + 1 );
		for ( let k = 0; k <= steps; k ++ ) {

			const c = curve( p, k / steps );
			// (over water it may go lower than over a wood)
			const all = roomAt( clear, k / steps ), room = land.wet( c.x, c.z ) ? Math.min( all, 2 ) : all, short = room - ( c.y - land.above( c.x, c.z, room ) );
			if ( short <= 0.05 ) continue;
			// (a wall beside it is no floor under it)
			const lack = room - land.free( c, room );
			if ( lack <= 0.05 ) continue;
			worst = Math.max( worst, lack );
			const u = k / steps * n;
			for ( let i = Math.max( Math.floor( u ) - 1, 0 ); i <= Math.min( Math.floor( u ) + 2, n ); i ++ ) lift[ i ] = Math.max( lift[ i ], Math.min( short, lack * 2 ) * Math.max( 1 - Math.abs( u - i ) / 2, 0.25 ) );

		}
		if ( worst === 0 ) return p;
		for ( let i = 0; i <= n; i ++ ) p[ i ].y += lift[ i ] * 1.15 + ( lift[ i ] > 0 ? 0.2 : 0 );

	}
	return null;

}

/** How near everything feels from a place that looks `yaw` way (m): the harmonic mean of what lies around. */
export function nearness( land: Land, p: Readonly<Vec3>, yaw: number ): number {

	const s = - Math.sin( yaw ), c = - Math.cos( yaw );
	let sum = 0;
	for ( const [ x, y, z ] of FEEL ) sum += 1 / clamp( land.see( p, { x: s * z - c * x, y, z: c * z + s * x }, FARTHEST ), 1.5, FARTHEST );
	return FEEL.length / sum;

}

/** Works a plan out, or null where its way cannot be cleared. `rough` does with fewer places, for a first look. */
export function fly( land: Land, plan: Plan, rough = false ): Flight | null {

	const { long, rests = {}, near = 0.6 } = plan, stands = plan.way.length < 2, way = stands ? [ ...plan.way ] : lifted( land, plan.way, plan.clear, rough );
	if ( ! way || stands && land.free( way[ 0 ], roomAt( plan.clear, 0 ) ) < roomAt( plan.clear, 0 ) * 0.8 ) return null;
	const rate = rough ? 6 : RATE, frames = Math.max( Math.round( long * rate ), 4 ), x = new Float64Array( frames + 1 ), y = x.slice(), z = x.slice();
	const behind = new Float64Array( frames + 1 );
	let length = 0;
	if ( stands ) { x.fill( way[ 0 ].x ); y.fill( way[ 0 ].y ); z.fill( way[ 0 ].z ); } else {

		// the way in short steps, and how long each takes at the pace it is worth
		const steps = Math.min( Math.max( ( way.length - 1 ) * ( rough ? 6 : 24 ), rough ? 24 : 160 ), 1200 ), points = Array.from( { length: steps + 1 }, ( _, k ) => curve( way, k / steps ) ), pace = new Float64Array( steps + 1 ), run = new Float64Array( steps + 1 );
		for ( let k = 1; k <= steps; k ++ ) run[ k ] = run[ k - 1 ] + Math.hypot( points[ k ].x - points[ k - 1 ].x, points[ k ].y - points[ k - 1 ].y, points[ k ].z - points[ k - 1 ].z );
		length = run[ steps ];
		if ( length < 1e-3 ) return null;
		// (what is looked at all along counts too: a way out from a flower is slow while the flower is near)
		const held = plan.gaze.map( ( g ) => g.to ).filter( ( to ): to is Vec3 => typeof to === 'object' && 'x' in to ), aim = held.length === plan.gaze.length ? held[ 0 ] : null;
		for ( let k = 0; k <= steps; k ++ ) {

			const a = points[ Math.max( k - 1, 0 ) ], b = points[ Math.min( k + 1, steps ) ], p = points[ k ], d = nearness( land, p, Math.atan2( a.x - b.x, a.z - b.z ) );
			pace[ k ] = Math.log( aim ? 2 / ( 1 / d + 1 / Math.max( Math.hypot( aim.x - p.x, aim.y - p.y, aim.z - p.z ), 1 ) ) : d ) * near;
			if ( plan.urge ) {

				const s = run[ k ] / length, i = plan.urge.findIndex( ( v ) => v.at > s ), q = i < 0 ? plan.urge.length - 1 : Math.max( i, 1 ), [ from, to ] = [ plan.urge[ q - 1 ], plan.urge[ q ] ?? plan.urge[ q - 1 ] ], t = to.at > from.at ? clamp( ( s - from.at ) / ( to.at - from.at ), 0, 1 ) : 0;
				pace[ k ] += Math.log( from.by ) + ( Math.log( to.by ) - Math.log( from.by ) ) * t * t * ( 3 - 2 * t );

			}

		}
		const soft = evened( pace, steps / 40 ), time = new Float64Array( steps + 1 ), mean = soft.reduce( ( s, v ) => s + v, 0 ) / soft.length;
		for ( let k = 1; k <= steps; k ++ ) {

			// (from rest it gathers way evenly: the pace goes by the root of what lies behind)
			const s = ( run[ k ] + run[ k - 1 ] ) / 2 / length, v = Math.exp( ( soft[ k ] + soft[ k - 1 ] ) / 2 - mean ) * ( rests.start ? Math.min( Math.sqrt( s / 0.16 ), 1 ) : 1 ) * ( rests.end ? Math.min( Math.sqrt( ( 1 - s ) / 0.2 ), 1 ) : 1 );
			time[ k ] = time[ k - 1 ] + ( run[ k ] - run[ k - 1 ] ) / Math.max( v, 0.02 );

		}
		const gone = new Float64Array( frames + 1 );
		for ( let f = 0, k = 1; f <= frames; f ++ ) {

			const t = f / frames * time[ steps ];
			while ( k < steps && time[ k ] < t ) k ++;
			gone[ f ] = ( k - 1 + clamp( ( t - time[ k - 1 ] ) / Math.max( time[ k ] - time[ k - 1 ], 1e-9 ), 0, 1 ) ) / steps;

		}
		const even = evened( gone, EVEN.pace * rate, rests );
		for ( let f = 0; f <= frames; f ++ ) { const u = clamp( even[ f ], 0, 1 ), p = curve( way, u ), q = Math.min( Math.floor( u * steps ), steps - 1 ); x[ f ] = p.x; y[ f ] = p.y; z[ f ] = p.z; behind[ f ] = ( run[ q ] + ( run[ q + 1 ] - run[ q ] ) * ( u * steps - q ) ) / length; }

	}

	// where it looks
	const yaw = new Float64Array( frames + 1 ), pitch = yaw.slice(), share = ( f: number ): number => plan.by === 'way' ? behind[ f ] : f / frames;
	const lenses = typeof plan.fov === 'number' ? [ { at: 0, to: plan.fov } ] : typeof plan.fov[ 0 ] === 'number' ? ( plan.fov as readonly number[] ).map( ( to, at ) => ( { at, to } ) ) : plan.fov as readonly { at: number; to: number }[];
	const fovs = evened( Float64Array.from( { length: frames + 1 }, ( _, f ) => {

		const s = share( f ), i = Math.max( lenses.filter( ( l ) => l.at <= s ).length - 1, 0 ), a = lenses[ i ], b = lenses[ i + 1 ] ?? a, u = b.at > a.at ? clamp( ( s - a.at ) / ( b.at - a.at ), 0, 1 ) : 0;
		return Math.log( a.to ) + ( Math.log( b.to ) - Math.log( a.to ) ) * u * u * ( 3 - 2 * u );

	} ), EVEN.gaze * rate ), fov = ( f: number ) => Math.exp( fovs[ f ] ) * RAD;
	const toward = ( g: Gaze, f: number ): [ number, number ] => {

		const { to } = g;
		let a: number, b: number;
		if ( to === 'ahead' ) {

			const i = Math.max( f - 1, 0 ), j = Math.min( f + 1, frames ), dx = x[ j ] - x[ i ], dy = y[ j ] - y[ i ], dz = z[ j ] - z[ i ];
			a = Math.atan2( - dx, - dz );
			b = - Math.atan2( dy, Math.hypot( dx, dz ) );

		} else if ( 'yaw' in to ) { a = to.yaw * RAD; b = to.pitch * RAD; } else {

			const dx = to.x - x[ f ], dy = to.y - y[ f ], dz = to.z - z[ f ];
			a = Math.atan2( - dx, - dz );
			b = - Math.atan2( dy, Math.hypot( dx, dz ) );

		}
		// (its place in the frame: the gaze goes past it by so much)
		const t = Math.tan( fov( f ) / 2 );
		return [ a + Math.atan( ( g.x ?? 0 ) * t * 2.39 ), b - ( g.up ?? 0 ) * RAD + Math.atan( ( g.y ?? 0 ) * t ) ];

	};
	for ( let f = 0, last = 0; f <= frames; f ++ ) {

		const s = share( f ), { gaze } = plan;
		let i = 0;
		while ( i + 1 < gaze.length && gaze[ i + 1 ].at <= s ) i ++;
		const next = gaze[ i + 1 ], a = toward( gaze[ i ], f );
		if ( next ) {

			const b = toward( next, f ), u = clamp( ( s - gaze[ i ].at ) / ( next.at - gaze[ i ].at ), 0, 1 ), k = u * u * ( 3 - 2 * u );
			a[ 0 ] += wrap( b[ 0 ] - a[ 0 ] ) * k;
			a[ 1 ] += ( b[ 1 ] - a[ 1 ] ) * k;

		}
		yaw[ f ] = last = f ? last + wrap( a[ 0 ] - last ) : a[ 0 ];
		pitch[ f ] = a[ 1 ];

	}
	const turns = evened( yaw, EVEN.gaze * rate ), tilts = evened( pitch, EVEN.gaze * rate ), leans = new Float64Array( frames + 1 );
	if ( ! stands && ! rough ) for ( let f = 1; f < frames; f ++ ) {

		// (the pull of the bend to the right of the way it goes)
		const ax = ( x[ f + 1 ] - 2 * x[ f ] + x[ f - 1 ] ) * rate * rate, az = ( z[ f + 1 ] - 2 * z[ f ] + z[ f - 1 ] ) * rate * rate, vx = x[ f + 1 ] - x[ f - 1 ], vz = z[ f + 1 ] - z[ f - 1 ], v = Math.hypot( vx, vz );
		// (only as far as it looks where it goes)
		if ( v > 1e-4 ) leans[ f ] = - clamp( LEAN * Math.atan( ( - ax * vz + az * vx ) / v / 9.81 ), - MOST, MOST ) * Math.max( Math.cos( yaw[ f ] - Math.atan2( - vx, - vz ) ), 0 );

	}
	const lean = rough ? leans : evened( leans, EVEN.lean * rate ), between = ( row: Float64Array, u: number ): number => {

		const i = Math.min( Math.floor( u ), frames - 1 ), t = u - i, p = ( k: number ) => k < 0 ? 2 * row[ 0 ] - row[ 1 ] : k > frames ? 2 * row[ frames ] - row[ frames - 1 ] : row[ k ], a = p( i - 1 ), b = p( i ), c = p( i + 1 ), d = p( i + 2 );
		return b + t / 2 * ( c - a + t * ( 2 * a - 5 * b + 4 * c - d + t * ( 3 * ( b - c ) + d - a ) ) );

	};
	return { plan, long, length, at( time ) {

		const u = clamp( time * rate, 0, frames );
		return { position: vec( between( x, u ), between( y, u ), between( z, u ) ), yaw: between( turns, u ), pitch: clamp( between( tilts, u ), - 89.5 * RAD, 89.5 * RAD ), roll: between( lean, u ), fov: Math.exp( between( fovs, u ) ) * RAD };

	}, gone: ( time ) => clamp( between( behind, clamp( time * rate, 0, frames ) ), 0, 1 ), way };

}

// What a shot looks at: anything that stands somewhere, has a height and faces some way.
//
// A person, a beast, a house, a place on the ground, several of them together and a point that travels
// along a way are the same to a camera. A subject is asked for its pose once a frame and is never
// told anything.
import { clamp, type Vec3 } from './Vec.ts';

export interface SubjectPose {
	/** its foot (m) */
	x: number; y: number; z: number;
	/** from its foot to its crown (m) */
	height: number;
	/** how wide it is, at most (m); a person's shoulders when left out */
	width?: number;
	/** the way it faces: the angle of ( sin, cos ) in ( x, z ), three.js's turn of a figure that faces +z */
	facing: number;
}

export type Subject = () => Readonly<SubjectPose>;

/** Several as one: it stands in their middle, is as high and as wide as they are together, and faces from
 * the first to the last. */
export function together( subjects: readonly Subject[] ): Subject {

	const out = { x: 0, y: 0, z: 0, height: 0, width: 0, facing: 0 };
	return () => {

		const all = subjects.map( ( s ) => s() ), n = all.length, foot = Math.min( ...all.map( ( s ) => s.y ) );
		out.x = all.reduce( ( sum, s ) => sum + s.x, 0 ) / n;
		out.z = all.reduce( ( sum, s ) => sum + s.z, 0 ) / n;
		out.y = foot;
		out.height = Math.max( ...all.map( ( s ) => s.y + s.height ) ) - foot;
		out.width = 2 * Math.max( ...all.map( ( s ) => Math.hypot( s.x - out.x, s.z - out.z ) + ( s.width ?? 0.5 ) / 2 ) );
		const a = all[ 0 ], b = all[ n - 1 ];
		if ( n > 1 && ( a.x !== b.x || a.z !== b.z ) ) out.facing = Math.atan2( b.x - a.x, b.z - a.z );
		return out;

	};

}

/** A point that travels along a way through `points`, facing where it goes: `progress` says how far it
 * is, from 0 to 1, at an even pace along the way's length. */
export function travelling( points: readonly Readonly<Vec3>[], progress: () => number ): Subject {

	// (a Catmull-Rom curve, its length told in short steps)
	const at = ( u: number ): Vec3 => {

		const n = points.length - 1, i = Math.min( Math.floor( u * n ), n - 1 ), t = u * n - i;
		const [ a, b, c, d ] = [ points[ Math.max( i - 1, 0 ) ], points[ i ], points[ i + 1 ], points[ Math.min( i + 2, n ) ] ];
		const mix = ( p: number, q: number, r: number, s: number ) => q + t / 2 * ( r - p + t * ( 2 * p - 5 * q + 4 * r - s + t * ( 3 * ( q - r ) + s - p ) ) );
		return { x: mix( a.x, b.x, c.x, d.x ), y: mix( a.y, b.y, c.y, d.y ), z: mix( a.z, b.z, c.z, d.z ) };

	};
	const STEPS = 64 * ( points.length - 1 ), lengths = [ 0 ];
	for ( let k = 1, last = at( 0 ); k <= STEPS; k ++ ) {

		const p = at( k / STEPS );
		lengths.push( lengths[ k - 1 ] + Math.hypot( p.x - last.x, p.y - last.y, p.z - last.z ) );
		last = p;

	}
	const byLength = ( share: number ): number => {

		const l = clamp( share, 0, 1 ) * lengths[ STEPS ];
		let low = 0, high = STEPS;
		while ( high - low > 1 ) {

			const m = ( low + high ) >> 1;
			if ( lengths[ m ] <= l ) low = m; else high = m;

		}
		return ( low + ( l - lengths[ low ] ) / Math.max( lengths[ high ] - lengths[ low ], 1e-9 ) ) / STEPS;

	};
	const out = { x: 0, y: 0, z: 0, height: 0, width: 0, facing: 0 };
	return () => {

		const u = byLength( progress() ), p = at( u ), a = at( Math.max( u - 0.01, 0 ) ), b = at( Math.min( u + 0.01, 1 ) );
		out.x = p.x;
		out.y = p.y;
		out.z = p.z;
		out.facing = Math.atan2( b.x - a.x, b.z - a.z );
		return out;

	};

}

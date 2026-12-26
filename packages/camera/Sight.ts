// What stands in a camera's way, asked of the world with one question: how far is the nearest solid?
//
// A world answers `distance( point, solids )`: how far a point is from the nearest solid of the kinds
// asked for, negative inside one. It may answer less than the truth, never more. Whether something
// stands between two points, where a ray meets the ground and how high the ground is under a point all
// follow from it by going along in steps that long (sphere tracing: J. C. Hart, 1996). So the camera
// needs no list of what the world is made of, and a cave's roof is as good a solid as a hill.
//
// The way from the subject to the camera is swept with a ball, small beside the subject and as large as
// the camera's own room at a metre from it, so someone who leans on a wall is not lost to it.
import { along, vec, type Vec3 } from './Vec.ts';

/** The kinds of solids. They add up. `THIN` is what hides a person for a moment only, a post or a trunk:
 * no view gives way to it, but no camera stands in it. */
export const GROUND = 1, BUILT = 2, LEAVES = 4, THIN = 8;

export interface World {
	distance( point: Readonly<Vec3>, solids: number ): number;
}

/** A world with nothing in it but level ground at `height`. */
export const levelWorld = ( height = 0 ): World => ( { distance: ( p, solids ) => solids & GROUND ? p.y - height : Infinity } );

// the least step of a way (m), so one that grazes a wall ends; how near a wall is met (m)
const LEAST = 0.02, NEAR = 1e-4;

const _p = vec(), _way = vec();

/** How much of the way from `from` to `to` a ball of the radius `room` can go: 1 all of it. */
export function sweep( world: World, from: Readonly<Vec3>, to: Readonly<Vec3>, room: number, solids: number ): number {

	const length = Math.hypot( to.x - from.x, to.y - from.y, to.z - from.z );
	if ( length < 1e-6 ) return 1;
	_way.x = ( to.x - from.x ) / length;
	_way.y = ( to.y - from.y ) / length;
	_way.z = ( to.z - from.z ) / length;
	const spare = ( t: number ) => world.distance( along( _p, from, _way, t ), solids ) - room * Math.min( 0.2 + 0.8 * t, 1 );
	// (the distance changes by a metre a metre at most, and the ball grows by `room` times 0.8)
	const pace = 1 / ( 1 + 0.8 * room );
	let t = 0;
	for ( let i = 0; i < 400; i ++ ) {

		const s = spare( t );
		if ( s <= NEAR ) return t / length;
		const next = Math.min( t + Math.max( s * pace, LEAST ), length );
		// a least step may have gone into the wall: back to where it was met
		if ( s * pace < LEAST && spare( next ) <= NEAR ) {

			let low = t, high = next;
			for ( let k = 0; k < 12; k ++ ) {

				const m = ( low + high ) / 2;
				if ( spare( m ) > NEAR ) low = m; else high = m;

			}
			return low / length;

		}
		if ( next >= length ) return 1;
		t = next;

	}
	return t / length;

}

/** How far along `way` (a unit vector) something solid is met, or null within `far` metres. */
export function meet( world: World, from: Readonly<Vec3>, way: Readonly<Vec3>, far: number, solids: number ): number | null {

	let t = 0;
	for ( let i = 0; i < 400 && t < far; i ++ ) {

		const d = world.distance( along( _p, from, way, t ), solids );
		if ( d < 2e-3 ) return t;
		t += Math.max( d, 2e-3 );

	}
	return null;

}

/** The height of the solid under ( x, z ), looked for from about the height `y`: up out of it, else down
 * onto it. Under a roof it is the floor, as long as `y` is under the roof too. */
export function floorAt( world: World, x: number, y: number, z: number, solids: number ): number {

	_p.x = x;
	_p.y = y;
	_p.z = z;
	for ( let i = 0; i < 400; i ++ ) {

		const d = world.distance( _p, solids );
		if ( Math.abs( d ) < 1e-3 || ! Number.isFinite( d ) ) break;
		_p.y -= d;

	}
	return _p.y;

}

/** How much of a share `most` of the way from `from` to `to` is left once a ball of the radius `room` at its
 * end stands clear of the solids: it draws back along the way, unless that brings it to `from` itself. */
export function drawBack( world: World, from: Readonly<Vec3>, to: Readonly<Vec3>, most: number, room: number, solids: number ): number {

	const length = Math.hypot( to.x - from.x, to.y - from.y, to.z - from.z );
	let share = most;
	for ( let i = 0; i < 64 && share * length > 4 * room; i ++ ) {

		_p.x = from.x + ( to.x - from.x ) * share;
		_p.y = from.y + ( to.y - from.y ) * share;
		_p.z = from.z + ( to.z - from.z ) * share;
		const d = world.distance( _p, solids );
		if ( d >= room - 1e-4 ) return share;
		share -= Math.max( room - d, 1e-3 ) / length;

	}
	return most;

}

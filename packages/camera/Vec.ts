// Points and turns as plain numbers, with the little arithmetic the camera needs.
//
// Metres, y up, and three.js's camera: it looks along its own -z. A `Vec3` can be handed to three.js
// as it is ( `position.copy( v )` ).

export interface Vec3 { x: number; y: number; z: number }
export interface Quat { x: number; y: number; z: number; w: number }

export const RAD = Math.PI / 180;

export const vec = ( x = 0, y = 0, z = 0 ): Vec3 => ( { x, y, z } );

export function set( out: Vec3, x: number, y: number, z: number ): Vec3 {

	out.x = x;
	out.y = y;
	out.z = z;
	return out;

}

export const copy = ( out: Vec3, a: Readonly<Vec3> ): Vec3 => set( out, a.x, a.y, a.z );

/** a + b * k */
export const along = ( out: Vec3, a: Readonly<Vec3>, b: Readonly<Vec3>, k: number ): Vec3 => set( out, a.x + b.x * k, a.y + b.y * k, a.z + b.z * k );

/** The point a share `k` of the way from `a` to `b`. */
export const between = ( out: Vec3, a: Readonly<Vec3>, b: Readonly<Vec3>, k: number ): Vec3 => set( out, a.x + ( b.x - a.x ) * k, a.y + ( b.y - a.y ) * k, a.z + ( b.z - a.z ) * k );

export const apart = ( a: Readonly<Vec3>, b: Readonly<Vec3> ): number => Math.hypot( a.x - b.x, a.y - b.y, a.z - b.z );

export const clamp = ( x: number, low: number, high: number ): number => Math.min( Math.max( x, low ), high );

/** The same angle within half a turn of zero. */
export function wrap( angle: number ): number {

	const turn = 2 * Math.PI, a = ( angle + Math.PI ) % turn;
	return ( a < 0 ? a + turn : a ) - Math.PI;

}

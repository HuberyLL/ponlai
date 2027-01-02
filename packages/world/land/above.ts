// What the maps of a world say of a place ( tools/world/plant.mjs ), wherever the eye is.
import { MAP } from './format.ts';

/** how high the crowns of a wood reach over the ground, metres */
export const CROWNS = 14;

/** How high a place lies, how much of a wood stands there, 0 to 1, and how steep it is, metres up for each along. */
export function seenFromAbove( { height, above }: { height: Float32Array; above: Uint8Array }, size: number, x: number, z: number ): { high: number; wooded: number; steep: number } {

	const at = ( v: number ): number => Math.min( Math.max( ( v / size + 0.5 ) * MAP - 0.5, 0 ), MAP - 1.001 ), a = at( x ), b = at( z ), i = Math.floor( a ), j = Math.floor( b ), u = a - i, v = b - j, k = j * MAP + i;
	const mid = ( of: ArrayLike<number>, step: number, first: number ): number => {

		const n = ( o: number ): number => of[ ( k + o ) * step + first ];
		return ( n( 0 ) * ( 1 - u ) + n( 1 ) * u ) * ( 1 - v ) + ( n( MAP ) * ( 1 - u ) + n( MAP + 1 ) * u ) * v;

	};
	// ( told from its height: the map's fourth number is the climate in a wide land )
	const wide = size / MAP, [ a0, a1, b0, b1 ] = [ height[ k ], height[ k + 1 ], height[ k + MAP ], height[ k + MAP + 1 ] ], along = ( a1 - a0 ) * ( 1 - v ) + ( b1 - b0 ) * v, across = ( b0 - a0 ) * ( 1 - u ) + ( b1 - a1 ) * u;
	return { high: mid( height, 1, 0 ), wooded: mid( above, 4, 1 ) / 255, steep: Math.hypot( along, across ) / wide };

}

// Where a place in the world is in the picture, in the interface's units (900 to the picture's height).
import type { PictureSpot } from '../../packages/ui/sentences.ts';

/** Where the eye is, metres, which way it looks (0 the north, to the right; and up), and how high its picture opens, degrees. */
export type Pose = readonly [ x: number, y: number, z: number, turn: number, lift: number, angle: number ];

/** `r`: how large a metre looks there; `wide`: how wide the picture is, units. */
export function spotFrom( [ x, y, z, turn, lift, angle ]: Pose, [ px, py, pz ]: readonly [ number, number, number ], wide: number ): PictureSpot {

	const dx = px - x, dy = py - y, dz = pz - z, along = dx * Math.sin( turn ) - dz * Math.cos( turn ), side = dx * Math.cos( turn ) + dz * Math.sin( turn );
	const deep = along * Math.cos( lift ) + dy * Math.sin( lift ), up = dy * Math.cos( lift ) - along * Math.sin( lift ), k = 450 / Math.tan( angle * Math.PI / 360 ) / Math.max( 0.1, Math.abs( deep ) );
	return { x: wide / 2 + side * k, y: 450 - up * k, r: k, ahead: deep > 0.1 };

}

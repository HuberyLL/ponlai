// How the wood's flames are torn about: the same few waves move their skins (flame.wgsl) and the places their
// light comes from, so what they light flickers as they do.
//
// A flame puffs, the faster the narrower it is (Cetegen and Ahmed, Experiments on the Periodic Instability of
// Buoyant Plumes and Pool Fires, 1993: 1.5 times a second over the root of its breadth in metres), and each
// swelling runs up through it. All of it is a function of the place and the time alone.
import type { Vec } from '../../../packages/render/light/index.ts';

/** A flame at rest: where its foot is, how high it reaches, how broad it is, metres. */
export interface Flame { foot: Vec; high: number; broad: number }
export interface Draught { /** which way the wind blows, along x and z, and how hard, 1 for a fresh breeze */ toward: readonly [ x: number, z: number ]; strength: number; time: number }

export const puffs = ( broad: number ) => 1.5 / Math.sqrt( broad );

/** How much higher than at rest it stands now, and by as much brighter it is: 1 on the whole. */
export function heightNow( { foot, broad }: Flame, time: number ): number {

	const t = 2 * Math.PI * puffs( broad ) * time, s = 9 * foot[ 0 ] + 7 * foot[ 2 ];
	return 1 + 0.1 * Math.sin( 0.93 * t + 0.3 * s ) + 0.07 * Math.sin( 1.57 * t + 0.7 * s + 2.2 ) + 0.06 * Math.sin( 0.31 * t + 0.5 * s + 0.7 );

}

/** Where a place in it is now (flame.wgsl `danced`). */
export function danced( flame: Flame, at: Vec, { toward, strength, time }: Draught ): Vec {

	const { foot, high, broad } = flame, up = Math.max( 0, ( at[ 1 ] - foot[ 1 ] ) / high ), t = 2 * Math.PI * puffs( broad ) * time - 6 * up, s = 9 * at[ 0 ] + 7 * at[ 2 ];
	const by = 0.07 * high * up ** 1.3, lean = 0.22 * high * up ** 2 * strength * ( 0.8 + 0.2 * Math.sin( 0.17 * t + 0.1 * s ) );
	return [
		at[ 0 ] + by * ( Math.sin( t + s ) + 0.6 * Math.sin( 1.73 * t + 2.1 * s + 1.3 ) ) + lean * toward[ 0 ],
		foot[ 1 ] + ( at[ 1 ] - foot[ 1 ] ) * heightNow( flame, time ),
		at[ 2 ] + by * ( Math.cos( 0.87 * t + 1.3 * s ) + 0.6 * Math.sin( 1.61 * t - 1.7 * s + 4 ) ) + lean * toward[ 1 ],
	];

}

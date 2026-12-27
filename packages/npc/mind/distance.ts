import type { Vec2 } from '../Perception.ts';

/** m, in the ground plane */
export const distance = ( a: Vec2, b: Vec2 ): number => Math.sqrt( ( a.x - b.x ) ** 2 + ( a.z - b.z ) ** 2 );

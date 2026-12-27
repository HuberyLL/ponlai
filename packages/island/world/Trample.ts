import type * as THREE from 'three/webgpu';

// What a walker tells of the way it came, for ground that keeps a trail behind it.
//
// Plain data: the island's ground is drawn without one (world/PlainGround.ts).

/** The samples of a walker's track and their spacing (s): the track reaches back
 * ( samples - 1 ) * step at most. */
export const TRAMPLE = { samples: 27, step: 0.25 } as const;

/** Something that leaves a trail: its clock (s) now, by which it moves, and its feet's ground
 * track (world x, z) `age` seconds of that clock ago, into `out`. */
export interface TrampleWalker {
	clock(): number;
	track( age: number, out: THREE.Vector2 ): void;
}

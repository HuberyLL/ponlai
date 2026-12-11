import type * as THREE from 'three/webgpu';

// What the haze is given: its cover from the open sky and each frame's state.
//
// The cover is the island's, set once (VolumetricHaze.ts `setCover`); the frame's comes from the
// frame loop every frame (`update`).

type F = THREE.Node<'float'>;
type V2 = THREE.Node<'vec2'>;
type V3 = THREE.Node<'vec3'>;

/** What hides the haze from the open sky, for its ambient visibility (Pipeline.ts gives the rain's
 * collision map, RainCollision.ts: the island's highest surface seen from straight above, and the
 * ambient probes' sky visibility). */
export interface HazeCover {
	/** the height (m) of the highest surface under world ( x, z ), the sea's off the island; an
	 * inline node (no layout: the shadow kernel is not the only compute kernel that reads it) */
	topAt( xz: V2 ): F;
	/** the sea's height (m), the top off the island */
	readonly seaLevel: F;
	/** counts the top's bakes and the probes' changes (lighting/AmbientVolume.ts `version`), so the
	 * shadow's rest starts over once either is new */
	readonly version: number;
	/** the probes' sky visibility at a world point, 1 off the island; left out, 1. Called when the
	 * shadow kernels build. */
	skyVisibility?: ( p: V3 ) => F;
	/** set when `skyVisibility` reads what exists only later (the ambient volume, installed with the
	 * world, after the graph's warm-up has started): the warm-up then leaves the shadow kernels,
	 * and the owner compiles them once it is ready (`shadowKernels`, Pipeline.ts
	 * `compileHazeShadow`), before the first frame */
	late?: boolean;
}

/** What the app tells the haze each frame (main.ts): the rest's signature (what changes the
 * frame without changing the camera or the clock: a forced strike, the sun maps' redraws) and
 * whether the scene may rest (no sky bake in flight, no transition running). */
export interface HazeFrame { time: number; signature: readonly number[]; stable: boolean }

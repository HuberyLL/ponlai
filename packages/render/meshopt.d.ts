// Types for the parts of meshoptimizer that are used here: the simplifier (world/IslandSimplify.ts of the island,
// detail/Halve.ts) and the clusterizer (detail/). They are three's copies (examples/jsm/libs): @types/three
// declares no types for them. They stand in this package, the lowest of those that use them, so that it
// type-checks by itself (templates/blank).
declare module 'three/examples/jsm/libs/meshopt_simplifier.module.js' {

	type Flag = 'LockBorder' | 'Sparse' | 'ErrorAbsolute' | 'Prune' | 'Regularize' | 'Permissive' | 'RegularizeLight';

	export const MeshoptSimplifier: {
		ready: Promise<void>;
		getScale( positions: Float32Array, positionStride: number ): number;
		simplifyWithAttributes(
			indices: Uint32Array, positions: Float32Array, positionStride: number,
			attributes: Float32Array, attributeStride: number, weights: number[], lock: Uint8Array | null,
			targetIndexCount: number, targetError: number, flags?: Flag[]
		): [ Uint32Array, number ];
		/**
		 * Writes the coarser triangles over the first of `indices`, and moves positions and attributes to fit
		 * them best. Returns how many numbers of `indices` are left and how far the surface has moved.
		 */
		simplifyWithUpdate(
			indices: Uint32Array, positions: Float32Array, positionStride: number,
			attributes: Float32Array, attributeStride: number, weights: number[], lock: Uint8Array | null,
			targetIndexCount: number, targetError: number, flags?: Flag[]
		): [ number, number ];
	};

}

declare module 'three/examples/jsm/libs/meshopt_clusterizer.module.js' {

	export const MeshoptClusterizer: {
		ready: Promise<void>;
		buildMeshletsFlex(
			indices: Uint32Array, positions: Float32Array, positionStride: number,
			maxVertices: number, minTriangles: number, maxTriangles: number, coneWeight: number, splitFactor: number
		): { meshlets: Uint32Array; vertices: Uint32Array; triangles: Uint8Array; meshletCount: number };
	};

}

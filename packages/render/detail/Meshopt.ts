// The simplifier and the clusterizer that three.js brings along (meshoptimizer, MIT), with the types of what is used.
// @ts-expect-error -- three's types leave this one out
import { MeshoptClusterizer } from 'three/examples/jsm/libs/meshopt_clusterizer.module.js';
import { MeshoptSimplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';

interface Simplifier {
	ready: Promise<void>;
	/** Writes the coarser triangles over the first of `index`, and moves places and attributes to fit them best. Returns how many numbers of `index` are left and how far the surface has moved. */
	simplifyWithUpdate( index: Uint32Array, places: Float32Array, placeStride: number, attributes: Float32Array, attributeStride: number, weights: number[], locked: Uint8Array | null, target: number, error: number, flags: string[] ): [ number, number ];
}
interface Clusterizer {
	ready: Promise<void>;
	buildMeshletsFlex( index: Uint32Array, places: Float32Array, stride: number, corners: number, least: number, most: number, cone: number, split: number ): { meshlets: Uint32Array; vertices: Uint32Array; triangles: Uint8Array; meshletCount: number };
}
export const simplifier = MeshoptSimplifier as unknown as Simplifier;
export const clusterizer = MeshoptClusterizer as Clusterizer;

export async function meshoptReady(): Promise<void> {

	await Promise.all( [ simplifier.ready, clusterizer.ready ] );

}

// The simplifier and the clusterizer that three.js brings along (meshoptimizer, MIT; types in ../meshopt.d.ts).
import { MeshoptClusterizer } from 'three/examples/jsm/libs/meshopt_clusterizer.module.js';
import { MeshoptSimplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';

export const simplifier = MeshoptSimplifier;
export const clusterizer = MeshoptClusterizer;

export async function meshoptReady(): Promise<void> {

	await Promise.all( [ simplifier.ready, clusterizer.ready ] );

}

// tools/render/wgsl-build.mjs's entry for the seabirds (packages/island/life/birds/BirdBatch.ts,
// BirdMaterial.ts): their one instanced draw, in the scene pass's MRT as the page draws it, and
// their depth in the shadow map of what moves.
//
// Stand-ins: one directional light and no environment.

import * as THREE from 'three/webgpu';
import { BirdBatch } from '../../../packages/island/life/birds/BirdBatch.ts';
import { sceneMRT } from '../../../packages/render/post/Motion.ts';

export default function () {

	const batch = new BirdBatch( 8 );
	const scene = new THREE.Scene();
	const light = new THREE.DirectionalLight( 0xffffff, 1 );
	light.position.set( 1, 2, 1 );
	scene.add( light );
	const camera = new THREE.PerspectiveCamera();
	return [
		[ 'birds', { material: batch.mesh.material, object: batch.mesh, scene, camera, mrt: sceneMRT } ],
		[ 'birds-shadow', { material: batch.shadowMesh.material, object: batch.shadowMesh, scene, camera } ],
	];

}

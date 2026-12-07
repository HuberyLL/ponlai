// tools/render/wgsl-build.mjs's entry for the seabirds (packages/island/life/birds/BirdBatch.ts,
// BirdMaterial.ts): their one instanced draw, in the scene pass's MRT as the page draws it, and
// their depth in the shadow map of what moves, both lifted by the sea's long waves as the page's.
//
// Stand-ins: wave maps of three cascades (not baked: the lookups read a level sea, the same code),
// one directional light and no environment.

import * as THREE from 'three/webgpu';
import { BirdBatch } from '../../../packages/island/life/birds/BirdBatch.ts';
import { WaveMaps } from '../../../packages/render/ocean/WaveMaps.ts';
import { sceneMRT } from '../../../packages/render/post/Motion.ts';

export default function ( { renderer } ) {

	const derivatives = new THREE.DataArrayTexture( new Uint8Array( 4 * 3 ), 1, 1, 3 );
	derivatives.name = 'derivatives';
	derivatives.minFilter = derivatives.magFilter = THREE.LinearFilter;
	const waveMaps = new WaveMaps( renderer, { cascades: 3, sizes: [ 250, 50, 10 ], derivatives } );
	const batch = new BirdBatch( 8, waveMaps );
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

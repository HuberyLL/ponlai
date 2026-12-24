import * as THREE from 'three/webgpu';

// A geometry's bounds, found in steps of a few tenths of a millisecond.
//
// For builders that run as generators in idle time (a figure's body at a new age,
// characters/FigureAge.ts). A first build runs the same generators to the end in one go
// (RunSteps.ts `runSteps`).

// values a slice
const SLICE = 1 << 14;

const _v = new THREE.Vector3();

/**
 * `geometry`'s bounding box and sphere from its positions, a slice at a time: what its
 * computeBoundingBox and computeBoundingSphere find, for a geometry without morph targets.
 */
export function* boundsSteps( geometry: THREE.BufferGeometry ): Generator<void, void> {

	const position = geometry.getAttribute( 'position' ) as THREE.BufferAttribute;
	const box = new THREE.Box3(), sphere = new THREE.Sphere();
	const n = position.count, per = SLICE / 2;
	for ( let k = 0; k < n; k += per ) {

		for ( let i = k, end = Math.min( k + per, n ); i < end; i ++ ) box.expandByPoint( _v.fromBufferAttribute( position, i ) );
		yield;

	}
	box.getCenter( sphere.center );
	let maxRadiusSq = 0;
	for ( let k = 0; k < n; k += per ) {

		for ( let i = k, end = Math.min( k + per, n ); i < end; i ++ ) maxRadiusSq = Math.max( maxRadiusSq, sphere.center.distanceToSquared( _v.fromBufferAttribute( position, i ) ) );
		yield;

	}
	sphere.radius = Math.sqrt( maxRadiusSq );
	geometry.boundingBox = box;
	geometry.boundingSphere = sphere;

}

import * as THREE from 'three/webgpu';

// A figure's hands as they hang: each finger curled a little toward the palm and drawn a little
// together.
//
// The kit's fingers rest straight and fanned out, and the captures hold no fingers, so the curl is part
// of the figure's rest pose.

/** degrees each joint (the knuckle first) curls toward the palm: a hand at rest curls more toward the
 * little finger */
const CURL = { Index: [ 12, 18, 12 ], Middle: [ 16, 22, 14 ], Ring: [ 20, 26, 16 ], Pinky: [ 24, 30, 18 ], Thumb: [ 0, 12, 10 ] } as const;
/** the share of its fan-out from the middle finger each finger's knuckle gives up */
const CLOSE = 0.5;

const Y = new THREE.Vector3( 0, 1, 0 );

/** `model`: the figure's bones at the kit's rest. */
export function relaxHands( model: THREE.Object3D ): void {

	const curl = new THREE.Quaternion(), away = new THREE.Vector3();
	for ( const side of [ 'L', 'R' ] ) {

		const middle = model.getObjectByName( `Middle1${ side }` )!, along = Y.clone().applyQuaternion( middle.quaternion );
		for ( const [ finger, angles ] of Object.entries( CURL ) ) angles.forEach( ( degrees, i ) => {

			const bone = model.getObjectByName( `${ finger }${ i + 1 }${ side }` )!;
			if ( i === 0 && finger !== 'Middle' && finger !== 'Thumb' ) {

				// toward the middle finger, beside which it hangs from the wrist
				const close = new THREE.Quaternion().setFromUnitVectors( away.copy( Y ).applyQuaternion( bone.quaternion ), along );
				bone.quaternion.premultiply( new THREE.Quaternion().slerp( close, CLOSE ) );

			}
			// (a finger bends about its own x: a turn back about it brings the tip toward the palm)
			bone.quaternion.multiply( curl.setFromAxisAngle( away.set( 1, 0, 0 ), - THREE.MathUtils.degToRad( degrees ) ) );

		} );

	}

}

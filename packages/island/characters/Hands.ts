import * as THREE from 'three/webgpu';

// A figure's hands as they hang: each finger curled a little toward the palm and drawn a little
// together, the thumb beside them.
//
// The kit's fingers rest straight and fanned out, and the captures hold no fingers, so the curl is part
// of the figure's rest pose. The palm stays as the kit has it: what turns are a finger's own three bones, from
// the knuckle on.

/** the first of the three bones that are a finger's own: a finger's bone before it lies in the palm */
const FIRST = { Index: 2, Middle: 2, Ring: 2, Pinky: 2, Thumb: 1 } as const;
type Finger = keyof typeof FIRST;
/** degrees each of them (the knuckle's first) curls toward the palm: a hand at rest curls more toward the
 * little finger */
const CURL: Readonly<Record<Finger, readonly [ number, number, number ]>> = { Index: [ 18, 24, 12 ], Middle: [ 24, 30, 14 ], Ring: [ 28, 34, 16 ], Pinky: [ 30, 36, 18 ], Thumb: [ 6, 14, 12 ] };
/** the share of its fan-out from the middle finger each finger gives up at its knuckle */
const CLOSE: Readonly<Record<Finger, number>> = { Index: 0.5, Middle: 0, Ring: 0.5, Pinky: 0.5, Thumb: 0.45 };

const Y = new THREE.Vector3( 0, 1, 0 ), X = new THREE.Vector3( 1, 0, 0 );

/** `model`: the figure's bones at the kit's rest. */
export function relaxHands( model: THREE.Object3D ): void {

	for ( const side of [ 'L', 'R' ] ) {

		const wrist = model.getObjectByName( `Wrist${ side }` )!, bone = ( finger: string, i: number ) => model.getObjectByName( `${ finger }${ i }${ side }` )!;
		// a bone's turn seen from the wrist, and the way it points (bones run along their y)
		const seen = ( o: THREE.Object3D ): THREE.Quaternion => o === wrist ? new THREE.Quaternion() : seen( o.parent! ).multiply( o.quaternion );
		const middle = Y.clone().applyQuaternion( seen( bone( 'Middle', FIRST.Middle ) ) );
		for ( const finger of Object.keys( FIRST ) as Finger[] ) {

			const first = bone( finger, FIRST[ finger ] ), on = seen( first.parent! ), way = Y.clone().applyQuaternion( seen( first ) );
			const together = new THREE.Quaternion().slerp( new THREE.Quaternion().setFromUnitVectors( way, middle ), CLOSE[ finger ] );
			first.quaternion.premultiply( on.clone().invert().multiply( together ).multiply( on ) );
			// (a finger bends about its own x: a turn back about it brings the tip toward the palm)
			CURL[ finger ].forEach( ( degrees, i ) => bone( finger, FIRST[ finger ] + i ).quaternion.multiply( new THREE.Quaternion().setFromAxisAngle( X, - THREE.MathUtils.degToRad( degrees ) ) ) );

		}

	}

}

import * as THREE from 'three/webgpu';
import { J, Rig, type RestSkin, type RigNames } from '../motion/index.ts';
import { PersonSkeleton, type PersonFile, type SharedFile } from '../render/index.ts';
import { STOOP, elderAt } from './Ages.ts';

// A detailed person's bones as the joints a performer poses (packages/motion).
//
// Everybody's bones have the VRM humanoid's names, which are the motion's own, so nothing is translated
// here. What is read is each person's: how long their limbs are, from where their joints turn, and how
// thick they are, from their skin. A body so keeps its hands off its own hips however broad those are.
// Nothing here is drawn, so the checks that need no browser read a body by it too (tools/motion/figures.mjs).

const fingers = ( side: 'left' | 'right' ) => [ [ 'ThumbMetacarpal', 'ThumbProximal', 'ThumbDistal' ], ...[ 'Index', 'Middle', 'Ring', 'Little' ].map( ( f ) => [ 'Proximal', 'Intermediate', 'Distal' ].map( ( part ) => f + part ) ) ].map( ( bones ) => bones.map( ( bone ) => side + bone ) );

const NAMES: RigNames = { bones: Object.fromEntries( Object.keys( J ).map( ( joint ) => [ joint, joint ] ) ), fingers: { left: fingers( 'left' ), right: fingers( 'right' ) } };

/** a point's four numbers: which bone, and over it how much of the point goes with it (packages/render/people/Skeleton.ts) */
const SHARES = 1024;

/** A person's skin as they stand in their file: its points (m), and each point's four bones and shares. */
export function skinOf( shared: SharedFile, person: PersonFile ): { points: Float32Array; holds: Uint16Array } {

	const at = person.array( 'position', 'uint16' ), { lo, size } = person.numbers.box;
	return { points: Float32Array.from( at, ( v, i ) => lo[ i % 3 ] + v / 65535 * size[ i % 3 ] ), holds: shared.array( 'holds', 'uint16' ) };

}

/** The bones a point is held by, and how much of it goes with each. */
export const heldBy = ( hold: number ): [ bone: number, share: number ] => [ Math.floor( hold / SHARES ), hold % SHARES ];

/** The rig of a person whose bones, at rest, hang in `group`. */
export function rigOf( group: THREE.Group, shared: SharedFile, person: PersonFile ): Rig {

	const { points, holds } = skinOf( shared, person ), { names, helpers } = shared.numbers.bones, by = new Uint8Array( points.length / 3 );
	for ( let i = 0; i < by.length; i ++ ) {

		let most = 0;
		for ( let k = 0; k < 4; k ++ ) {

			const [ bone, share ] = heldBy( holds[ i * 4 + k ] );
			// (a helper turns with a joint, whose flesh it so is)
			if ( share > most ) most = share, by[ i ] = bone < names.length ? bone : helpers[ bone - names.length ][ 0 ];

		}

	}
	const skin: RestSkin = { points, by, bones: names.map( ( name ) => group.getObjectByName( name )! ) }, rig = new Rig( group, NAMES, skin );
	const elder = THREE.MathUtils.degToRad( elderAt( person.numbers.age ) ), bearing = new Float32Array( Object.keys( J ).length );
	for ( const [ joint, degrees ] of Object.entries( STOOP ) ) bearing[ J[ joint as keyof typeof J ] ] = degrees * elder;
	rig.body.bearing = bearing;
	return rig;

}

/** A person's bones and their rig, with nothing to be seen. `group`: where they stand is the owner's to set. */
export function bareBody( shared: SharedFile, person: PersonFile ): { group: THREE.Group; skeleton: PersonSkeleton; rig: Rig } {

	const group = new THREE.Group(), body = new THREE.Group(), skeleton = new PersonSkeleton( shared.numbers.bones, person );
	group.add( body );
	body.add( skeleton.root );
	return { group, skeleton, rig: rigOf( body, shared, person ) };

}

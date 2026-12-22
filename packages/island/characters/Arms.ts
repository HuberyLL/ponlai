import * as THREE from 'three/webgpu';

// A figure's hands brought to what it holds, after its clips are mixed.
//
// The figure walks, jogs and stands with its clips (the game's view/Pose.ts); what it carries
// changes only its arms. So once the pose is mixed (and the old's stoop laid on it), each arm that
// holds something is solved as a two-bone chain from the shoulder joint to a point in the figure's
// frame (`reach`): the elbow bends toward a side set in the figure's frame (down, back and a little
// out, as an arm hangs with a load), the upper arm and the forearm turn the least that brings the
// wrist onto the point, and the hand keeps the turn the pose gives it, or, given a point for its
// fingers, turns at the wrist to point them there (a hand laid over a load). A share below one
// turns each bone that share of the way from its pose to the solution, so a load taken up or set
// down moves the arms in and out over the share's spring rather than at once.
// The bones are found by the kit's names (GLTFLoader drops the dot: UpperArm.R -> UpperArmR); the
// figure's right is its -x, its front +z (the rig's, as the clips play it).

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _t = new THREE.Vector3();
const _to = new THREE.Vector3(), _bend = new THREE.Vector3(), _e = new THREE.Vector3(), _d = new THREE.Vector3();
const _world = new THREE.Quaternion(), _parent = new THREE.Quaternion(), _turn = new THREE.Quaternion(), _solved = new THREE.Quaternion();

/** An arm's side: 1 the figure's left (+x), -1 its right. */
export type Side = 1 | -1;

export class Arms {

	private readonly arms: Record<Side, { upper: THREE.Object3D; lower: THREE.Object3D; wrist: THREE.Object3D; middle: THREE.Object3D }>;

	constructor( model: THREE.Object3D ) {

		const bone = ( name: string ) => model.getObjectByName( name )!;
		const arm = ( s: string ) => ( { upper: bone( 'UpperArm' + s ), lower: bone( 'LowerArm' + s ), wrist: bone( 'Wrist' + s ), middle: bone( 'Middle1' + s ) } );
		this.arms = { [ 1 ]: arm( 'L' ), [ - 1 ]: arm( 'R' ) } as Arms[ 'arms' ];

	}

	/** The shoulder joint of an arm in `frame`'s space (its bones' world matrices up to date). */
	shoulder( side: Side, frame: THREE.Object3D, out: THREE.Vector3 ): THREE.Vector3 {

		return frame.worldToLocal( this.arms[ side ].upper.getWorldPosition( out ) );

	}

	/** Turn an arm's bones `share` of the way to the pose that puts its wrist at `target`, a point
	 * in `frame`'s space (the figure's root: its feet, +z ahead), and, given `fingers` (a point in
	 * that space too), the hand turned at the wrist to point its fingers there (a hand laid over
	 * what it holds); else the hand keeps the turn the pose gives it. `frame`'s world matrix and
	 * the figure's bones are up to date. */
	reach( side: Side, frame: THREE.Object3D, target: THREE.Vector3, share: number, fingers?: THREE.Vector3 ): void {

		if ( ! ( share > 0 ) ) return;
		const { upper, lower, wrist, middle } = this.arms[ side ];
		upper.updateWorldMatrix( true, true );
		upper.getWorldPosition( _a );
		lower.getWorldPosition( _b );
		wrist.getWorldPosition( _c );
		frame.localToWorld( _t.copy( target ) );
		const l1 = _a.distanceTo( _b ), l2 = _b.distanceTo( _c );
		_to.subVectors( _t, _a );
		const reach = Math.min( _to.length(), ( l1 + l2 ) * 0.9999 );
		if ( reach < 1e-4 ) return;
		_to.normalize();
		// the elbow's side: down, back and out in the figure's frame, square to the shoulder-to-wrist line
		_bend.set( side * 0.35, - 1, - 0.45 ).transformDirection( frame.matrixWorld );
		_bend.addScaledVector( _to, - _bend.dot( _to ) );
		if ( _bend.lengthSq() < 1e-10 ) return;
		_bend.normalize();
		const along = ( l1 * l1 - l2 * l2 + reach * reach ) / ( 2 * reach );
		const across = Math.sqrt( Math.max( l1 * l1 - along * along, 0 ) );
		_e.copy( _a ).addScaledVector( _to, along ).addScaledVector( _bend, across );
		// the upper arm onto the elbow, then the forearm onto the target
		this.turn( upper, _d.subVectors( _b, _a ).normalize(), _e.sub( _a ).normalize(), share );
		upper.updateWorldMatrix( false, true );
		lower.getWorldPosition( _b );
		wrist.getWorldPosition( _c );
		this.turn( lower, _d.subVectors( _c, _b ).normalize(), _to.subVectors( _t, _b ).normalize(), share );
		lower.updateWorldMatrix( false, true );
		if ( fingers ) {

			// the hand from the wrist toward the middle finger's root, onto the way to `fingers`
			wrist.getWorldPosition( _c );
			middle.getWorldPosition( _d );
			frame.localToWorld( _t.copy( fingers ) );
			this.turn( wrist, _d.sub( _c ).normalize(), _to.subVectors( _t, _c ).normalize(), share );
			wrist.updateWorldMatrix( false, true );

		}

	}

	// turn a bone so that the world direction `from` comes onto `to`, `share` of the way
	private turn( bone: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3, share: number ): void {

		_turn.setFromUnitVectors( from, to );
		bone.getWorldQuaternion( _world );
		bone.parent!.getWorldQuaternion( _parent );
		_solved.copy( _parent ).invert().multiply( _turn.multiply( _world ) );
		bone.quaternion.slerp( _solved, share );

	}

}

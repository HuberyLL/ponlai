import * as THREE from 'three/webgpu';

// A figure's legs joined to its feet after its clips are mixed.
//
// The kit's feet are not children of the shins: each is a bone under the root that a clip places,
// and the thigh and the shin are turned so that the shin ends at it. One clip's pose is joined;
// a mix of two is not, since the mixer blends the feet's places and the legs' turns apart: between
// a stand and a kneel, or a walk and a brisk walk, the shin ends short of the ankle or past it, by a
// sixth of the leg at worst. So once the mixer has made the pose, each leg is solved again, as a
// two-bone chain from the hip joint to the foot's place: the knee keeps the side the mixed pose
// bends it to, and the thigh and the shin turn the least that brings the shin's end onto the
// ankle. A pose that was joined is left as it is. The feet keep the mixed place and turn.
//
// The thigh's length is the shin bone's offset; the shin's is read from the rest pose, where the
// ankle lies on the shin's axis (`measure`, called whenever the bones are put at a rest pose: a
// body of another age has other legs, FigureAge.ts).

const AXIS = new THREE.Vector3( 0, 1, 0 );
const _hip = new THREE.Vector3(), _knee = new THREE.Vector3(), _to = new THREE.Vector3(), _bend = new THREE.Vector3(), _was = new THREE.Vector3();
const _thigh = new THREE.Quaternion(), _shin = new THREE.Quaternion(), _turn = new THREE.Quaternion(), _inverse = new THREE.Quaternion();

export class Legs {

	private readonly body: THREE.Object3D;
	private readonly legs: { upper: THREE.Object3D; lower: THREE.Object3D; foot: THREE.Object3D; shin: number }[];

	/** The legs of a figure's rig (GLTFLoader drops the dot from the kit's names: Foot.L -> FootL). */
	constructor( model: THREE.Object3D ) {

		const bone = ( name: string ) => model.getObjectByName( name )!;
		this.body = bone( 'Body' );
		this.legs = [ 'L', 'R' ].map( ( s ) => ( { upper: bone( 'UpperLeg' + s ), lower: bone( 'LowerLeg' + s ), foot: bone( 'Foot' + s ), shin: 0 } ) );
		this.measure();

	}

	// the hip joint and the knee of a leg as posed, in the root's frame (the body's and the feet's)
	private chain( leg: Legs[ 'legs' ][ number ] ): void {

		const body = this.body;
		_hip.copy( leg.upper.position ).applyQuaternion( body.quaternion ).add( body.position );
		_thigh.multiplyQuaternions( body.quaternion, leg.upper.quaternion );
		_knee.copy( leg.lower.position ).applyQuaternion( _thigh ).add( _hip );

	}

	/** Read the shins' lengths; the bones are at a rest pose. */
	measure(): void {

		for ( const leg of this.legs ) {

			this.chain( leg );
			leg.shin = _knee.distanceTo( leg.foot.position );

		}

	}

	/** Join each leg to its foot, as posed. */
	join(): void {

		const body = this.body;
		for ( const leg of this.legs ) {

			this.chain( leg );
			const thigh = leg.lower.position.length(), shin = leg.shin;
			_to.subVectors( leg.foot.position, _hip );
			const reach = Math.min( _to.length(), ( thigh + shin ) * 0.99999 );
			_to.normalize();
			// the knee, on the side of the hip-to-ankle line the pose bends it to
			_was.subVectors( _knee, _hip );
			_bend.copy( _was ).addScaledVector( _to, - _was.dot( _to ) );
			if ( _bend.lengthSq() < 1e-12 ) continue;
			_bend.normalize();
			const along = ( thigh * thigh - shin * shin + reach * reach ) / ( 2 * reach );
			const across = Math.sqrt( Math.max( thigh * thigh - along * along, 0 ) );
			_knee.copy( _hip ).addScaledVector( _to, along ).addScaledVector( _bend, across );
			// the thigh turned onto the new knee, then the shin onto the ankle
			_turn.setFromUnitVectors( _was.normalize(), _bend.subVectors( _knee, _hip ).normalize() );
			_shin.multiplyQuaternions( _thigh, leg.lower.quaternion );
			_thigh.premultiply( _turn );
			_shin.premultiply( _turn );
			leg.upper.quaternion.multiplyQuaternions( _inverse.copy( body.quaternion ).invert(), _thigh );
			_was.copy( AXIS ).applyQuaternion( _shin );
			_turn.setFromUnitVectors( _was, _bend.subVectors( leg.foot.position, _knee ).normalize() );
			_shin.premultiply( _turn );
			leg.lower.quaternion.multiplyQuaternions( _inverse.copy( _thigh ).invert(), _shin );

		}

	}

}

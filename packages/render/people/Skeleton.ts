import * as THREE from 'three/webgpu';
import { Hanging } from './Hanging.ts';
import type { PersonFile, SharedNumbers } from './PeopleFile.ts';

// The bones that move a person.
//
// Everybody has the same bones, named as the VRM humanoid names them, and the same share of each at every point of the mesh; where they turn is the
// person's own (`joints`). They are three.js bones in the person's group, so whoever poses a figure poses these. A point goes with up to four of them,
// their matrices mixed by its shares ("linear blend skinning"). Beside the joints there are helpers, which nobody poses: a forearm and an upper arm do not
// roll all at once at the wrist and the shoulder, and a mix of two bones a quarter turn apart would pinch the limb between them, so each helper takes a
// part of a joint's roll (`helpers`). And cloth that hangs goes with bones that nobody poses either: the knots it falls by (Hanging.ts).

const _roll = new THREE.Quaternion(), _axis = new THREE.Vector3(), _matrix = new THREE.Matrix4(), _back = new THREE.Matrix4(), _one = new THREE.Vector3( 1, 1, 1 );

/** The part `share` of how far `turn` rolls about `axis` (the twist of its swing and twist). */
function rollOf( turn: THREE.Quaternion, axis: THREE.Vector3, share: number, out: THREE.Quaternion ): THREE.Quaternion {

	const along = turn.x * axis.x + turn.y * axis.y + turn.z * axis.z, w = turn.w < 0 ? - 1 : 1;
	return out.setFromAxisAngle( axis, 2 * Math.atan2( along * w, turn.w * w ) * share );

}

/** One person's bones, in their group. */
export class PersonSkeleton {

	readonly joints: THREE.Bone[];
	readonly root: THREE.Bone;
	/** where each joint turns as the person stands in the file */
	private readonly rest: THREE.Vector3[];
	private readonly numbers: SharedNumbers[ 'bones' ];
	/** where each has come, in the group's space */
	private readonly now: THREE.Matrix4[];
	private readonly hanging: Hanging | null;

	constructor( numbers: SharedNumbers[ 'bones' ], person: PersonFile ) {

		// (somebody in the making has none: they stand as they are made, wherever a joint would turn)
		const { names, parents } = numbers, places = person.has( 'joints' ) ? person.array( 'joints', 'float32' ) : new Float32Array( names.length * 3 );
		this.numbers = numbers;
		this.rest = names.map( ( _, j ) => new THREE.Vector3().fromArray( places, j * 3 ) );
		this.now = names.map( () => new THREE.Matrix4() );
		this.joints = names.map( ( name, j ) => {

			const bone = new THREE.Bone();
			bone.name = name;
			bone.position.copy( this.rest[ j ] );
			if ( parents[ j ] >= 0 ) bone.position.sub( this.rest[ parents[ j ] ] );
			return bone;

		} );
		parents.forEach( ( p, j ) => p >= 0 && this.joints[ p ].add( this.joints[ j ] ) );
		this.root = this.joints[ 0 ];
		this.hanging = person.has( 'ring' ) ? new Hanging( person, names ) : null;

	}

	/** Writes the bones' rows from the `at`-th number on: the joints', the helpers', then the knots', which have had
	 * `seconds` to fall since they were last written, and where places lie to the hips and legs. */
	write( out: Float32Array, at: number, seconds: number ): void {

		const { helpers } = this.numbers;
		this.writeBody( out, at );
		this.hanging?.fall( out, at, seconds );
		this.hanging?.write( out, at + ( this.joints.length + helpers.length ) * 12 );
		this.hanging?.writeBody( out, at + ( this.joints.length + helpers.length + this.numbers.knots ) * 12 );

	}

	/** The joints' and the helpers' rows alone, which are all that the skin goes with. */
	writeBody( out: Float32Array, at: number ): void {

		const { parents, helpers } = this.numbers;
		this.joints.forEach( ( bone, j ) => {

			bone.updateMatrix();
			if ( parents[ j ] < 0 ) this.now[ j ].copy( bone.matrix );
			else this.now[ j ].multiplyMatrices( this.now[ parents[ j ] ], bone.matrix );
			rows( _matrix.multiplyMatrices( this.now[ j ], back( this.rest[ j ] ) ), out, at + j * 12 );

		} );
		helpers.forEach( ( [ on, by, to, share ], k ) => {

			_axis.subVectors( this.rest[ to ], this.rest[ on ] ).normalize();
			_matrix.compose( ORIGIN, rollOf( this.joints[ by ].quaternion, _axis, share, _roll ), _one );
			rows( _matrix.premultiply( this.now[ on ] ).multiply( back( this.rest[ on ] ) ), out, at + ( this.joints.length + k ) * 12 );

		} );

	}

	/** Where each joint is, in the group's space, as they were last written. */
	places(): THREE.Vector3[] { return this.now.map( ( m ) => new THREE.Vector3().setFromMatrixPosition( m ) ); }

	/** Where a place of the standing body is that goes with one joint alone. */
	carry( p: THREE.Vector3, joint: number, out: THREE.Vector3 ): THREE.Vector3 {

		return out.copy( p ).sub( this.rest[ joint ] ).applyMatrix4( this.now[ joint ] );

	}

}

const ORIGIN = new THREE.Vector3();
const back = ( p: THREE.Vector3 ): THREE.Matrix4 => _back.makeTranslation( - p.x, - p.y, - p.z );

function rows( { elements: e }: THREE.Matrix4, out: Float32Array, at: number ): void {

	for ( let r = 0; r < 3; r ++ ) for ( let c = 0; c < 4; c ++ ) out[ at + r * 4 + c ] = e[ c * 4 + r ];

}

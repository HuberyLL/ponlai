import * as THREE from 'three/webgpu';

// A few postures, for the pages that show people without a library of motions: what the joints of a
// person's group (Skeleton.ts) turn by. They show whether the skin, the hair and what is worn go with the
// bones; how people move is not this file's business.

/** How far a joint turns (degrees) about the axes of the person as they stand, x to their left, y up,
 * z ahead: about z first, then x, then y. */
type Turn = readonly [ x: number, y: number, z: number ];
type Turns = Readonly<Record<string, Turn>>;

/** The same on both sides of the body. */
const pair = ( joint: string, x: number, y = 0, z = 0 ): Turns => ( { [ `left${ joint }` ]: [ x, y, z ], [ `right${ joint }` ]: [ x, - y, - z ] } );

export const POSES = {
	stand: {},
	walk: {
		hips: [ 3, - 6, 0 ], spine: [ 1, 5, 0 ], chest: [ 1, 9, 0 ], neck: [ - 2, - 4, 0 ], head: [ - 2, - 4, 0 ],
		leftUpperLeg: [ - 27, 5, 0 ], leftLowerLeg: [ 6, 0, 0 ], leftFoot: [ 4, 0, 0 ],
		rightUpperLeg: [ 14, 7, 0 ], rightLowerLeg: [ 36, 0, 0 ], rightFoot: [ 12, 0, 0 ], rightToes: [ - 24, 0, 0 ],
		leftUpperArm: [ 24, 0, - 2 ], leftLowerArm: [ - 14, 0, 0 ], rightUpperArm: [ - 20, 0, 2 ], rightLowerArm: [ - 30, 0, 0 ],
	},
	/** on the ground, the knees drawn up */
	sit: {
		hips: [ - 20, 0, 0 ], spine: [ 26, 0, 0 ], chest: [ 20, 0, 0 ], neck: [ - 10, 14, 0 ], head: [ - 8, 22, 0 ],
		...pair( 'UpperLeg', - 112, 10 ), ...pair( 'LowerLeg', 108 ), ...pair( 'Foot', 20 ),
		...pair( 'UpperArm', - 58, 0, 6 ), ...pair( 'LowerArm', - 38, - 28 ), ...pair( 'Hand', 18 ),
	},
	squat: {
		hips: [ 6, 0, 0 ], spine: [ 20, 0, 0 ], chest: [ 16, 0, 0 ], neck: [ - 16, 0, 0 ], head: [ - 10, 0, 0 ],
		...pair( 'UpperLeg', - 118, 20 ), ...pair( 'LowerLeg', 136 ), ...pair( 'Foot', - 24 ),
		...pair( 'UpperArm', - 66, 0, 4 ), ...pair( 'LowerArm', - 36, - 12 ),
	},
	/** both arms over the head */
	reach: { ...pair( 'Shoulder', 0, 0, 38 ), ...pair( 'UpperArm', - 20, 0, 106 ), ...pair( 'LowerArm', - 18 ), neck: [ - 10, 0, 0 ], head: [ - 12, 0, 0 ] },
} as const satisfies Record<string, Turns>;

export type Pose = keyof typeof POSES;

/** What bears a body, how far (of their height) its joint stands over the ground. */
const BEARS = [ [ 'leftToes', 0.012 ], [ 'rightToes', 0.012 ], [ 'leftFoot', 0.042 ], [ 'rightFoot', 0.042 ], [ 'hips', 0.075 ] ] as const;

/** Puts a person (`People.person`) into a posture, on the ground they stand on. */
export function pose( person: THREE.Object3D, name: Pose, height: number ): void {

	for ( const [ joint, [ x, y, z ] ] of Object.entries<Turn>( POSES[ name ] ) ) {

		const bone = person.getObjectByName( joint );
		if ( bone === undefined ) throw new Error( `people: no joint ${ joint }` );
		bone.rotation.set( ...[ x, y, z ].map( THREE.MathUtils.degToRad ) as [ number, number, number ], 'YXZ' );

	}
	person.updateWorldMatrix( true, true );
	const root = person.getObjectByName( 'hips' )!, at = new THREE.Vector3(), into = person.matrixWorld.clone().invert();
	const lowest = Math.min( ...BEARS.map( ( [ joint, over ] ) => person.getObjectByName( joint )!.getWorldPosition( at ).applyMatrix4( into ).y - over * height ) );
	root.position.y -= lowest;

}

/** Who and how, from `name` or `name:pose`. */
export function posed( text: string ): { who: string; as: Pose } {

	const [ who, as = 'stand' ] = text.split( ':' );
	if ( ! ( as in POSES ) ) throw new Error( `people: no posture "${ as }" (there are ${ Object.keys( POSES ).join( ', ' ) })` );
	return { who, as: as as Pose };

}

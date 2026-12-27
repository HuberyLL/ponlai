import { mul, turn, type Floats } from './quat.ts';

// The body every motion is written for: a person's joints, whatever the figure that plays them.
//
// A pose is each joint's turn since the T pose (standing upright, facing +z, the arms out along x, y
// up), relative to its parent's turn, so at the T pose every turn is none. Written this way a pose
// says nothing of a figure's own bones: any figure of a person takes it, whichever way its bones
// lie, given which of its bones are which joints (Rig.ts). The names are the VRM humanoid's.
//
// Lengths are in legs: the height of the hip joints over the ground at the T pose is 1. A taller
// figure takes the same motion with longer steps.

export const JOINTS = [
	'hips', 'spine', 'chest', 'neck', 'head',
	'leftShoulder', 'leftUpperArm', 'leftLowerArm', 'leftHand',
	'rightShoulder', 'rightUpperArm', 'rightLowerArm', 'rightHand',
	'leftUpperLeg', 'leftLowerLeg', 'leftFoot', 'leftToes',
	'rightUpperLeg', 'rightLowerLeg', 'rightFoot', 'rightToes',
] as const;
export type Joint = typeof JOINTS[ number ];

export const COUNT = JOINTS.length;
/** each joint's index by its name */
export const J = Object.freeze( Object.fromEntries( JOINTS.map( ( name, i ) => [ name, i ] ) ) ) as Readonly<Record<Joint, number>>;
/** each joint's parent, always before it (-1: none) */
export const PARENT: readonly number[] = [ - 1, 0, 1, 2, 3, 2, 5, 6, 7, 2, 9, 10, 11, 0, 13, 14, 15, 0, 17, 18, 19 ];
/** each joint's on the body's other side */
export const MIRROR: readonly number[] = JOINTS.map( ( name ) => JOINTS.indexOf( name.replace( /^left|^right/, ( s ) => s === 'left' ? 'right' : 'left' ) as Joint ) );

/** The body the library's motions are kept on, whoever performed them: each joint's place from its
 * parent at the T pose, a mean person's. */
export const STANDARD: readonly number[] = [
	[ 0, 0, 0 ], [ 0, 0.211, - 0.016 ], [ 0, 0.214, 0 ], [ 0, 0.121, 0 ], [ 0, 0.101, 0 ],
	...[ 1, - 1 ].flatMap( ( side ) => [ [ 0.016 * side, 0.081, 0.002 ], [ 0.152 * side, 0, 0 ], [ 0.297 * side, 0, 0 ], [ 0.229 * side, 0, 0 ] ] ),
	...[ 1, - 1 ].flatMap( ( side ) => [ [ 0.125 * side, 0, 0 ], [ 0, - 0.471, 0 ], [ 0, - 0.455, 0 ], [ 0, - 0.054, 0.184 ] ] ),
].flat();

/** Every joint's turn and place from its turn relative to its parent: `offsets` are the joints'
 * places from their parents at the T pose; the hips are placed by the caller, in `places`, first. */
export function chain( local: ArrayLike<number>, offsets: ArrayLike<number>, turns: Floats, places: Floats ): void {

	for ( let k = 0; k < 4; k ++ ) turns[ k ] = local[ k ];
	for ( let j = 1; j < COUNT; j ++ ) {

		const p = PARENT[ j ];
		mul( turns, j * 4, turns, p * 4, local, j * 4 );
		turn( places, j * 3, turns, p * 4, offsets, j * 3 );
		for ( let k = 0; k < 3; k ++ ) places[ j * 3 + k ] += places[ p * 3 + k ];

	}

}

/** how far before the head (legs) what is before its eyes is */
const BEFORE = [ 0, 0, 0.35 ];

/** Where what is right before a body's eyes is, by its joints' turns and places: it tells which way the body looks. */
export function gazeOf( turns: ArrayLike<number>, places: ArrayLike<number>, out: Floats, o: number ): void {

	turn( out, o, turns, J.head * 4, BEFORE, 0 );
	for ( let k = 0; k < 3; k ++ ) out[ o + k ] += places[ J.head * 3 + k ];

}

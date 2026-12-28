import * as THREE from 'three/webgpu';
import { J, PARENT, Rig, STANDARD, type RestSkin } from '../motion/index.ts';
import type { FigureBody } from './Figure.ts';
import { loadMotions, type Further } from './Motions.ts';
import type { Sex } from './Ages.ts';

// A plain body for whoever has none of the people's files, which no release holds: the mean person that the library's
// motions are kept on (packages/motion Skeleton.ts), each limb a round solid between two joints. It moves by the same
// motions as they do and stands on the same soles, so a page shows with it all but how a person looks.

/** One limb: against the clock from where it is seen, in the space of the bone it goes with. */
export interface Limb { bone: THREE.Object3D; places: Float32Array; faces: Float32Array; index: Uint32Array }
export interface StandIn extends FigureBody { limbs: readonly Limb[] }

/** which joint a limb goes with, from where to where it lies seen from it, how thick it is at both ends, and by how much its section
 * is wider across and deeper ahead than round; all in legs, a left limb standing for the right one too */
type Made = readonly [ joint: keyof typeof J, from: readonly number[], to: readonly number[], thick: readonly [ number, number ], wide?: number, deep?: number ];
const place = ( joint: keyof typeof J ): number[] => STANDARD.slice( J[ joint ] * 3, J[ joint ] * 3 + 3 );
const ANKLE = 1 + place( 'leftLowerLeg' )[ 1 ] + place( 'leftFoot' )[ 1 ], SOLE = 0.032;
const LIMBS: readonly Made[] = [
	[ 'hips', [ 0, - 0.04, 0 ], [ 0, 0.1, - 0.005 ], [ 0.118, 0.12 ], 1.4, 0.95 ],
	[ 'spine', [ 0, - 0.02, 0 ], place( 'chest' ), [ 0.12, 0.112 ], 1.25, 0.85 ],
	[ 'chest', [ 0, 0, 0 ], [ 0, 0.075, 0 ], [ 0.132, 0.105 ], 1.35, 0.85 ],
	[ 'neck', [ 0, - 0.03, 0 ], place( 'head' ), [ 0.06, 0.052 ] ],
	[ 'head', [ 0, 0.035, 0.025 ], [ 0, 0.13, 0.01 ], [ 0.078, 0.1 ], 0.9, 1.1 ],
	[ 'leftUpperArm', [ 0, 0, 0 ], place( 'leftLowerArm' ), [ 0.056, 0.042 ] ],
	[ 'leftLowerArm', [ 0, 0, 0 ], place( 'leftHand' ), [ 0.044, 0.028 ] ],
	[ 'leftHand', [ 0.02, 0, 0 ], [ 0.175, - 0.008, 0 ], [ 0.03, 0.022 ], 0.6, 1.5 ],
	[ 'leftUpperLeg', [ 0, 0, 0 ], place( 'leftLowerLeg' ), [ 0.092, 0.06 ] ],
	[ 'leftLowerLeg', [ 0, 0, 0 ], place( 'leftFoot' ), [ 0.06, 0.04 ] ],
	[ 'leftFoot', [ 0, SOLE - ANKLE, - 0.035 ], [ 0, SOLE - ANKLE - 0.004, 0.17 ], [ SOLE, SOLE - 0.004 ], 1.3, 1 ],
	[ 'leftToes', [ 0, 0.028 - ANKLE - place( 'leftToes' )[ 1 ], 0 ], [ 0, 0.022 - ANKLE - place( 'leftToes' )[ 1 ], 0.075 ], [ 0.028, 0.022 ], 1.5, 1 ],
];
/** corners round a limb, and from one end to its middle */
const ROUND = 24, RISES = 8;

/** A solid round a line, its ends round too, each part of it so thick as its place on the line has it. */
function limbOf( bone: THREE.Object3D, [ , a, b, [ thick, thin ], wide = 1, deep = 1 ]: Made, leg: number, side: number ): Limb {

	const from = new THREE.Vector3( a[ 0 ] * side, a[ 1 ], a[ 2 ] ), to = new THREE.Vector3( b[ 0 ] * side, b[ 1 ], b[ 2 ] ), along = to.clone().sub( from ).normalize();
	// (across the body, and ahead of it; a limb that goes ahead has its height for that)
	const across = Math.abs( along.x ) > 0.7 ? new THREE.Vector3( 0, 1, 0 ) : new THREE.Vector3( 1, 0, 0 ), v = along.clone().cross( across ).normalize(), u = v.clone().cross( along );
	const places: number[] = [], faces: number[] = [], index: number[] = [], rows = 2 * RISES + 2, normal = new THREE.Vector3(), at = new THREE.Vector3();
	for ( let j = 0; j < rows; j ++ ) {

		const end = j > RISES, lift = ( ( end ? j - RISES - 1 : j - RISES ) / RISES ) * Math.PI / 2, r = end ? thin : thick, middle = end ? to : from;
		for ( let i = 0; i <= ROUND; i ++ ) {

			const turn = i / ROUND * 2 * Math.PI, x = Math.cos( turn ) * Math.cos( lift ), y = Math.sin( turn ) * Math.cos( lift ), z = Math.sin( lift );
			at.copy( middle ).addScaledVector( u, x * r * wide ).addScaledVector( v, y * r * deep ).addScaledVector( along, z * r ).multiplyScalar( leg );
			normal.set( 0, 0, 0 ).addScaledVector( u, x / wide ).addScaledVector( v, y / deep ).addScaledVector( along, z ).normalize();
			places.push( at.x, at.y, at.z );
			faces.push( normal.x, normal.y, normal.z );
			if ( j + 1 < rows && i < ROUND ) { const k = j * ( ROUND + 1 ) + i, up = k + ROUND + 1; index.push( k, k + 1, up + 1, k, up + 1, up ); }

		}

	}
	return { bone, places: Float32Array.from( places ), faces: Float32Array.from( faces ), index: Uint32Array.from( index ) };

}

/** a mean man's and woman's legs, soles to hips, and how tall they are (m) */
const TALL: Readonly<Record<Sex, readonly [ leg: number, height: number ]>> = { male: [ 0.92, 1.76 ], female: [ 0.86, 1.64 ] };

/** A plain body of each sex asked for. `further`: which of the ways seldom asked for they are loaded with. */
export const standIns = ( sexes: readonly Sex[], further: Further = 'none' ): Promise<StandIn[]> => Promise.all( sexes.map( async ( sex, i ) => {

	const [ leg, height ] = TALL[ sex ], group = new THREE.Group(), body = new THREE.Group(), bones = Object.keys( J ).map( ( name, j ) => {

		const bone = new THREE.Bone();
		bone.name = name;
		bone.position.fromArray( STANDARD, j * 3 ).multiplyScalar( leg );
		return bone;

	} );
	bones[ 0 ].position.y += leg;
	bones.forEach( ( bone, j ) => ( j ? bones[ PARENT[ j ] ] : body ).add( bone ) );
	group.name = `stand-in ${ i }`;
	group.add( body );
	body.updateMatrixWorld( true );
	const limbs = LIMBS.flatMap( ( made ) => {

		const [ joint ] = made, own = limbOf( bones[ J[ joint ] ], made, leg, 1 );
		return joint.startsWith( 'left' ) ? [ own, limbOf( bones[ J[ joint.replace( 'left', 'right' ) as keyof typeof J ] ], made, leg, - 1 ) ] : [ own ];

	} );
	// (what a performer keeps off itself is what is seen of it)
	const points: number[] = [], by: number[] = [], p = new THREE.Vector3();
	for ( const { bone, places } of limbs ) for ( let k = 0; k < places.length; k += 3 ) { p.fromArray( places, k ).applyMatrix4( bone.matrixWorld ); points.push( p.x, p.y, p.z ); by.push( bones.indexOf( bone as THREE.Bone ) ); }
	const skin: RestSkin = { points, by, bones }, rig = new Rig( body, { bones: Object.fromEntries( Object.keys( J ).map( ( joint ) => [ joint, joint ] ) ) }, skin );
	return { name: group.name, group, rig, height, sex, age: 30, limbs, motions: await loadMotions( sex ), further: further === 'none' ? null : await loadMotions( sex, further ) };

} ) );

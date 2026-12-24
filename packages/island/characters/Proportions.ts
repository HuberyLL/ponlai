import * as THREE from 'three/webgpu';

// The islanders' stylised proportions, applied once to the assembled figure's bind pose.
//
// The builds move the kit's slender stock figure toward a realistic figure (`real`) or toward
// friendlier, chunkier proportions in the spirit of Alba, Sky and Tchia. Rather than editing each part,
// the assembled figure is re-proportioned on its bind pose:
//
// - every bone moves to a new bind position, its rotation kept;
// - every vertex follows the bones it is skinned to, each bone carrying its flesh along and scaling it
//   about the bone's origin, blended by the skin weights, so a seam between two bones stays closed;
// - the bones rest where they are bound (`rerig`). What poses the figure reads its limbs from there
//   (packages/motion Rig.ts), so a motion follows any proportions.
//
// Everything is derived from the shared rig's bone names, so any figure assembled from the kit takes
// the same proportions, and the ears (bound wholly to the head) grow with the head. Per-frame skinning
// stays plain (bone matrices only).
//
// The islanders use the `real` build (about 6.5 heads, against the kit's 5.5); `stock` (the kit's own)
// and the stylised builds (`medium`, about 4.7 heads, and `subtle`, `strong`) stay selectable for
// comparison (`?islander`).

export interface Proportions {
	/** uniform scale of the head (and ears) about the top of the neck */
	head: number;
	/** neck length */
	neck: number;
	/** width of the torso and the spread of the shoulders (depth follows by 60 %) */
	torso: number;
	/** spread of the hip joints and width of the pelvis */
	hips: number;
	/** length of the spine, from the hips to the neck (the abdomen, torso and chest; an old
	 * figure's spine is shorter: FigureAge.ts) */
	spine: number;
	/** thickness of the arms and legs */
	limbs: number;
	/** upper and lower arm length */
	arms: number;
	/** uniform scale of the hands about the wrist */
	hands: number;
	/** thigh and shin length */
	legs: number;
	/** width of the feet */
	feet: number;
}

const STOCK: Proportions = { head: 1, neck: 1, torso: 1, hips: 1, spine: 1, limbs: 1, arms: 1, hands: 1, legs: 1, feet: 1 };

export const PROPORTIONS = {
	stock: STOCK,
	subtle: { head: 1.08, neck: 0.9, torso: 1.06, hips: 1.03, spine: 1, limbs: 1.06, arms: 0.97, hands: 1.1, legs: 0.93, feet: 1.05 },
	medium: { head: 1.16, neck: 0.8, torso: 1.12, hips: 1.06, spine: 1, limbs: 1.12, arms: 0.94, hands: 1.2, legs: 0.86, feet: 1.1 },
	strong: { head: 1.26, neck: 0.68, torso: 1.2, hips: 1.1, spine: 1, limbs: 1.2, arms: 0.9, hands: 1.3, legs: 0.78, feet: 1.16 },
	// a smaller head and longer legs than the kit's
	real: { head: 0.85, neck: 1, torso: 1, hips: 1, spine: 1, limbs: 1, arms: 1, hands: 1, legs: 1.07, feet: 1 },
} satisfies Record<string, Proportions>;

export type ProportionName = keyof typeof PROPORTIONS;
export const PROPORTION_NAMES = Object.keys( PROPORTIONS ) as ProportionName[];

export function isStock( p: Proportions ): boolean {

	return ( Object.keys( STOCK ) as ( keyof Proportions )[] ).every( ( k ) => p[ k ] === STOCK[ k ] );

}

const SIDES = [ 'L', 'R' ] as const;
const SPINE = /^(Body|Hips|Abdomen|Torso|Chest)$/;
// the spine's segments, each from its parent: the hips to the abdomen, on to the neck
const SEGMENTS = /^(Abdomen|Torso|Chest|Neck)$/;

/** A scale of `along` along the unit axis d and `across` perpendicular to it. */
function axial( d: THREE.Vector3, along: number, across: number ): THREE.Matrix3 {

	const m = new THREE.Matrix3().set(
		d.x * d.x, d.x * d.y, d.x * d.z,
		d.y * d.x, d.y * d.y, d.y * d.z,
		d.z * d.x, d.z * d.y, d.z * d.z,
	).multiplyScalar( along - across );
	const e = m.elements;
	e[ 0 ] += across; e[ 4 ] += across; e[ 8 ] += across;
	return m;

}

const diagonal = ( x: number, y: number, z: number ) => new THREE.Matrix3().set( x, 0, 0, 0, y, 0, 0, 0, z );
const uniform = ( s: number ) => diagonal( s, s, s );

/** A re-proportioning planned on a skeleton's bind pose: each bone's bind origin and the one it
 * moves to, and the map of the flesh it carries about its origin. */
export interface Plan {
	p: Proportions;
	parent: number[];
	bind: THREE.Matrix4[];
	origin: THREE.Vector3[];
	moved: THREE.Vector3[];
	flesh: THREE.Matrix3[];
	inverseFlesh: THREE.Matrix3[];
}

/**
 * Re-proportion a skinned figure built on the kit's rig: its geometry (every mesh bound to the one
 * skeleton) and its skeleton's bind pose and rest pose. In three parts, which a figure that changes
 * with age runs on copies (FigureAge.ts): the plan, the vertices (`reshape`) and the rig (`rerig`).
 */
export function reproportion( meshes: readonly THREE.SkinnedMesh[], p: Proportions ): void {

	if ( isStock( p ) ) return;
	const skeleton = meshes[ 0 ].skeleton;
	const plan = planProportions( skeleton, p );
	for ( const mesh of meshes ) {

		const geometry = mesh.geometry;
		const position = geometry.getAttribute( 'position' ) as THREE.BufferAttribute;
		const normal = geometry.getAttribute( 'normal' ) as THREE.BufferAttribute;
		reshape( mesh, plan, position, normal, 0, position.count );
		position.needsUpdate = true;
		normal.needsUpdate = true;
		geometry.computeBoundingBox();
		geometry.computeBoundingSphere();

	}
	rerig( skeleton, plan );

}

export function planProportions( skeleton: THREE.Skeleton, p: Proportions ): Plan {

	const bones = skeleton.bones;
	const n = bones.length;
	const find = ( name: string ) => bones.findIndex( ( b ) => b.name === name );
	const parent = bones.map( ( b ) => bones.indexOf( b.parent as THREE.Bone ) );
	// bind pose in the armature's space: each bone's matrix, origin and axis (bones run along +y)
	const bind = skeleton.boneInverses.map( ( m ) => m.clone().invert() );
	const origin = bind.map( ( m ) => new THREE.Vector3().setFromMatrixPosition( m ) );
	const axis = bind.map( ( m ) => new THREE.Vector3().setFromMatrixColumn( m, 1 ).normalize() );

	// per bone: the map of its offset from its parent, and of its flesh about its origin
	const offset = bones.map( () => uniform( 1 ) );
	const flesh = bones.map( () => uniform( 1 ) );
	const depth = ( w: number ) => 1 + ( w - 1 ) * 0.6;
	const torso = diagonal( p.torso, 1, depth( p.torso ) );
	for ( let i = 0; i < n; i ++ ) {

		const name = bones[ i ].name;
		if ( name === 'Head' ) flesh[ i ] = uniform( p.head );
		else if ( name === 'Neck' ) flesh[ i ] = axial( axis[ i ], p.neck, 1 );
		else if ( name === 'Body' || name === 'Hips' ) flesh[ i ] = diagonal( p.hips, 1, depth( p.hips ) );
		else if ( SPINE.test( name ) ) flesh[ i ] = torso.clone();
		// a shorter spine: its three segments, and the neck's root on the chest, come down; their
		// flesh shrinks along them
		if ( p.spine !== 1 && SEGMENTS.test( name ) ) {

			offset[ i ] = diagonal( 1, p.spine, 1 );
			if ( name !== 'Neck' ) flesh[ i ].multiply( axial( axis[ i ], p.spine, 1 ) );

		}

	}
	const head = find( 'Head' );
	if ( head >= 0 ) offset[ head ] = uniform( p.neck );
	// the hands: the wrist and every finger below it scale about the wrist
	const scaleSubtree = ( root: number, s: number ) => {

		flesh[ root ] = uniform( s );
		for ( let i = 0; i < n; i ++ ) {

			let j = parent[ i ];
			while ( j >= 0 && j !== root ) j = parent[ j ];
			if ( j === root ) {

				offset[ i ] = uniform( s );
				flesh[ i ] = uniform( s );

			}

		}

	};
	const legs: { upper: number; lower: number; foot: number }[] = [];
	for ( const s of SIDES ) {

		const shoulder = find( 'Shoulder' + s ), upperArm = find( 'UpperArm' + s ), lowerArm = find( 'LowerArm' + s ), wrist = find( 'Wrist' + s );
		if ( shoulder >= 0 ) {

			offset[ shoulder ] = diagonal( p.torso, 1, 1 );
			flesh[ shoulder ] = torso.clone();

		}
		if ( upperArm >= 0 ) {

			offset[ upperArm ] = diagonal( p.torso, 1, 1 );
			flesh[ upperArm ] = axial( axis[ upperArm ], p.arms, p.limbs );

		}
		if ( lowerArm >= 0 ) {

			offset[ lowerArm ] = uniform( p.arms );
			flesh[ lowerArm ] = axial( axis[ lowerArm ], p.arms, p.limbs );

		}
		if ( wrist >= 0 ) {

			scaleSubtree( wrist, p.hands );
			offset[ wrist ] = uniform( p.arms );

		}
		const upper = find( 'UpperLeg' + s ), lower = find( 'LowerLeg' + s ), foot = find( 'Foot' + s );
		if ( upper < 0 || lower < 0 || foot < 0 ) continue;
		offset[ upper ] = diagonal( p.hips, 1, 1 );
		flesh[ upper ] = axial( axis[ upper ], p.legs, p.limbs );
		offset[ lower ] = uniform( p.legs );
		flesh[ lower ] = axial( axis[ lower ], p.legs, p.limbs );
		// broader shoes, as long and as high as before: a longer foot would dig its toe into the
		// ground as it rolls off, a higher one sink its sole (the foot's origin is at the heel)
		flesh[ foot ] = diagonal( p.feet, 1, 1 );
		legs.push( { upper, lower, foot } );

	}
	// The hips sink with the shorter legs so that a foot at the bind pose's height stays there:
	// a hip joint at height y over the feet' height c moves to c + legs (y - c).
	const body = find( 'Body' );
	const ground = legs.length ? legs.reduce( ( a, l ) => a + origin[ l.foot ].y, 0 ) / legs.length : 0;
	const hipHeight = ( o: THREE.Vector3[] ) => legs.reduce( ( a, l ) => a + o[ l.upper ].y, 0 ) / legs.length;

	// new bind origins, parents first; the feet (children of the root) follow their shins
	const moved = origin.map( ( o ) => o.clone() );
	const done = new Array<boolean>( n ).fill( false );
	const place = ( i: number ) => {

		if ( done[ i ] ) return;
		const j = parent[ i ];
		if ( j >= 0 ) {

			place( j );
			moved[ i ].copy( origin[ i ] ).sub( origin[ j ] ).applyMatrix3( offset[ i ] ).add( moved[ j ] );

		}
		done[ i ] = true;

	};
	for ( let i = 0; i < n; i ++ ) place( i );
	if ( body >= 0 && legs.length ) {

		const drop = ( p.legs - 1 ) * ( hipHeight( origin ) - ground );
		for ( let i = 0; i < n; i ++ ) {

			let j = i;
			while ( j >= 0 && j !== body ) j = parent[ j ];
			if ( j === body ) moved[ i ].y += drop;

		}

	}
	for ( const { lower, foot } of legs ) moved[ foot ].copy( origin[ foot ] ).sub( origin[ lower ] ).multiplyScalar( p.legs ).add( moved[ lower ] );
	return { p, parent, bind, origin, moved, flesh, inverseFlesh: flesh.map( ( m ) => m.clone().invert() ) };

}

/**
 * The geometry, in the armature's bind space: each bone carries its flesh to its new origin. The
 * mesh's vertices from `start` up to `end`, read from and written to `position` and `normal` (the
 * mesh's own, or copies of the same layout), its skin and bind matrix as bound. The way back
 * is the bind matrix's own inverse: in the attached bind mode three sets `bindMatrixInverse` to
 * the inverse of the mesh's world matrix at every update, so a body reshaped once the figure has
 * been drawn would carry where it stood and how it was scaled.
 */
export function reshape( mesh: THREE.SkinnedMesh, plan: Plan, position: THREE.BufferAttribute, normal: THREE.BufferAttribute, start: number, end: number ): void {

	const { origin, moved, flesh, inverseFlesh } = plan;
	const geometry = mesh.geometry;
	const skinIndex = geometry.getAttribute( 'skinIndex' ), skinWeight = geometry.getAttribute( 'skinWeight' );
	const toBind = mesh.bindMatrix, fromBind = _bindInverse.copy( toBind ).invert();
	const normalTo = _m.getNormalMatrix( toBind ), normalFrom = _n.getNormalMatrix( fromBind );
	const v = _v, q = _q, sum = _sum, nrm = _nrm, nsum = _nsum;
	for ( let k = start; k < end; k ++ ) {

		v.fromBufferAttribute( position, k ).applyMatrix4( toBind );
		nrm.fromBufferAttribute( normal, k ).applyMatrix3( normalTo );
		sum.set( 0, 0, 0 );
		nsum.set( 0, 0, 0 );
		let total = 0;
		for ( let c = 0; c < 4; c ++ ) {

			const w = skinWeight.getComponent( k, c );
			if ( w === 0 ) continue;
			const b = skinIndex.getComponent( k, c );
			q.copy( v ).sub( origin[ b ] ).applyMatrix3( flesh[ b ] ).add( moved[ b ] );
			sum.addScaledVector( q, w );
			q.copy( nrm ).applyMatrix3( inverseFlesh[ b ] );
			nsum.addScaledVector( q, w );
			total += w;

		}
		if ( total === 0 ) continue;
		sum.divideScalar( total ).applyMatrix4( fromBind );
		position.setXYZ( k, sum.x, sum.y, sum.z );
		nsum.applyMatrix3( normalFrom ).normalize();
		normal.setXYZ( k, nsum.x, nsum.y, nsum.z );

	}

}

const _m = new THREE.Matrix3(), _n = new THREE.Matrix3(), _bindInverse = new THREE.Matrix4();
const _v = new THREE.Vector3(), _q = new THREE.Vector3(), _sum = new THREE.Vector3(), _nrm = new THREE.Vector3(), _nsum = new THREE.Vector3();

/** The skeleton's bind pose at the plan's origins, and its rest pose, which in the kit is the bind
 * pose: each bone keeps its turn and rests where it is bound. */
export function rerig( skeleton: THREE.Skeleton, { parent, origin, moved }: Plan ): void {

	const { bones, boneInverses } = skeleton;
	boneInverses.forEach( ( inverse, i ) => inverse.multiply( new THREE.Matrix4().makeTranslation( origin[ i ].clone().sub( moved[ i ] ) ) ) );
	bones.forEach( ( bone, i ) => {

		if ( parent[ i ] >= 0 ) bone.position.copy( moved[ i ] ).applyMatrix4( boneInverses[ parent[ i ] ] );

	} );

}

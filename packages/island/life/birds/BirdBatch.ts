/*!
 * Adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater), src/world/wildlife/BirdBatch.js and Kit.js.
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import * as THREE from 'three/webgpu';
import { storage, uniformArray } from 'three/tsl';
import { SPECIES, buildBird } from './BirdShapes.ts';
import { makeBirdMaterial, makeBirdShadowMaterial, RECORD, REC, JOINTS, type BirdWaves } from './BirdMaterial.ts';
import type { Pose } from './BirdPose.ts';

// Every seabird in one instanced draw, its records written from the CPU each frame.
//
// One mesh of a fixed capacity draws every bird of every species (BirdShapes.ts: they share their
// vertices and triangles). Two storage buffers feed its vertex stage (BirdMaterial.ts): the
// species' rest shapes (four vec4 a vertex, species-major, written once) and the instances' records
// (RECORD vec4 each, BirdMaterial.ts REC), of which a frame uploads only the part it wrote. Their
// sizes are fixed for the page's life (a storage buffer cannot grow in place:
// docs/reference/three-behaviour.md, Storage buffers).
//
// The mesh is a plain mesh whose geometry is instanced: never culled (its instances fly anywhere
// round the island), its box the whole air over the island so that the sea's mirror, which keeps a
// plain mesh by its box (render/ocean/SeaMirror.ts), mirrors it. Its geometry's position is the
// first species' folded shape, a placeholder the material never reads. It receives the island's
// shadows and casts none into the sun's map (drawn only when the light changes); a second mesh of
// the same geometry casts the birds into the map of what moves (`shadowMesh`, with its own depth
// material: render's lighting/MovingShadows.ts `addCaster`).
//
// Given the sea's wave maps (`waves`), both materials lift a bird by the long waves under it, as
// much as its record's wave share asks (BirdMaterial.ts): a bird floating or skimming rides the
// swell the water's surface shows, a bird higher up or ashore does not.

// the air the birds may fly in (m): the box the sea's mirror judges the mesh by
const AIR = new THREE.Box3( new THREE.Vector3( - 2000, - 20, - 2000 ), new THREE.Vector3( 2000, 400, 2000 ) );

export class BirdBatch {

	readonly mesh: THREE.Mesh;
	/** The birds' caster in the shadow map of what moves (render's lighting/MovingShadows.ts). */
	readonly shadowMesh: THREE.Mesh;
	readonly capacity: number;
	private readonly records: THREE.StorageBufferAttribute;
	private readonly data: Float32Array;
	private n = 0;

	/** `waves`: the sea's long waves the birds on the water ride (BirdMaterial.ts). */
	constructor( capacity: number, waves: BirdWaves | null = null ) {

		this.capacity = capacity;
		// the species' rest shapes, species-major
		const built = SPECIES.map( ( sp ) => buildBird( sp ) );
		const NV = built[ 0 ].count;
		const shapes = new Float32Array( SPECIES.length * NV * 16 );
		built.forEach( ( b, s ) => {

			if ( b.count !== NV ) throw new Error( `BirdBatch: ${ SPECIES[ s ].name } has ${ b.count } vertices, not the layout's ${ NV }` );
			for ( let i = 0; i < NV; i ++ ) {

				const o = ( s * NV + i ) * 16;
				shapes.set( b.A.subarray( i * 4, i * 4 + 4 ), o );
				shapes.set( b.B.subarray( i * 4, i * 4 + 4 ), o + 4 );
				shapes.set( b.C.subarray( i * 4, i * 4 + 4 ), o + 8 );
				shapes.set( b.D.subarray( i * 4, i * 4 + 4 ), o + 12 );

			}

		} );
		const shapeBuffer = storage( new THREE.StorageBufferAttribute( shapes, 4 ), 'vec4', SPECIES.length * NV * 4 ).toReadOnly().setName( 'birdShapes' );

		// the joints per species (BirdMaterial.ts JOINTS)
		const joints: THREE.Vector4[] = [];
		SPECIES.forEach( ( s, k ) => {

			const j = built[ k ].joints;
			joints.push(
				new THREE.Vector4( ...j.S, s.legs.r ), new THREE.Vector4( ...j.E, 0 ), new THREE.Vector4( ...j.W, 0 ),
				new THREE.Vector4( ...s.pivot, 0 ), new THREE.Vector4( 0, s.tail.y, s.tail.z, 0 ), new THREE.Vector4( ...s.legs.hip, 0 ),
				new THREE.Vector4( 0, s.eye[ 1 ], s.eye[ 0 ], s.eye[ 2 ] ), new THREE.Vector4(),
			);

		} );
		if ( joints.length !== SPECIES.length * JOINTS ) throw new Error( 'BirdBatch: the joint table is not JOINTS a species' );
		const jointArray = uniformArray( joints, 'vec4' );

		this.data = new Float32Array( capacity * RECORD * 4 );
		this.records = new THREE.StorageBufferAttribute( this.data, 4 );
		const recordBuffer = storage( this.records, 'vec4', capacity * RECORD ).toReadOnly().setName( 'birdRecords' );

		const reads = [
			( i: THREE.Node<'uint'> | THREE.Node<'int'> | number ) => recordBuffer.element( i ) as unknown as THREE.Node<'vec4'>,
			( i: THREE.Node<'uint'> | THREE.Node<'int'> | number ) => shapeBuffer.element( i ) as unknown as THREE.Node<'vec4'>,
			( i: THREE.Node<'uint'> | THREE.Node<'int'> | number ) => jointArray.element( i ) as unknown as THREE.Node<'vec4'>,
		] as const;
		const material = makeBirdMaterial( ...reads, NV, waves );

		const geometry = new THREE.InstancedBufferGeometry();
		const position = new Float32Array( NV * 3 ), normal = new Float32Array( NV * 3 );
		for ( let i = 0; i < NV; i ++ ) {

			position.set( built[ 0 ].C.subarray( i * 4, i * 4 + 3 ), i * 3 );
			normal[ i * 3 + 1 ] = 1;

		}

		geometry.setAttribute( 'position', new THREE.BufferAttribute( position, 3 ) );
		geometry.setAttribute( 'normal', new THREE.BufferAttribute( normal, 3 ) );
		geometry.setIndex( built[ 0 ].index );
		geometry.instanceCount = 0;
		geometry.boundingBox = AIR.clone();
		geometry.boundingSphere = AIR.getBoundingSphere( new THREE.Sphere() );
		this.mesh = new THREE.Mesh( geometry, material );
		this.mesh.name = 'birds';
		this.mesh.frustumCulled = false;
		this.mesh.matrixAutoUpdate = false;
		this.mesh.castShadow = false;
		this.mesh.receiveShadow = true;
		// the same instances in the shadow map of what moves, with their own depth material
		this.shadowMesh = new THREE.Mesh( geometry, makeBirdShadowMaterial( ...reads, NV, waves ) );
		this.shadowMesh.name = 'birds shadow';
		this.shadowMesh.frustumCulled = false;
		this.shadowMesh.matrixAutoUpdate = false;

	}

	/** The triangles one bird draws. */
	get triangles(): number {

		return ( this.mesh.geometry.index?.count ?? 0 ) / 3;

	}

	/** Starts a frame's writing. */
	begin(): void {

		this.n = 0;

	}

	/** Writes the next bird (past the capacity: left out). */
	write( P: Pose ): void {

		if ( this.n >= this.capacity ) return;
		const o = this.n ++ * RECORD * 4, d = this.data;
		const v4 = ( k: number, a: readonly number[], w?: number ) => {

			const i = o + k * 4;
			d[ i ] = a[ 0 ]; d[ i + 1 ] = a[ 1 ]; d[ i + 2 ] = a[ 2 ]; d[ i + 3 ] = w === undefined ? a[ 3 ] : w;

		};

		v4( REC.POS, P.pos, P.scale );
		v4( REC.Q, P.q );
		v4( REC.QA, P.QA );
		v4( REC.QB, P.QB );
		v4( REC.QC, P.QC );
		v4( REC.HEAD, P.qH );
		v4( REC.HEAD_OFF, P.headOff, P.fold );
		v4( REC.KNEE_L, P.kneeL, P.tailPitch );
		v4( REC.FOOT_L, P.footL, P.tailSpread );
		v4( REC.KNEE_R, P.kneeR, P.species );
		v4( REC.FOOT_R, P.footR, P.seed );
		v4( REC.P_POS, P.pPos, P.pScale );
		v4( REC.P_Q, P.pQ );
		v4( REC.P_QA, P.pQA );
		v4( REC.P_QB, P.pQB );
		v4( REC.P_QC, P.pQC );
		v4( REC.P_LEGS, P.pKneeL, P.pFootL[ 0 ] );
		v4( REC.P_LEGS + 1, [ P.pFootL[ 1 ], P.pFootL[ 2 ], P.pKneeR[ 0 ], P.pKneeR[ 1 ] ] );
		v4( REC.P_LEGS + 2, [ P.pKneeR[ 2 ], P.pFootR[ 0 ], P.pFootR[ 1 ], P.pFootR[ 2 ] ] );
		v4( REC.WAVE, [ P.wave, 0, 0, 0 ] );

	}

	/** Ends a frame's writing: draws what was written, uploading only that. */
	end(): void {

		( this.mesh.geometry as THREE.InstancedBufferGeometry ).instanceCount = this.n;
		this.records.clearUpdateRanges();
		this.records.addUpdateRange( 0, Math.max( 1, this.n ) * RECORD * 4 );
		this.records.needsUpdate = true;

	}

}

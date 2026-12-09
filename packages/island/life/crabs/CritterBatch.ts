/*!
 * Adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater), src/world/wildlife/CritterBatch.js and Kit.js.
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import * as THREE from 'three/webgpu';
import { Fn, storage, uniformArray } from 'three/tsl';
import { buildCritters, type Critters } from './CritterShapes.ts';
import { critterInputs, makeCritterMaterial, makeCritterShadowMaterial, RECORD, REC } from './CritterMaterial.ts';
import type { Shared, WaveMaps } from '../../../render/index.ts';

// The crustaceans' instanced draws, their records written from the CPU each frame.
//
// Every species shares one template (CritterShapes.ts), whose rest shapes and limb tables are
// read by every draw (`CritterTemplate`: a storage buffer of the bodies, a uniform array of the
// limbs, written once). A draw (`CritterBatch`) is one mesh of a fixed capacity whose instances'
// records (RECORD vec4 each, CritterMaterial.ts REC) a frame writes and uploads only as far as it
// wrote. The sizes are fixed for the page's life (a storage buffer cannot grow in place:
// docs/reference/three-behaviour.md, Storage buffers).
//
// A draw is a plain mesh whose geometry is instanced: never culled by three.js (its instances sit
// anywhere round the island), its box the island's whole shore and its heights so that the sea's
// mirror, which keeps a plain mesh by its box (render/ocean/SeaMirror.ts), mirrors it, or for what
// lives under the water a box under the sea's level, which the mirror leaves out. The island keeps
// four: the small crabs, the burrows, the coconut crabs and the lobsters (Crabs.ts), as the depth
// the whole scene's screen-space shadows take a surface to have is one a material
// (post/OpaquePrepass.ts `screenThickness`), and the lobsters are lit under the water; a burrow's
// draw takes only the body's triangles (its limbs have no length). A draw that casts has a second
// mesh of the same geometry in the shadow map of what moves (`shadowMesh`, with its own depth
// material: render's lighting/MovingShadows.ts `addCaster`).

/** One instance's record: its place and turn, its gait and pose now and the frame before
 * (CritterMaterial.ts REC). */
export interface CritterRecord {
	pos: readonly number[]; scale: number; q: readonly number[];
	species: number; phase: number; stride: number; lift: number;
	out: number; eyes: number; claws: number; seed: number; sweep: number;
	pPos: readonly number[]; pPhase: number; pQ: readonly number[];
	pOut: number; pEyes: number; pClaws: number; pLift: number; pSweep: number;
}

type Read = ( i: THREE.Node<'uint'> | THREE.Node<'int'> | number ) => THREE.Node<'vec4'>;

/** The template every draw reads. */
export class CritterTemplate {

	readonly critters: Critters;
	readonly bodies: Read;
	readonly limbs: Read;

	constructor() {

		const T = buildCritters();
		this.critters = T;
		const bodyBuffer = storage( new THREE.StorageBufferAttribute( T.bodies, 4 ), 'vec4', T.bodies.length / 4 ).toReadOnly().setName( 'critterBodies' );
		const limbArray = uniformArray( T.limbs, 'vec4' );
		this.bodies = ( i ) => bodyBuffer.element( i ) as unknown as THREE.Node<'vec4'>;
		this.limbs = ( i ) => limbArray.element( i ) as unknown as THREE.Node<'vec4'>;

	}

}

export interface CritterBatchOptions {
	/** the mesh's name */
	name: string;
	capacity: number;
	/** the box the instances stay in (m) */
	box: THREE.Box3;
	/** draw the body only (the burrows) */
	bodyOnly?: boolean;
	/** the depth (m) the whole scene's screen-space shadows take its surface to have */
	thickness: number;
	/** cast into the shadow map of what moves */
	casts: boolean;
	/** lit under the water (CritterMaterial.ts `underwater`) */
	underwater?: { shared: Shared; waveMaps: WaveMaps };
}

export class CritterBatch {

	readonly mesh: THREE.Mesh;
	/** The caster in the shadow map of what moves (render's lighting/MovingShadows.ts), if it casts. */
	readonly shadowMesh: THREE.Mesh | null;
	readonly capacity: number;
	private readonly records: THREE.StorageBufferAttribute;
	private readonly data: Float32Array;
	private n = 0;
	private readonly inputs: () => ReturnType<typeof critterInputs>;

	constructor( template: CritterTemplate, { name, capacity, box, bodyOnly = false, thickness, casts, underwater }: CritterBatchOptions ) {

		this.capacity = capacity;
		this.data = new Float32Array( capacity * RECORD * 4 );
		this.records = new THREE.StorageBufferAttribute( this.data, 4 );
		// (a WGSL name: the mesh's in camel case)
		const key = name.replace( /\s+(\w)/g, ( _, c: string ) => c.toUpperCase() );
		const recordBuffer = storage( this.records, 'vec4', capacity * RECORD ).toReadOnly().setName( `${ key }Records` );
		const records: Read = ( i ) => recordBuffer.element( i ) as unknown as THREE.Node<'vec4'>;

		// the template's attributes, shared; this draw's own instance count and range
		const T = template.critters;
		const geometry = new THREE.InstancedBufferGeometry();
		for ( const key of [ 'position', 'normal', 'aLimb', 'aRing' ] ) geometry.setAttribute( key, T.geometry.getAttribute( key ) );
		geometry.setIndex( T.geometry.getIndex() );
		if ( bodyOnly ) geometry.setDrawRange( 0, T.bodyIndices );
		geometry.instanceCount = 0;
		geometry.boundingBox = box.clone();
		geometry.boundingSphere = box.getBoundingSphere( new THREE.Sphere() );

		this.mesh = new THREE.Mesh( geometry, makeCritterMaterial( records, template.bodies, template.limbs, thickness, underwater ) );
		this.inputs = () => critterInputs( records, template.bodies, template.limbs );
		this.mesh.name = name;
		this.mesh.frustumCulled = false;
		this.mesh.matrixAutoUpdate = false;
		this.mesh.castShadow = false;
		this.mesh.receiveShadow = true;
		this.shadowMesh = null;
		if ( casts ) {

			this.shadowMesh = new THREE.Mesh( geometry, makeCritterShadowMaterial( records, template.bodies, template.limbs ) );
			this.shadowMesh.name = `${ name } shadow`;
			this.shadowMesh.frustumCulled = false;
			this.shadowMesh.matrixAutoUpdate = false;

		}

	}

	/** Where an instance's vertex lies this frame (world): a caster's position in another map (the
	 * swimmers' shadows: render/lighting/SwimmerShadows.ts `add`). */
	casterPosition(): THREE.Node<'vec3'> {

		const { pose, place } = this.inputs();
		return Fn( () => place( pose().element( 0 ) ) )() as THREE.Node<'vec3'>;

	}

	/** The triangles one instance draws. */
	get triangles(): number {

		const g = this.mesh.geometry;
		return Math.min( g.drawRange.count, g.index?.count ?? 0 ) / 3;

	}

	/** The instances written this frame. */
	get count(): number {

		return this.n;

	}

	/** Starts a frame's writing. */
	begin(): void {

		this.n = 0;

	}

	/** Writes the next instance (past the capacity: left out). */
	write( c: CritterRecord ): void {

		if ( this.n >= this.capacity ) return;
		const o = this.n ++ * RECORD * 4, d = this.data;
		const v4 = ( k: number, x: number, y: number, z: number, w: number ) => {

			const i = o + k * 4;
			d[ i ] = x; d[ i + 1 ] = y; d[ i + 2 ] = z; d[ i + 3 ] = w;

		};
		v4( REC.POS, c.pos[ 0 ], c.pos[ 1 ], c.pos[ 2 ], c.scale );
		v4( REC.Q, c.q[ 0 ], c.q[ 1 ], c.q[ 2 ], c.q[ 3 ] );
		v4( REC.GAIT, c.species, c.phase, c.stride, c.lift );
		v4( REC.STATE, c.out, c.eyes, c.claws, c.seed );
		v4( REC.P_POS, c.pPos[ 0 ], c.pPos[ 1 ], c.pPos[ 2 ], c.pPhase );
		v4( REC.P_Q, c.pQ[ 0 ], c.pQ[ 1 ], c.pQ[ 2 ], c.pQ[ 3 ] );
		v4( REC.P_STATE, c.pOut, c.pEyes, c.pClaws, c.pLift );
		v4( REC.SWEEP, c.sweep, c.pSweep, 0, 0 );

	}

	/** Ends a frame's writing: draws what was written, uploading only that. */
	end(): void {

		( this.mesh.geometry as THREE.InstancedBufferGeometry ).instanceCount = this.n;
		this.records.clearUpdateRanges();
		this.records.addUpdateRange( 0, Math.max( 1, this.n ) * RECORD * 4 );
		this.records.needsUpdate = true;

	}

}

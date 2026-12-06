import * as THREE from 'three/webgpu';

// One kind of the sea's creatures as an instanced mesh.
//
// One kind of the sea's creatures as an instanced mesh of a fixed capacity, its instances written
// from the CPU each frame (SeaLife.ts).
//
// The instances carry no matrix: iPose ( x, y, z, scale ), iTurn (a unit quaternion), iMotion
// ( the stroke's phase, its amplitude, the turn's bend, the paired fins' fold ) and iBefore ( the
// previous x, y, z and phase, for the temporal modes' motion vectors), which the material
// (SwimmerMaterial.ts) poses, turns and places. The buffers keep their capacity for the page's life.
//
// The mesh is drawn in the opaque pass, as everything under the sea is. It casts no shadow in the
// sun's map (a kind that casts is drawn into the swimmers' shadow map by a caster sharing this
// geometry: SeaLife.ts, render/lighting/SwimmerShadows.ts) but receives it, so a fish in a cliff's
// or a reef's shade is shaded as the floor under it is, not lit white against it. It is never culled (its instances move anywhere round the island).

export interface Pose {
	x: number; y: number; z: number; scale: number;
	// the unit quaternion
	qx: number; qy: number; qz: number; qw: number;
	phase: number; amp: number; bend: number; fold: number;
	// the previous position and phase
	px: number; py: number; pz: number; pphase: number;
}

export class Swimmers {

	readonly mesh: THREE.Mesh;
	readonly capacity: number;
	private readonly attrs: Record<'iPose' | 'iTurn' | 'iMotion' | 'iBefore', THREE.InstancedBufferAttribute>;
	private n = 0;

	constructor( name: string, base: THREE.BufferGeometry, material: THREE.MeshStandardNodeMaterial, capacity: number ) {

		this.capacity = capacity;
		const geometry = new THREE.InstancedBufferGeometry();
		geometry.index = base.index;
		// every vertex attribute of the model (position, normal, aData, aRoot: FishGeometry.ts), so the
		// material never reads one the instanced copy left out (it would read zeros, with no error)
		for ( const [ a, b ] of Object.entries( base.attributes ) ) geometry.setAttribute( a, b );
		const attr = () => new THREE.InstancedBufferAttribute( new Float32Array( capacity * 4 ), 4 );
		this.attrs = { iPose: attr(), iTurn: attr(), iMotion: attr(), iBefore: attr() };
		for ( const [ a, b ] of Object.entries( this.attrs ) ) geometry.setAttribute( a, b );
		geometry.instanceCount = 0;
		this.mesh = new THREE.Mesh( geometry, material );
		this.mesh.name = name;
		this.mesh.frustumCulled = false;
		this.mesh.castShadow = false;
		this.mesh.receiveShadow = true;

	}

	/** Starts a frame's writing. */
	begin(): void {

		this.n = 0;

	}

	/** Writes the next instance (past the capacity: left out). */
	push( p: Pose ): void {

		if ( this.n >= this.capacity ) return;
		const i = this.n ++ * 4;
		const pose = this.attrs.iPose.array as Float32Array, turn = this.attrs.iTurn.array as Float32Array;
		const motion = this.attrs.iMotion.array as Float32Array, before = this.attrs.iBefore.array as Float32Array;
		pose[ i ] = p.x; pose[ i + 1 ] = p.y; pose[ i + 2 ] = p.z; pose[ i + 3 ] = p.scale;
		turn[ i ] = p.qx; turn[ i + 1 ] = p.qy; turn[ i + 2 ] = p.qz; turn[ i + 3 ] = p.qw;
		motion[ i ] = p.phase; motion[ i + 1 ] = p.amp; motion[ i + 2 ] = p.bend; motion[ i + 3 ] = p.fold;
		before[ i ] = p.px; before[ i + 1 ] = p.py; before[ i + 2 ] = p.pz; before[ i + 3 ] = p.pphase;

	}

	/** Ends a frame's writing: draws what was written. */
	end(): void {

		( this.mesh.geometry as THREE.InstancedBufferGeometry ).instanceCount = this.n;
		// upload only the instances drawn
		for ( const a of Object.values( this.attrs ) ) {

			a.clearUpdateRanges();
			a.addUpdateRange( 0, this.n * 4 );
			a.needsUpdate = true;

		}

	}

}

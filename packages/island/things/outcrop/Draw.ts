import * as THREE from 'three/webgpu';
import type { ResourcePart } from '../../world/ResourceView.ts';
import { meshGeometry } from '../../world/World.ts';
import { outcropMaterial, type OutcropScene } from './Materials.ts';
import type { OutcropMeshes } from './Mesh.ts';
import { outcropId, stonesGone, type Outcrop } from './Place.ts';

// The outcrops as drawn: one mesh of every stone, each left out once it is gathered.
//
// `show` writes the indices of the stones still standing to the front of the index buffer and draws
// that many. The vertices, the draw, its pipeline, its box and the sun's caster grid (which walks every
// vertex) stay as they were: a mesh a stone, turned off, would leave that grid and the prepass's lists
// out of step with a fresh load's. The mesh stands out of the world's group and of the rain's bake, so
// a stone leaves nothing behind.

/** The outcrops' mesh, and its stones by the resources' ids. */
export interface OutcropView extends ResourcePart {
	mesh: THREE.Mesh;
	/** The stones an outcrop still has, as a geometry of their own over the mesh's vertices, and
	 * their box, the same one while no stone of it goes or comes; null for another id. */
	part( id: string ): { geometry: THREE.BufferGeometry; box: THREE.Box3 } | null;
}

function build( outcrops: readonly Outcrop[], { mesh: m, ranges }: OutcropMeshes, scene: OutcropScene ): OutcropView {

	// (the index buffer is a copy, which `show` writes: the record keeps every stone's)
	const all = m.indices, geo = meshGeometry( { ...m, indices: all.slice() } ), index = geo.index!;
	geo.computeBoundingBox();
	geo.computeBoundingSphere();
	const mesh = new THREE.Mesh( geo, outcropMaterial( scene ) );
	mesh.name = 'outcrops';
	mesh.castShadow = true;
	mesh.receiveShadow = true;
	const ids = new Map( outcrops.map( ( o, n ) => [ outcropId( o ), n ] ) );
	// each outcrop's stones' indices, a run a stone
	let stone = 0;
	const runs = outcrops.map( ( o ) => o.stones.map( () => {

		const from = ranges[ stone * 2 ], length = ranges[ stone * 2 + 1 ];
		stone ++;
		return all.subarray( from, from + length );

	} ) );
	// the stones gone of each outcrop as last shown
	let shown = outcrops.map( () => 0 );
	// each outcrop's parts by the stones gone (a few: kept, as the highlight keeps what it drew of them)
	const parts = outcrops.map( () => new Map<number, { geometry: THREE.BufferGeometry; box: THREE.Box3 }>() );
	return {
		mesh,
		part( id ) {

			const n = ids.get( id );
			if ( n === undefined ) return null;
			const had = parts[ n ].get( shown[ n ] );
			if ( had ) return had;
			const own = runs[ n ].slice( shown[ n ] ).flatMap( ( run ) => [ ...run ] ), box = new THREE.Box3(), at = new THREE.Vector3();
			for ( const v of own ) box.expandByPoint( at.fromArray( m.positions, v * 3 ) );
			const geometry = new THREE.BufferGeometry();
			for ( const [ name, attribute ] of Object.entries( geo.attributes ) ) geometry.setAttribute( name, attribute );
			geometry.setIndex( new THREE.BufferAttribute( new Uint32Array( own ), 1 ) );
			const part = { geometry, box };
			parts[ n ].set( shown[ n ], part );
			return part;

		},
		show( left ) {

			const gone = outcrops.map( ( o ) => stonesGone( o, left[ outcropId( o ) ] ?? Infinity ) );
			if ( gone.every( ( g, n ) => g === shown[ n ] ) ) return false;
			shown = gone;
			let count = 0;
			runs.forEach( ( own, n ) => own.slice( gone[ n ] ).forEach( ( run ) => {

				index.array.set( run, count );
				count += run.length;

			} ) );
			geo.setDrawRange( 0, count );
			index.needsUpdate = true;
			return true;

		},
	};

}

/** What the scene draws the outcrops by: their view, built once, and their material, made anew on an
 * open page once Materials.ts is edited (IslandStages.ts `rebuildThing`). */
export const outcropDrawn = { build, material: outcropMaterial };

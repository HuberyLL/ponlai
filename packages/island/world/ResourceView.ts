import * as THREE from 'three/webgpu';
import { outcropId } from './Resources.ts';
import { stonesGone, type Outcrop } from './Outcrops.ts';
import type { OutcropMeshes } from './OutcropMesh.ts';

// The island's resources drawn at the amounts the game's rules leave of them.
//
// The stone outcrops are drawn so. Their stones (Outcrops.ts) are one mesh, 'outcrops', made in the
// land's job (OutcropMesh.ts: the stones in the roster's order, each with its range of indices). A gathered stone is hidden by
// leaving its range out of the mesh's index buffer: `show` writes the ranges of the stones still
// standing to the front of it, in their order, and draws that many indices. The vertex buffers, the
// draw, its pipeline, its box and the sun's caster grid (which walks every vertex, hidden or not)
// stay as they were, so a hidden stone costs nothing and no object is added, removed or turned off
// (a mesh turned off would leave the sun's caster grid and the prepass's lists out of step with a
// fresh load's). Nothing it drew is left behind: it bakes into nothing (no ground shade under it,
// out of the rain's collision bake), and after `show` the sun's map is drawn again (the caller's
// `changed`, IslandStages.ts). So `show` with an amount draws what a fresh load given that amount
// draws, whatever was shown before.
// `show( left )`: the units left of each resource by its id (Resources.ts), an id not listed full;
// an outcrop at `left` units has lost its first `stonesGone` stones (Resources.ts on the order).
// The plants' ids are taken and ignored: no plant is hidden yet.

/** The island's resources as the game's rules leave them (see the header). */
export interface IslandResources {
	/** Draws each resource at the units `left` of it by its id, an id not listed full. */
	show( left: Readonly<Record<string, number>> ): void;
}

/** The outcrops' mesh and its `show`. */
export interface OutcropView extends IslandResources {
	mesh: THREE.Mesh;
	/** The stones an outcrop still has, as a geometry of their own over the mesh's vertices, and
	 * their box; null for another id. */
	part( id: string ): { geometry: THREE.BufferGeometry; box: THREE.Box3 } | null;
}

/** The outcrops' mesh of `meshes` for `outcrops` (in the order they were meshed), drawn with
 * `material`; `changed` runs after a `show` that changed what stands. */
export function outcropView( outcrops: readonly Outcrop[], meshes: OutcropMeshes, material: THREE.Material, changed: () => void ): OutcropView {

	const m = meshes.mesh, all = m.indices, ranges = meshes.ranges;
	const geo = new THREE.BufferGeometry();
	geo.setAttribute( 'position', new THREE.BufferAttribute( m.positions, 3 ) );
	geo.setAttribute( 'normal', new THREE.BufferAttribute( m.normals, 3 ) );
	geo.setAttribute( 'ao', new THREE.BufferAttribute( m.ao, 1 ) );
	geo.setAttribute( 'tint', new THREE.BufferAttribute( m.tint, 1 ) );
	geo.setAttribute( 'curv', new THREE.BufferAttribute( m.curv, 1 ) );
	// the index buffer `show` writes the standing stones' ranges into (a copy: the record keeps all)
	const index = new THREE.BufferAttribute( all.slice(), 1 );
	geo.setIndex( index );
	geo.computeBoundingBox();
	geo.computeBoundingSphere();
	const mesh = new THREE.Mesh( geo, material );
	mesh.name = 'outcrops';
	mesh.castShadow = true;
	mesh.receiveShadow = true;
	// each outcrop's first stone in the ranges, and its id
	const first: number[] = [], ids = new Map<string, number>();
	outcrops.reduce( ( k, o, n ) => {

		first.push( k );
		ids.set( outcropId( o ), n );
		return k + o.stones.length;

	}, 0 );
	// the stones gone of each outcrop as last shown
	let shown = outcrops.map( () => 0 );
	const view: OutcropView = {
		mesh,
		part( id ) {

			const n = ids.get( id );
			if ( n === undefined ) return null;
			const index: number[] = [], box = new THREE.Box3(), at = new THREE.Vector3();
			for ( let s = shown[ n ]; s < outcrops[ n ].stones.length; s ++ ) {

				const k = first[ n ] + s;
				for ( let i = ranges[ k * 2 ], end = i + ranges[ k * 2 + 1 ]; i < end; i ++ ) {

					index.push( all[ i ] );
					box.expandByPoint( at.fromArray( m.positions, all[ i ] * 3 ) );

				}

			}
			const geometry = new THREE.BufferGeometry();
			for ( const [ name, attribute ] of Object.entries( geo.attributes ) ) geometry.setAttribute( name, attribute );
			geometry.setIndex( new THREE.BufferAttribute( new Uint32Array( index ), 1 ) );
			return { geometry, box };

		},
		show( left ) {

			const gone = outcrops.map( () => 0 );
			for ( const id in left ) {

				const n = ids.get( id );
				if ( n !== undefined ) gone[ n ] = stonesGone( outcrops[ n ], left[ id ] );

			}
			if ( gone.every( ( g, n ) => g === shown[ n ] ) ) return;
			shown = gone;
			const array = index.array as Uint32Array;
			let count = 0;
			outcrops.forEach( ( o, n ) => {

				for ( let s = gone[ n ]; s < o.stones.length; s ++ ) {

					const k = first[ n ] + s, from = ranges[ k * 2 ], length = ranges[ k * 2 + 1 ];
					array.set( all.subarray( from, from + length ), count );
					count += length;

				}

			} );
			geo.setDrawRange( 0, count );
			index.needsUpdate = true;
			changed();

		},
	};
	return view;

}

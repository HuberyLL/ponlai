import * as THREE from 'three/webgpu';
import { declareSceneEvents, type PlantInstances } from '../../render/index.ts';
import { GROVES } from './BambooGroves.ts';
import { culmClump, outcropId, resourceId } from './Resources.ts';
import { stonesGone, type Outcrop } from './Outcrops.ts';
import type { OutcropMeshes } from './OutcropMesh.ts';

// The island's resources drawn at the amounts the game's rules leave of them.
//
// `show( left, size )` draws every resource of the roster (Resources.ts) at an amount: `left`, the
// units left of each by its id, an id not listed full; `size`, a tree's or a shrub's size while it
// grows back (0 to 1 of its grown size, an id not listed grown), which the rules step a few times
// as it grows. What it draws is a function of the two alone, whatever was shown before, so a page
// shown some amounts and then others draws what a fresh load given those amounts draws (the
// `amounts` URL option, IslandStages.ts). After a `show` that changed what stands, the sun's map and
// the rain's collision map (which the haze's cover reads) are drawn again and the haze's shadow
// history dropped (the caller's `changed`, IslandStages.ts), and
// a scene event says the scene changed (`resources`: the temporal modes' history follows it, as it
// follows anything moving, and a paused page's rest starts again).
//
// The stone outcrops (`outcropView`). Their stones (Outcrops.ts) are one mesh, 'outcrops', made in
// the land's job (OutcropMesh.ts: the stones in the roster's order, each with its range of
// indices). A gathered stone is hidden by leaving its range out of the mesh's index buffer: `show`
// writes the ranges of the stones still standing to the front of it, in their order, and draws that
// many indices. The vertex buffers, the draw, its pipeline, its box and the sun's caster grid (which
// walks every vertex, hidden or not) stay as they were, so a hidden stone costs nothing and no
// object is added, removed or turned off (a mesh turned off would leave the sun's caster grid and
// the prepass's lists out of step with a fresh load's). Nothing it drew is left behind: it bakes
// into nothing (no ground shade under it, out of the rain's collision bake). An outcrop at `left`
// units has lost its first `stonesGone` stones (Resources.ts on the order).
//
// The plants (`plantView`): the pines, the things people may take (things/Placed.ts `resource`), the
// shrubs and the bamboo's culms, each kind's
// instances (render's vegetation/PlantInstances.ts) sized in place (`resize`: 0 hides a plant), so
// their draws, the culls and the levels, the sun's map and the highlight's copies
// (ResourceHighlight.ts) follow. A plant finds its resource by its foot (Resources.ts): a tree or a
// shrub stands at `size` while its `left` is above 0 and is hidden at 0; a clump at `left` culms
// keeps its first `left` in the roster's order (its culms' cells row by row) and hides the rest, so
// the culms go from the last. A cut plant leaves nothing behind. What was baked from the plants as
// they were placed stays: the bamboo's ambient light and grove floor, the meadow's thinning under
// the groves, the seabirds' crowns
// (life/birds/BirdAir.ts: no bird perches on a crown, and every perch keeps clear of every crown
// placed, so none lies under a tree that grows back).

/** The scene event a `show` that changed what stands raises (render's post/SceneEvents.ts). */
const resourceEvent = declareSceneEvents( { 'resources': false } );

/** The island's resources as the game's rules leave them (see the header). */
export interface IslandResources {
	/** Draws each resource at the units `left` of it by its id, an id not listed full, and each tree
	 * and shrub at its `size` (0 to 1) by its id, an id not listed grown. */
	show( left: Readonly<Record<string, number>>, size?: Readonly<Record<string, number>> ): void;
}

/** A part of the island's resources: `show` true when it changed what stands. */
interface ResourcePart {
	show( left: Readonly<Record<string, number>>, size: Readonly<Record<string, number>> ): boolean;
}

/** The outcrops' mesh and its `show`. */
export interface OutcropView extends ResourcePart {
	mesh: THREE.Mesh;
	/** The stones an outcrop still has, as a geometry of their own over the mesh's vertices, and
	 * their box, the same one while no stone of it goes or comes; null for another id. */
	part( id: string ): { geometry: THREE.BufferGeometry; box: THREE.Box3 } | null;
}

/** The island's resources and the outcrops' parts the highlight draws (ResourceHighlight.ts). */
export interface ResourceView extends IslandResources {
	outcrops: OutcropView;
}

/** The island's resources: the outcrops and the plants, shown together; `changed` runs after a
 * `show` that changed what stands (see the header). */
export function resourceView( outcrops: OutcropView, plants: ResourcePart, changed: () => void ): ResourceView {

	return {
		outcrops,
		show( left, size = {} ) {

			// (both shown: each part keeps its own state)
			const stones = outcrops.show( left, size ), standing = plants.show( left, size );
			if ( ! stones && ! standing ) return;
			changed();
			resourceEvent( 'resources' );

		},
	};

}

/** The outcrops' mesh of `meshes` for `outcrops` (in the order they were meshed), drawn with
 * `material`. */
export function outcropView( outcrops: readonly Outcrop[], meshes: OutcropMeshes, material: THREE.Material ): OutcropView {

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
	// each outcrop's parts by the stones gone (a few: kept, as the highlight keeps what it drew of them)
	const parts = outcrops.map( () => new Map<number, { geometry: THREE.BufferGeometry; box: THREE.Box3 }>() );
	const view: OutcropView = {
		mesh,
		part( id ) {

			const n = ids.get( id );
			if ( n === undefined ) return null;
			const had = parts[ n ].get( shown[ n ] );
			if ( had ) return had;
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
			const part = { geometry, box };
			parts[ n ].set( shown[ n ], part );
			return part;

		},
		show( left ) {

			const gone = outcrops.map( () => 0 );
			for ( const id in left ) {

				const n = ids.get( id );
				if ( n !== undefined ) gone[ n ] = stonesGone( outcrops[ n ], left[ id ] );

			}
			if ( gone.every( ( g, n ) => g === shown[ n ] ) ) return false;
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
			return true;

		},
	};
	return view;

}

/** A kind of plant the rules count: the roster's kind and its instances. */
export interface PlantResources { kind: string; plants: PlantInstances }

/** The plants of `kinds` shown at the amounts (see the header). */
export function plantView( kinds: readonly PlantResources[] ): ResourcePart {

	// each kind's resources: an id and its plants' places in the kind's list, a clump's culms in the
	// roster's order (its culms' cells row by row: Resources.ts)
	const groups = kinds.map( ( { kind, plants } ) => {

		const byId = new Map<string, number[]>();
		plants.plants.forEach( ( p, i ) => {

			const id = kind === 'bamboo' ? culmClump( p.x, p.z ) : resourceId( kind, p.x, p.z );
			let members = byId.get( id );
			if ( ! members ) byId.set( id, members = [] );
			members.push( i );

		} );
		if ( kind === 'bamboo' ) {

			// (the culms' lattice cell of a coordinate: Resources.ts's own)
			const culmCell = ( v: number ) => Math.floor( v / GROVES.cell );
			for ( const members of byId.values() ) members.sort( ( a, b ) => {

				const p = plants.plants[ a ], q = plants.plants[ b ];
				return culmCell( p.z ) - culmCell( q.z ) || culmCell( p.x ) - culmCell( q.x );

			} );

		}
		return { kind, plants, ids: [ ...byId ] };

	} );
	const sizes: [ number, number ][] = [];
	return {
		show( left, size ) {

			let changed = false;
			for ( const { kind, plants, ids } of groups ) {

				sizes.length = 0;
				for ( const [ id, members ] of ids ) {

					const units = left[ id ];
					if ( kind === 'bamboo' ) {

						// the first `left` culms stand, the rest are cut
						const standing = units === undefined ? members.length : Math.max( 0, Math.floor( units ) );
						members.forEach( ( i, k ) => sizes.push( [ i, k < standing ? 1 : 0 ] ) );

					} else {

						const grown = size[ id ] ?? 1;
						for ( const i of members ) sizes.push( [ i, units !== undefined && units <= 0 ? 0 : grown ] );

					}

				}
				if ( plants.resize( sizes ) ) changed = true;

			}
			return changed;

		},
	};

}

/** The amounts the `amounts` option names (`<id>=<left>[@<size>]`, `;` between them:
 * `pine:212,87=0;bamboo:40,12=3;pine:200,90=1@0.5`), as `show` takes them. */
export function readAmounts( text: string ): [ Record<string, number>, Record<string, number> ] {

	const left: Record<string, number> = {}, size: Record<string, number> = {};
	for ( const entry of text.split( ';' ).filter( ( e ) => e.trim() !== '' ) ) {

		const m = /^\s*([a-z]+:-?\d+,-?\d+)=(\d+(?:\.\d+)?)(?:@(\d+(?:\.\d+)?))?\s*$/.exec( entry );
		if ( ! m ) throw new RangeError( `amounts: '${ entry }' is not <id>=<left>[@<size>]` );
		left[ m[ 1 ] ] = Number( m[ 2 ] );
		if ( m[ 3 ] !== undefined ) size[ m[ 1 ] ] = Number( m[ 3 ] );

	}
	return [ left, size ];

}

import * as THREE from 'three/webgpu';
import { highlight, type PlantInstances } from '../../render/index.ts';
import type { IslandParts } from '../IslandStages.ts';
import { culmClump, resourceId, type Resource } from './Resources.ts';

// What the highlight draws for a resource of the island: its plants, or an outcrop's stones.
//
// What the highlight (render's post/Highlight.ts) draws for a resource of the roster
// (Resources.ts): the plants whose feet name it that still stand (a bamboo clump's culms together),
// at their sizes (ResourceView.ts), or the stones an outcrop still has. `box` holds them in the
// world, sway included.

export interface Copies {
	meshes: THREE.Mesh[];
	box: THREE.Box3;
}

type Parts = Pick<IslandParts, 'bamboo' | 'pines' | 'palms' | 'shrubs' | 'resources'>;

/** The places in a kind's list of the plants that make a resource and stand. */
function placesOf( kind: PlantInstances, resource: Resource ): number[] {

	const out: number[] = [];
	const id = resource.kind === 'bamboo' ? culmClump : ( x: number, z: number ) => resourceId( resource.kind, x, z );
	kind.plants.forEach( ( p, i ) => {

		if ( Math.abs( p.x - resource.x ) < 6 && Math.abs( p.z - resource.z ) < 6 && id( p.x, p.z ) === resource.id && kind.size( i ) > 0 ) out.push( i );

	} );
	return out;

}

const kindOf = ( parts: Parts, kind: string ): PlantInstances | null =>
	kind === 'bamboo' ? parts.bamboo.plants : kind === 'pine' ? parts.pines.plants : kind === 'palm' ? parts.palms.plants : kind === 'shrub' ? parts.shrubs.plants : null;

/** The world box of a resource as it stands. */
export function resourceBox( parts: Parts, resource: Resource ): THREE.Box3 {

	const kind = kindOf( parts, resource.kind ), box = new THREE.Box3();
	if ( ! kind ) return parts.resources.outcrops.part( resource.id )?.box ?? box;
	for ( const i of placesOf( kind, resource ) ) {

		const p = kind.standing( i )!, reach = p.reach + p.width;
		const out = Math.sin( p.lean ) * p.height + p.bow;
		const x = p.x + Math.cos( p.yaw ) * out, z = p.z + Math.sin( p.yaw ) * out;
		box.expandByPoint( new THREE.Vector3( Math.min( p.x, x ) - reach, p.y, Math.min( p.z, z ) - reach ) );
		box.expandByPoint( new THREE.Vector3( Math.max( p.x, x ) + reach, p.y + p.height * 1.04 + reach * 0.4, Math.max( p.z, z ) + reach ) );

	}
	return box;

}

/** The copies the highlight draws of a resource, and its box; null when nothing of it stands. */
export function resourceCopies( parts: Parts, resource: Resource ): Copies | null {

	const kind = kindOf( parts, resource.kind );
	if ( kind ) {

		const places = placesOf( kind, resource );
		return places.length > 0 ? { meshes: highlight.plants( kind, places ), box: resourceBox( parts, resource ) } : null;

	}
	const { outcrops } = parts.resources, part = outcrops.part( resource.id );
	return part ? { meshes: [ highlight.copy( outcrops.mesh, part.geometry ) ], box: part.box } : null;

}

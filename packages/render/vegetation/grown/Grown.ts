// A grown plant: every kind's numbers go through `growPlant`, and the same seed always gives the
// same plant.
//
// The ways of growing (`habit`) are a clump from the ground, one stem with rings of leaves, a
// branched tree, great roots, what hangs or climbs, and a patch of small things over the ground (a
// sward, herbs, moss, fallen leaves). They are put together from the same parts: lines (Axis.ts), stems, blades,
// shoots and rings.
import { mulberry32 } from '../../util/noise.ts';
import { GOLDEN, type Vec, gauss, mix, vary } from './Axis.ts';
import { GrownMesh, PLACE } from './GrownMesh.ts';
import { type Patch, growPatch } from './Patch.ts';
import { type Ring, type Span, addRing } from './Ring.ts';
import { type Rooted, growRoots } from './Roots.ts';
import type { Surface } from './Surface.ts';
import { type Branched, growTree } from './Tree.ts';
import { type Trunk, growTrunk } from './Trunk.ts';
import { type Hanging, growHanging } from './Vine.ts';

/** What stands on the ground: rings of leaves on one or several crowns. */
export interface Clump {
	habit: 'clump';
	rings: Ring[];
	/** how many crowns, and how far apart their feet are, metres */
	crowns: Span;
	spread: number;
	/** the size of one crown against the next */
	vary?: number;
}

export type PlantNumbers = {
	name: string;
	surfaces: Record<string, Surface>;
	/** it sits on a trunk or a rock and hangs down past its foot. Without this it stands on the ground, and what reaches the ground lies on it */
	perched?: boolean;
} & ( Clump | Trunk | Branched | Rooted | Hanging | Patch );

export interface GrownPlant {
	name: string;
	mesh: GrownMesh;
	surfaces: Record<string, Surface>;
	/** metres: its top over the ground, and the radius of the ground under it */
	height: number;
	footprint: number;
}

function growClump( mesh: GrownMesh, plant: Clump, seed: number ): void {

	const rng = mulberry32( seed ), count = Math.round( mix( plant.crowns[ 0 ], plant.crowns[ 1 ], rng() ) ), spin = rng() * 6.283;
	for ( let i = 0; i < count; i ++ ) {

		const a = spin + i * GOLDEN, r = plant.spread * Math.sqrt( i / Math.max( count, 1 ) ) * vary( rng, 0.3 ), out = 0.25 * r / ( plant.spread + 0.05 );
		const at: Vec = [ r * Math.cos( a ), 0, r * Math.sin( a ) ], up: Vec = [ gauss( rng ) * 0.08 + out * Math.cos( a ), 1, gauss( rng ) * 0.08 + out * Math.sin( a ) ], scale = vary( rng, plant.vary ?? 0.15 );
		plant.rings.forEach( ( ring, k ) => addRing( mesh, ring, at, up, scale, 0, ( Math.imul( seed + 17 * i, 0x9E3779B1 ) ^ Math.imul( k + 1, 0x85EBCA6B ) ) >>> 0 ) );

	}

}

export function growPlant( numbers: PlantNumbers, seed: number ): GrownPlant {

	const mesh = new GrownMesh(), { placed } = mesh.repeats;
	// (a bank or a cushion is no level ground)
	if ( ! numbers.perched && ! ( numbers.habit === 'patch' && ( numbers.slope || numbers.mound ) ) ) mesh.ground = 0;
	switch ( numbers.habit ) {

		case 'clump': growClump( mesh, numbers, seed ); break;
		case 'trunk': growTrunk( mesh, numbers, seed ); break;
		case 'branched': growTree( mesh, numbers, seed ); break;
		case 'roots': numbers.roots.forEach( ( q, k ) => growRoots( mesh, q, ( h ) => ( { p: [ 0, h, 0 ], r: 0.05 } ), ( Math.imul( seed, 0x9E3779B1 ) ^ Math.imul( k + 1, 0xC2B2AE35 ) ) >>> 0 ) ); break;
		case 'hanging': growHanging( mesh, numbers, seed ); break;
		case 'patch': growPatch( mesh, numbers, seed ); break;

	}
	let height = 0, footprint = 0;
	const reach = ( x: number, y: number, z: number ) => {

		height = Math.max( height, y );
		footprint = Math.max( footprint, Math.hypot( x, z ) );

	};
	for ( const s of mesh.surfaces.values() ) for ( let i = 0; i < s.position.length; i += 3 ) reach( s.position.get( i ), s.position.get( i + 1 ), s.position.get( i + 2 ) );
	for ( let i = 0; i < placed.length; i += PLACE ) reach( placed.get( i ), placed.get( i + 1 ), placed.get( i + 2 ) );
	return { name: numbers.name, mesh, surfaces: numbers.surfaces, height, footprint };

}

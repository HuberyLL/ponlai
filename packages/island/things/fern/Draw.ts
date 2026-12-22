/*!
 * Adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater),
 * src/world/vegetation/PlantGeometry.js (buildFern).
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import * as THREE from 'three/webgpu';
import { PLANT_PART, PlantInstances, type PlantDraw, type PlantInstance, type Shared, BRANCH_ATTRIBUTES, CanopyBuilder, addFrond, branchValues, frondRachis, smooth, sprayValues, type FrondOptions } from '../../../render/index.ts';
import { mulberry32 } from '../../../render/data.ts';
import type { DrawnThing } from '../Drawn.ts';
import type { ThingSite } from '../Placed.ts';
import { fernMaterial } from './Materials.ts';
import { fern } from './Place.ts';
import { understoryShare } from '../../world/Understory.ts';

// The fern, built from tidewater's fern (its code, adapted).
//
// The form (`fernRecord`) is built as tidewater's (things/Drawn.ts): a fountain of arching fronds from
// one crown at the ground (vegetation/Frond.ts `addFrond`), each one cell across each wing, turned on
// from the last by the golden angle, the later ones longer, lower and arching over further. The pinnae
// are cut out in the shader (Materials.ts).
//
// The wind (Deform.ts): no main bend (a fern has no stem to sway); each frond bends about its crown as
// a branch, its outer half again as a spray, so a frond curls as it bends; each pinna flutters by its
// share across the wing (tidewater's flutter weight).
//
// One level at every distance, as a fern is small and set close: past the point where a pinna is a few
// render pixels wide (vegetation/Lod.ts LEVEL_SWITCH) the ferns thin and the rest widen (Lod.ts THIN),
// and the pinnae turn solid in the cut.

/** `seeds`: tidewater's fern is the first. `pinna` is a pinna's width at scale 1 (m: a frond of about a
 * metre holds 26 pinnae a side). */
export const FERN = {
	seeds: [ 3, 4, 5 ] as const,
	pinna: 0.04,
	wind: {
		// the yields of a frond on its crown and of its outer half on the frond
		frond: 0.5, outer: 0.6,
		// a pinna's flutter in a gust's core at the wing's edge (m: Deform.ts leafFlutter's A_l)
		flutter: 0.03,
	},
};

/** tidewater's part id of a fern's frond (PlantGeometry.js PART.FERN), the record's `mat` x. */
const FERN_PART = 2;

const INTERLEAVE = [ ...Object.keys( BRANCH_ATTRIBUTES ), 'frond' ];
const LAYOUT = { leafSway: 4, [ PLANT_PART ]: 2, ...BRANCH_ATTRIBUTES, frond: 2 };

type Limbs = ReturnType<typeof branchValues>;

function vertexValues( veg: readonly number[], mat: readonly number[], frond: Limbs, outer: Limbs ): Record<string, readonly number[]> {

	return {
		[ PLANT_PART ]: [ 0, 0 ],
		leafSway: [ 0, FERN.wind.flutter * veg[ 2 ], veg[ 3 ], 0 ],
		...( veg[ 1 ] >= 0.5 ? outer : frond ),
		frond: [ mat[ 2 ], mat[ 3 ] ],
	};

}

/** tidewater's buildFern( seed ). */
export function fernRecord( seed: number ): CanopyBuilder {

	const rand = mulberry32( seed );
	const b = new CanopyBuilder();
	let frond = branchValues(), outer = frond;
	b.values = ( _p, veg, mat ) => vertexValues( veg, mat, frond, outer );
	const n = 9;
	for ( let i = 0; i < n; i ++ ) {

		const a = i / ( n - 1 );
		const az = i * 2.39996 + rand() * 0.5;
		const Lf = ( 0.75 + 0.5 * a ) * ( 0.85 + 0.3 * rand() );
		const o: FrondOptions = {
			origin: new THREE.Vector3( 0, 0.05, 0 ), azimuth: az,
			elevation: 1.3 - 0.55 * a + ( rand() - 0.5 ) * 0.2, bend: 1.3 + 0.8 * a, twist: ( rand() - 0.5 ) * 0.5, length: Lf,
			segs: 4, cross: 1, bendPow: 1.2,
			leafLen: ( s ) => 0.2 * Lf * ( smooth( 0.02, 0.2, s ) * ( 1 - 0.8 * smooth( 0.35, 1, s ) ) ),
			leafAngle: () => 1.35,
			droop: ( s ) => 0.12 + 0.2 * s,
			curl: 0.08, part: FERN_PART, age: 0, seed: rand(), phase: rand(), minWidth: 0.012, flutter: 0.6,
		};
		const rachis = frondRachis( o ), segs = rachis.length - 1;
		frond = branchValues( rachis[ 0 ], rachis[ segs ], FERN.wind.frond );
		outer = sprayValues( frond, rachis[ segs / 2 ], rachis[ segs ], FERN.wind.outer );
		addFrond( b, o );

	}
	return b;

}

/** How far a record reaches out from its foot and up (m, at scale 1). */
function extent( b: CanopyBuilder ): { reach: number; height: number } {

	let reach = 0, height = 0;
	for ( let i = 0; i < b.count; i ++ ) {

		reach = Math.max( reach, Math.hypot( b.pos[ i * 3 ], b.pos[ i * 3 + 2 ] ) );
		height = Math.max( height, b.pos[ i * 3 + 1 ] );

	}
	return { reach, height };

}

class Fern {

	readonly plants: PlantInstances;
	readonly root: THREE.Group;

	constructor( sites: readonly ThingSite[], shared: Shared ) {

		const records = FERN.seeds.map( ( seed ) => fernRecord( seed ) );
		const extents = records.map( extent );
		const draws: PlantDraw[] = records.map( ( record, k ) => ( {
			part: 0, prototype: k, level: 0, fade: 0, band: [ 0, Infinity ],
			geometry: record.geometry( `fern ${ k }`, () => true, LAYOUT, INTERLEAVE ),
		} ) );
		const plants = sites.map( ( site ): PlantInstance => ( {
			prototype: site.prototype, x: site.x, y: site.y, z: site.z, yaw: site.yaw,
			height: extents[ site.prototype ].height * site.scale, scale: site.scale, girth: site.scale, limb: site.scale,
			lean: 0, bow: 0, load: 0,
			width: FERN.pinna * site.scale, reach: extents[ site.prototype ].reach * site.scale,
			look: [ 0, 0, 0, site.tint ],
		} ) );
		let material: THREE.Material | null = null;
		this.plants = new PlantInstances( { name: 'Fern', parts: [ 'fern' ], draws, plants, thin: true, share: understoryShare, material: ( _draw, instances ) => material ??= fernMaterial( shared, instances ) } );
		[ this.root ] = this.plants.roots;
		for ( const mesh of this.root.children ) mesh.renderOrder = - 1;

	}

}

export const fernDrawn: DrawnThing = {
	placed: fern,
	build( sites, { shared } ) {

		const { plants, root } = new Fern( sites, shared );
		return { plants, kinds: [ { name: 'fern', root, prepass: true, shadowFilter: 'vegetation', sunCaster: true, rainBake: true, cost: 'understoryDensity', testMode: 'stateless' } ] };

	},
};

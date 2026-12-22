/*!
 * Adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater),
 * src/world/vegetation/PlantGeometry.js (buildBanana).
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import * as THREE from 'three/webgpu';
import { PLANT_PART, PlantInstances, levelDraws, type PlantDraw, type PlantInstance, type Shared, BRANCH_ATTRIBUTES, CanopyBuilder, addFrond, addTube, branchValues, frondRachis, sprayValues } from '../../../render/index.ts';
import { mulberry32 } from '../../../render/data.ts';
import type { DrawnThing } from '../Drawn.ts';
import type { ThingSite } from '../Placed.ts';
import { bananaMaterial } from './Materials.ts';
import { banana } from './Place.ts';

// The banana, built from tidewater's banana plant (its code, adapted).
//
// A clump of banana plants: a main pseudostem, a second one and two young suckers, each crowned
// with broad leaves that stand up young and arch out and droop with age, the oldest hanging dead
// against the stem.
//
// The form (`bananaRecord`), as tidewater's banana builds it, value for value
// (tools/island/verify-plant-shapes.mjs compares the two): four pseudostems (2.1 to 2.6, 1.3 to
// 1.7, 0.55 to 0.8 and 0.35 to 0.55 m tall), the side ones set 0.28 to 0.32 m out from the clump's
// middle and leaning away from it, each a tapering tube (vegetation/Frond.ts `addTube`, six sides,
// four on a sucker) crowned by its leaves (eight and three dead, six and one, three, three): each a
// frond (Frond.ts `addFrond`) one cell across each half of the blade, turned on from the last by the
// golden angle with a little jitter, 1.9 to 2.7 m long times its stem's height over 2.4 m (1.7 to
// 2.9 m on the main stem), the later ones lower and arching over further. One stream, seeded by the prototype's
// seed (BANANA.seeds), draws all of it in tidewater's order. The blade's tears and ragged edge are
// cut in the shader (Materials.ts).
// What the banana carries beyond tidewater's record, per vertex (`vertexValues`): where it hangs
// (`plantPart`: its share of the clump's height, on the tube, as nothing in the clump leans of its
// own), its sway (`leafSway`), its leaf's limbs (TreeMesh.ts BRANCH_ATTRIBUTES) and the leaf's
// own values for its colour and its cut (`blade`: its age and seed).
// The wind, in four layers (Deform.ts): the whole clump bends from its foot as one plant, its
// load a starting value (BANANA.wind.load: no stiffness of a pseudostem is published that would
// give it); each leaf bends about its foot as a branch (`branchBend`, from its foot to its tip),
// its outer half again as a spray (`sprayBend`, from its middle to its tip); the blade flutters on
// its leaf's phase, by its share across the half blade (tidewater's flutter weight), so the torn
// strips at its edge move most. The yields, the flutter and the load are starting values, to be
// set on the plant bed.
// Each prototype has a far level (`FAR`: every tube four-sided, every leaf three rows long),
// switched by a leaf's width (vegetation/Lod.ts LEVEL_SWITCH: past the island's views at this
// size).
// Drawn as instances (vegetation/PlantInstances.ts), one vegetation kind with the vegetation's
// shadow filter and prepass, the pseudostems and the leaves in one draw (as tidewater draws them),
// at the island's banana clumps and the plant bed's (Place.ts).

/** The banana: its prototypes' seeds (tidewater's two), a leaf's width for its level switch (m, at
 * scale 1), the wind's starting values. */
export const BANANA = {
	seeds: [ 9, 23 ] as const,
	leaf: 0.3,
	wind: {
		// the yields ( 1 - stiffness ) of a leaf on its stem and of its outer half on the leaf
		// (Deform.ts branchBend, sprayBend)
		leaf: 0.35, outer: 0.5,
		// the blade's flutter in a gust's core at its edge (m: Deform.ts leafFlutter's A_l)
		flutter: 0.05,
		// the clump's main bend's load in fair's mean wind (Deform.ts mainBend's lambda_0): its top
		// leans about 3 degrees there
		load: 0.15,
	},
};

/** tidewater's part id of a banana's stems and leaves (PlantGeometry.js PART.BANANA), the record's
 * `mat` x. */
const BANANA_PART = 3;

/** A level's tubes and leaves: every tube's sides and every leaf's rows (null: tidewater's own). */
interface Level { radial: number | null; segs: number | null }
export const NEAR: Level = { radial: null, segs: null };
const FAR: Level = { radial: 4, segs: 3 };

// the banana's layout beside the record's normal and uv: the limbs and the leaf's values in one
// interleaved buffer (WebGPU binds at most eight vertex buffers to a pipeline)
const INTERLEAVE = [ ...Object.keys( BRANCH_ATTRIBUTES ), 'blade' ];
const LAYOUT = { leafSway: 4, [ PLANT_PART ]: 2, ...BRANCH_ATTRIBUTES, blade: 2 };

type Limbs = ReturnType<typeof branchValues>;
const NONE = branchValues();

/** The banana's own attributes at a point of the record (`CanopyBuilder.values`): see the header.
 * Its share of the clump's height is set once the clump is built (`bananaRecord`). */
function vertexValues( veg: readonly number[], mat: readonly number[], leaf: Limbs, outer: Limbs, split: number ): Record<string, readonly number[]> {

	return {
		[ PLANT_PART ]: [ 0, 1 ],
		leafSway: [ 0, BANANA.wind.flutter * veg[ 2 ], veg[ 3 ], 0 ],
		...( veg[ 1 ] >= split ? outer : leaf ),
		blade: [ mat[ 1 ], mat[ 3 ] ],
	};

}

/** The point at share `f` along a polyline of equal steps. */
function along( pts: readonly THREE.Vector3[], f: number ): THREE.Vector3 {

	const x = f * ( pts.length - 1 ), i = Math.min( pts.length - 2, Math.floor( x ) );
	return pts[ i ].clone().lerp( pts[ i + 1 ], x - i );

}

/** The banana of `seed`'s record at `level`: at NEAR tidewater's buildBanana( seed ), value for
 * value, with the kind's attributes beside it; and its height (m: the near level's). */
export function bananaRecord( seed: number, level: Level = NEAR ): { record: CanopyBuilder; height: number } {

	const rand = mulberry32( seed );
	const b = new CanopyBuilder();
	let leaf = NONE, outer = NONE, split = Infinity;
	b.values = ( _p, veg, mat ) => vertexValues( veg, mat, leaf, outer, split );
	const stems = [
		{ h: 2.1 + rand() * 0.5, r: 0.12, leaves: 8, dead: 3, off: 0, sucker: false },
		{ h: 1.3 + rand() * 0.4, r: 0.085, leaves: 6, dead: 1, off: 0.32, sucker: false },
		{ h: 0.55 + rand() * 0.25, r: 0.05, leaves: 3, dead: 0, off: 0.3, sucker: true },
		{ h: 0.35 + rand() * 0.2, r: 0.04, leaves: 3, dead: 0, off: 0.28, sucker: true },
	];
	let az0 = rand() * Math.PI * 2;
	for ( const st of stems ) {

		az0 += 2.1 + rand() * 0.8;
		const base = new THREE.Vector3( Math.cos( az0 ) * st.off, 0, Math.sin( az0 ) * st.off );
		// a little lean (away from the clump's middle for the side stems)
		const leanA = st.off > 0 ? az0 : rand() * Math.PI * 2;
		const lean = new THREE.Vector3( Math.cos( leanA ), 0, Math.sin( leanA ) ).multiplyScalar( ( st.off > 0 ? 0.1 : 0.04 ) + rand() * 0.05 );
		const pts: THREE.Vector3[] = [];
		for ( let k = 0; k <= 3; k ++ ) {

			const f = k / 3;
			pts.push( base.clone().add( new THREE.Vector3( 0, st.h * f, 0 ) ).addScaledVector( lean, st.h * f * f ) );

		}
		const top = pts[ 3 ];
		const sTop = Math.min( 0.55, 0.2 + st.h * 0.15 );
		const sd = rand();
		leaf = outer = NONE;
		split = Infinity;
		addTube( b, pts, { radius: ( f ) => st.r * ( 1 - 0.35 * f ) * ( 1 + 0.25 * Math.exp( - f * 7 ) ), radial: level.radial ?? ( st.sucker ? 4 : 6 ), part: BANANA_PART, age: 0, seed: sd, phase: rand(), s0: 0, s1: sTop } );
		const n = st.leaves + st.dead;
		for ( let i = 0; i < n; i ++ ) {

			const dead = i >= st.leaves;
			const a = i / Math.max( 1, st.leaves - 1 );
			const az = i * 2.39996 + rand() * 0.6;
			const dirH = new THREE.Vector3( Math.cos( az ), 0, Math.sin( az ) );
			const scale = st.sucker ? 0.35 + rand() * 0.15 : st.h / 2.4;
			const Lf = ( 1.9 + 0.8 * rand() ) * scale * ( dead ? 0.85 : 1 );
			const W = ( st.sucker ? 0.14 : 0.3 + 0.08 * rand() ) * ( st.sucker ? 1 : Math.max( 0.6, scale ) );
			const origin = top.clone().add( new THREE.Vector3( dirH.x * st.r * 0.5, - ( dead ? 0.15 + rand() * 0.35 : a * 0.2 ) * st.h, dirH.z * st.r * 0.5 ) );
			// young leaves stand up, mature ones arch out and droop; dead ones hang down the stem
			const elevation = dead ? - 0.9 - rand() * 0.5 : ( st.sucker ? 1.25 : 1.2 - 0.85 * a ) + ( rand() - 0.5 ) * 0.25;
			const bend = dead ? 0.35 : ( st.sucker ? 0.5 : 1.0 + 1.3 * a + rand() * 0.4 );
			const o = {
				origin, azimuth: az, elevation, bend, twist: ( rand() - 0.5 ) * 0.5, length: Lf,
				segs: level.segs ?? ( dead ? 3 : ( st.sucker ? 3 : 5 ) ), cross: 1, bendPow: 1.6, roll: ( rand() - 0.5 ) * 0.8,
				leafLen: ( s: number ) => W * Math.pow( Math.max( 0, Math.sin( Math.PI * Math.min( 1, Math.max( 0, ( s - 0.1 ) / 0.9 ) ) ) ), 0.5 ) * ( dead ? 0.6 : 1 ),
				leafAngle: () => 1.45,
				droop: ( s: number ) => ( dead ? 0.9 : 0.2 + 0.45 * s + 0.2 * a ),
				curl: dead ? 0.5 : 0.15, part: BANANA_PART, age: dead ? 0.92 + rand() * 0.06 : a * 0.45 + rand() * 0.15, seed: rand(), phase: rand(),
				minWidth: 0.03, flutter: dead ? 0.3 : 0.8, sBase: sTop,
			};
			// the leaf bends from its foot; its outer half from its middle
			const rachis = frondRachis( o );
			leaf = branchValues( rachis[ 0 ], rachis[ rachis.length - 1 ], BANANA.wind.leaf );
			outer = sprayValues( leaf, along( rachis, 0.5 ), rachis[ rachis.length - 1 ], BANANA.wind.outer );
			split = sTop + ( 1 - sTop ) * 0.5;
			addFrond( b, o );

		}

	}
	// each vertex's share of the clump's height: the clump bends as one plant from its foot, both
	// levels by the near level's height, so they bend alike across the switch
	let height = 0;
	if ( level === NEAR ) for ( let i = 0; i < b.count; i ++ ) height = Math.max( height, b.pos[ i * 3 + 1 ] );
	else height = bananaRecord( seed, NEAR ).height;
	const part = b.extra.get( PLANT_PART )!, sway = b.extra.get( 'leafSway' )!;
	for ( let i = 0; i < b.count; i ++ ) {

		const eta = Math.min( 1, Math.max( 0, b.pos[ i * 3 + 1 ] / height ) );
		part[ i * 2 ] = eta;
		sway[ i * 4 ] = eta * eta;
		sway[ i * 4 + 3 ] = eta;

	}
	return { record: b, height };

}

/** How far a record reaches out from its foot (m, at scale 1). */
function reach( b: CanopyBuilder ): number {

	let r = 0;
	for ( let i = 0; i < b.count; i ++ ) r = Math.max( r, Math.hypot( b.pos[ i * 3 ], b.pos[ i * 3 + 2 ] ) );
	return r;

}

/** The banana clumps at `sites`: their prototypes' draws under `root`, near and far. */
class Banana {

	readonly plants: PlantInstances;
	readonly root: THREE.Group;

	constructor( sites: readonly ThingSite[], shared: Shared ) {

		const near = BANANA.seeds.map( ( seed ) => bananaRecord( seed, NEAR ) );
		const far = BANANA.seeds.map( ( seed ) => bananaRecord( seed, FAR ) );
		const draws: PlantDraw[] = near.flatMap( ( n, k ) => levelDraws( 0, k, n.record.geometry( `banana ${ k } near`, () => true, LAYOUT, INTERLEAVE ), far[ k ].record.geometry( `banana ${ k } far`, () => true, LAYOUT, INTERLEAVE ), false ) );
		const reaches = near.map( ( n ) => reach( n.record ) );
		const plants = sites.map( ( site ): PlantInstance => ( {
			prototype: site.prototype, x: site.x, y: site.y, z: site.z, yaw: site.yaw,
			height: near[ site.prototype ].height * site.scale, scale: site.scale, girth: site.scale, limb: site.scale,
			lean: 0, bow: 0, load: BANANA.wind.load,
			width: BANANA.leaf * site.scale, reach: reaches[ site.prototype ] * site.scale,
			// the clump's seed (Materials.ts: its colour and its leaves' tears)
			look: [ site.tint, 0, 0, 0 ],
		} ) );
		// one material for every draw (all of them fade across the switch)
		let material: THREE.Material | null = null;
		this.plants = new PlantInstances( { name: 'Banana', parts: [ 'banana' ], draws, plants, material: ( _draw, instances ) => material ??= bananaMaterial( shared, instances ) } );
		[ this.root ] = this.plants.roots;
		// before the terrain, as all the vegetation (the turf it covers then fails the depth test)
		for ( const mesh of this.root.children ) mesh.renderOrder = - 1;

	}

}

/** The bananas in the scene, as one vegetation kind. No tier changes its cost and it keeps no history. */
export const bananaDrawn: DrawnThing = {
	placed: banana,
	build( sites, { shared } ) {

		const { plants, root } = new Banana( sites, shared );
		return { plants, kinds: [ { name: 'banana', root, prepass: true, shadowFilter: 'vegetation', sunCaster: true, rainBake: true, cost: 'detailDistance', testMode: 'stateless' } ] };

	},
};

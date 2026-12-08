/*!
 * Adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater),
 * src/world/vegetation/PlantGeometry.js (buildShrubNear, SHRUB_LOBES, LOBE_TABLE).
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import * as THREE from 'three/webgpu';
import { type Shared, PLANT_PART, PlantInstances, levelDraws, type PlantDraw, type PlantInstance, type VegetationKind, BRANCH_ATTRIBUTES, CanopyBuilder, addBranch, branchValues, emitCards, lobeCards, lobeTable, lobeVariant, sprayValues, type Card, type Lobe, type LeafAtlas, type BarkMaps } from '../../render/index.ts';
import { mulberry32 } from '../../render/data.ts';
import { BROADLEAF } from './Broadleaf.ts';
import { SHRUB_LOOK, broadleafMaterials, shrubCardColour } from './BroadleafMaterials.ts';
import type { BroadleafSite } from './PlantBed.ts';

// The shrub, built from tidewater's shrub (its code, adapted).
//
// A low rounded bush about 1.6 m tall: a few bare stems at its foot and five leafy lobes.
//
// The form (`shrubRecord`), as tidewater's shrub builds it, value for value
// (tools/island/verify-plant-shapes.mjs compares the two): three stems from just under the ground
// toward the second to fourth lobes, 0.6 of the way out and 0.7 of the way up; each lobe filled
// with leaf-cluster cards spread through it (vegetation/CanopyMesh.ts `lobeCards`, 15 a metre of
// the lobe's radius, 0.85 m across). One stream, seeded SHRUB.seed, draws all of it in
// tidewater's order.
// The crowns (`SHRUB_ROWS`): two variants, tidewater's shrub rows of its lobe table (drawn from the
// one stream after the trees' three: CanopyMesh.ts `lobeTable`), each lobe scaled about its centre
// and at most one of the outer three dropped, a dropped lobe's cards left out of the variant's draws.
// What the shrub carries beyond tidewater's record, per vertex (`vertexValues`), as the broadleaf
// tree's (Broadleaf.ts): its share of the height (`plantPart`), its sway (`leafSway`), its limbs,
// the card's colour (`color`, BroadleafMaterials.ts `shrubCardColour`) and its exposure (`canopy`).
// The wind (Deform.ts): the whole shrub bends from its foot by a load of its own (SHRUB.wind.load,
// a starting value: no stiffness of a shrub's stems is published that would give it); each stem
// bends from its foot (`branchBend`); each lobe's cards swing about the lobe's centre from the
// foot (`sprayBend` on the lobe's bend), each card fluttering whole. Starting values, to be set on
// the plant bed.
// Each prototype has a far level (SHRUB.far: three-sided stems, a third of the cards left out and
// the rest enlarged to keep the crown's cover), switched by the crown's width.
// The surfaces are the broadleaf tree's (BroadleafMaterials.ts: its atlas and bark) in the shrub's
// palette (`SHRUB_LOOK`). Drawn as instances (vegetation/PlantInstances.ts): two vegetation kinds,
// the stems (an ordinary shadow, no prepass) and the leaves (the vegetation's shadow filter and
// prepass), from the plant bed's sites (PlantBed.ts). Not yet: shrubs over the island.

/** SHRUB_LOBES' crown, tidewater's shrub: its lobes [ x, y, z, radius ] (m), its centre and radii,
 * its height, its seed. */
export const SHRUB = {
	height: 1.6,
	seed: 31,
	lobes: [
		[ 0.0, 0.85, 0.0, 0.8 ],
		[ 0.75, 0.6, 0.35, 0.6 ],
		[ - 0.6, 0.55, 0.55, 0.6 ],
		[ - 0.25, 0.65, - 0.75, 0.62 ],
		[ 0.35, 1.25, - 0.25, 0.48 ],
	] as readonly Lobe[],
	crown: { centre: [ 0, 0.7, 0 ] as const, radii: [ 1.1, 0.75, 1.1 ] as const },
	// the lobe table: tidewater's shrub rows (two variants of eight, at most one lobe dropped)
	variants: { count: 2, drops: 1 },
	// the crown's width over its height, for its level switch
	width: 2.2,
	far: { cards: 2 / 3 },
	wind: {
		// the main bend's load in fair's mean wind (Deform.ts mainBend's lambda_0), the yields
		// ( 1 - stiffness ) of a stem on its foot and of a lobe's cards about its centre
		load: 0.04, stem: 0.3, lobe: 0.5,
		// a card's flutter in a gust's core (m: Deform.ts leafFlutter's A_l, the whole card)
		flutter: 0.03,
	},
};

/** tidewater's part ids of a shrub's leaves and stems (PlantGeometry.js), the record's `mat` x. */
export const SHRUB_PART = { leaves: 4, stems: 5 } as const;

/** A level: a stem's sides and the share of the cards it keeps. */
interface Level { stems: number; cards: number }
export const NEAR: Level = { stems: 3, cards: 1 };
const FAR: Level = { stems: 3, cards: SHRUB.far.cards };

/** The crowns' lobe scales: tidewater's two shrub rows of eight, after its three tree rows in one
 * stream. */
const TABLE = lobeTable( BROADLEAF.variants.seed, 8, [
	{ variants: BROADLEAF.variants.count, lobes: BROADLEAF.lobes.length, drops: BROADLEAF.variants.drops },
	{ variants: SHRUB.variants.count, lobes: SHRUB.lobes.length, drops: SHRUB.variants.drops },
] );
export const SHRUB_ROWS = TABLE.slice( BROADLEAF.variants.count * 8 );

type Limbs = ReturnType<typeof branchValues>;
const NONE = branchValues();

/** The kind's own attributes at a point of the record (`CanopyBuilder.values`): see the header. */
function vertexValues( p: THREE.Vector3, veg: readonly number[], mat: readonly number[], limbs: Limbs ): Record<string, readonly number[]> {

	const eta = Math.min( 1, Math.max( 0, p.y / SHRUB.height ) );
	const card = mat[ 0 ] === SHRUB_PART.leaves;
	return {
		[ PLANT_PART ]: [ eta, 1 ],
		leafSway: [ eta * eta, card ? SHRUB.wind.flutter : 0, card ? veg[ 3 ] : 0, eta ],
		...limbs,
		color: card ? shrubCardColour( mat[ 2 ] ) : [ 1, 1, 1 ],
		canopy: [ card ? mat[ 1 ] : eta ],
	};

}

/** The shrub's record at a level (`NEAR` is tidewater's buildShrubNear( 31 ), value for value, with
 * the kind's attributes beside it). */
export function shrubRecord( level: Level = NEAR ): CanopyBuilder {

	const rand = mulberry32( SHRUB.seed );
	const b = new CanopyBuilder();
	const crownC = new THREE.Vector3( ...SHRUB.crown.centre );
	const crownR = new THREE.Vector3( ...SHRUB.crown.radii );
	const flex = ( p: THREE.Vector3 ) => Math.min( 1, p.y / 1.3 );
	const foot = new THREE.Vector3( 0, - 0.1, 0 );
	let limbs = NONE;
	b.values = ( p, veg, mat ) => vertexValues( p, veg, mat, limbs );
	// a few bare stems at the foot
	for ( let i = 0; i < 3; i ++ ) {

		const L = SHRUB.lobes[ i + 1 ];
		const end = new THREE.Vector3( L[ 0 ] * 0.6, L[ 1 ] * 0.7, L[ 2 ] * 0.6 );
		limbs = branchValues( foot, end, SHRUB.wind.stem );
		addBranch( b, foot, end, 0.035, 0.015, level.stems, 1, [ SHRUB_PART.stems, 0, 0, 0 ], SHRUB.height, flex );

	}

	const cards: Card[] = [];
	SHRUB.lobes.forEach( ( L, i ) => cards.push( ...lobeCards( L, i, {
		count: Math.round( 15 * L[ 3 ] ), size: 0.85, crownC, crownR, rand, flexFn: flex, hScale: SHRUB.height, part: SHRUB_PART.leaves, flatten: 0.8,
	} ) ) );
	// a card swings about its lobe's centre, the lobe from the foot
	emitCards( b, cards, crownC, ( card ) => {

		const lobe = branchValues( foot, card.lobeC, SHRUB.wind.stem );
		limbs = sprayValues( lobe, card.lobeC, card.center, SHRUB.wind.lobe );

	} );
	return b;

}

// ------------------------------------------------------------------ the prototypes and instances

const LIMBS = [ ...Object.keys( BRANCH_ATTRIBUTES ), 'canopy' ];
const WOOD_LAYOUT = { tangent: 4, leafSway: 4, [ PLANT_PART ]: 2, ...BRANCH_ATTRIBUTES, canopy: 1 };
const LEAF_LAYOUT = { color: 3, leafSway: 4, [ PLANT_PART ]: 2, ...BRANCH_ATTRIBUTES, canopy: 1 };

/** The far level's cards: of each three in the record's order the third left out, the others
 * enlarged about their centres to keep the crown's cover, in `positions` (as Broadleaf.ts's). */
function thinCards( b: CanopyBuilder, positions: Float32Array, keep: number ): ( vertex: number ) => boolean {

	if ( keep >= 1 ) return () => false;
	const dropped = new Uint8Array( b.count );
	const step = Math.round( 1 / ( 1 - keep ) ), grow = Math.sqrt( 1 / keep );
	let card = 0;
	for ( let i = 0; i < b.count; i ++ ) {

		if ( b.mat[ i * 4 ] !== SHRUB_PART.leaves ) continue;
		if ( card % step === step - 1 ) dropped.fill( 1, i, i + 4 );
		else for ( let c = 0; c < 3; c ++ ) {

			const centre = ( positions[ i * 3 + c ] + positions[ i * 3 + 3 + c ] + positions[ i * 3 + 6 + c ] + positions[ i * 3 + 9 + c ] ) / 4;
			for ( let k = 0; k < 4; k ++ ) positions[ ( i + k ) * 3 + c ] = centre + ( positions[ ( i + k ) * 3 + c ] - centre ) * grow;

		}
		card ++;
		i += 3;

	}
	return ( vertex ) => dropped[ vertex ] === 1;

}

/** Prototype `k`'s two meshes at a level: the shrub with the lobe table's shrub row k, a dropped
 * lobe's cards left out. */
function prototypeMesh( record: CanopyBuilder, k: number, level: Level ): { wood: THREE.BufferGeometry; leaves: THREE.BufferGeometry } {

	const positions = lobeVariant( record, SHRUB_ROWS, k * 8 );
	const thinned = thinCards( record, positions, level.cards );
	const lobeDropped = ( i: number ) => {

		const id = record.lobe[ i * 4 + 3 ];
		return id >= 0 && SHRUB_ROWS[ k * 8 + id ] === 0;

	};
	const name = `${ k } ${ level === NEAR ? 'near' : 'far' }`;
	return {
		wood: record.geometry( `shrub wood ${ name }`, ( part ) => part === SHRUB_PART.stems, WOOD_LAYOUT, LIMBS, positions ),
		leaves: record.geometry( `shrub leaves ${ name }`, ( part ) => part === SHRUB_PART.leaves, LEAF_LAYOUT, LIMBS, positions, ( i ) => lobeDropped( i ) || thinned( i ) ),
	};

}

// how far the crown reaches from the foot (m, at scale 1)
const REACH = Math.max( ...SHRUB.lobes.map( ( L ) => Math.hypot( L[ 0 ], L[ 2 ] ) + L[ 3 ] ) );

/** The shrubs at `sites`: their prototypes' draws under `wood` and `leaves`, in the broadleaf's
 * surfaces in the shrub's palette. */
export class Shrub {

	readonly plants: PlantInstances;
	readonly wood: THREE.Group;
	readonly leaves: THREE.Group;

	constructor( sites: readonly BroadleafSite[], surfaces: { shared: Shared; atlas: LeafAtlas; bark: BarkMaps } ) {

		const near = shrubRecord( NEAR ), far = shrubRecord( FAR );
		const draws: PlantDraw[] = [];
		for ( let k = 0; k < SHRUB.variants.count; k ++ ) {

			const n = prototypeMesh( near, k, NEAR ), f = prototypeMesh( far, k, FAR );
			draws.push( ...levelDraws( 0, k, n.wood, f.wood, true ) );
			draws.push( ...levelDraws( 1, k, n.leaves, f.leaves, false ) );

		}
		const plants = sites.map( ( site ): PlantInstance => ( {
			prototype: site.prototype, x: site.x, y: site.y, z: site.z, yaw: site.yaw,
			height: SHRUB.height * site.scale, scale: site.scale, girth: site.scale, limb: site.scale,
			lean: 0, bow: 0, load: SHRUB.wind.load,
			width: SHRUB.width * site.scale, reach: REACH * site.scale,
			look: [ 0, 0, 1, site.tint ],
		} ) );
		this.plants = new PlantInstances( {
			name: 'Shrub', parts: [ 'shrub wood', 'shrub leaves' ], draws, plants,
			material: broadleafMaterials( surfaces, SHRUB_LOOK ),
		} );
		[ this.wood, this.leaves ] = this.plants.roots;
		// before the terrain, as all the vegetation (the turf it covers then fails the depth test)
		for ( const mesh of this.leaves.children ) mesh.renderOrder = - 1;

	}

}

/** The shrub's two vegetation kinds: the stems (an ordinary shadow) and the leaves. No tier
 * changes their cost and they keep no history. */
export function shrubKinds( shrubs: Shrub ): VegetationKind[] {

	return [
		{ name: 'shrub', root: shrubs.wood, prepass: false, shadowFilter: 'ordinary', sunCaster: true, rainBake: true, mirrored: true, cost: 'none', testMode: 'stateless' },
		{ name: 'shrub leaves', root: shrubs.leaves, prepass: true, shadowFilter: 'vegetation', sunCaster: true, rainBake: true, mirrored: true, cost: 'none', testMode: 'stateless' },
	];

}

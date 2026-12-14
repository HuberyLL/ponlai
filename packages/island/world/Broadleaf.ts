/*!
 * Adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater),
 * src/world/vegetation/PlantGeometry.js (buildTreeNear, TREE_LOBES, LOBE_TABLE).
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import * as THREE from 'three/webgpu';
import { type Shared, AIR_DENSITY, REFERENCE_SPEED, logLaw, CROWN_DRAG, PLANT_PART, PlantInstances, levelDraws, type PlantDraw, type PlantInstance, type VegetationKind, BRANCH_ATTRIBUTES, CanopyBuilder, addBranch, addLimb, branchValues, clumpCards, emitCards, lobeTable, lobeVariant, smooth, sprayValues, type Card, type Lobe, type LeafAtlas, type BarkMaps } from '../../render/index.ts';
import { mulberry32 } from '../../render/data.ts';
import { BROADLEAF_PARTS, broadleafMaterials, cardColour } from './BroadleafMaterials.ts';
import type { BroadleafSite } from './PlantSites.ts';

// The broadleaf tree, built from tidewater's broadleaf tree (its code, adapted).
//
// A generic tree of the island's kind: a trunk forking into limbs that end in leafy lobes.
//
// The form (`treeRecord`), as tidewater's tree builds it, value for value
// (tools/island/verify-plant-shapes.mjs compares the two): a trunk with buttress fins at its foot
// up to a fork at 3.7 m; a limb from the fork to each of the crown's first five lobes, rising
// steeply and spreading out (a vase-shaped crown) with a random kink, and one from the middle of
// the nearest of those to each of the other three; each lobe filled with clumps of leaf-cluster
// cards (vegetation/CanopyMesh.ts `clumpCards`, about 4 clumps a metre of the lobe's radius), and
// the clumps of the two lobes no variant drops carried on short twigs. One stream, seeded
// BROADLEAF.seed, draws all of it in tidewater's order.
// The crowns (`LOBE_ROWS`): three variants of the one tree, the rows of tidewater's lobe table
// (CanopyMesh.ts `lobeTable`): each lobe scaled about its centre, up to three of the six outer
// lobes dropped. Each variant is a prototype of its own, its cards moved on the CPU and a dropped
// lobe's left out of its draws, so no vertex is spent on a lobe a crown does not have; the dropped
// lobe's limb goes with them, or ends in a point a little past its middle where a kept lobe's limb
// branches from it (tidewater keeps it whole, and a bare limb stands out of the crown).
// What the tree carries beyond tidewater's record, per vertex (`vertexValues`): where it hangs
// (`plantPart`: its share of the tree's height, on the tube, as nothing on a tree leans), its
// sway (`leafSway`), its limbs (TreeMesh.ts BRANCH_ATTRIBUTES), the card's colour (`color`,
// BroadleafMaterials.ts `cardColour`) and its exposure (`canopy`: the card's, or the share of the
// height on the wood: BroadleafMaterials.ts reads it as the crown's occlusion).
// The wind, in four layers (Deform.ts): the whole tree bends from its foot by its load
// (`treeLoad`: the crown's drag over the trunk's stiffness; a trunk this thick hardly moves); each
// limb from the fork bends about its start (`branchBend`) and each clump about its twig, or the
// limb's end where it has none (`sprayBend`); a lobe's limb from the middle of another rides that
// limb as its spray, with its cards; each card flutters whole on its own phase (`leafFlutter`).
// The limbs' and clumps' yields are starting values (BROADLEAF.wind), to be set on the plant bed.
// Each prototype has a far level (BROADLEAF.far: tubes of fewer sides, a third of the cards left
// out and the rest enlarged to keep the crown's cover), switched by the trunk's width
// (vegetation/Lod.ts LEVEL_SWITCH; a crown of this size switches only past the island's views).
// Drawn as instances (vegetation/PlantInstances.ts): two vegetation kinds, the wood (an ordinary
// shadow, no prepass) and the leaves (the vegetation's shadow filter and prepass), from the plant
// bed's sites (PlantBed.ts). Not yet: trees over the island, a view-independent shadow mesh.

/** TREE_LOBES' crown, tidewater's tree: its lobes [ x, y, z, radius ] (m), the fork, the crown's
 * centre and radii, its height (the top of the highest lobe), its seed. */
export const BROADLEAF = {
	height: 12.5,
	seed: 21,
	lobes: [
		[ 0.4, 9.9, - 0.3, 2.9 ],
		[ - 2.0, 8.3, 1.6, 2.6 ],
		[ 3.0, 7.7, 1.2, 2.4 ],
		[ 1.7, 6.8, - 3.0, 2.5 ],
		[ - 3.2, 6.3, - 1.8, 2.3 ],
		[ 0.4, 5.6, 3.4, 2.2 ],
		[ - 1.1, 11.2, - 1.7, 1.8 ],
		[ 3.7, 5.2, - 0.9, 1.9 ],
	] as readonly Lobe[],
	fork: [ 0.15, 3.7, - 0.05 ] as const,
	crown: { centre: [ 0, 7.8, 0 ] as const, radii: [ 5.2, 3.7, 5.2 ] as const },
	// the lobe table: tidewater's stream and its three tree rows (eight lobes, at most three dropped)
	variants: { seed: 4711, count: 3, drops: 3 },
	// the trunk's radius over its foot's flare (m), for its stiffness and its level switch
	trunk: 0.31,
	far: { cards: 2 / 3 },
	wind: {
		// the yields ( 1 - stiffness ) of a limb from the fork, of a clump on its twig (or on its
		// limb's end), and of a lobe's limb from the middle of another on that limb (Deform.ts
		// branchBend, sprayBend): starting values
		limb: 0.12, clump: 0.6, secondary: 0.25,
		// a card's flutter in a gust's core (m: Deform.ts leafFlutter's A_l, the whole card)
		flutter: 0.04,
	},
};

/** A level's tubes: the trunk's sides, a limb's from the fork and from another limb's middle, a
 * twig's; and the share of the cards it keeps. */
interface Level { trunk: number; limbs: readonly [ number, number ]; twigs: number; cards: number }
export const NEAR: Level = { trunk: 10, limbs: [ 6, 4 ], twigs: 3, cards: 1 };
const FAR: Level = { trunk: 6, limbs: [ 4, 3 ], twigs: 3, cards: BROADLEAF.far.cards };

/** The crowns' lobe scales: tidewater's three tree rows of eight. */
export const LOBE_ROWS = lobeTable( BROADLEAF.variants.seed, 8, [ { variants: BROADLEAF.variants.count, lobes: BROADLEAF.lobes.length, drops: BROADLEAF.variants.drops } ] );

// The trunk's wood: a round modulus for a green hardwood (Pa), our starting value.
const TRUNK_MODULUS = 9e9;

/** A tree's wind load, its main bend's load in fair's mean wind (Deform.ts mainBend's lambda_0),
 * as Bamboo.ts `culmLoad`'s: lambda_0 = F0 H^2 / EI0, the crown's drag over the trunk's stiffness
 * at its foot, for the tree scaled by `scale`. The trunk: a solid round section of radius
 * BROADLEAF.trunk, EI0 = E pi D^4 / 64 (E TRUNK_MODULUS). The crown: the ellipse of its radii across
 * the wind, loaded by F0 = 0.5 rho C_D A U^2 (Deform.ts CROWN_DRAG), U fair's mean wind at its
 * centre by the log law. A trunk this thick for its height takes a load of the order of 1e-4: it
 * leans by thousandths of a degree, and the crown's motion is its limbs'. */
export function treeLoad( scale: number ): number {

	return crownLoad( BROADLEAF, scale );

}

/** `treeLoad` for any tree of a height, a trunk's radius and a crown's centre and radii (m). */
export function crownLoad( tree: { height: number; trunk: number; crown: { centre: readonly number[]; radii: readonly number[] } }, scale: number ): number {

	const H = tree.height * scale, D = 2 * tree.trunk * scale;
	const stiffness = TRUNK_MODULUS * Math.PI / 64 * D ** 4;
	const [ rx, ry ] = tree.crown.radii;
	const area = Math.PI * rx * ry * scale * scale;
	const u = REFERENCE_SPEED * logLaw( tree.crown.centre[ 1 ] * scale );
	const drag = 0.5 * AIR_DENSITY * CROWN_DRAG.c * Math.pow( u, 2 + CROWN_DRAG.v ) * area;
	return drag * H * H / stiffness;

}

// ------------------------------------------------------------------ the form

type Limbs = ReturnType<typeof branchValues>;
const NONE = branchValues();

/** The kind's own attributes at a point of the record (`CanopyBuilder.values`): see the header. */
function vertexValues( p: THREE.Vector3, veg: readonly number[], mat: readonly number[], limbs: Limbs ): Record<string, readonly number[]> {

	const eta = Math.min( 1, Math.max( 0, p.y / BROADLEAF.height ) );
	const card = mat[ 0 ] === 1;
	return {
		[ PLANT_PART ]: [ eta, 1 ],
		leafSway: [ eta * eta, card ? BROADLEAF.wind.flutter : 0, card ? veg[ 3 ] : 0, eta ],
		...limbs,
		color: card ? cardColour( mat[ 2 ] ) : [ 1, 1, 1 ],
		canopy: [ card ? mat[ 1 ] : eta ],
	};

}

/** The tree's record at a level (`NEAR` is tidewater's buildTreeNear( 21 ), value for value, with
 * the kind's attributes beside it), each lobe's limb's vertices [ first, end ) and the lobe whose
 * limb it branches from (-1: from the fork). */
export interface TreeRecord { record: CanopyBuilder; limbs: { first: number; end: number; rows: number; parent: number }[] }

export function treeRecord( level: Level = NEAR ): TreeRecord {

	const rand = mulberry32( BROADLEAF.seed );
	const b = new CanopyBuilder();
	const H = BROADLEAF.height;
	const crownC = new THREE.Vector3( ...BROADLEAF.crown.centre );
	const crownR = new THREE.Vector3( ...BROADLEAF.crown.radii );
	const flex = ( p: THREE.Vector3 ) => Math.min( 1, Math.hypot( p.x, p.z ) / 5 ) * smooth( 3.2, 6.5, p.y );
	const fork = new THREE.Vector3( ...BROADLEAF.fork );
	const W = BROADLEAF.wind;
	let limbs = NONE;
	b.values = ( p, veg, mat ) => vertexValues( p, veg, mat, limbs );

	// the trunk with buttress fins at its foot
	const trunkR = ( f: number, a: number, c: THREE.Vector3 ) => {

		const y = c.y;
		const r = 0.34 - 0.1 * f;
		const fin = Math.pow( Math.max( 0, Math.cos( 4 * a + 0.4 ) ), 4 ) * Math.exp( - Math.max( y, 0 ) / 0.8 );
		return r * ( 1 + 0.9 * fin + 0.25 * Math.exp( - Math.max( y + 0.3, 0 ) / 0.5 ) );

	};
	addBranch( b, new THREE.Vector3( 0, - 0.5, 0 ), fork, 0.34, 0.24, level.trunk, 7, [ 0, 0, 0, 0 ], H, flex, trunkR );

	// the limbs to the lobes: the first five from the fork, the rest from the middle of the nearest
	const mids: THREE.Vector3[] = [], parents: number[] = [];
	const lobeLimbs: Limbs[] = [], ends: THREE.Vector3[] = [];
	const limbRanges: TreeRecord[ 'limbs' ] = [];
	BROADLEAF.lobes.forEach( ( L, i ) => {

		const lc = new THREE.Vector3( L[ 0 ], L[ 1 ], L[ 2 ] );
		const end = lc.clone().addScaledVector( lc.clone().sub( crownC ).setY( 0 ).normalize(), - L[ 3 ] * 0.2 ).setY( L[ 1 ] - L[ 3 ] * 0.25 );
		ends.push( end );
		// rising steeply from the fork and spreading out (a vase-shaped crown), with a random kink
		const bow = ( a: THREE.Vector3, e: THREE.Vector3, k: number ) => {

			const mid = a.clone().lerp( e, 0.5 );
			const d = e.clone().sub( a );
			const horiz = new THREE.Vector3( d.x, 0, d.z );
			return mid.addScaledVector( horiz, - 0.28 * k ).add( new THREE.Vector3( 0, d.length() * 0.16 * k, 0 ) )
				.add( new THREE.Vector3( ( rand() - 0.5 ) * 0.5, ( rand() - 0.5 ) * 0.3, ( rand() - 0.5 ) * 0.5 ).multiplyScalar( d.length() * 0.25 ) );

		};
		if ( i < 5 ) {

			const start = fork.clone().add( new THREE.Vector3( ( rand() - 0.5 ) * 0.2, - 0.2 - rand() * 0.3, ( rand() - 0.5 ) * 0.2 ) );
			const ctrl = bow( start, end, 1 );
			limbs = lobeLimbs[ i ] = branchValues( start, end, W.limb );
			const first = b.count;
			addLimb( b, start, ctrl, end, 0.18, 0.05, level.limbs[ 0 ], 5, [ 0, 0, 0, 0 ], H, flex );
			limbRanges.push( { first, end: b.count, rows: 5, parent: - 1 } );
			// where the other limbs branch off: along the curve
			mids.push( start.clone().multiplyScalar( 0.25 ).addScaledVector( ctrl, 0.5 ).addScaledVector( end, 0.25 ) );
			parents.push( i );

		} else {

			let best = mids[ 0 ], parent = parents[ 0 ];
			mids.forEach( ( m, k ) => {

				if ( m.distanceTo( lc ) < best.distanceTo( lc ) ) {

					best = m;
					parent = parents[ k ];

				}

			} );
			// it rides the limb it branches from, as that limb's spray
			limbs = lobeLimbs[ i ] = sprayValues( lobeLimbs[ parent ], best, end, W.secondary );
			const ctrl = bow( best, end, 0.6 ), first = b.count;
			addLimb( b, best, ctrl, end, 0.085, 0.03, level.limbs[ 1 ], 3, [ 0, 0, 0, 0 ], H, flex );
			limbRanges.push( { first, end: b.count, rows: 3, parent } );

		}

	} );

	// the clumps; on the two lobes no variant drops, short twigs carrying each clump (from part way
	// along the lobe's limb), ending inside the clump however the variant scales the lobe
	const cards: Card[] = [];
	const twigs = new Map<THREE.Vector3, THREE.Vector3>();
	BROADLEAF.lobes.forEach( ( L, i ) => {

		const { cards: cs, tips } = clumpCards( L, i, {
			clumps: Math.round( 3.9 * L[ 3 ] ), clumpR: 0.82, cardsPer: 3, size: 1.45, crownC, crownR, rand, flexFn: flex, hScale: H, part: 1, flatten: 0.72,
		} );
		cards.push( ...cs );
		const base = new THREE.Vector3( L[ 0 ], L[ 1 ] - L[ 3 ] * 0.3, L[ 2 ] );
		if ( i < 2 ) for ( const t of tips ) {

			const from = base.clone().lerp( t.c, 0.4 + rand() * 0.25 ).add( new THREE.Vector3( rand() - 0.5, ( rand() - 0.5 ) * 0.4, rand() - 0.5 ).multiplyScalar( 0.5 ) );
			twigs.set( t.c, from );
			limbs = sprayValues( lobeLimbs[ i ], from, t.c, W.clump );
			addBranch( b, from, from.clone().lerp( t.c, 0.7 ), 0.035, 0.014, level.twigs, 1, [ 0, 0, 0, 0 ], H, flex );

		}

	} );
	// a card swings with its clump: on its twig, or from its limb's end; a secondary lobe's, with
	// its limb
	emitCards( b, cards, crownC, ( card ) => {

		const i = card.lobeId, c = card.clumpC!;
		limbs = i < 5 ? sprayValues( lobeLimbs[ i ], twigs.get( c ) ?? ends[ i ], c, W.clump ) : lobeLimbs[ i ];

	} );
	return { record: b, limbs: limbRanges };

}

// ------------------------------------------------------------------ the prototypes and instances

const LIMBS = [ ...Object.keys( BRANCH_ATTRIBUTES ), 'canopy' ];
// the wood's and the leaves' layouts (beside the record's normal and uv), the limbs and the
// exposure interleaved in one buffer: each takes seven of WebGPU's eight vertex buffers. The wood
// carries its tubes' tangents: without them three builds the bark normal map's frame from screen
// derivatives of the unscaled uv, whose two axes differ in scale by the branch's girth
const WOOD_LAYOUT = { tangent: 4, leafSway: 4, [ PLANT_PART ]: 2, ...BRANCH_ATTRIBUTES, canopy: 1 };
const LEAF_LAYOUT = { color: 3, leafSway: 4, [ PLANT_PART ]: 2, ...BRANCH_ATTRIBUTES, canopy: 1 };

/** The far level's cards (those of `part`): of each three in the record's order the third left
 * out (`drop`), the others enlarged about their centres to keep the crown's cover, in `positions`. */
export function thinCards( b: CanopyBuilder, positions: Float32Array, keep: number, part = 1 ): ( vertex: number ) => boolean {

	if ( keep >= 1 ) return () => false;
	const dropped = new Uint8Array( b.count );
	const step = Math.round( 1 / ( 1 - keep ) ), grow = Math.sqrt( 1 / keep );
	let card = 0;
	for ( let i = 0; i < b.count; i ++ ) {

		if ( b.mat[ i * 4 ] !== part ) continue;
		// a card's four corners in turn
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

/** Prototype `k`'s two meshes at a level: the tree with the lobe table's row k, a dropped lobe's
 * cards left out, and its limb with them unless a kept lobe's limb branches from it. */
function prototypeMesh( { record, limbs }: TreeRecord, k: number, level: Level ): { wood: THREE.BufferGeometry; leaves: THREE.BufferGeometry } {

	const positions = lobeVariant( record, LOBE_ROWS, k * 8 );
	const thinned = thinCards( record, positions, level.cards );
	const kept = ( lobe: number ) => LOBE_ROWS[ k * 8 + lobe ] !== 0;
	const lobeDropped = ( i: number ) => {

		const id = record.lobe[ i * 4 + 3 ];
		return id >= 0 && ! kept( id );

	};
	// a bare limb would stand out of the crown where its lobe was: left out, or ended a little past
	// the middle where a kept lobe's limb branches from it, its ring at 0.6 of its length drawn in to
	// a point (a tip, not a sawn end) and the rings past it left out
	const bare = new Uint8Array( record.count );
	limbs.forEach( ( limb, lobe ) => {

		if ( kept( lobe ) ) return;
		const carries = limbs.some( ( other, j ) => other.parent === lobe && kept( j ) );
		if ( ! carries ) {

			bare.fill( 1, limb.first, limb.end );
			return;

		}
		const ring = ( limb.end - limb.first ) / ( limb.rows + 1 ), tip = limb.first + Math.round( 0.6 * limb.rows ) * ring;
		for ( let c = 0; c < 3; c ++ ) {

			let centre = 0;
			for ( let i = 0; i < ring - 1; i ++ ) centre += positions[ ( tip + i ) * 3 + c ];
			centre /= ring - 1;
			for ( let i = 0; i < ring; i ++ ) positions[ ( tip + i ) * 3 + c ] = centre;

		}
		bare.fill( 1, tip, limb.end );

	} );
	const name = `${ k } ${ level === NEAR ? 'near' : 'far' }`;
	return {
		wood: record.geometry( `broadleaf wood ${ name }`, ( part ) => part === 0, WOOD_LAYOUT, LIMBS, positions, ( i ) => bare[ i ] === 1 ),
		leaves: record.geometry( `broadleaf leaves ${ name }`, ( part ) => part === 1, LEAF_LAYOUT, LIMBS, positions, ( i ) => lobeDropped( i ) || thinned( i ) ),
	};

}

// how far the crown reaches from the trunk's axis (m, at scale 1)
const REACH = Math.max( ...BROADLEAF.lobes.map( ( L ) => Math.hypot( L[ 0 ], L[ 2 ] ) + L[ 3 ] ) );

/** The sites' instances, in their order. */
function instances( sites: readonly BroadleafSite[] ): PlantInstance[] {

	return sites.map( ( site ): PlantInstance => ( {
		prototype: site.prototype, x: site.x, y: site.y, z: site.z, yaw: site.yaw,
		height: BROADLEAF.height * site.scale, scale: site.scale, girth: site.scale, limb: site.scale,
		lean: 0, bow: 0, load: treeLoad( site.scale ),
		width: 2 * BROADLEAF.trunk * site.scale, reach: REACH * site.scale,
		look: [ 0, 0, 1, site.tint ],
	} ) );

}

/** The broadleaf trees at `sites`: their prototypes' draws under `wood` and `leaves`, in their
 * surfaces (BroadleafMaterials.ts: the leaves' atlas and the bark's maps, made once). */
export class Broadleaf {

	readonly plants: PlantInstances;
	readonly wood: THREE.Group;
	readonly leaves: THREE.Group;

	constructor( sites: readonly BroadleafSite[], surfaces: { shared: Shared; atlas: LeafAtlas; bark: BarkMaps } ) {

		const near = treeRecord( NEAR ), far = treeRecord( FAR );
		const draws: PlantDraw[] = [];
		for ( let k = 0; k < BROADLEAF.variants.count; k ++ ) {

			const n = prototypeMesh( near, k, NEAR ), f = prototypeMesh( far, k, FAR );
			draws.push( ...levelDraws( 0, k, n.wood, f.wood, true ) );
			draws.push( ...levelDraws( 1, k, n.leaves, f.leaves, false ) );

		}
		this.plants = new PlantInstances( {
			name: 'Broadleaf', parts: BROADLEAF_PARTS, draws, plants: instances( sites ),
			material: broadleafMaterials( surfaces ),
		} );
		[ this.wood, this.leaves ] = this.plants.roots;
		// before the terrain, as all the vegetation (the turf it covers then fails the depth test)
		for ( const mesh of this.leaves.children ) mesh.renderOrder = - 1;

	}

}

/** The broadleaf's two vegetation kinds: the wood (an ordinary shadow) and the leaves. No tier
 * changes their cost and they keep no history. */
export function broadleafKinds( trees: Broadleaf ): VegetationKind[] {

	return [
		{ name: 'broadleaf', root: trees.wood, prepass: false, shadowFilter: 'ordinary', sunCaster: true, rainBake: true, mirrored: true, cost: 'detailDistance', testMode: 'stateless' },
		{ name: 'broadleaf leaves', root: trees.leaves, prepass: true, shadowFilter: 'vegetation', sunCaster: true, rainBake: true, mirrored: true, cost: 'detailDistance', testMode: 'stateless' },
	];

}

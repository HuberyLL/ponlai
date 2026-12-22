/*!
 * Adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater),
 * src/world/vegetation/PlantGeometry.js (buildMonstera, buildElephantEar, buildHeliconia,
 * buildStrelitzia, heartEnv, paddleEnv).
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import * as THREE from 'three/webgpu';
import { PLANT_PART, PlantInstances, levelDraws, type PlantDraw, type PlantInstance, type Shared, BRANCH_ATTRIBUTES, CanopyBuilder, addBlade, addTube, branchValues, petiolePoints, sprayValues } from '../../render/index.ts';
import { mulberry32 } from '../../render/data.ts';
import { herbMaterial } from './HerbMaterials.ts';
import type { DrawnThing } from '../things/Drawn.ts';
import type { PlacedThing, ThingSite } from '../things/Placed.ts';
import { understoryShare } from './Understory.ts';

// The broad-leaved herbs: the monstera, the elephant ear, the heliconia and the bird of paradise.
//
// They are built from tidewater's understory plants (its code, adapted).
//
// Each is a clump of whole leaves, a petiole (vegetation/Frond.ts `petiolePoints`, `addTube`)
// carrying a blade (Frond.ts `addBlade`) whose outline the material cuts inside its envelope
// (HerbMaterials.ts). The forms (`herbRecord`), as tidewater's builds them, value for value
// (tools/island/verify-plant-shapes.mjs compares them), each drawn from one stream seeded by the
// prototype's seed (HERBS[ species ].seeds, tidewater's first) in tidewater's order:
// - The monstera: eight leaves round the clump by the golden angle, two of them juvenile (small,
//   whole, pale) and one old (yellowing, drooping), the rest mature: a petiole 0.65 to 1.1 m
//   (juvenile 0.35 to 0.55 m) arching out of the ground, a heart-shaped blade 0.55 to 0.9 m long
//   (juvenile 0.28 to 0.38 m), 0.47 of it wide, 0.16 of it behind the petiole (the basal lobes).
// - The elephant ear: eight leaves, one old and one young, on tall upright petioles 0.8 to 1.4 m,
//   each a peltate heart 0.75 to 1.25 m long hanging tip down, 0.42 of it wide, 0.3 behind the
//   petiole.
// - The heliconia: five pseudostems 1.1 to 2.1 m tall leaning out from the clump, each with three
//   or four paddle leaves 0.8 to 1.3 m long on alternate sides of one plane (distichous), and on
//   most of them an upright zig-zag of six to eight scarlet boat-shaped bracts above the leaves.
// - The bird of paradise: a fan of eleven stiff grey-green paddle leaves 0.45 to 0.65 m on
//   petioles 0.55 to 1 m, mostly in one plane, and two or three flowers on stalks 0.85 to 1.15 m
//   among them: a level beak with three orange sepals and a blue tongue standing out of it.
// What a herb carries beyond tidewater's record, per vertex (`vertexValues`): where it hangs
// (`plantPart`: its share of the clump's height), its sway (`leafSway`), its leaf's limbs
// (TreeMesh.ts BRANCH_ATTRIBUTES) and the leaf's own values for its colour and its cut (`leaf`:
// tidewater's part, age, half-width and seed).
// The wind (Deform.ts), as the banana's (things/banana/Draw.ts): the clump bends from its foot as one plant,
// its load a starting value; each leaf bends from its petiole's foot as a branch, its blade from
// where it joins the petiole as a spray; the blade flutters by tidewater's weight, most at its
// margin. Starting values, to be set on the plant bed.
// Each prototype has a far level (`FAR`: every tube three-sided, every blade three rows long and one
// cell across each half), switched by a leaf's width (vegetation/Lod.ts LEVEL_SWITCH).
// Drawn as instances (vegetation/PlantInstances.ts), one vegetation kind a species with the
// vegetation's shadow filter and prepass, its petioles and blades in one draw, at the island's herbs
// and the plant bed's (each species' things/<species>/Place.ts; its form and its surface are still
// here, all four together).

export type HerbSpecies = 'monstera' | 'elephantEar' | 'heliconia' | 'strelitzia';

/** Each species: its prototypes' seeds (tidewater's, then one of ours), a leaf's width for its level
 * switch (m, at scale 1), the clump's main bend's load in fair's mean wind (Deform.ts mainBend's
 * lambda_0), and the yields ( 1 - stiffness ) of a leaf on its foot and of its blade on the petiole
 * (Deform.ts branchBend, sprayBend). Starting values but the seeds. */
export const HERBS = {
	monstera: { seeds: [ 41, 141 ] as const, leaf: 0.35, load: 0.05, leafGive: 0.3, bladeGive: 0.45 },
	elephantEar: { seeds: [ 43, 143 ] as const, leaf: 0.4, load: 0.08, leafGive: 0.35, bladeGive: 0.5 },
	heliconia: { seeds: [ 47, 147 ] as const, leaf: 0.15, load: 0.12, leafGive: 0.35, bladeGive: 0.5 },
	strelitzia: { seeds: [ 53, 153 ] as const, leaf: 0.12, load: 0.06, leafGive: 0.25, bladeGive: 0.35 },
	// the blade's flutter in a gust's core at its margin (m: Deform.ts leafFlutter's A_l)
	flutter: 0.04,
} as const;

/** tidewater's part ids (PlantGeometry.js PART), the record's `mat` x. */
export const HERB_PART = { MONSTERA: 6, ELEPHANT: 7, HELICONIA: 8, BRACT: 9, STRELITZIA: 10, BIRD: 11 } as const;

/** A level's tubes and blades: every tube's sides, a blade's rows and its cells across each half
 * (null: tidewater's own). */
interface Level { radial: number | null; segsY: number | null; segsX: number | null }
export const NEAR: Level = { radial: null, segsY: null, segsX: null };
const FAR: Level = { radial: 3, segsY: 3, segsX: 1 };

// the herb's layout beside the record's normal and uv: the limbs and the leaf's values in one
// interleaved buffer (WebGPU binds at most eight vertex buffers to a pipeline)
const INTERLEAVE = [ ...Object.keys( BRANCH_ATTRIBUTES ), 'leaf' ];
const LAYOUT = { leafSway: 4, [ PLANT_PART ]: 2, ...BRANCH_ATTRIBUTES, leaf: 4 };

type Limbs = ReturnType<typeof branchValues>;
const NONE = branchValues();

// tidewater's outline envelopes (half-width / W at y); the material cuts the exact outline inside
const heartEnv = ( yBack: number ) => ( y: number ) => y < yBack ? 0.75 + 0.3 * ( y / yBack ) : Math.pow( Math.sin( Math.PI * Math.min( 1, 0.5 + 0.5 * ( y - yBack ) / ( 1 - yBack ) ) ), 0.75 ) * 1.02 + 0.02;
const paddleEnv = ( y: number ) => Math.pow( Math.max( 0, Math.sin( Math.PI * Math.min( 1, y * 1.02 ) ) ), 0.55 ) * 1.02 + 0.02;

/** The builder of a herb's record: tidewater's vertex layout with the kind's values beside it, the
 * leaf's limbs set before each leaf is added (`limbs`). */
class HerbBuilder {

	readonly b = new CanopyBuilder();
	limbs: { tube: Limbs; blade: Limbs } = { tube: NONE, blade: NONE };

	constructor( readonly level: Level ) {

		this.b.values = ( _p, veg, mat ) => ( {
			[ PLANT_PART ]: [ 0, 1 ],
			leafSway: [ 0, HERBS.flutter * veg[ 2 ], veg[ 3 ], 0 ],
			// a blade's uv u runs from 0, a tube's below it (Frond.ts)
			...( this.inBlade ? this.limbs.blade : this.limbs.tube ),
			leaf: [ mat[ 0 ], mat[ 1 ], mat[ 2 ], mat[ 3 ] ],
		} );

	}

	private inBlade = false;

	tube( pts: readonly THREE.Vector3[], o: Parameters<typeof addTube>[ 2 ] ): void {

		this.inBlade = false;
		addTube( this.b, pts, { ...o, radial: this.level.radial ?? o.radial } );

	}

	blade( o: Parameters<typeof addBlade>[ 1 ] ): void {

		this.inBlade = true;
		addBlade( this.b, { ...o, segsY: this.level.segsY ?? o.segsY, segsX: this.level.segsX ?? o.segsX } );

	}

	/** A leaf's limbs: it bends from `foot` to the blade's tip, its blade from `joint` (where it
	 * meets the petiole) to the tip; the tip reckoned along the blade's pitch, length `L` in front
	 * of the joint. */
	leaf( foot: THREE.Vector3, joint: THREE.Vector3, dirH: THREE.Vector3, pitch: number, L: number, give: { leaf: number; blade: number } ): void {

		const tip = joint.clone().addScaledVector( dirH, Math.cos( pitch ) * L ).add( new THREE.Vector3( 0, Math.sin( pitch ) * L, 0 ) );
		const whole = branchValues( foot, tip, give.leaf );
		this.limbs = { tube: whole, blade: sprayValues( whole, joint, tip, give.blade ) };

	}

	/** No limbs: what rides on the clump's main bend alone (a pseudostem, a bract). */
	still(): void {

		this.limbs = { tube: NONE, blade: NONE };

	}

}

const _dirH = new THREE.Vector3();

function monstera( h: HerbBuilder, seed: number ): void {

	const P = HERBS.monstera, give = { leaf: P.leafGive, blade: P.bladeGive };
	const rand = mulberry32( seed );
	const n = 8;
	const dirH = _dirH;
	for ( let i = 0; i < n; i ++ ) {

		const az = i * 2.39996 + rand() * 0.5;
		dirH.set( Math.cos( az ), 0, Math.sin( az ) );
		// age: juvenile (entire, small, pale) .. mature .. old (yellowing, drooping)
		const age = i === 1 || i === 5 ? 0.1 : i === 6 ? 0.95 : 0.4 + rand() * 0.4;
		const mature = age > 0.3;
		const Lp = ( mature ? 0.65 + rand() * 0.45 : 0.35 + rand() * 0.2 ) * ( age > 0.9 ? 0.8 : 1 );
		const origin = new THREE.Vector3( dirH.x * 0.06, 0.02, dirH.z * 0.06 );
		const pts = petiolePoints( origin, dirH, Lp, 1.35 - rand() * 0.2, ( age > 0.9 ? 0.0 : 0.55 ) + rand() * 0.25, 6 );
		const L = mature ? 0.55 + rand() * 0.35 : 0.28 + rand() * 0.1;
		const W = L * 0.47;
		const ph = rand();
		const tubeSeed = rand();
		const pitch = ( age > 0.9 ? - 0.9 : - 0.15 - rand() * 0.35 );
		const bend = 0.35 + rand() * 0.35;
		const joint = pts[ pts.length - 1 ];
		h.leaf( pts[ 0 ], joint, dirH, pitch, L * 0.84, give );
		h.tube( pts, { radius: ( f ) => 0.016 - 0.005 * f, part: HERB_PART.MONSTERA, age, seed: tubeSeed, phase: ph, s0: 0, s1: 0.45 } );
		h.blade( {
			attach: joint, dirH, pitch, bend,
			L, W, yBack: 0.16, env: heartEnv( 0.16 ), cup: 0.12, roll: ( rand() - 0.5 ) * 0.5, wave: 0.03,
			segsY: 10, segsX: 4, part: HERB_PART.MONSTERA, age, seed: rand(), phase: ph, s0: 0.45, flutter: 0.35,
		} );

	}

}

function elephantEar( h: HerbBuilder, seed: number ): void {

	const P = HERBS.elephantEar, give = { leaf: P.leafGive, blade: P.bladeGive };
	const rand = mulberry32( seed );
	const n = 8;
	const dirH = _dirH;
	for ( let i = 0; i < n; i ++ ) {

		const az = i * 2.39996 + rand() * 0.4;
		dirH.set( Math.cos( az ), 0, Math.sin( az ) );
		const age = i === 6 ? 0.95 : i === 7 ? 0.1 : 0.2 + rand() * 0.5;
		const Lp = ( 0.8 + rand() * 0.6 ) * ( age > 0.9 ? 0.75 : 1 );
		const origin = new THREE.Vector3( dirH.x * 0.05, 0.02, dirH.z * 0.05 );
		const pts = petiolePoints( origin, dirH, Lp, 1.45, ( age > 0.9 ? 0.5 : 1.05 ) + rand() * 0.25, 6 );
		const L = ( 0.75 + rand() * 0.5 ) * ( age < 0.15 ? 0.6 : 1 );
		const W = L * 0.42;
		const ph = rand();
		const tubeSeed = rand();
		const pitch = - 0.45 - rand() * 0.45 - ( age > 0.9 ? 0.5 : 0 );
		const bend = 0.3 + rand() * 0.25;
		const joint = pts[ pts.length - 1 ];
		h.leaf( pts[ 0 ], joint, dirH, pitch, L * 0.7, give );
		h.tube( pts, { radius: ( f ) => 0.03 - 0.014 * f, radial: 5, part: HERB_PART.ELEPHANT, age, seed: tubeSeed, phase: ph, s0: 0, s1: 0.5 } );
		h.blade( {
			attach: joint, dirH, pitch, bend,
			L, W, yBack: 0.3, env: heartEnv( 0.3 ), cup: - 0.1, roll: ( rand() - 0.5 ) * 0.4, wave: 0.05,
			segsY: 9, segsX: 3, part: HERB_PART.ELEPHANT, age, seed: rand(), phase: ph, s0: 0.5, flutter: 0.3,
		} );

	}

}

function heliconia( h: HerbBuilder, seed: number ): void {

	const P = HERBS.heliconia, give = { leaf: P.leafGive, blade: P.bladeGive };
	const rand = mulberry32( seed );
	const stems = 5;
	const dirH = _dirH;
	for ( let i = 0; i < stems; i ++ ) {

		const a = i * 2.39996 + rand() * 0.6;
		const r0 = 0.05 + rand() * 0.22;
		const base = new THREE.Vector3( Math.cos( a ) * r0, 0, Math.sin( a ) * r0 );
		const ht = 1.1 + rand() * 1.0;
		const lean = new THREE.Vector3( Math.cos( a ), 0, Math.sin( a ) ).multiplyScalar( 0.08 + rand() * 0.1 );
		const top = base.clone().add( new THREE.Vector3( 0, ht, 0 ) ).addScaledVector( lean, ht );
		const ph = rand();
		const sd = rand();
		const pts: THREE.Vector3[] = [];
		for ( let k = 0; k <= 4; k ++ ) pts.push( base.clone().lerp( top, k / 4 ) );
		h.still();
		h.tube( pts, { radius: ( f ) => 0.028 - 0.012 * f, radial: 5, part: HERB_PART.HELICONIA, age: 0.3, seed: sd, phase: ph, s0: 0, s1: 0.55 } );
		// distichous leaves: alternate sides of one plane per stem
		const plane = rand() * Math.PI;
		const nl = 3 + Math.floor( rand() * 2 );
		for ( let k = 0; k < nl; k ++ ) {

			const side = k % 2 ? 1 : - 1;
			const az = plane + ( side > 0 ? 0 : Math.PI ) + ( rand() - 0.5 ) * 0.3;
			dirH.set( Math.cos( az ), 0, Math.sin( az ) );
			const at = base.clone().lerp( top, 0.45 + 0.5 * ( k / nl ) );
			const age = k === 0 && rand() < 0.5 ? 0.95 : 0.2 + rand() * 0.4;
			const Lp = 0.15 + rand() * 0.15;
			const lp = petiolePoints( at, dirH, Lp, 1.2, 1.0, 3 );
			const L = 0.8 + rand() * 0.5;
			const pitch = ( age > 0.9 ? - 0.4 : 0.85 + rand() * 0.3 );
			const bend = ( age > 0.9 ? 1.4 : 0.9 + rand() * 0.5 );
			const joint = lp[ lp.length - 1 ];
			h.leaf( lp[ 0 ], joint, dirH, pitch - bend * 0.5, L, give );
			h.tube( lp, { radius: () => 0.01, radial: 3, part: HERB_PART.HELICONIA, age, seed: sd, phase: ph, s0: 0.5, s1: 0.6 } );
			h.blade( {
				attach: joint, dirH, pitch, bend,
				L, W: L * 0.15, yBack: 0, env: paddleEnv, cup: 0.25, roll: ( rand() - 0.5 ) * 0.6, wave: 0.02,
				segsY: 7, segsX: 1, part: HERB_PART.HELICONIA, age, seed: rand(), phase: ph, s0: 0.6, flutter: 0.6,
			} );

		}

		// inflorescence on some stems: an upright zig-zag of boat-shaped bracts above the leaves
		if ( rand() < 0.6 ) {

			h.still();
			const nb = 6 + Math.floor( rand() * 3 );
			const H0 = top.clone();
			const Lax = 0.45 + rand() * 0.15;
			const baz = plane + Math.PI * 0.5;
			for ( let k = 0; k < nb; k ++ ) {

				const f = k / ( nb - 1 );
				const at = H0.clone().add( new THREE.Vector3( 0, Lax * f * 0.9 + 0.04, 0 ) );
				const az = baz + ( k % 2 ? 0 : Math.PI );
				dirH.set( Math.cos( az ), 0, Math.sin( az ) );
				const L = 0.22 * ( 1 - 0.45 * f );
				h.blade( {
					attach: at, dirH, pitch: 0.5, bend: - 0.35, L, W: L * 0.3, yBack: 0, env: ( y ) => Math.sin( Math.PI * Math.min( 1, 0.15 + y * 0.9 ) ) * 1.02 + 0.05,
					cup: 1.2, segsY: 3, segsX: 1, part: HERB_PART.BRACT, age: f, seed: rand(), phase: ph, s0: 0.62, flutter: 0.05,
				} );

			}

			const ax = [ H0.clone(), H0.clone().add( new THREE.Vector3( 0, Lax, 0 ) ) ];
			h.tube( ax, { radius: () => 0.009, radial: 3, part: HERB_PART.BRACT, age: 0, seed: sd, phase: ph, s0: 0.6, s1: 0.65 } );

		}

	}

}

function strelitzia( h: HerbBuilder, seed: number ): void {

	const P = HERBS.strelitzia, give = { leaf: P.leafGive, blade: P.bladeGive };
	const rand = mulberry32( seed );
	const dirH = _dirH;
	const n = 11;
	for ( let i = 0; i < n; i ++ ) {

		// fan: mostly in one plane (distichous), spread a little
		const side = i % 2 ? 1 : - 1;
		const az = 0.3 + ( side > 0 ? 0 : Math.PI ) + ( rand() - 0.5 ) * 0.9;
		dirH.set( Math.cos( az ), 0, Math.sin( az ) );
		const age = i === 9 ? 0.95 : 0.2 + rand() * 0.5;
		const Lp = 0.55 + rand() * 0.45;
		const origin = new THREE.Vector3( ( rand() - 0.5 ) * 0.12, 0.02, ( rand() - 0.5 ) * 0.12 );
		const pts = petiolePoints( origin, dirH, Lp, 1.45, ( age > 0.9 ? 0.6 : 1.15 ) + rand() * 0.2, 4 );
		const L = 0.45 + rand() * 0.2;
		const ph = rand();
		const tubeSeed = rand();
		const pitch = ( age > 0.9 ? 0.2 : 1.0 + rand() * 0.3 );
		const bend = 0.25 + rand() * 0.2;
		const joint = pts[ pts.length - 1 ];
		h.leaf( pts[ 0 ], joint, dirH, pitch, L, give );
		h.tube( pts, { radius: ( f ) => 0.012 - 0.004 * f, radial: 3, part: HERB_PART.STRELITZIA, age, seed: tubeSeed, phase: ph, s0: 0, s1: 0.5 } );
		h.blade( {
			attach: joint, dirH, pitch, bend,
			L, W: L * 0.2, yBack: 0, env: paddleEnv, cup: 0.2, roll: ( rand() - 0.5 ) * 0.5, wave: 0.02,
			segsY: 5, segsX: 1, part: HERB_PART.STRELITZIA, age, seed: rand(), phase: ph, s0: 0.5, flutter: 0.2,
		} );

	}

	h.still();
	const flowers = 2 + Math.floor( rand() * 2 );
	for ( let i = 0; i < flowers; i ++ ) {

		const az = rand() * Math.PI * 2;
		dirH.set( Math.cos( az ), 0, Math.sin( az ) );
		const base = new THREE.Vector3( ( rand() - 0.5 ) * 0.15, 0.02, ( rand() - 0.5 ) * 0.15 );
		const top = base.clone().add( new THREE.Vector3( dirH.x * 0.08, 0.85 + rand() * 0.3, dirH.z * 0.08 ) );
		const ph = rand();
		h.tube( [ base, base.clone().lerp( top, 0.5 ), top ], { radius: () => 0.01, radial: 3, part: HERB_PART.STRELITZIA, age: 0.3, seed: rand(), phase: ph, s0: 0, s1: 0.55 } );
		// spathe: a boat-shaped beak held level
		h.blade( {
			attach: top, dirH, pitch: 0.12, bend: 0.15, L: 0.19, W: 0.022, yBack: 0.1, env: ( y ) => Math.sin( Math.PI * Math.min( 1, 0.1 + y * 0.95 ) ) * 1.05 + 0.08,
			cup: 1.5, segsY: 4, segsX: 1, part: HERB_PART.BIRD, age: 0, seed: rand(), phase: ph, s0: 0.55, flutter: 0.02,
		} );
		// orange sepals fanning up and forward out of the beak, the blue tongue among them
		const at = top.clone().addScaledVector( dirH, 0.05 ).add( new THREE.Vector3( 0, 0.02, 0 ) );
		for ( let k = 0; k < 3; k ++ ) {

			const a2 = az + ( k - 1 ) * 0.35;
			const d2 = new THREE.Vector3( Math.cos( a2 ), 0, Math.sin( a2 ) );
			h.blade( {
				attach: at, dirH: d2, pitch: 1.0 + ( rand() - 0.5 ) * 0.3, bend: - 0.3, L: 0.11 + rand() * 0.03, W: 0.012, yBack: 0, env: ( y ) => Math.sin( Math.PI * Math.min( 1, 0.2 + y * 0.8 ) ) + 0.1,
				cup: 0.3, segsY: 2, segsX: 1, part: HERB_PART.BIRD, age: 0.5, seed: rand(), phase: ph, s0: 0.6, flutter: 0.05,
			} );

		}

		h.blade( {
			attach: at, dirH, pitch: 0.55, bend: 0.1, L: 0.09, W: 0.008, yBack: 0, env: () => 0.9,
			cup: 0.4, segsY: 2, segsX: 1, part: HERB_PART.BIRD, age: 1, seed: rand(), phase: ph, s0: 0.6, flutter: 0.05,
		} );

	}

}

const BUILD: Record<HerbSpecies, ( h: HerbBuilder, seed: number ) => void> = { monstera, elephantEar, heliconia, strelitzia };

/** The herb of `species` and `seed`'s record at `level`: at NEAR tidewater's build of the species
 * for `seed`, value for value, with the kind's attributes beside it; and its height (m: the near
 * level's). */
export function herbRecord( species: HerbSpecies, seed: number, level: Level = NEAR ): { record: CanopyBuilder; height: number } {

	const h = new HerbBuilder( level );
	BUILD[ species ]( h, seed );
	const b = h.b;
	// each vertex's share of the clump's height: the clump bends as one plant from its foot, both
	// levels by the near level's height, so they bend alike across the switch
	let height = 0;
	if ( level === NEAR ) for ( let i = 0; i < b.count; i ++ ) height = Math.max( height, b.pos[ i * 3 + 1 ] );
	else height = herbRecord( species, seed, NEAR ).height;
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

/** The herbs of one species at `sites`: their prototypes' draws under `root`, near and far. */
class Herb {

	readonly plants: PlantInstances;
	readonly root: THREE.Group;

	constructor( readonly species: HerbSpecies, sites: readonly ThingSite[], shared: Shared ) {

		const P = HERBS[ species ];
		const near = P.seeds.map( ( seed ) => herbRecord( species, seed, NEAR ) );
		const far = P.seeds.map( ( seed ) => herbRecord( species, seed, FAR ) );
		const draws: PlantDraw[] = near.flatMap( ( n, k ) => levelDraws( 0, k, n.record.geometry( `${ species } ${ k } near`, () => true, LAYOUT, INTERLEAVE ), far[ k ].record.geometry( `${ species } ${ k } far`, () => true, LAYOUT, INTERLEAVE ), false ) );
		const reaches = near.map( ( n ) => reach( n.record ) );
		const plants = sites.map( ( site ): PlantInstance => ( {
			prototype: site.prototype, x: site.x, y: site.y, z: site.z, yaw: site.yaw,
			height: near[ site.prototype ].height * site.scale, scale: site.scale, girth: site.scale, limb: site.scale,
			lean: 0, bow: 0, load: P.load,
			width: P.leaf * site.scale, reach: reaches[ site.prototype ] * site.scale,
			// the clump's seed (HerbMaterials.ts: its colour and its leaves' cuts)
			look: [ site.tint, 0, 0, 0 ],
		} ) );
		// one material for every draw (all of them fade across the switch)
		let material: THREE.Material | null = null;
		this.plants = new PlantInstances( { name: species, parts: [ species ], draws, plants, share: understoryShare, material: ( _draw, instances ) => material ??= herbMaterial( shared, instances, species ) } );
		[ this.root ] = this.plants.roots;
		// before the terrain, as all the vegetation (the turf it covers then fails the depth test)
		for ( const mesh of this.root.children ) mesh.renderOrder = - 1;

	}

}

/** The herbs of a species in the scene, as one vegetation kind. No tier changes its cost and it keeps
 * no history. */
export const herbDrawn = ( placed: PlacedThing & { name: HerbSpecies } ): DrawnThing => ( {
	placed,
	build( sites, { shared } ) {

		const { plants, root } = new Herb( placed.name, sites, shared );
		return { plants, kinds: [ { name: placed.name, root, prepass: true, shadowFilter: 'vegetation', sunCaster: true, rainBake: true, cost: 'understoryDensity', testMode: 'stateless' } ] };

	},
} );

/*!
 * Adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater),
 * src/world/vegetation/PlantGeometry.js (addStem, addIcosphere, the coconut palm: palmRadius,
 * palmRootLumps, palmFrondParams, addPalmCrown, buildPalmNear, buildPalmFar).
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import * as THREE from 'three/webgpu';
import { AIR_DENSITY, CROWN_DRAG, PLANT_PART, PlantInstances, REFERENCE_SPEED, levelDraws, logLaw, type BarkMaps, type PlantDraw, type PlantInstance, type VegetationKind, type Shared, BRANCH_ATTRIBUTES, CanopyBuilder, addFrond, branchValues, frondRachis, smooth, sprayValues } from '../../render/index.ts';
import { mulberry32 } from '../../render/data.ts';
import { PALM_PARTS, palmMaterials } from './PalmMaterials.ts';
import type { PalmSite } from './PlantSites.ts';

// The coconut palm, built from tidewater's coconut palm (its code, adapted).
//
// A tall ringed trunk, flared and buttressed at its foot, with a boot of old leaf bases under a
// crown of 18 pinnate fronds a golden angle apart: the young ones standing up, the mature ones arching
// out and drooping toward the tip, the two oldest hanging down the trunk; a cluster of six coconuts
// under the crown.
//
// The form (`palmRecord`), as tidewater's palm builds it, value for value
// (tools/island/verify-plant-shapes.mjs compares the two): the trunk a tube of PALM.height (10 m)
// whose rings carry their share of the height u (`addStem`: ten sides; radius 0.155 + 0.045 ( 1 - u )
// m, flared to about 0.39 m at the foot, a little wavy, with the boot's swelling at the top and
// lumps of roots round the foot); the crown in its own frame about the trunk's top, each frond
// (vegetation/Frond.ts `addFrond`, 8 rows along and 2 across each wing) 3.3 to 5.9 m long, from
// 0.14 m off the trunk's axis, its leaflets 0.23 of its length at most past its bare stalk; the
// coconuts (`addIcosphere`) 0.12 to 0.16 m, 0.3 to 0.65 m below the crown's centre. One stream,
// seeded by the prototype's seed (PALM.seeds), draws all of it in tidewater's order. The leaflets
// are cut in the shader (PalmMaterials.ts).
// The far level (`palmRecord( seed, true )`) is tidewater's own far palm: a five-sided trunk of
// five rings and no cap, no coconuts, 14 of the fronds (the same stream) of 3 rows and one cell
// across each wing, the leaflets 1.15 times as long; switched by the trunk's width
// (vegetation/Lod.ts LEVEL_SWITCH).
// The prototype stands in the trunk's height: the crown lifted by PALM.height onto the trunk's top
// (`standing`), the record untouched. A palm is its prototype's instance, leaning by the plant's
// lean and bow (vegetation/PlantInstances.ts `stemAxis`, the trunk a tube that follows it), the
// crown riding the top unturned (tidewater tilts it by half the top's slope). tidewater shears a
// palm's top a share l of its height H out, its trunk straight or curving back upright toward the
// top by a curve c (VegNodes.js vegPlantDeform); `palmBend` gives the lean, the bow and the trunk's
// length along its axis that put the top where tidewater's is, H up and l H out, and match its
// slope there.
// What the palm carries beyond tidewater's record, per vertex (`vertexValues`): where it hangs
// (`plantPart`: the trunk its share of the height, on the tube; the crown at the top), its sway
// (`leafSway`), its frond's limbs (TreeMesh.ts BRANCH_ATTRIBUTES), the trunk its tangent round it (the
// bark's normal map) and the crown its record's `mat` (`frond`: part, age, the leaflets' length,
// seed) for its colour and its cut.
// The wind, in four layers (Deform.ts): the palm bends from its foot as one plant, its load the
// crown's drag over the trunk's stiffness (`palmLoad`); each frond bends about its foot as a branch
// (`branchBend`), its outer half again as a spray (`sprayBend`); the leaflets flutter on their
// frond's phase by their share across the wing (tidewater's flutter weight). The yields and the
// flutter are starting values, to be set on the plant bed.
// Drawn as instances (vegetation/PlantInstances.ts), two vegetation kinds: the trunks (an ordinary
// shadow) and the crowns (the vegetation's shadow filter and prepass), at the island's palms on its
// beaches (IslandPlants.ts) and the plant bed's (PlantBed.ts).

/** The palm: its prototypes' seeds (tidewater's 11 and one more), the record's trunk height (m),
 * the trunk's diameter for its load (m, at scale 1: tidewater's radius halfway up), the wind's
 * starting values. */
export const PALM = {
	seeds: [ 11, 7 ] as const,
	height: 10,
	trunk: 0.355,
	// how far the crown's fronds reach from its axis (m, at scale 1): its longest arching out, about
	// (`palmCrown`)
	reach: 5,
	wind: {
		// the yields ( 1 - stiffness ) of a frond on the crown and of its outer half on the frond
		// (Deform.ts branchBend, sprayBend)
		frond: 0.35, outer: 0.5,
		// the leaflets' flutter in a gust's core at a wing's edge (m: Deform.ts leafFlutter's A_l)
		flutter: 0.05,
	},
};

// The trunk's wood: a round modulus for a coconut palm's stem (Pa), our starting value.
const TRUNK_MODULUS = 10e9;

/** tidewater's part ids (PlantGeometry.js PART), the record's `mat` x. */
export const PALM_PART = { stem: 0, frond: 1, coconut: 5 } as const;

const _up = new THREE.Vector3( 0, 1, 0 );
const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();

/** A trunk's ring tangent at angle a round it: round it toward growing u, its bitangent down
 * (vegetation/CanopyMesh.ts ringTangent's convention). */
const ringTangent = ( a: number ) => [ - Math.sin( a ), 0, Math.cos( a ), - 1 ];

/** tidewater's stem (PlantGeometry.js addStem): rings at the height shares `rows`, of `radius( u )`
 * (times 1 + lumps( u, a )), a cap over the top. */
function addStem( b: CanopyBuilder, o: { radial: number; rows: readonly number[]; radius: ( u: number ) => number; Hgeo: number; mat: readonly number[]; cap?: boolean; texU?: number; lumps?: ( ( u: number, a: number ) => number ) | null } ): void {

	const { radial, rows, radius, Hgeo, mat, cap = true, texU = 1, lumps = null } = o;
	const start = b.count;
	for ( let j = 0; j < rows.length; j ++ ) {

		const u = rows[ j ];
		const r = radius( u );
		const du = 0.01;
		const dr = ( radius( u + du ) - radius( u - du ) ) / ( 2 * du * Hgeo );
		for ( let i = 0; i <= radial; i ++ ) {

			const a = ( i / radial ) * Math.PI * 2;
			const c = Math.cos( a ), s = Math.sin( a );
			const rl = lumps ? r * ( 1 + lumps( u, a ) ) : r;
			_v0.set( c * rl, u * Hgeo, s * rl );
			_v1.set( c, - dr, s ).normalize();
			b.vertex( _v0, _v1, ( i / radial ) * texU, u, [ u, 0, 0, 0 ], mat, null, ringTangent( a ) );

		}

	}
	for ( let j = 0; j < rows.length - 1; j ++ ) {

		for ( let i = 0; i < radial; i ++ ) {

			const a = start + j * ( radial + 1 ) + i;
			const c = a + radial + 1;
			b.quad( a, c, c + 1, a + 1 );

		}

	}
	if ( cap ) {

		const uTop = rows[ rows.length - 1 ];
		const top = b.vertex( _v0.set( 0, uTop * Hgeo, 0 ), _up, 0.5, uTop, [ uTop + 0.015, 0, 0, 0 ], mat, null, ringTangent( 0 ) );
		const ring = start + ( rows.length - 1 ) * ( radial + 1 );
		for ( let i = 0; i < radial; i ++ ) b.tri( ring + i, top, ring + i + 1 );

	}

}

/** tidewater's coconut (PlantGeometry.js addIcosphere): an icosahedron of `radii` about `center`,
 * its corners shared. */
function addIcosphere( b: CanopyBuilder, center: THREE.Vector3, radii: THREE.Vector3, mat: readonly number[], veg: readonly number[] ): void {

	const g = new THREE.IcosahedronGeometry( 1, 0 );
	const p = g.attributes.position;
	const map = new Map<string, number>();
	const idx: number[] = [];
	for ( let i = 0; i < p.count; i ++ ) {

		_v0.fromBufferAttribute( p, i );
		const key = _v0.x.toFixed( 3 ) + ',' + _v0.y.toFixed( 3 ) + ',' + _v0.z.toFixed( 3 );
		let v = map.get( key );
		if ( v === undefined ) {

			_v1.copy( _v0 ).multiply( radii ).add( center );
			_v2.copy( _v0 ).divide( radii ).normalize();
			v = b.vertex( _v1, _v2, 0.5, 0.5, veg, mat );
			map.set( key, v );

		}
		idx.push( v );

	}
	for ( let i = 0; i < idx.length; i += 3 ) b.tri( idx[ i ], idx[ i + 1 ], idx[ i + 2 ] );
	g.dispose();

}

/** The trunk's radius at height share u (m): tidewater's. */
const palmRadius = ( u: number ) => {

	const y = u * PALM.height;
	let r = 0.155 + 0.045 * ( 1 - u ) + 0.19 * Math.exp( - Math.max( y, 0 ) / 0.42 );
	// a little uneven
	r *= 1 + 0.05 * Math.sin( y * 1.7 ) * ( 1 - u );
	// the boot of leaf bases under the crown
	r += 0.07 * smooth( 0.955, 0.99, u ) - 0.1 * smooth( 0.995, 1.02, u );
	return r;

};

/** The roots' lumps round the flared foot, gone within about 0.6 m: tidewater's. */
const palmRootLumps = ( u: number, a: number ) => {

	const y = Math.max( u * PALM.height, 0 );
	const k = Math.exp( - y / 0.3 );
	return k * ( 0.16 * Math.max( 0, Math.sin( a * 5 + 0.7 ) ) + 0.08 * Math.sin( a * 11 + 2.1 ) );

};

interface Frond {
	a: number; dead: boolean; azimuth: number; elevation: number; bend: number; bendPow: number;
	twist: number; roll: number; length: number; attachY: number; seed: number; phase: number;
}

/** The crown's fronds, youngest first, drawn from `rand` (tidewater's palmFrondParams): both levels
 * draw them alike, so their silhouettes agree. */
function palmFronds( rand: () => number, count: number ): Frond[] {

	const list: Frond[] = [];
	for ( let i = 0; i < count; i ++ ) {

		const a = count > 1 ? i / ( count - 1 ) : 0.5;
		const hanging = count > 10 && i >= count - 2;
		const len = ( 3.8 + 1.5 * smooth( 0, 0.45, a ) ) * ( 0.88 + 0.24 * rand() );
		list.push( {
			a, dead: hanging,
			azimuth: i * 2.39996 + ( rand() - 0.5 ) * 0.4,
			elevation: hanging ? - 1.05 - ( i - ( count - 2 ) ) * 0.25 : 1.0 - 1.25 * Math.pow( a, 0.8 ) + ( rand() - 0.5 ) * 0.3,
			// the rachis arches, most of its bend in its outer half (the tips hang)
			bend: hanging ? 0.35 : 0.55 + 1.15 * a + rand() * 0.4,
			bendPow: hanging ? 1.2 : 1.9 + rand() * 0.5,
			twist: ( rand() - 0.5 ) * 0.45,
			roll: ( rand() - 0.5 ) * ( hanging ? 0.4 : 0.9 ),
			length: hanging ? len * 0.9 : len,
			attachY: 0.32 - 0.5 * a,
			seed: rand(),
			phase: rand(),
		} );

	}
	return list;

}

type Limbs = ReturnType<typeof branchValues>;
const NONE = branchValues();

/** What the record's next vertices carry beyond tidewater's (see the header): the frond's limbs, as
 * the crown builds it (`addCrown`). */
interface Carry { frond: Limbs; outer: Limbs; split: number }

/** The crown's fronds into `b` (tidewater's addPalmCrown), each frond's limbs set in `carry` before
 * it is built: in the prototype's frame (the crown lifted onto the trunk, `standing`). */
function addCrown( b: CanopyBuilder, fronds: readonly Frond[], o: { segs: number; cross: number; leafScale?: number }, carry: Carry ): void {

	const { segs, cross, leafScale = 1 } = o;
	const lift = new THREE.Vector3( 0, PALM.height, 0 );
	for ( const f of fronds ) {

		const origin = new THREE.Vector3( Math.cos( f.azimuth ) * 0.14, f.attachY, Math.sin( f.azimuth ) * 0.14 );
		const Lf = f.length;
		const frond = {
			origin, azimuth: f.azimuth, elevation: f.elevation, bend: f.bend, bendPow: f.bendPow, twist: f.twist, roll: f.roll, length: Lf,
			segs, cross,
			// the leaflets start past the bare stalk (about a fifth of the frond), longest a third of
			// the way out (0.77 to 1.37 m on the near level), shortening to the tip
			leafLen: ( s: number ) => leafScale * 0.23 * Lf * ( smooth( 0.14, 0.3, s ) * ( 1 - 0.68 * smooth( 0.35, 1.0, s ) ) ),
			leafAngle: ( s: number ) => 1.1 - 0.5 * s,
			// the two rows hang from the rachis in a V (keeled), steeper toward the tip and on old fronds
			droop: ( s: number ) => ( f.dead ? 1.3 : 0.88 + 0.35 * f.a ) + 0.45 * s,
			curl: f.dead ? 0.15 : 0.45,
			part: PALM_PART.frond,
			age: f.dead ? 1 : f.a * 0.55,
			seed: f.seed, phase: f.phase,
			flutter: f.dead ? 0.3 : 1,
			minWidth: 0.045,
		};
		// the frond bends from its foot; its outer half from its middle
		const rachis = frondRachis( frond ).map( ( p ) => p.add( lift ) );
		carry.frond = branchValues( rachis[ 0 ], rachis[ segs ], PALM.wind.frond );
		carry.outer = sprayValues( carry.frond, midpoint( rachis ), rachis[ segs ], PALM.wind.outer );
		carry.split = 0.5;
		addFrond( b, frond );

	}
	carry.frond = carry.outer = NONE;
	carry.split = Infinity;

}

/** The point halfway along a polyline of equal steps. */
function midpoint( pts: readonly THREE.Vector3[] ): THREE.Vector3 {

	const x = 0.5 * ( pts.length - 1 ), i = Math.min( pts.length - 2, Math.floor( x ) );
	return pts[ i ].clone().lerp( pts[ i + 1 ], x - i );

}

/** The palm's own attributes at a point of the record (`CanopyBuilder.values`): see the header. */
function vertexValues( p: THREE.Vector3, veg: readonly number[], mat: readonly number[], carry: Carry ): Record<string, readonly number[]> {

	const stem = mat[ 0 ] === PALM_PART.stem;
	// the trunk's share of the height; the crown hangs from the top
	const eta = stem ? Math.min( 1, Math.max( 0, p.y / PALM.height ) ) : 1;
	return {
		[ PLANT_PART ]: stem ? [ Math.max( 0, p.y / PALM.height ), 1 ] : [ 1, 0 ],
		leafSway: [ eta * eta, PALM.wind.flutter * veg[ 2 ], veg[ 3 ], eta ],
		...( veg[ 1 ] >= carry.split ? carry.outer : carry.frond ),
		frond: mat,
	};

}

/** The palm of `seed`'s record: tidewater's buildPalmNear( seed ), value for value, or with `far`
 * its buildPalmFar( seed ); the kind's attributes beside it. */
export function palmRecord( seed: number, far = false ): CanopyBuilder {

	const rand = mulberry32( seed );
	const b = new CanopyBuilder();
	const carry: Carry = { frond: NONE, outer: NONE, split: Infinity };
	b.values = ( p, veg, mat ) => vertexValues( p, veg, mat, carry );
	const stem = [ PALM_PART.stem, 0, 0, 0 ];
	if ( far ) {

		addStem( b, { radial: 5, rows: [ - 0.03, 0.03, 0.2, 0.6, 1.0 ], radius: palmRadius, Hgeo: PALM.height, mat: stem, cap: false } );
		const fronds = palmFronds( rand, 18 ).filter( ( _f, i ) => i !== 1 && i !== 5 && i !== 9 && i !== 13 );
		addCrown( b, fronds, { segs: 3, cross: 1, leafScale: 1.15 }, carry );
		return b;

	}
	const rows = [ - 0.03, 0, 0.015, 0.04, 0.08, 0.14, 0.22, 0.32, 0.43, 0.54, 0.65, 0.76, 0.86, 0.94, 0.975, 0.992, 1.005 ];
	addStem( b, { radial: 10, rows, radius: palmRadius, Hgeo: PALM.height, mat: stem, lumps: palmRootLumps } );
	// the coconuts under the crown (in the crown's frame)
	const nuts = 6;
	for ( let i = 0; i < nuts; i ++ ) {

		const az = i * 2.39996 + rand() * 0.5;
		const rr = 0.2 + rand() * 0.1;
		const c = new THREE.Vector3( Math.cos( az ) * rr, - 0.3 - rand() * 0.35, Math.sin( az ) * rr );
		const s = 0.12 + rand() * 0.035;
		addIcosphere( b, c, new THREE.Vector3( s, s * 1.12, s ), [ PALM_PART.coconut, rand(), 0, i / nuts ], [ 1, 0, 0, 0 ] );

	}
	addCrown( b, palmFronds( rand, 18 ), { segs: 8, cross: 2 }, carry );
	return b;

}

/** The record's positions with the crown lifted by the trunk's height onto its top: the
 * prototype's. */
function standing( b: CanopyBuilder ): Float32Array {

	const out = Float32Array.from( b.pos );
	for ( let i = 0; i < b.count; i ++ ) if ( b.mat[ i * 4 ] !== PALM_PART.stem ) out[ i * 3 + 1 ] += PALM.height;
	return out;

}

/** The crown's extent in its frame (m, at scale 1): its reach from the axis, its half height and its
 * centre's height over the trunk's top. */
function crownOf( b: CanopyBuilder ): { reach: number; half: number; centre: number } {

	let reach = 0, lo = Infinity, hi = - Infinity;
	for ( let i = 0; i < b.count; i ++ ) {

		if ( b.mat[ i * 4 ] === PALM_PART.stem ) continue;
		reach = Math.max( reach, Math.hypot( b.pos[ i * 3 ], b.pos[ i * 3 + 2 ] ) );
		lo = Math.min( lo, b.pos[ i * 3 + 1 ] );
		hi = Math.max( hi, b.pos[ i * 3 + 1 ] );

	}
	return { reach, half: ( hi - lo ) / 2, centre: ( hi + lo ) / 2 };

}

/** A palm's wind load, its main bend's load in fair's mean wind (Deform.ts mainBend's lambda_0), as
 * Broadleaf.ts `treeLoad`'s: lambda_0 = F0 H^2 / EI0, the crown's drag over the trunk's stiffness at
 * its foot. The trunk: a solid round section of PALM.trunk times `scale` (EI0 = E pi D^4 / 64, E
 * TRUNK_MODULUS). The crown: the ellipse of its reach and half height times `scale`, loaded by F0 =
 * 0.5 rho C_D A U^2 (Deform.ts CROWN_DRAG), U fair's mean wind at its centre by the log law. */
function palmLoad( height: number, scale: number, crown: { reach: number; half: number; centre: number } ): number {

	const D = PALM.trunk * scale;
	const stiffness = TRUNK_MODULUS * Math.PI / 64 * D ** 4;
	const area = Math.PI * crown.reach * crown.half * scale * scale;
	const u = REFERENCE_SPEED * logLaw( height + crown.centre * scale );
	const drag = 0.5 * AIR_DENSITY * CROWN_DRAG.c * Math.pow( u, 2 + CROWN_DRAG.v ) * area;
	return drag * height * height / stiffness;

}

/** The trunk's length along its axis (m), lean (rad) and bow (m) of a palm whose top tidewater sets
 * `height` up and `lean` of it out, the trunk straight or curving back upright by `curve` (0..1): the
 * top where tidewater's is, and its slope there to first order (PlantInstances.ts stemAxis, for a
 * trunk h: out( 1 ) = h sin( lean ) + bow = lean H and up( 1 ) = h cos( lean ) - 0.35 bow = H, the
 * slope ( h sin( lean ) + 2.5 bow ) / H against tidewater's lean ( 1 - curve )). */
export function palmBend( height: number, lean: number, curve: number ): { length: number; lean: number; bow: number } {

	const bow = - 2 / 3 * curve * lean * height;
	const out = lean * ( 1 + 2 / 3 * curve ) * height, up = height + 0.35 * bow;
	return { length: Math.hypot( out, up ), lean: Math.atan2( out, up ), bow };

}

// the trunk's and the crown's layouts beside the record's normal and uv: the crown's limbs and
// values in one interleaved buffer (WebGPU binds at most eight vertex buffers to a pipeline)
const TRUNK_LAYOUT = { leafSway: 4, [ PLANT_PART ]: 2, tangent: 4 };
const CROWN_INTERLEAVE = [ ...Object.keys( BRANCH_ATTRIBUTES ), 'frond' ];
const CROWN_LAYOUT = { leafSway: 4, [ PLANT_PART ]: 2, ...BRANCH_ATTRIBUTES, frond: 4 };

/** The palms at `sites`: their prototypes' draws under `trunks` and `crowns`, near and far, in their
 * surfaces (PalmMaterials.ts: the bark's maps, made once). */
export class Palm {

	readonly plants: PlantInstances;
	readonly trunks: THREE.Group;
	readonly crowns: THREE.Group;

	constructor( sites: readonly PalmSite[], surfaces: { shared: Shared; bark: BarkMaps } ) {

		const draws: PlantDraw[] = [];
		const crowns = PALM.seeds.map( ( seed, k ) => {

			const near = palmRecord( seed ), far = palmRecord( seed, true );
			const nearAt = standing( near ), farAt = standing( far );
			const isStem = ( part: number ) => part === PALM_PART.stem;
			draws.push( ...levelDraws( 0, k,
				near.geometry( `palm trunk ${ k } near`, isStem, TRUNK_LAYOUT, [], nearAt ),
				far.geometry( `palm trunk ${ k } far`, isStem, TRUNK_LAYOUT, [], farAt ), true ) );
			draws.push( ...levelDraws( 1, k,
				near.geometry( `palm crown ${ k } near`, ( part ) => ! isStem( part ), CROWN_LAYOUT, CROWN_INTERLEAVE, nearAt ),
				far.geometry( `palm crown ${ k } far`, ( part ) => ! isStem( part ), CROWN_LAYOUT, CROWN_INTERLEAVE, farAt ), false ) );
			return crownOf( near );

		} );
		const plants = sites.map( ( site ): PlantInstance => {

			const crown = crowns[ site.prototype ];
			// the trunk stretched to its length along the leaning axis, the top at the site's height
			const bend = palmBend( site.height, site.lean, site.curve );
			return {
				prototype: site.prototype, x: site.x, y: site.y, z: site.z, yaw: site.yaw,
				height: bend.length, scale: bend.length / PALM.height, girth: site.scale, limb: site.scale,
				lean: bend.lean, bow: bend.bow, load: palmLoad( site.height, site.scale, crown ),
				width: PALM.trunk * site.scale, reach: crown.reach * site.scale,
				// the palm's seed (PalmMaterials.ts: its colours, its hanging fronds) and its trunk's
				// length (the bark's metres up it)
				look: [ site.tint, bend.length, 0, 0 ],
			};

		} );
		this.plants = new PlantInstances( { name: 'Palm', parts: PALM_PARTS, draws, plants, material: palmMaterials( surfaces ) } );
		[ this.trunks, this.crowns ] = this.plants.roots;
		// before the terrain, as all the vegetation (the turf it covers then fails the depth test)
		for ( const mesh of this.crowns.children ) mesh.renderOrder = - 1;

	}

}

/** A palm's crown as `Palm` draws it, from its site: the trunk's top `lean` of its height out
 * along its turn and its height over the foot (`palmBend`'s curve ends there), and the fronds'
 * reach round it (m). What a bird flies over and keeps from under (life/birds/BirdAir.ts). */
export function palmCrown( site: PalmSite ): { x: number; z: number; height: number; reach: number } {

	const out = site.lean * site.height;
	return { x: site.x + Math.cos( site.yaw ) * out, z: site.z + Math.sin( site.yaw ) * out, height: site.height, reach: PALM.reach * site.scale };

}

/** The palm's two vegetation kinds: the trunks (an ordinary shadow) and the crowns. No tier changes
 * their cost and they keep no history. */
export function palmKinds( palms: Palm ): VegetationKind[] {

	return [
		{ name: 'palm', root: palms.trunks, prepass: false, shadowFilter: 'ordinary', sunCaster: true, rainBake: true, mirrored: true, cost: 'detailDistance', testMode: 'stateless' },
		{ name: 'palm crowns', root: palms.crowns, prepass: true, shadowFilter: 'vegetation', sunCaster: true, rainBake: true, mirrored: true, cost: 'detailDistance', testMode: 'stateless' },
	];

}

/*!
 * Adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater), src/world/wildlife/CritterShapes.js.
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import * as THREE from 'three/webgpu';

// The shore's crustaceans and the one mesh all of them share.
//
// Every species is built on the same vertices and triangles, so one instanced draw draws them all,
// as tidewater's beach critters are (4811ba4): a body, a grid of NU x NV vertices and two poles
// whose rest shape is the species' own (a storage buffer, read by the vertex's index), and LIMBS
// limbs, parametric tubes that the vertex stage poses from the species' limb table and the
// instance's gait (CritterMaterial.ts). The species: the horned ghost crab, the land hermit crab in
// its turban shell and the ghost crab's burrow (a hole in a fan of dug-out sand) are tidewater's;
// the coconut crab and the ornate spiny lobster are built on the same template.
//
// Units: the species' own (`UNIT`): a crab's carapace width, the hermit crab's shell, the burrow's,
// the coconut crab's and the lobster's whole body length. The instance's scale is that unit in
// metres. Frame: +z the animal's front, +x its left, y up, the origin on the ground under the body.
//
// A limb takes its role from its species' table, not from its place in it (tidewater's legs, claws
// and eyestalks were its slots 0-7, 8-9 and 10-11): a walking leg, a claw (a cheliped, its hand as
// large as the table says), an eyestalk, an antenna or none (a limb of no length at its root). So
// the lobster's front walking legs take the claws' slots and its antennae the eyestalks', and the
// coconut crab's antennae a pair of walking legs' (its fifth legs are hidden under its carapace).
// Every limb has STATIONS rings of four vertices over its three segments and a tip; each station's
// radius is the limb's radius times the table's profile at it, so a claw's hand, an eyestalk's eye
// and an antenna's taper are the table's numbers alone. A limb is closed but at its root, whose
// ring lies inside the body (the joint's first station), which is why the lobster, though it lives
// in the sea, needs no tools/island/verify-appendages.mjs check: that check is for the sea's
// species' fins (SeaSpecies.ts), grown from their own outlines, and reads only those.
//
// Two vec4 a body vertex and species (the storage buffer):
//   A the rest position, u (round the body)
//   B the rest normal, v (from the first pole to the second)
// A limb's vertex carries aLimb ( the limb, the station, its segment, t along it; the tip's t is
// -1, for the table's ) and aRing ( cos, sin ) round it; a body vertex has aLimb.x = -1.

/** The species, their index in the instance's record. */
export const CRITTER = { GHOST: 0, HERMIT: 1, BURROW: 2, COCONUT: 3, LOBSTER: 4 } as const;
export type CritterKind = typeof CRITTER[ keyof typeof CRITTER ];
/** A limb's role (its table's `role`). */
export const ROLE = { NONE: 0, LEG: 1, CLAW: 2, STALK: 3, ANTENNA: 4 } as const;

/** The body's grid: round it and along it. */
export const NU = 16, NV = 24;
export const BODY_VERTS = NU * NV + 2;
/** The limbs a species has (a role of none for one it lacks). */
export const LIMBS = 12;
/** A limb's stations ( segment, t along it ): three segments from the body out to the tip. */
export const STATIONS: readonly ( readonly [ number, number ] )[] = [ [ 0, 0 ], [ 0, 0.5 ], [ 1, 0 ], [ 1, 0.5 ], [ 2, 0 ], [ 2, 0.45 ], [ 2, 1 ] ];
/** The vec4 a limb takes in the table: ( root xyz, azimuth ), ( the segments' lengths, radius ),
 * ( role, gait phase, the tip's t along the last segment, a leg's rise ), the stations' radius
 * profile ( 0-3 ), ( 4-6, spare ). The azimuth is the limb's direction in the horizontal plane: 0
 * the animal's left (+x), pi / 2 its front (+z); a leg's rise is its first segment's elevation
 * (rad) at rest. */
export const LIMB_VEC4 = 5;

const spow = ( x: number, e: number ) => Math.sign( x ) * Math.pow( Math.abs( x ), e );
type Profile = readonly ( readonly [ number, number ] )[];
const prof = ( pts: Profile, x: number ): number => {

	if ( x <= pts[ 0 ][ 0 ] ) return pts[ 0 ][ 1 ];
	for ( let i = 1; i < pts.length; i ++ ) {

		if ( x <= pts[ i ][ 0 ] ) {

			const a = pts[ i - 1 ], b = pts[ i ], t = ( x - a[ 0 ] ) / ( b[ 0 ] - a[ 0 ] );
			return a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * ( t * t * ( 3 - 2 * t ) );

		}

	}
	return pts[ pts.length - 1 ][ 1 ];

};

// ---- bodies: ( u round, v from the first pole to the second ) -> ( x, y, z )

type Body = ( u: number, v: number ) => [ number, number, number ];

// the ghost crab: tidewater's, squarish, wider than long, a convex top, a flat underside and a
// straight front edge (v from the top pole to the bottom)
const carapace: Body = ( u, v ) => {

	const W = 0.5, L = 0.43, HT = 0.2, HB = 0.1;
	const th = u * Math.PI * 2, cu = Math.cos( th ), su = Math.sin( th );
	const phi = v * Math.PI, rh = Math.pow( Math.sin( phi ), 0.55 ), cy = Math.cos( phi );
	let z = L * spow( cu, 0.35 ) * rh;
	const x = W * spow( su, 0.35 ) * rh * ( 1 - 0.12 * Math.max( 0, - cu ) );
	if ( z > 0 ) z *= 1 - 0.05 * ( 1 - Math.abs( su ) );
	const y = cy > 0 ? HT * spow( cy, 0.6 ) : HB * spow( cy, 0.8 );
	return [ x, y + 0.02 * Math.cos( th ) * rh, z ];

};

// the hermit crab's turban shell: tidewater's, a low spire at the back, a big round body whorl on
// the sand, the aperture facing forward and down
const SHELL_A: Profile = [ [ 0, - 0.9 ], [ 0.15, - 0.7 ], [ 0.35, - 0.42 ], [ 0.55, - 0.12 ], [ 0.72, 0.12 ], [ 0.86, 0.32 ], [ 0.95, 0.46 ], [ 1, 0.5 ] ];
const SHELL_R: Profile = [ [ 0, 0 ], [ 0.15, 0.2 ], [ 0.35, 0.42 ], [ 0.55, 0.62 ], [ 0.72, 0.72 ], [ 0.86, 0.66 ], [ 0.95, 0.44 ], [ 1, 0.18 ] ];
const shell: Body = ( u, v ) => {

	const th = u * Math.PI * 2, a = prof( SHELL_A, v ), r = prof( SHELL_R, v );
	const px = r * Math.sin( th ), py = r * Math.cos( th );
	const t = 0.66, ca = Math.cos( t ), sa = Math.sin( t );
	return [ px, 0.74 - a * sa + py * ca, 0.05 + a * ca + py * sa ];

};

// the burrow: a dark hole ringed by a raised lip, the dug sand fanned out in front (+z), down to
// nothing at its edge (tidewater's shape; its material draws it whole, without his dithered fade).
// The fan sinks under the ground from its middle out (BURROW_SINK), so the terrain covers its outer
// half in a ragged line: an edge on the ground's own surface would fight it for depth, and a whole
// fan reads as a disc on the beach.
export const BURROW_SINK = 0.4;
const burrow: Body = ( u, v ) => {

	const th = u * Math.PI * 2, fan = 1 + 1.4 * Math.max( 0, Math.cos( th ) ) ** 2;
	const r = v < 0.34 ? 0.5 * v / 0.34 : 0.5 + ( v - 0.34 ) / 0.66 * 1.6 * fan;
	const lip = Math.exp( - Math.pow( ( v - 0.4 ) / 0.1, 2 ) ) * 0.2;
	const mound = v > 0.34 ? 0.12 * Math.sin( Math.PI * ( v - 0.34 ) / 0.66 ) * ( fan - 0.6 ) : 0;
	const y = v < 0.34 ? - 0.05 + 0.2 * Math.pow( v / 0.34, 2 ) : lip + mound;
	// (the fan sinks from its middle on, unevenly round, so the ground cuts it in a ragged edge)
	const rag = 0.1 * Math.sin( 3 * th + 1.3 ) + 0.07 * Math.sin( 5 * th + 0.4 );
	const edge = Math.min( 1, Math.max( 0, ( v - 0.5 - rag ) / 0.35 ) );
	return [ r * Math.sin( th ), Math.max( y, 0 ) * 0.9 + 0.01 - BURROW_SINK * edge * edge * ( 3 - 2 * edge ), r * Math.cos( th ) ];

};

// A long body lofted along z, v from the front (+z) to the back: at each station its centre's
// height, half width, half height above and below the centre, and the section's squareness (the
// superellipse's exponent: 2 round, larger squarer). u runs round from the top towards -x, so the
// grid's triangles wind outwards as the other bodies' do.
interface Loft { z: Profile; y: Profile; w: Profile; up: Profile; down: Profile; square: number }
const loft = ( L: Loft, groove: ( v: number, x: number ) => number = () => 0 ): Body => ( u, v ) => {

	const th = u * Math.PI * 2, c = Math.cos( th ), s = Math.sin( th );
	const e = 2 / L.square, w = prof( L.w, v );
	const x = - w * spow( s, e ), h = c > 0 ? prof( L.up, v ) : prof( L.down, v );
	const y = prof( L.y, v ) + h * spow( c, e );
	return [ x, y - ( c > 0 ? groove( v, x ) * c : 0 ), prof( L.z, v ) ];

};

// The coconut crab (unit: its body's length, rostrum to abdomen): a cephalothorax narrow in front
// and swelling behind into the two great rounded gill chambers (from above, a heart), a waist, and
// the rounded abdomen carried tucked down behind it; a groove runs along the top between the gill
// chambers.
const coconut = loft( {
	z: [ [ 0, 0.5 ], [ 0.08, 0.44 ], [ 0.2, 0.32 ], [ 0.45, 0.06 ], [ 0.55, - 0.05 ], [ 0.8, - 0.3 ], [ 1, - 0.46 ] ],
	y: [ [ 0, 0.07 ], [ 0.2, 0.09 ], [ 0.45, 0.1 ], [ 0.55, 0.07 ], [ 0.8, 0.03 ], [ 1, 0 ] ],
	w: [ [ 0, 0.03 ], [ 0.08, 0.12 ], [ 0.2, 0.19 ], [ 0.36, 0.27 ], [ 0.45, 0.26 ], [ 0.52, 0.17 ], [ 0.62, 0.2 ], [ 0.82, 0.2 ], [ 1, 0.03 ] ],
	up: [ [ 0, 0.015 ], [ 0.08, 0.06 ], [ 0.2, 0.1 ], [ 0.38, 0.13 ], [ 0.48, 0.115 ], [ 0.55, 0.07 ], [ 0.75, 0.09 ], [ 1, 0.015 ] ],
	down: [ [ 0, 0.015 ], [ 0.1, 0.05 ], [ 0.45, 0.06 ], [ 0.55, 0.05 ], [ 0.8, 0.06 ], [ 1, 0.015 ] ],
	square: 2.6,
}, ( v, x ) => v > 0.2 && v < 0.48 ? 0.025 * Math.exp( - ( ( x / 0.035 ) ** 2 ) ) : 0 );

// The ornate spiny lobster (unit: its whole length): a cylindrical cephalothorax, the abdomen's six
// segments narrowing to the tail fan, which flattens and widens at the end.
const SEGMENTS = 6, ABDOMEN = [ 0.42, 0.86 ] as const;
const lobsterLoft = loft( {
	z: [ [ 0, 0.5 ], [ 0.05, 0.46 ], [ 0.42, 0.1 ], [ 0.86, - 0.34 ], [ 0.95, - 0.45 ], [ 1, - 0.5 ] ],
	y: [ [ 0, 0.07 ], [ 0.1, 0.075 ], [ 0.42, 0.075 ], [ 0.86, 0.06 ], [ 1, 0.055 ] ],
	w: [ [ 0, 0.03 ], [ 0.05, 0.08 ], [ 0.15, 0.09 ], [ 0.42, 0.085 ], [ 0.86, 0.055 ], [ 0.9, 0.08 ], [ 0.96, 0.11 ], [ 1, 0.02 ] ],
	up: [ [ 0, 0.02 ], [ 0.05, 0.06 ], [ 0.42, 0.065 ], [ 0.86, 0.035 ], [ 0.9, 0.012 ], [ 1, 0.006 ] ],
	down: [ [ 0, 0.02 ], [ 0.05, 0.05 ], [ 0.42, 0.055 ], [ 0.86, 0.025 ], [ 0.9, 0.01 ], [ 1, 0.006 ] ],
	square: 2.2,
} );
const lobster: Body = ( u, v ) => {

	const p = lobsterLoft( u, v );
	// each abdominal segment's hind edge stands out a little over the next
	if ( v > ABDOMEN[ 0 ] && v < ABDOMEN[ 1 ] ) {

		const f = ( v - ABDOMEN[ 0 ] ) / ( ABDOMEN[ 1 ] - ABDOMEN[ 0 ] ) * SEGMENTS, k = 1 + 0.08 * Math.max( 0, Math.sin( f * Math.PI * 2 ) ) ** 3;
		const cy = prof( [ [ 0.42, 0.075 ], [ 0.86, 0.06 ] ], v );
		p[ 0 ] *= k;
		p[ 1 ] = cy + ( p[ 1 ] - cy ) * k;

	}
	return p;

};

const BODIES: readonly Body[] = [ carapace, shell, burrow, coconut, lobster ];

/** Each species' unit (m) at the size tidewater models it or the species' own largest: a ghost
 * crab's carapace width, a hermit crab's shell, a burrow's, the coconut crab's body length (Birgus
 * latro, to some 40 cm), the lobster's length (Panulirus ornatus, to some 50 cm). The island draws
 * them at its own scale (CrabsMotion.ts). */
export const UNIT: Readonly<Record<CritterKind, number>> = {
	[ CRITTER.GHOST ]: 0.05, [ CRITTER.HERMIT ]: 0.05, [ CRITTER.BURROW ]: 0.05, [ CRITTER.COCONUT ]: 0.4, [ CRITTER.LOBSTER ]: 0.5,
};

// ---- limb tables

interface Limb {
	at: readonly [ number, number, number ]; az: number;
	len: readonly [ number, number, number ]; r: number;
	role: number; gait: number; tip: number; rise: number;
	// the radius's profile over STATIONS
	shape: readonly number[];
}

const NONE: Limb = { at: [ 0, 0, 0 ], az: 0, len: [ 0, 0, 0 ], r: 0, role: ROLE.NONE, gait: 0, tip: 1, rise: 0, shape: [ 0, 0, 0, 0, 0, 0, 0 ] };
const LEG_SHAPE = [ 1.15, 1.08, 1, 0.97, 0.85, 0.72, 0.4 ];
// the coconut crab's legs: stout to the last segment, which tapers to its dark claw
const COCONUT_LEG = [ 1.2, 1.15, 1.05, 1, 0.92, 0.75, 0.3 ];
// a claw's hand swells by `hand` over the third segment (tidewater's 1.6 and 2.1 at hand 1)
const clawShape = ( hand: number ) => [ 1, 1, 1, 1.05, 1 + 0.6 * hand, 1 + 1.1 * hand, 0.9 ];
// an eyestalk: the stalk, the eye at its end, and beyond it a horn's taper (the horned ghost crab's
// style; a short third segment is the eye alone)
const STALK_SHAPE = [ 1, 0.9, 0.8, 0.85, 1.6, 1.3, 0.25 ];
const ANTENNA_SHAPE = [ 1.2, 1.1, 0.9, 0.75, 0.45, 0.3, 0.12 ];
// tidewater's tetrapod gait: legs 0, 2, 5, 7 swing together, 1, 3, 4, 6 half a cycle later
const GAIT = [ 0, Math.PI, 0, Math.PI, Math.PI, 0, Math.PI, 0 ];

// a walking leg on side s (1 left, -1 right), pair j (0 the front): its root, azimuth fanning from
// forward to back, its lengths and radius
// (tidewater's rise: the merus up and out at 0.62 rad)
function leg( s: number, j: number, at: readonly [ number, number, number ], len: readonly [ number, number, number ], r: number, fan = [ 0.62, 0.2, - 0.18, - 0.6 ], rise = 0.62 ): Limb {

	const az = s > 0 ? fan[ j ] : Math.PI - fan[ j ];
	return { at: [ s * at[ 0 ], at[ 1 ], at[ 2 ] ], az, len, r, role: ROLE.LEG, gait: GAIT[ j + ( s > 0 ? 0 : 4 ) ], tip: 1, rise, shape: LEG_SHAPE };

}
const mirror = ( l: Limb ): Limb => ( { ...l, at: [ - l.at[ 0 ], l.at[ 1 ], l.at[ 2 ] ], az: Math.PI - l.az } );

function limbTable( kind: CritterKind ): Limb[] {

	const out: Limb[] = [];
	if ( kind === CRITTER.GHOST ) {

		// tidewater's: long legs (a span of some three carapace widths), unequal claws, tall club
		// eyestalks, each with the horn its species is named for
		for ( const s of [ 1, - 1 ] ) for ( let j = 0; j < 4; j ++ ) out.push( leg( s, j, [ 0.44, 0.06, 0.2 - j * 0.14 ], [ 0.58 - j * 0.02, 0.28, 0.55 - Math.abs( j - 1.5 ) * 0.05 ], 0.045 ) );
		out.push( { at: [ 0.22, 0.05, 0.38 ], az: 1.25, len: [ 0.3, 0.22, 0.34 ], r: 0.07, role: ROLE.CLAW, gait: 0, tip: 1.18, rise: 0, shape: clawShape( 1 ) } );
		out.push( { at: [ - 0.22, 0.05, 0.38 ], az: Math.PI - 1.25, len: [ 0.26, 0.18, 0.27 ], r: 0.055, role: ROLE.CLAW, gait: 0, tip: 1.18, rise: 0, shape: clawShape( 1 ) } );
		const eye: Limb = { at: [ 0.36, 0.17, 0.4 ], az: 1.35, len: [ 0.2, 0.15, 0.12 ], r: 0.05, role: ROLE.STALK, gait: 0, tip: 1.1, rise: 0, shape: STALK_SHAPE };
		out.push( eye, mirror( eye ) );

	} else if ( kind === CRITTER.HERMIT ) {

		// tidewater's: two pairs of walking legs out of the shell's aperture, a big left claw
		for ( const s of [ 1, - 1 ] ) for ( let j = 0; j < 4; j ++ ) out.push( j < 2 ? leg( s, j, [ 0.44, 0.06, 0.52 - j * 0.14 ], [ 0.36, 0.22, 0.34 ], 0.06 ) : NONE );
		out.push( { at: [ 0.14, 0.12, 0.62 ], az: 1.35, len: [ 0.18, 0.14, 0.34 ], r: 0.1, role: ROLE.CLAW, gait: 0, tip: 1.18, rise: 0, shape: clawShape( 1 ) } );
		out.push( { at: [ - 0.14, 0.12, 0.6 ], az: Math.PI - 1.35, len: [ 0.14, 0.1, 0.2 ], r: 0.065, role: ROLE.CLAW, gait: 0, tip: 1.18, rise: 0, shape: clawShape( 1 ) } );
		const eye: Limb = { at: [ 0.08, 0.3, 0.66 ], az: 1.45, len: [ 0.18, 0.1, 0.03 ], r: 0.035, role: ROLE.STALK, gait: 0, tip: 1.05, rise: 0, shape: STALK_SHAPE };
		out.push( eye, mirror( eye ) );

	} else if ( kind === CRITTER.COCONUT ) {

		// three pairs of thick walking legs (a span of some two body lengths), the first two the
		// longest, held out low to the sides, the knees about level with the carapace's top; the
		// claws heavy and unequal, the left the larger, carried in front; short eyestalks;
		// a pair of long thin antennae in the fourth pair's slots (the real fifth legs lie hidden
		// under the carapace)
		const lens: readonly ( readonly [ number, number, number ] )[] = [ [ 0.27, 0.21, 0.27 ], [ 0.29, 0.22, 0.28 ], [ 0.25, 0.19, 0.25 ] ];
		for ( const s of [ 1, - 1 ] ) {

			for ( let j = 0; j < 3; j ++ ) out.push( { ...leg( s, j, [ 0.17, 0.05, 0.24 - j * 0.1 ], lens[ j ], 0.075, [ 0.75, 0.2, - 0.4 ], 0.35 ), shape: COCONUT_LEG } );
			out.push( { at: [ s * 0.03, 0.08, 0.47 ], az: s > 0 ? 1.2 : Math.PI - 1.2, len: [ 0.06, 0.3, 0.55 ], r: 0.009, role: ROLE.ANTENNA, gait: 0, tip: 1, rise: 0, shape: ANTENNA_SHAPE } );

		}
		out.push( { at: [ 0.1, 0.04, 0.4 ], az: 1.15, len: [ 0.19, 0.17, 0.32 ], r: 0.065, role: ROLE.CLAW, gait: 0, tip: 1.12, rise: 0, shape: clawShape( 2 ) } );
		out.push( { at: [ - 0.1, 0.04, 0.4 ], az: Math.PI - 1.15, len: [ 0.16, 0.14, 0.25 ], r: 0.055, role: ROLE.CLAW, gait: 0, tip: 1.12, rise: 0, shape: clawShape( 1.5 ) } );
		const eye: Limb = { at: [ 0.025, 0.1, 0.48 ], az: 1.4, len: [ 0.03, 0.04, 0.012 ], r: 0.014, role: ROLE.STALK, gait: 0, tip: 1, rise: 0, shape: STALK_SHAPE };
		out.push( eye, mirror( eye ) );

	} else if ( kind === CRITTER.LOBSTER ) {

		// five pairs of slender walking legs (the front pair in the claws' slots: a spiny lobster
		// has no great claws), each banded; two long antennae from thick spiny bases in the
		// eyestalks' slots, swept forward and out
		for ( const s of [ 1, - 1 ] ) for ( let j = 0; j < 4; j ++ ) out.push( leg( s, j, [ 0.06, 0.03, 0.27 - j * 0.055 ], [ 0.14, 0.11, 0.13 ], 0.011, [ 0.95, 0.35, - 0.1, - 0.5 ] ) );
		for ( const s of [ 1, - 1 ] ) out.push( { ...leg( s, 0, [ 0.055, 0.035, 0.33 ], [ 0.17, 0.12, 0.13 ], 0.012, [ 1.25 ] ), gait: s > 0 ? Math.PI : 0 } );
		const antenna: Limb = { at: [ 0.045, 0.1, 0.47 ], az: 1.15, len: [ 0.16, 0.24, 0.75 ], r: 0.03, role: ROLE.ANTENNA, gait: 0, tip: 1, rise: 0, shape: ANTENNA_SHAPE };
		out.push( antenna, mirror( antenna ) );

	} else for ( let k = 0; k < LIMBS; k ++ ) out.push( NONE );
	if ( out.length !== LIMBS ) throw new Error( `CritterShapes: species ${ kind } has ${ out.length } limbs, not ${ LIMBS }` );
	return out;

}

/** The template: the species' body shapes (`bodies`, species-major, two vec4 a vertex), their limb
 * tables (`limbs`, LIMB_VEC4 vec4 a limb, species-major) and the shared geometry. */
export interface Critters {
	geometry: THREE.BufferGeometry;
	bodies: Float32Array;
	limbs: THREE.Vector4[];
	species: number;
	vertices: number;
	triangles: number;
	/** The indices of the body alone (the first in the index): a draw range for the burrow. */
	bodyIndices: number;
}

export function buildCritters(): Critters {

	const index: number[] = [];
	const S = BODIES.length;
	const bodies = new Float32Array( S * BODY_VERTS * 8 );

	// the body's grid: rings 0 .. NV-1, the poles after them (first, then second)
	const G = ( i: number, j: number ) => i * NU + ( j % NU );
	const first = NU * NV, second = first + 1;
	for ( let i = 0; i < NV - 1; i ++ ) for ( let j = 0; j < NU; j ++ ) index.push( G( i, j ), G( i + 1, j ), G( i, j + 1 ), G( i, j + 1 ), G( i + 1, j ), G( i + 1, j + 1 ) );
	for ( let j = 0; j < NU; j ++ ) {

		index.push( first, G( 0, j ), G( 0, j + 1 ) );
		index.push( second, G( NV - 1, j + 1 ), G( NV - 1, j ) );

	}
	const bodyIndex = index.slice();

	for ( let s = 0; s < S; s ++ ) {

		const f = BODIES[ s ];
		const pos = new Float32Array( BODY_VERTS * 3 ), pv = new Float32Array( BODY_VERTS );
		for ( let i = 0; i < NV; i ++ ) {

			const v = ( i + 1 ) / ( NV + 1 );
			for ( let j = 0; j < NU; j ++ ) {

				pos.set( f( j / NU, v ), G( i, j ) * 3 );
				pv[ G( i, j ) ] = v;

			}

		}
		pos.set( f( 0, 0 ), first * 3 );
		pos.set( f( 0, 1 ), second * 3 );
		pv[ first ] = 0; pv[ second ] = 1;
		const g = new THREE.BufferGeometry();
		g.setAttribute( 'position', new THREE.BufferAttribute( pos, 3 ) );
		g.setIndex( bodyIndex );
		g.computeVertexNormals();
		const n = g.attributes.normal.array;
		// (the material is double-sided and turns a back face's normal round, which hides an inside-out
		// body's lighting but not its rest normal, which the paint reads for the underside)
		let outward = 0;
		for ( let i = 0; i < BODY_VERTS; i ++ ) outward += pos[ i * 3 ] * n[ i * 3 ] + ( pos[ i * 3 + 1 ] - pos[ first * 3 + 1 ] / 2 - pos[ second * 3 + 1 ] / 2 ) * n[ i * 3 + 1 ] + ( pos[ i * 3 + 2 ] - pos[ first * 3 + 2 ] / 2 - pos[ second * 3 + 2 ] / 2 ) * n[ i * 3 + 2 ];
		if ( outward < 0 ) throw new Error( `critter body ${ s } is inside out: its triangles wind inwards` );
		for ( let i = 0; i < BODY_VERTS; i ++ ) {

			const u = i < first ? ( i % NU ) / NU : 0;
			bodies.set( [ pos[ i * 3 ], pos[ i * 3 + 1 ], pos[ i * 3 + 2 ], u, n[ i * 3 ], n[ i * 3 + 1 ], n[ i * 3 + 2 ], pv[ i ] ], ( s * BODY_VERTS + i ) * 8 );

		}
		g.dispose();

	}

	// the limbs: STATIONS rings of four, and a tip
	const limb: number[] = [], ring: number[] = [];
	for ( let i = 0; i < BODY_VERTS; i ++ ) {

		limb.push( - 1, 0, 0, 0 );
		ring.push( 0, 0 );

	}
	let nv = BODY_VERTS;
	const add = ( k: number, station: number, c: number, s: number ) => {

		const at = STATIONS[ station ] ?? [ 2, - 1 ];
		limb.push( k, station, at[ 0 ], at[ 1 ] );
		ring.push( c, s );
		return nv ++;

	};
	for ( let k = 0; k < LIMBS; k ++ ) {

		const start = nv;
		for ( let st = 0; st < STATIONS.length; st ++ ) for ( let j = 0; j < 4; j ++ ) {

			const a = j / 4 * Math.PI * 2 + Math.PI / 4;
			add( k, st, Math.cos( a ), Math.sin( a ) );

		}
		const tip = add( k, STATIONS.length, 0, 0 );
		const n = STATIONS.length;
		for ( let i = 0; i < n - 1; i ++ ) for ( let j = 0; j < 4; j ++ ) {

			const a = start + i * 4 + j, b = start + i * 4 + ( j + 1 ) % 4;
			index.push( a, a + 4, b, b, a + 4, b + 4 );

		}
		for ( let j = 0; j < 4; j ++ ) index.push( start + ( n - 1 ) * 4 + j, tip, start + ( n - 1 ) * 4 + ( j + 1 ) % 4 );

	}

	const geometry = new THREE.BufferGeometry();
	// a placeholder the material never reads: the first species' rest shape for the body (the
	// limbs at the origin), so the mesh has a position for whatever looks at it
	const position = new Float32Array( nv * 3 ), normal = new Float32Array( nv * 3 );
	for ( let i = 0; i < BODY_VERTS; i ++ ) position.set( bodies.subarray( i * 8, i * 8 + 3 ), i * 3 );
	for ( let i = 0; i < nv; i ++ ) normal[ i * 3 + 1 ] = 1;
	geometry.setAttribute( 'position', new THREE.BufferAttribute( position, 3 ) );
	geometry.setAttribute( 'normal', new THREE.BufferAttribute( normal, 3 ) );
	geometry.setAttribute( 'aLimb', new THREE.Float32BufferAttribute( limb, 4 ) );
	geometry.setAttribute( 'aRing', new THREE.Float32BufferAttribute( ring, 2 ) );
	geometry.setIndex( index );

	const limbs: THREE.Vector4[] = [];
	for ( let s = 0; s < S; s ++ ) for ( const l of limbTable( s as CritterKind ) ) {

		limbs.push(
			new THREE.Vector4( ...l.at, l.az ), new THREE.Vector4( ...l.len, l.r ), new THREE.Vector4( l.role, l.gait, l.tip, l.rise ),
			new THREE.Vector4( l.shape[ 0 ], l.shape[ 1 ], l.shape[ 2 ], l.shape[ 3 ] ), new THREE.Vector4( l.shape[ 4 ], l.shape[ 5 ], l.shape[ 6 ], 0 ),
		);

	}
	return { geometry, bodies, limbs, species: S, vertices: nv, triangles: index.length / 3, bodyIndices: bodyIndex.length };

}

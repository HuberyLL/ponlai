/*!
 * Adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater), src/world/wildlife/CritterBatch.js.
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import * as THREE from 'three/webgpu';
import {
	Fn, If, float, uint, vec3, vec4, mat3, mat4, select, mix, smoothstep, step, length, cross, cos, sin, asin, max, min, abs, floor, fract,
	clamp, attribute, instanceIndex, vertexIndex, varying, positionPrevious, normalLocal, mx_noise_float,
} from 'three/tsl';
import { TEMPORAL, GroundBounceLightingModel, receiveScreenAO, receiveScreenShadow, screenThickness, writeMeter, type Shared, type WaveMaps, underwaterLight, UnderwaterLightingModel } from '../../../render/index.ts';
import { TISSUE_UNDER_WATER } from '../FloorMaterial.ts';
import { BODY_VERTS, CRITTER, LIMBS, LIMB_VEC4, ROLE } from './CritterShapes.ts';

type F = THREE.Node<'float'>;
type V2 = THREE.Node<'vec2'>;
type V3 = THREE.Node<'vec3'>;
type V4 = THREE.Node<'vec4'>;
// (a matrix's columns)
type M4 = { element( column: number ): V4 };
type Element = ( i: THREE.Node<'uint'> | THREE.Node<'int'> | number ) => V4;

// The shore's crustaceans' materials: their pose from each instance's record, and their colours.
//
// The vertex stage poses each instance from its record, as tidewater's critter batch does
// (4811ba4): a body vertex takes its species' rest shape from a storage buffer by its index
// (CritterShapes.ts; the geometry's own position is a placeholder), lifted on the legs; a limb's
// vertex is placed on its limb's three segments, whose four joints `critterJoints` sets by the
// limb's role in the species' table:
//   - a walking leg: the merus up and out, the carpus level, the dactyl reaching down to the
//     ground; its gait phase swings it forward and lifts it, a tetrapod gait
//   - a claw: folded in front of the mouth, raised by the record's `claws`
//   - an eyestalk: up by the record's `eyes`, folded along the front edge at 0; its third segment
//     carries on straight (the horned ghost crab's horn)
//   - an antenna: a thick base up and forward, the whip curving out and back, swept by the
//     record's `sweep`
//   - none: no length at its root
// A hermit crab pulls every limb into its shell's aperture by its `out`; a ghost crab sinks into
// its burrow by its own (what is under the sand is hidden by the sand). The whole is scaled,
// turned and placed by the record (no instance matrix). The pose is one laid-out function
// (`critterPose`) that returns the position, the normal and the previous position as a matrix's
// columns (its branches reach the normal's varying: docs/reference/three-behaviour.md, Inline
// functions and varyings), and calls the laid-out `critterJoints` for the frame and the one
// before. Under the temporal modes the previous position is the previous frame's whole pose: the
// previous place, turn, gait phase, lift, out, eyes, claws and sweep (a ghost crab's dash into its
// burrow takes a fifth of a second).
//
// The fragment stage paints each species from the vertex's place on the body or the limb, its
// colours sRGB values taken to linear by the sRGB curve, a fine granule noise over them: the
// ghost crab's straw carapace, pale legs and dark-eyed horned stalks and the hermit crab's turban
// shells (banded, chequered or plain by seed), red-orange legs and purple claw, as tidewater
// paints them; the burrow's damp dug sand round a dark shaft, opaque to its edge (his dithered
// fade reads the clock and shows its pattern in a still frame; the dug sand differs from the
// beach's anyway), its edge under the ground; the coconut crab in its three colour forms
// (orange-red, blue-violet and brown-yellow, mottled, the legs granular with dark tips, red-brown
// antennae); the ornate spiny
// lobster's blue-green carapace spotted orange in dark rings, its abdomen's dark bands and pale
// spots, its black and cream ringed legs and pink antenna whips from blue spiny bases.
//
// The land's species are lit as the birds are (the physical model with the ground's bounce, the
// ambient volume at degree 2 under the receiver name `crabs`), take the whole scene's screen-space
// shadows and ambient occlusion (they are drawn into the opaque copies: post/OpaquePrepass.ts) and
// cast into the shadow map of what moves with their own depth material. The lobsters are lit as the
// sea's swimmers are (`underwater`: life/SwimmerMaterial.ts): the refracted sun down the water, its
// caustics and the shadows of the reef (a receiver of the refracted sun's map), the ambient
// darkening with depth, the gloss at living tissue's share under the water; they take none of the
// screen-space shadows and occlusion, which the sea floor does not read, and cast into the
// swimmers' shadow map instead of their own (so their lighting leaves it out, as a swimmer's does).

/** The vec4 of an instance's record (the index of each): ( place, scale (m a unit) ), the turn,
 * ( species, gait phase, stride, lift ), ( out, eyes, claws, seed ), ( the previous place, the
 * previous gait phase ), the previous turn, ( the previous out, eyes, claws, lift ), ( sweep, the
 * previous sweep, spare, spare ). */
export const REC = { POS: 0, Q: 1, GAIT: 2, STATE: 3, P_POS: 4, P_Q: 5, P_STATE: 6, SWEEP: 7 } as const;
export const RECORD = 8;
// how far a ghost crab sinks into its burrow (units)
const SINK = 1.3;
// a hermit crab's shell's aperture, where its limbs withdraw (units, above its lift)
const APERTURE = [ 0, 0.32, 0.5 ] as const;

// rotates v by the unit quaternion q
const rotateQ = ( q: V4, v: V3 ): V3 => v.add( cross( q.xyz, cross( q.xyz, v ).add( v.mul( q.w ) ) ).mul( 2 ) );
// a unit direction at azimuth az (0 the animal's left, pi / 2 its front) and elevation el
const dir = ( az: F, el: F ): V3 => vec3( cos( az ).mul( cos( el ) ), sin( el ), sin( az ).mul( cos( el ) ) );
// 1 where x is k (x an integer as a float), else 0
const is = ( x: F, k: number ): F => step( abs( x.sub( k ) ), float( 0.5 ) );

// a constant colour from an sRGB triple, linear
const srgb = ( r: number, g: number, b: number ): V3 => {

	const c = new THREE.Color().setRGB( r, g, b, THREE.SRGBColorSpace );
	return vec3( c.r, c.g, c.b );

};

// The four joints of a limb ( j0 at the body .. j3 at the tip ) as a matrix's columns, the first's
// w the limb's radius: the limb's table ( a, L, R ), the gait ( phase, stride, lift, species ) and
// the pose ( out, eyes, claws, sweep ) of one frame.
const critterJoints = /*@__PURE__*/ Fn( ( [ a, L, R, G, P ]: V4[] ) => {

	const role = R.x, ph = G.x, stride = G.y, lift = G.z, species = G.w;
	const out = P.x, eyes = P.y, claws = P.z, sweep = P.w;
	const side = step( float( 0 ), a.x ).mul( 2 ).sub( 1 );
	const p = ph.add( R.y );
	const swing = max( sin( p ), 0 ).mul( stride );
	const j0 = vec3( a.x, a.y.add( lift ), a.z );
	const j1 = vec3( j0 ).toVar(), j2 = vec3( j0 ).toVar(), j3 = vec3( j0 ).toVar();

	If( role.lessThan( ROLE.LEG + 0.5 ), () => {

		// a walking leg (or none, of no length): the merus up and out, the carpus level, the
		// dactyl reaching down to the ground
		const az = a.w.add( cos( p ).mul( stride ).mul( 0.28 ) );
		j1.assign( j0.add( dir( az, R.w.add( swing.mul( 0.22 ) ) ).mul( L.x ) ) );
		j2.assign( j1.add( dir( az, swing.mul( 0.15 ).sub( 0.15 ) ).mul( L.y ) ) );
		const e3 = asin( clamp( j2.y.negate().div( max( L.z, 1e-4 ) ), - 0.99, - 0.25 ) ).add( swing.mul( 0.25 ) );
		j3.assign( j2.add( dir( az, e3 ).mul( L.z ) ) );

	} ).ElseIf( role.lessThan( ROLE.CLAW + 0.5 ), () => {

		// a claw: folded in front of the mouth, raised when feeding or threatening
		const inward = side.mul( 0.95 );
		j1.assign( j0.add( dir( a.w, claws.mul( 0.5 ).sub( 0.35 ) ).mul( L.x ) ) );
		j2.assign( j1.add( dir( a.w.add( inward ), claws.mul( 0.6 ).add( 0.25 ) ).mul( L.y ) ) );
		j3.assign( j2.add( dir( a.w.add( inward.mul( 1.55 ) ), claws.mul( 0.4 ).sub( 0.25 ) ).mul( L.z ) ) );

	} ).ElseIf( role.lessThan( ROLE.STALK + 0.5 ), () => {

		// an eyestalk: up when alert, folded along the front edge when running; the horn beyond
		// the eye carries on along the stalk
		const el = mix( float( 0.05 ), float( 1.3 ), eyes );
		j1.assign( j0.add( dir( a.w, el.mul( 0.8 ) ).mul( L.x ) ) );
		j2.assign( j1.add( dir( a.w, el ).mul( L.y ) ) );
		j3.assign( j2.add( dir( a.w, el ).mul( L.z ) ) );

	} ).Else( () => {

		// an antenna: the base up and forward, the whip curving out and back, swept outward by
		// `sweep` (out is less azimuth on the left, more on the right)
		const outward = side.negate();
		j1.assign( j0.add( dir( a.w, float( 0.45 ) ).mul( L.x ) ) );
		j2.assign( j1.add( dir( a.w.add( outward.mul( sweep.mul( 0.2 ).add( 0.15 ) ) ), float( 0.2 ) ).mul( L.y ) ) );
		j3.assign( j2.add( dir( a.w.add( outward.mul( sweep.mul( 0.35 ).add( 0.45 ) ) ), float( - 0.08 ) ).mul( L.z ) ) );

	} );

	// a hermit crab pulls everything back into its shell's aperture
	const hermit = is( species, CRITTER.HERMIT );
	const k = mix( float( 1 ), out, hermit );
	const hole = vec3( APERTURE[ 0 ], lift.add( APERTURE[ 1 ] ), APERTURE[ 2 ] );
	const r = L.w.mul( mix( float( 1 ), out.mul( 0.7 ).add( 0.3 ), hermit ) );
	return mat4( vec4( mix( hole, j0, k ), r ), vec4( mix( hole, j1, k ), 0 ), vec4( mix( hole, j2, k ), 0 ), vec4( mix( hole, j3, k ), 0 ) );

} ).setLayout( {
	name: 'critterJoints', type: 'mat4',
	inputs: [ 'a', 'L', 'R', 'G', 'P' ].map( ( name ) => ( { name, type: 'vec4' } ) ),
} );

// a limb's vertex at segment `seg`, `t` along it, `rs` times the limb's radius round it at
// `ring`: its position and normal
const limbVertex = ( J: M4, seg: F, t: F, rs: F, ring: V2 ) => {

	const c0 = J.element( 0 );
	const j0 = c0.xyz, j1 = J.element( 1 ).xyz, j2 = J.element( 2 ).xyz, j3 = J.element( 3 ).xyz;
	const at0 = step( seg, float( 0.5 ) ), at1 = step( seg, float( 1.5 ) ).sub( at0 ), at2 = float( 1 ).sub( at0 ).sub( at1 );
	const a = j0.mul( at0 ).add( j1.mul( at1 ) ).add( j2.mul( at2 ) );
	const b = j1.mul( at0 ).add( j2.mul( at1 ) ).add( j3.mul( at2 ) );
	const d0 = b.sub( a );
	// (a limb of no length has no direction: no normalize of a zero vector)
	const d = d0.div( max( length( d0 ), 1e-6 ) );
	const rf = mix( vec3( 0, 1, 0 ), vec3( 1, 0, 0 ), step( float( 0.9 ), abs( d.y ) ) );
	const c = cross( d, rf );
	const ax = c.div( max( length( c ), 1e-6 ) );
	const ay = cross( ax, d );
	const radial = ax.mul( ring.x ).add( ay.mul( ring.y ) );
	// the tip's normal points along the limb
	const n0 = radial.add( d.mul( float( 1 ).sub( step( float( 0.01 ), rs ) ) ) );
	const n = mix( vec3( 0, 1, 0 ), n0.div( max( length( n0 ), 1e-6 ) ), step( float( 1e-5 ), length( n0 ) ) );
	return { p: mix( a, b, t ).add( radial.mul( c0.w.mul( rs ) ) ), n };

};

// The pose of one vertex (the header): its position, normal and previous position in the
// animal's frame, its units, as the columns of a matrix. A and B the body's rest shape, aLimb and
// aRing the vertex's place on its limb, a, L, R, S0, S1 the limb's table, G and P this frame's
// gait and pose, Gp and Pp the previous frame's (as `critterJoints`).
const critterPose = /*@__PURE__*/ Fn( ( [ A, B, aLimb, aRing, a, L, R, S0, S1, G, P, Gp, Pp ]: V4[] ) => {

	const species = G.w;
	const pl = vec3( 0 ).toVar(), nl = vec3( 0, 1, 0 ).toVar(), pp = vec3( 0 ).toVar();

	If( aLimb.x.lessThan( 0 ), () => {

		// the body: the carapace or the shell lifted on the legs; the burrow on the ground
		const up = float( 1 ).sub( is( species, CRITTER.BURROW ) );
		pl.assign( A.xyz.add( vec3( 0, G.z.mul( up ), 0 ) ) );
		nl.assign( B.xyz );
		pp.assign( A.xyz.add( vec3( 0, Gp.z.mul( up ), 0 ) ) );

	} ).Else( () => {

		// a limb's station: its segment, t along it (the tip's from the table) and its radius's
		// profile (0 at the tip)
		const station = aLimb.y, seg = aLimb.z;
		const t = mix( aLimb.w, R.z, step( aLimb.w, float( - 0.5 ) ) );
		const rs = S0.dot( step( abs( vec4( station ).sub( vec4( 0, 1, 2, 3 ) ) ), vec4( 0.5 ) ) )
			.add( S1.dot( step( abs( vec4( station ).sub( vec4( 4, 5, 6, 7 ) ) ), vec4( 0.5 ) ) ).mul( step( station, float( 6.5 ) ) ) );
		const now = limbVertex( critterJoints( a, L, R, G, P ) as unknown as M4, seg, t, rs, aRing.xy );
		pl.assign( now.p );
		nl.assign( now.n );
		pp.assign( limbVertex( critterJoints( a, L, R, Gp, Pp ) as unknown as M4, seg, t, rs, aRing.xy ).p );

	} );

	// a ghost crab sinks into its burrow (the sand hides what is under it)
	const ghost = is( species, CRITTER.GHOST ).mul( SINK );
	pl.y.subAssign( P.x.oneMinus().mul( ghost ) );
	pp.y.subAssign( Pp.x.oneMinus().mul( ghost ) );
	return mat3( pl, nl, pp );

} ).setLayout( {
	name: 'critterPose', type: 'mat3',
	inputs: [ 'A', 'B', 'aLimb', 'aRing', 'a', 'L', 'R', 'S0', 'S1', 'G', 'P', 'Gp', 'Pp' ].map( ( name ) => ( { name, type: 'vec4' } ) ),
} );

/** What every material of the template reads of a vertex: its instance's record, its body's rest
 * shape and its limb's table (`records`: RECORD vec4 an instance; `bodies`: two vec4 a body vertex,
 * species-major; `limbs`: LIMB_VEC4 vec4 a limb, LIMBS a species), and the pose of `critterPose`. */
export function critterInputs( records: Element, bodies: Element, limbs: Element ) {

	const rec = ( k: number ) => records( instanceIndex.mul( RECORD ).add( k ) );
	const r0 = rec( REC.POS ), q = rec( REC.Q ), gait = rec( REC.GAIT ), state = rec( REC.STATE );
	const si = uint( gait.x.add( 0.5 ) );
	const aLimb = attribute( 'aLimb', 'vec4' ) as V4, aRing = attribute( 'aRing', 'vec2' ) as V2;
	// (a limb's vertex reads the body's last, a body's the first limb: both unused)
	const base = si.mul( BODY_VERTS ).add( uint( min( float( vertexIndex ), BODY_VERTS - 1 ) ) ).mul( 2 );
	const A = bodies( base ), B = bodies( base.add( 1 ) );
	const lb = si.mul( LIMBS ).add( uint( max( aLimb.x, 0 ) ) ).mul( LIMB_VEC4 );
	const limb = ( k: number ) => limbs( lb.add( k ) );
	const pose = () => {

		const sweep = rec( REC.SWEEP ), p4 = rec( REC.P_POS ), ps = rec( REC.P_STATE );
		return critterPose(
			A, B, aLimb, vec4( aRing, 0, 0 ), limb( 0 ), limb( 1 ), limb( 2 ), limb( 3 ), limb( 4 ),
			vec4( gait.y, gait.z, gait.w, gait.x ), vec4( state.xyz, sweep.x ),
			vec4( p4.w, gait.z, ps.w, gait.x ), vec4( ps.xyz, sweep.y ),
		) as unknown as { element( column: number ): V3 };

	};
	// the world's position of a pose's column (the mesh's matrix is the identity)
	const place = ( local: V3 ) => r0.xyz.add( rotateQ( q, local.mul( r0.w ) ) );
	return { rec, r0, q, gait, state, aLimb, aRing, A, B, limb, pose, place };

}

/** The crustaceans' depth in the shadow map of what moves (render's lighting/MovingShadows.ts
 * `addCaster`): the same pose, no colour. */
export function makeCritterShadowMaterial( records: Element, bodies: Element, limbs: Element ): THREE.MeshBasicNodeMaterial {

	const mat = new THREE.MeshBasicNodeMaterial();
	mat.name = 'crabs shadow';
	const { pose, place } = critterInputs( records, bodies, limbs );
	mat.positionNode = Fn( () => place( pose().element( 0 ) ) )();
	mat.colorWrite = false;
	// (as the map's own material: MovingShadows.ts)
	mat.blending = THREE.NoBlending;
	mat.side = THREE.DoubleSide;
	return mat;

}

/** The land's crustaceans' material (the header), reading the records, the bodies and the limb
 * table as `critterInputs`; the whole scene's screen-space shadows take its surface as `thickness`
 * m deep (post/MeadowShadows.ts `screenThickness`: a crab is no wall behind its front). */
export function makeCritterMaterial( records: Element, bodies: Element, limbs: Element, thickness: number, underwater?: { shared: Shared; waveMaps: WaveMaps } ): THREE.MeshStandardNodeMaterial {

	const mat = new THREE.MeshStandardNodeMaterial( { roughness: 0.6, metalness: 0 } );
	mat.name = 'crabs';
	const { rec, q, gait, state, aLimb, aRing, A, B, limb, pose, place } = critterInputs( records, bodies, limbs );

	mat.positionNode = Fn( () => {

		const posed = pose();
		normalLocal.assign( rotateQ( q, posed.element( 1 ) ) );
		if ( TEMPORAL ) {

			const p4 = rec( REC.P_POS ), pq = rec( REC.P_Q );
			positionPrevious.assign( p4.xyz.add( rotateQ( pq, posed.element( 2 ).mul( rec( REC.POS ).w ) ) ) );

		}

		return place( posed.element( 0 ) );

	} )();
	if ( TEMPORAL ) mat.userData.previousPosition = true;

	// what the fragment stage paints from (blends of weight 0 or 1, never a select of what the
	// vertex stage reads: three-behaviour.md, select() of large operands): the body's rest position
	// or the limb's ( limb, u, ring ) coordinates; the part (0 the body, else the limb's role), u
	// (round the body; along the limb, 0 to 3), v (from pole to pole; the station's radius), and
	// the species plus 0.9 times the seed
	const isBody = step( aLimb.x, float( - 0.5 ) );
	const tip = step( aLimb.w, float( - 0.5 ) );
	const along = aLimb.z.add( mix( aLimb.w, limb( 2 ).z, tip ) );
	const vRest = varying( mix( vec3( aLimb.x.mul( 0.37 ).add( aRing.x.mul( 0.03 ) ), along.mul( 0.2 ), aRing.y.mul( 0.03 ) ), A.xyz, isBody ), 'vCritRest' ) as V3;
	const vInfo = varying( vec4(
		mix( limb( 2 ).x, float( 0 ), isBody ), mix( along, A.w, isBody ), mix( aLimb.y.div( 7 ), B.w, isBody ), gait.x.add( fract( state.w ).mul( 0.9 ) ),
	), 'vCritInfo' ) as V4;
	const vUp = varying( mix( float( 0 ), B.y, isBody ), 'vCritUp' ) as F;

	const part = floor( vInfo.x.add( 0.5 ) ), u = vInfo.y, v = vInfo.z;
	const species = floor( vInfo.w ), seed = fract( vInfo.w ).div( 0.9 );
	const P = vRest;
	const isLeg = is( part, ROLE.LEG ).greaterThan( 0.5 ), isClaw = is( part, ROLE.CLAW ).greaterThan( 0.5 );
	const isStalk = is( part, ROLE.STALK ).greaterThan( 0.5 ), isAntenna = is( part, ROLE.ANTENNA ).greaterThan( 0.5 );
	const isShell = part.lessThan( 0.5 );
	// the shell's fine granules
	const n = mx_noise_float( P.mul( 14 ).add( seed.mul( 17 ) ) );

	const paint = Fn( () => {

		const c = vec3( 0.5 ).toVar();
		const rough = float( 0.6 ).toVar();

		If( species.lessThan( CRITTER.GHOST + 0.5 ), () => {

			// the horned ghost crab (tidewater's): a pale straw carapace with fine granules, whitish
			// legs and claws, black eyes at the stalks' ends and dark horns beyond them
			const straw = mix( srgb( 0.8, 0.73, 0.58 ), srgb( 0.88, 0.83, 0.7 ), n.mul( 0.5 ).add( 0.5 ) );
			const body = straw.mul( mix( float( 0.86 ), float( 1.04 ), smoothstep( 0, 0.18, P.y ) ) );
			const legs = mix( srgb( 0.86, 0.82, 0.72 ), srgb( 0.7, 0.62, 0.5 ), smoothstep( 0.8, 1.0, fract( u ) ).mul( 0.5 ) );
			const claw = mix( srgb( 0.9, 0.87, 0.8 ), srgb( 0.78, 0.7, 0.75 ), smoothstep( 1.6, 2.3, u ) );
			const eye = mix( srgb( 0.8, 0.75, 0.62 ), srgb( 0.04, 0.04, 0.045 ), smoothstep( 1.85, 1.98, u ) );
			const stalk = mix( eye, srgb( 0.16, 0.12, 0.09 ), smoothstep( 2.45, 2.6, u ) );
			c.assign( select( isShell, body, select( isLeg, legs, select( isClaw, claw, stalk ) ) ) );
			rough.assign( select( isStalk.and( u.greaterThan( 1.9 ) ).and( u.lessThan( 2.5 ) ), float( 0.15 ), float( 0.55 ) ) );

		} ).ElseIf( species.lessThan( CRITTER.HERMIT + 0.5 ), () => {

			// the land hermit crab (tidewater's): a turban shell, banded, chequered or plain by seed,
			// red-orange legs with pale tips, a purple claw; the aperture shows the crab's dark body
			const turns = u.add( v.mul( 3.2 ) );
			const suture = smoothstep( 0.9, 0.97, fract( turns ) ).mul( smoothstep( 0.05, 0.3, v ) );
			const kind = floor( fract( seed.mul( 3.7 ) ).mul( 3 ) );
			const c1 = select( kind.lessThan( 0.5 ), srgb( 0.9, 0.86, 0.78 ), select( kind.lessThan( 1.5 ), srgb( 0.72, 0.42, 0.2 ), srgb( 0.85, 0.8, 0.7 ) ) );
			const c2 = select( kind.lessThan( 0.5 ), srgb( 0.12, 0.11, 0.1 ), select( kind.lessThan( 1.5 ), srgb( 0.35, 0.18, 0.08 ), srgb( 0.55, 0.35, 0.22 ) ) );
			const bands = select( kind.lessThan( 0.5 ),
				smoothstep( 0.3, 0.7, sin( u.mul( Math.PI * 2 * 7 ).add( sin( v.mul( 40 ) ).mul( 1.5 ) ) ) ),
				smoothstep( 0.2, 0.8, sin( v.mul( 31 ).add( n.mul( 2 ) ) ) ) );
			const shellC = mix( c1, c2, bands.mul( 0.8 ) ).mul( suture.mul( 0.5 ).oneMinus() ).mul( n.mul( 0.12 ).add( 0.94 ) );
			const body = mix( shellC, srgb( 0.35, 0.12, 0.08 ), smoothstep( 0.86, 0.93, v ) );
			const legs = mix( srgb( 0.72, 0.28, 0.12 ), srgb( 0.9, 0.78, 0.6 ), smoothstep( 2.6, 3.0, u ) );
			const claw = mix( srgb( 0.42, 0.14, 0.4 ), srgb( 0.85, 0.5, 0.2 ), smoothstep( 2.5, 3.1, u ) );
			c.assign( select( isShell, body, select( isLeg, legs, select( isClaw, claw, srgb( 0.1, 0.08, 0.06 ) ) ) ) );
			rough.assign( select( isShell, float( 0.45 ), float( 0.5 ) ) );

		} ).ElseIf( species.lessThan( CRITTER.BURROW + 0.5 ), () => {

			// the burrow (tidewater's colours): a dark shaft, damp dug sand round the lip, loose
			// clumps fanned out, opaque to its edge, where it sinks under the beach (only the damp
			// sand: his dry sand is not our beach's, which the terrain paints)
			const damp = srgb( 0.66, 0.58, 0.45 ).mul( n.mul( 0.1 ).add( 0.95 ) );
			const clumps = smoothstep( 0.35, 0.55, mx_noise_float( P.mul( 38 ).add( seed.mul( 5 ) ) ) );
			const sand = mix( damp, damp.mul( 1.12 ), clumps.mul( smoothstep( 0.4, 0.6, v ) ) );
			c.assign( mix( sand, srgb( 0.035, 0.03, 0.025 ), smoothstep( 0.36, 0.2, v ) ) );
			rough.assign( 0.9 );

		} ).ElseIf( species.lessThan( CRITTER.COCONUT + 0.5 ), () => {

			// the coconut crab: orange-red, blue-violet or brown-yellow by seed, mottled paler and
			// darker; the legs granular with dark claw tips, the claws' fingers dark, red-brown
			// antennae, dark eyes
			const form = select( seed.lessThan( 0.4 ), float( 0 ), select( seed.lessThan( 0.8 ), float( 1 ), float( 2 ) ) );
			const base = select( form.lessThan( 0.5 ), srgb( 0.7, 0.27, 0.12 ), select( form.lessThan( 1.5 ), srgb( 0.2, 0.22, 0.45 ), srgb( 0.55, 0.42, 0.22 ) ) );
			const pale = select( form.lessThan( 0.5 ), srgb( 0.88, 0.55, 0.32 ), select( form.lessThan( 1.5 ), srgb( 0.48, 0.52, 0.72 ), srgb( 0.75, 0.62, 0.38 ) ) );
			const dark = select( form.lessThan( 0.5 ), srgb( 0.4, 0.11, 0.06 ), select( form.lessThan( 1.5 ), srgb( 0.1, 0.1, 0.22 ), srgb( 0.3, 0.22, 0.1 ) ) );
			const m = mx_noise_float( P.mul( 9 ).add( seed.mul( 13 ) ) );
			const mottled = mix( mix( base, dark, smoothstep( - 0.1, - 0.5, m ) ), pale, smoothstep( 0.2, 0.6, m ).mul( 0.7 ) );
			const grain = mx_noise_float( P.mul( 60 ) ).mul( 0.1 ).add( 1 );
			// the underside paler
			const body = mix( mottled, mix( pale, srgb( 0.8, 0.72, 0.6 ), 0.4 ), smoothstep( - 0.2, - 0.7, vUp ) ).mul( grain );
			const legs = mix( mottled.mul( grain ), srgb( 0.07, 0.05, 0.05 ), smoothstep( 2.7, 2.9, u ) );
			const claw = mix( mottled.mul( grain ), srgb( 0.1, 0.07, 0.06 ), smoothstep( 2.6, 2.9, u ) );
			const eye = mix( mottled, srgb( 0.03, 0.03, 0.03 ), smoothstep( 1.8, 2.0, u ) );
			c.assign( select( isShell, body, select( isLeg, legs, select( isClaw, claw, select( isAntenna, srgb( 0.45, 0.18, 0.1 ), eye ) ) ) ) );
			rough.assign( select( isStalk.and( u.greaterThan( 1.9 ) ), float( 0.2 ), float( 0.6 ) ) );

		} ).Else( () => {

			// the ornate spiny lobster: a blue-green carapace (bluer by seed) spotted orange-yellow
			// in dark rings; the abdomen dark blue-grey, a dark band and a row of pale spots on each
			// segment; the tail fan dark with a pale edge; legs ringed black and cream; the antennae's
			// spiny bases blue, their whips pink
			const blue = mix( srgb( 0.2, 0.38, 0.4 ), srgb( 0.25, 0.3, 0.5 ), seed );
			const s = mx_noise_float( P.mul( vec3( 60, 60, 45 ) ) );
			const spot = smoothstep( 0.45, 0.55, s ), ring = smoothstep( 0.3, 0.4, s ).sub( spot );
			const head = mix( mix( blue, srgb( 0.05, 0.07, 0.09 ), ring ), srgb( 0.88, 0.62, 0.26 ), spot );
			const f = v.sub( 0.42 ).div( 0.44 ).mul( 6 );
			const band = smoothstep( 0.7, 0.85, fract( f ) );
			const pale = smoothstep( 0.35, 0.6, mx_noise_float( vec3( P.x.mul( 70 ), floor( f ), 0.5 ) ) ).mul( smoothstep( 0.2, 0.4, fract( f ) ) ).mul( smoothstep( 0.6, 0.45, fract( f ) ) );
			const abdomen = mix( mix( srgb( 0.13, 0.2, 0.26 ), srgb( 0.04, 0.05, 0.07 ), band ), srgb( 0.85, 0.82, 0.68 ), pale );
			const fan = mix( srgb( 0.1, 0.15, 0.22 ), srgb( 0.78, 0.72, 0.55 ), smoothstep( 0.955, 0.985, v ) );
			const back = select( v.lessThan( 0.42 ), head, select( v.lessThan( 0.86 ), abdomen, fan ) );
			const body = mix( back, srgb( 0.75, 0.72, 0.62 ), smoothstep( - 0.3, - 0.8, vUp ).mul( 0.7 ) );
			const legs = mix( srgb( 0.05, 0.05, 0.06 ), srgb( 0.85, 0.82, 0.7 ), step( float( 0.5 ), fract( u.mul( 3.5 ) ) ) );
			const whip = mix( srgb( 0.78, 0.38, 0.4 ), srgb( 0.55, 0.22, 0.25 ), step( float( 0.6 ), fract( u.mul( 12 ) ) ) );
			const antenna = mix( srgb( 0.22, 0.32, 0.55 ), whip, smoothstep( 1.0, 1.3, u ) );
			c.assign( select( isShell, body, select( isAntenna, antenna, legs ) ) );
			rough.assign( 0.45 );

		} );

		return vec4( c, rough );

	} )();

	mat.colorNode = paint.xyz;
	mat.roughnessNode = paint.w;
	if ( underwater ) {

		const light = underwaterLight( underwater.shared, underwater.waveMaps, { specular: float( TISSUE_UNDER_WATER ), swimmerShadows: false } );
		( mat as unknown as { setupLightingModel: () => THREE.LightingModel } ).setupLightingModel = () => new UnderwaterLightingModel( light, { terminator: false } );
		mat.userData.refractedSolarReceiver = true;

	} else {

		( mat as unknown as { setupLightingModel: () => THREE.LightingModel } ).setupLightingModel = () => new GroundBounceLightingModel( { bands: 2, kind: 'crabs' } );
		receiveScreenAO( mat );
		receiveScreenShadow( mat );
		screenThickness( mat, thickness );

	}
	writeMeter( mat );
	return mat;

}

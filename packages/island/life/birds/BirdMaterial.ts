/*!
 * Adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater), src/world/wildlife/BirdBatch.js.
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import * as THREE from 'three/webgpu';
import {
	Fn, If, float, uint, vec3, vec4, mat3, select, mix, smoothstep, step, length, cross, sign, cos, sin, max, abs, floor, fract, clamp,
	dot, pow, vec2, instanceIndex, vertexIndex, varying, positionPrevious, normalLocal, positionViewDirection, normalView, diffuseColor, mx_noise_float,
} from 'three/tsl';
import { TEMPORAL, GroundBounceLightingModel, meterKey, writeMeter } from '../../../render/index.ts';
import { PART } from './BirdShapes.ts';

type F = THREE.Node<'float'>;
type V3 = THREE.Node<'vec3'>;
type V4 = THREE.Node<'vec4'>;
type Reflected = { directDiffuse: V3 };
type Element = ( i: THREE.Node<'uint'> | THREE.Node<'int'> | number ) => V4;

// The seabirds' materials: their pose from each instance's record, and their plumage.
//
// The vertex stage poses each instance from its record, the fragment stage paints the species'
// plumage, and a depth material draws the same pose into the shadow map of what moves.
//
// The vertex stage, as tidewater's bird batch does (4811ba4): the species' rest shape is read by
// the vertex's index from a storage buffer (BirdShapes.ts; the geometry's own position is only a
// placeholder), then posed by part:
//   - the body, the neck, the head and the bill: the head turns about the neck's pivot and moves
//     by its offset, the neck blending from the body into it
//   - the tail: spread across its centre line and pitched about its base
//   - a wing: three bones blended at the joints, mirrored for the right wing, morphed toward the
//     folded shape by the record's `fold`
//   - a leg: a tube from the hip through the posed knee to the foot, the toes at the foot; a leg
//     tucked into the feathers (its knee and foot at the hip) has no width
// and is scaled, turned and placed by the record (no instance matrix). The pose is one laid-out
// function (`birdPose`), its uniforms passed in, which returns the position, the normal and the
// previous position as a matrix's columns: its branches reach the normal's varying
// (docs/reference/three-behaviour.md, Inline functions and varyings). Under the temporal modes the
// previous position is the previous frame's body, wings and legs (the head and the tail take their
// current pose; their motion is small).
//
// The fragment stage paints from the rest position, the rest normal and the part's ( u, v )
// tidewater's plumage per species (the laughing gull's hooded breeding and grey-smudged winter
// birds, the royal tern, the brown pelican's chestnut hind neck in breeding birds, the
// frigatebird's male, female and juvenile, the sanderling in winter), its colours his sRGB values
// taken to linear by the sRGB curve, with a fine feather noise and a painted eye. It is lit as the
// island's figures are (the physical model with the ground's bounce, the ambient volume at degree
// 2 under the receiver name `birds`), and the thin wing and tail feathers let the light through as
// the figures' feathers do (characters/FigureSurfaces.ts): wrapped round to the shade side and a
// glow looking into the sun.

/** The vec4 of an instance's record (the index of each). */
export const REC = {
	POS: 0, Q: 1, QA: 2, QB: 3, QC: 4, HEAD: 5, HEAD_OFF: 6, KNEE_L: 7, FOOT_L: 8, KNEE_R: 9, FOOT_R: 10,
	P_POS: 11, P_Q: 12, P_QA: 13, P_QB: 14, P_QC: 15, P_LEGS: 16, WAVE: 19,
} as const;
/** The vec4 an instance's record takes: three for the previous knees and feet, one for the waves'
 * lift ( x its share, the rest spare). */
export const RECORD = 20;
/** The sea's long waves as the wave maps give them (render/ocean/WaveMaps.ts `wavesAt`). */
export interface BirdWaves { wavesAt( P: V3 ): V4 }
/** The joints' vec4 per species in the joint table: the shoulder ( w the leg's radius ), the
 * elbow, the wrist, the neck's pivot, the tail's base, the hip, the eye ( z, y, x unused, w its
 * radius ), one spare. */
export const JOINTS = 8;
// the most the sea's long waves lower a bird (m)
const WAVE_DROP = 2;

// rotates v by the unit quaternion q
const rotateQ = ( q: V4, v: V3 ): V3 => v.add( cross( q.xyz, cross( q.xyz, v ).add( v.mul( q.w ) ) ).mul( 2 ) );

// a constant colour from tidewater's sRGB triple, linear
const srgb = ( r: number, g: number, b: number ): V3 => {

	const c = new THREE.Color().setRGB( r, g, b, THREE.SRGBColorSpace );
	return vec3( c.r, c.g, c.b );

};

// The pose of one vertex (the header): its position, normal and previous position in the body's
// frame, the model's units, as the columns of a matrix.
const birdPose = /*@__PURE__*/ Fn( ( [ A, B, C, D, QA, QB, QC, pQA, pQB, pQC, qH, headOff, kneeL, footL, kneeR, footR, p16, p17, p18, S4, E4, W4, pivot4, tail4, hip4 ]: V4[] ) => {

	const part = A.w, fold = headOff.w;
	const pl = vec3( 0 ).toVar(), nl = vec3( 0, 1, 0 ).toVar(), pp = vec3( 0 ).toVar();

	If( part.lessThan( PART.TAIL - 0.5 ), () => {

		// the body, the neck, the head and the bill: the head turns about the neck's pivot
		const piv = pivot4.xyz;
		const hp = piv.add( headOff.xyz ).add( rotateQ( qH, A.xyz.sub( piv ) ) );
		const w = B.w.mul( step( part, float( PART.BILL - 0.5 ) ) );
		pl.assign( mix( hp, A.xyz, w ) );
		nl.assign( mix( rotateQ( qH, B.xyz ), B.xyz, w ) );
		pp.assign( pl );

	} ).ElseIf( part.lessThan( PART.ARM - 0.5 ), () => {

		// the tail: spread about its centre line, pitched about its base
		const T = tail4.xyz;
		const d = A.xyz.sub( T ).mul( vec3( footL.w, 1, 1 ) );
		const c = cos( kneeL.w ), s = sin( kneeL.w );
		pl.assign( T.add( vec3( d.x, d.y.mul( c ).add( d.z.mul( s ) ), d.z.mul( c ).sub( d.y.mul( s ) ) ) ) );
		nl.assign( vec3( B.x, B.y.mul( c ).add( B.z.mul( s ) ), B.z.mul( c ).sub( B.y.mul( s ) ) ) );
		pp.assign( pl );

	} ).ElseIf( part.lessThan( PART.LEG - 0.5 ), () => {

		// a wing: three bones, mirrored for the right wing, blended at the joints, morphed into the
		// folded shape
		const side = sign( A.x );
		const mir = vec4( 1, side, side, 1 );
		const sx = vec3( side, 1, 1 );
		const S = S4.xyz.mul( sx ), E = E4.xyz.mul( sx ), W = W4.xyz.mul( sx );
		const seg = part.sub( PART.ARM );
		const inArm = step( seg, float( 0.5 ) ), inForearm = step( seg, float( 1.5 ) ).sub( inArm );
		const inHand = float( 1 ).sub( inArm ).sub( inForearm );
		// a bone's turn of the position and the normal, blended as the vertex's bone and weight ask
		const wing = ( a: V4, b: V4, c: V4 ) => {

			const Ep = S.add( rotateQ( a, E.sub( S ) ) );
			const Wp = Ep.add( rotateQ( b, W.sub( E ) ) );
			const pa = S.add( rotateQ( a, A.xyz.sub( S ) ) ).toVar();
			const pb = Ep.add( rotateQ( b, A.xyz.sub( E ) ) ).toVar();
			const pc = Wp.add( rotateQ( c, A.xyz.sub( W ) ) ).toVar();
			const p = pa.mul( inArm ).add( mix( pb, pa, B.w ).mul( inForearm ) ).add( mix( pc, pb, B.w ).mul( inHand ) );
			const na = rotateQ( a, B.xyz ).toVar(), nb = rotateQ( b, B.xyz ).toVar(), nc = rotateQ( c, B.xyz ).toVar();
			const n = na.mul( inArm ).add( mix( nb, na, B.w ).mul( inForearm ) ).add( mix( nc, nb, B.w ).mul( inHand ) );
			return { p, n };

		};

		const now = wing( QA.mul( mir ), QB.mul( mir ), QC.mul( mir ) );
		pl.assign( mix( now.p, C.xyz, fold ) );
		nl.assign( mix( now.n, D.xyz, fold ) );
		const before = wing( pQA.mul( mir ), pQB.mul( mir ), pQC.mul( mir ) );
		pp.assign( mix( before.p, C.xyz, fold ) );

	} ).Else( () => {

		// a leg: the tube hip -> knee -> ankle, the foot at the ankle
		const side = A.x, seg = A.y;
		const hip = hip4.xyz.mul( vec3( side, 1, 1 ) );
		const left = step( float( 0 ), side );
		const atHip = step( seg, float( 0.5 ) ), atKnee = step( seg, float( 1.5 ) ).sub( atHip );
		// (a foot's vertex takes the ankle's ring, mixed out below, so no weight is NaN)
		const atAnkle = float( 1 ).sub( atHip ).sub( atKnee ), isFoot = float( 1 ).sub( step( seg, float( 2.5 ) ) );
		const leg = ( knee: V3, foot: V3 ) => {

			const c = hip.mul( atHip ).add( knee.mul( atKnee ) ).add( foot.mul( atAnkle ) );
			const d0 = knee.sub( hip ).mul( atHip ).add( foot.sub( hip ).mul( atKnee ) ).add( foot.sub( knee ).mul( atAnkle ) );
			const dir = d0.div( max( length( d0 ), 1e-5 ) );
			// (a tucked leg has no direction: no normalize of a zero vector)
			const across = cross( dir, vec3( 1, 0, 0.001 ) );
			const ax = across.div( max( length( across ), 1e-6 ) );
			const ay = cross( dir, ax );
			const radial = ax.mul( B.x ).add( ay.mul( B.y ) );
			// a tucked leg (collapsed into the hip) has no width
			const r = S4.w.mul( B.z ).mul( smoothstep( 0, 0.01, length( knee.sub( hip ) ).add( length( foot.sub( knee ) ) ) ) );
			const ring = c.add( radial.mul( r ) );
			const toes = foot.add( C.xyz.mul( smoothstep( 0, 0.01, length( foot.sub( knee ) ) ) ) );
			return { p: mix( ring, toes, isFoot ), n: mix( radial, vec3( 0, 1, 0 ), isFoot ) };

		};

		const now = leg( mix( kneeR.xyz, kneeL.xyz, left ), mix( footR.xyz, footL.xyz, left ) );
		pl.assign( now.p );
		nl.assign( now.n );
		// the previous knees and feet: ( kneeL, footL.x ), ( footL.yz, kneeR.xy ), ( kneeR.z, footR )
		const pKneeL = p16.xyz, pFootL = vec3( p16.w, p17.x, p17.y ), pKneeR = vec3( p17.z, p17.w, p18.x ), pFootR = p18.yzw;
		pp.assign( leg( mix( pKneeR, pKneeL, left ), mix( pFootR, pFootL, left ) ).p );

	} );

	return mat3( pl, nl, pp );

} ).setLayout( {
	name: 'birdPose', type: 'mat3',
	inputs: [ 'A', 'B', 'C', 'D', 'QA', 'QB', 'QC', 'pQA', 'pQB', 'pQC', 'qH', 'headOff', 'kneeL', 'footL', 'kneeR', 'footR', 'p16', 'p17', 'p18', 'S', 'E', 'W', 'pivot', 'tail', 'hip' ].map( ( name ) => ( { name, type: 'vec4' } ) ),
} );

// light through thin feathers (the header): wrapped round to the shade side, and a glow looking
// into the sun, scaled by the fragment's share `through`
class BirdLighting extends GroundBounceLightingModel {

	private readonly through: F;

	constructor( through: F ) {

		super( { bands: 2, kind: 'birds' } );
		this.through = through;

	}

	direct( input: THREE.LightingModelDirectInput, builder?: THREE.NodeBuilder ): void {

		( super.direct as ( i: THREE.LightingModelDirectInput, b?: THREE.NodeBuilder ) => void )( input, builder );
		// along the key's shading direction, as the physical direct term (lighting/KeyLift.ts)
		const L = this.shadeDirection( input.lightDirection as V3 ), V = positionViewDirection, N = normalView;
		const wrap = clamp( dot( N, L ).mul( 0.5 ).add( 0.5 ), 0, 1 );
		const back = pow( clamp( dot( V.negate(), L ), 0, 1 ), 3 );
		const through = wrap.mul( wrap ).mul( 0.25 ).add( back.mul( 0.6 ) ).mul( this.through );
		( input.reflectedLight as unknown as Reflected ).directDiffuse.addAssign( ( input.lightColor as V3 ).mul( diffuseColor.rgb ).mul( through ).mul( 1 / Math.PI ) );
		// the light through in the metering illuminance (lighting/MeterLight.ts)
		meterKey.addAssign( ( input.lightColor as V3 ).mul( through ) );

	}

}

// what both materials read of a vertex: its instance's record, its rest shape and its species'
// joints, and the pose of `birdPose`
function birdInputs( records: Element, shapes: Element, joints: Element, vertices: number ) {

	const rec = ( k: number ) => records( instanceIndex.mul( RECORD ).add( k ) );
	const r0 = rec( REC.POS ), q = rec( REC.Q ), kneeR = rec( REC.KNEE_R ), footR = rec( REC.FOOT_R ), headOff = rec( REC.HEAD_OFF );
	const si = uint( kneeR.w.add( 0.5 ) );
	const base = si.mul( vertices ).add( vertexIndex ).mul( 4 );
	const A = shapes( base ), B = shapes( base.add( 1 ) ), C = shapes( base.add( 2 ) ), D = shapes( base.add( 3 ) );
	const jb = si.mul( JOINTS );
	const joint = ( k: number ) => joints( jb.add( k ) );
	const pose = () => birdPose(
		A, B, C, D, rec( REC.QA ), rec( REC.QB ), rec( REC.QC ), rec( REC.P_QA ), rec( REC.P_QB ), rec( REC.P_QC ),
		rec( REC.HEAD ), headOff, rec( REC.KNEE_L ), rec( REC.FOOT_L ), kneeR, footR,
		rec( REC.P_LEGS ), rec( REC.P_LEGS + 1 ), rec( REC.P_LEGS + 2 ),
		joint( 0 ), joint( 1 ), joint( 2 ), joint( 3 ), joint( 4 ), joint( 5 ),
	) as unknown as { element( column: number ): V3 };
	return { rec, r0, q, kneeR, footR, headOff, A, B, C, D, pose };

}

/** The birds' depth in the shadow map of what moves (render's lighting/MovingShadows.ts `addCaster`):
 * the same pose, lifted by the same waves, no colour. */
export function makeBirdShadowMaterial( records: Element, shapes: Element, joints: Element, vertices: number, waves: BirdWaves | null = null ): THREE.MeshBasicNodeMaterial {

	const mat = new THREE.MeshBasicNodeMaterial();
	mat.name = 'birds shadow';
	const { rec, r0, q, pose } = birdInputs( records, shapes, joints, vertices );
	mat.positionNode = Fn( () => {

		const at = r0.xyz.add( rotateQ( q, pose().element( 0 ).mul( r0.w ) ) );
		return waves ? at.add( vec3( 0, waves.wavesAt( vec3( r0.x, 0, r0.z ) ).x.max( - WAVE_DROP ).mul( rec( REC.WAVE ).x ), 0 ) ) : at;

	} )();
	mat.colorWrite = false;
	// (as the map's own material: MovingShadows.ts)
	mat.blending = THREE.NoBlending;
	mat.side = THREE.DoubleSide;
	return mat;

}

/** The material, reading the instances' records (`records`, RECORD vec4 each), the species' rest
 * shapes (`shapes`, four vec4 a vertex, species-major, `vertices` a species) and the joint table
 * (`joints`, JOINTS vec4 a species). A bird on or just over the sea rises and falls with its long
 * waves (`waves`) by its record's share: the whole bird by the height under its body's centre, at
 * most WAVE_DROP down (the maps hold a deep trough over dry ground, WaveMaps.ts), the previous
 * position by the same (a frame's change of the long waves' height is small). */
export function makeBirdMaterial( records: Element, shapes: Element, joints: Element, vertices: number, waves: BirdWaves | null = null ): THREE.MeshStandardNodeMaterial {

	const mat = new THREE.MeshStandardNodeMaterial( { roughness: 0.72, metalness: 0 } );
	mat.name = 'birds';
	const { rec, r0, q, kneeR, footR, headOff, A, B, C, D, pose } = birdInputs( records, shapes, joints, vertices );

	mat.positionNode = Fn( () => {

		const posed = pose();
		const pl = posed.element( 0 ), nl = posed.element( 1 ), pp = posed.element( 2 );
		// (the level of the sea under it: wavesAt reads the maps only under its reach above the sea)
		const lift = waves ? vec3( 0, waves.wavesAt( vec3( r0.x, 0, r0.z ) ).x.max( - WAVE_DROP ).mul( rec( REC.WAVE ).x ), 0 ).toVar() : vec3( 0 );
		normalLocal.assign( rotateQ( q, nl ) );
		if ( TEMPORAL ) {

			const p11 = rec( REC.P_POS ), pq = rec( REC.P_Q );
			positionPrevious.assign( p11.xyz.add( rotateQ( pq, pp.mul( p11.w ) ) ).add( lift ) );

		}

		// (the mesh's matrix is the identity: this is the world's position)
		return r0.xyz.add( rotateQ( q, pl.mul( r0.w ) ) ).add( lift );

	} )();
	if ( TEMPORAL ) mat.userData.previousPosition = true;

	// what the fragment stage paints from (blends of weight 0 or 1, never a select of what the
	// vertex stage reads: three-behaviour.md, select() of large operands)
	const isLegV = step( float( PART.LEG - 0.5 ), A.w );
	const vRest = varying( mix( A.xyz, C.xyz, isLegV ), 'vBirdRest' ) as V3;
	const vRestN = varying( B.xyz, 'vBirdRestN' ) as V3;
	// the part, u, v, and the species plus 0.9 times the seed
	const vInfo = varying( vec4( A.w, C.w, D.w, kneeR.w.add( fract( footR.w ).mul( 0.9 ) ) ), 'vBirdInfo' ) as V4;
	const vFold = varying( headOff.w, 'vBirdFold' ) as F;

	const part = floor( vInfo.x.add( 0.5 ) );
	const u = vInfo.y, v = abs( vInfo.z );
	const species = floor( vInfo.w ), seed = fract( vInfo.w ).div( 0.9 );
	const P = vRest, N = vRestN, fold = vFold;
	const isBill = abs( part.sub( PART.BILL ) ).lessThan( 0.5 ), isTail = abs( part.sub( PART.TAIL ) ).lessThan( 0.5 );
	const isWing = part.greaterThan( PART.ARM - 0.5 ).and( part.lessThan( PART.LEG - 0.5 ) ), isLeg = part.greaterThan( PART.LEG - 0.5 );
	const top = N.y.greaterThan( 0 );
	// the feathers' fine texture, in the rest frame
	const fnz = mx_noise_float( P.mul( 160 ) );

	const plumage = Fn( () => {

		const c = vec3( 0.5 ).toVar();
		const rough = float( 0.72 ).toVar();

		If( species.lessThan( 0.5 ), () => {

			// the laughing gull: a slate mantle and upperwing, black primaries with a white trailing
			// edge, a white body and tail; breeding birds a black hood, winter birds a grey smudge
			const white = srgb( 0.93, 0.93, 0.92 ), slate = srgb( 0.38, 0.4, 0.43 ), black = srgb( 0.05, 0.05, 0.055 );
			const hooded = seed.lessThan( 0.5 );
			const mantle = smoothstep( 0.1, 0.45, N.y ).mul( smoothstep( - 0.1, - 0.07, P.z ) ).mul( smoothstep( 0.1, 0.075, P.z ) );
			const head = smoothstep( 0.1, 0.115, P.z );
			const eyeArc = smoothstep( 0.006, 0.004, length( vec2( P.z.sub( 0.139 ), P.y.sub( 0.037 ) ) ) ).mul( smoothstep( 0.002, 0.004, length( vec2( P.z.sub( 0.141 ), P.y.sub( 0.032 ) ) ) ) );
			const hood = select( hooded, head.mul( eyeArc.oneMinus() ), head.mul( smoothstep( 0.012, 0.004, length( vec2( P.z.sub( 0.126 ), P.y.sub( 0.03 ) ) ) ) ).mul( 0.45 ) );
			const body = mix( mix( white, slate, mantle ), select( hooded, black, srgb( 0.45, 0.45, 0.47 ) ), hood );
			const tipK = smoothstep( 0.68, 0.76, u );
			const edge = smoothstep( 0.9, 0.97, v ).mul( tipK.oneMinus() ).mul( fold.oneMinus() );
			const wingTop = mix( mix( slate, white, edge ), black, tipK );
			const wingBot = mix( mix( white, srgb( 0.72, 0.73, 0.75 ), smoothstep( 0.3, 0.9, u ).mul( 0.6 ) ), black, smoothstep( 0.78, 0.9, u ) );
			c.assign( select( isWing, select( top, wingTop, wingBot ), select( isTail, white, body ) ) );
			c.assign( select( isBill, select( hooded, srgb( 0.42, 0.07, 0.07 ), srgb( 0.12, 0.08, 0.08 ) ), c ) );
			c.assign( select( isLeg, srgb( 0.16, 0.07, 0.07 ), c ) );

		} ).ElseIf( species.lessThan( 1.5 ), () => {

			// the royal tern: a pale grey mantle and upperwing with a dusky wedge in the primaries, a
			// white body, a shaggy black crest behind a white forehead, an orange bill, black legs
			const white = srgb( 0.95, 0.95, 0.94 ), grey = srgb( 0.74, 0.77, 0.8 );
			const mantle = smoothstep( 0.15, 0.5, N.y ).mul( smoothstep( - 0.095, - 0.07, P.z ) ).mul( smoothstep( 0.1, 0.075, P.z ) );
			const cap = smoothstep( 0.108, 0.12, P.z ).mul( smoothstep( 0.158, 0.145, P.z ) ).mul( smoothstep( 0.028, 0.033, P.y ) );
			const body = mix( mix( white, grey, mantle ), srgb( 0.04, 0.04, 0.045 ), cap );
			const wedge = smoothstep( 0.66, 0.8, u ).mul( smoothstep( 0.2, 0.0, v ).mul( 0.5 ).add( 0.5 ) );
			const wingTop = mix( grey, srgb( 0.32, 0.33, 0.35 ), wedge );
			const wingBot = mix( white, srgb( 0.55, 0.56, 0.58 ), smoothstep( 0.82, 0.95, u ).mul( smoothstep( 0.4, 1.0, v ) ) );
			c.assign( select( isWing, select( top, wingTop, wingBot ), select( isTail, mix( white, grey, 0.3 ), body ) ) );
			c.assign( select( isBill, srgb( 0.95, 0.45, 0.1 ), c ) );
			c.assign( select( isLeg, srgb( 0.05, 0.05, 0.05 ), c ) );

		} ).ElseIf( species.lessThan( 2.5 ), () => {

			// the brown pelican: a silvery grey-brown back, a dark belly, a cream-white head and neck
			// (a chestnut hind neck in breeding birds), dark flight feathers, a grey bill, a dark pouch
			const back = mix( srgb( 0.44, 0.42, 0.38 ), srgb( 0.68, 0.67, 0.63 ), smoothstep( 0.0, 0.6, fnz ).mul( smoothstep( 0.0, 0.6, N.y ) ) );
			const belly = srgb( 0.24, 0.22, 0.2 );
			const neckZone = smoothstep( 0.12, 0.17, P.z );
			const head = mix( srgb( 0.92, 0.9, 0.82 ), srgb( 0.95, 0.86, 0.55 ), smoothstep( 0.27, 0.3, P.z ).mul( smoothstep( 0.13, 0.15, P.y ) ) );
			const hindNeck = select( seed.lessThan( 0.4 ), srgb( 0.28, 0.14, 0.09 ), srgb( 0.9, 0.88, 0.82 ) );
			const neckCol = mix( hindNeck, head, smoothstep( 0.2, 0.235, P.z ) );
			const body = mix( mix( belly, back, smoothstep( - 0.35, 0.25, N.y ) ), mix( neckCol, head, smoothstep( 0.22, 0.25, P.z ) ), neckZone );
			const flight = max( smoothstep( 0.52, 0.6, u ), smoothstep( 0.45, 0.62, v ).mul( fold.oneMinus() ) );
			const wingTop = mix( mix( srgb( 0.56, 0.55, 0.51 ), srgb( 0.72, 0.71, 0.67 ), fnz.mul( 0.5 ).add( 0.5 ).mul( 0.6 ) ), srgb( 0.1, 0.09, 0.085 ), flight );
			const wingBot = mix( srgb( 0.2, 0.19, 0.18 ), srgb( 0.45, 0.44, 0.42 ), smoothstep( 0.2, 0.35, v ).mul( smoothstep( 0.6, 0.4, v ) ).mul( smoothstep( 0.6, 0.3, u ) ) );
			c.assign( select( isWing, select( top, wingTop, wingBot ), select( isTail, srgb( 0.2, 0.19, 0.18 ), body ) ) );
			const pouch = smoothstep( 0.3, 0.38, v ).mul( smoothstep( 0.7, 0.62, v ) );
			c.assign( select( isBill, mix( mix( srgb( 0.58, 0.54, 0.5 ), srgb( 0.75, 0.55, 0.45 ), smoothstep( 0.6, 1.0, u ) ), srgb( 0.22, 0.21, 0.2 ), pouch ), c ) );
			c.assign( select( isLeg, srgb( 0.12, 0.12, 0.12 ), c ) );

		} ).ElseIf( species.lessThan( 3.5 ), () => {

			// the magnificent frigatebird: black with a faint gloss; females a white breast and a brown
			// bar on the upperwing, juveniles a white head and breast, males a red throat
			const black = srgb( 0.035, 0.035, 0.04 );
			const female = seed.lessThan( 0.45 ), juvenile = seed.greaterThan( 0.85 );
			const breast = smoothstep( 0.2, - 0.3, N.y ).mul( smoothstep( - 0.06, 0.0, P.z ) ).mul( smoothstep( 0.14, 0.1, P.z ) );
			const headW = smoothstep( 0.13, 0.16, P.z );
			const white = srgb( 0.9, 0.9, 0.88 );
			const body = mix( black, white, select( juvenile, max( breast, headW ), select( female, breast, float( 0 ) ) ) );
			const throat = smoothstep( 0.13, 0.16, P.z ).mul( smoothstep( 0.0, - 0.5, N.y ) ).mul( select( female.or( juvenile ), float( 0 ), float( 1 ) ) );
			const bar = smoothstep( 0.08, 0.14, u ).mul( smoothstep( 0.45, 0.38, u ) ).mul( smoothstep( 0.12, 0.22, v ) ).mul( smoothstep( 0.5, 0.4, v ) ).mul( select( female.or( juvenile ), float( 1 ), float( 0.4 ) ) );
			const wingTop = mix( black, srgb( 0.32, 0.25, 0.18 ), bar );
			c.assign( select( isWing, select( top, wingTop, black ), select( isTail, black, mix( body, srgb( 0.55, 0.06, 0.05 ), throat ) ) ) );
			c.assign( select( isBill, srgb( 0.5, 0.52, 0.56 ), c ) );
			c.assign( select( isLeg, srgb( 0.35, 0.28, 0.28 ), c ) );
			rough.assign( 0.55 );

		} ).Else( () => {

			// the sanderling in winter: pale grey above with dark feather centres, white below, a dark
			// shoulder and primaries, a bold white wing bar, a black bill and legs
			const white = srgb( 0.95, 0.95, 0.94 ), grey = mix( srgb( 0.62, 0.62, 0.6 ), srgb( 0.48, 0.48, 0.47 ), smoothstep( 0.2, 0.7, fnz ) );
			const upper = smoothstep( - 0.05, 0.35, N.y ).mul( max( smoothstep( 0.092, 0.08, P.z ), smoothstep( 0.2, 0.6, N.y ) ) );
			const body = mix( white, grey, upper );
			const bar = smoothstep( 0.18, 0.26, u ).mul( smoothstep( 0.78, 0.7, u ) ).mul( smoothstep( 0.42, 0.48, v ) ).mul( smoothstep( 0.66, 0.6, v ) ).mul( fold.oneMinus() );
			const shoulder = smoothstep( 0.2, 0.3, u ).mul( smoothstep( 0.55, 0.45, u ) ).mul( smoothstep( 0.3, 0.1, v ) );
			const wingTop = mix( mix( mix( grey, srgb( 0.12, 0.12, 0.12 ), smoothstep( 0.62, 0.72, u ) ), white, bar ), srgb( 0.1, 0.1, 0.1 ), shoulder.mul( 0.8 ) );
			c.assign( select( isWing, select( top, wingTop, white ), select( isTail, mix( grey, srgb( 0.2, 0.2, 0.2 ), smoothstep( 0.25, 0.0, abs( u.sub( 0.5 ) ) ) ), body ) ) );
			c.assign( select( isBill.or( isLeg ), srgb( 0.04, 0.04, 0.04 ), c ) );

		} );

		// the eye: dark, with a pale iris for the pelican
		const eye = joints( uint( species ).mul( JOINTS ).add( 6 ) );
		const ed = length( vec2( P.z.sub( eye.z ), P.y.sub( eye.y ) ) );
		const onHead = part.lessThan( PART.BILL - 0.5 ).and( abs( P.x ).greaterThan( 0.004 ) );
		const iris = smoothstep( eye.w, eye.w.mul( 0.8 ), ed ).mul( select( onHead, float( 1 ), float( 0 ) ) );
		const pupil = smoothstep( eye.w.mul( 0.6 ), eye.w.mul( 0.45 ), ed ).mul( select( onHead, float( 1 ), float( 0 ) ) );
		const irisCol = select( abs( species.sub( 2 ) ).lessThan( 0.5 ), srgb( 0.8, 0.75, 0.55 ), srgb( 0.05, 0.03, 0.02 ) );
		c.assign( mix( mix( c, irisCol, iris ), srgb( 0.01, 0.01, 0.01 ), pupil ) );
		rough.assign( mix( select( isBill.or( isLeg ), float( 0.4 ), rough ), float( 0.15 ), iris ) );
		// the fine feather texture, the feathers' bases darker toward the wings' trailing edge
		c.mulAssign( fnz.mul( 0.06 ).add( 1 ).mul( select( isWing, mix( float( 1 ), float( 0.92 ), smoothstep( 0.5, 1.0, v ).mul( fold.oneMinus() ) ), float( 1 ) ) ) );
		return vec4( c, rough );

	} )();

	// the share of the light that passes the thin wing and tail feathers (the pelican's and the
	// frigatebird's thicker and darker)
	const through = select( isWing.or( isTail ), float( 0.35 ), float( 0 ) )
		.mul( select( abs( species.sub( 2 ) ).lessThan( 0.5 ), float( 0.5 ), select( abs( species.sub( 3 ) ).lessThan( 0.5 ), float( 0.3 ), float( 1 ) ) ) );

	mat.colorNode = plumage.xyz;
	mat.roughnessNode = plumage.w;
	( mat as unknown as { setupLightingModel: () => THREE.LightingModel } ).setupLightingModel = () => new BirdLighting( through );
	writeMeter( mat );
	return mat;

}

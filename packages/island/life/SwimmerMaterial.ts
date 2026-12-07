/*!
 * Portions adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater), src/world/fish/FishMaterial.js.
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import * as THREE from 'three/webgpu';
import {
	Fn, attribute, float, vec2, vec3, vec4, color, sin, cos, mix, smoothstep, floor, fract, abs, sign, select, length, dot, max,
	normalize, cross, positionGeometry, normalGeometry, normalLocal, positionPrevious, atan, pow, step, normalView, positionView, min, fwidth, uniform,
} from 'three/tsl';
import { type Shared, type WaveMaps, underwaterLight, UnderwaterLightingModel, TEMPORAL, writeMeter } from '../../render/index.ts';
import { PART, type Anatomy } from './FishGeometry.ts';
import { RAY_ROOT } from './CreatureGeometry.ts';
import { TISSUE_UNDER_WATER } from './FloorMaterial.ts';

type F = THREE.Node<'float'>;
type V2 = THREE.Node<'vec2'>;
type V3 = THREE.Node<'vec3'>;
type V4 = THREE.Node<'vec4'>;

// The material of the sea's creatures, one per kind, posed and painted from the vertex's data.
//
// Drawn from instances (SeaLife.ts), posed in the vertex stage and painted in the fragment stage
// from the vertex's place on the body.
//
// The vertex stage poses the model by how the kind swims (`Motion`), as tidewater's swimVertex
// does (4811ba4):
//   - a fish: a travelling wave down the body that grows toward the tail, sideways, and the
//     turning bend; its paired fins (wings) fold back by `fold` (the instance's)
//   - an eagle ray: each wing turns up and down about its root along the body's side, bending
//     toward its tip, which follows a beat behind; the whip tail trails
//   - the turtle: the front flippers beat like wings, down and back in the power stroke and up and
//     forward in the recovery, twisting their leading edge down as they come down; the hind ones
//     paddle a little
//   - a jelly: the bell's margin draws in and down in a quick contraction and eases back out, a
//     pulse a stroke; the oral arms trail and sway
// A part grown on the body (Appendage.ts: a fish's paired fins, the turtle's flippers, a jelly's
// arms) moves only by bending: each vertex turns (or, an arm, moves) about its station's root by
// the motion times its weight (aRoot: xyz the root, w the weight, 0 on the root and inside the
// body), so its root never leaves the body.
// Then it scales, turns and places the creature by its instance (iPose, iTurn: no instance matrix,
// the pose is local). Under the temporal modes the same pose at the instance's previous position
// and phase is the previous position.
//
// The fragment stage paints the skin from aData (FishGeometry.ts, CreatureGeometry.ts) by the
// kind's painter (FishSkin and the others below): counter-shading, the species' markings and fins,
// a painted eye. A jelly's clear bell is alpha blended over what lies behind it (`transparent`, no
// depth write): three draws it after the opaque scene in the same pass, so it is in the opaque
// copy the water refracts (post/PipelinePasses.ts), and it stays out of the opaque depth copies
// (post/OpaquePrepass.ts). Its instances and their triangles blend in their fixed order, unsorted:
// at its alpha (a tenth or so over most of the bell) the order hardly shows. (A share of the
// pixels kept by alpha to coverage, or with one sample by an ordered dither that the temporal
// resolve was to average, broke the bell into bright dots under TAA: under the water the resolve
// reprojects by the sea's motion, not the jelly's, and a dither keeping one pixel in sixteen
// never converged.) The blend is premultiplied: what the tissue reflects is scaled by its alpha,
// what it gives is added whole, as a thin emitting layer gives its light however little of the
// light behind it it stops. A painter's `glow` is the skin's own light (emission), scaled
// by the night's share (`setSwimmerGlow`, each frame: SeaLife.ts): none by day. A fish's silvery flank is a metal-like specular layer (guanine),
// so a school that turns flashes; the rest of the skin reflects under the water at living tissue's
// share (FloorMaterial.ts TISSUE_UNDER_WATER). It is lit as everything under the water is
// (Underwater.ts: the key down the water column, the ambient dimmer with depth); above the water
// (a shark's dorsal fin, a turtle's head taking a breath), as in the air. Its ambient diffuse is
// the ambient volume's (lighting/AmbientSample.ts) through the model's default, weighted by depth.

/** How a kind swims (the vertex stage's pose). */
export type Motion = 'fish' | 'eagleRay' | 'turtle' | 'jelly';

/** What a painter returns: the albedo (linear), the metalness and the roughness; for a clear body
 * (a jelly), `alpha`, the share of the pixel the tissue covers; `glow`, the light the skin gives by
 * a full night (emission, scene units). */
export interface Surface { color: V3; metal: F; rough: F; alpha?: F; glow?: V3 }

// the night's share of the swimmers' own light, times the lamps' scale (2 to minus the exposure's
// night lift, as the island's other lights: world/Yunpeng.ts)
const swimmerGlow = uniform( 0 );
/** Sets the swimmers' own light for the frame: the night's share of it times the lamps' scale
 * (SeaLife.ts does, each update). */
export function setSwimmerGlow( level: number ): void {

	swimmerGlow.value = level;

}

/** A painter: the surface from aData, the part and the rest position (the model's units). */
export type Painter = ( aData: V4, part: F, p: V3 ) => Surface;

// the metalness of a fully silvered flank (FishSkin.silver 1)
const SILVER_METAL = 0.6;

/** A wing's rays turn back to this share of their spread angle when folded. */
const FOLD = 0.1;

// rotates v by the unit quaternion q
const rotateQ = ( q: V4, v: V3 ): V3 => v.add( cross( q.xyz, cross( q.xyz, v ).add( v.mul( q.w ) ) ).mul( 2 ) );

// turns v by angle a about the body's long axis (z); about the vertical; about the axis across
// (x)
const turnX = ( v: V3, a: F ) => vec3( v.x, v.y.mul( cos( a ) ).sub( v.z.mul( sin( a ) ) ), v.y.mul( sin( a ) ).add( v.z.mul( cos( a ) ) ) );
const turnZ = ( v: V3, a: F ) => vec3( v.x.mul( cos( a ) ).sub( v.y.mul( sin( a ) ) ), v.x.mul( sin( a ) ).add( v.y.mul( cos( a ) ) ), v.z );
const turnY = ( v: V3, a: F ) => vec3( v.x.mul( cos( a ) ).add( v.z.mul( sin( a ) ) ), v.y, v.z.mul( cos( a ) ).sub( v.x.mul( sin( a ) ) ) );

// a cheap hash and value noise for blotches and markings
const hash21 = ( p: V2 ): F => fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ).mul( 43758.5453 ) );
const vnoise = ( p: V2 ): F => {

	const i = floor( p ), f = fract( p );
	const w = f.mul( f ).mul( f.mul( - 2 ).add( 3 ) );
	const a = hash21( i ), b = hash21( i.add( vec2( 1, 0 ) ) ), c = hash21( i.add( vec2( 0, 1 ) ) ), d = hash21( i.add( vec2( 1, 1 ) ) );
	return mix( mix( a, b, w.x ), mix( c, d, w.x ), w.y );

};

const c = ( hex: number ): V3 => color( hex ) as unknown as V3;
const isPart = ( part: F, id: number ) => abs( part.sub( id ) ).lessThan( 0.5 );

/** A fish's stroke, where it is not the default's (a bony fish's, whose wave grows from a stiff
 * head to the tail): the wave's number (rad per body length) and its envelope along the body, a
 * quadratic's coefficients ( c0 + c1 u + c2 u^2: the share of the amplitude at u, 1 at the tail). */
export interface Stroke { wave: number; envelope: readonly [ number, number, number ] }

/** How a kind is posed (the vertex stage's): how it swims, a lofted kind's table (its wings fold
 * about their roots) and a fish's stroke, where it is not a bony fish's. */
export interface SwimmerBody { motion: Motion; anatomy?: Anatomy; stroke?: Stroke }

/** The material for a mesh whose instances carry iPose ( x, y, z, length ), iTurn (quaternion),
 * iMotion ( phase, amplitude, bend, fold ) and iBefore ( the previous x, y, z, phase ). */
export function makeSwimmerMaterial( o: SwimmerBody & { name: string; paint: Painter; shared: Shared; waveMaps: WaveMaps } ): THREE.MeshStandardNodeMaterial {

	const mat = new THREE.MeshStandardNodeMaterial();
	mat.name = o.name;
	const aData = attribute( 'aData', 'vec4' );
	const part = floor( aData.y.add( 0.01 ) );
	const { posed, place } = swimmerPose( o );
	const pose = attribute( 'iPose', 'vec4' ), turn = attribute( 'iTurn', 'vec4' );
	const motion = attribute( 'iMotion', 'vec4' ), before = attribute( 'iBefore', 'vec4' );

	mat.positionNode = Fn( () => {

		const now = posed( motion.x );
		normalLocal.assign( rotateQ( turn, now.n ) );
		if ( TEMPORAL ) positionPrevious.assign( place( posed( before.w ).p, before.xyz ) );
		return place( now.p, pose.xyz );

	} )();
	if ( TEMPORAL ) mat.userData.previousPosition = true;

	const surface = o.paint( aData, part, positionGeometry );
	mat.colorNode = surface.color;
	// a clear body blends over what lies behind it, its alpha the share of the light behind it that
	// it covers, in every anti-aliasing mode (see the header)
	const glow = surface.glow ? surface.glow.mul( swimmerGlow ) : null;
	if ( glow ) mat.emissiveNode = glow;
	if ( surface.alpha ) {

		mat.transparent = true;
		mat.depthWrite = false;
		mat.opacityNode = surface.alpha.clamp( 0, 1 );
		// premultiplied: the light it reflects scaled by its alpha, the light it gives added whole
		// (three's own premultiplication scales the emission too)
		mat.premultipliedAlpha = true;
		const emission = glow ?? vec3( 0 );
		( mat as unknown as { setupPremultipliedAlpha: ( b: unknown, out: THREE.Node<'vec4'> ) => THREE.Node<'vec4'> } ).setupPremultipliedAlpha = ( _b, out ) =>
			vec4( out.rgb.mul( out.a ).add( emission.mul( out.a.oneMinus() ) ), out.a );

	}
	mat.metalnessNode = surface.metal;
	mat.roughnessNode = surface.rough;

	// the skin reflects under the water at living tissue's share, the guanine's silver as in the air
	// (a stack of thin crystal plates, a reflector made to work in water)
	const silvered = surface.metal.div( SILVER_METAL ).clamp( 0, 1 );
	const light = underwaterLight( o.shared, o.waveMaps, { specular: mix( float( TISSUE_UNDER_WATER ), float( 1 ), silvered ), swimmerShadows: false } );
	( mat as unknown as { setupLightingModel: () => THREE.LightingModel } ).setupLightingModel = () => new UnderwaterLightingModel( light, { terminator: false } );
	writeMeter( mat );
	return mat;

}

/** Where the instance's vertex lies this frame (world): the shadow map's caster
 * (render/lighting/SwimmerShadows.ts), posed and placed as the material does, with nothing of the
 * previous frame. */
export function swimmerCasterPosition( o: SwimmerBody ): V3 {

	const { posed, place } = swimmerPose( o );
	return Fn( () => place( posed( attribute( 'iMotion', 'vec4' ).x ).p, attribute( 'iPose', 'vec4' ).xyz ) )() as V3;

}

// The model posed at a phase of its stroke (the header), and placed by its instance.
function swimmerPose( o: SwimmerBody ): { posed: ( phase: F ) => { p: V3; n: V3 }; place: ( p: V3, at: V3 ) => V3 } {

	const aData = attribute( 'aData', 'vec4' );
	// a grown part's vertex: its station's root and its bending weight (Appendage.ts)
	const aRoot = attribute( 'aRoot', 'vec4' );
	const root = aRoot.xyz, weight = aRoot.w;
	const pose = attribute( 'iPose', 'vec4' ), turn = attribute( 'iTurn', 'vec4' );
	const motion = attribute( 'iMotion', 'vec4' );
	const part = floor( aData.y.add( 0.01 ) );
	const u = aData.x;
	const S = o.anatomy;

	// the model at a phase of its stroke
	const posed = ( phase: F ): { p: V3; n: V3 } => {

		const p = positionGeometry.toVar(), n = normalGeometry.toVar();
		if ( o.motion === 'fish' ) {

			// the paired fins fold back, each ray bending about its root on the body
			if ( S ) for ( const [ id, W ] of [ [ PART.PECTORAL, S.pectoral ], [ PART.PELVIC, S.pelvic ] ] as const ) {

				if ( W.rays === 0 ) continue;
				const t = aData.w.div( Math.max( W.rays - 1, 1 ) );
				const spread = mix( float( W.lead ), float( W.last ), t );
				const side = sign( root.x );
				const angle = spread.mul( 1 - FOLD ).mul( motion.w ).mul( side ).mul( weight ).mul( select( isPart( part, id ), 1, 0 ) );
				p.assign( turnY( p.sub( root ), angle ).add( root ) );
				n.assign( turnY( n, angle ) );

			}
			// the travelling wave sideways, larger toward the tail, and the turn's bend; a shark's runs
			// down the whole body, its head swinging against its tail about a still point near the
			// pectorals (`stroke`)
			const k = o.stroke?.wave ?? 5.6;
			const E = o.stroke?.envelope;
			const env = E
				? u.mul( E[ 2 ] ).add( E[ 1 ] ).mul( u ).add( E[ 0 ] )
				: u.mul( u ).mul( 0.85 ).add( 0.08 ).mul( smoothstep( 0, 0.25, u ).mul( 0.7 ).add( 0.3 ) );
			const wave = phase.sub( u.mul( k ) );
			const swing = sin( wave ).mul( env ).mul( motion.y );
			const slope = cos( wave ).mul( - k ).mul( env ).mul( motion.y );
			const bend = motion.z.mul( u.mul( u ) ), bendSlope = motion.z.mul( u ).mul( 2 );
			p.assign( p.add( vec3( swing.add( bend ), 0, 0 ) ) );
			n.assign( turnY( n, slope.add( bendSlope ).negate().atan() ) );

		} else if ( o.motion === 'eagleRay' ) {

			// each wing turns about its root (the line along the body's side), up and down, by an
			// angle that grows toward the tip (the wing bends) and follows a beat behind there; it
			// rests a little raised, so the upstroke reaches higher than the downstroke falls
			// (`amplitude`: the tip's swing, rad). The wave runs back along the wing too.
			const k = 1.2;
			const disc = select( isPart( part, PART.DISC ).or( isPart( part, PART.EYE ) ), 1, 0 );
			const reach = abs( p.x ).sub( RAY_ROOT ).max( 0 );
			const s = reach.div( 0.5 - RAY_ROOT );
			const wave = phase.sub( u.mul( k ) ).sub( s.mul( 0.9 ) );
			const angle = sin( wave ).add( 0.2 ).mul( motion.y ).mul( pow( s.max( 1e-4 ), 0.7 ) ).mul( disc );
			const side = sign( p.x );
			// the whip trails, swinging a little
			const whip = isPart( part, PART.WHIP );
			const trail = sin( phase.mul( 0.5 ).sub( u.mul( 3 ) ) ).mul( u.sub( 0.4 ).max( 0 ) ).mul( 0.08 ).mul( select( whip, 1, 0 ) );
			const x = side.mul( abs( p.x ).min( RAY_ROOT ).add( reach.mul( cos( angle ) ) ) );
			p.assign( vec3( x.add( trail ).add( motion.z.mul( u.mul( u ) ) ), p.y.add( reach.mul( sin( angle ) ) ), p.z ) );
			n.assign( turnZ( n, angle.mul( side ) ) );

		} else if ( o.motion === 'jelly' ) {

			// the contraction: quick, then a slower recovery (the square of a raised sine), drawing the
			// margin in by up to a third and down, more toward the margin
			const pulse = pow( sin( phase ).mul( 0.5 ).add( 0.5 ), 2 ).mul( motion.y ).toVar();
			const bell = select( isPart( part, PART.BELL ), 1, 0 );
			const s2 = u.mul( u );
			const squeeze = float( 1 ).sub( pulse.mul( s2 ).mul( 0.35 ).mul( bell ) );
			// the arms sway and lift by their bending weight: none at the root in the bell
			const arm = float( 1 ).sub( bell ).mul( weight );
			const sway = sin( phase.mul( 0.5 ).sub( u.mul( 2.5 ) ).add( aData.z ) ).mul( 0.05 ).mul( arm );
			p.assign( vec3( p.x.mul( squeeze ).add( sway ), p.y.sub( pulse.mul( s2 ).mul( 0.07 ).mul( bell ) ).add( pulse.mul( 0.02 ).mul( arm ) ), p.z.mul( squeeze ).add( sway.mul( 0.6 ) ) ) );
			// the margin's surface turns down as it draws in
			n.assign( normalize( n.sub( vec3( p.x, 0, p.z ).mul( pulse.mul( u ).mul( 0.6 ).mul( bell ) ) ) ) );

		} else {

			// the turtle: the front flippers beat like wings, bending up and down about the body's
			// long axis, back as they come down and forward as they rise (the power stroke goes down
			// and back), the leading edge twisting down on the downstroke; the hind ones paddle a
			// little, half as often. Each vertex turns about its station's root by its weight, so the
			// flipper bends out of the shell and its root stays in it.
			const front = isPart( part, PART.FLIPPER );
			const flip = select( front.or( isPart( part, PART.HIND_FLIPPER ) ), 1, 0 ).mul( weight ).mul( motion.y );
			const side = sign( root.x );
			const lift = select( front, sin( phase ).mul( 0.8 ), sin( phase.mul( 0.5 ) ).mul( 0.2 ) ).mul( side ).mul( flip );
			const sweep = select( front, sin( phase.add( 0.6 ) ).mul( - 0.3 ), float( 0 ) ).mul( side ).mul( flip );
			// (the downstroke runs while cos( phase ) < 0: turning about x by a positive angle takes the
			// leading edge, ahead in +z, down)
			const twist = select( front, cos( phase ).mul( - 0.4 ), float( 0 ) ).mul( flip );
			p.assign( turnY( turnZ( turnX( p.sub( root ), twist ), lift ), sweep ).add( root ) );
			n.assign( turnY( turnZ( turnX( n, twist ), lift ), sweep ) );

		}
		return { p, n: normalize( n ) };

	};
	const place = ( p: V3, at: V3 ) => rotateQ( turn, p.mul( pose.w ) ).add( at );
	return { posed, place };

}

// ------------------------------------------------------------------ fish

/** A fish's skin (sRGB hex colours). `pattern`: the markings over the counter-shading. */
export interface FishSkin {
	back: number; flank: number; belly: number; fin: number; finEdge: number; iris: number;
	// the guanine's silver on the flank (0 none .. 1 a mirror-sided fish) and the roughness
	silver: number; rough: number;
	// the eye: its place along the fish and height (fractions of the total length) and radius
	eye: { u: number; y: number; r: number };
	pattern?:
		| { kind: 'stripes'; color: number; count: number } // thin dark lines along the flank
		| { kind: 'band'; color: number; h: number | readonly number[]; width: number } // a band (or several) along the flank
		| { kind: 'chequer'; color: number }; // a whale shark's pale spots and stripes over the back
	// fins tipped sharply in the edge's colour from this share of each ray out (a blacktip shark's:
	// the dorsal and the anal fins, the tail and the paired fins each their own); none: the fin
	// darkens gradually toward its edge
	finTip?: { midline: number; caudal: number; paired: number };
}

/** The painter of a lofted fish (or a shark, with `silver` 0). */
export function fishSkin( skin: FishSkin ): Painter {

	return ( aData, part, p ) => {

		const u = aData.x, h = aData.w, arc = aData.z;
		const body = isPart( part, PART.BODY );
		// counter-shading: the pale belly, the flank, the dark back over the upper half
		const flank = mix( c( skin.belly ), c( skin.flank ), smoothstep( - 0.7, - 0.05, h ) );
		const backShare = smoothstep( - 0.1, 0.35, h );
		let col: V3 = mix( flank, c( skin.back ), backShare );
		const P = skin.pattern;
		if ( P?.kind === 'stripes' ) {

			const lines = abs( fract( h.mul( P.count ).add( 0.5 ) ).sub( 0.5 ) );
			col = mix( col, c( P.color ), float( 1 ).sub( smoothstep( 0.08, 0.2, lines ) ).mul( smoothstep( - 0.6, - 0.2, h ) ).mul( smoothstep( 0.2, 0.3, u ) ).mul( 0.55 ) );

		} else if ( P?.kind === 'band' ) {

			for ( const bh of typeof P.h === 'number' ? [ P.h ] : P.h ) col = mix( col, c( P.color ), float( 1 ).sub( smoothstep( P.width * 0.6, P.width, abs( h.sub( bh ) ) ) ).mul( smoothstep( 0.08, 0.16, u ) ) );

		} else if ( P?.kind === 'chequer' ) {

			// pale spots in loose rows between fainter pale stripes across the back: cells some 15 cm
			// along a whale shark's length and round its girth, a spot in most, of varied size, placed
			// anywhere in its cell
			const g = vec2( u.mul( 40 ), arc.mul( 34 ) );
			const cell = floor( g ), f = fract( g ).sub( 0.5 );
			const jit = vec2( hash21( cell ), hash21( cell.add( 7.3 ) ) ).sub( 0.5 ).mul( 0.55 );
			const r = hash21( cell.add( 3.1 ) ).mul( 0.12 ).add( 0.1 );
			const kept = step( 0.22, hash21( cell.add( 5.7 ) ) );
			const spot = float( 1 ).sub( smoothstep( r, r.add( 0.08 ), length( f.sub( jit ) ) ) ).mul( kept );
			const stripe = float( 1 ).sub( smoothstep( 0.04, 0.09, abs( fract( u.mul( 14 ).add( sin( arc.mul( 9 ) ).mul( 0.15 ) ) ).sub( 0.5 ) ) ) ).mul( smoothstep( 0.2, 0.3, u ) );
			col = mix( col, c( P.color ), max( spot.mul( 0.85 ), stripe.mul( 0.45 ) ).mul( smoothstep( - 0.35, 0.1, h ) ) );

		}
		// the painted eye on each side of the head
		const eye = length( p.zy.sub( vec2( 0.5 - skin.eye.u, skin.eye.y ) ) ).div( skin.eye.r );
		col = mix( col, c( skin.iris ), float( 1 ).sub( smoothstep( 0.85, 1, eye ) ) );
		// (a fish's round lens fills most of the eye: the pupil is some two thirds of its width and the
		// iris a narrow ring round it)
		col = mix( col, c( 0x07090b ), float( 1 ).sub( smoothstep( 0.58, 0.68, eye ) ) );
		// the fins: darker toward the edge, the rays a shade darker than the membrane between them
		const ray = abs( fract( aData.w.add( 0.5 ) ).sub( 0.5 ) );
		const T = skin.finTip;
		const tip = T && select( isPart( part, PART.CAUDAL ), float( T.caudal ), select( part.greaterThan( PART.CAUDAL + 0.5 ), float( T.paired ), float( T.midline ) ) );
		const edge = tip ? smoothstep( tip.sub( 0.03 ), tip.add( 0.03 ), aData.z ) : smoothstep( 0.45, 1, aData.z );
		const fin = mix( c( skin.fin ), c( skin.finEdge ), edge ).mul( mix( 0.78, 1, smoothstep( 0.05, 0.22, ray ) ) );
		// the guanine's silver on the flank, none on the dark back (seen from above a fish shows the
		// back's pigment, not a mirror of the bright water over it) and none on the fins
		const silver = smoothstep( - 0.8, - 0.1, h ).mul( float( 1 ).sub( backShare ) ).mul( skin.silver );
		return {
			color: select( body, col, fin ),
			metal: select( body, silver.mul( SILVER_METAL ), float( 0 ) ),
			rough: select( body, mix( float( skin.rough ), float( 0.24 ), silver ), float( Math.max( skin.rough, 0.45 ) ) ),
		};

	};

}

// ------------------------------------------------------------------ the jelly

/** A moon jelly's skin: the thin bell picks up little light, milky at the margin, the four gonads
 * rings of colour seen through it, the radial canals fine lines out to the margin, the oral arms
 * translucent and faintly tinted. The colours are those of the tissue itself, its own scattering,
 * blended over what lies behind it by `alpha`. By night it gives a light of its own
 * (`glow`: the colour, linear, and the strength of the brightest tissue): the gonads and the
 * margin the brightest, the canals and the arms fainter, the bell a haze, all of it brighter as
 * the bell contracts. */
export function jellySkin( o: { bell: number; margin: number; gonad: number; arm: number; rough: number; glow: { color: readonly [ number, number, number ]; level: number } } ): Painter {

	return ( aData, part, p ) => {

		const s = aData.x;
		const margin = smoothstep( 0.8, 0.97, s );
		let col: V3 = mix( c( o.bell ), c( o.margin ), margin );
		// the gonads: four horseshoes, interradial, some a seventh of the diameter across, each open
		// toward the bell's centre
		let ring: F = float( 0 );
		for ( let k = 0; k < 4; k ++ ) {

			const a = ( k + 0.5 ) / 4 * Math.PI * 2;
			const out = vec2( Math.sin( a ), Math.cos( a ) );
			const off = p.xz.sub( out.mul( 0.15 ) );
			const d = length( off );
			const open = smoothstep( - 0.55, - 0.15, dot( off, out ).div( max( d, 1e-4 ) ) );
			ring = max( ring, float( 1 ).sub( smoothstep( 0.008, 0.018, abs( d.sub( 0.06 ) ) ) ).mul( open ) );

		}
		col = mix( col, c( o.gonad ), ring.mul( select( aData.w.greaterThan( 0 ), 1, 0.6 ) ) );
		const arm = isPart( part, PART.ORAL_ARM );
		// the radial canals: sixteen fine lines from the gonads out to the margin
		const canal = float( 1 ).sub( smoothstep( 0.04, 0.1, abs( fract( aData.z.mul( 16 ) ).sub( 0.5 ) ) ) ).mul( smoothstep( 0.4, 0.55, s ) );
		col = mix( col, c( o.margin ), canal.mul( 0.5 ) );
		// the clear mesoglea covers little of what lies behind it, more where the eye looks through it
		// at a slant (the path through the tissue is longer, 1 / cos); the margin, the gonads and the
		// frilled arms are denser
		const slant = float( 1 ).div( max( abs( dot( normalView, normalize( positionView.negate() ) ) ), 0.25 ) );
		const bell = min( float( 0.07 ).mul( slant ), 0.5 ).max( margin.mul( 0.4 ) ).max( ring.mul( 0.6 ) ).max( canal.mul( 0.25 ) );
		// its light: each tissue's share of the strength, given whole however clear the tissue (a thin
		// layer's emission does not depend on how much of the light behind it it stops), brighter
		// through the contraction
		const pulse = pow( sin( attribute( 'iMotion', 'vec4' ).x ).mul( 0.5 ).add( 0.5 ), 2 );
		const lit = select( arm, float( 0.35 ), ring.max( margin.mul( 0.8 ) ).max( canal.mul( 0.45 ) ).max( 0.12 ) );
		const glow = vec3( ...o.glow.color ).mul( lit ).mul( pulse.mul( 0.5 ).add( 0.6 ) ).mul( o.glow.level );
		return { color: select( arm, c( o.arm ), col ), metal: float( 0 ), rough: float( o.rough ), alpha: select( arm, float( 0.4 ), bell ), glow };

	};

}

/** The pulse's share of a moon jelly's glow at the stroke's phase (rad): `jellySkin`'s, 0.6 with
 * the bell at rest to 1.1 at the height of its contraction. */
export const jellyPulse = ( phase: number ): number => ( ( Math.sin( phase ) * 0.5 + 0.5 ) ** 2 ) * 0.5 + 0.6;

/** The light a moon jelly's bell gives per unit of its glow's strength and of its diameter squared,
 * at the pulse's share 1: the intensity (the illuminance at 1 m) of a local light standing for it
 * (lighting/LocalLights.ts), so its light and its glow are one quantity. `jellySkin`'s glow, added
 * whole however clear the tissue (the material's premultiplied emission), averaged over the bell's
 * disc by a polar grid, times the disc's area: two layers (the bell's outer and inner surface)
 * over a mean projection of half the disc's area from all directions. The oral arms, under the bell and far smaller, are left
 * out. */
export function jellyLightPerGlow(): number {

	const smooth = ( a: number, b: number, x: number ) => {

		const t = Math.min( Math.max( ( x - a ) / ( b - a ), 0 ), 1 );
		return t * t * ( 3 - 2 * t );

	};
	const RINGS = 64, SPOKES = 256;
	let sum = 0, area = 0;
	for ( let i = 0; i < RINGS; i ++ ) for ( let j = 0; j < SPOKES; j ++ ) {

		const s = ( i + 0.5 ) / RINGS, turn = ( j + 0.5 ) / SPOKES, a = turn * Math.PI * 2;
		const x = Math.sin( a ) * 0.5 * s, z = Math.cos( a ) * 0.5 * s;
		const margin = smooth( 0.8, 0.97, s );
		let ring = 0;
		for ( let k = 0; k < 4; k ++ ) {

			const b = ( k + 0.5 ) / 4 * Math.PI * 2, ox = Math.sin( b ), oz = Math.cos( b );
			const dx = x - ox * 0.15, dz = z - oz * 0.15, d = Math.hypot( dx, dz );
			const open = smooth( - 0.55, - 0.15, ( dx * ox + dz * oz ) / Math.max( d, 1e-4 ) );
			ring = Math.max( ring, ( 1 - smooth( 0.008, 0.018, Math.abs( d - 0.06 ) ) ) * open );

		}
		const f = turn * 16 - Math.floor( turn * 16 );
		const canal = ( 1 - smooth( 0.04, 0.1, Math.abs( f - 0.5 ) ) ) * smooth( 0.4, 0.55, s );
		const lit = Math.max( ring, margin * 0.8, canal * 0.45, 0.12 );
		// (each cell's area grows with its radius)
		sum += lit * s;
		area += s;

	}
	return 2 * ( sum / area ) * ( Math.PI * 0.25 ) / 2;

}

// ------------------------------------------------------------------ rays and the turtle

/** A ray's skin: the back mottled, the belly pale; `spots`, pale spots over the back, one in most
 * cells `cell` across (the model's units: the disc's width 1), of radius `r`, some of them rings
 * round a dark centre `ring` of the radius across. */
export function raySkin( o: { back: number; mottle: number; margin: number; belly: number; rough: number; spots: { color: number; cell: number; r: number; ring: number } } ): Painter {

	return ( aData, part, p ) => {

		const top = aData.w.greaterThan( 0 );
		const mottle = vnoise( p.xz.mul( 34 ) ).mul( 0.35 ).add( vnoise( p.xz.mul( 9 ) ).mul( 0.3 ) ).add( 0.55 );
		let dorsal: V3 = mix( c( o.back ), c( o.mottle ), smoothstep( 0.55, 0.9, mottle ) ).mul( mix( 0.85, 1.1, mottle ) );
		const S = o.spots;
		// a spot in most cells of a jittered grid, mirrored across the midline as a ray's are nearly;
		// its edge at most a pixel soft (a third of its radius at the most, so a blurred spot does not
		// spread over its cell), and where a spot is under some 4 pixels across, the spots' mean share
		// of the cell instead (they would only shimmer)
		const g = vec2( abs( p.x ), p.z ).div( S.cell );
		const cell = floor( g ), f = fract( g ).sub( 0.5 );
		const jit = vec2( hash21( cell ), hash21( cell.add( 7.3 ) ) ).sub( 0.5 ).mul( 0.5 );
		const size = hash21( cell.add( 3.1 ) ).mul( 0.5 ).add( 0.75 );
		const kept = step( 0.15, hash21( cell.add( 5.7 ) ) );
		const ringed = step( 0.5, hash21( cell.add( 9.2 ) ) );
		const d = length( f.sub( jit ) ).mul( S.cell ).div( size.mul( S.r ) );
		const aa = fwidth( d ).clamp( 1e-4, 0.3 );
		const disc = float( 1 ).sub( smoothstep( float( 1 ).sub( aa ), float( 1 ).add( aa ), d ) );
		const core = float( 1 ).sub( smoothstep( float( S.ring ).sub( aa ), float( S.ring ).add( aa ), d ) ).mul( ringed );
		const sharp = disc.sub( core ).max( 0 ).mul( kept );
		const mean = ( 1 - 0.5 * S.ring * S.ring ) * Math.PI * S.r * S.r / ( S.cell * S.cell ) * 0.85;
		// (a spot spans 2 r / cell of a cell: the pixels across it, that over the cells a pixel spans)
		const across = float( 2 * S.r / S.cell ).div( max( fwidth( g.x ), fwidth( g.y ) ).max( 1e-4 ) );
		const far = float( 1 ).sub( smoothstep( 3, 6, across ) );
		dorsal = mix( dorsal, c( S.color ), mix( sharp, float( mean ), far ) );
		dorsal = mix( dorsal, c( o.margin ), smoothstep( 0.75, 1.0, aData.z ).mul( 0.5 ) );
		const col = select( top, dorsal, c( o.belly ) );
		const eye = isPart( part, PART.EYE );
		return { color: select( eye, c( 0x0a0a08 ), select( isPart( part, PART.WHIP ), c( o.back ).mul( 0.7 ), col ) ), metal: float( 0 ), rough: select( eye, float( 0.15 ), float( o.rough ) ) };

	};

}

/** The green turtle: the carapace's scutes with dark seams and radiating streaks, scaled skin, a
 * pale plastron. */
export function turtleSkin( o: { shell: number; streak: number; ochre: number; seam: number; skin: number; scale: number; plastron: number } ): Painter {

	return ( aData, part, p ) => {

		// the carapace: a green turtle's scutes, juxtaposed (Pritchard and Mortimer 1999, Research and
		// Management Techniques for the Conservation of Sea Turtles, the carapace's scutes): five
		// vertebrals down the middle, hexagonal, widest where the costals' seams meet them; four
		// costals a side, their seams slanting back from the vertebrals' corners; a ring of marginals
		// round the rim, twelve a side and the nuchal. Each scute is streaked out from its own growth
		// centre (its areola) in olive, dark brown and ochre, as a sunburst, and its tone varies a
		// little; the seams are thin pale lines. X across (-1 .. 1), Y along (-1 back .. 1 front).
		const X = aData.z, Y = aData.w;
		const ax = abs( X ), rr = length( vec2( X, Y ) );
		const RIM = 0.8, STEP = 0.32, BACK = - 0.8;
		// the vertebrals: their seams across at BACK + k STEP, their half-width widest at their middles
		const vy = Y.sub( BACK ).div( STEP ).clamp( 0, 4.999 );
		const vk = floor( vy ), vf = fract( vy );
		const vw = float( 0.24 ).add( float( 1 ).sub( abs( vf.sub( 0.5 ) ).mul( 2 ) ).mul( 0.09 ) );
		const inVert = ax.lessThan( vw );
		const vSeam = abs( vf.sub( 0.5 ) ).mul( - 1 ).add( 0.5 ).mul( STEP );
		const vCentre = vec2( 0, vk.add( 0.42 ).mul( STEP ).add( BACK ) );
		// the costals: three seams from the 2nd, 3rd and 4th vertebrals' corners, slanting back
		const slant = ax.sub( 0.3 ).max( 0 ).mul( 0.4 );
		const cs = [ - 0.32, 0, 0.32 ].map( ( y ) => Y.sub( float( y ).sub( slant ) ) );
		const ck = step( 0, cs[ 0 ] ).add( step( 0, cs[ 1 ] ) ).add( step( 0, cs[ 2 ] ) );
		const cSeam = abs( cs[ 0 ] ).min( abs( cs[ 1 ] ) ).min( abs( cs[ 2 ] ) ).mul( 0.93 );
		const cCentre = vec2( sign( X ).mul( 0.42 ), ck.mul( 0.36 ).sub( 0.58 ).sub( slant ) );
		// the marginals: 25 round the rim (the nuchal at the front)
		const turn = atan( X, Y ).div( Math.PI * 2 ).mul( 25 );
		const mk = floor( turn.add( 0.5 ) );
		const mSeam = abs( fract( turn.add( 0.5 ) ).sub( 0.5 ) ).mul( Math.PI * 2 / 25 ).mul( rr );
		const mAngle = mk.div( 25 ).mul( Math.PI * 2 );
		const mCentre = vec2( sin( mAngle ), cos( mAngle ) ).mul( RIM + 0.06 );
		const marginal = rr.greaterThan( RIM );
		const id = select( marginal, mk.add( 20 ), select( inVert, vk, ck.add( sign( X ).mul( 5 ).add( 10 ) ) ) );
		const centre = select( marginal, mCentre, select( inVert, vCentre, cCentre ) );
		const seam = select( marginal, mSeam, select( inVert, vSeam.min( abs( ax.sub( vw ) ) ), cSeam.min( abs( ax.sub( vw ) ) ) ) ).min( abs( rr.sub( RIM ) ) );
		// the sunburst: streaks out from the areola, warped and broken along their length
		const d = vec2( X, Y ).sub( centre );
		const warp = vnoise( vec2( X, Y ).mul( 7 ).add( id.mul( 3.1 ) ) );
		// (each scute its own count of rays, bent along their length, so no two read as one stamp)
		const rays = floor( hash21( vec2( id, 2.9 ) ).mul( 4 ) ).add( 5 );
		const along = length( d );
		const bend = vnoise( vec2( along.mul( 6 ), id.mul( 0.7 ) ) ).sub( 0.5 ).mul( 2.2 );
		const ray = sin( atan( d.y, d.x ).add( bend ).mul( rays ).add( warp.mul( 4 ) ).add( hash21( vec2( id, 1.7 ) ).mul( 6.3 ) ) ).mul( 0.5 ).add( 0.5 );
		const broken = vnoise( vec2( along.mul( 11 ), atan( d.y, d.x ).mul( 4 ) ).add( id.mul( 1.3 ) ) );
		const dark = smoothstep( 0.5, 0.9, ray.mul( 0.55 ).add( broken.mul( 0.45 ) ) ).mul( smoothstep( 0.02, 0.12, along ) );
		const ochre = smoothstep( 0.55, 0.9, float( 1 ).sub( ray ).mul( 0.5 ).add( broken.mul( 0.5 ) ) ).mul( 0.5 );
		const scuteTone = hash21( vec2( id, 4.3 ) ).mul( 0.3 ).add( 0.85 );
		const base = mix( c( o.shell ), c( o.ochre ), ochre ).mul( scuteTone );
		// the seams thin and pale, faded out where a pixel spans them
		const seamLine = float( 1 ).sub( smoothstep( 0.003, 0.01, seam ) ).mul( float( 1 ).sub( smoothstep( 0.02, 0.06, fwidth( X ).add( fwidth( Y ) ) ) ) );
		const shell = mix( mix( base, c( o.streak ), dark.mul( 0.65 ) ), c( o.seam ), seamLine.mul( 0.35 ) );
		// the skin: scales some 3 cm across on a metre-long turtle, with thin pale margins, of
		// varied size and tone; the plastron pale
		const q = vec2( p.x.add( p.y ), p.z ).mul( 34 ).add( vec2( vnoise( p.xz.mul( 40 ) ), vnoise( p.zx.mul( 40 ) ) ).mul( 0.35 ) );
		const row = floor( q.y );
		const q2 = q.add( vec2( row.mul( 0.5 ), 0 ) );
		const ff = fract( q2 ).sub( 0.5 );
		const scale = smoothstep( 0.4, 0.49, abs( ff.x ).max( abs( ff.y ) ) );
		const tone = hash21( floor( q2 ) ).mul( 0.35 ).add( 0.8 );
		const skin = mix( c( o.skin ).mul( tone ), c( o.scale ), scale.mul( 0.3 ) );
		const plastron = isPart( part, PART.SKIN ).and( aData.w.greaterThan( 1.5 ) );
		const carapace = isPart( part, PART.CARAPACE );
		const eye = isPart( part, PART.EYE );
		const col = select( carapace, shell, select( plastron, c( o.plastron ), skin ) );
		return { color: select( eye, c( 0x0a0806 ), col ), metal: float( 0 ), rough: select( carapace, float( 0.35 ), select( eye, float( 0.1 ), float( 0.5 ) ) ) };

	};

}

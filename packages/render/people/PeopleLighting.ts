import * as THREE from 'three/webgpu';
import { abs, asin, clamp, cos, diffuseColor, diffuseContribution, dot, exp, float, luminance, max, mix, normalView, normalViewGeometry, normalize, positionViewDirection, pow, smoothstep, sqrt, uniform, vec3 } from 'three/tsl';
import { SurfaceLightingModel, diffuseFresnel } from '../lighting/SurfaceLighting.ts';
import type { AmbientReceiver } from '../lighting/AmbientSample.ts';
import { diffuseOcclusion } from '../lighting/AmbientGrade.ts';
import { meterAmbient, meterKey } from '../lighting/MeterLight.ts';
import { keyGlint, specularGGX } from '../lighting/SurfaceBRDF.ts';
import { tuneUniform } from '../debug/Tune.ts';

// How light falls on a person: on the skin, on the hair and on what they wear.
//
// - The key's shadow maps are too coarse for a face: a texel is centimetres wide. So a person takes
//   from them only the shade of other things, and each point brings what of the key reaches it past
//   its own body and through the hair (`own`, worked out at the points: OwnShade.ts).
// - The light round a person comes smoothed over directions, as flesh smooths it, the red the most.
//   Read by its direction, the warm light off sand below and the blue sky above left a grey patch
//   wherever a face turns up a little.
// - Skin: the light that entered comes out again a little beside where it went in, the red the
//   farthest, so the diffuse light runs past the edge of its shade and takes the fine relief only in
//   part; what is thin lets light through; a film of oil and water gives a second, smoother shine.
// - Hair: the light off a fibre, through it and round inside it, and what the fibres hand on to each
//   other (Marschner et al. 2003, "Light Scattering from Human Hair Fibers", in the short form of
//   Karis 2016, "Physically Based Hair Shading in Unreal"). How it spreads along the fibre, and its
//   colour, are those of Chiang et al. 2016 (below), which the path-traced heads were made with.

type F = THREE.Node<'float'>;
type V3 = THREE.Node<'vec3'>;
type V4 = THREE.Node<'vec4'>;
type Reflected = { directDiffuse: V3; directSpecular: V3; indirectDiffuse: V3; indirectSpecular: V3 };
/** a step of the lighting that the ambient grade puts on the model itself (AmbientGrade.ts `useAmbientGrade`) */
type Step = ( builder: THREE.NodeBuilder ) => void;
type Around = { reflectedLight: Reflected; iblIrradiance: V3; thinIrradiance: V3 };

// the albedo the material wrote (three's own name for it)
const ALBEDO = diffuseColor.rgb as unknown as V3;

export const peopleLook = {
	/** how far past the edge of its shade the light that entered the skin comes out again, by colour */
	wrap: uniform( new THREE.Vector3( 0.13, 0.07, 0.035 ) ),
	/** how much of the skin's fine relief its diffuse light takes, by colour */
	crisp: uniform( new THREE.Vector3( 0.25, 0.45, 0.6 ) ),
	/** light through the ears and the fingers, as a share of the key's */
	through: /*@__PURE__*/ tuneUniform( 'people.through', 0.5, { min: 0, max: 2 } ),
	/** how much of the direction of the light round a person its flesh keeps */
	turn: /*@__PURE__*/ tuneUniform( 'people.turn', 0.3, { min: 0, max: 1 } ),
	/** more of the light round a person, which fills its shade, as a share of it */
	fill: /*@__PURE__*/ tuneUniform( 'people.fill', 0.2, { min: 0, max: 2 } ),
	/** the film over the skin: how much it shines */
	film: /*@__PURE__*/ tuneUniform( 'people.film', 1, { min: 0, max: 2 } ),
	relief: /*@__PURE__*/ tuneUniform( 'people.relief', 1, { min: 0, max: 3 } ),
	/** how far (m) toward the light a person reads the shadow map of what moves: past its own body */
	apart: /*@__PURE__*/ tuneUniform( 'people.apart', 0.1, { min: 0, max: 2 } ),
	/** the light the hair's fibres hand on to each other */
	scatter: /*@__PURE__*/ tuneUniform( 'people.scatter', 1, { min: 0, max: 3 } ),
};

const PERSON_AMBIENT: AmbientReceiver = { bands: 2, kind: 'people', thin: vec3( 0.8, 1, 1 ).mul( peopleLook.turn ) as unknown as V3 };

/** What every part of a person has in common: the light round it smoothed, the key past its own body. */
export class PersonLighting extends SurfaceLightingModel {

	protected readonly own: F;

	/** `own`: what of the key reaches the point past the body, the clothes and the hair (0..1) */
	constructor( own: F ) {

		super( PERSON_AMBIENT );
		this.own = own;
		const model = this as unknown as { indirectSpecular: Step }, ambient = model.indirectSpecular;
		model.indirectSpecular = ( builder ) => {

			const { reflectedLight } = builder.context as unknown as Around, before = reflectedLight.indirectDiffuse.toVar();
			ambient( builder );
			const smoothed = ( builder.context as unknown as Around ).thinIrradiance.mul( ALBEDO ).mul( 1 / Math.PI );
			// (in place of what the model gave the diffuse light by direction)
			reflectedLight.indirectDiffuse.assign( before.add( smoothed.mul( peopleLook.fill.add( 1 ) ) ) );

		};

	}

	override direct( input: THREE.LightingModelDirectInput, builder: THREE.NodeBuilder ): void {

		super.direct( { ...input, lightColor: ( input.lightColor as V3 ).mul( this.own ) }, builder );

	}

}

export interface SkinSurface {
	/** what of the key reaches the point */
	own: F;
	/** how open the point lies to the light round it */
	open: F;
	/** how much of what it mirrors lies clear of its own body */
	mirrors: F;
	/** how thin the flesh is, 1 what light shines through */
	thin: F;
	/** the film over it: how much it shines, and how rough it is (GGX's alpha) */
	film: F;
	filmAlpha: F;
}

export class SkinLighting extends PersonLighting {

	private readonly skin: SkinSurface;

	constructor( skin: SkinSurface ) {

		super( skin.own );
		this.skin = skin;
		// What light a fold still gets has come off flesh, more than once: it reddens as it dims, never
		// greys, the more so the lighter the skin (Jimenez et al. 2016, "Practical Realtime Strategies for
		// Accurate Indirect Occlusion": its fit of the light that bounces within, over the openness).
		const model = this as unknown as { ambientOcclusion: Step }, occlude = model.ambientOcclusion;
		model.ambientOcclusion = ( builder ) => {

			occlude( builder );
			const o = skin.open, a = ALBEDO.mul( 2.0404 ).sub( 0.3324 ), b = ALBEDO.mul( - 4.7951 ).add( 0.6417 );
			const c = ALBEDO.mul( 2.7552 ).add( 0.6903 );
			const { reflectedLight } = builder.context as unknown as Around;
			reflectedLight.indirectDiffuse.mulAssign( max( a.mul( o ).add( b ).mul( o ).add( c ), vec3( 1 ) ) );
			// (the film mirrors the sky as well: one smoother layer over the skin's own; where the body stands
			// in the way it mirrors flesh)
			reflectedLight.indirectSpecular.mulAssign( skin.film.mul( 0.9 ).add( 1 ).mul( skin.mirrors.mul( 0.8 ).add( 0.2 ) ) );

		};

	}

	override diffuseResponse( L: V3, light: V3 ): { reflected: V3; meter: V3 } {

		const r = diffuseFresnel( normalView, positionViewDirection, L, vec3( 0.028 ), float( 1 ) ).toVar();
		const w = peopleLook.wrap as unknown as V3;
		const turned = mix( vec3( dot( normalViewGeometry, L ) ), vec3( dot( normalView, L ) ), peopleLook.crisp as unknown as V3 );
		// (the light that ran past the edge is missing before it: the sum stays)
		const wrapped = clamp( turned.add( w ).div( w.add( 1 ) ), 0, 1 ).div( w.mul( 0.6 ).add( 1 ) );
		return { reflected: light.mul( diffuseContribution ).mul( wrapped ).mul( r.y ), meter: light.mul( r.x ) };

	}

	override direct( whole: THREE.LightingModelDirectInput, builder: THREE.NodeBuilder ): void {

		super.direct( whole, builder );
		const L = this.shadeDirection( whole.lightDirection as V3 ), V = positionViewDirection, N = normalView, light = whole.lightColor as V3;
		const reflected = whole.reflectedLight as unknown as Reflected;
		// through the ears, the wings of the nose and between the fingers, when the light is behind them
		const back = clamp( dot( normalViewGeometry, L ).negate().mul( 0.6 ).add( 0.4 ), 0, 1 )
			.mul( pow( clamp( dot( V.negate(), L ).mul( 0.5 ).add( 0.5 ), 0, 1 ), 2 ) );
		const through = light.mul( vec3( 1, 0.52, 0.37 ) ).mul( sqrt( ALBEDO ) ).mul( back.mul( this.skin.thin ).mul( peopleLook.through ) );
		reflected.directDiffuse.addAssign( through.mul( 1 / Math.PI ) );
		meterKey.addAssign( through );
		// the film
		const H = L.add( V ).normalize(), nl = clamp( dot( N, L ), 0, 1 );
		const shine = specularGGX( nl, clamp( dot( N, V ), 0, 1 ), clamp( dot( N, H ), 0, 1 ), clamp( dot( V, H ), 0, 1 ), this.skin.filmAlpha, vec3( 0.030 ), float( 1 ) );
		reflected.directSpecular.addAssign( light.mul( this.own ).mul( shine ).mul( nl.mul( this.skin.film ).mul( peopleLook.film ) ) );

	}

}

/** The hairs that a strand stands for: what their pigment takes of light on a way as long as a fibre's
 * radius, by colour, what those take that have lost theirs, and how many have (0..1). */
export interface Fibres { takes: V3; bare: V3; white: F }

export interface HairSurface {
	/** what of the key gets to it: for the light off its surface, for the light that goes through it, and by
	 * way of the other strands, which hand it on; and what gets as far as the hair there (0..1 each) */
	shares: V4;
	/** the way the strand runs (view space, unit) */
	along: V3;
	/** what the light passes that goes through it */
	fibres: Fibres;
	/** the colour of the hair round it: a white hair among black ones gets no light from its neighbours */
	mass: V3;
	/** how broad the light off the fibre's surface spreads along it (radians, `hairLobe`) */
	lobe: F;
	/** how much of the light round it the fibre's surface mirrors, of an even light from every side */
	mirrors: F;
	/** how much more light comes through the hair than one strand lets through by itself */
	onward: F;
	/** the way the hair faces there (the view's space), and how much the strand lies among others (0..1) */
	faces: V4;
}

/** How broad (the standard deviation, radians) a fibre so rough (0..1) spreads the light off its surface
 * along its way: Chiang et al. 2016's fit; through it half, round inside it twice as much. */
export const hairLobe = ( rough: number ): number => 0.726 * rough + 0.812 * rough * rough + 3.7 * rough ** 20;

/** the logarithm of the colour of a mass of hair over this is the root of what its fibres' pigment takes
 * (per radius; Chiang et al. 2016, "A Practical and Controllable Hair and Fur Model for Production Path
 * Tracing", its fit at a radial roughness of 0.36) */
export const TO_COLOUR = 5.815;
/** What light keeps on a way of `radii` through such hairs. */
export const insideFibre = ( { takes, bare, white }: Fibres, radii: F | number ): V3 => {

	const way = float( radii as number ).negate();
	return mix( exp( takes.mul( way ) ), exp( bare.mul( way ) ), white ) as unknown as V3;

};

/** What a fibre in a mass of hair sends back of the light that comes in to it, from inside: a little that
 * it met first, and what the mass hands it (path-traced heads from black to white hair, under an even
 * light). */
export const handedOn = ( fibres: Fibres, mass: V3 ): V3 => insideFibre( fibres, 2.5 ).mul( mass.mul( 0.8 ).add( 0.065 ) ) as unknown as V3;

/** A fibre's lobe about the mirror's cone, `spread` its variance (Chiang et al. 2016). It keeps its energy:
 * the more the fibre leans to the light, the narrower it is in the sines, and the brighter. `tilt` is what
 * the scales on the fibre turn the cone by. */
const lobeAlong = ( spread: F, sl: F, sv: F, tilt: number ): F => {

	const cl = sqrt( sl.mul( sl ).oneMinus().max( 4e-4 ) ), cv = sqrt( sv.mul( sv ).oneMinus().max( 4e-4 ) ), s = Math.sin( tilt ), c = Math.cos( tilt );
	const turned = cv.mul( c ).sub( sv.mul( s ) ).max( 0.02 );
	return exp( cl.mul( turned ).sub( sl.mul( sv.mul( c ).add( cv.mul( s ) ) ) ).sub( 1 ).div( spread ) ).div( sqrt( spread.mul( cl ).mul( turned ).mul( 2 * Math.PI ) ) );

};
// What a fibre among others mirrors of the light at such a cosine, fitted to path-traced heads of black hair:
// from straight ahead more than its own index of 1.5 has it mirror (0.04), for its neighbours' shine comes
// on top.
const mirrored = ( c: F ): F => pow( clamp( float( 1 ).sub( c ), 0, 1 ), 4.6 ).mul( 0.911 ).add( 0.089 );
/** What light from behind a head of hair sends to the eye by the surfaces of more than one fibre, as a
 * share of what one of them mirrors, spread evenly along the fibres: the pale edge of hair against the sun. */
const EDGE = 0.24;

export class HairLighting extends PersonLighting {

	private readonly hair: HairSurface;

	constructor( hair: HairSurface ) {

		super( hair.shares.y );
		this.hair = hair;
		// (a strand has no surface whose horizon would cut off what it mirrors: Hair.ts counts the hair behind it)
		( this as unknown as { ambientOcclusion: Step } ).ambientOcclusion = ( builder ) => {

			const { reflectedLight } = builder.context as unknown as Around, open = diffuseOcclusion( builder );
			reflectedLight.indirectDiffuse.mulAssign( open );
			reflectedLight.indirectSpecular.mulAssign( open );
			meterAmbient.mulAssign( open );

		};

	}

	/** What it mirrors of the light round it: a fan of directions as broad as a diffuse surface's half
	 * space, so the light there comes from the same place as such a surface's, the lit ground's with it.
	 * The sky's own reflections hold no ground. */
	override indirectSpecular( builder: THREE.NodeBuilder ): void {

		super.indirectSpecular( builder );
		const { reflectedLight, iblIrradiance } = builder.context as unknown as Around;
		reflectedLight.indirectSpecular.addAssign( iblIrradiance.mul( peopleLook.fill.add( 1 ) ).mul( this.hair.mirrors.mul( 1 / Math.PI ) ) );

	}

	/** What a strand sends toward the eye of a light from L, the cosine included: off its surface, through
	 * it, and once round inside it. */
	private fibre( L: V3 ): { off: F; passed: V3; returned: V3 } {

		const { along: T, fibres, lobe } = this.hair, V = positionViewDirection, spread = lobe.mul( lobe ), tilt = 0.035;
		const sl = clamp( dot( T, L ), - 1, 1 ).toVar(), sv = clamp( dot( T, V ), - 1, 1 ).toVar(), vl = dot( V, L );
		const cd = cos( abs( asin( sv ).sub( asin( sl ) ) ).mul( 0.5 ) ).max( 0.05 ).toVar();
		const Lp = L.sub( T.mul( sl ) ), Vp = V.sub( T.mul( sv ) );
		const phi = dot( Lp, Vp ).div( sqrt( dot( Lp, Lp ).mul( dot( Vp, Vp ) ).add( 1e-4 ) ) ).toVar();
		const half = sqrt( clamp( phi.mul( 0.5 ).add( 0.5 ), 0, 1 ) ).toVar();
		// off its surface, tilted toward the root by the fibre's scales; with the light behind, once more
		// for what met several fibres (behind the hair as well as behind the strand: of a strand seen along
		// its length the angle about it says nothing, and the hairs of a crown that lie toward the eye shone
		// with the sun in front)
		const met = mirrored( sqrt( clamp( vl.mul( 0.5 ).add( 0.5 ), 0, 1 ) ) ).toVar();
		const level = sqrt( sl.mul( sl ).oneMinus().mul( sv.mul( sv ).oneMinus() ).max( 1e-3 ) ), behind = smoothstep( - 0.85, 0.15, max( phi, vl ) ).oneMinus();
		const off = met.mul( lobeAlong( spread, sl, sv, 2 * tilt ).mul( half ).mul( 0.25 ).add( behind.mul( EDGE ).div( sqrt( level ) ) ) );
		// through it
		const bent = float( 1.19 ).div( cd ).add( cd.mul( 0.36 ) ), a = float( 1 ).div( bent );
		const h = half.mul( a.mul( float( 0.6 ).sub( phi.mul( 0.8 ) ) ).add( 1 ) );
		const enters = float( 1 ).sub( mirrored( cd.mul( sqrt( clamp( float( 1 ).sub( h.mul( h ) ), 0, 1 ) ) ) ) );
		const chord = sqrt( clamp( float( 1 ).sub( h.mul( a ).mul( h.mul( a ) ) ), 0, 1 ) ).mul( 2 ).div( cd );
		const passed = insideFibre( fibres, chord )
			.mul( lobeAlong( spread.mul( 0.25 ), sl, sv, - tilt ).mul( enters.mul( enters ) ).mul( exp( phi.mul( - 3.65 ).sub( 3.98 ) ) ) );
		// once round inside it
		const f = mirrored( cd.mul( 0.5 ) ), inside = float( 1 ).sub( f );
		const returned = insideFibre( fibres, float( 3.3 ).div( cd ) )
			.mul( lobeAlong( spread.mul( 4 ), sl, sv, - 4 * tilt ).mul( inside.mul( inside ).mul( f ) ).mul( exp( phi.mul( 17 ).sub( 16.78 ) ) ) );
		return { off, passed: passed as unknown as V3, returned: returned as unknown as V3 };

	}

	/** What the strands hand on to each other: as a soft body whose light reddens with its depth. A mass of
	 * them is lit as it faces the light, a strand alone shows the eye the side that faces it. */
	private handed( L: V3, own: F ): V3 {

		const { along: T, fibres, mass, faces } = this.hair, V = positionViewDirection;
		const across = float( 1 ).sub( abs( dot( T, L ) ) ), N = normalize( V.sub( T.mul( dot( V, T ) ) ) );
		const round = clamp( dot( N, L ).add( 1 ).mul( 0.25 ), 0, 1 );
		const tint = pow( clamp( mass.div( max( luminance( mass ), 1e-4 ) ), 0, 8 ), vec3( float( 1 ).sub( own ) ) );
		const out = normalize( faces.xyz.sub( T.mul( dot( faces.xyz, T ) ) ) ), onMass = clamp( dot( out, L ).add( 0.05 ).div( 1.05 ), 0, 1 );
		return handedOn( fibres, mass ).mul( tint ).mul( mix( mix( round, across, 0.33 ), onMass, faces.w ).mul( peopleLook.scatter ).mul( 1 / Math.PI ) );

	}

	override diffuseResponse( L: V3, light: V3 ): { reflected: V3; meter: V3 } {

		// (of a light near by no strand knows its own share: the shine takes what a head's strands get on average)
		const { off, passed, returned } = this.fibre( L );
		return { reflected: light.mul( passed.add( returned ).add( off.mul( 0.45 ) ).add( this.handed( L, float( 1 ) ) ) ).mul( Math.PI ), meter: light.mul( 0.25 ) };

	}

	override direct( input: THREE.LightingModelDirectInput, builder: THREE.NodeBuilder ): void {

		void builder;
		const L = this.shadeDirection( input.lightDirection as V3 ).toVar(), key = input.lightColor as V3, { shares, onward } = this.hair, { off, passed, returned } = this.fibre( L );
		const ofBeam = passed.mul( onward ).add( returned ).mul( shares.y ).add( off.mul( shares.x ) ).add( this.handed( L, shares.y ).mul( shares.z ) );
		// (what the clouds scattered comes from half the sky about the sun, and falls on the hair as the light round it does)
		const ofClouds = ALBEDO.add( this.hair.mirrors ).mul( dot( normalView, L ).add( 1 ).mul( 0.5 / Math.PI ).mul( shares.w ) );
		( input.reflectedLight as unknown as Reflected ).directDiffuse.addAssign( key.mul( mix( ofClouds, ofBeam, keyGlint.beam ) ) );
		meterKey.addAssign( key.mul( shares.y.mul( 0.25 ) ) );

	}

}

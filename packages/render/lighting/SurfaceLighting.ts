import * as THREE from 'three/webgpu';
import {
	Fn, vec2, vec3, float, mix, clamp, dot,
	positionViewDirection, normalView, normalViewGeometry, diffuseContribution,
	specularColor, specularColorBlended, specularF90, F_Schlick, roughness, luminance, diffuseColor, metalness,
} from 'three/tsl';
import { useLightLayer } from '../debug/LightLayer.ts';
import { diffuseOcclusion, useAmbientGrade } from './AmbientGrade.ts';
import { shadeLocalLights, type LocalPath } from './LocalLights.ts';
import type { AmbientReceiver } from './AmbientSample.ts';
import { liftKey } from './KeyLift.ts';
import { glossAlpha, specularGGX, fresnel90, keyGlint, glintDirection, glintNormalisation } from './SurfaceBRDF.ts';
import { environmentBRDF } from './EnvironmentBRDF.ts';
import { meterAmbient, meterKey, meterStart } from './MeterLight.ts';

// The lighting model every lit material builds on: three's physical one with this renderer's light.
//
// It reads the ambient volume (lighting/AmbientSample.ts), whose relight carries the light the
// ground and the sea bounce (AmbientRelight.ts), applies the ambient grade to the ambient light and
// the occlusion (lighting/AmbientGrade.ts) and the lighting layer's debug views
// (debug/LightLayer.ts: `flags=lightOnly`, `ambientOnly`). A model of its own calls `useLightLayer`
// in its constructor and reads the grade's uniforms itself.
// The model's direct light is its own: Lambert under 1 - lum( F ) and the shared GGX of
// lighting/SurfaceBRDF.ts (alpha the perceptual roughness squared, Schlick-GGX visibility) in place
// of three's BRDF_GGX; F90 follows F0 (`fresnel90`, set over the material's own F90 in `start`);
// the environment's specular takes the split sum integrated for that GGX
// (lighting/EnvironmentBRDF.ts) in place of three's DFG table, and its prefiltered environment is
// read at the roughness whose square is the GGX's alpha.
// The diffuse, direct and ambient, loses the Fresnel's luminance (1 - lum( F ), 1 - lum( F0 A +
// F90 B )), not a colour, and three's multiple scattering terms are gone. The whole direct term,
// diffuse and specular with its Fresnel, takes the key's shading direction (`shadeDirection`:
// lifted under a low key, lighting/KeyLift.ts), as the sun's shadows do; the specular takes its
// light from the disk's representative point round that direction (lighting/SurfaceBRDF.ts
// `keyGlint`). The diffuse of one light is `diffuseResponse` (Lambert under 1 - lum( F( V.H ) ), a
// subclass's own on top), which the key and every local light (lighting/LocalLights.ts, along their
// true direction, under the ambient diffuse's occlusion) take alike.
// Each term also adds its irradiance to the metering illuminance's sums (lighting/MeterLight.ts):
// the key's times its cosine in `direct`, the irradiance and the environment's (or the volume's)
// in the ambient diffuse; the occlusion multiplies them in the ambient grade's (AmbientGrade.ts).

type F = THREE.Node<'float'>;
type V3 = THREE.Node<'vec3'>;

/** A light's diffuse cosine and the diffuse's Fresnel weight, ( saturate( N.L ), 1 - lum( F( V.H ) ) )
 * (view space; F0 and F90 the material's, Schlick's F): one shader function, which the key's direct
 * term and every local light call (`diffuseResponse`). */
export const diffuseFresnel = /*@__PURE__*/ Fn( ( [ N, V, L, f0, f90 ]: [ V3, V3, V3, V3, F ] ) => {

	const H = L.add( V ).normalize();
	const F = luminance( F_Schlick( { f0, f90, dotVH: clamp( dot( V, H ), 0, 1 ) } ) as unknown as V3 );
	return vec2( clamp( dot( N, L ), 0, 1 ), float( 1 ).sub( F ) );

} ).setLayout( { name: 'diffuseFresnel', type: 'vec2', inputs: [
	{ name: 'N', type: 'vec3' }, { name: 'V', type: 'vec3' }, { name: 'L', type: 'vec3' }, { name: 'f0', type: 'vec3' }, { name: 'f90', type: 'float' },
] } );

/** Three's physical lighting under this renderer's light: the game's props and the other lit materials
 * without a model of their own use it as it is, and the physical models (the terrain's and the
 * vegetation's, lighting/Underwater.ts and vegetation/VegetationLighting.ts, the feathers') extend it, so
 * the ambient volume's diffuse (lighting/AmbientSample.ts, `ambient`: degree 2 by default), the
 * ambient grade (lighting/AmbientGrade.ts), the local lights (lighting/LocalLights.ts), the low
 * key's lift (lighting/KeyLift.ts) and the lighting layer's debug views (debug/LightLayer.ts) reach
 * every one of them from here. */
export class SurfaceLightingModel extends THREE.PhysicalLightingModel {

	/** How the model reads the ambient volume for its ambient diffuse (lighting/AmbientSample.ts;
	 * null: the environment's), read when the material builds. */
	ambient: AmbientReceiver | null;

	constructor( ambient: AmbientReceiver | null = { bands: 2 } ) {

		super();
		this.ambient = ambient;
		useAmbientGrade( this, () => this.ambient );
		useLightLayer( this );

	}

	/** The direction the key's whole direct term takes, for the key's view-space direction L: L
	 * lifted under a low key, the moon's fixed direction by night (lighting/KeyLift.ts).
	 * UnderwaterLightingModel keeps the refracted sun's own under the water. */
	shadeDirection( L: V3 ): V3 {

		return liftKey( L );

	}

	/** GGX's alpha from the material's gloss (lighting/SurfaceBRDF.ts), set in `start`. */
	protected alpha: F | null = null;
	/** The environment BRDF's ( A, B ) (lighting/EnvironmentBRDF.ts), set in `start`. */
	protected envBRDF: THREE.Node<'vec2'> | null = null;

	start( builder: THREE.NodeBuilder ): void {

		// the metering illuminance's sums (lighting/MeterLight.ts), filled by the terms below
		meterStart();
		const gloss = roughness.oneMinus().toVar( 'surfaceGloss' );
		this.alpha = glossAlpha( gloss ).toVar( 'surfaceAlpha' );
		// the split sum's A and B for the shared GGX (lighting/EnvironmentBRDF.ts), and the
		// environment's prefiltered lookup at the roughness whose square is the GGX's alpha
		this.envBRDF = environmentBRDF( gloss, clamp( dot( normalView, positionViewDirection ), 0, 1 ) ).toVar( 'envBRDF' );
		roughness.assign( this.alpha.sqrt() );
		// F90 from F0, whatever the material's setupSpecular set (lighting/SurfaceBRDF.ts)
		specularF90.assign( fresnel90( specularColor as unknown as V3 ) );
		// three's PhysicalLightingModel.start adds only iridescence and transmission (unused here)
		// and its DFG table, which this model replaces: binding that table beside ours took the
		// materials lit under the water past WebGPU's 16 sampled textures
		THREE.LightingModel.prototype.start.call( this, builder );

	}

	/** The split sum's single scattering F0 A + F90 B for a reflectance F0. */
	private envSpecular( f0: V3 ): V3 {

		const fab = this.envBRDF!;
		return f0.mul( fab.x ).add( vec3( specularF90 ).mul( fab.y ) );

	}

	/** The irradiance's diffuse (the ambient lights): Lambert under
	 * 1 - lum( F0 A + F90 B ), with no multiple scattering term. */
	indirectDiffuse( builder: THREE.NodeBuilder ): void {

		const { irradiance, reflectedLight } = builder.context as unknown as { irradiance: V3; reflectedLight: { indirectDiffuse: V3 } };
		const weight = float( 1 ).sub( luminance( this.envSpecular( specularColor as unknown as V3 ) ) );
		reflectedLight.indirectDiffuse.addAssign( irradiance.mul( diffuseContribution ).mul( weight ).mul( 1 / Math.PI ) );
		meterAmbient.addAssign( irradiance );

	}

	/** The environment's specular, radiance x ( F0 A + F90 B ), and its diffuse, Lambert under
	 * 1 - lum( F0 A + F90 B ) (a luminance, so a tinted F0 does not tint the diffuse its
	 * complement); no multiple scattering term (there are no metals here, where it shows). */
	indirectSpecular( builder: THREE.NodeBuilder ): void {

		const { radiance, iblIrradiance, reflectedLight } = builder.context as unknown as { radiance: V3; iblIrradiance: V3; reflectedLight: { indirectDiffuse: V3; indirectSpecular: V3 } };
		const dielectric = this.envSpecular( specularColor as unknown as V3 ).toVar();
		const single = mix( dielectric, this.envSpecular( diffuseColor.rgb ), metalness );
		reflectedLight.indirectSpecular.addAssign( radiance.mul( single ) );
		reflectedLight.indirectDiffuse.addAssign( iblIrradiance.mul( diffuseContribution ).mul( float( 1 ).sub( luminance( dielectric ) ) ).mul( 1 / Math.PI ) );
		meterAmbient.addAssign( iblIrradiance );

	}

	/** The diffuse a light gives, from the view-space direction to it L and its light without the
	 * cosine: what the surface reflects (on its albedo, before 1 / pi) and its metering illuminance
	 * (lighting/MeterLight.ts). Here Lambert under 1 - lum( F( V.H ) ) (`diffuseFresnel`);
	 * VegetationLighting's adds its wrap, light through and thin layer. The key's `direct` and every
	 * local light (lighting/LocalLights.ts) shade by it, so one light is the same on every kind. */
	diffuseResponse( L: V3, light: V3 ): { reflected: V3; meter: V3 } {

		const r = diffuseFresnel( normalView, positionViewDirection, L, specularColor as unknown as V3, specularF90 as unknown as F ).toVar();
		return { reflected: light.mul( diffuseContribution ).mul( r.x.mul( r.y ) ), meter: light.mul( r.x ) };

	}

	/** The physical direct light along `shadeDirection` (the key lifted under a low key: the key is
	 * the scene's one direct light, RenderStages.ts `sun`): Lambert under 1 - lum( F ) for the diffuse, and
	 * the shared GGX (lighting/SurfaceBRDF.ts) for the specular, from the disk's representative
	 * point round that direction. */
	direct( input: THREE.LightingModelDirectInput, builder: THREE.NodeBuilder ): void {

		void builder;
		const L = this.shadeDirection( input.lightDirection as V3 ).toVar(), V = positionViewDirection, N = normalView;
		const lightColor = input.lightColor as V3;
		const diffuse = this.diffuseResponse( L, lightColor );
		( input.reflectedLight.directDiffuse as V3 ).addAssign( diffuse.reflected.mul( 1 / Math.PI ) );
		meterKey.addAssign( diffuse.meter );
		// the specular from the disk's representative point (lighting/SurfaceBRDF.ts `keyGlint`)
		const R = keyGlint.radius;
		const Lg = glintDirection( L, N, V, normalViewGeometry, R.tan() ).toVar();
		const Hg = Lg.add( V ).normalize();
		const NL = clamp( dot( N, Lg ), 0, 1 ).toVar();
		const NV = clamp( dot( N, V ), 0, 1 );
		const NH = clamp( dot( N, Hg ), 0, 1 );
		const VHg = clamp( dot( V, Hg ), 0, 1 );
		const spec = specularGGX( NL, NV, NH, VHg, this.alpha!, specularColorBlended as unknown as V3, fresnel90( specularColorBlended as unknown as V3 ) )
			.mul( glintNormalisation( this.alpha!, R, keyGlint.spread ) );
		( input.reflectedLight.directSpecular as V3 ).addAssign( lightColor.mul( NL ).mul( spec ) );

	}

	/** What reaches the point of each local light along its path (lighting/LocalLights.ts
	 * `LocalPath`): here, in the air, a source in the air's whole light and none of a source under
	 * the water (what leaves through the surface is left out); under the water,
	 * UnderwaterLightingModel's. Built before the lights' loop. */
	localPath(): LocalPath {

		return ( _distance, water ) => water.oneMinus();

	}

	/** What dims the irradiance gathered before the local lights (the ambient lights): none here;
	 * VegetationLighting's occlusion from root to tip. */
	ambientScale(): THREE.Node<'float'> | undefined {

		return undefined;

	}

	indirect( builder: THREE.NodeBuilder ): void {

		const scale = this.ambientScale();
		if ( scale ) ( builder.context as unknown as { irradiance: V3 } ).irradiance.mulAssign( scale );
		// the local lights' diffuse (lighting/LocalLights.ts), once per material: shaded as the key's
		// diffuse, under the ambient diffuse's occlusion, each light times what reaches the point
		// along its path
		shadeLocalLights( builder, ( L, light ) => this.diffuseResponse( L, light ), diffuseOcclusion( builder ), this.localPath() );
		super.indirect( builder );

	}

}

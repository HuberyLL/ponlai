import * as THREE from 'three/webgpu';
import { cameraViewMatrix, diffuseColor, diffuseContribution, normalView, vec3, vec4 } from 'three/tsl';
import { debugFlags } from './DebugFlags.ts';
import { CLASSES, useClasses } from './Classes.ts';
import { diffuseOcclusion } from '../lighting/AmbientGrade.ts';

// The lighting layer's debug views, for measuring and tuning the light on its own.
//
// On debug builds, read at load from `flags=`; docs/reference/url-options.md, The lighting layer,
// says what each shows and is for. Beyond that:
//   ambientOnly    leaves the local lights too (lighting/LocalLights.ts), which are not the key.
//   opaqueVegetation  acts in vegetation/VegetationLighting.ts: no `extra` (a leaf's thin layer), a
//                     blade's key unwrapped.
//   albedoOnly     is what the surface's lighting takes, a darkening folded into it included.
//   occlusionOnly  is the occlusion as graded and floored (lighting/AmbientGrade.ts
//                  `diffuseOcclusion`), times the model's `ambientScale` (a plant's root-to-tip
//                  occlusion).
//   normalOnly     every lit surface drawn unlit in its shading normal (world, as the lights take
//                  it: a blade's leaned and flattened one), encoded ( n + 1 ) / 2, so a cell's mean
//                  holds the normals' mean unnormalised: its length says how far they agree.
//                  Overrides all of the above.
//   classes        debug/Classes.ts. Overrides all of the above.
// What a material draws as emission (the yunpeng's glow) is left as it is. What a material folds
// into its albedo goes with it (the meadow's darkening toward its roots, a wet surface's
// darkening): those are surface colour, not light. `ambientOnly` also writes the sea's metering
// illuminance (ocean/Water.ts) without its key term, so the meter's two terms read apart.
//
// One hook, `useLightLayer`, run by the constructor of the lighting model root every lit material
// builds on (SurfaceLightingModel). It sets instance overrides of the model's methods, so a
// subclass's own `direct` is replaced as well, without a check in each. With no flag set it does
// nothing.

type V3 = THREE.Node<'vec3'>;
type Reflected = { directDiffuse: V3; directSpecular: V3; indirectDiffuse: V3; indirectSpecular: V3 };

const level = ( value: unknown ): number => value === true ? 1 : typeof value === 'number' ? value : 0;
/** 0 off, 1 grey albedo, 2 grey albedo and no specular. */
export const LIGHT_ONLY = Math.max( 0, Math.min( 2, Math.round( level( debugFlags.lightOnly ) ) ) ) as 0 | 1 | 2;
export const AMBIENT_ONLY = level( debugFlags.ambientOnly ) > 0;
export const OPAQUE_VEGETATION = level( debugFlags.opaqueVegetation ) > 0;
export const ALBEDO_ONLY = level( debugFlags.albedoOnly ) > 0;
/** A pixel's resolve averages its samples' normals unnormalised. */
export const NORMAL_ONLY = level( debugFlags.normalOnly ) > 0;
export const OCCLUSION_ONLY = level( debugFlags.occlusionOnly ) > 0;
const GREY = typeof debugFlags.grey === 'number' && debugFlags.grey > 0 ? Math.min( debugFlags.grey, 1 ) : 0.5;

/** Called in the constructor of each lighting model root, before the model builds. */
export function useLightLayer( model: THREE.LightingModel ): void {

	const m = model as unknown as {
		start( builder: THREE.NodeBuilder ): void;
		direct( input: unknown, builder?: THREE.NodeBuilder ): void;
		indirect( builder: THREE.NodeBuilder ): void;
	};
	if ( CLASSES ) {

		useClasses( model );
		return;

	}
	if ( NORMAL_ONLY ) {

		// as albedoOnly, the shading normal (view space, as the lights take it) turned to the world
		m.direct = () => {};
		m.indirect = ( builder ) => {

			const reflected = ( builder.context as unknown as { reflectedLight: Reflected } ).reflectedLight;
			reflected.directDiffuse.assign( vec4( normalView, 0 ).mul( cameraViewMatrix ).xyz.mul( 0.5 ).add( 0.5 ) );
			reflected.directSpecular.assign( vec3( 0 ) );
			reflected.indirectDiffuse.assign( vec3( 0 ) );
			reflected.indirectSpecular.assign( vec3( 0 ) );

		};
		return;

	}
	if ( OCCLUSION_ONLY ) {

		// as albedoOnly, the reflected term the occlusion three's `indirect` would have multiplied
		// the ambient diffuse by (its occlusion turn does not run: nothing else reads it)
		m.direct = () => {};
		m.indirect = ( builder ) => {

			const reflected = ( builder.context as unknown as { reflectedLight: Reflected } ).reflectedLight;
			const scale = ( model as unknown as { ambientScale?(): THREE.Node<'float'> | undefined } ).ambientScale?.();
			const occlusion = diffuseOcclusion( builder );
			reflected.directDiffuse.assign( vec3( scale ? occlusion.mul( scale ) : occlusion ) );
			reflected.directSpecular.assign( vec3( 0 ) );
			reflected.indirectDiffuse.assign( vec3( 0 ) );
			reflected.indirectSpecular.assign( vec3( 0 ) );

		};
		return;

	}
	if ( ALBEDO_ONLY ) {

		// no light at all: the ambient's turn (the last in LightingModel.start) leaves the albedo as
		// the one reflected term, which three sums after `start` returns
		m.direct = () => {};
		m.indirect = ( builder ) => {

			const reflected = ( builder.context as unknown as { reflectedLight: Reflected } ).reflectedLight;
			reflected.directDiffuse.assign( diffuseColor.rgb );
			reflected.directSpecular.assign( vec3( 0 ) );
			reflected.indirectDiffuse.assign( vec3( 0 ) );
			reflected.indirectSpecular.assign( vec3( 0 ) );

		};
		return;

	}
	// the key's terms are all added in `direct` (three calls it once per light, inside `start`)
	if ( AMBIENT_ONLY ) m.direct = () => {};
	if ( LIGHT_ONLY > 0 ) {

		// before the lights and the ambient read the albedo (three's physical model reads
		// diffuseContribution, the vegetation's transmission and the islanders' model diffuseColor)
		const start = m.start.bind( model );
		m.start = ( builder ) => {

			diffuseColor.rgb.assign( vec3( GREY ) );
			diffuseContribution.assign( vec3( GREY ) );
			start( builder );

		};

	}
	if ( LIGHT_ONLY === 2 ) {

		// the direct lights have run by the ambient's turn (LightingModel.start), and three sums the
		// reflected light only after `start` returns: zero both specular terms last
		const indirect = m.indirect.bind( model );
		m.indirect = ( builder ) => {

			indirect( builder );
			const reflected = ( builder.context as unknown as { reflectedLight: Reflected } ).reflectedLight;
			reflected.directSpecular.assign( vec3( 0 ) );
			reflected.indirectSpecular.assign( vec3( 0 ) );

		};

	}

}

import * as THREE from 'three/webgpu';
import { attribute, clamp, diffuseColor, dot, float, mix, normalView, positionViewDirection, pow, texture, uniform, vec4, vertexColor } from 'three/tsl';
import { TEMPORAL, SurfaceLightingModel, meterKey, writeMeter, type AmbientReceiver, useLeafCoverage } from '../render/index.ts';
import { addSkinnedMotion, KIND } from './CharacterMaterial.ts';

type V3 = THREE.Node<'vec3'>;
type Reflected = { directDiffuse: V3 };

// The surfaces of the figures: painted parts and lit feather cards.
//
// They are lit as the rest of a scene is (lighting/SurfaceLighting.ts). Each figure part casts into
// the shadow map of what moves but the feathers (their cards would cast whole rectangles; the shell
// under them casts the figure's shape), and every part receives that map. `flags=ambientVolumeOff:figures` sends every part back to the
// environment's light.

const FEATHERS = {
	// the feathers' white (a multiplier on the photograph, linear): a white feather's albedo, kept
	// under the clipping of the sunlit side
	featherTint: uniform( new THREE.Vector3( 0.76, 0.75, 0.73 ) ),
	// light passed through the vanes, as a share of the sun's
	featherTransmission: uniform( 0.6 ),
};

const FIGURE_AMBIENT: AmbientReceiver = { bands: 2, kind: 'figures' };

/** The painted body (vertex colours, `shade` kind per vertex) as the scene is lit. */
export function makeLitFigureMaterial(): THREE.MeshStandardNodeMaterial {

	const mat = new THREE.MeshStandardNodeMaterial( { roughness: 0.88, metalness: 0 } );
	mat.name = 'figure';
	const kind = attribute<'vec4'>( 'shade', 'vec4' ).x;
	const skin = float( 1 ).sub( clamp( kind.sub( KIND.skin ).abs(), 0, 1 ) );
	const leather = float( 1 ).sub( clamp( kind.sub( KIND.leather ).abs(), 0, 1 ) );
	mat.colorNode = vertexColor().rgb;
	mat.roughnessNode = mix( mix( float( 0.88 ), float( 0.55 ), skin ), float( 0.62 ), leather );
	( mat as unknown as { setupLightingModel: () => THREE.LightingModel } ).setupLightingModel = () => new SurfaceLightingModel( FIGURE_AMBIENT );
	writeMeter( mat );
	if ( TEMPORAL ) addSkinnedMotion( mat );
	return mat;

}

// thin vanes pass the light: wrapped round to the shade side, and a glow looking into the sun
class FeatherLighting extends SurfaceLightingModel {

	direct( input: THREE.LightingModelDirectInput, builder?: THREE.NodeBuilder ): void {

		( super.direct as ( i: THREE.LightingModelDirectInput, b?: THREE.NodeBuilder ) => void )( input, builder );
		// along the key's shading direction, as the physical direct term (lighting/KeyLift.ts)
		const L = this.shadeDirection( input.lightDirection as V3 ), V = positionViewDirection, N = normalView;
		const wrap = clamp( dot( N, L ).mul( 0.5 ).add( 0.5 ), 0, 1 );
		const back = pow( clamp( dot( V.negate(), L ), 0, 1 ), 3 );
		const through = wrap.mul( wrap ).mul( 0.25 ).add( back.mul( 0.6 ) ).mul( FEATHERS.featherTransmission );
		( input.reflectedLight as unknown as Reflected ).directDiffuse.addAssign( ( input.lightColor as V3 ).mul( diffuseColor.rgb ).mul( through ).mul( 1 / Math.PI ) );
		// the light through in the metering illuminance (lighting/MeterLight.ts)
		meterKey.addAssign( ( input.lightColor as V3 ).mul( through ) );

	}

}

/** The feather cards, with the leaves' dithered coverage band (vegetation/Coverage.ts): `map` is the
 * atlas of feather photographs (alpha in its alpha channel). */
export function makeFeatherMaterial( map: THREE.Texture ): THREE.MeshStandardNodeMaterial {

	const alphaTest = 0.2;
	const mat = new THREE.MeshStandardNodeMaterial( { map, alphaTest, side: THREE.DoubleSide, roughness: 0.62, metalness: 0 } );
	mat.name = 'feathers';
	// the cut-out reads the photograph's alpha (a colour node without it would draw whole cards);
	// each card's vertex colour darkens its root end, under the row above, and sets it a little
	// apart from its neighbours
	const photo = texture( map );
	mat.colorNode = vec4( photo.rgb.mul( FEATHERS.featherTint ).mul( vertexColor().rgb ), photo.a );
	( mat as unknown as { setupLightingModel: () => THREE.LightingModel } ).setupLightingModel = () => new FeatherLighting( FIGURE_AMBIENT );
	writeMeter( mat );
	useLeafCoverage( mat, alphaTest );
	if ( TEMPORAL ) addSkinnedMotion( mat );
	return mat;

}

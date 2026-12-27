import * as THREE from 'three/webgpu';
import { clamp, cross, dFdx, dFdy, dot, max, normalViewGeometry, normalize, positionView, uniform } from 'three/tsl';
import { receiveScreenAO } from '../post/GTAO.ts';
import { screenThickness } from '../post/MeadowShadows.ts';
import { TEMPORAL } from '../post/Antialiasing.ts';
import { motionNode, velocityOutput } from '../post/Motion.ts';
import { writeMeter } from '../lighting/MeterLight.ts';
import { peopleLook } from './PeopleLighting.ts';
import type { HairCloud } from './OwnShade.ts';

// What the materials of a person share: how they join the frame, a person's own numbers in a shader,
// and how relief given as slopes turns a normal.

type F = THREE.Node<'float'>;
type V2 = THREE.Node<'vec2'>;
type V3 = THREE.Node<'vec3'>;
type V4 = THREE.Node<'vec4'>;

/** From 0 to 1 as `x` goes from the first number to the second, evenly. */
export const ramp = ( from: number, to: number, x: F ): F => clamp( x.sub( from ).div( to - from ), 0, 1 ) as unknown as F;

/** how far (m) round each of its points a person's file counts what of the body and its clothes stands in the way of the sky (`open`) */
const COUNTED = 0.6;

/** A person's own numbers, by name: rows of four that each draw sets (`own`). */
export interface PersonUniforms { cloud: HairCloud; rows: Record<string, THREE.Vector4> }

/** A row of the drawn person's numbers (`userData.person`). */
export function own( name: string ): V4 {

	return uniform( new THREE.Vector4() ).onObjectUpdate( ( { object } ) => ( object?.userData.person as PersonUniforms | undefined )?.rows[ name ] ) as unknown as V4;

}

/** A person's material as every other of the frame: lit by `model`, metered, moving as a character. */
export function lit( material: THREE.MeshStandardNodeMaterial, model: () => THREE.LightingModel ): THREE.MeshStandardNodeMaterial {

	( material as unknown as { setupLightingModel: () => THREE.LightingModel } ).setupLightingModel = model;
	writeMeter( material );
	// (what the prepass leaves out would read the occlusion of what lies behind it)
	if ( material.userData.prepassUnread !== true ) receiveScreenAO( material, COUNTED );
	// (the scene's maps shade a person only by what stands apart from it: PeopleLighting.ts)
	material.userData.movingShadowApart = peopleLook.apart;
	screenThickness( material, 0.12 );
	if ( TEMPORAL ) material.mrtNode = velocityOutput( motionNode( 'character' ) );
	return material;

}

/** The gradients of a pair of coordinates over the surface (view space), from the pixel's
 * neighbours: where relief given along the pair pushes the normal (Mikkelsen 2020, "Surface
 * Gradient-Based Bump Mapping Framework"). A coordinate in metres has a gradient of one. */
export function gradients( at: V2 ): { x: V3; y: V3 } {

	const n = normalViewGeometry as unknown as V3, px = dFdx( positionView ) as unknown as V3;
	const py = dFdy( positionView ) as unknown as V3, dx = dFdx( at ) as unknown as V2, dy = dFdy( at ) as unknown as V2;
	const rx = cross( py, n ), ry = cross( n, px ), area = dot( px, rx ), over = area.sign().div( max( area.abs(), 1e-12 ) ) as unknown as F;
	return { x: rx.mul( dx.x ).add( ry.mul( dy.x ) ).mul( over ) as unknown as V3, y: rx.mul( dx.y ).add( ry.mul( dy.y ) ).mul( over ) as unknown as V3 };

}

/** The normal (view space) of a surface that rises by `push`, the sum of its slopes along their gradients. */
export const pushed = ( push: V3 ): V3 => normalize( normalViewGeometry.sub( push.mul( peopleLook.relief ) ) ) as unknown as V3;

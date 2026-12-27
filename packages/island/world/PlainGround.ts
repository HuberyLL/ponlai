import * as THREE from 'three/webgpu';
import { attribute, mix, normalWorldGeometry, positionWorld, smoothstep, vec3 } from 'three/tsl';
import { SurfaceLightingModel, receiveScreenAO, writeMeter } from '../../render/index.ts';
import { SEA_LEVEL } from './ChunkDerived.ts';

// The first island's land in plain colours: turf, rock and sand by the ground's height and slope.
//
// The land the game is played on is drawn for playing alone, until the new world takes its place: no
// textures, no meadow and no light under the water. The colours are linear albedo.

const TURF = [ 0.09, 0.13, 0.045 ], ROCK = [ 0.14, 0.14, 0.13 ], SAND = [ 0.34, 0.29, 0.2 ];
/** how far up a face looks (its normal's y) where rock begins to be ground, and where it is whole */
const FLAT = [ 0.6, 0.8 ] as const;
/** the heights over the sea (m) between which the sand gives way to turf */
const BEACH = [ 0.8, 1.6 ] as const;

const rgb = ( c: readonly number[] ) => vec3( c[ 0 ], c[ 1 ], c[ 2 ] );

/** One of the land's materials: `rock` leaves the ground's colours out, for loose stones. Its geometry
 * carries `ao`, each vertex's share of the open sky. */
export function plainGround( name: string, { rock = false } = {} ): THREE.MeshStandardNodeMaterial {

	const material = new THREE.MeshStandardNodeMaterial( { roughness: 0.95, metalness: 0 } );
	material.name = name;
	const ground = mix( rgb( SAND ), rgb( TURF ), smoothstep( SEA_LEVEL + BEACH[ 0 ], SEA_LEVEL + BEACH[ 1 ], positionWorld.y ) );
	material.colorNode = rock ? rgb( ROCK ) : mix( rgb( ROCK ), ground, smoothstep( FLAT[ 0 ], FLAT[ 1 ], normalWorldGeometry.y ) );
	material.aoNode = attribute<'float'>( 'ao', 'float' );
	( material as unknown as { setupLightingModel: () => THREE.LightingModel } ).setupLightingModel = () => new SurfaceLightingModel();
	receiveScreenAO( material );
	writeMeter( material );
	return material;

}

// tools/render/wgsl-build.mjs's entry for the sea floor's fixed life (packages/island/life/FloorLife.ts):
// each kind's material as the floor makes it (`floorKinds`, `floorMaterial`), drawn over its near
// model as instances, one draw per kind, lit through the ambient volume as the page lights them; a
// kind drawn as plants (the seagrass, the Sargassum: `floorPlants`) over one plant, its whole and
// its fading draw.
//
// Stand-ins: as the terrain entry's (a small ambient lattice and the environment's harmonics over
// an empty sky, wave maps of three cascades for the caustics, one directional light and no
// environment); the waves attached over the island's spectrum with 1x1 fields, shelter and the
// sea's detail (the water's motion under the waves reads them); the clock's uniforms at rest and
// one instance of zeros. The counts are each material's own plus the volume's, not the page's
// shadow maps, environment or ground bounce.

import * as THREE from 'three/webgpu';
import { float, texture, uniform } from 'three/tsl';
import { AmbientVolume } from '../../../packages/render/lighting/AmbientVolume.ts';
import { PROBE_STRIDE } from '../../../packages/render/lighting/ProbeFormat.ts';
import { installAmbientVolume, installEnvironmentHarmonics } from '../../../packages/render/lighting/AmbientSample.ts';
import { AmbientRelight, AmbientSky } from '../../../packages/render/lighting/AmbientRelight.ts';
import { WaveMaps } from '../../../packages/render/ocean/WaveMaps.ts';
import { OceanFFT } from '../../../packages/render/ocean/OceanFFT.ts';
import { SeaDetail } from '../../../packages/render/ocean/SeaDetail.ts';
import { floorKinds, floorMaterial, floorPlants } from '../../../packages/island/life/FloorLife.ts';
import { shared } from '../../../packages/render/shared.ts';
import { createDayWindows } from '../../../packages/render/look/DayLook.ts';
import { createAmbientTables } from '../../../packages/render/look/AmbientLook.ts';
import { ISLAND_LOOK } from '../../../packages/island/look/IslandLook.ts';

const array = ( name, layers ) => {

	const t = new THREE.DataArrayTexture( new Uint8Array( 4 * layers ), 1, 1, layers );
	t.name = name;
	t.minFilter = t.magFilter = THREE.LinearFilter; // as the page's (three r187 loads a nearest-filtered texture unfiltered)
	return t;

};

export default async function ( { renderer } ) {

	const nx = 3, ny = 2, nz = 4;
	const lattice = { x0: 0, y0: - 2, z0: 0, spacing: 2, nx, ny, nz, probes: new Float32Array( ( nx * ny * nz + ny ) * PROBE_STRIDE ) };
	const volume = new AmbientVolume( lattice );
	installAmbientVolume( volume );
	installEnvironmentHarmonics( new AmbientRelight( {
		renderer, volume, shared, sky: new AmbientSky( renderer ), weights: () => ( { a: 0, b: 1, blend: 0 } ), cloud: () => float( 1 ), seaCloud: () => float( 1 ), keyHeight: () => 1, dayWindows: createDayWindows( ISLAND_LOOK.day ), grade: createAmbientTables( ISLAND_LOOK.ambient ),
	} ) );
	const waveMaps = new WaveMaps( renderer, { cascades: 3, sizes: [ 250, 50, 10 ], derivatives: array( 'derivatives', 3 ) } );
	const field = ( name ) => {

		const t = new THREE.DataTexture( new Uint16Array( 4 ), 1, 1, THREE.RGBAFormat, THREE.HalfFloatType );
		t.name = name;
		return texture( t );

	};
	const fft = new OceanFFT( renderer, { windSpeed: 5, windDirection: 0, distantSwell: ISLAND_LOOK.sea.swell } );
	waveMaps.attachWaves( { fft, shared, shore: field( 'shore-distance' ).value, seabedHeight: field( 'seabed-height' ).value, shoreWaves: { shelter: field( 'shelter' ) }, detail: new SeaDetail( shared, ISLAND_LOOK.sea.detail ) } );
	const swell = { time: uniform( 0 ), previousTime: uniform( 0 ), pixelAngle: uniform( 0.001 ) };

	const scene = new THREE.Scene();
	const light = new THREE.DirectionalLight( 0xffffff, 1 );
	light.position.set( 1, 2, 1 );
	scene.add( light );
	const camera = new THREE.PerspectiveCamera();
	return floorKinds().flatMap( ( K ) => {

		const near = K.geometry();
		near.computeBoundingSphere();
		const extent = near.boundingSphere.center.length() + near.boundingSphere.radius;
		if ( K.plant ) {

			const site = { x: 0, y: - 2, z: 0, scale: 1, up: new THREE.Vector3( 0, 1, 0 ), yaw: 0, seed: 0.5, morph: 0 };
			const { plants } = floorPlants( K, near, extent, [ site ], { shared, waveMaps, swell, density: 1 } );
			const seen = new Map();
			for ( const mesh of plants.meshes ) if ( ! seen.has( mesh.material ) ) seen.set( mesh.material, mesh );
			return [ ...seen.values() ].map( ( mesh ) => [ K.name.replace( / /g, '-' ) + ( mesh.name.endsWith( 'fading' ) ? '-fading' : '' ), { material: mesh.material, object: mesh, scene, camera } ] );

		}
		const material = floorMaterial( K, near, extent, shared, waveMaps, swell );
		// the page's instanced draw (FloorLife.ts `meshOf`), over one instance of zeros
		const geometry = new THREE.InstancedBufferGeometry();
		geometry.index = near.index;
		for ( const a of [ 'position', 'normal', 'aData', 'aSide', 'aLight' ] ) if ( near.hasAttribute( a ) ) geometry.setAttribute( a, near.getAttribute( a ) );
		if ( K.lod ) geometry.setAttribute( 'aLod', new THREE.BufferAttribute( new Float32Array( near.getAttribute( 'position' ).count ), 1 ) );
		for ( const a of [ 'iPlace', 'iTurn', 'iVary' ] ) geometry.setAttribute( a, new THREE.InstancedBufferAttribute( new Float32Array( 4 ), 4 ) );
		geometry.instanceCount = 1;
		return [ [ K.name.replace( / /g, '-' ), { material, object: new THREE.Mesh( geometry, material ), scene, camera } ] ];

	} );

}

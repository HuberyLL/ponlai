// tools/render/wgsl-build.mjs's entry for the local lights (packages/render/lighting/LocalLights.ts): the clusters'
// kernel, then the lit material whose fragment stage binds the most, which the light table and the
// clusters add two storage buffers to: the islanders' lit figure (packages/island/characters/), over the
// ambient volume as the page builds them (packages/render/lighting/AmbientSample.ts).
//
// Stand-ins: one directional light, no environment, a small ambient lattice
// and its relight over an empty sky. The counts are each material's own plus the volume's and the
// local lights', not the page's shadow maps, environment or screen-space terms.

import * as THREE from 'three/webgpu';
import { float } from 'three/tsl';
import { localLightsKernel } from '../../../packages/render/lighting/LocalLights.ts';
import { AmbientVolume } from '../../../packages/render/lighting/AmbientVolume.ts';
import { installAmbientVolume, installEnvironmentHarmonics } from '../../../packages/render/lighting/AmbientSample.ts';
import { AmbientRelight, AmbientSky } from '../../../packages/render/lighting/AmbientRelight.ts';
import { PROBE_STRIDE } from '../../../packages/render/lighting/ProbeFormat.ts';
import { makeLitFigureMaterial } from '../../../packages/island/characters/FigureSurfaces.ts';
import { shared } from '../../../packages/render/shared.ts';
import { createDayWindows } from '../../../packages/render/look/DayLook.ts';
import { createAmbientTables } from '../../../packages/render/look/AmbientLook.ts';
import { ISLAND_LOOK } from '../../../packages/island/look/IslandLook.ts';

export default function ( { renderer } ) {

	const nx = 3, ny = 2, nz = 4;
	const volume = new AmbientVolume( { x0: 0, y0: - 2, z0: 0, spacing: 2, nx, ny, nz, probes: new Float32Array( ( nx * ny * nz + ny ) * PROBE_STRIDE ) } );
	installAmbientVolume( volume );
	// as ambient-materials builds it
	installEnvironmentHarmonics( new AmbientRelight( {
		renderer, volume, shared, sky: new AmbientSky( renderer ), weights: () => ( { a: 0, b: 1, blend: 0 } ), cloud: () => float( 1 ), seaCloud: () => float( 1 ), keyHeight: () => 1, dayWindows: createDayWindows( ISLAND_LOOK.day ), grade: createAmbientTables( ISLAND_LOOK.ambient ),
	} ) );
	const scene = new THREE.Scene();
	const light = new THREE.DirectionalLight( 0xffffff, 1 );
	light.position.set( 1, 2, 1 );
	scene.add( light );
	const camera = new THREE.PerspectiveCamera();
	const draw = ( material ) => ( { material, object: new THREE.Mesh( new THREE.BoxGeometry(), material ), scene, camera } );
	return [
		[ 'clusters', localLightsKernel ],
		[ 'figure', draw( makeLitFigureMaterial() ) ],
	];

}

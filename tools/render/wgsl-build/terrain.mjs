// tools/render/wgsl-build.mjs's entry for the island's terrain material (packages/island/materials/TerrainMaterial.ts):
// the cliff with the meadow's ground (as World.ts builds the island's), the stones' cliff without it
// and the sea floor, each lit through the ambient volume as the page lights them.
//
// Stand-ins: 1x1 textures for the baked maps, the scans, the soil and the world's fields (the
// shaders take their sizes through uniforms, the scans' smallest mip through a constant), an ocean
// FFT of three cascades for the caustics, a small ambient lattice and the environment's harmonics
// over an empty sky (as the ambient-materials entry builds them), one directional light and no
// environment: the counts are each material's own plus the volume's, not the page's shadow maps,
// environment or ground bounce. The beaches' swash reads 1x1 float stand-ins for the shore's surf
// and boundary fields per vertex, then Surf.ts `swash`, as ShoreWaves.ts `swashCoast` and
// `swashAt` do.

import * as THREE from 'three/webgpu';
import { float, length, max, mix, smoothstep, texture, uniform, vec3, vec4 } from 'three/tsl';
import { AmbientVolume } from '../../../packages/render/lighting/AmbientVolume.ts';
import { PROBE_STRIDE } from '../../../packages/render/lighting/ProbeFormat.ts';
import { installAmbientVolume, installEnvironmentHarmonics } from '../../../packages/render/lighting/AmbientSample.ts';
import { AmbientRelight, AmbientSky } from '../../../packages/render/lighting/AmbientRelight.ts';
import { WaveMaps } from '../../../packages/render/ocean/WaveMaps.ts';
import { makeTerrainMaterial } from '../../../packages/island/materials/TerrainMaterial.ts';
import { swash } from '../../../packages/render/ocean/Surf.ts';
import { ReefMap } from '../../../packages/island/life/ReefMap.ts';
import { shared } from '../../../packages/render/shared.ts';
import { createDayWindows } from '../../../packages/render/look/DayLook.ts';
import { createAmbientTables } from '../../../packages/render/look/AmbientLook.ts';
import { ISLAND_LOOK } from '../../../packages/island/look/IslandLook.ts';

const array = ( name, layers, colorSpace = THREE.NoColorSpace ) => {

	const t = new THREE.DataArrayTexture( new Uint8Array( 4 * layers ), 1, 1, layers );
	t.name = name;
	t.colorSpace = colorSpace;
	t.minFilter = t.magFilter = THREE.LinearFilter; // as the page's (three r187 loads a nearest-filtered texture unfiltered)
	return t;

};

export default async function ( { renderer } ) {

	const nx = 3, ny = 2, nz = 4;
	const lattice = { x0: 0, y0: - 2, z0: 0, spacing: 2, nx, ny, nz, probes: new Float32Array( ( nx * ny * nz + ny ) * PROBE_STRIDE ) };
	const volume = new AmbientVolume( lattice );
	installAmbientVolume( volume );
	// the specular's relight over a sky that has projected nothing (as ambient-materials builds it)
	installEnvironmentHarmonics( new AmbientRelight( {
		renderer, volume, shared, sky: new AmbientSky( renderer ), weights: () => ( { a: 0, b: 1, blend: 0 } ), cloud: () => float( 1 ), seaCloud: () => float( 1 ), keyHeight: () => 1, dayWindows: createDayWindows( ISLAND_LOOK.day ), grade: createAmbientTables( ISLAND_LOOK.ambient ),
	} ) );

	const detail = array( 'detail', 5 );
	const tex = {
		soil: array( 'soil', 2 ),
		heights: texture( detail ).depth( 0 ), normalsA: texture( detail ).depth( 1 ), normalsB: texture( detail ).depth( 2 ), lace: texture( detail ).depth( 3 ), sand: texture( detail ).depth( 4 ),
		scanAlbedo: array( 'scanAlbedo', 2, THREE.SRGBColorSpace ), scanDetail: array( 'scanDetail', 2 ),
	};
	const waveMaps = new WaveMaps( renderer, { cascades: 3, sizes: [ 250, 50, 10 ], derivatives: array( 'derivatives', 3 ) } );
	const field = ( name ) => {

		const t = new THREE.DataTexture( new Uint16Array( 4 ), 1, 1, THREE.RGBAFormat, THREE.HalfFloatType );
		t.name = name;
		return texture( t );

	};
	const shore = field( 'shore-distance' ), rim = field( 'rim-root-bed' );
	const floatField = ( name ) => {

		const t = new THREE.DataTexture( new Float32Array( 4 ), 1, 1, THREE.RGBAFormat, THREE.FloatType );
		t.name = name;
		t.minFilter = t.magFilter = THREE.LinearFilter;
		return texture( t );

	};
	const surf = floatField( 'surfField' ), boundary = floatField( 'shoreWaveBoundary' ), foreshore = floatField( 'surfForeshore' );
	const clock = { amplitude: uniform( 0.3 ), period: uniform( 9 ), time: shared.time };
	const swashAt = {
		coast: ( p ) => {

			const f = surf.sample( p.xz ).level( float( 0 ) ).toVar(), b = boundary.sample( p.xz ).level( float( 0 ) ).toVar();
			const outward = b.ba.div( max( length( b.ba ), 1e-5 ) ).toVar();
			const at = p.xz.sub( outward.mul( b.r ) ).toVar();
			const arriving = length( f.yz ).toVar();
			const uprush = mix( outward.negate(), f.yz.div( max( arriving, 1e-5 ) ), smoothstep( 0, 0.05, arriving ) );
			return { coast: vec4( f.x, f.w.mul( arriving ), at ), shore: vec3( foreshore.sample( at ).level( float( 0 ) ).r, uprush ) };

		},
		at: ( coast, shore, p, slope, footprint ) => {

			const dir = shore.yz.div( max( length( shore.yz ), 1e-4 ) );
			const s = swash( { h: p.y.sub( shared.waterLevel ), p: p.xz, slope, foreshore: shore.x, berm: float( 1.1 ), beach: coast.y, arriving: float( 1 ), T: coast.x, q: coast.zw, dir, footprint, clock, lace: tex.lace, sunDir: shared.sunDir } );
			return { swash: vec4( s.sheet, s.film, s.wet, s.foam ), shade: s.shade, mark: s.mark };

		},
	};

	const scene = new THREE.Scene();
	const light = new THREE.DirectionalLight( 0xffffff, 1 );
	light.position.set( 1, 2, 1 );
	scene.add( light );
	const camera = new THREE.PerspectiveCamera();
	// a box with every attribute the materials read (zeros)
	const box = () => {

		const geometry = new THREE.BoxGeometry();
		const count = geometry.attributes.position.count;
		for ( const [ name, size ] of [ [ 'detail', 4 ], [ 'detail2', 4 ], [ 'ao', 1 ], [ 'tint', 1 ], [ 'curv', 1 ], [ 'bed', 2 ], [ 'ground', 2 ] ] ) geometry.setAttribute( name, new THREE.Float32BufferAttribute( new Float32Array( count * size ), size ) );
		return geometry;

	};
	const draw = ( material ) => ( { material, object: new THREE.Mesh( box(), material ), scene, camera } );
	return [
		[ 'cliff', draw( makeTerrainMaterial( 'cliff', tex, shared, waveMaps, shore, { topY: 3.1, rimGround: rim, rimGroundXform: new THREE.Vector4( 0, 0, 1, 1 ), swash: swashAt } ) ) ],
		[ 'stones', draw( makeTerrainMaterial( 'cliff', tex, shared, waveMaps, shore, { vegetation: false } ) ) ],
		[ 'seabed', draw( makeTerrainMaterial( 'seabed', tex, shared, waveMaps, shore, { reefMap: new ReefMap() } ) ) ],
	];

}

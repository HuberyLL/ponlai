// tools/render/wgsl-build.mjs's entry for grown rock, loose ground and stones (packages/render/materials/GrownGround.ts):
// a wall of one grain, ground of eight surfaces and a stone that knows its place, each under a stream's water.
//
// Stand-ins: one directional light and no environment or ambient volume, so the counts are the materials' own.
import * as THREE from 'three/webgpu';
import { grownMaterial } from '../../../packages/render/materials/GrownGround.ts';

export default async function () {

	const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(), light = new THREE.DirectionalLight( 0xffffff, 1 );
	light.position.set( 1, 2, 1 );
	scene.add( light );
	const tiles = new THREE.DataArrayTexture( new Uint16Array( 4 * 8 ), 1, 1, 8 );
	tiles.type = THREE.HalfFloatType;
	tiles.minFilter = THREE.LinearMipmapLinearFilter;
	tiles.magFilter = THREE.LinearFilter;
	tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping;
	tiles.name = 'grains';
	const map = new THREE.DataTexture( new Uint16Array( 2 ), 1, 1, THREE.RGFormat, THREE.HalfFloatType );
	map.minFilter = map.magFilter = THREE.LinearFilter;
	map.name = 'water level';
	const sheet = { tiles, sides: [ 1, 1, 1, 1, 1, 1, 1, 1 ] }, water = { map, mean: 0, x0: 0, z0: 0, size: [ 10, 10 ] };
	const draw = ( name, options ) => {

		const geometry = new THREE.BoxGeometry(), { count } = geometry.attributes.position, material = grownMaterial( name, { sheet, water, ...options } );
		for ( const key of [ 'skin', 'more', 'shares0', 'shares1' ] ) geometry.setAttribute( key, new THREE.Uint8BufferAttribute( new Uint8Array( count * 4 ), 4, true ) );
		geometry.setAttribute( 'lie', new THREE.Float32BufferAttribute( new Float32Array( count * 2 ), 2 ) );
		return [ name, { material, object: new THREE.Mesh( geometry, material ), scene, camera } ];

	};
	return [ draw( 'rock', { grain: 0 } ), draw( 'loose', { grain: [ 0, 1, 2, 3, 4, 5, 6, 7 ], level: true } ), draw( 'stones', { grain: 0, lies: true } ) ];

}

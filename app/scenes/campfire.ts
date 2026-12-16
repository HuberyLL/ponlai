// The campfire: logs in a ring of stones on level ground, its flame, smoke, sparks and light.
//
// The campfire: the render pipeline's campfires (packages/render/fire/Campfires.ts) as a scene
// places one. On level dark ground stand a ring of stones and two crossed logs, a fire over them
// (`render.campfires.add`), and a grey post 3 m off that its light reaches. By night the fire is the
// key: the stones, the ground and the post are lit by its local light, the smoke by it and the
// moon. By day the same fire stands against the sun, its flame still showing, its light all but lost
// on the sunlit ground.
// The near view stands as close as a person at the fire; the game view is the island camera's
// distance and angle.
import * as THREE from 'three/webgpu';
import type { SceneReading, TestScene } from './TestScene.ts';
import { groundDisc, surface } from './TestScene.ts';

const GROUND = 2, SOIL = 0.1, STONE = 0.22, WOOD = 0.08;
// the ring of stones round the fire's foot (m)
const RING = { stones: 9, radius: 0.85, size: 0.24 };
// the grey post the fire's light reaches
const POST = { x: 3, z: - 1, side: 0.3, height: 1.6 };

const readings: SceneReading[] = [
	{ name: 'flame', at: [ 0, GROUND + 0.45, 0 ], size: 0.01 },
	{ name: 'ground-near', at: [ 1.4, GROUND, 0.9 ], size: 0.01 },
	{ name: 'post-lit', at: [ POST.x - POST.side / 2, GROUND + 0.8, POST.z + 0.1 ], size: 0.01 },
];

export const campfire: TestScene = {
	name: 'campfire',
	about: 'a campfire in a ring of stones: its flame, its smoke, its sparks and its light on the ground and a post, by night and by day',
	ground: { kind: 'land', height: GROUND, albedo: [ SOIL, SOIL, SOIL ] },
	build( render ) {

		const ground = groundDisc( GROUND, surface( 'ground', [ SOIL, SOIL, SOIL ] ) );
		const things = new THREE.Group();
		things.name = 'things';
		const add = ( mesh: THREE.Mesh, name: string ) => {

			mesh.name = name;
			mesh.castShadow = true;
			mesh.receiveShadow = true;
			things.add( mesh );

		};
		// stones: flattened balls, each turned and sized a little differently (fixed numbers)
		const stone = new THREE.IcosahedronGeometry( 1, 2 );
		const grey = surface( 'stone', [ STONE, STONE, STONE ], { roughness: 0.8 } );
		for ( let k = 0; k < RING.stones; k ++ ) {

			const a = k / RING.stones * Math.PI * 2;
			const s = RING.size * ( 0.85 + 0.3 * ( ( k * 0.618 ) % 1 ) );
			const mesh = new THREE.Mesh( stone, grey );
			mesh.scale.set( s * 1.2, s * 0.7, s );
			mesh.rotation.y = a * 1.7;
			mesh.position.set( Math.cos( a ) * RING.radius, GROUND + s * 0.45, Math.sin( a ) * RING.radius );
			add( mesh, `stone-${ k }` );

		}
		// two crossed logs in the ring
		const log = new THREE.CylinderGeometry( 0.07, 0.08, 1.2, 12 );
		const wood = surface( 'log', [ WOOD, WOOD * 0.8, WOOD * 0.65 ], { roughness: 0.85 } );
		for ( let k = 0; k < 2; k ++ ) {

			const mesh = new THREE.Mesh( log, wood );
			mesh.rotation.set( 0, k * Math.PI / 2 + 0.4, Math.PI / 2 );
			mesh.position.set( 0, GROUND + 0.08 + k * 0.12, 0 );
			add( mesh, `log-${ k }` );

		}
		const post = new THREE.Mesh( new THREE.BoxGeometry( POST.side, POST.height, POST.side ), surface( 'post', [ 0.18, 0.18, 0.18 ] ) );
		post.position.set( POST.x, GROUND + POST.height / 2, POST.z );
		add( post, 'post' );
		things.updateMatrixWorld( true );
		render.campfires.add( new THREE.Vector3( 0, GROUND, 0 ) );
		return { objects: [ ground, things ], casters: new THREE.Box3().setFromObject( things ) };

	},
	views: [
		// as close as a person at the fire, a little above its flame
		{ name: 'near', eye: [ - 3.4, GROUND + 1.7, 4.4 ], target: [ 0, GROUND + 0.9, 0 ], fov: 44 },
		// the island camera's distance and angle
		{ name: 'game', eye: [ - 22, GROUND + 24, 28 ], target: [ 0, GROUND + 0.6, 0 ] },
	],
	times: [
		{ name: 'clear-night', query: 'weather=clear&preset=midnight' },
		{ name: 'clear-noon', query: 'weather=clear&preset=noon' },
		{ name: 'clear-low-sun', query: 'weather=clear&hour=17' },
	],
	readings,
};

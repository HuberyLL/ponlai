import * as THREE from 'three/webgpu';
import { isRunning } from '../sim/supply.ts';
import type { BuildingState } from '../sim/types.ts';
import { BARK, ROCK, ROCKS, stick } from './Pieces.ts';
import { PropBuilder, at, buildingMaterial, hashAt } from './Props.ts';
import type { RGB } from './Props.ts';

// The campfire once built: three stones round a heart of charred sticks, and a flame while it burns.
//
// The campfire (sim/content/campfire.ts) once built, in the props' faceted style (Props.ts), one
// family with the chest and the bed: what it is made of, three stones of the gathered kind set
// round a middle (the three-stone hearth), with the ends of a few dry sticks laid in from outside
// toward it, their inner ends charred, over a disc of ash. The ring's outer edge is the disc it
// blocks (its kind's radius). Its pieces vary by a hash of where it stands, so a loaded game draws
// it the same, and they share the buildings' one material (Props.ts buildingMaterial).
//
// Lit or not is the rules' (sim/supply.ts `isRunning`), read each frame (`update`): while it burns, a
// few low tongues of flame and the glowing embers under them show over the ash; out, the ash and the
// charred ends alone. The flame is a stand-in: unlit colour, not moving, casting no shadow and
// lighting nothing round it; its own material, which the game's sample compiles with the rest
// (GameView "First draws": the sample stands lit).

// linear albedo: ash, and the charred ends of the sticks
const ASH: RGB = [ 0.06, 0.058, 0.055 ], CHAR: RGB = [ 0.02, 0.018, 0.016 ];
// the flame's and the embers' colours (linear, above one: they read as giving light after the
// tone mapping)
const FLAME = new THREE.Color( 3.2, 1.25, 0.3 ), EMBER = new THREE.Color( 1.6, 0.3, 0.05 );
// the stones' middles from the fire's middle (m), and a stone's size: some 30 cm across, 20 high
const RING = 0.27, STONE = { w: 0.3, h: 0.2 };
// the sticks laid in: how many, how far out they start (m) and how thick
const STICKS = 5, REACH = 0.5, STICK_R = 0.025;
const DISC = new THREE.CylinderGeometry( 1, 1, 1, 9, 1 );
const TONGUE = new THREE.ConeGeometry( 1, 1, 5, 1 ).translate( 0, 0.5, 0 );

function fireGeometry( fire: BuildingState ): THREE.BufferGeometry {

	const b = new PropBuilder();
	const hash = ( k: number ) => hashAt( fire.x, fire.z, k );
	const tint = ( c: RGB, k: number ): RGB => {

		const f = 0.8 + 0.4 * hash( k );
		return [ c[ 0 ] * f, c[ 1 ] * f, c[ 2 ] * f ];

	};
	// the ash, a thin disc
	b.add( DISC, tint( ASH, 1 ), at( 0, 0.005, 0, 0.24, 0.01, 0.24 ) );
	// the three stones, a third of a turn apart
	const turn = hash( 2 ) * 2 * Math.PI;
	for ( let k = 0; k < 3; k ++ ) {

		const a = turn + k * 2 * Math.PI / 3 + ( hash( 3 + k ) - 0.5 ) * 0.3, size = 0.9 + 0.2 * hash( 6 + k );
		b.add( ROCKS[ k ], tint( ROCK, 9 + k ), at( Math.cos( a ) * RING, STONE.h * size * 0.45, - Math.sin( a ) * RING, STONE.w * size, STONE.h * size, STONE.w * size * 0.8, 0, a + Math.PI / 2, ( hash( 12 + k ) - 0.5 ) * 0.2 ), true );

	}
	// the sticks, from outside the ring in toward the middle between the stones, their inner ends
	// resting on the ash and charred
	for ( let k = 0; k < STICKS; k ++ ) {

		const a = turn + Math.PI / 3 + k * 2 * Math.PI / STICKS + ( hash( 20 + k ) - 0.5 ) * 0.4, r = STICK_R * ( 0.8 + 0.4 * hash( 30 + k ) );
		const c = Math.cos( a ), s = - Math.sin( a ), inner = 0.05 + 0.04 * hash( 40 + k ), char = 0.12;
		const outer = new THREE.Vector3( c * REACH, r, s * REACH ), mid = new THREE.Vector3( c * ( inner + char ), r + 0.02, s * ( inner + char ) ), end = new THREE.Vector3( c * inner, r + 0.03, s * inner );
		stick( b, tint( BARK, 50 + k ), outer, mid, r );
		stick( b, CHAR, mid, end, r * 0.8 );

	}
	return b.geometry( 'campfire' );

}

let flameMaterial: THREE.MeshBasicNodeMaterial | null = null, emberMaterial: THREE.MeshBasicNodeMaterial | null = null;

// the flame while it burns: a few tongues of different heights over a bed of embers
function flame( fire: BuildingState ): THREE.Group {

	const hash = ( k: number ) => hashAt( fire.x, fire.z, 100 + k ), group = new THREE.Group();
	flameMaterial ??= new THREE.MeshBasicNodeMaterial( { color: FLAME } );
	emberMaterial ??= new THREE.MeshBasicNodeMaterial( { color: EMBER } );
	const embers = new THREE.Mesh( DISC, emberMaterial );
	embers.scale.set( 0.13, 0.02, 0.13 );
	embers.position.y = 0.02;
	group.add( embers );
	for ( let k = 0; k < 3; k ++ ) {

		const a = hash( k ) * 2 * Math.PI, d = k === 0 ? 0 : 0.05, h = k === 0 ? 0.42 : 0.22 + 0.12 * hash( 5 + k );
		const tongue = new THREE.Mesh( TONGUE, flameMaterial );
		tongue.scale.set( 0.07 - 0.015 * k, h, 0.07 - 0.015 * k );
		tongue.position.set( Math.cos( a ) * d, 0.02, - Math.sin( a ) * d );
		tongue.rotation.set( ( hash( 10 + k ) - 0.5 ) * 0.2, a, ( hash( 15 + k ) - 0.5 ) * 0.2 );
		group.add( tongue );

	}
	group.name = 'flame';
	return group;

}

export class CampfireView {

	readonly mesh: THREE.Mesh;
	readonly x: number;
	readonly z: number;
	private readonly flame: THREE.Group;

	constructor( fire: BuildingState, ground: number ) {

		this.x = fire.x;
		this.z = fire.z;
		this.mesh = new THREE.Mesh( fireGeometry( fire ), buildingMaterial() );
		this.mesh.name = 'campfire';
		this.mesh.position.set( fire.x, ground, fire.z );
		this.mesh.castShadow = true;
		this.mesh.receiveShadow = true;
		this.flame = flame( fire );
		this.mesh.add( this.flame );
		this.update( fire );

	}

	/** Show the flame while the fire burns. Its shape never changes: nothing to redraw in the sun's map. */
	update( fire: BuildingState ): boolean {

		this.flame.visible = isRunning( fire );
		return false;

	}

	dispose(): void {

		this.mesh.removeFromParent();
		this.mesh.geometry.dispose();

	}

}

import * as THREE from 'three/webgpu';
import { isRunning } from '../sim/supply.ts';
import type { BuildingState } from '../sim/types.ts';
import { BARK, ROCK, ROCKS, stick } from './Pieces.ts';
import { PropBuilder, at, buildingMaterial, hashAt } from './Props.ts';
import type { RGB } from './Props.ts';

// The campfire once built: three stones round a bed of charred sticks, and a fire while it burns.
//
// The campfire (sim/content/campfire.ts) once built, in the props' faceted style (Props.ts), one
// family with the chest and the bed: what it is made of, three stones of the gathered kind set
// round a middle (the three-stone hearth), with the ends of a few dry sticks laid in from outside
// toward it, their inner ends charred, over a disc of ash. The ring's outer edge is the disc it
// blocks (its kind's radius). Its pieces vary by a hash of where it stands, so a loaded game draws
// it the same, and they share the buildings' one material (Props.ts buildingMaterial).
//
// Lit or not is the rules' (sim/supply.ts `isRunning`), read each frame (`update`): while it burns,
// the render pipeline's campfire burns over it (packages/render/fire/Campfires.ts: the baked flame,
// its smoke, sparks and light), lit at the hearth's middle (`Fires.add`) and put out the frame the
// rules' fire stops (`Fires.remove`); out, the stones, the grey ash and the charred ends alone, with
// no flame, smoke or light. The fire's own look is a function of the scene clock and where it
// stands, so a loaded game and a scene jump draw it as it would have burnt.
//
// Its size: the bake's fire is a bonfire's; the game's burns at FLAME_SCALE of it, a small fire of
// a few sticks for warmth and cooking, as a camp in the wild keeps: its flame (88 % of its glow
// within some 0.28 m of the middle, nine tenths of it under a third of a metre high, its tongues
// reaching about knee height) stays within the ring of stones, and its sticks lie where its flame
// rises. The stones sit at the ring's edge, inside the disc the hearth blocks. (At 0.5 and above
// the flame stood as tall as a seated islander and swallowed the stones near to.)

/** the game's fire's size over the bake's (Campfires `setScale`) */
export const FLAME_SCALE = 0.4;

/** Where the game's fires burn: the render pipeline's campfires (Campfires `add`, `remove`;
 * `add` gives null while as many burn as it draws, and the hearth tries again each frame). */
export interface Fires {
	setScale( scale: number ): void;
	preload(): void;
	add( foot: THREE.Vector3 ): object | null;
	remove( fire: object ): void;
}

// linear albedo: ash, and the charred ends of the sticks
const ASH: RGB = [ 0.12, 0.115, 0.11 ], CHAR: RGB = [ 0.02, 0.018, 0.016 ];
// the stones' middles from the fire's middle (m), and a stone's size: some 32 cm across, 22 high
const RING = 0.38, STONE = { w: 0.32, h: 0.22 };
// the sticks laid in: how many, how far out they start (m), how thick, and their charred length
const STICKS = 6, REACH = 0.6, STICK_R = 0.028, CHARRED = 0.22;
const DISC = new THREE.CylinderGeometry( 1, 1, 1, 9, 1 );

function fireGeometry( fire: BuildingState ): THREE.BufferGeometry {

	const b = new PropBuilder();
	const hash = ( k: number ) => hashAt( fire.x, fire.z, k );
	const tint = ( c: RGB, k: number ): RGB => {

		const f = 0.8 + 0.4 * hash( k );
		return [ c[ 0 ] * f, c[ 1 ] * f, c[ 2 ] * f ];

	};
	// the ash, a thin disc
	b.add( DISC, tint( ASH, 1 ), at( 0, 0.005, 0, 0.32, 0.01, 0.32 ) );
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
		const c = Math.cos( a ), s = - Math.sin( a ), inner = 0.04 + 0.05 * hash( 40 + k ), reach = REACH * ( 0.85 + 0.3 * hash( 45 + k ) );
		const outer = new THREE.Vector3( c * reach, r, s * reach ), mid = new THREE.Vector3( c * ( inner + CHARRED ), r + 0.03, s * ( inner + CHARRED ) ), end = new THREE.Vector3( c * inner, r + 0.05, s * inner );
		stick( b, tint( BARK, 50 + k ), outer, mid, r );
		stick( b, CHAR, mid, end, r * 0.8 );

	}
	return b.geometry( 'campfire' );

}

export class CampfireView {

	readonly mesh: THREE.Mesh;
	readonly x: number;
	readonly z: number;
	private readonly fires: Fires | null;
	private readonly foot: THREE.Vector3;
	private burning: object | null = null;

	/** `fires` null: a sample, never drawn, which lights nothing (GameView "First draws"). */
	constructor( fire: BuildingState, ground: number, fires: Fires | null ) {

		this.x = fire.x;
		this.z = fire.z;
		this.fires = fires;
		this.foot = new THREE.Vector3( fire.x, ground, fire.z );
		this.mesh = new THREE.Mesh( fireGeometry( fire ), buildingMaterial() );
		this.mesh.name = 'campfire';
		this.mesh.position.copy( this.foot );
		this.mesh.castShadow = true;
		this.mesh.receiveShadow = true;
		this.update( fire );

	}

	/** Light the fire while the rules' burns, put it out when it stops. The hearth's shape never
	 * changes: nothing to redraw in the sun's map. */
	update( fire: BuildingState ): boolean {

		if ( ! this.fires ) return false;
		const lit = isRunning( fire );
		if ( lit && ! this.burning ) this.burning = this.fires.add( this.foot );
		else if ( ! lit && this.burning ) this.out();
		return false;

	}

	private out(): void {

		if ( this.burning ) this.fires?.remove( this.burning );
		this.burning = null;

	}

	dispose(): void {

		this.out();
		this.mesh.removeFromParent();
		this.mesh.geometry.dispose();

	}

}

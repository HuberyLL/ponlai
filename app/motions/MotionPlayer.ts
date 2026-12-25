// Draws what the motion preview's islander does at a time (MotionPlay.ts), and what it holds.
//
// A seek back starts the play over; a time past the end wraps round.
import * as THREE from 'three/webgpu';
import { Performer, type Choice, type Load } from '../../packages/motion/index.ts';
import type { Villager } from '../../packages/island/index.ts';
import { MotionPlay, SHOWN, STEP, shownBy, waysOf, type Showing } from './MotionPlay.ts';
import type { ThingName } from './things.ts';

/** the frames a second the preview counts (the library's own) */
export const FRAME_RATE = 30;

export const frameOf = ( time: number ) => Math.floor( time * FRAME_RATE + 1e-6 );

/** A thing drawn plainly, from what it says of itself: its body, and its handle on two posts, or the haft it is the
 * head of. */
function drawn( { half: [ wide, tall, long ], shape = 'box', open, handle }: Load ): THREE.BufferGeometry[] {

	const haft = handle !== undefined && handle.at[ 1 ] <= tall / 2, head = haft ? Math.min( wide, long ) : long, out: THREE.BufferGeometry[] = [];
	let body: THREE.BufferGeometry;
	if ( shape === 'ball' ) body = new THREE.SphereGeometry( 1, 32, 20 );
	else if ( shape === 'roll' ) body = new THREE.CylinderGeometry( 1, 1, 2, 32 ).rotateX( Math.PI / 2 );
	else if ( shape === 'jar' ) body = open || handle ? new THREE.LatheGeometry( [ [ 0, - 1 ], [ 0.97, - 1 ], [ 1, - 0.97 ], [ 1, 1 ], [ 0.92, 1 ], [ 0.9, - 0.85 ], [ 0, - 0.85 ] ].map( ( [ x, y ] ) => new THREE.Vector2( x, y ) ), 40 ) : new THREE.CylinderGeometry( 1, 1, 2, 40 );
	else body = new THREE.BoxGeometry( 2, 2, 2 );
	out.push( body.scale( wide, tall, head ).translate( 0, 0, haft ? long - head : 0 ) );
	if ( ! handle ) return out;
	const { at: [ x, y, z ], thick, axis } = handle, reach = haft ? long : [ wide, tall, long ][ axis ] * 0.95;
	const bar = new THREE.CylinderGeometry( thick, thick, reach * 2, 16 );
	if ( axis === 0 ) bar.rotateZ( Math.PI / 2 );
	else if ( axis === 2 ) bar.rotateX( Math.PI / 2 );
	out.push( haft ? bar : bar.translate( x, y, z ) );
	if ( ! haft ) for ( const side of [ - 1, 1 ] ) out.push( new THREE.CylinderGeometry( thick, thick, y - tall, 12 ).translate( x + ( axis === 0 ? side * reach : 0 ), ( y + tall ) / 2, z + ( axis === 2 ? side * reach : 0 ) ) );
	return out;

}

export class MotionPlayer {

	readonly root: THREE.Group;
	readonly figure: Villager;
	/** what is to be shown (MotionPlay.ts `Showing`) */
	walkSpeed = SHOWN.walkSpeed;
	stays = SHOWN.stays;
	holds: ThingName | null = SHOWN.holds;
	body = SHOWN.body;
	private readonly further: Choice;
	private readonly who: Pick<Showing, 'sex' | 'years'>;
	private play: MotionPlay;
	private readonly thing = new THREE.Group();
	private readonly material = new THREE.MeshStandardNodeMaterial( { color: 0x8a6a48, roughness: 0.8, side: THREE.DoubleSide } );

	constructor( root: THREE.Group, figure: Villager, further: Choice, who: Pick<Showing, 'sex' | 'years'> ) {

		this.root = root;
		this.figure = figure;
		this.further = further;
		this.who = who;
		this.play = this.playOf( SHOWN.way );
		root.add( figure.group );
		this.thing.name = 'load';
		root.parent?.add( this.thing );

	}

	/** The libraries' ways of moving. */
	get motions(): string[] {

		return waysOf( this.further );

	}

	private playOf( way: string ): MotionPlay {

		const { figure: { motions, rig }, further, who, walkSpeed, stays, holds, body } = this;
		return new MotionPlay( new Performer( shownBy( way, motions, further ), rig.body ), { way, holds, walkSpeed, stays, body, ...who } );

	}

	/** Set again, a motion starts over: the way to take a new walk speed, stay, body or thing. */
	set( way: string ): void {

		this.play = this.playOf( way );
		for ( const o of [ ...this.thing.children ] as THREE.Mesh[] ) {

			o.removeFromParent();
			o.geometry.dispose();

		}
		if ( this.play.load ) for ( const geometry of drawn( this.play.load ) ) {

			const mesh = new THREE.Mesh( geometry, this.material );
			mesh.castShadow = mesh.receiveShadow = true;
			this.thing.add( mesh );

		}

	}

	get length(): number {

		return this.play.length;

	}

	wrap( time: number ): number {

		const length = this.length;
		return ( ( time % length ) + length ) % length;

	}

	/** The way it moves in now, and the capture it follows. */
	get shows(): { way: string | null; take: string; frame: number; mirrored: boolean } {

		const { way, moment } = this.play.performer.shown;
		return { way, ...moment };

	}

	/** `time` is wrapped into the motion. */
	show( time: number ): void {

		const n = Math.max( Math.round( this.wrap( time ) / STEP ), 1 ), { root, play } = this;
		if ( n < play.steps ) play.steps = 0;
		while ( play.steps < n ) play.step();
		const { shown } = play.performer;
		this.figure.rig.pose( shown );
		root.position.set( shown.place.x, shown.height, shown.place.z );
		root.rotation.y = shown.place.turn;
		root.updateMatrixWorld( true );
		if ( ! play.load ) return;
		this.thing.position.fromArray( shown.at );
		this.thing.quaternion.fromArray( shown.turned );
		this.thing.updateMatrixWorld( true );

	}

}

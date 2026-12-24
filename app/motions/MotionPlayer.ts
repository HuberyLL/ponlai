// What the motion preview's islander does at a time: it stands, moves in the way shown, walks off and
// stands.
//
// The figure is asked as the game asks it (packages/motion Performer.ts), by a script of a few lines: a way
// that goes with walking is walked round a corner, one made on the spot is made at a place a few steps
// off, so its taking up and its leaving show too, and one that holds something in both hands, or on a
// shoulder, is shown with a box or a log, taken up at the start and put down at the end. Any thing of the
// general set (things.ts) may be chosen instead: the islander takes it up, does with it what a hand that holds
// something may do on the spot, and carries it off, each held as its shape and weight say. It is stepped at
// a fixed step from its start, so the pose at a time is the same whatever showed before it (a seek back
// starts it over). A time past the end wraps round. A way the game's own library does not show is
// shown by the further one (Motions.ts).
import * as THREE from 'three/webgpu';
import { Performer, holdOf, singly, type Choice, type Intent, type Load, type Place } from '../../packages/motion/index.ts';
import type { Villager } from '../../packages/island/index.ts';
import { THINGS, type ThingName } from './things.ts';

/** the frames a second the preview counts (the library's own) */
export const FRAME_RATE = 30;
/** the figures step at the display's rate */
const STEP = 1 / 60;
/** seconds standing first, and last; those in which a load is taken up first, and put down last */
const LEAD = 1, TAIL = 2, TAKES = 4, LETS = 5;
/** the game's walk (m/s) at its day of 1440 s (the game's sim/types.ts WALK_SPEED) */
export const GAME_WALK = 1.3;
/** where it is to be there, and at last */
const THERE_AT: Place = { x: 0, z: 2.5, turn: 0 }, OFF_AT: Place = { x: 3, z: 5.5, turn: Math.PI / 2 };
/** the corners of the walk there and of the walk off (m) */
const THERE_BY = [ [ 0, 0 ], [ 0, 2.5 ] ], OFF_BY = [ [ 0, 2.5 ], [ 0, 5.5 ], [ 3, 5.5 ] ];

/** what a way that holds something is shown with, by what holds it (packages/motion Library.ts `Holder`) */
const CARRIED: Readonly<Partial<Record<string, ThingName>>> = { hands: 'box', shoulder: 'log' };

export const frameOf = ( time: number ) => Math.floor( time * FRAME_RATE + 1e-6 );

/** The point `far` along a line of corners. */
function along( line: readonly ( readonly number[] )[], far: number, out: Float64Array ): void {

	let left = Math.max( far, 0 ), [ x, z ] = line[ 0 ];
	for ( const [ a, b ] of line.slice( 1 ) ) {

		const d = Math.hypot( a - x, b - z ), k = Math.min( left / d, 1 );
		x += ( a - x ) * k;
		z += ( b - z ) * k;
		left -= d * k;
		if ( k < 1 ) break;

	}
	out[ 0 ] = x;
	out[ 1 ] = z;

}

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

const waysOf = ( { library: { ways, runs } }: Choice ): string[] => ways.filter( ( _, i ) => runs[ i ].length > 0 );

export class MotionPlayer {

	readonly root: THREE.Group;
	readonly figure: Villager;
	walkSpeed = GAME_WALK;
	/** seconds it moves as asked at the place */
	stays = 10;
	/** what it is to hold (null: what the way it moves in is shown with, if it holds anything) */
	holds: ThingName | null = null;
	/** which body it is, from 1: each goes through a way's captures in its own order (Performer.ts `put`) */
	body = 1;
	private way = 'free';
	private readonly further: Choice;
	private performer: Performer;
	private stepped = 0;
	private load: Load | null = null;
	private readonly thing = new THREE.Group();
	private readonly material = new THREE.MeshStandardNodeMaterial( { color: 0x8a6a48, roughness: 0.8, side: THREE.DoubleSide } );
	private readonly at = new Float64Array( 2 );

	constructor( root: THREE.Group, figure: Villager, further: Choice ) {

		this.root = root;
		this.figure = figure;
		this.further = further;
		this.performer = new Performer( figure.motions, figure.rig.body );
		root.add( figure.group );
		this.thing.name = 'load';
		root.parent?.add( this.thing );

	}

	/** The libraries' ways of moving. */
	get motions(): string[] {

		return waysOf( this.further );

	}

	/** Set again, a motion starts over: the way to take a new walk speed, stay, body or thing. */
	set( way: string ): void {

		const { motions, rig } = this.figure;
		this.way = way;
		this.stepped = 0;
		this.performer = new Performer( waysOf( motions ).includes( way ) ? motions : this.further, rig.body );
		const { ways, holds } = this.performer.library, shown = CARRIED[ holds[ ways.indexOf( way ) ] ?? '' ], id = this.holds ?? shown;
		this.load = id ? { id, ...THINGS[ id ], ...( shown && { way } ) } : null;
		for ( const o of [ ...this.thing.children ] as THREE.Mesh[] ) {

			o.removeFromParent();
			o.geometry.dispose();

		}
		if ( this.load ) for ( const geometry of drawn( this.load ) ) {

			const mesh = new THREE.Mesh( geometry, this.material );
			mesh.castShadow = mesh.receiveShadow = true;
			this.thing.add( mesh );

		}

	}

	/** Whether what it holds is held while it moves so on the spot. */
	private get keeps(): boolean {

		const { load, performer: { library } } = this;
		return load !== null && library.keeps[ library.ways.indexOf( this.way ) ] && singly( holdOf( load, this.figure.rig.body.leg ) );

	}

	private get lead(): number {

		return LEAD + ( this.load ? TAKES : 0 );

	}

	private get there(): number {

		return this.lead + 2.5 / this.walkSpeed;

	}

	private get off(): number {

		return this.there + ( this.way === 'free' || this.load && ! this.keeps ? 1 : this.stays );

	}

	get length(): number {

		return this.off + 6 / this.walkSpeed + TAIL + ( this.load ? LETS : 0 );

	}

	wrap( time: number ): number {

		const length = this.length;
		return ( ( time % length ) + length ) % length;

	}

	/** The way it moves in now, and the capture it follows. */
	get shows(): { way: string | null; take: string; frame: number; mirrored: boolean } {

		return { way: this.performer.shows, ...this.performer.moment };

	}

	/** `time` is wrapped into the motion. */
	show( time: number ): void {

		const n = Math.max( Math.round( this.wrap( time ) / STEP ), 1 ), { performer, root } = this;
		if ( n < this.stepped || this.stepped === 0 ) {

			performer.put( { x: 0, z: 0, turn: 0 }, 'free', ( 0.35 + ( this.body - 1 ) * 0.618 ) % 1, null, () => 0 );
			this.stepped = 0;

		}
		const { load, lead, keeps } = this, place = ( s: number, out: Float64Array ) => s < this.off ? along( THERE_BY, ( s - lead ) * this.walkSpeed, out ) : along( OFF_BY, ( s - this.off ) * this.walkSpeed, out );
		// (a way that goes with walking is kept to the end, and a load carried until it is there)
		const travels = ! load && performer.library.travels[ performer.library.ways.indexOf( this.way ) ], there = this.off + 6 / this.walkSpeed + TAIL;
		while ( this.stepped < n ) {

			const s = this.stepped ++ * STEP;
			place( s, this.at );
			const intent: Intent = { way: ( ! load || keeps ) && s >= lead && ( travels || s < this.off ) ? this.way : 'free', by: 'free', load: s < there ? load : null, to: s < this.off ? THERE_AT : OFF_AT, where: ( ahead, out ) => place( s + ahead, out ) };
			performer.step( STEP, intent, () => 0 );

		}
		this.figure.rig.pose( performer );
		root.position.set( performer.place.x, performer.height, performer.place.z );
		root.rotation.y = performer.place.turn;
		root.updateMatrixWorld( true );
		if ( ! this.load ) return;
		const { at, turned } = performer.hands;
		this.thing.position.fromArray( at );
		this.thing.quaternion.fromArray( turned );
		this.thing.updateMatrixWorld( true );

	}

}

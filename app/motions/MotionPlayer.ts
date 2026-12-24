// What the motion preview's islander does at a time: it stands, moves in the way shown, walks off and
// stands.
//
// The figure is asked as the game asks it (packages/motion Performer.ts), by a script of a few lines: a way
// that goes with walking is walked round a corner, one made on the spot is made at a place a few steps
// off, so its taking up and its leaving show too, and one that holds something in both hands, or on a
// shoulder, is shown with a plain load, taken up at the start and put down at the end. It is stepped at
// a fixed step from its start, so the pose at a time is the same whatever showed before it (a seek back
// starts it over). A time past the end wraps round. A way the game's own library does not show is
// shown by the further one (Motions.ts).
import * as THREE from 'three/webgpu';
import { Performer, type Choice, type Intent, type Load, type Place } from '../../packages/motion/index.ts';
import type { Villager } from '../../packages/island/index.ts';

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

/** what is carried by how it is held (m, half its size; packages/motion Library.ts `Hold`) */
const CARRIED: Readonly<Partial<Record<string, Load[ 'half' ]>>> = { hands: [ 0.19, 0.13, 0.15 ], shoulder: [ 0.09, 0.09, 0.65 ] };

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

const waysOf = ( { library: { ways, runs } }: Choice ): string[] => ways.filter( ( _, i ) => runs[ i ].length > 0 );

export class MotionPlayer {

	readonly root: THREE.Group;
	readonly figure: Villager;
	walkSpeed = GAME_WALK;
	/** seconds it moves as asked at the place */
	stays = 10;
	/** which body it is, from 1: each goes through a way's captures in its own order (Performer.ts `put`) */
	body = 1;
	private way = 'free';
	private readonly further: Choice;
	private performer: Performer;
	private stepped = 0;
	private load: Load | null = null;
	private readonly thing = new THREE.Mesh( new THREE.BoxGeometry( 2, 2, 2 ), new THREE.MeshStandardNodeMaterial( { color: 0x8a6a48, roughness: 0.8 } ) );
	private readonly at = new Float64Array( 2 );

	constructor( root: THREE.Group, figure: Villager, further: Choice ) {

		this.root = root;
		this.figure = figure;
		this.further = further;
		this.performer = new Performer( figure.motions, figure.rig.body );
		root.add( figure.group );
		this.thing.name = 'load';
		this.thing.castShadow = this.thing.receiveShadow = true;
		this.thing.visible = false;
		root.parent?.add( this.thing );

	}

	/** The libraries' ways of moving. */
	get motions(): string[] {

		return waysOf( this.further );

	}

	/** Set again, a motion starts over: the way to take a new walk speed, stay or body. */
	set( way: string ): void {

		const { motions, rig } = this.figure;
		this.way = way;
		this.stepped = 0;
		this.performer = new Performer( waysOf( motions ).includes( way ) ? motions : this.further, rig.body );
		const { ways, holds } = this.performer.library, half = CARRIED[ holds[ ways.indexOf( way ) ] ?? '' ];
		this.load = half ? { id: 'load', way, half } : null;
		this.thing.visible = this.load !== null;
		if ( half ) this.thing.scale.set( ...half );

	}

	private get lead(): number {

		return LEAD + ( this.load ? TAKES : 0 );

	}

	private get there(): number {

		return this.lead + 2.5 / this.walkSpeed;

	}

	private get off(): number {

		return this.there + ( this.way === 'free' || this.load ? 1 : this.stays );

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
		const { load, lead } = this, place = ( s: number, out: Float64Array ) => s < this.off ? along( THERE_BY, ( s - lead ) * this.walkSpeed, out ) : along( OFF_BY, ( s - this.off ) * this.walkSpeed, out );
		// (a way that goes with walking is kept to the end, and a load carried until it is there)
		const travels = ! load && performer.library.travels[ performer.library.ways.indexOf( this.way ) ], there = this.off + 6 / this.walkSpeed + TAIL;
		while ( this.stepped < n ) {

			const s = this.stepped ++ * STEP;
			place( s, this.at );
			const intent: Intent = { way: ! load && s >= lead && ( travels || s < this.off ) ? this.way : 'free', by: 'free', load: s < there ? load : null, to: s < this.off ? THERE_AT : OFF_AT, where: ( ahead, out ) => place( s + ahead, out ) };
			performer.step( STEP, intent, () => 0 );

		}
		this.figure.rig.pose( performer );
		root.position.set( performer.place.x, performer.height, performer.place.z );
		root.rotation.y = performer.place.turn;
		root.updateMatrixWorld( true );
		if ( ! this.load ) return;
		const { at, turn, tip } = performer.hands;
		this.thing.position.set( at[ 0 ], at[ 1 ], at[ 2 ] );
		this.thing.rotation.set( - tip, turn, 0, 'YXZ' );
		this.thing.updateMatrixWorld( true );

	}

}

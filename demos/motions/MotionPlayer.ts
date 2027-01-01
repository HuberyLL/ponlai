// Draws what the motion preview's figure does at a time (MotionPlay.ts), and what it holds.
//
// A seek back starts the play over; a time past the end wraps round.
import * as THREE from 'three/webgpu';
import { Performer, type MotionChoice, type Load } from '../../packages/motion/index.ts';
import type { FigureBody } from '../../packages/figure/index.ts';
import type { Kit } from '../../packages/render/detail/index.ts';
import { Shapes, type OpenWorld } from '../../packages/world/index.ts';
import type { Folk } from '../stage/Folk.ts';
import { joined, shapeOf } from '../stage/seen.ts';
import { TogetherPlay, actsOf } from './TogetherPlay.ts';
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

/** what a thing two do together is called among the motions; and what goes from hand to hand in it: a ball (m) */
const TWO = 'two ', BALL = 0.055;

/** Something two do together, up to its end. */
class Two {

	readonly performer: Performer;
	readonly load = null;
	readonly length: number;
	readonly other: Performer;
	/** where what goes from hand to hand is, if anything does */
	readonly at = new Float64Array( 3 );
	passes = false;
	private play: TogetherPlay;
	private readonly begin: () => TogetherPlay;

	constructor( begin: () => TogetherPlay, length = 0 ) {

		// (how long it is shows once it has been played)
		if ( ! length ) for ( const once = begin(); ! once.over; length = once.steps * STEP ) once.step();
		this.length = length;
		this.begin = begin;
		this.play = begin();
		[ this.performer, this.other ] = this.play.performers;

	}

	get steps(): number {

		return this.play.steps;

	}

	/** (only back to its start) */
	again(): Two {

		return new Two( this.begin, this.length );

	}

	step(): void {

		this.play.step();
		this.passes = this.play.together.thing( BALL, () => 0, this.at );

	}

}

/** what a thing is made of (linear) */
const WOOD = [ 0.254, 0.144, 0.065 ] as const;

export class MotionPlayer {

	readonly root: THREE.Group;
	readonly figure: FigureBody;
	/** what is to be shown (MotionPlay.ts `Showing`) */
	walkSpeed = SHOWN.walkSpeed;
	stays = SHOWN.stays;
	holds: ThingName | null = SHOWN.holds;
	body = SHOWN.body;
	walking = SHOWN.walking;
	shapes = SHOWN.shapes;
	private readonly further: MotionChoice;
	private readonly who: Pick<Showing, 'sex' | 'years'>;
	private readonly people: Folk;
	private play: MotionPlay | Two;
	private readonly partner: { root: THREE.Group; figure: FigureBody; further: MotionChoice };
	private readonly thing = new THREE.Group();
	/** what is drawn of it */
	private seen: Shapes | null = null;

	/** `people`: who is shown, and who does with them what two do together, loaded with the further ways. */
	constructor( root: THREE.Group, people: Folk, private readonly kit: Kit, private readonly world: OpenWorld ) {

		const [ figure, partner ] = people.figures;
		this.root = root;
		this.people = people;
		this.figure = figure;
		this.further = figure.further!;
		this.who = { sex: figure.sex, years: figure.age };
		this.partner = { root: new THREE.Group(), figure: partner, further: partner.further! };
		this.partner.root.name = 'partner';
		this.partner.root.add( partner.group );
		root.parent?.add( this.partner.root );
		this.play = this.playOf( SHOWN.way );
		root.add( figure.group );
		this.thing.name = 'load';
		root.parent?.add( this.thing );

	}

	/** The libraries' ways of moving. */
	get motions(): string[] {

		return [ ...waysOf( this.further ), ...actsOf( this.further.library ).map( ( act ) => TWO + act ) ];

	}

	private playOf( way: string ): MotionPlay | Two {

		if ( way.startsWith( TWO ) ) {

			const { figure, further, partner, body } = this;
			return new Two( () => new TogetherPlay( [ new Performer( further, figure.rig.body ), new Performer( partner.further, partner.figure.rig.body ) ], way.slice( TWO.length ), ( body - 0.5 ) * 0.618 % 1 ) );

		}

		const { figure: { motions, rig }, further, who, walkSpeed, stays, holds, body, walking, shapes } = this;
		return new MotionPlay( new Performer( shownBy( way, motions, further ), rig.body ), { ...SHOWN, way, holds, walkSpeed, stays, body, walking, shapes, ...who } );

	}

	/** Set again, a motion starts over: the way to take a new walk speed, stay, body or thing. */
	set( way: string ): void {

		this.play = this.playOf( way );
		const { world, kit } = this, load = this.play instanceof Two ? null : this.play.load, shapes = this.play instanceof Two ? [ new THREE.SphereGeometry( BALL, 32, 20 ) ] : load ? drawn( load ) : [];
		if ( this.seen ) world.guests.splice( world.guests.indexOf( this.seen ), 1 );
		this.seen?.destroy();
		this.seen = shapes.length ? new Shapes( kit, [ { shape: joined( shapes.map( ( g ) => shapeOf( g ) ) ), colour: WOOD, rough: 0.8, casts: true } ], world.around ) : null;
		if ( this.seen ) world.guests.push( this.seen );

	}

	get length(): number {

		return this.play.length;

	}

	wrap( time: number ): number {

		const length = this.length;
		return ( ( time % length ) + length ) % length;

	}

	/** The way it moves in now, and the capture it follows. */
	get shows(): { way: string | null; above: string | null; take: string; frame: number; mirrored: boolean } {

		const { way, above, moment } = this.play.performer.shown;
		return { way, above, ...moment };

	}

	private again( play: Two, time: number ): void {

		this.play = play.again();
		this.show( time );

	}

	/** the middle of who is seen */
	middle( out: THREE.Vector3 ): THREE.Vector3 {

		this.root.getWorldPosition( out );
		return this.play instanceof Two ? out.lerp( this.partner.root.getWorldPosition( new THREE.Vector3() ), 0.5 ) : out;

	}

	/** whether two are seen */
	get two(): boolean {

		return this.play instanceof Two;

	}

	/** `time` is wrapped into the motion. */
	show( time: number ): void {

		const n = Math.max( Math.round( this.wrap( time ) / STEP ), 1 ), { root, play } = this;
		if ( n < play.steps ) {

			if ( play instanceof Two ) return this.again( play, time );
			play.steps = 0;

		}
		while ( play.steps < n ) play.step();
		const { shown } = play.performer, { partner, people } = this;
		pose( root, this.figure, shown );
		if ( play instanceof Two ) pose( partner.root, partner.figure, play.other.shown );
		people.see( partner.figure, play instanceof Two );
		people.show();
		if ( ! this.seen ) return;
		const [ thing ] = this.seen.shown;
		if ( play instanceof Two ) this.thing.position.fromArray( play.at ); else this.thing.position.fromArray( shown.at );
		if ( play instanceof Two ) this.thing.quaternion.identity(); else this.thing.quaternion.fromArray( shown.turned );
		this.thing.updateMatrixWorld( true );
		thing.matrix.set( this.thing.matrixWorld.elements );
		thing.whole = play instanceof Two && ! play.passes ? 0 : 1;

	}

}

function pose( root: THREE.Group, { rig }: FigureBody, shown: Performer[ 'shown' ] ): void {

	rig.pose( shown );
	root.position.set( shown.place.x, shown.height, shown.place.z );
	root.rotation.y = shown.place.turn;
	root.updateMatrixWorld( true );

}

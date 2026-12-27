// A shot at work: its subjects, what the hand has made of it, and the picture it asks for in each frame.
//
// It works out the picture alone. Which showing is on, the change from one to the next and what stands
// in the way belong to the camera (CameraSystem.ts).
//
// - The subject is followed at its own pace ( `Follower` ), the ground's height more softly than the way
//   over it.
// - The hand's part is kept beside the shot's own numbers, never mixed into them: a shot that is taken
//   up again looks as the player left it, and `home` drops their part.
// - Off the subject ( `ground` ), the view looks at a place over the ground, as high over it as the shot
//   looks at its subject.
// - A camera that stands ( `Shot.stands` ) has its place from the picture of a mark that does not move.
import { Follower, letGo } from './Ease.ts';
import { copyFraming, faceBoth, flown, framing, frameOf, depthOf, poseOf, turnTo, type Framing, type Pose } from './Framing.ts';
import type { HandStep } from './Hand.ts';
import { keyed, nearness, valueAt, type Along, type Key, type Shot } from './Shot.ts';
import { GROUND, floorAt, type World } from './Sight.ts';
import type { Subject, SubjectPose } from './Subject.ts';
import { RAD, clamp, set, vec, wrap, type Vec3 } from './Vec.ts';

// a person's height, for a shot of something that has none (m)
const PERSON = 1.7;
// the ground under a view is looked for from this high over where it was (m), so a view that goes over
// ground climbs its slopes and stays under a roof
const LOOK_FROM = 1.5;
// a subject that is this much faster than anything goes was put somewhere else (m/s)
const PLACED = 80;
// what the hand's way over the ground adds to the size of the view (m): close in, the land still passes
const LEAD = 5;
// a change of size is blended on the log of the size and this (m), so it can end in someone's eyes
const SMALL = 0.4;

// how softly the room before a face changes sides (s)
const ROOM = 0.8;

const smallLog = ( span: number ) => Math.log( span + SMALL );

/** The numbers of a framing that are blended, in a row. */
const rowOf = ( f: Readonly<Framing> ): number[] => [ f.anchor.x, f.anchor.y, f.anchor.z, f.yaw, f.pitch, f.roll, smallLog( f.span ), f.x, f.y, f.fov, f.focus, f.opening ];

/** What is left of the picture before, let go over `time` seconds. */
interface Leftover { off: number[]; pace: number[]; at: number; time: number; rise: number }

export class Showing {

	readonly shot: Shot;
	readonly subjects: readonly Subject[];
	readonly priority: number;
	/** seconds it has been on, and how many it stays (without end by default) */
	age = 0;
	readonly seconds: number;
	ended = false;
	/** the picture it asked for last, with what is left of the one before */
	readonly picture = framing();
	/** where it would stand without any softness: the point in the open the sight starts from */
	readonly aim = vec();
	/** its subject was put somewhere else in this frame */
	placed = false;

	// the hand's part: turns (radians), the size, and the place on the ground it was taken to
	private turned = 0;
	/** whether the heading it began with has been set */
	private aimed = false;
	private tilted = 0;
	private size: number;
	private ground: Vec3 | null = null;

	private fresh = 2;
	private readonly x = new Follower();
	private readonly y = new Follower();
	private readonly z = new Follower();
	private readonly besideX = new Follower();
	private readonly besideY = new Follower();
	private readonly besideZ = new Follower();
	private readonly facing = new Follower();
	// how far the subject faces to the right of the frame (the sine), and the mark a standing camera was set up for
	private readonly side = new Follower();
	private mark: Vec3 | null = null;
	private readonly last = vec();
	private left: Leftover | null = null;
	private readonly world: World;
	private readonly camera: Pose = { position: vec(), quaternion: { x: 0, y: 0, z: 0, w: 1 } };
	private sided = false;

	constructor( world: World, shot: Shot, subjects: readonly Subject[], { priority = 0, seconds = Infinity }: { priority?: number; seconds?: number } = {} ) {

		this.world = world;
		this.shot = shot;
		this.subjects = subjects;
		this.priority = priority;
		this.seconds = seconds;
		this.size = shot.size;

	}

	/** The view's heading and size are the player's, so a shot they may turn takes them over. */
	takeHand( from: Showing ): void {

		const { hand, yaw = 0 } = this.shot;
		if ( ! hand?.turn || ! from.shot.hand?.turn ) return;
		this.turned = from.picture.yaw - yaw * RAD;
		this.aimed = true;

	}

	/** It is taken up again: what it followed has moved on. */
	resume(): void {

		this.fresh = 2;
		this.mark = null;
		this.left = null;

	}

	/** Whether something is left in it of the picture before. */
	get arriving(): boolean { return this.left !== null; }

	get offSubject(): boolean { return this.ground !== null; }

	/** Drops the hand's part. */
	home(): void {

		this.tilted = 0;
		this.aimed = false;
		this.size = this.shot.size;
		this.ground = null;
		this.fresh = 2;

	}

	/** Takes over from a picture that stood `off` this one's and drew away from it at `pace`: the
	 * difference goes in `time` seconds. A long way over the land is taken from farther off. */
	letGoOf( from: Readonly<Framing>, pace: readonly number[], time: number ): void {

		const a = rowOf( from ), b = rowOf( this.picture ), off = a.map( ( v, i ) => v - b[ i ] );
		off[ 3 ] = wrap( off[ 3 ] );
		off[ 5 ] = wrap( off[ 5 ] );
		const way = Math.hypot( off[ 0 ], off[ 1 ], off[ 2 ] ), wide = Math.max( from.span, this.picture.span, 1 );
		this.left = { off, pace: [ ...pace ], at: 0, time: time * clamp( 1 + 0.35 * Math.log1p( way / wide ), 1, 2.5 ), rise: Math.max( Math.log( way / ( 2 * wide ) ), 0 ) };

	}

	/** The picture it asks for `dt` seconds after the last, into `picture`. */
	step( dt: number, hand: HandStep | null, aspect: number ): Framing {

		const { shot, picture: f } = this, { hand: may } = shot;
		this.age += dt;
		if ( shot.way ) {

			flown( f, shot.way.at( this.age ) );
			set( this.aim, f.anchor.x, f.anchor.y, f.anchor.z );
			this.blend( dt );
			return f;

		}
		const { stands } = shot, subject = this.subjects[ shot.of ?? 0 ]();
		// (whom the camera is set up for)
		const stood = stands ? this.subjects[ stands.of ?? shot.of ?? 0 ]() : subject;

		if ( may?.turn === 'behind' && ! this.aimed ) this.turned = subject.facing + Math.PI - ( shot.yaw ?? 0 ) * RAD;
		this.aimed = true;
		// the hand
		if ( hand ) {

			if ( may?.turn ) this.turned += hand.yaw;
			if ( may?.zoom && hand.zoom !== 0 ) this.size = clamp( this.size * Math.exp( hand.zoom ), may.zoom[ 0 ], may.zoom[ 1 ] );

		}
		const near = nearness( shot, this.size ), number = ( name: 'pitch' | 'x' | 'y' | 'fov' ): number => this.key( name, valueAt( shot[ name ] as Along | undefined, near ) );
		if ( may?.tilt ) {

			// (going out gives back what the farther view does not allow)
			const base = number( 'pitch' );
			this.tilted = clamp( this.tilted + ( hand?.pitch ?? 0 ), Math.max( - valueAt( may.tilt.up, near ), - 89 - base ) * RAD, Math.min( valueAt( may.tilt.down, near ), 89 - base ) * RAD );

		}

		// where it looks: the subject, or the ground the hand took it to
		const { over } = this, ahead = shot.ahead ?? 0;
		if ( hand && may?.pan && ( hand.pan.x !== 0 || hand.pan.y !== 0 ) ) {

			const reach = this.spanOf( subject, aspect ) + LEAD, s = Math.sin( f.yaw ), c = Math.cos( f.yaw );
			this.move( ( hand.pan.x * c - hand.pan.y * s ) * reach, ( - hand.pan.x * s - hand.pan.y * c ) * reach );

		}
		const { aim, ground } = this;
		if ( ground ) {

			ground.y = floorAt( this.world, ground.x, ground.y + LOOK_FROM, ground.z, GROUND );
			set( aim, ground.x, ground.y + over, ground.z );

		} else set( aim, subject.x + Math.sin( subject.facing ) * ahead, subject.y + over, subject.z + Math.cos( subject.facing ) * ahead );
		this.follow( dt, subject, stood, ground !== null );

		// the shot's numbers
		if ( stands ) {

			const high = this.key( 'point', shot.point ) * ( stood.height || PERSON );
			this.mark ??= { x: stood.x + Math.sin( stood.facing ) * ahead, y: stood.y, z: stood.z + Math.cos( stood.facing ) * ahead };
			set( f.anchor, this.mark.x, this.mark.y + high, this.mark.z );

		} else set( f.anchor, this.x.at, this.y.at, this.z.at );
		f.fov = number( 'fov' ) * RAD;
		f.x = number( 'x' );
		f.y = number( 'y' );
		f.roll = this.key( 'roll', shot.roll ?? 0 ) * RAD;
		f.pitch = number( 'pitch' ) * RAD + this.tilted;
		f.yaw = this.key( 'yaw', shot.yaw ?? 0 ) * RAD + this.turned + ( shot.from === 'facing' ? this.facing.at + Math.PI : 0 );
		f.span = this.spanOf( stood, aspect );
		if ( shot.room ) {

			const right = Math.sin( subject.facing - f.yaw );
			if ( this.sided ) this.side.step( right, ROOM, dt ); else this.side.start( right );
			this.sided = true;
			f.x -= shot.room * this.side.at;

		}
		if ( shot.beside ) faceBoth( f, this.besidePoint, shot.beside.x, shot.beside.y, aspect, ( shot.beside.pitch ?? [ - 30, 40 ] ).map( ( a ) => a * RAD ) as [ number, number ] );
		if ( stands ) {

			const { position } = poseOf( f, aspect, this.camera );
			// (the point the sight starts from is then what the picture is built on)
			if ( stands.turns ) {

				set( f.anchor, this.x.at, this.y.at, this.z.at );
				turnTo( f, position, aspect );

			} else set( aim, f.anchor.x, f.anchor.y, f.anchor.z );

		}
		f.focus = this.sharp( aspect );
		f.opening = this.key( 'opening', shot.opening ?? 0 );

		this.blend( dt );
		return f;

	}

	/** Takes the view over the ground by ( x, z ) metres, off its subject if it was on one. */
	move( x: number, z: number ): void {

		this.ground ??= { x: this.x.at, y: this.y.at - this.over, z: this.z.at };
		this.ground.x += x;
		this.ground.z += z;

	}

	/** How high over the ground it looks (m). */
	get over(): number { return this.key( 'point', this.shot.point ) * ( this.subjects[ this.shot.of ?? 0 ]().height || PERSON ); }

	private key( name: Exclude<keyof Key, 'at'>, none: number ): number { return keyed( this.shot.keys, name, this.age, none, this.shot.steady ); }

	private get besidePoint(): Vec3 { return { x: this.besideX.at, y: this.besideY.at, z: this.besideZ.at }; }

	private spanOf( subject: Readonly<SubjectPose>, aspect: number ): number {

		const { shot } = this, size = this.key( 'size', this.size );
		return shot.unit === 'metres' ? size : size * Math.max( subject.height || PERSON, ( subject.width ?? 0 ) / aspect );

	}

	private follow( dt: number, subject: Readonly<SubjectPose>, stood: Readonly<SubjectPose>, held: boolean ): void {

		const { shot, aim, last } = this, { along: time = 0.25, rise = 0.35, turn } = shot.follow ?? {}, second = shot.beside ? this.subjects[ shot.beside.of ]() : null;
		const secondUp = second ? second.y + shot.beside!.point * second.height : 0;
		this.placed = this.fresh === 0 && dt > 0 && ! held && Math.hypot( aim.x - last.x, aim.y - last.y, aim.z - last.z ) > Math.max( PLACED * dt, 2 );
		if ( this.placed ) this.fresh = 2;
		if ( this.fresh > 0 ) {

			// (in its second frame the subject's pace is known, and it goes along with it from there)
			const pace = ( to: number, from: number ) => this.fresh === 1 && dt > 0 ? ( to - from ) / dt : 0;
			this.x.start( aim.x, pace( aim.x, last.x ) );
			this.y.start( aim.y, pace( aim.y, last.y ) );
			this.z.start( aim.z, pace( aim.z, last.z ) );
			if ( second ) {

				this.besideX.start( second.x, pace( second.x, this.besideX.at ) );
				this.besideY.start( secondUp, pace( secondUp, this.besideY.at ) );
				this.besideZ.start( second.z, pace( second.z, this.besideZ.at ) );

			}
			if ( this.fresh === 2 ) this.facing.start( stood.facing );
			this.fresh --;

		} else {

			// (the ground under a hand goes with it, to the metre)
			this.x.step( aim.x, held ? 0 : time, dt );
			this.z.step( aim.z, held ? 0 : time, dt );
			this.y.step( aim.y, rise, dt );
			if ( second ) {

				this.besideX.step( second.x, time, dt );
				this.besideY.step( secondUp, rise, dt );
				this.besideZ.step( second.z, time, dt );

			}
			if ( turn !== undefined ) this.facing.step( this.facing.at + wrap( subject.facing - this.facing.at ), turn, dt );

		}
		set( last, aim.x, aim.y, aim.z );

	}

	// One over the distance to what is sharp. A camera in someone's eyes has no subject to be sharp: 0,
	// the far distance.
	private sharp( aspect: number ): number {

		const { shot, picture: f } = this, share = this.key( 'focus', shot.focus ?? 0 ), eye = poseOf( f, aspect, this.camera ).position;
		// (someone who walks through the picture of a camera that stands is kept sharp)
		const first = shot.stands && ! shot.stands.turns ? Math.max( frameOf( { x: this.x.at, y: this.y.at, z: this.z.at }, f, eye, aspect ).depth, 0.2 ) : depthOf( f );
		if ( first < 0.2 ) return 0;
		if ( share === 0 || ! shot.beside ) return 1 / first;
		const second = frameOf( this.besidePoint, f, eye, aspect ).depth;
		return ( 1 - share ) / first + share / Math.max( second, 0.2 );

	}

	private blend( dt: number ): void {

		const { left, picture: f } = this;
		if ( ! left ) return;
		left.at += dt;
		if ( left.at >= left.time ) {

			this.left = null;
			return;

		}
		const [ x, y, z, yaw, pitch, roll, size, fx, fy, fov, focus, opening ] = left.off.map( ( v, i ) => letGo( v, left.pace[ i ], left.at, left.time ) ), s = left.at / left.time;
		set( f.anchor, f.anchor.x + x, f.anchor.y + y, f.anchor.z + z );
		f.yaw += yaw;
		f.pitch = clamp( f.pitch + pitch, - 89 * RAD, 89 * RAD );
		f.roll += roll;
		// (a camera on its way into someone's eyes may swing a little past them, where the size is under nothing)
		f.span = Math.exp( smallLog( f.span ) + size + left.rise * ( 4 * s * ( 1 - s ) ) ** 3 ) - SMALL;
		f.x += fx;
		f.y += fy;
		f.fov += fov;
		f.focus = Math.max( f.focus + focus, 0 );
		f.opening = Math.max( f.opening + opening, 0 );

	}

}

/** How fast a picture changed from one frame to the next, number by number. */
export function paceOf( from: Readonly<Framing>, to: Readonly<Framing>, dt: number ): number[] {

	const a = rowOf( from ), b = rowOf( to );
	return b.map( ( v, i ) => ( i === 3 || i === 5 ? wrap( v - a[ i ] ) : v - a[ i ] ) / dt );

}

export const sameFraming = ( f: Readonly<Framing> ): Framing => copyFraming( framing(), f );

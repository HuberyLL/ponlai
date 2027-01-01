// The camera: which shot is on, how one passes to the next, and where the camera stands so that nothing
// is in its way.
//
// `play` sets the view that is always there, `show` puts another over it for a while, and `step` gives
// the camera for the next frame. In each step, in this order:
//
//   1. the showing with the highest priority is on, the latest among equals;
//   2. it works out its picture, with the subject where it now is and the hand's part (Showing.ts);
//   3. where another showing has come on, the difference between the two pictures is let go over the
//      shot's `arrive` seconds, or at once: where it asks for a cut, and where something solid stands
//      between the two, so no view ever slides through a wall. A whip changes pictures in the middle of
//      its blur;
//   4. the camera gives way to what is solid (Sight.ts): it looks from higher up, or comes closer along
//      the line to its subject, which stays where it was in the frame. This comes last, so nothing the
//      shots, the hand or a change do can put the camera into a wall;
//   5. what only turns it where it stands: the throw of a whip, and the unrest of a hand-held camera and of
//      blows (Sway.ts).
//
// Giving way looks ahead: the picture is worked out for the next half second as it now moves, and the
// camera starts early enough to be out of the way at an even pace. What it has no warning of it obeys at
// once. Going back out is slow, so a row of posts does not pump the view.
//
// The time it is stepped by is the display's, not the scene's: a view turns while the game is paused.
import { Follower, smooth } from './Ease.ts';
import { copyFraming, depthOf, frameOf, framing, poseOf, rayOf, type Framing, type Pose } from './Framing.ts';
import type { Hand, HandStep, Spot } from './Hand.ts';
import type { Shot } from './Shot.ts';
import { BUILT, GROUND, LEAVES, THIN, drawBack, meet, sweep, type World } from './Sight.ts';
import { Showing, paceOf, sameFraming } from './Showing.ts';
import type { Subject } from './Subject.ts';
import { Sway } from './Sway.ts';
import { RAD, apart, between, clamp, vec, wrap, type Quat, type Vec3 } from './Vec.ts';

/** The camera for a frame. */
export interface View {
	position: Vec3;
	quaternion: Quat;
	/** vertical, in degrees */
	fov: number;
	/** the distance along the view of what is sharp (m), or null where the shot has no subject before it */
	focus: number | null;
	/** how wide the lens is open (the diameter, m); 0 and all of the picture is sharp */
	opening: number;
	/** the picture has nothing to do with the last frame's: histories start over */
	cut: boolean;
	/** which way it looked a frame ago, from where it now stands, while it is thrown round: what its motion
	 * blur is made of, across the change of pictures too; else null, and the last frame says it */
	was: Quat | null;
	/** the point it looks at, and which kinds of solids it sees through on the way there */
	anchor: Vec3;
	through: number;
	/** its heading (radians): what "ahead" means to whoever is steered by it */
	yaw: number;
}

export interface ShowOptions { priority?: number; seconds?: number }

// the camera's own room (m): what its ball keeps from a wall; and what the point it looks at keeps
const ROOM = 0.25, POINT = 0.1;
// how long before a wall the camera gives way (s), looked at in so many steps, and the share of its way it
// goes in a second then
const WARNING = 0.7, LOOKS = 10, PACE = 1.3;
// what a hand turns is taken to die away in about this long, while someone who walks walks on (s)
const HASTE = 0.25;
// how softly it gives way and goes back out (s)
const IN = 0.07, OUT = 0.9;
// how long it may take to come out from behind what it saw through until now (s)
const GRACE = 0.5;
// how high a view that gives way upward may look from (degrees), and the steps it looks for that in
const STEEPEST = 82, STEPS = 7;
// how fast the ground passes under a pointer that moves toward the horizon, at most: view distances a
// radian of its ray
const HORIZON_PACE = 4;
const LASTING = GROUND | BUILT | LEAVES;
// a whip goes at least this far round (radians)
const THROW = 1.2;

const through = ( showing: Showing ): number => showing.shot.blocked?.through ?? 0;

export class CameraSystem {

	/** the frame's width over its height */
	aspect = 16 / 9;
	readonly view: View = { position: vec(), quaternion: { x: 0, y: 0, z: 0, w: 1 }, fov: 40, focus: null, opening: 0, cut: true, was: null, anchor: vec(), through: 0, yaw: 0 };

	private readonly world: World;
	private readonly hand: Hand | null;
	private readonly showings: Showing[] = [];
	private current: Showing | null = null;
	// the showing that comes on, and both pictures as they were a frame ago
	private next: { showing: Showing; was: Framing | null; from: Framing | null; thrown?: boolean } | null = null;
	// the throw of a whip: how far round it goes (radians), how long it has gone, and whether the picture is
	// still the one it leaves
	private thrown: { yaw: number; pitch: number; at: number; time: number; out: boolean } | null = null;
	private readonly sway = new Sway();
	// how much of its way out the camera has, how much higher it looks from, and how the picture moves
	private readonly out = new Follower();
	private readonly raised = new Follower();
	private readonly before = framing();
	private readonly drift = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, size: 0 };
	private held: Vec3 | null = null;
	private cutting = true;
	// what the shot before saw through, while the camera is still behind it; and how long the camera has yet to
	// come out of the way of what it now sees for the first time (s)
	private lingering = 0;
	private grace = 0;

	constructor( world: World, hand: Hand | null = null ) {

		this.world = world;
		this.hand = hand;
		this.out.start( 1 );

	}

	/** The view that is there when nothing is shown over it. */
	play( shot: Shot, ...subjects: Subject[] ): Showing {

		for ( const s of this.showings ) if ( s.priority === - Infinity ) s.ended = true;
		return this.add( new Showing( this.world, shot, subjects, { priority: - Infinity } ) );

	}

	/** Puts a shot over the others until `end` or for `seconds`. */
	show( shot: Shot, subjects: readonly Subject[], options: ShowOptions = {} ): Showing {

		return this.add( new Showing( this.world, shot, subjects, { priority: 0, ...options } ) );

	}

	end( showing: Showing ): void { showing.ended = true; }

	/** The shot that is on. */
	get showing(): Showing | null { return this.next?.showing ?? this.current; }

	/** Drops what the hand made of the view: back to its subject. */
	home(): void {

		const s = this.current;
		if ( ! s || this.next ) return;
		const from = sameFraming( s.picture );
		// (a key let go a moment ago would take it off again)
		this.hand?.rest();
		s.home();
		s.step( 0, null, this.aspect );
		s.letGoOf( from, paceOf( from, from, 1 ), 0.8 );

	}

	/** A blow, as a share of the frame's height. */
	shake( strength: number ): void { this.sway.shake( strength ); }

	/** The next frame has nothing to do with the last one. */
	cut(): void { this.cutting = true; }

	step( dt: number ): View {

		const hand = this.hand?.take( dt ) ?? null, { view } = this;
		view.cut = this.cutting;
		this.cutting = false;
		const { thrown } = this;
		if ( thrown ) {

			thrown.at += dt;
			if ( thrown.at >= thrown.time && ! thrown.out ) this.thrown = null;

		}
		this.choose();
		const on = this.current;
		if ( ! on ) return view;
		const f = this.picture( on, dt, hand );
		const now = this.current!;
		if ( hand && now.shot.hand?.pan ) this.holdGround( now, f, hand );
		this.clear( now, f, dt );
		this.lay( now, f, dt );
		return view;

	}

	private add( showing: Showing ): Showing {

		this.showings.push( showing );
		return showing;

	}

	private choose(): void {

		const { showings } = this;
		for ( let i = showings.length - 1; i >= 0; i -- ) if ( showings[ i ].ended || showings[ i ].age >= showings[ i ].seconds ) showings.splice( i, 1 );
		const top = showings.reduce<Showing | null>( ( best, s ) => ! best || s.priority >= best.priority ? s : best, null );
		if ( ! top || top === ( this.next?.showing ?? this.current ) ) return;
		if ( top.age > 0 ) top.resume(); else if ( this.current ) top.takeHand( this.current );
		// (a throw that is called off comes back)
		if ( this.next?.thrown ) this.thrown = { ...this.turnedBy( this.thrown!.at, - 1 ), at: 0, time: 0.5, out: false };
		this.next = null;
		if ( top === this.current ) return;
		if ( this.current && top.shot.arrive !== 'cut' ) this.next = { showing: top, was: null, from: null };
		else {

			this.current = top;
			this.thrown = null;
			this.view.cut = true;

		}

	}

	// The picture of the showing that is on. Another that comes on is worked out beside it for a frame, so
	// both are known with the pace they move at, and takes over in the next. The hand moves both of them.
	private picture( on: Showing, dt: number, hand: HandStep | null ): Framing {

		const { next, aspect, view } = this;
		const f = on.step( dt, hand, aspect );
		if ( on.placed ) view.cut = true;
		if ( ! next ) return f;
		const g = next.showing.step( dt, hand, aspect );
		if ( ! next.was || ! next.from || dt <= 0 ) {

			next.was = sameFraming( g );
			next.from = sameFraming( f );
			return f;

		}
		const arrive = next.showing.shot.arrive, there = next.showing;
		if ( typeof arrive === 'object' ) return this.whip( next, f, g, arrive.whip );
		this.lingering = ( this.lingering | through( on ) ) & ~ through( there );
		this.current = there;
		this.next = null;
		if ( sweep( this.world, f.anchor, g.anchor, ROOM, ( GROUND | BUILT ) & ~ through( there ) ) < 1 ) {

			view.cut = true;
			return g;

		}
		const a = paceOf( next.from, f, dt ), b = paceOf( next.was, g, dt );
		there.letGoOf( f, a.map( ( v, i ) => v - b[ i ] ), typeof arrive === 'number' ? arrive : 0.8 );
		return there.step( 0, null, aspect );

	}

	// The first half of a whip is the view before, thrown round on the spot; the second is the new one coming
	// out of the same throw: at the change both look the same way.
	private whip( next: NonNullable<CameraSystem[ 'next' ]>, f: Framing, g: Framing, time: number ): Framing {

		const { thrown } = this;
		if ( ! next.thrown ) {

			// (one that is not over yet ends first)
			if ( thrown ) return f;
			const way = wrap( g.yaw - f.yaw );
			this.thrown = { yaw: Math.sign( way || 1 ) * Math.max( Math.abs( way ), THROW ), pitch: g.pitch - f.pitch, at: 0, time, out: true };
			next.thrown = true;
			return f;

		}
		if ( thrown!.at < time / 2 ) return f;
		thrown!.out = false;
		this.current = next.showing;
		this.next = null;
		this.view.cut = true;
		return g;

	}

	// How far the throw has the camera turned after `at` seconds, times `k`.
	private turnedBy( at: number, k = 1 ): { yaw: number; pitch: number } {

		const { thrown } = this, share = thrown ? k * ( smooth( Math.max( at, 0 ) / thrown.time ) - ( thrown.out ? 0 : 1 ) ) : 0;
		return { yaw: share * ( thrown?.yaw ?? 0 ), pitch: share * ( thrown?.pitch ?? 0 ) };

	}

	// ---- the ground under the hand

	// A hold keeps the ground it took under the pointer, exactly, on every frame.
	private holdGround( now: Showing, f: Framing, { hold, pointer, zoom }: HandStep ): void {

		if ( ! hold ) this.held = null;
		if ( ! hold && ! ( now.offSubject && zoom < 0 && pointer ) ) return;
		const pose = this.stand( f, this.out.at, this.raised.at ), level = now.aim.y - now.over;
		if ( ! hold ) {

			// closing in draws what is under the pointer toward the middle
			const p = this.pointOn( pointer!, level, f, pose.position ), k = 1 - Math.exp( zoom ), way = Math.hypot( p.x - f.anchor.x, p.z - f.anchor.z ), most = Math.min( 1, 1.5 * depthOf( f ) / Math.max( way, 1e-6 ) );
			this.shift( now, f, ( p.x - f.anchor.x ) * k * most, ( p.z - f.anchor.z ) * k * most );
			return;

		}
		if ( ! this.held ) {

			const met = meet( this.world, pose.position, rayOf( hold.from.x, hold.from.y, f, this.aspect, vec() ), HORIZON_PACE * depthOf( f ), GROUND );
			const ray = rayOf( hold.from.x, hold.from.y, f, this.aspect, vec() );
			this.held = this.pointOn( hold.from, met === null ? level : pose.position.y + ray.y * met, f, pose.position );

		}
		const p = this.pointOn( hold.to, this.held.y, f, pose.position );
		this.shift( now, f, this.held.x - p.x, this.held.z - p.z );

	}

	private shift( now: Showing, f: Framing, x: number, z: number ): void {

		if ( x === 0 && z === 0 ) return;
		now.move( x, z );
		f.anchor.x += x;
		f.anchor.z += z;
		now.aim.x += x;
		now.aim.z += z;

	}

	// Where the pointer stands on the level `level`. Toward the horizon the ground under it runs away
	// without end, and over it there is none, so a hand's breadth there would throw the view across the
	// land: from where the ground would pass faster than HORIZON_PACE it goes on at that pace, over the
	// horizon and into the sky. The place moves smoothly with the pointer everywhere.
	private pointOn( { x, y }: Spot, level: number, f: Readonly<Framing>, position: Readonly<Vec3> ): Vec3 {

		const ray = rayOf( x, y, f, this.aspect, vec() ), distance = Math.max( depthOf( f ), 0.5 );
		const across = Math.hypot( ray.x, ray.z ), down = Math.atan2( - ray.y, across ), height = Math.max( position.y - level, 0.1 * distance ), pace = HORIZON_PACE * distance;
		// (a radian of the ray passes ( height² + reach² ) / height of the ground)
		const far = Math.sqrt( height * Math.max( pace - height, 0 ) ), edge = Math.atan2( height, far );
		const reach = down > edge ? height / Math.tan( down ) : far + ( edge - down ) * pace, k = across > 1e-6 ? reach / across : 0;
		return { x: position.x + ray.x * k, y: level, z: position.z + ray.z * k };

	}

	// ---- what stands in the way

	// what the camera gives way to
	// (a way that was worked out before is clear of all of it)
	private solids( now: Showing ): number { return now.shot.way ? 0 : LASTING & ~ through( now ) & ~ ( this.grace === 0 ? this.lingering : 0 ); }

	private readonly pose: Pose = { position: vec(), quaternion: { x: 0, y: 0, z: 0, w: 1 } };
	private readonly ahead = framing();

	// The camera for a picture, `share` of its way out from the anchor and looking from `raise` radians higher.
	private stand( f: Readonly<Framing>, share: number, raise: number ): Pose {

		const p = copyFraming( this.ahead, f );
		p.pitch += raise;
		poseOf( p, this.aspect, this.pose );
		if ( share < 1 ) between( this.pose.position, f.anchor, this.pose.position, share );
		return this.pose;

	}

	// The picture's point trails what it follows, round a corner through the wall: it stays on this side.
	private inTheOpen( f: Framing, aim: Readonly<Vec3>, solids: number ): void {

		const share = sweep( this.world, aim, f.anchor, POINT, solids );
		if ( share < 1 ) between( f.anchor, aim, f.anchor, share );

	}

	// Whoever comes down stands on the ground then, and goes no further: a view that thought them under it would shy from it.
	private lands( anchor: Vec3, aim: Vec3, over: number ): void {

		const feet = vec( aim.x, aim.y - over, aim.z );
		for ( let k = 0; k < 4; k ++ ) {

			const under = - this.world.distance( feet, GROUND );
			if ( under <= 0 ) return;
			feet.y += under;
			aim.y += under;
			anchor.y += under;

		}

	}

	// How much of that way is free.
	private free( f: Readonly<Framing>, raise: number, solids: number ): number {

		const { position } = this.stand( f, 1, raise ), most = sweep( this.world, f.anchor, position, ROOM, solids );
		// (a view that sees through houses stands in their posts too)
		return solids & BUILT ? drawBack( this.world, f.anchor, position, most, ROOM, THIN ) : most;

	}

	// The least it has to look from higher up to see all of its way, or null where no height helps.
	private raise( f: Readonly<Framing>, solids: number ): number | null {

		if ( this.free( f, 0, solids ) >= 1 ) return 0;
		const most = STEEPEST * RAD - f.pitch;
		for ( let low = 0, high = STEPS * RAD; low < most; low = high, high += STEPS * RAD ) {

			if ( this.free( f, Math.min( high, most ), solids ) < 1 ) continue;
			let a = low, b = Math.min( high, most );
			for ( let k = 0; k < 8; k ++ ) {

				const m = ( a + b ) / 2;
				if ( this.free( f, m, solids ) < 1 ) a = m; else b = m;

			}
			return b;

		}
		return null;

	}

	// Brings the picture's camera out of the way of what is solid: what is left of its way and how much
	// higher it looks from are followed softly toward what the next half second needs.
	private clear( now: Showing, f: Framing, dt: number ): void {

		const { cut } = this.view, { drift, before, out, raised } = this;
		// A view that saw through walls passes to one that does not: what it is still behind stays open until
		// it has arrived, and for as long as it then takes to come out of its way after all.
		if ( cut ) this.lingering = this.grace = 0;
		else if ( this.lingering && ! now.arriving ) {

			this.grace = this.grace === 0 ? GRACE : Math.max( this.grace - dt, 0 );
			if ( this.grace === 0 ) this.lingering = 0;

		}
		const solids = this.solids( now );
		// how the picture moves, a hand's jerks smoothed out
		if ( cut || dt <= 0 ) Object.assign( drift, { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, size: 0 } );
		else {

			const p = paceOf( before, f, dt ), k = 1 - Math.exp( - dt / 0.08 );
			drift.x += ( p[ 0 ] - drift.x ) * k;
			drift.y += ( p[ 1 ] - drift.y ) * k;
			drift.z += ( p[ 2 ] - drift.z ) * k;
			drift.yaw += ( p[ 3 ] - drift.yaw ) * k;
			drift.pitch += ( p[ 4 ] - drift.pitch ) * k;
			drift.size += ( p[ 6 ] - drift.size ) * k;

		}
		copyFraming( before, f );
		this.inTheOpen( f, now.aim, solids );
		const looks = Math.abs( drift.x ) + Math.abs( drift.y ) + Math.abs( drift.z ) + Math.abs( drift.yaw ) + Math.abs( drift.pitch ) + Math.abs( drift.size ) < 1e-3 ? 0 : LOOKS;
		const then = framing(), aim = vec(), later = ( i: number ): number => {

			const t = i / LOOKS * WARNING, turn = HASTE * ( 1 - Math.exp( - t / HASTE ) );
			copyFraming( then, f );
			then.anchor.x += drift.x * t;
			then.anchor.y += drift.y * t;
			then.anchor.z += drift.z * t;
			aim.x = now.aim.x + drift.x * t;
			aim.y = now.aim.y + drift.y * t;
			aim.z = now.aim.z + drift.z * t;
			if ( drift.y < 0 && solids & GROUND ) this.lands( then.anchor, aim, now.over );
			this.inTheOpen( then, aim, solids );
			then.yaw += clamp( drift.yaw, - 4, 4 ) * turn;
			then.pitch = clamp( then.pitch + drift.pitch * turn, - 89 * RAD, 89 * RAD );
			then.span *= Math.exp( clamp( drift.size, - 3, 3 ) * turn );
			return t;

		};

		// from higher up
		let raise = 0;
		if ( now.shot.blocked?.by === 'higher' ) {

			raise = this.raise( f, solids ) ?? 0;
			for ( let i = 1; i <= looks; i ++ ) {

				const t = later( i );
				raise = Math.max( raise, ( this.raise( then, solids ) ?? 0 ) - t * 1.2 );

			}

		}
		if ( cut ) raised.start( raise ); else raised.settle( raise, raise > raised.at ? 0.3 : OUT, dt );

		// closer: what is free now is the most there is
		const most = this.free( f, raised.at, solids );
		let share = most;
		for ( let i = 1; i <= looks; i ++ ) {

			const t = later( i );
			share = Math.min( share, this.free( then, raised.at, solids ) + PACE * t );

		}
		if ( cut ) out.start( share ); else out.settle( share, share < out.at ? IN : OUT, dt );
		if ( out.at > most && this.grace === 0 ) out.start( most, Math.min( out.pace, 0 ) );
		if ( out.at < 0 ) out.start( 0 );

	}

	private lay( now: Showing, f: Readonly<Framing>, dt: number ): void {

		const { view, out, raised, aspect } = this, { position, quaternion } = this.stand( f, out.at, raised.at );
		const pace = dt <= 0 || view.cut ? 0 : apart( view.position, position ) / dt;
		Object.assign( view.position, position );
		const unrest = this.sway.step( dt, now.shot.sway ?? 0, f.fov, pace ), { thrown } = this;
		// (it turns where it stands)
		const turned = ( { yaw, pitch }: { yaw: number; pitch: number } ): Quat => {

			const p = copyFraming( this.ahead, f );
			p.yaw += yaw + unrest[ 0 ];
			p.pitch = clamp( p.pitch + raised.at + pitch + unrest[ 1 ], - 89 * RAD, 89 * RAD );
			p.roll += unrest[ 2 ];
			return poseOf( p, aspect, this.pose ).quaternion;

		};
		const turn = this.turnedBy( thrown?.at ?? 0 );
		view.was = thrown && dt > 0 ? { ...turned( this.turnedBy( thrown.at - dt ) ) } : null;
		Object.assign( view.quaternion, thrown || unrest.some( ( v ) => v !== 0 ) ? turned( turn ) : quaternion );
		view.fov = f.fov / RAD;
		const near = depthOf( f );
		// (closer to the subject, all of the picture's depths come closer by as much)
		view.focus = f.focus <= 1e-4 ? null : Math.max( 1 / f.focus - near * ( 1 - out.at ), 0.1 );
		view.opening = f.opening;
		Object.assign( view.anchor, f.anchor );
		view.through = through( now ) | this.lingering | THIN;
		view.yaw = f.yaw + turn.yaw;

	}

	/** Where a point of the world stands in the frame that was made last, and its depth (m). */
	place( point: Readonly<Vec3> ): { x: number; y: number; depth: number } {

		const p = copyFraming( this.ahead, this.before );
		p.pitch += this.raised.at;
		return frameOf( point, p, this.view.position, this.aspect );

	}

	/** Whether the camera is so near a subject, `height` m tall and standing at `foot`, that it is inside
	 * it or sees only a piece of it: the page then leaves it out. */
	within( foot: Readonly<Vec3>, height: number, reach = 0.45 ): boolean {

		const { position } = this.view;
		return apart( position, { x: foot.x, y: clamp( position.y, foot.y, foot.y + height ), z: foot.z } ) < reach;

	}

}

import { motionOf, type Motion } from '../sim/registry.ts';
import type { ActionCall, ActionOutcome, Villager } from '../sim/types.ts';
import type { Clip } from '../../island/index.ts';
import { BLEND_MIN, fade, lagOf, type Blends } from './Blend.ts';

// Which of its clips an islander's figure shows each frame, and how much of each: its pose.
//
// A figure has few clips, shared by every islander and every job: a stand, a walk, a jog, one
// movement for each class of work (the rules' `Motion`: registry.ts), and the clips of two
// postures, sitting and lying, each a way down, a way of being there and a way up. They all play at
// once, each with a share of the pose, and the shares always sum to one, so the pose never cuts
// from one clip to another:
// - standing and moving share the pose by the speed the figure is drawn at (Gait.ts `walk`);
// - the moving share is the walk and the jog, mixed so that the stride they make together covers
//   the ground the figure covers: slower than the walk's own speed the walk plays slower, between
//   the two speeds the jog takes the share that makes up the difference, and beyond the jog's it
//   plays faster. Both clips are one stride cycle that starts on the same foot, so they run on one
//   phase (`phase`), which advances by the ground covered over the mixed stride's length: the feet
//   hold the ground at any speed, with neither clip sped up to a patter;
// - the movement of the work under way (`act`) comes in once the figure stands still, through a
//   spring, from its first frame, and goes out through it; the stride takes only the share it
//   leaves, so a figure walking off from its work stands up out of it first (Drawn.ts starts it
//   from rest). A movement played once (an instant action's gesture: its first GESTURE seconds,
//   dropped if asked for while the figure walks) holds the frame it ends on as it goes out; one that
//   stops being wanted holds the frame it had reached;
// - a posture (`sit`, `lie`) takes the pose from the stand once the figure stands still and no
//   movement shows: its way down (SitDown, LieDown) comes in through the same spring, from its
//   first frame, and plays once; its way of being there follows from the frame the way down ends
//   on (Sit, a loop; lying is the way down's last frame, held); when it is no longer wanted its way
//   up (StandUp, GetUp) plays from its first frame, and once it has ended goes out through the
//   spring. A way down that is no longer wanted before it ends plays backwards from where it got to,
//   back to its first frame. A posture is let go of only after it has been unwanted for GRACE
//   seconds, so a sitter waiting out one wait after another stays seated. Until its way up has
//   played, the figure stays where it sat or lay down (`holds`: Drawn.ts keeps its gait there), and
//   walks only once it stands: never sliding along the ground in a posture's clip.
// Every change of clip is a blend whose length fits how far apart its two poses are (Blend.ts
// `blendTime`, read from the figure's own clips by `Blends`), so no bone turns faster than people
// ordinarily turn it and near poses pass quickly: the springs take that blend's lag (Blend.ts
// `lagOf`), set as a share starts to come in or to go out (from the frame it shows then); inside a
// posture the clip that showed (`was`, held at the way down's last frame or playing on in its
// loop) gives its share to the next, which plays from its first frame, over the blend's length
// (Blend.ts `fade`). A blend inside a posture ends before the next begins: a way up waits for the
// way down's blend into sitting, and the posture ends only once the blend into its way up has.
// Nothing depends on the clips' frames meeting: a clip may end tens of degrees from where the next
// begins.
// The movement is the class the rules give the islander's action (`read`): the option under way,
// or an instant action just done (an option done at once, an item used), which makes its
// class's movement once, as a gesture. The posture is the view's (GameView `restOf`: asleep, lying;
// waiting by a lit fire, sitting).
// The pose is read from what the figure is drawn doing, so an islander that walks off in the
// middle of its work lets the movement go as its walk comes in. Nothing here knows three.js:
// tools/game/verify-gait.mjs steps it with the simulation and reads the shares it would set.

/** What a class of work plays: its clip, played in a loop while the work goes on. */
export const MOVEMENTS: Record<Motion, Clip> = {
	crouch: 'Kneel',
	hands: 'Reach',
};

/** A posture: its way down, its way of being there (null: the way down's last frame held) and its way up. */
export type Posture = 'sit' | 'lie';
export const POSTURES: Record<Posture, { down: Clip; there: Clip | null; up: Clip }> = {
	sit: { down: 'SitDown', there: 'Sit', up: 'StandUp' },
	lie: { down: 'LieDown', there: null, up: 'GetUp' },
};

/** the share under which a movement or a posture does not show: it starts over, or gives way to
 * another, there */
export const UNSEEN = 0.004;
/** the moving share under which a figure stands still enough to sit or lie down */
export const STILL = 0.01;
/** seconds a posture is unwanted before its way up begins */
export const GRACE = 0.4;
/** seconds of its class's movement a gesture plays (the movements are long loops of work: a
 * gesture is their start, the hands out or the body down) */
export const GESTURE = 1.6;

/** A figure's strides: the ground speed (m per second of the clip) and the length (s) of its walk
 * and its jog. */
export interface Strides { walk: number; jog: number; walkCycle: number; jogCycle: number }

/** the stand, the clip every movement and posture comes in from and goes out to */
export const STAND: Clip = 'Idle';

// a posture's stage: on its way down, there, on its way up, or back up the way down (cut short)
type Stage = 'down' | 'there' | 'up' | 'back';

const spring = ( value: number, rate: number, target: number, lag: number, dt: number ): [ number, number ] => {

	const w = 2 / lag, e = Math.exp( - w * dt );
	const y = value - target, c = rate + w * y;
	return [ Math.min( Math.max( target + ( y + c * dt ) * e, 0 ), 1 ), ( rate - w * c * dt ) * e ];

};

export class Pose {

	/** the shares of the pose, which sum to one: the stand, the walk, the jog, the movement, the
	 * posture's clip and, while a posture passes from one of its clips to the next, the one it
	 * leaves */
	idle = 1;
	walk = 0;
	jog = 0;
	act = 0;
	still = 0;
	was = 0;
	/** where the stride is in its cycle, [ 0, 1 ): the walk's and the jog's time over their length */
	phase = 0;
	/** the movement's clip (null: none yet) and the time in it (s) */
	clip: Clip | null = null;
	time = 0;
	/** the posture's clip showing (null: none) and the time in it (s) */
	stillClip: Clip | null = null;
	stillTime = 0;
	/** the posture's clip it is passing from (null: none) and the time in it (s) */
	wasClip: Clip | null = null;
	wasTime = 0;
	/** the posture taken or being taken (null: standing), and the stage it is at */
	posture: Posture | null = null;
	private stage: Stage = 'down';
	// the movement's share of the standing pose, its rate, the target it last had and its spring's
	// lag; the same for the posture's share
	private share = 0;
	private rate = 0;
	private aim = 0;
	private lag = lagOf( BLEND_MIN );
	private stillShare = 0;
	private stillRate = 0;
	private stillAim = 0;
	private stillLag = lagOf( BLEND_MIN );
	// the blend inside a posture: seconds into it, and its length
	private blended = 0;
	private blend = 0;
	// seconds the posture has been unwanted
	private unwanted = 0;
	// whether the movement is being played
	private playing = false;
	// a gesture asked for and not yet over
	private gesture: Motion | null = null;
	// the last outcome read (undefined: none yet) and the call last read under way
	private last: ActionOutcome | null | undefined = undefined;
	private under: ActionCall | null = null;

	/** Stand, at rest, with no movement and no posture. */
	reset(): void {

		this.idle = 1;
		this.walk = this.jog = this.act = this.still = this.was = this.phase = this.time = this.stillTime = this.wasTime = 0;
		this.share = this.rate = this.aim = this.stillShare = this.stillRate = this.stillAim = this.unwanted = this.blended = this.blend = 0;
		this.lag = this.stillLag = lagOf( BLEND_MIN );
		this.clip = this.stillClip = this.wasClip = this.posture = null;
		this.stage = 'down';
		this.gesture = null;
		this.playing = false;
		this.last = undefined;
		this.under = null;

	}

	/** Take a posture at once, already there (a view that begins with its islander asleep or seated). */
	settle( posture: Posture, lengths: Readonly<Record<string, number>> ): void {

		const p = POSTURES[ posture ];
		this.posture = posture;
		this.stage = 'there';
		this.stillClip = p.there ?? p.down;
		this.stillTime = p.there ? 0 : lengths[ p.down ];
		this.wasClip = null;
		this.was = this.blended = this.blend = 0;
		this.stillShare = this.still = this.stillAim = 1;
		this.stillRate = 0;
		this.idle = this.walk = this.jog = this.act = 0;

	}

	/** Whether the figure must stay where it is: a posture is taken or being left (its way up ends
	 * in the stand's stance, which the walk may take over from as it goes out). */
	get holds(): boolean {

		return this.posture !== null;

	}

	/**
	 * Read what an islander does, at a kind of place for each place it names (`kindOf`, so a way of
	 * taking from a resource gives its own movement): returns the class of its work under way (null:
	 * none), and takes up the gesture of an instant action just done, which is a new outcome of a
	 * call never read under way. Only work with the hands is a gesture: a lasting work that began
	 * and ended between two readings shows nothing, and an instant action done while a reach plays
	 * adds none. The first reading takes up none: what was done before a view began is not shown.
	 */
	read( v: Readonly<Pick<Villager, 'action' | 'last'>>, kindOf: ( place: unknown ) => string | undefined = () => undefined ): Motion | null {

		const motion = ( call: ActionCall ) => {

			if ( call.tool !== 'do' ) return null;
			const args = call.args as { action?: unknown; place?: unknown };
			return motionOf( args.action, kindOf( args.place ) ) ?? null;

		};
		if ( v.last !== this.last ) {

			const call = v.last?.outcome === 'done' && v.last.call !== this.under ? v.last.call : null;
			if ( this.last !== undefined && call && ( call.tool === 'use' || motion( call ) === 'hands' ) ) this.gesture = 'hands';
			this.last = v.last;

		}
		if ( ! v.action ) return null;
		this.under = v.action.call;
		return motion( v.action.call );

	}

	/**
	 * A frame of `dt` seconds of the game's pace. `moving`: the moving share of the pose and
	 * `speed`: the speed drawn (Gait.ts `walk`, `speed`); `strides`: the figure's; `work`: the
	 * class of the work under way (null: none); `posture`: the posture wanted (null: standing);
	 * `lengths`: each clip's length (s); `blends`: the length of a blend between two of its clips'
	 * frames (Blend.ts).
	 */
	follow( moving: number, speed: number, strides: Strides, work: Motion | null, posture: Posture | null, lengths: Readonly<Record<string, number>>, blends: Blends, dt: number ): void {

		if ( ! ( dt > 0 ) ) return;
		// the stride: the jog's share solves speed * cycle = length for the mixed stride
		const walkLength = strides.walk * strides.walkCycle, jogLength = strides.jog * strides.jogCycle;
		const longer = jogLength - walkLength, quicker = strides.walkCycle - strides.jogCycle;
		const j = Math.min( Math.max( ( speed * strides.walkCycle - walkLength ) / ( longer + speed * quicker ), 0 ), 1 );
		this.phase = ( this.phase + speed * dt / ( walkLength + longer * j ) ) % 1;

		// the posture: down once still and clear of any movement, up once unwanted for a while
		this.unwanted = posture === this.posture ? 0 : this.unwanted + dt;
		if ( this.posture === null && posture && moving < STILL && this.share <= UNSEEN && this.stillShare <= UNSEEN ) {

			this.posture = posture;
			this.stage = 'down';
			this.stillClip = POSTURES[ posture ].down;
			this.stillTime = 0;
			this.wasClip = null;
			this.unwanted = 0;

		}
		// the blend from the clip the posture showed to the one it shows now: the clip left plays on
		// in its loop, or holds its frame
		if ( this.wasClip ) {

			this.blended += dt;
			if ( this.wasClip === ( this.posture && POSTURES[ this.posture ].there ) ) this.wasTime = ( this.wasTime + dt ) % lengths[ this.wasClip ];
			if ( this.blended >= this.blend ) this.wasClip = null;

		}
		let stillTarget = 0;
		if ( this.posture ) {

			const p = POSTURES[ this.posture ];
			if ( this.stage === 'there' && this.unwanted >= GRACE && ! this.wasClip ) {

				// up from where it is, over a blend into the way up's first frame
				this.pass( p.up, blends );
				this.stage = 'up';

			} else if ( this.stage === 'down' && this.unwanted >= GRACE ) {

				// a way down cut short goes back up the way it came: played backwards from as far down
				// as it had gone (the way up is a capture of its own, not the way down reversed)
				this.stage = 'back';

			}
			this.stillTime += this.stage === 'back' ? - dt : dt;
			if ( this.stage === 'back' && this.stillTime <= 0 ) {

				// back up: the way down's first frame, held as it goes out
				this.stillTime = 0;
				this.posture = null;

			}
			if ( this.stage === 'down' && this.stillTime >= lengths[ p.down ] ) {

				this.stage = 'there';
				if ( p.there ) {

					// (the time past the way down's end is the way of being there's)
					const past = this.stillTime - lengths[ p.down ];
					this.stillTime = lengths[ p.down ];
					this.pass( p.there, blends );
					this.stillTime = this.blended = past;

				} else this.stillTime = lengths[ p.down ];

			}
			if ( this.stage === 'there' ) {

				if ( p.there ) this.stillTime %= lengths[ p.there ];
				else this.stillTime = lengths[ p.down ];

			}
			if ( this.stage === 'up' && this.stillTime >= lengths[ p.up ] ) {

				// stood up: the way up's last frame, held as it goes out (once its blend in is over)
				this.stillTime = lengths[ p.up ];
				if ( ! this.wasClip ) this.posture = null;

			}
			if ( this.posture ) stillTarget = 1;

		}
		if ( stillTarget !== this.stillAim && this.stillClip ) {

			// the spring takes the lag of the blend from the stand, or back to it from the frame it shows
			this.stillLag = lagOf( stillTarget ? blends( STAND, 0, this.stillClip, this.stillTime ) : blends( this.stillClip, this.stillTime, STAND, 0 ) );
			this.stillAim = stillTarget;

		}
		[ this.stillShare, this.stillRate ] = spring( this.stillShare, this.stillRate, stillTarget, this.stillLag, dt );
		if ( this.stillShare <= UNSEEN && ! this.posture ) this.stillClip = null;

		// the movement: a gesture first, else the work's; none while a posture shows (a gesture asked
		// for then is dropped, not played once the figure stands), and none coming in while the
		// figure walks (a gesture asked for then is dropped too)
		const seated = this.posture !== null || this.stillShare > UNSEEN, walking = moving >= STILL && this.share <= UNSEEN;
		if ( seated || walking ) this.gesture = null;
		const wanted = seated ? null : this.gesture ?? work;
		const clip = wanted ? MOVEMENTS[ wanted ] : null;
		let target = 0;
		if ( clip ) {

			// It goes on while it is still the one wanted. Otherwise it starts from its first
			// frame, once whatever showed before no longer does and the figure stands.
			if ( ( clip !== this.clip || ! this.playing || walking ) && this.share <= UNSEEN ) {

				this.clip = clip;
				this.time = 0;
				this.playing = true;

			}
			if ( clip === this.clip && this.playing ) {

				const length = lengths[ clip ];
				this.time += dt;
				if ( ! this.gesture ) this.time %= length;
				else if ( this.time >= Math.min( length, GESTURE ) ) {

					// played once and over: it holds the frame it ends on as it goes out
					this.time = Math.min( length, GESTURE );
					this.playing = false;
					this.gesture = null;

				}
				if ( this.playing && ! walking ) target = 1;

			}

		} else this.playing = false;
		if ( target !== this.aim && this.clip ) {

			this.lag = lagOf( target ? blends( STAND, 0, this.clip, this.time ) : blends( this.clip, this.time, STAND, 0 ) );
			this.aim = target;

		}
		[ this.share, this.rate ] = spring( this.share, this.rate, target, this.lag, dt );

		const posed = this.stillShare, into = this.wasClip ? fade( this.blended / this.blend ) : 1;
		this.still = posed * into;
		this.was = posed - this.still;
		const free = 1 - posed;
		this.act = free * this.share;
		this.walk = ( free - this.act ) * moving * ( 1 - j );
		this.jog = ( free - this.act ) * moving * j;
		this.idle = 1 - this.walk - this.jog - this.act - this.still - this.was;

	}

	// The posture passes from the clip it shows, at its time, to `next` from its first frame, over a
	// blend of the length the two frames need.
	private pass( next: Clip, blends: Blends ): void {

		this.wasClip = this.stillClip;
		this.wasTime = this.stillTime;
		this.blend = blends( this.wasClip!, this.wasTime, next, 0 );
		this.blended = 0;
		this.stillClip = next;
		this.stillTime = 0;

	}

}

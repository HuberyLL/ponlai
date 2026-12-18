import { motionOf, type Motion } from '../sim/registry.ts';
import type { ActionCall, ActionOutcome, Villager } from '../sim/types.ts';
import type { Clip } from '../../island/index.ts';

// Which of its clips an islander's figure shows each frame, and how much of each: its pose.
//
// A figure has few clips, shared by every islander and every job: a stand, a walk, a brisk walk,
// one movement for each class of work (the rules' `Motion`: registry.ts), and the clips of two
// postures, sitting and lying, each a way down, a way of being there and a way up. They all play at
// once, each with a share of the pose, and the shares always sum to one, so the pose never cuts
// from one clip to another:
// - standing and moving share the pose by the speed the figure is drawn at (Gait.ts `walk`);
// - the moving share is the walk and the brisk walk (the same walk with its steps lengthened:
//   islanders only ever walk, so no run is mixed in), mixed so that the stride they make together
//   covers the ground the figure covers: slower than the walk's own speed the walk plays slower,
//   between the two speeds the brisk walk takes the share that makes up the difference, and beyond
//   the brisk walk's it plays faster, as a person walking faster takes quicker steps. The two speeds
//   are near, so that share follows its target through the movements' spring rather than at once
//   (a figure setting off would swap clips within a frame or two). Both clips are one stride cycle
//   that starts on the same foot, so they run on one phase (`phase`), which advances by the ground
//   covered over the length of the stride the shares make: the feet hold the ground at any speed;
// - the standing share is the stand and the movement of the work under way (`act`). A movement
//   comes in and goes out through a spring, and starts from its first frame only while it has no
//   share: every movement begins and ends in the stance the stand holds, so it grows out of the
//   stand. A movement played once (an instant action's gesture) holds its last frame as it goes
//   out; one that stops being wanted holds the frame it had reached;
// - a posture (`sit`, `lie`) takes the pose from the stand once the figure stands still and no
//   movement shows: its way down (SitDown, LieDown) comes in through the same spring, from its
//   first frame, which is the stand's stance, and plays once; its way of being there follows from
//   the frame the way down ends on (Sit, a loop; lying is the way down's last frame, held); when it
//   is no longer wanted its way up (StandUp, GetUp) plays from that frame and ends in the stand's
//   stance, and goes out through the spring. A posture is let go of only after it has been unwanted
//   for GRACE seconds, so a sitter waiting out one wait after another stays seated. Until its way
//   up has played, the figure stays where it sat or lay down (`holds`: Drawn.ts keeps its gait
//   there), and walks only once it stands: never sliding along the ground in a posture's clip.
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

/** seconds a movement's or a posture's share trails its target by (it comes in or goes out in
 * about twice that) */
export const ACT_LAG = 0.15;
/** the share under which a movement or a posture does not show: it starts over, or gives way to
 * another, there */
export const UNSEEN = 0.004;
/** the moving share under which a figure stands still enough to sit or lie down */
export const STILL = 0.01;
/** seconds a posture is unwanted before its way up begins */
export const GRACE = 0.4;

/** A figure's strides: the ground speed (m per second of the clip) and the length (s) of its walk
 * and its brisk walk. */
export interface Strides { walk: number; brisk: number; walkCycle: number; briskCycle: number }

// a posture's stage: on its way down, there, on its way up
type Stage = 'down' | 'there' | 'up';

const spring = ( value: number, rate: number, target: number, lag: number, dt: number ): [ number, number ] => {

	const w = 2 / lag, e = Math.exp( - w * dt );
	const y = value - target, c = rate + w * y;
	return [ Math.min( Math.max( target + ( y + c * dt ) * e, 0 ), 1 ), ( rate - w * c * dt ) * e ];

};

export class Pose {

	/** the shares of the pose, which sum to one: the stand, the walk, the brisk walk, the movement
	 * and the posture */
	idle = 1;
	walk = 0;
	brisk = 0;
	act = 0;
	still = 0;
	/** where the stride is in its cycle, [ 0, 1 ): the walk's and the brisk walk's time over their length */
	phase = 0;
	/** the movement's clip (null: none yet) and the time in it (s) */
	clip: Clip | null = null;
	time = 0;
	/** the posture's clip showing (null: none) and the time in it (s) */
	stillClip: Clip | null = null;
	stillTime = 0;
	/** the posture taken or being taken (null: standing), and the stage it is at */
	posture: Posture | null = null;
	private stage: Stage = 'down';
	// the brisk walk's share of the moving pose and its rate
	private lengthen = 0;
	private lengthenRate = 0;
	// the movement's share of the standing pose and its rate; the posture's share and its rate
	private share = 0;
	private rate = 0;
	private stillShare = 0;
	private stillRate = 0;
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
		this.walk = this.brisk = this.act = this.still = this.phase = this.time = this.stillTime = 0;
		this.share = this.rate = this.stillShare = this.stillRate = this.unwanted = this.lengthen = this.lengthenRate = 0;
		this.clip = this.stillClip = this.posture = null;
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
		this.stillShare = this.still = 1;
		this.stillRate = 0;
		this.idle = this.walk = this.brisk = this.act = 0;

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
	 * `lengths`: each clip's length (s).
	 */
	follow( moving: number, speed: number, strides: Strides, work: Motion | null, posture: Posture | null, lengths: Readonly<Record<string, number>>, dt: number ): void {

		if ( ! ( dt > 0 ) ) return;
		// the stride: the brisk walk's share solves speed * cycle = length for the mixed stride
		const walkLength = strides.walk * strides.walkCycle, briskLength = strides.brisk * strides.briskCycle;
		const longer = briskLength - walkLength, quicker = strides.walkCycle - strides.briskCycle;
		const lengthened = Math.min( Math.max( ( speed * strides.walkCycle - walkLength ) / ( longer + speed * quicker ), 0 ), 1 );
		[ this.lengthen, this.lengthenRate ] = spring( this.lengthen, this.lengthenRate, lengthened, ACT_LAG, dt );
		const j = Math.min( Math.max( this.lengthen, 0 ), 1 );
		this.phase = ( this.phase + speed * dt / ( walkLength + longer * j ) ) % 1;

		// the posture: down once still and clear of any movement, up once unwanted for a while
		this.unwanted = posture === this.posture ? 0 : this.unwanted + dt;
		if ( this.posture === null && posture && moving < STILL && this.share <= UNSEEN && this.stillShare <= UNSEEN ) {

			this.posture = posture;
			this.stage = 'down';
			this.stillClip = POSTURES[ posture ].down;
			this.stillTime = 0;
			this.unwanted = 0;

		}
		let stillTarget = 0;
		if ( this.posture ) {

			const p = POSTURES[ this.posture ];
			if ( this.stage !== 'up' && this.unwanted >= GRACE ) {

				// up from the frame it is at: the way down's end is the way up's start, and a way down
				// cut short goes up from as far down as it had gone (the way up runs it backwards)
				const part = this.stage === 'down' ? Math.min( this.stillTime / lengths[ p.down ], 1 ) : 1;
				this.stage = 'up';
				this.stillClip = p.up;
				this.stillTime = ( 1 - part ) * lengths[ p.up ];

			}
			this.stillTime += dt;
			if ( this.stage === 'down' && this.stillTime >= lengths[ p.down ] ) {

				this.stage = 'there';
				if ( p.there ) {

					this.stillClip = p.there;
					this.stillTime -= lengths[ p.down ];

				} else this.stillTime = lengths[ p.down ];

			}
			if ( this.stage === 'there' ) {

				if ( p.there ) this.stillTime %= lengths[ p.there ];
				else this.stillTime = lengths[ p.down ];

			}
			if ( this.stage === 'up' && this.stillTime >= lengths[ p.up ] ) {

				// stood up: the way up's last frame, the stand's stance, held as it goes out
				this.stillTime = lengths[ p.up ];
				this.posture = null;

			}
			if ( this.posture ) stillTarget = 1;

		}
		[ this.stillShare, this.stillRate ] = spring( this.stillShare, this.stillRate, stillTarget, ACT_LAG, dt );
		if ( this.stillShare <= UNSEEN && ! this.posture ) this.stillClip = null;

		// the movement: a gesture first, else the work's; none while a posture shows (a gesture asked
		// for then is dropped, not played once the figure stands)
		const seated = this.posture !== null || this.stillShare > UNSEEN;
		if ( seated ) this.gesture = null;
		const wanted = seated ? null : this.gesture ?? work;
		const clip = wanted ? MOVEMENTS[ wanted ] : null;
		let target = 0;
		if ( clip ) {

			// It goes on while it is still the one wanted. Otherwise it starts from its first
			// frame, once whatever showed before no longer does.
			if ( ( clip !== this.clip || ! this.playing ) && this.share <= UNSEEN ) {

				this.clip = clip;
				this.time = 0;
				this.playing = true;

			}
			if ( clip === this.clip && this.playing ) {

				const length = lengths[ clip ];
				this.time += dt;
				if ( ! this.gesture ) this.time %= length;
				else if ( this.time >= length ) {

					// played once and over: it holds its last frame as it goes out
					this.time = length;
					this.playing = false;
					this.gesture = null;

				}
				if ( this.playing ) target = 1;

			}

		} else this.playing = false;
		[ this.share, this.rate ] = spring( this.share, this.rate, target, ACT_LAG, dt );

		this.still = this.stillShare;
		const free = 1 - this.still;
		this.walk = free * moving * ( 1 - j );
		this.brisk = free * moving * j;
		this.act = free * ( 1 - moving ) * this.share;
		this.idle = 1 - this.walk - this.brisk - this.act - this.still;

	}

}

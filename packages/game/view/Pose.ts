import { motionOf, type Motion } from '../sim/registry.ts';
import type { ActionCall, ActionOutcome, Villager } from '../sim/types.ts';
import type { Clip } from '../../island/index.ts';
import { BLEND_MIN, fade, lagOf, type Blends } from './Blend.ts';

// Which of its clips an islander's figure shows each frame, and how much of each: its pose.
//
// A figure has few clips, shared by every islander and every job: a stand, a walk, a jog, a
// movement for each class of work (the rules' `Motion`: registry.ts), some with a way down into it
// and a way up out of it, and the clips of two postures, sitting and lying. They all play at once,
// each with a share of the pose, and the shares always sum to one, so the pose never cuts from one
// clip to another:
//
// - the moving share is the walk and the jog, mixed so that the stride they make together covers
//   the ground the figure covers: the walk plays slower or quicker, up to FAST_WALK times its own
//   speed; above that the jog takes the share that makes up the difference, and beyond the jog's
//   speed it plays faster. Both clips are one stride cycle that starts on the same foot, so they
//   run on one phase, which advances by the ground covered over the mixed stride's length: the feet
//   hold the ground at any speed;
// - the movement of the work under way (`act`) comes in from its first frame once the figure
//   stands still, and goes out holding the frame it had reached; the stride takes only the share
//   it leaves, so a figure walking off from its work stands up out of it first. An instant action
//   plays its class's movement once, for GESTURE seconds; asked for while the figure walks or is
//   in a posture, it is dropped;
// - a posture, or a movement with its ways (MOVEMENT_WAYS), takes the pose once the figure stands
//   still and no movement shows: its way down plays once, its way of being there follows, and when
//   it has been unwanted for GRACE seconds (so a sitter waiting out one wait after another stays
//   seated) its way up plays. A way down no longer wanted before it ends plays backwards from
//   where it got to. Until it stands again the figure stays where it is (`holds`), never sliding
//   along the ground in a posture's clip.
//
// Every change of clip is a blend whose length fits how far apart its two poses are (Blend.ts), so
// nothing depends on the clips' frames meeting: a clip may end tens of degrees from where the next
// begins. The stand to a movement or a posture and back goes through a spring with that blend's
// lag, set as a share starts to come in or to go out. Inside a posture the clip that showed (`was`)
// gives its share to the next over the blend's length, and one blend ends before the next begins.
//
// Nothing here knows three.js: tools/game/verify-gait.mjs steps it with the simulation and reads
// the shares it would set.

/** Played in a loop while the work goes on. */
export const MOVEMENTS: Record<Motion, Clip> = {
	crouch: 'Kneel',
	hands: 'Reach',
};

/** Its way down from the stand, its way of being there (null: the way down's last frame held) and
 * its way up to the stand. */
export interface Ways { down: Clip; there: Clip | null; up: Clip }

export type Posture = 'sit' | 'lie';
export const POSTURES: Record<Posture, Ways> = {
	sit: { down: 'SitDown', there: 'Sit', up: 'StandUp' },
	lie: { down: 'LieDown', there: null, up: 'GetUp' },
};

/** Where a class of work's movement has them; its clip (MOVEMENTS) is its way of being there. A
 * movement without them, or a figure whose clips lack them, comes in and goes out through the
 * pose's spring. */
export const MOVEMENT_WAYS: Partial<Record<Motion, { down: Clip; up: Clip }>> = {
	crouch: { down: 'KneelDown', up: 'KneelUp' },
};

/** For a figure with clips of these `lengths`; null: a movement played through the spring. */
export function waysOf( held: Posture | Motion, lengths: Readonly<Record<string, number>> ): Ways | null {

	if ( held === 'sit' || held === 'lie' ) return POSTURES[ held ];
	const ways = MOVEMENT_WAYS[ held ];
	return ways && lengths[ ways.down ] !== undefined && lengths[ ways.up ] !== undefined ? { down: ways.down, there: MOVEMENTS[ held ], up: ways.up } : null;

}

/** the share under which a movement or a posture does not show: it starts over, or gives way to
 * another, there */
export const UNSEEN = 0.004;
/** the moving share under which a figure stands still enough to sit or lie down */
export const STILL = 0.01;
export const GRACE = 0.4;
/** seconds: the movements are long loops of work, and a gesture is their start, the hands out or
 * the body down */
export const GESTURE = 1.6;
/** how much quicker than its own speed the walk alone is played before the jog takes a share of
 * the stride: healthy adults walking outdoors at a fast pace cover 1.72 m/s against 1.31 at their
 * usual pace (Murtagh et al., "Outdoor Walking Speeds of Apparently Healthy Adults: A Systematic
 * Review and Meta-analysis", Sports Medicine 2021), about 1.3 times, and walk, not run */
export const FAST_WALK = 1.3;

/** Ground speeds in m per second of the clip, cycles in s. */
export interface Strides { walk: number; jog: number; walkCycle: number; jogCycle: number }

/** what every movement and posture comes in from and goes out to */
export const STAND: Clip = 'Idle';

// `back`: back up the way down, cut short
type Stage = 'down' | 'there' | 'up' | 'back';

const spring = ( value: number, rate: number, target: number, lag: number, dt: number ): [ number, number ] => {

	const w = 2 / lag, e = Math.exp( - w * dt );
	const y = value - target, c = rate + w * y;
	return [ Math.min( Math.max( target + ( y + c * dt ) * e, 0 ), 1 ), ( rate - w * c * dt ) * e ];

};

export class Pose {

	/** the shares: `still` is the posture's clip, `was` the one it leaves while it passes from
	 * one of its clips to the next */
	idle = 1;
	walk = 0;
	jog = 0;
	act = 0;
	still = 0;
	was = 0;
	/** in the stride's cycle, [ 0, 1) */
	phase = 0;
	/** null: none yet; `time` in s */
	clip: Clip | null = null;
	time = 0;
	/** null: none; `stillTime` in s */
	stillClip: Clip | null = null;
	stillTime = 0;
	/** the clip the posture is passing from (null: none); `wasTime` in s */
	wasClip: Clip | null = null;
	wasTime = 0;
	/** the posture taken or being taken, or the movement played with its ways (null: standing) */
	posture: Posture | Motion | null = null;
	private ways: Ways | null = null;
	private stage: Stage = 'down';
	/** 1: the jog comes in as soon as the walk's own speed is passed, a fault
	 * tools/game/verify-gait.mjs plants */
	fastWalk = FAST_WALK;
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
	private unwanted = 0;
	private playing = false;
	// a gesture asked for and not yet over
	private gesture: Motion | null = null;
	// the last outcome read (undefined: none yet) and the call last read under way
	private last: ActionOutcome | null | undefined = undefined;
	private under: ActionCall | null = null;

	reset(): void {

		this.idle = 1;
		this.walk = this.jog = this.act = this.still = this.was = this.phase = this.time = this.stillTime = this.wasTime = 0;
		this.share = this.rate = this.aim = this.stillShare = this.stillRate = this.stillAim = this.unwanted = this.blended = this.blend = 0;
		this.lag = this.stillLag = lagOf( BLEND_MIN );
		this.clip = this.stillClip = this.wasClip = this.posture = this.ways = null;
		this.stage = 'down';
		this.gesture = null;
		this.playing = false;
		this.last = undefined;
		this.under = null;

	}

	/** Already there: for a view that begins with its islander asleep or seated. */
	settle( posture: Posture, lengths: Readonly<Record<string, number>> ): void {

		const p = POSTURES[ posture ];
		this.posture = posture;
		this.ways = p;
		this.stage = 'there';
		this.stillClip = p.there ?? p.down;
		this.stillTime = p.there ? 0 : lengths[ p.down ];
		this.wasClip = null;
		this.was = this.blended = this.blend = 0;
		this.stillShare = this.still = this.stillAim = 1;
		this.stillRate = 0;
		this.idle = this.walk = this.jog = this.act = 0;

	}

	/** Whether the figure must stay where it is. A way up ends in the stand's stance, which the
	 * walk may take over from as it goes out. */
	get holds(): boolean {

		return this.posture !== null;

	}

	/** Not a movement with its ways: what the figure carries is put out of its arms meanwhile
	 * (VillagerView.ts). */
	get inPosture(): boolean {

		return this.posture === 'sit' || this.posture === 'lie';

	}

	/**
	 * Returns the class of the work under way (null: none), and takes up the gesture of an instant
	 * action just done, which is a new outcome of a call never read under way. `kindOf`: the kind
	 * of a place, so a way of taking from a resource gives its own movement. Only work with the
	 * hands is a gesture: a lasting work that began and ended between two readings shows nothing.
	 * The first reading takes up none: what was done before a view began is not shown.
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
	 * A frame of `dt` seconds of the game's pace. `moving` and `speed`: Gait.ts `walk` and `speed`.
	 * `work`: null for none. `posture`: null to stand. `lengths`: each clip's, in seconds.
	 * `blends`: Blend.ts.
	 */
	follow( moving: number, speed: number, strides: Strides, work: Motion | null, posture: Posture | null, lengths: Readonly<Record<string, number>>, blends: Blends, dt: number ): void {

		if ( ! ( dt > 0 ) ) return;
		// the stride: the jog's share solves speed * cycle = length for the mixed stride, the walk's
		// cycle at its quickest (none while the walk at its quickest is as quick as the jog)
		const walkLength = strides.walk * strides.walkCycle, jogLength = strides.jog * strides.jogCycle, walkCycle = strides.walkCycle / this.fastWalk;
		const longer = jogLength - walkLength, quicker = walkCycle - strides.jogCycle;
		const j = strides.jog > strides.walk * this.fastWalk ? Math.min( Math.max( ( speed * walkCycle - walkLength ) / ( longer + speed * quicker ), 0 ), 1 ) : 0;
		this.phase = ( this.phase + speed * dt / ( walkLength + longer * j ) ) % 1;

		const ways = work && ! posture ? waysOf( work, lengths ) : null;
		const held = posture ?? ( ways ? work : null );
		this.unwanted = held === this.posture ? 0 : this.unwanted + dt;
		if ( this.posture === null && held && moving < STILL && this.share <= UNSEEN && this.stillShare <= UNSEEN ) {

			this.posture = held;
			this.ways = waysOf( held, lengths );
			this.stage = 'down';
			this.stillClip = this.ways!.down;
			this.stillTime = 0;
			this.wasClip = null;
			this.unwanted = 0;

		}
		// the clip left plays on in its loop, or holds its frame
		if ( this.wasClip ) {

			this.blended += dt;
			if ( this.wasClip === ( this.posture && this.ways!.there ) ) this.wasTime = ( this.wasTime + dt ) % lengths[ this.wasClip ];
			if ( this.blended >= this.blend ) this.wasClip = null;

		}
		let stillTarget = 0;
		if ( this.posture ) {

			const p = this.ways!;
			if ( this.stage === 'there' && this.unwanted >= GRACE && ! this.wasClip ) {

				this.pass( p.up, blends );
				this.stage = 'up';

			} else if ( this.stage === 'down' && this.unwanted >= GRACE ) {

				// back up the way it came: the way up is a capture of its own, not the way down
				// reversed
				this.stage = 'back';

			}
			this.stillTime += this.stage === 'back' ? - dt : dt;
			if ( this.stage === 'back' && this.stillTime <= 0 ) {

				// the way down's first frame, held as it goes out
				this.stillTime = 0;
				this.posture = null;

			}
			if ( this.stage === 'down' && this.stillTime >= lengths[ p.down ] ) {

				this.stage = 'there';
				if ( p.there ) {

					// the time past the way down's end is the way of being there's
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

				// the way up's last frame, held as it goes out once its blend in is over
				this.stillTime = lengths[ p.up ];
				if ( ! this.wasClip ) this.posture = null;

			}
			if ( this.posture ) stillTarget = 1;

		}
		if ( stillTarget !== this.stillAim && this.stillClip ) {

			// from the stand, or back to it from the frame it shows
			this.stillLag = lagOf( stillTarget ? blends( STAND, 0, this.stillClip, this.stillTime ) : blends( this.stillClip, this.stillTime, STAND, 0 ) );
			this.stillAim = stillTarget;

		}
		[ this.stillShare, this.stillRate ] = spring( this.stillShare, this.stillRate, stillTarget, this.stillLag, dt );
		if ( this.stillShare <= UNSEEN && ! this.posture ) this.stillClip = null;

		// the movement: a gesture first, else the work's; none while a posture shows, and none
		// coming in while the figure walks (a gesture asked for in either is dropped, not played
		// later)
		const seated = this.posture !== null || this.stillShare > UNSEEN, walking = moving >= STILL && this.share <= UNSEEN;
		if ( seated || walking ) this.gesture = null;
		const wanted = seated ? null : this.gesture ?? ( ways ? null : work );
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

	// To `next`, from its first frame.
	private pass( next: Clip, blends: Blends ): void {

		this.wasClip = this.stillClip;
		this.wasTime = this.stillTime;
		this.blend = blends( this.wasClip!, this.wasTime, next, 0 );
		this.blended = 0;
		this.stillClip = next;
		this.stillTime = 0;

	}

}

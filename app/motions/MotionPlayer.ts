// What the motion preview's islander shows at a time: one of its clips, or a sequence the game joins.
//
// The motion preview's player (MotionPage.ts draws it). A motion is one of the islanders' clips
// (characters/Villagers.ts `CLIPS`), shown alone with the whole of the pose at a time in it, or a
// sequence: the islander standing, taking a posture or walking, posed by the game's own code
// (the game's view/Drawn.ts, Pose.ts and VillagerView.ts `poseFigure` and `clipBlends`), which
// joins the clips as a game does:
// - `sit`: standing, then a seat wanted until SitDown and one loop of Sit have played, then not
//   (SitDown, Sit, then after the pose's grace StandUp, as by a fire);
// - `lie`: standing, then lying wanted until LieDown and HOLD seconds of its last frame have
//   played, then not (LieDown, its last frame held, GetUp, as a sleeper on the ground);
// - `walk`: standing, a walk of WALK seconds straight ahead at the walk's speed (`walkSpeed`), then
//   standing again (Idle, the walk and the jog by the speed drawn, Idle).
// A sequence is a stepped simulation: a fixed step (STEP) from its start, so the pose at a time is
// the same whatever showed before it (a seek back starts it over). Its body moves on that step and
// the figure follows it as the game's figures follow theirs; the stand's clip runs on its own, from
// the sequence's start, as a game's does.
// The time is the motion's own, in [ 0, its length ): a time past the end wraps round, so a loop's
// seam shows as it plays. Frames are counted at FRAME_RATE.
import type * as THREE from 'three/webgpu';
import { animate, CLIPS, type Clip, type Villager } from '../../packages/island/index.ts';
import type { Rest } from '../../packages/game/index.ts';

type GameView = typeof import( '../../packages/game/index.ts' );

/** The sequences the game joins clips in. */
export const SEQUENCES = [ 'sit', 'lie', 'walk' ] as const;
export type Sequence = typeof SEQUENCES[ number ];
/** What the preview plays: a clip, or a sequence. */
export type Motion = Clip | Sequence;
export const MOTIONS: readonly Motion[] = [ ...CLIPS, ...SEQUENCES ];

/** the frames a second the preview counts (the clips' own rate) */
export const FRAME_RATE = 30;
/** a sequence's step (s): the game's figures step at the display's rate */
const STEP = 1 / 60;
/** seconds standing before a sequence's posture or walk, and after it */
const LEAD = 0.5, TAIL = 1.5;
/** seconds the lying sequence holds LieDown's last frame */
const HOLD = 2;
/** seconds the walking sequence walks */
const WALK = 3;
/** the game's walk (m/s) at its day of 1440 s (the game's sim/types.ts WALK_SPEED) */
export const GAME_WALK = 1.3;

/** The frame a time falls in. */
export const frameOf = ( time: number ) => Math.floor( time * FRAME_RATE + 1e-6 );

// A sequence's script: its length (s), what the body rests in and where it is at a time.
interface Script { length: number; rest( s: number ): Rest | null; z( s: number ): number }

export class MotionPlayer {

	/** the figure's root: its place and heading on the ground */
	readonly root: THREE.Group;
	readonly figure: Villager;
	/** each clip's length (s) */
	readonly lengths: Readonly<Record<string, number>>;
	/** the sequences' walk (m/s) */
	walkSpeed = GAME_WALK;
	private readonly game: GameView;
	private motion: Motion = 'Idle';
	private script: Script | null = null;
	private drawn: InstanceType<GameView[ 'Drawn' ]> | null = null;
	// the length of a blend between two of the figure's clips' frames, as the game reads it
	private readonly blends: ReturnType<GameView[ 'clipBlends' ]>;
	// the steps the sequence has taken
	private stepped = 0;

	constructor( root: THREE.Group, figure: Villager, game: GameView ) {

		this.root = root;
		this.figure = figure;
		this.game = game;
		const lengths: Record<string, number> = {};
		for ( const [ name, action ] of Object.entries( figure.actions ) ) {

			lengths[ name ] = action.getClip().duration;
			// every clip plays all along, at the share and time each frame gives it (VillagerView.ts `attach`)
			action.reset().setEffectiveWeight( 0 ).play();
			action.timeScale = 0;

		}
		this.lengths = lengths;
		this.blends = game.clipBlends( figure );
		root.add( figure.group );

	}

	/** The motion shown. */
	get name(): Motion {

		return this.motion;

	}

	/** Whether the motion is a sequence. */
	get sequence(): boolean {

		return this.script !== null;

	}

	/** Play another motion (or the same again, as at its start: a new walk speed). */
	set( motion: Motion ): void {

		this.motion = motion;
		this.script = ( SEQUENCES as readonly string[] ).includes( motion ) ? this.scriptOf( motion as Sequence ) : null;
		this.drawn = null;
		this.stepped = 0;

	}

	/** The motion's length (s). */
	get length(): number {

		return this.script ? this.script.length : this.lengths[ this.motion ];

	}

	/** A time as the motion's own, in [ 0, length ). */
	wrap( time: number ): number {

		const length = this.length;
		return ( ( time % length ) + length ) % length;

	}

	/** Pose the figure at `time` of the motion (wrapped into it). */
	show( time: number ): void {

		const f = this.figure, a = f.actions, t = this.wrap( time );
		if ( ! this.script ) {

			for ( const name in a ) a[ name ].setEffectiveWeight( 0 );
			a[ this.motion ].setEffectiveWeight( 1 );
			a[ this.motion ].time = t;
			this.root.position.set( 0, 0, 0 );
			this.root.rotation.y = 0;

		} else {

			const n = Math.round( t / STEP );
			if ( ! this.drawn || n < this.stepped ) {

				this.drawn = new this.game.Drawn();
				this.stepped = 0;

			}
			while ( this.stepped < n ) this.step( this.drawn, this.script, this.stepped ++ );
			const drawn = this.drawn;
			this.game.poseFigure( f, drawn.pose, this.lengths );
			// (the stand runs on its own from the sequence's start, as a game's does)
			a.Idle.time = ( n * STEP ) % this.lengths.Idle;
			this.root.position.set( drawn.x, drawn.y, drawn.z );
			this.root.rotation.y = drawn.heading;

		}
		animate( f, 0 );
		this.root.updateMatrixWorld( true );

	}

	/** The clips showing and their shares and times (s), largest share first. */
	shares(): { clip: string; share: number; time: number }[] {

		const out: { clip: string; share: number; time: number }[] = [];
		for ( const [ clip, action ] of Object.entries( this.figure.actions ) ) {

			const share = action.getEffectiveWeight();
			if ( share > 0.005 ) out.push( { clip, share, time: action.time } );

		}
		return out.sort( ( x, y ) => y.share - x.share );

	}

	// one step of the sequence, from step k: the body where the script puts it, the figure after it
	private step( drawn: NonNullable<MotionPlayer[ 'drawn' ]>, script: Script, k: number ): void {

		const s0 = k * STEP, s1 = ( k + 1 ) * STEP;
		// (its path goes on while it walks on after this step)
		const body = { prev: { x: 0, z: script.z( s0 ) }, pos: { x: 0, z: script.z( s1 ) }, path: script.z( s1 + STEP ) !== script.z( s1 ) ? [] : null, facing: { x: 0, z: 1 }, action: null, last: null };
		const measures = { strides: { walk: this.figure.strideSpeed, jog: this.figure.jogSpeed, walkCycle: this.lengths.Walk, jogCycle: this.lengths.Jog }, lengths: this.lengths, blends: this.blends };
		// (the stand at the step's time: a blend from or to it reads it there)
		this.figure.actions.Idle.time = s0 % this.lengths.Idle;
		// (a tick a step: the body's speed is its step over the step's time)
		drawn.step( body, 1, script.rest( s1 ), STEP, measures, 1 / STEP, () => 0 );

	}

	private scriptOf( sequence: Sequence ): Script {

		const L = this.lengths, { GRACE, POSTURES } = this.game;
		const still = () => 0;
		if ( sequence === 'walk' ) {

			const speed = this.walkSpeed;
			return { length: LEAD * 2 + WALK + TAIL, rest: () => null, z: ( s ) => speed * Math.min( Math.max( s - LEAD * 2, 0 ), WALK ) };

		}
		const p = POSTURES[ sequence ];
		const wanted = sequence === 'sit' ? L[ p.down ] + L[ p.there! ] : L[ p.down ] + HOLD;
		const rest: Rest = { posture: sequence };
		return {
			length: LEAD + wanted + GRACE + L[ p.up ] + TAIL,
			rest: ( s ) => s >= LEAD && s < LEAD + wanted ? rest : null,
			z: still,
		};

	}

}

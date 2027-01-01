import type { Flow } from './Flow.ts';
import { DEG } from './Hands.ts';
import { FEET, MAN, type Act, type ActName, type Feet, type HandPose, type Moment, type TrunkPose } from './Poses.ts';

// What a body on its feet does that is neither going nor a spell: it greets, folds its arms, thinks, kneels to pick something up.
//
// An act is a few moments one after another, each told as one would tell it to a person: where the hands are, how the trunk bends, where the face looks, how
// low the hips are and where the feet stand (Poses.ts `ACTS`). The last of them stays for as long as it is asked for, or the act is over by itself. Hands
// and trunk get from one to the next by the flow, as all else does (Flow.ts). The hips and the heels have a way of their own, since the feet stand meanwhile
// and the legs have to follow from both.
//
// Whatever else he is told ends it wherever it is.

/** A number on its way of the least jerk to where it is to be, from however fast it goes. */
class Way {

	at = 0;
	private rate = 0;
	private push = 0;
	private to = 0;
	private left = 0;

	/** It is to be there in so many seconds. */
	goes( to: number, seconds: number ): void {

		if ( to === this.to ) return;
		this.to = to;
		this.left = seconds;

	}

	step( dt: number ): void {

		const { left: t } = this;
		if ( t <= dt ) {

			this.at = this.to;
			this.rate = this.push = this.left = 0;
			return;

		}
		// (the polynomial of the fifth degree from how it is to at rest there, begun anew at every step: it stays the same one)
		const off = this.at - this.to, a = this.push * t * t, b = this.rate * t, c3 = - 10 * off - 6 * b - 1.5 * a, c4 = 15 * off + 8 * b + 1.5 * a, c5 = - 6 * off - 3 * b - 0.5 * a, u = dt / t;
		this.at = this.to + off + u * ( b + u * ( a / 2 + u * ( c3 + u * ( c4 + u * c5 ) ) ) );
		this.rate = ( b + u * ( a + u * ( 3 * c3 + u * ( 4 * c4 + u * 5 * c5 ) ) ) ) / t;
		this.push = ( a + u * ( 6 * c3 + u * ( 12 * c4 + u * 20 * c5 ) ) ) / ( t * t );
		this.left = t - dt;

	}

	reset(): void { this.at = this.rate = this.push = this.to = this.left = 0; }

}

/** how the hips and the feet are for it: how much lower (legs), how far bent ahead (rad), and how far each heel is raised (rad) */
export interface Posture { sinks: number; bows: number; feet: Feet; heels: readonly [ number, number ] }

/** how long he takes to be as he is whom something else is told meanwhile (s), and how much longer for how low he is (s a leg) */
const BREAKS = 0.6, RISES = 0.8;
/** how low he is at the most as he brings his feet together again (legs): a knee that came forward sooner would take his hand along */
const STEPS_UP = 0.3;

export class Acts {

	/** what the hands and the trunk are to be (null: an act has no say in it), and how far the face is turned and raised from straight ahead (degrees) */
	left: HandPose | null = null;
	right: HandPose | null = null;
	trunk: TrunkPose | null = null;
	face: { round: number; up: number } | null = null;
	/** the moment it is at, for whoever is to know that it is another, and how long he takes to it and from it (s) */
	moment = '';
	seconds = 0;
	home = 0.9;
	doing: ActName | null = null;
	private readonly acts: Readonly<Record<ActName, Act>>;
	private at = 0;
	private time = 0;
	// what was asked for and is over: it is not done again until it was not asked for
	private over: ActName | null = null;
	private readonly sinks = new Way();
	// where his feet are for it
	private feet: Feet = FEET;
	private readonly bows = new Way();
	private readonly heels = [ new Way(), new Way() ] as const;

	constructor( acts: Readonly<Record<ActName, Act>> = MAN.acts ) { this.acts = acts; }

	get posture(): Posture { return { sinks: this.sinks.at, bows: this.bows.at, feet: this.feet, heels: [ this.heels[ 0 ].at, this.heels[ 1 ].at ] }; }
	/** how fast he goes at the most who is at it (a share of a walk; 0: he stands) */
	get walks(): number { return this.doing ? this.acts[ this.doing ].walks ?? 0 : 1; }

	/** whether he turns to what he looks at for it */
	get faces(): boolean { return this.doing !== null && this.acts[ this.doing ].faces === true; }

	private get moments(): readonly Moment[] | null { return this.doing && this.acts[ this.doing ].moments; }

	/** One step. `asked`: what he is to do; `free`: nothing else is asked of him. */
	step( dt: number, asked: ActName | null, free: boolean, flow: Flow ): void {

		if ( asked !== this.over ) this.over = null;
		const { doing } = this;
		if ( doing && ( ! free || asked !== doing && ( asked || this.acts[ doing ].holds ) ) ) this.ends( free ? this.acts[ doing ].home : BREAKS + RISES * this.sinks.at, flow );
		if ( ! this.doing && asked && free && asked !== this.over ) {

			this.doing = asked;
			this.begins( 0, flow );

		} else if ( this.doing ) {

			this.time += dt;
			const { moments, holds, home } = this.acts[ this.doing ], { seconds, stays } = moments[ this.at ];
			if ( this.time >= seconds + stays ) {

				if ( this.at + 1 < moments.length ) this.begins( this.at + 1, flow );
				else if ( ! holds ) {

					this.over = this.doing;
					this.ends( home, flow );

				}

			}

		}
		this.sinks.step( dt );
		if ( ! this.doing && this.sinks.at < STEPS_UP ) this.feet = FEET;
		this.bows.step( dt );
		for ( const heel of this.heels ) heel.step( dt );

	}

	/** He is at nothing, at once. */
	reset(): void {

		this.doing = this.over = null;
		this.feet = FEET;
		this.tells( null );
		this.sinks.reset();
		this.bows.reset();
		for ( const heel of this.heels ) heel.reset();

	}

	private begins( at: number, flow: Flow ): void {

		this.at = at;
		this.time = 0;
		const moment = this.moments![ at ];
		this.moment = `act ${ this.doing } ${ at }`;
		this.feet = moment.feet ?? FEET;
		this.tells( moment );
		this.goes( moment, moment.seconds, flow );

	}

	private ends( seconds: number, flow: Flow ): void {

		this.doing = null;
		this.home = seconds;
		this.tells( null );
		this.goes( null, seconds, flow );

	}

	private tells( moment: Moment | null ): void {

		this.right = moment?.hand ?? null;
		this.left = moment?.other ?? null;
		this.trunk = moment?.trunk ?? null;
		this.face = moment?.face ?? null;

	}

	private goes( moment: Moment | null, seconds: number, flow: Flow ): void {

		this.seconds = seconds;
		flow.go( [ 'trunk' ], seconds );
		this.sinks.goes( moment?.sinks ?? 0, seconds );
		this.bows.goes( ( moment?.hips ?? 0 ) * DEG, seconds );
		const { feet = FEET } = moment ?? {};
		this.heels[ 0 ].goes( feet.left.heel * DEG, seconds );
		this.heels[ 1 ].goes( feet.right.heel * DEG, seconds );

	}

}

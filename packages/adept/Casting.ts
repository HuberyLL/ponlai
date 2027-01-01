import type { Spell } from './Command.ts';
import type { Drive } from './Drive.ts';
import { DRIVES } from './drives.data.ts';
import { THROWS, type Flow, type Part } from './Flow.ts';
import { mix, smooth } from './Hands.ts';
import { MAN, type Cast, type Draw, type HandPose, type Manner, type TrunkPose } from './Poses.ts';

// A spell let go, in five beats: the hand draws together what it needs, gives back a little, goes out, stays, and comes home.
//
// Every spell is these five; what differs is said by its sentence (Command.ts `Spell`). They are only another place for the hands to
// be: how the body gets there is the flow's (Flow.ts), and since that keeps the speed a hand has, a beat begins before the
// one before it is over, and the five are one motion. The trunk goes first, then the arm, then the hand.
//
// A spell with nothing to draw together is one stroke: the hand goes out from where it is. Only one that is out already gives back first.
//
// The times are a person's: hands that were captured take four to six tenths of a second for a stroke, those of fighters too. A blow is felt
// by what is slow before and after it.
//
// It says nothing of the legs: who stands, flies, rides or sits lets it go alike.

/** what the hands and the trunk are to be, as long as something is done with them (null: nothing is) */
export interface Doing { left: HandPose | null; right: HandPose | null; trunk: TrunkPose | null; up: number; opens: number }

const NONE: TrunkPose = { bow: 0, aside: 0, turn: 0 };
/** how much of a blow's time the trunk is before the arm (s), and how much of it is over when the spell leaves the hand; and when one does that was held back, since who lets it go waits for it: the arm is all but out by then */
const LEADS = 0.09, LEAVES = 1, LOOSED = 0.8;
/** how much further out each hand is where both do the same (arm's lengths) */
const APART = 0.13;
/** how much longer a hand takes to give back that goes across the body for it; and how much of the way to its breast one gives back that has nothing to draw */
const ACROSS = 2, GIVES = 0.45;
/** from so long after the blow on another spell may begin (s) */
const NEXT = 0.16;
/** a hand that lies on the back is not before the body sooner than this (s) */
const ROUND = 0.5;

const LEGS: readonly Part[] = [ 'leftLeg', 'rightLeg' ];
/** how much of a captured striker's drive is seen in an adept, who is no striker (a share of it) */
export const POWER = 0.65;
/** what a body does for each, and how much of it: whoever opens his arms, or holds something out, does less than who strikes */
const DRIVEN: Readonly<Record<Spell[ 'cast' ], readonly [ keyof typeof DRIVES, number ]>> = { point: [ 'thrust', 1 ], push: [ 'shove', 1 ], sweep: [ 'sweep', 1 ], raise: [ 'heave', 1 ], lift: [ 'heave', 0.6 ], spread: [ 'heave', 0.5 ], seal: [ 'thrust', 0.35 ] };
/** how much of it is seen in the smallest spell, and how much more in the greatest: a finger's spell is flicked off, a great one takes all of him */
const SMALL = 0.42, GREAT = 0.58;
/** and of that, where both hands let go: his breast has to stay before them */
const BOTH = 0.5;
/** how much a spell grows in a second that is held back (of its size) */
const GROWS = 0.45;
/** how long a body takes to stand again as it stood (s) */
const HOME = 1.3;
/** how much of a pose's own turning is left where the body turns by itself */
const LESS = 0.55;

type Beat = 'draw' | 'back' | 'blow' | 'stays' | 'home';

export class Casting {

	readonly doing: Doing = { left: null, right: null, trunk: null, up: 0, opens: 0 };
	spell: Spell | null = null;
	/** seconds since the last spell was over */
	idle = 99;
	/** which of the hands lie on the back (the left, the right) */
	readonly behind: [ boolean, boolean ] = [ false, false ];
	private waits: Spell | null = null;
	private beat: Beat = 'home';
	private time = 0;
	private leaves = 0;
	// how long the blow takes, and what the hand gives back before it (s; 0: nothing)
	private quick = 0;
	private back = 0;
	private over = LEAVES;
	private gone = false;
	/** how long it is held back by now (s) */
	charged = 0;
	private side: 1 | - 1 = - 1;
	private turned = false;
	// what it is that the body still comes home from, and since when (s, as `time`)
	private driven: keyof typeof DRIVES | null = null;
	private homes = Infinity;
	private strokes = 0;
	/** how much of a person's drive is seen in this spell, by how great it is (0 to 1) */
	private strength = 0;
	private readonly random: () => number;
	private readonly manner: Pick<Manner, 'casts' | 'draws' | 'carriage' | 'moves'>;

	constructor( random: () => number, manner: Pick<Manner, 'casts' | 'draws' | 'carriage' | 'moves'> = MAN ) {

		this.random = random;
		this.manner = manner;

	}

	/** A spell is in his hand, or waits for the one before. */
	get holds(): boolean { return this.spell !== null && ! this.gone || this.waits !== null; }
	/** The hand it is let go with (1 the left, -1 the right). */
	get hand(): 1 | - 1 { return this.side; }

	/** A spell to be let go: at once, or as soon as the one before is out of the hand. */
	begin( spell: Spell ): void { this.waits = spell; }

	/** It comes to nothing (one is struck). */
	stop(): void {

		this.waits = this.spell = null;
		Object.assign( this.doing, { left: null, right: null, trunk: null, up: 0, opens: 0 } );
		this.beat = 'home';
		this.homes = Math.min( this.homes, this.time );

	}

	/** What the body does for it now. */
	drives( drive: Drive, dt: number ): void {

		const { driven, strength, time, leaves, homes } = this, left = 1 - smooth( ( time - homes ) / HOME );
		drive.step( dt, this.strokes, driven && strength > 0 && left > 0 ? { keys: DRIVES[ driven ], time: time - leaves, begun: leaves, side: this.side, by: strength, left } : null );

	}

	/** One step; whether the spell leaves the hand in it. */
	step( dt: number, flow: Flow, charge = false ): boolean {

		// (held back at the end of his giving back, whatever he had to draw together before that: let go, nothing is left to do but the blow. It is as great then as it has become)
		const held = charge && ! this.turned && this.spell !== null && this.time + dt >= this.leaves - this.quick * this.over - LEADS;
		if ( held ) {

			this.charged += dt;
			this.spell = { ...this.spell!, size: Math.min( this.spell!.size + GROWS * dt, 1 ) };
			this.strength = this.strongly( this.spell );

		} else this.time += dt;
		if ( ! this.spell ) this.idle += dt;
		const { waits } = this;
		if ( waits && ( ! this.spell || this.beat === 'home' || this.gone && this.time > this.leaves + NEXT ) ) this.start( waits, flow, charge );
		const { spell, doing } = this;
		if ( ! spell ) return false;
		const cast: Cast = this.manner.casts[ spell.cast ], { quick, back } = this, blow = this.leaves - quick * this.over;
		if ( this.beat === 'draw' && this.time >= blow - back * 0.8 ) {

			this.beat = 'back';
			this.gives( cast, spell, flow, back * 1.25 );

		}
		if ( ! this.turned && this.time >= blow - LEADS ) {

			this.turned = true;
			doing.trunk = this.sided( cast.trunk, 0.55 + 0.6 * spell.size );
			doing.up = cast.up ?? 0;
			doing.opens = ( cast.opens ?? 0 ) * spell.size;
			flow.go( [ 'trunk', 'hips' ], quick * 1.1 + LEADS );
			flow.go( LEGS, quick * 1.6 + 0.12 );
			flow.go( [ 'head' ], quick * 1.5 + 0.05 );

		}
		if ( this.beat === 'back' && this.time >= blow ) {

			this.beat = 'blow';
			this.hold( cast.hand, cast.other, spell, flow, quick, 1 );

		}
		let leaves = false;
		if ( ! this.gone && this.time >= this.leaves ) leaves = this.gone = true;
		if ( this.beat === 'blow' && this.time >= blow + quick * 1.2 ) {

			// (the arm that was thrown out gives a little, as it does by its own weight)
			this.beat = 'stays';
			this.hold( settled( cast.hand ), cast.other && settled( cast.other ), spell, flow, 0.7, 1.1 );
			doing.trunk = this.sided( cast.trunk, 0.4 + 0.4 * spell.size );
			flow.go( [ 'trunk', 'hips' ], 0.8 );

		}
		if ( this.beat === 'stays' && this.time >= this.leaves + ( spell.stays ?? 0.3 + 0.7 * spell.size ) && ! this.waits ) {

			this.beat = 'home';
			this.homes = this.time;
			this.spell = null;
			this.idle = 0;
			Object.assign( doing, { left: null, right: null, trunk: null, up: 0, opens: 0 } );
			flow.go( [ 'trunk', 'hips', 'head', ...LEGS ], 1.2 );

		}
		return leaves;

	}

	// How much of his body goes with it.
	private strongly( { cast, size, hand }: Spell ): number { return Math.min( POWER * DRIVEN[ cast ][ 1 ] * ( SMALL + GREAT * size ) * ( hand === 'both' ? BOTH : 1 ) * this.manner.moves.drives, 1 ); }

	private start( spell: Spell, flow: Flow, charge: boolean ): void {

		const cast: Cast = this.manner.casts[ spell.cast ], { doing } = this, from = cast.from ?? ( spell.draw ? this.manner.draws[ spell.draw ].hand : null );
		// (a blow that comes from further off begins sooner)
		const quick = Math.max( cast.quick * ( 0.88 + 0.3 * spell.size ), from ? THROWS * Math.sqrt( apart( from, cast.hand ) ) : 0 );
		this.strokes ++;
		this.driven = DRIVEN[ spell.cast ][ 0 ];
		this.strength = this.strongly( spell );
		this.charged = 0;
		this.homes = Infinity;
		this.spell = spell;
		this.waits = null;
		this.time = 0;
		this.gone = this.turned = false;
		this.side = spell.hand === 'both' ? ( this.random() < 0.5 ? 1 : - 1 ) : spell.hand === 'left' ? 1 : - 1;
		this.over = charge ? LOOSED : LEAVES;
		const out = this.side > 0 ? doing.left : doing.right, back = spell.draw || out || cast.from ? ( 0.13 + 0.17 * spell.size ) * ( cast.from ? ACROSS : 1 ) : 0;
		this.leaves = Math.max( spell.time * ( 0.96 + 0.08 * this.random() ), quick * this.over + back * 0.8, ( spell.hand !== 'right' && this.behind[ 0 ] || spell.hand !== 'left' && this.behind[ 1 ] ) ? ROUND : 0 );
		this.back = back;
		this.quick = back ? quick : this.leaves / this.over;
		if ( doing.opens ) flow.go( LEGS, 0.6 );
		doing.up = doing.opens = 0;
		const long = this.leaves - this.quick * this.over - back * 0.8;
		if ( ! spell.draw || long < 0.2 ) {

			// (with no time to draw anything together, the hand only gives back a little)
			this.beat = 'back';
			if ( back ) this.gives( cast, spell, flow, Math.max( long + back, 0.2 ) );
			return;

		}
		const draw: Draw = this.manner.draws[ spell.draw ], time = Math.min( Math.max( long * 1.15, 0.35 ), 1.8 );
		this.beat = 'draw';
		this.hold( draw.hand, spell.draw === 'between' ? draw.other : spell.hand === 'both' ? draw.hand : draw.other, spell, flow, time, 1.1, true );
		doing.trunk = this.sided( draw.trunk, 0.6 + 0.5 * spell.size );
		flow.go( [ 'trunk', 'hips', 'head' ], time );

	}

	// The hand gives back before it goes out: a little away from where it is to go, or to where a stroke across begins.
	private gives( cast: Cast, spell: Spell, flow: Flow, time: number ): void {

		const draw: Draw = this.manner.draws[ spell.draw ?? 'breast' ], { doing } = this, by = spell.draw ? 0.1 + 0.14 * spell.size : - GIVES;
		const back = ( hand: HandPose, to: HandPose ): HandPose => ( { ...between( hand, to, - by ), shape: to.shape } );
		const hand = cast.from ? spell.draw ? cast.from : between( cast.from, cast.hand, 0.3 ) : back( draw.hand, cast.hand ), both = spell.hand === 'both';
		this.hold( hand, both ? back( draw.other ?? draw.hand, cast.hand ) : draw.other, spell, flow, time, 1, true );
		doing.trunk = this.sided( { bow: - cast.trunk.bow * 0.4, aside: 0, turn: - cast.trunk.turn * 0.55 }, 0.5 + 0.6 * spell.size );
		flow.go( [ 'trunk', 'hips', 'head' ], time );

	}

	// The hands told what to be, and in how long; the hand itself comes a little after its arm.
	private hold( hand: HandPose, other: HandPose | null, { hand: which, shape }: Spell, flow: Flow, time: number, after: number, drawing = false ): void {

		const { doing, side } = this, own: HandPose = drawing ? hand : { ...hand, shape: shape ?? hand.shape, at: which === 'both' ? [ hand.at[ 0 ] + APART, hand.at[ 1 ], hand.at[ 2 ] ] : hand.at }, second = which === 'both' && ! drawing ? own : other;
		doing.left = side > 0 ? own : second;
		doing.right = side > 0 ? second : own;
		for ( const s of [ 'left', 'right' ] as const ) {

			if ( ! doing[ s ] ) continue;
			// (the hand that only goes along is in no hurry)
			const slow = ( s === 'left' ) === ( side > 0 ) || which === 'both' ? 1 : 1.5;
			flow.go( [ `${ s }Arm` as Part ], time * slow );
			flow.go( [ `${ s }Hand` as Part ], time * slow * this.manner.carriage.wrists * after );
			flow.go( [ `${ s }Fingers` as Part ], Math.max( time * slow * 0.8, 0.09 ) );

		}

	}

	private sided( { bow, aside, turn }: TrunkPose = NONE, by: number ): TrunkPose {

		if ( this.driven ) by *= 1 - LESS * this.strength;
		return { bow: bow * by, aside: aside * by * this.side, turn: turn * by * - this.side };

	}

}

/** how far a shoulder has to come round from one place of its hand to another (rad) */
const apart = ( { at: a }: HandPose, { at: b }: HandPose ): number => Math.acos( ( a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ] ) / Math.hypot( ...a ) / Math.hypot( ...b ) );
/** a hand that much of the way from one place to another */
const between = ( from: HandPose, to: HandPose, by: number ): HandPose => ( { ...from, at: [ 0, 1, 2 ].map( ( k ) => mix( from.at[ k ], to.at[ k ], by ) ) as unknown as HandPose[ 'at' ] } );
const settled = ( hand: HandPose ): HandPose => ( { ...hand, at: [ hand.at[ 0 ] * 0.97, hand.at[ 1 ] * 0.95 - 0.045, hand.at[ 2 ] * 0.93 ] } );

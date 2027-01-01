import { BENDS, COUNT, FLESH, J, PERSON, QUAT, HAND_SHAPES, decay, gapFrom, shaped, type BodyFigure, type ShapeName } from '../motion/index.ts';
import { Asked } from './Asked.ts';
import { Acts } from './Acts.ts';
import { Breath } from './Breath.ts';
import { Casting, POWER } from './Casting.ts';
import { Clear } from './Clear.ts';
import { newCommand, type Command, type Move, type Spell, type Vec } from './Command.ts';
import { Drive } from './Drive.ts';
import { Flight, wrap, type Solids } from './Flight.ts';
import { Flow, type Part } from './Flow.ts';
import { DEG, X, Y, Z, clamp, mix, mixLeg, putHand, putLeg, smooth, turned } from './Hands.ts';
import { Leap } from './Leap.ts';
import { GRIP, Moving, STANCES, type MoveKeys, type MoveName } from './Moves.ts';
import { CATCH, FEET, MAN, STRUCK, type ActName, type EaseName, type Feet, type HandPose, type LegPose, type Manner } from './Poses.ts';
import { Spring } from './Spring.ts';
import { AT, EACH, FINGERS, LIMB, LIMBS, T, TOES, about, atLeast, copyStance, facing, jointsOf, newJoints, newStance, reachFor, reaches, square, unit, type Joints, type Stance, type V3 } from './Stance.ts';
import { ANKLE, CALM, Planted, SURE, solesOf, tread } from './Tread.ts';
import { EDGE, STEP_UP, Walk, standing } from './Walk.ts';

// An adept: a body that walks, takes to the air, stands on a sword, sits, lets spells go and is struck, as it is told to.
//
// Each step says anew what the body is to be, in four layers, none of which knows the others:
//
// - where it is and how it goes (Flight.ts; on its feet, Walk.ts and Leap.ts);
// - what carries it, read off that: legs that hang or trail, that stand on something, that are crossed, or a walk;
// - what the hands are at (Casting.ts, a guard), whatever carries it;
// - what is never still: breath, the look, what a blow leaves.
//
// Whichever of them changes its mind says how long the change may take, and the flow does the rest (Flow.ts).
//
// It is worked out in steps of its own, so it is the same whatever the frame rate, and shown between two of them.

export const STEP = 1 / 120;

export type Carried = 'feet' | 'air' | 'sword' | 'seat' | 'struck';
/** how the hands are when there is nothing to do (Poses.ts) */
export type Ease = EaseName;

/** What a body tells of itself: a spell leaves its hand. */
export interface Release { spell: Spell; from: Vec; way: Vec; side: 1 | - 1 }

/** (`manner`: how it bears itself in all it does, Poses.ts, and `ease` how its hands are if not as that has them; `afoot`: it comes down to the ground and walks there;
 * else it never does) */
export interface AdeptOptions { manner?: Manner; ease?: Ease; seed?: number; afoot?: boolean }

const ARMS: readonly Part[] = [ 'leftArm', 'rightArm', 'leftHand', 'rightHand', 'leftFingers', 'rightFingers' ], LOW: readonly Part[] = [ 'hips', 'seat', 'trunk', 'leftLeg', 'rightLeg' ];
/** how much further from the hips the middle of a body is than they are, up (legs): it leans about that */
const MIDDLE = 0.14;
/** how long one who is struck down goes helpless (s), and from when on he opens again */
const HELPLESS = 1, OPENS = 0.55;
/** for how long after the last of it one who fought is still ready (s) */
const READY = 7;
/** how far to the side he looks at the most who flies that way (rad) */
const SIDEWAYS = 0.75;
/** how much of how far he lies into a bend his head does: as much as his chest, or his neck is bent the other way */
const LIES_TOO = 1;
/** how far off its chest a body aims at most (rad) */
const AIMS = 1.15;
/** how fast an arm goes round after what it aims at, at most (rad/s), and how long it takes to have half of what it is late by for that (s) */
const ROUND = 5, LATE = 0.25;
/** how soon the hands of who sits down are before him, and how long they stay there (s): until his thighs are down, or a hand that comes from behind him
 * meets the one that comes up */
const GATHERS = 0.55, GATHERED = 0.8;
/** how far a neck and what it carries turn at most (rad) */
const NECK = 1.35;
/** how badly he is hurt for it to be seen in how he sits, once it is and until it is (0 to 1) */
const WEAK = [ 0.4, 0.6 ];
/** how long a hand on a knee takes to be turned over (s) */
const TURNS_OVER = 2.2;
/** how long he takes at the most and at the least to have his legs under him who comes down onto them (s), and how fast he is at the ground (m/s) */
const COMES_DOWN = 0.34, HASTENS = 0.18, LIGHTLY = 1.5;
/** how fast he goes at the most, over what his legs do, who slips out of the way on his feet (m/s); how long that lasts, how soon he is as fast and from when on he slows down (s); and
 * for how long nothing touches him meanwhile */
const SLIPS = 11.5, SLIP = 0.36, SLIPS_OFF = 0.05, SLOWS = 0.08, UNTOUCHED = 0.26;
/** the ways out that were captured: ahead, to the left, back, to the right, as his body faces */
const WAYS_OUT = [ 'slipsAhead', 'slipsLeft', 'slipsBack', 'slipsRight' ] as const satisfies readonly MoveName[];
/** how high over the ground he is at the most as he begins to come down onto it (m), and how fast he comes down at the least for that (m/s) */
const REACHES = 1.4, FALLS = 0.5;
/** how near the ground he stands on it who comes to it without a fall (m), and how fast he goes up at the least who does not (m/s) */
const TOUCHES = 0.015, RISES = 0.05;
/** how fast the ground goes from under one who flies over its edge (m/s) */
const ENDS = 1.5;
/** from how high over the ground on he sits wholly on nothing (m) */
const FLOATS = 0.5;
/** how far behind his crossed feet he sits on the ground (legs): he goes down behind them, and gets up over them. And how far he bows over them on the way, down or up
 * (degrees), how quickly he does (1/s), and for which share of the way: he would fall on his back */
const BEHIND = 0.29, BOWS = 30, BOWS_IN = 7, BOWED = 0.5, GETS_UP = 1.1, UNCROSSED = 0.5;
/** how quickly his feet have to do with the ground as another stance has them (1/s) */
const TREADS = 10;
/** how high the lower of his soles is at the most over where he stands for his legs to be under him (legs) */
const UNDER = 0.16;
/** and how fast he puts them down at the most (legs/s) */
const PUTS_DOWN = 1.5;
/** how fast his feet go at the most, as he has them, who stands without a fall (m/s) */
const SWAYS = 0.6;
/** how long who has come down takes to stand as he does (s) */
const STANDS = 0.4;
/** how long it takes for the ground to stop feet no more that come on a sword or under him, and to stop them again (s) */
const MINDS = 0.2;
/** the share of the time he takes to stand as he did in which his hands are back: a hand on a knee leaves it before that comes up under it */
const LETS_GO = 0.75;

/** how much of what a captured arm does beside the one that strikes is seen */
const ALONG = 0.6;
/** from how near on he goes to whom he strikes at (m) */
const NEARS = 4.5;
/** what he guards himself with as he stands: a blade if he has one, or both arms; who walks has only his hands for it */
const GUARDS: Readonly<Record<'blade' | 'bare', Move>> = { blade: { name: 'parry', held: true }, bare: { name: 'wards', held: true } };
/** how long who did something with his whole body still steps to where he stands as surely (s) */
const STEADIES = 0.7;
/** from what pace on who runs has his blade behind him (m/s) */
const DRAGS = 2.6;
/** how fast he goes who keeps his eyes on someone (of a walk); how much of the way from them to where he goes his hips are turned, and as he casts, and how far at the most (rad); and from how far
 * round on he goes there backward, and until when (rad) */
const JOGS = 2.2, HIPS_GO = [ 0.62, 0.28 ] as const, HIPS_MOST = 0.98, BACKWARD = [ 1.6, 2 ] as const;
/** how soon after he was at something else he stands ready with his blade again (s) */
const RETURNS = 0.25;
const NEITHER = [ false, false ] as const;
/** how soon he comes to rest who is pushed along on his feet or his back (1/s) */
const SLIDES = 4.5;
/** how hard a blow is for him to step back by it, and to double up, of one that throws him down; and how far he is turned to it at the most (rad) */
const STAGGERS = 0.5, DOUBLES = 0.78, TURNS_TO = 1.2;
/** and for how long he does not begin to anew, of many that come together (s) */
const GIVES = 0.35;
const LOWER: readonly Part[] = [ 'hips', 'seat', 'trunk', 'head', 'leftLeg', 'rightLeg' ], LEFT: readonly Part[] = [ 'leftArm', 'leftHand', 'leftFingers' ], RIGHT: readonly Part[] = [ 'rightArm', 'rightHand', 'rightFingers' ], ALL: readonly Part[] = [ ...LOWER, ...LEFT, ...RIGHT ];
const { fromVector, mul, seenFrom, toVector, turn } = QUAT;
const _q = new Float64Array( 4 ), _r = new Float64Array( 4 ), _v = new Float64Array( 3 ), _w = new Float64Array( 3 ), _turned = new Float64Array( 4 ), _heads = new Float64Array( 8 );

function seeded( seed: number ): () => number {

	let s = seed >>> 0 || 1;
	return () => {

		s = Math.imul( s ^ s >>> 15, 1 | s ) + 0x6D2B79F5 >>> 0;
		s ^= s + Math.imul( s ^ s >>> 7, 61 | s );
		return ( ( s ^ s >>> 14 ) >>> 0 ) / 4294967296;

	};

}

/** The share of a turn (rad) that something does which goes no further than `most`: all of it at first, and the less again the more it is right behind,
 * where one way round is as near as the other. */
const within = ( wide: number, most: number ): number => wide < 1e-6 ? 1 : most / wide * Math.sin( Math.min( wide / most, Math.PI / 2 ) ) * ( 1 - smooth( ( wide - most * Math.PI / 2 ) / ( Math.PI - most * Math.PI / 2 ) ) );
export class Adept {

	carried: Carried = 'air';
	readonly flight = new Flight();
	readonly casting: Casting;
	private readonly drive = new Drive();
	/** what it does with its whole body */
	readonly moving: Moving;
	private readonly asked = new Asked();
	private moved = 99;
	private holding = false;
	// how much he looks at anything, who may just be thrown down
	private minded = 1;
	// what a blow has him slide by still (m/s)
	private readonly slides = { x: 0, z: 0 };
	/** whether it has a blade in its right hand */
	armed = false;
	/** which of a move's blows falls in this step */
	blow: { name: MoveName; index: number } | null = null;
	/** how the thing it stands on is turned, in the space it faces ahead in (x, y, z, w) */
	readonly mount = Float64Array.of( 0, 0, 0, 1 );
	/** whether something is under its feet, and how much of it is there (0 to 1) */
	mounted = 0;
	/** how far its guard is up (0 to 1) */
	guarded = 0;
	ease: Ease;
	readonly manner: Manner;
	/** how badly it is hurt (0 to 1), as the game has it: it sits and breathes by that */
	hurt = 0;
	/** what leaves its hand in this step */
	release: Release | null = null;

	private readonly body: BodyFigure;
	/** how it goes about on its feet (null: it never does) */
	private readonly ground: Walk | null;
	private readonly flow = new Flow();
	private readonly acts: Acts;
	private readonly clear = new Clear();
	private readonly stance = newStance();
	private readonly drawn = newStance();
	private readonly now: Joints = newJoints();
	private readonly was: Joints = newJoints();
	private readonly out: Joints = newJoints();
	// where its legs are to be, for a hand that lies on one
	private readonly seated: Joints = newJoints();
	private readonly base = { x: 0, y: 0, z: 0, turn: 0 };
	private readonly before = { x: 0, y: 0, z: 0, turn: 0 };
	private readonly shapes = new Map<ShapeName | null, Float64Array>();
	private readonly hands: [ string, string ] = [ '', '' ];
	private readonly random: () => number;
	private readonly phase: number;
	private clock = 0;
	/** how it gets off the ground and onto it */
	private readonly leap: Leap;
	/** for how long it still slips out of the way on its feet (s), which way (world), and how it faces meanwhile (null: as it looks) */
	private slips = 0;
	private readonly way = { x: 0, z: 0 };
	private slipsTo: number | null = null;
	/** he goes backward from whom he looks at */
	private backs = false;
	private helpless = 0;
	private ready = 0;
	// what trails: each leg ahead and aside (degrees), and the hands (arm's lengths)
	private readonly trails = [ new Spring( 2, 7.6, 0.5 ), new Spring( 2, 6.5, 0.46 ) ] as const;
	private readonly drifts = [ new Spring( 3, 9, 0.6 ), new Spring( 3, 8.1, 0.55 ) ] as const;
	// what a blow leaves: bowed, aside, turned (degrees); how far the knees give (legs); where it looks (rad, as the body faces, and whether it does)
	private readonly shaken = new Spring( 3, 13, 0.42 );
	/** how far the ground has each foot up (legs) */
	private readonly bent = new Float64Array( 2 );
	private readonly knees = new Spring( 1, 14, 0.62 );
	private readonly looks = new Spring( 3, 12, 1 );
	/** how far his head lies into a bend with him (rad) */
	private readonly tilts = new Spring( 1, 16, 1 );
	private rounds = 0;
	private readonly face = new Spring( 1, 7, 1 );
	private seats = 0;
	// whether it is hurt so badly that it sits so, and how much of that is seen yet (0 to 1)
	private weak = false;
	private readonly weighs = new Spring( 1, 1.2, 1 );
	private readonly breath: Breath;
	// how far round and up its chest goes along with where it looks (rad): that may leap, and a chest does not
	private readonly follows = new Spring( 2, 15, 1, 60 );
	private floor = 0;
	// for how long it has been on its feet (s)
	private stood = 0;
	private readonly soles = new Float64Array( 2 );
	// how high they were before, over that, as another stance had them
	private readonly trod = new Float64Array( 2 );
	// how far he bows over his feet as he sits down or gets up, and how long he still does (s)
	private readonly bow = new Spring( 1, BOWS_IN, 1 );
	private bows = 0;
	private treads = false;
	private readonly planted = new Planted();
	// how much the ground stops its feet (0 to 1)
	private minds = 1;
	// it is on its feet, and they are not on the ground yet
	private comes = false;
	// until they are (s), and how high over it they are meanwhile (m)
	private until = 0;
	private over = 0;
	// how low it stands on what it rides (0 to 1), and how steeply that goes up (rad)
	private readonly lows = new Spring( 2, 7, 0.85 );
	// how fast it goes up (m/s) and how hard it is stopped (0 to 1), as its legs have it
	private readonly climbs = new Spring( 2, 14, 1 );
	private guarding = 0;
	private fleet = false;
	// how fast it went over the ground in the last step, and turned (m/s, rad/s)
	private readonly going = { x: 0, z: 0, turn: 0 };
	// the way it aims: round and up, as its body has it (rad), and as a turn, as its chest sees it
	private readonly points = new Spring( 2, 44, 1, 90 );
	private readonly aims = Float64Array.of( 0, 0, 0, 1 );
	private readonly asks = new Float64Array( 3 );
	private readonly late = new Float64Array( 3 );
	private readonly lates = new Float64Array( 3 );
	// the side that comes first on a sword
	private readonly lead: 1 | - 1 = 1;

	constructor( body: BodyFigure, { manner = MAN, ease = manner.ease, seed = 1, afoot = true }: AdeptOptions = {} ) {

		this.body = body;
		this.manner = manner;
		this.ease = ease;
		this.random = seeded( seed * 7919 + 13 );
		this.phase = this.random() * 100;
		this.breath = new Breath( this.phase );
		this.casting = new Casting( this.random, manner );
		this.acts = new Acts( manner.acts );
		this.moving = new Moving( manner );
		this.ground = afoot ? new Walk( body, manner.strides, this.phase ) : null;
		this.leap = new Leap( body.leg, body.offsets, standing( manner.strides ) );

	}

	/** Its place: where its feet are, or would be. */
	get at(): Readonly<Vec> { return this.base; }
	get turn(): number { return this.base.turn; }
	/** it has the ground under its feet: it may be on them, and not down yet */
	get down(): boolean { return this.carried === 'feet' && ! this.comes; }
	/** what it does on its feet (Poses.ts `ACTS`) */
	get doing(): ActName | null { return this.acts.doing; }
	/** how fast it goes, on its feet or not (m/s) */
	get pace(): number { return this.carried === 'feet' ? Math.hypot( this.going.x, this.going.z ) : this.flight.pace; }

	// (who is told to stop runs on for a moment, and who is told to go stands still for one)
	private stays( slow: number ): boolean { return Math.max( this.ground!.pace, this.pace ) < slow; }

	/** It is set down there, standing on the ground or hanging in the air. */
	place( at: Vec, heading: number, room: Solids ): void {

		const floor = this.floor = room.ground( at.x, at.z );
		this.flight.place( at, heading );
		this.casting.stop();
		// (who lay there, too, stands up in his new place)
		this.moving.stops();
		this.acts.reset();
		this.helpless = this.ready = this.mounted = this.guarded = 0;
		this.leap.reset();
		this.planted.reset();
		this.trod.fill( 0 );
		this.treads = false;
		this.bows = 0;
		this.bow.reset( 0 );
		this.slips = 0;
		this.asked.done();
		for ( const s of [ ...this.trails, ...this.drifts, this.lows, this.climbs, this.points, this.shaken, this.knees, this.looks, this.tilts, this.follows, this.face ] ) s.reset( ...Array.from( s.at, () => 0 ) );
		for ( const a of [ this.asks, this.late, this.lates ] ) a.fill( 0 );
		this.looks.at[ 2 ] = 1;
		this.seats = 0;
		this.weak = this.hurt > WEAK[ 1 ];
		this.weighs.reset( this.weak ? 1 : 0 );
		this.breath.settle( 'still' );
		this.hands[ 0 ] = this.hands[ 1 ] = '';
		this.carried = this.ground && at.y < floor + 0.05 ? 'feet' : 'air';
		this.stood = STANDS;
		this.minds = 1;
		this.comes = false;
		if ( this.carried === 'feet' ) this.ground!.put( { ...at, y: floor }, heading, room );
		Object.assign( this.base, at, { turn: heading } );
		Object.assign( this.before, this.base );
		this.flow.cut();
		this.clear.cut();
		// (so that it is somehow before it is told anything)
		this.step( { ...newCommand(), look: { yaw: heading, pitch: 0 } }, room );
		// (and it was no other way before)
		this.was.turns.set( this.now.turns );
		this.was.places.set( this.now.places );
		this.was.bends.set( this.now.bends );
		Object.assign( this.before, this.base );

	}

	/** Something strikes it. `by`: the push (m/s): a light one shakes it, one of more than `heavy` throws it. */
	strike( by: Vec, heavy = 9 ): void {

		const hard = Math.hypot( by.x, by.y, by.z ), { heading } = this.flight, s = Math.sin( this.base.turn ), c = Math.cos( this.base.turn ), left = by.x * c - by.z * s, ahead = by.x * s + by.z * c;
		this.ready = READY;
		const { name, time } = this.moving, gives = ( name === 'recoils' || name === 'hurt' || name === 'staggers' ) && time < GIVES;
		if ( hard < heavy && hard > heavy * STAGGERS && this.down && this.ground && ! this.lies && ! gives ) {

			// (it has him step back)
			this.casting.stop();
			this.asked.done();
			this.faces( Math.atan2( - by.x, - by.z ) );
			this.moving.begins( ahead > 0 ? 'staggers' : hard < heavy * DOUBLES ? 'recoils' : 'hurt', this.random() < 0.5, 1.2 );
			this.holding = false;
			this.flow.go( ALL, 0.16 );
			this.hands.fill( 'move' );
			this.planted.anew();
			this.slides.x = by.x * 0.3;
			this.slides.z = by.z * 0.3;
			return;

		}
		if ( hard < heavy ) {

			// (the trunk gives, more to where it is struck than back)
			this.shaken.rate[ 0 ] += clamp( ahead * 34, - 260, 260 );
			this.shaken.rate[ 1 ] += clamp( left * 34, - 260, 260 );
			this.shaken.rate[ 2 ] += ( this.random() - 0.5 ) * hard * 30;
			this.knees.rate[ 0 ] += hard * 0.06;
			if ( this.carried !== 'feet' && this.carried !== 'seat' ) this.flight.struck( { x: by.x * 0.35, y: by.y * 0.35, z: by.z * 0.35 }, false );
			return;

		}
		// (who stands goes down by it: on his back from before, on his face from behind; and lies, and gets up)
		if ( this.down && this.ground && by.y < hard * 0.55 ) {

			const back = ahead <= 0, to = Math.atan2( back ? - by.x : by.x, back ? - by.z : by.z );
			this.casting.stop();
			this.asked.done();
			this.faces( to );
			this.moving.begins( back ? 'fallsBack' : 'fallsAhead', this.random() < 0.5, 1.25, this.flow.shown.numbers[ AT + 1 ] );
			this.holding = false;
			this.flow.go( ALL, this.moving.time > 0 ? 0.38 : 0.2 );
			this.hands.fill( 'move' );
			this.planted.anew();
			this.slides.x = by.x * 0.45;
			this.slides.z = by.z * 0.45;
			return;

		}
		// (he is thrown back by it, and faces where it came from)
		this.leave();
		// (who has begun to open again folds up from further off)
		this.carry( 'struck', this.carried === 'struck' ? 0.36 : 0.24 );
		this.casting.stop();
		this.flow.go( ARMS, 0.36 );
		this.helpless = HELPLESS;
		this.flight.faces = Math.hypot( by.x, by.z ) > 1 ? heading + clamp( wrap( Math.atan2( - by.x, - by.z ) - heading ), - 0.9, 0.9 ) : heading;
		this.flight.struck( by, true );

	}

	/** How it is, one `STEP` on. */
	step( command: Command, room: Solids ): void {

		const dt = STEP, { flight, casting, flow, stance, base } = this;
		this.clock += dt;
		this.weak = this.hurt > WEAK[ this.weak ? 0 : 1 ];
		this.weighs.step( dt, this.weak ? 1 : 0 );
		this.breath.step( dt, this.carried !== 'seat' ? 'still' : this.weak ? 'hurt' : 'calm' );
		this.going.x = ( base.x - this.before.x ) / dt;
		this.going.z = ( base.z - this.before.z ) / dt;
		this.going.turn = wrap( base.turn - this.before.turn ) / dt;
		Object.assign( this.before, base );
		this.release = null;
		// (who has just done something with his whole body has his feet under him before he sits down)
		this.change( this.steadies && command.sit && this.carried === 'feet' ? { ...command, sit: false } : command, room );
		for ( const k of [ 'turns', 'places', 'bends' ] as const ) this.was[ k ].set( this.now[ k ] );

		this.armed = command.armed;
		this.moves( command );
		const { moving } = this;

		// where it is
		const does = moving.name !== null && ! moving.isStance, busy = casting.spell !== null || command.guard || does, faces = busy || this.ready > 0 && Math.hypot( command.go.x, command.go.z ) > 0.1, seated = this.carried === 'seat';
		if ( this.carried === 'feet' ) this.walk( moving.name ? { ...command, go: { x: 0, y: command.go.y, z: 0 }, fast: false } : command, room, busy );
		else flight.step( dt, command, room, { ride: this.carried === 'sword', faces, helpless: this.helpless > 0, still: seated, upright: busy ? 1 : 0, lands: this.lands( command, base.y - this.floor ) } );
		if ( moving.name && this.carried === 'air' ) {

			const { x, z } = this.gone();
			flight.at.x += x * dt;
			flight.at.z += z * dt;

		}
		this.helpless = Math.max( this.helpless - dt, 0 );
		this.ready = busy ? READY : Math.max( this.ready - dt, 0 );
		this.mounted = clamp( this.mounted + ( this.carried === 'sword' ? dt / 0.3 : - dt / 0.25 ), 0, 1 );
		if ( this.carried !== 'feet' ) {

			base.x = flight.at.x;
			base.y = flight.at.y;
			base.z = flight.at.z;
			base.turn = flight.heading;

		}
		// (the ground that ends under him is gone by and by: his feet were held up by it)
		this.floor = Math.max( room.ground( base.x, base.z ), Math.min( this.floor, base.y ) - ENDS * STEP );

		// what it is at (before all that goes by it: what changes and how long that may take are said in one step)
		const { asked: { spell } } = this;
		if ( spell && this.helpless <= 0 && moving.opens && this.slips <= 0 ) {

			if ( does ) this.ends( 0.35 );
			casting.begin( this.armed && spell.hand === 'right' ? { ...spell, hand: 'left' } : spell );
			this.asked.done();

		}
		this.hands.forEach( ( name, i ) => casting.behind[ i ] = name.endsWith( 'behind' ) );
		const leaves = casting.step( dt, flow, command.charge ), { acts } = this;
		acts.step( dt, command.act, this.idles( command, busy ), flow );
		casting.drives( this.drive, dt );

		// what carries it
		this.trail( dt );
		if ( this.carried === 'feet' ) {

			const { leap, ground, stance: { numbers }, manner: { closes } } = this, loose = this.shapeOf( 'loose' ), fist = this.shapeOf( 'fist' ), closed = ground!.runs * closes;
			ground!.stance( stance, leap.lower + clamp( this.knees.at[ 0 ], - 0.03, 0.3 ), acts.posture.sinks, this.drive.share > 0 ? this.drive : null );
			leap.lays( stance );
			if ( moving.name ) moving.lays( stance, this.body, 'ground', moving.isStance && this.drive.share > 0 ? this.drive : null );
			if ( acts.left?.on === 'thigh' || acts.right?.on === 'thigh' ) jointsOf( stance, { offsets: this.body.offsets }, this.seated );
			for ( let k = 0; k < BENDS; k ++ ) numbers[ FINGERS + k ] = mix( loose[ k ], fist[ k ], closed );

		}
		else if ( this.carried === 'sword' ) {

			this.stands();
			if ( moving.name ) moving.lays( stance, this.body, 'upper' );

		} else if ( this.carried === 'seat' ) {

			this.sits();
			jointsOf( stance, { offsets: this.body.offsets }, this.seated );

		}
		else if ( this.carried === 'struck' ) this.falls();
		else {

			this.hangs();
			if ( moving.name ) moving.lays( stance, this.body, 'air' );

		}

		this.bows = Math.max( this.bows - dt, 0 );
		this.bow.step( dt, this.bows > 0 ? BOWS : 0 );
		for ( const t of [ T.spine, T.chest ] ) {

			about( _q, 0, X, this.bow.at[ 0 ] * 0.5 * DEG );
			mul( stance.turns, t * 4, _q, 0, stance.turns, t * 4 );

		}

		this.driven();

		// what the hands are at
		this.hold( command );
		this.along();
		moving.points( stance, this.body, this.ahead( command ) );
		this.look( command, busy );
		this.breathe();
		flow.step( dt, stance );
		copyStance( flow.shown, this.drawn );
		this.minded = clamp( this.minded + ( ! moving.name || moving.keys.looks ? dt / 0.5 : - dt / 0.22 ), 0, 1 );
		if ( this.minded > 0 ) this.heads( this.drawn, smooth( this.minded ) );
		// (what a sword carries stands on that, and who sits has his legs under him)
		// (whose feet have left the ground has them for a moment as they were on it: they would be drawn up at a stroke)
		this.planted.step( dt, this.drawn, stance, this.body.offsets, this.body.leg, base, this.carried === 'feet' ? this.standing : null, this.moving.isStance ? CALM : this.steadies ? SURE : undefined );
		this.ground?.feet.forEach( ( { off }, i ) => this.planted.strays( i, off ) );
		// (nor does it matter to the ground at a stroke that they are to be elsewhere)
		const { soles, trod } = this, on = this.down || this.carried === 'seat' && this.base.y - this.floor < 0.04;
		if ( on ) {

			const [ l, r ] = soles;
			solesOf( stance, this.body.offsets, soles );
			if ( this.treads ) trod[ 0 ] += l - soles[ 0 ], trod[ 1 ] += r - soles[ 1 ], this.treads = false;
			for ( const i of [ 0, 1 ] ) soles[ i ] += trod[ i ] *= Math.exp( - dt * TREADS );

		}
		this.stood = clamp( this.stood + ( on ? dt : - dt * 2 ), 0, STANDS );
		this.minds = clamp( this.minds + ( this.carried === 'sword' ? - 1 : 1 ) * dt / MINDS, 0, 1 );
		// (a leg that the ground has bent stretches in its own time, though the ground is nothing to him any more. And who comes down to stand has laid his legs for it)
		const falls = this.carried === 'feet' ? 0 : Math.max( - this.flight.speed.y, 0 ) / this.body.leg;
		if ( this.minds > 0 || this.bent.some( ( by ) => by > 1e-4 ) ) tread( this.drawn, this.body.offsets, this.down ? 0 : ( this.floor - this.base.y ) / this.body.leg, falls, smooth( this.minds ), this.soles, this.stood / STANDS, this.bent, dt );
		this.clear.step( dt, this.drawn, this.body, this.now );
		if ( leaves ) this.release = this.leavesHand( command );

	}

	// He is turned to where a blow came from: what he looks like meanwhile goes on from how he stood (Flow.ts).
	private faces( to: number ): void {

		const { base, flow, now, was, ground } = this, by = clamp( wrap( to - base.turn ), - TURNS_TO, TURNS_TO );
		base.turn = wrap( base.turn + by );
		this.before.turn = wrap( this.before.turn + by );
		if ( ground ) ground.faces( base.turn );
		flow.rounds( - by );
		this.looks.at[ 0 ] = wrap( this.looks.at[ 0 ] - by );
		about( _q, 0, Y, - by );
		for ( const joints of [ now, was ] ) for ( let j = 0; j < COUNT; j ++ ) {

			mul( joints.turns, j * 4, _q, 0, joints.turns, j * 4 );
			turn( joints.places, j * 3, _q, 0, joints.places, j * 3 );

		}

	}

	// What he does with his whole body: whether another begins, and how far he goes by it.
	private moves( command: Command ): void {

		const { move, go, look, dodge, sit, act, guard, armed, aim } = command;
		const { moving, carried } = this, able = this.helpless <= 0 && carried !== 'struck' && carried !== 'seat' && ! this.leap.does && ! this.comes && this.bows <= 0;
		this.blow = null;
		this.moved += STEP;
		const { asked, casting } = this, leads = asked.move !== null && moving.leadsTo( asked.move.name );
		// (what is asked for while a cut is under way waits until that is done; and until a spell has left his hand)
		asked.step( STEP, command, this.down, leads || casting.holds );
		// (he guards himself with the whole of him)
		const wards = armed ? GUARDS.blade : GUARDS.bare, guards = guard && this.down && carried === 'feet' && ( armed || ! go.x && ! go.z ), next = asked.move ?? ( guards && ! asked.waits && ( ! moving.name || moving.isStance ) && ! casting.spell ? wards : null );
		if ( moving.name === wards.name ) this.holding = guards;
		if ( moving.name && ! able ) this.ends( 0.25 );
		// (a way out is open to him at once, but for the moment in which he strikes)
		else if ( asked.slip && able && moving.gives && this.slips <= 0 ) {

			this.slipsOut( asked.slip, look.yaw );
			return;

		}
		else if ( dodge && moving.name && moving.gives && ! this.down ) this.ends( 0.2 );
		// (who is sent elsewhere goes as soon as it lets him)
		else if ( moving.name && moving.opens && ! next && ! asked.slip && ( go.x || go.z || go.y > 0 || sit || act ) ) this.ends( 0.35 );
		// (who has nothing to fight any more stands as he does)
		else if ( moving.name === STANCES.bare && this.ready <= 0 ) this.ends( 0.9 );
		const into = next && able && ! casting.holds ? moving.into( next.name, STEP ) : null;
		if ( next && into !== null ) {

			const { name, mirrored = false, pace = 1, held = false } = next, again = moving.name !== null;
			this.holding = held;
			asked.done();
			casting.stop();
			moving.begins( name, mirrored, pace, Infinity, into[ 0 ] );
			if ( aim && this.carried === 'feet' ) this.nears( aim );
			this.flow.go( ALL, into[ 1 ] ?? ( again ? 0.2 : 0.26 ) );
			this.hands.fill( 'move' );
			this.planted.anew();

		} else if ( moving.name ) {

			if ( ! moving.step( STEP, move?.held ?? this.holding ) ) {

				const { follows, mirrored } = moving;
				moving.follows = null;
				const on = follows ?? ( this.down && carried === 'feet' && ( armed || this.ready > 0 ) ? STANCES[ armed ? 'blade' : 'bare' ] : null );
				if ( ! on ) this.ends( 0.55 );
				else if ( ! follows ) this.stances( on, 0.34 );
				else {

					moving.begins( on, mirrored );
					this.flow.go( ALL, 0.5 );
					this.planted.anew();

				}

			} else if ( moving.blow >= 0 ) this.blow = { name: moving.name, index: moving.blow };

			// (the blade has come into his hand, or gone from it)
			else if ( moving.isStance && moving.name !== STANCES[ armed ? 'blade' : 'bare' ] ) this.stances( STANCES[ armed ? 'blade' : 'bare' ], 0.5 );

		} else if ( able && this.down && carried === 'feet' && ! go.x && ! go.z && go.y <= 0 && ! asked.waits && ! sit && ! act && ! guard && ! casting.spell && this.moved > RETURNS && ( armed || this.ready > 0 && this.stays( 0.3 ) ) ) {

			// (who has a blade in his hand, and nothing to do with it yet, comes to stand ready; and so does he who fights without one)
			this.stances( STANCES[ armed ? 'blade' : 'bare' ], 0.6 );

		}

	}

	// He slips out of the way: as far as his legs would take him and a good deal farther, in no time. Who fights keeps his eyes on whom he fights; anyone else goes the way he faces.
	private slipsOut( { x, z }: { readonly x: number; readonly z: number }, yaw: number ): void {

		const { moving, way, base } = this, s = Math.sin( yaw ), c = Math.cos( yaw ), fights = this.armed || this.ready > 0 || ! ( x || z ), ahead = x || z ? z : - 1;
		way.x = - x * c + ahead * s;
		way.z = x * s + ahead * c;
		const to = Math.atan2( way.x, way.z ), off = wrap( to - ( fights ? yaw : to ) );
		this.slipsTo = fights ? null : to;
		this.slips = SLIP;
		this.asked.done();
		this.casting.stop();
		moving.begins( fights ? WAYS_OUT[ Math.round( off / ( Math.PI / 2 ) ) & 3 ] : Math.abs( wrap( to - base.turn ) ) > 2.2 ? 'slipsBack' : 'slipsAhead' );
		this.holding = false;
		this.flow.go( ALL, 0.13 );
		this.hands.fill( 'move' );
		this.planted.anew();

	}

	// He comes to stand as one does who fights.
	private stances( name: MoveName, seconds: number ): void {

		this.moving.begins( name );
		this.flow.go( ALL, seconds );
		this.hands.fill( 'move' );
		this.planted.anew();

	}

	// How much farther he goes than the performer did, to have whom he aims at where his blade or his foot gets to: who is too far off for that is left where they are.
	private nears( aim: Vec ): void {

		const { moving, base, body: { leg } } = this, { nears } = moving.keys, far = Math.hypot( aim.x - base.x, aim.z - base.z );
		if ( nears !== null && far < NEARS ) moving.lunge = Math.max( far / leg - nears - moving.ahead, - 0.35 );

	}

	private ends( seconds: number ): void {

		// (a hand that casts over how he stands goes on with it)
		const own = this.hands.map( ( at ) => this.moving.isStance && ! at.endsWith( 'move' ) );
		this.moving.stops();
		this.moved = 0;
		this.flow.go( LOWER, seconds );
		own.forEach( ( is, i ) => {

			if ( is ) return;
			this.flow.go( i ? RIGHT : LEFT, seconds );
			this.hands[ i ] = 'from move';

		} );
		this.planted.anew();

	}

	// The trunk of who lets something go comes after his hips; and the hips of who hangs in the air turn less, with nothing to turn against.
	private driven(): void {

		const { drive, stance: { turns } } = this;
		if ( drive.share <= 0 ) return;
		const hips = this.carried === 'feet' ? 1 : this.carried === 'air' ? 0.6 : 0.25;
		if ( hips < 1 ) {

			QUAT.partOf( _q, 0, drive.turns, 0, hips );
			mul( turns, 0, _q, 0, turns, 0 );

		}
		// (what he aims at stays where it is as his chest turns)
		about( _q, 0, Y, - drive.hips * hips - drive.chest );
		mul( this.aims, 0, _q, 0, this.aims, 0 );
		mul( turns, T.spine * 4, drive.turns, 4, turns, T.spine * 4 );
		mul( turns, T.chest * 4, drive.turns, 8, turns, T.chest * 4 );

	}

	// And the arm that has no part in it goes along.
	private along(): void {

		const { drive, casting: { spell }, stance: { numbers } } = this;
		if ( drive.share <= 0 || spell?.hand === 'both' || this.carried === 'seat' ) return;
		for ( const i of [ 0, 1 ] ) for ( let k = 0; k < 4; k ++ ) numbers[ LIMB + i * EACH + k ] += drive.arm( i, k ) * ALONG;

	}

	// Where the feet of who lets something go are, that stands: one step apart for a great one, the heel behind him up as his hips come round.
	private braced( feet: Feet ): Feet {

		const { drive, casting: { spell, hand } } = this, far = spell && feet === FEET ? smooth( ( POWER * spell.size - 0.35 ) / 0.4 ) : 0;
		if ( far <= 0 || drive.share <= 0 ) return feet;
		const before = { ahead: 0.24 * far, aside: 0.03, heel: 0 }, behind = { ahead: - 0.2 * far, aside: 0.05, heel: 0 };
		return hand > 0 ? { left: behind, right: before } : { left: before, right: behind };

	}

	// Whether he has nothing else to do than what he does on his feet.
	private idles( { go, spell, sit, ride, dodge }: Command, busy: boolean ): boolean {

		const { leap, acts } = this;
		return this.down && ! busy && ! spell && ! sit && ! ride && ! dodge && ! leap.does && this.slips <= 0 && go.y === 0 && ( acts.walks > 0 || go.x === 0 && go.z === 0 ) && ( acts.doing !== null || this.ground!.pace < this.manner.strides.walk.speed * 1.2 );

	}

	// ---- from one thing that carries it to another

	private carry( by: Carried, seconds: number ): void {

		// (a blow throws him who is thrown already once more, and that is as sudden as the first)
		if ( by === this.carried && by !== 'struck' ) return;
		const sits = by === 'seat' && this.down || by === 'feet' && this.carried === 'seat';
		this.bows = sits ? seconds * BOWED : 0;
		if ( sits ) this.treads = true;
		// (of two legs that are crossed the lower one comes first, and goes last)
		const crossed = by === 'seat' ? [ 0.78, 1.1 ] : this.carried === 'seat' ? [ 1.1, 0.78 ] : [ 1, 1 ];
		this.carried = by;
		this.planted.anew();
		this.seats = by === 'seat' ? GATHERED : 0;
		// (whoever was about to push off is off, or is kept from it)
		if ( by !== 'feet' ) this.leap.stop(), this.slips = 0;
		this.flow.go( LOW, seconds );
		this.flow.go( [ 'rightLeg' ], seconds * crossed[ 0 ] );
		this.flow.go( [ 'leftLeg' ], seconds * crossed[ 1 ] );
		// (hands that go along with what carries it go with it)
		this.hands.forEach( ( name, i ) => { if ( ! /^(cast|guard)/.test( name ) ) this.hands[ i ] = `from ${ name }`; } );

	}

	private leave(): void {

		const { flight, base, going } = this;
		if ( this.carried === 'feet' ) flight.place( base, base.turn, { x: going.x, y: this.comes ? flight.speed.y : 0, z: going.z }, going.turn );
		this.comes = false;

	}

	// It comes down to run on: it is told to go down and to be fast, and the ground is near.
	private lands( { go, fast, ride }: Command, high: number ): boolean { return fast && ! ride && go.y < 0 && high < this.flight.flares && this.ground !== null; }

	private change( command: Command, room: Solids ): void {

		const { go, fast, ride, sit } = command, { flight, base, leap } = this, floor = room.ground( base.x, base.z ), high = base.y - floor;
		if ( this.carried === 'struck' ) {

			if ( this.helpless > 0 ) return;
			this.carry( ride ? 'sword' : 'air', 0.75 );
			return;

		}
		if ( this.carried === 'feet' ) {

			const up = go.y > 0 || ride, { edge } = this.ground!;
			if ( edge || this.comes && ( sit || up ) ) {

				// (whoever flies goes on from an edge as he went; and who is not down yet need not come down)
				this.leave();
				this.carry( sit ? 'seat' : ride ? 'sword' : 'air', sit ? 1.25 : 0.46 );

			} else if ( leap.isOff ) {

				// (his last foot is off the ground, and his legs have thrown him as fast as that)
				const { thrown } = leap;
				if ( ! up ) {

					// (who has let go of the key by now was to leap, and not to fly)
					leap.hops();
					this.comes = true;
					return;

				}
				this.leave();
				this.carry( ride ? 'sword' : 'air', 0.42 );
				this.flow.jolt( thrown / this.body.leg );
				flight.speed.y = thrown;

			} else if ( leap.does || this.comes || this.bows > 0 && ! sit ) return;
			else if ( sit ) {

				this.leave();
				this.carry( 'seat', 1.35 );

			} else if ( up ) {

				const { goes, phase } = this.ground!;
				leap.leaves( goes, phase );

			}
			return;

		}
		if ( sit !== ( this.carried === 'seat' ) ) {

			if ( sit ) {

				if ( flight.pace > 3 ) return;
				this.carry( 'seat', 1.25 );

			} else if ( high < 0.1 && this.ground && ! ride && go.y <= 0 ) this.steps( room, GETS_UP );
			else this.carry( ride ? 'sword' : 'air', 0.9 );
			return;

		}
		if ( this.carried === 'seat' ) return;
		if ( ride !== ( this.carried === 'sword' ) ) this.carry( ride ? 'sword' : 'air', ride ? 0.6 : 0.55 );
		const { speed } = flight, pace = Math.hypot( speed.x, speed.z ), falls = - speed.y, runs = this.lands( command, high );
		// (nor does he stand there who has only just pushed off)
		if ( this.carried !== 'air' || ! this.ground || falls < - RISES || high > ( falls > FALLS ? REACHES : TOUCHES ) || fast && ! runs || go.y > 0 || pace >= flight.landing ) return;
		// (nobody comes down where he is about to go over an edge)
		const sees = pace > 0.3 ? EDGE / pace : 0;
		if ( room.ground( base.x + speed.x * sees, base.z + speed.z * sees ) <= base.y - high - STEP_UP ) return;
		// (nor on legs that will not be under him by then: who sat on nothing puts them down first)
		const until = falls > FALLS ? 2 * high / ( falls + LIGHTLY ) : 0;
		if ( until > COMES_DOWN || LIMBS.some( ( { end }, l ) => l > 1 && this.now.places[ end * 3 + 1 ] - ANKLE > UNDER + PUTS_DOWN * until ) ) return;
		if ( falls > FALLS ) {

			// (his legs are to be there before the ground is)
			this.steps( room, Math.max( until, HASTENS ), until );
			this.until = until;
			this.comes = true;

		} else {

			// (a leg that still swings would go over the ground)
			const { now, was, body: { leg } } = this, sways = ( j: number ) => Math.hypot( now.places[ j ] - was.places[ j ], now.places[ j + 2 ] - was.places[ j + 2 ] ) / STEP * leg;
			if ( LIMBS.every( ( { end }, l ) => l < 2 || sways( end * 3 ) < SWAYS ) ) this.steps( room, 0.3 );

		}

	}

	// It is on its feet, or will be in so long (`until`), and goes on from here: as fast as it comes, or it stands.
	private steps( room: Solids, seconds: number, until = 0 ): void {

		const { flight, base } = this;
		this.ground!.put( { x: base.x, y: room.ground( base.x, base.z ), z: base.z }, base.turn, room, flight.speed, until );
		this.over = base.y - this.ground!.place.y;
		this.leap.reset();
		this.carry( 'feet', seconds );

	}

	// ---- what carries it

	private walk( { go, look, fast, faces: keeps }: Command, room: Solids, busy: boolean ): void {

		// (who kneels, or gets up from his seat, is up before he goes)
		const { acts: { posture, doing, walks, faces }, manner: { strides: { walk, run } }, base, flight, leap } = this, ground = this.ground!, up = ( 1 - smooth( ( posture.sinks - 0.06 ) / 0.24 ) ) * ( 1 - smooth( this.bows / ( GETS_UP * BOWED * UNCROSSED ) ) );
		const s = Math.sin( look.yaw ), c = Math.cos( look.yaw ), l = Math.hypot( go.x, go.z ), jogs = keeps && ( ! fast || busy ) && ! doing, pace = up * ( fast && ! busy && ! doing ? run.speed : jogs ? JOGS * walk.speed : walk.speed * ( doing ? walks : 1 ) ) / Math.max( l, 1 );
		let face: number | null = busy || faces || keeps && ! fast || this.moving.isStance || this.ready > 0 && l < 0.1 && Math.abs( wrap( look.yaw - base.turn ) ) > 0.9 ? look.yaw : null, push = null;
		// (and who goes past whom he looks at turns his hips some of the way he goes, and goes backward only where that is nearer: legs run ahead and not aside)
		if ( jogs && l > 0.1 ) {

			const to = Math.atan2( - go.x * c + go.z * s, go.x * s + go.z * c ), off = wrap( to - look.yaw );
			this.backs = Math.abs( off ) > ( this.backs ? BACKWARD[ 0 ] : BACKWARD[ 1 ] );
			face = look.yaw + clamp( ( this.backs ? wrap( off + Math.PI ) : off ) * HIPS_GO[ busy ? 1 : 0 ], - HIPS_MOST, HIPS_MOST );

		}
		// (who does something with his whole body goes as that takes him)
		if ( this.moving.name ) push = this.gone(), face = this.slips > 0 && this.slipsTo !== null ? this.slipsTo : face;
		leap.step( STEP );
		if ( this.comes ) this.until = leap.does === 'hop' ? leap.until : this.until - STEP;
		ground.apart = this.braced( posture.feet );
		const heel = this.drive.share * POWER ** 2 * 34 * DEG * smooth( ( this.drive.into + 0.5 ) / 0.8 ), [ hl, hr ] = posture.heels;
		ground.heels = leap.does === 'off' ? leap.heels : this.casting.hand > 0 ? [ hl + heel, hr ] : [ hl, hr + heel ];
		ground.bows = posture.bows;
		ground.phase = leap.phase( ground.time ) ?? ground.phase;
		ground.step( STEP, ( - go.x * c + go.z * s ) * pace, ( go.x * s + go.z * c ) * pace, face, room, this.comes, push );
		const { place } = ground;
		if ( leap.does === 'hop' ) this.over = leap.high;
		else if ( this.comes ) {

			flight.at.y = place.y + this.over;
			flight.settle( STEP, place.y, this.until, - LIGHTLY );
			this.over = flight.at.y - place.y;

		} else this.over *= Math.exp( - STEP * 14 );
		if ( this.comes && this.until <= 0 ) {

			leap.touches( leap.does === 'hop' ? - leap.rises : - flight.speed.y, ground.goes );
			this.comes = false;
			this.over = 0;

		}
		this.isAt( place );

	}

	// The way a move takes him in this step (m/s, in the world).
	private gone(): { x: number; z: number; firm: boolean } {

		const { moving: { goes: [ left, ahead ] }, base, body: { leg } } = this, s = Math.sin( base.turn ), c = Math.cos( base.turn ), by = leg / STEP;
		const { slides, way } = this, left_ = Math.exp( - STEP * SLIDES );
		slides.x *= left_;
		slides.z *= left_;
		// (his feet are off the ground, or as good as that, as long as he slips away faster than legs go)
		this.slips = Math.max( this.slips - STEP, 0 );
		const since = SLIP - this.slips, slips = this.slips > 0 ? SLIPS * smooth( since / SLIPS_OFF ) * ( 1 - smooth( ( since - SLOWS ) / ( SLIP - SLOWS ) ) ) : 0;
		if ( slips > 1 ) this.moving.stands.fill( false );
		return { x: ( left * c + ahead * s ) * by + slides.x + way.x * slips, z: ( ahead * c - left * s ) * by + slides.z + way.z * slips, firm: true };

	}

	// Where he aims, or looks, as his body faces.
	private ahead( { aim, look }: Command ): V3 {

		const { base } = this, x = aim ? aim.x - base.x : Math.sin( look.yaw ), y = aim ? aim.y - base.y - 1.25 : Math.tan( look.pitch ), z = aim ? aim.z - base.z : Math.cos( look.yaw ), s = Math.sin( base.turn ), c = Math.cos( base.turn );
		return unit( [ x * c - z * s, y, x * s + z * c ] );

	}

	private isAt( place: Readonly<Vec & { turn: number }> ): void {

		const { base, flight, leap } = this;
		base.x = place.x;
		base.z = place.z;
		base.y = place.y + this.over;
		base.turn = place.turn;
		// (what is told by how it flies goes on being so)
		flight.heading = base.turn;
		Object.assign( flight.speed, { x: this.going.x, y: this.comes ? leap.does === 'hop' ? leap.rises : flight.speed.y : 0, z: this.going.z } );

	}

	// What hangs from a body lags behind it: the legs as pendulums, the hands less.
	private trail( dt: number ): void {

		// (who lies into a turn is pushed toward his own back by it, not aside)
		const [ left, up, ahead ] = this.flight.pushed.at, lie = this.flight.along;
		this.trails.forEach( ( spring, i ) => spring.step( dt, clamp( - ahead * 1.25 - up * 0.3 * ( i ? 1 : - 1 ), - 30, 34 ) * ( 1 - 0.8 * lie ), clamp( - left * 1.1, - 22, 22 ) * ( 1 - lie ) ) );
		this.drifts.forEach( ( spring ) => spring.step( dt, clamp( - left * 0.011, - 0.22, 0.22 ) * ( 1 - lie ), clamp( - up * 0.012, - 0.2, 0.2 ), clamp( - ahead * 0.011, - 0.22, 0.22 ) ) );
		const { flight } = this;
		this.lows.step( dt, this.carried === 'sword' ? Math.max( smooth( ( flight.pace - 6 ) / 22 ), flight.surge * 0.55, clamp( Math.abs( ahead ) / 34, 0, 0.6 ) ) : 0, flight.pace > 1 ? Math.asin( clamp( flight.speed.y / flight.pace, - 1, 1 ) ) * smooth( flight.pace / 9 ) : 0 );
		this.climbs.step( dt, flight.speed.y, smooth( ( - ahead - 6 ) / 24 ) );
		this.shaken.step( dt );
		this.knees.step( dt );

	}

	// The hips of a body that leans about its middle, and what its trunk does.
	private leans( left: number, ahead: number, bank: number, height = 1 ): void {

		const { stance: { turns, numbers }, flight: { rolled } } = this;
		_v[ 0 ] = ahead;
		_v[ 1 ] = 0;
		_v[ 2 ] = - left;
		fromVector( _q, 0, _v, 0 );
		// (a turn is flown about the way it goes: ahead, once it lies along it, and so is a roll)
		about( _r, 0, Z, - bank );
		mul( _q, 0, _r, 0, _q, 0 );
		about( _r, 0, Y, rolled );
		mul( turns, 0, _q, 0, _r, 0 );
		turn( _v, 0, turns, 0, [ 0, MIDDLE, 0 ], 0 );
		numbers[ AT ] = - _v[ 0 ];
		numbers[ AT + 1 ] = height + MIDDLE - _v[ 1 ];
		numbers[ AT + 2 ] = - _v[ 2 ];

	}

	private trunk( bow: number, aside: number, left: number ): void {

		const { turns } = this.stance;
		turned( turns, T.spine * 4, left * 0.5 * DEG, bow * 0.52 * DEG, aside * 0.5 * DEG );
		turned( turns, T.chest * 4, left * 0.5 * DEG, bow * 0.48 * DEG, aside * 0.5 * DEG );

	}

	/** In the air, by nothing. */
	private hangs(): void {

		const { flight, stance, casting: { doing } } = this, { along, lean: { at: lean }, bank: { at: bank } } = flight, [ up, stops ] = this.climbs.at, t = this.clock + this.phase;
		const bob = ( 1 - along ) * ( 0.021 * Math.sin( t * 2.1 ) + 0.011 * Math.sin( t * 1.27 + 1.1 ) ), sway = ( 1 - along ) * DEG;
		this.leans( lean[ 0 ] + sway * 0.9 * Math.sin( t * 0.83 ), lean[ 1 ] + sway * 0.8 * Math.sin( t * 1.13 + 2 ), bank[ 0 ], 1 + bob );
		// (stretched out it is bent back a little, to look ahead)
		this.trunk( mix( 0.5, - 9, along ), 0, 0 );
		// (each of these comes in gently: a leg that one of them takes hold of all at once is seen to twitch)
		const rise = smooth( up / 5 ) * ( 1 - along ), sink = smooth( - up / 5 ) * ( 1 - along ), brake = stops * ( 1 - along );
		[ 1, - 1 ].forEach( ( side, i ) => {

			const pick = ( name: keyof Manner[ 'legs' ] ): LegPose => this.manner.legs[ name ][ i ], { at: [ ahead, aside ] } = this.trails[ i ];
			let leg = mixLeg( mixLeg( mixLeg( pick( 'hover' ), pick( 'rise' ), rise ), pick( 'sink' ), sink ), pick( 'brake' ), brake );
			leg = mixLeg( leg, pick( 'flight' ), along );
			const kick = along * 2.2 * Math.sin( t * 5.1 + i * 2.6 );
			putLeg( stance, this.body.offsets, side as 1 | - 1, {
				ahead: leg.ahead + ahead + kick + ( 1 - along ) * 1.8 * Math.sin( t * ( 0.9 + 0.23 * i ) + i * 2 ), aside: atLeast( leg.aside + side * aside * 0.8 + doing.opens * 9, - 2, 3 ),
				knee: atLeast( leg.knee + atLeast( - ahead, 0, 8 ) * 0.7 + atLeast( ahead, 0, 8 ) * 0.25 + kick * 0.6 + doing.opens * 7, 3, 4 ), stretch: leg.stretch,
			} );
			stance.numbers[ TOES + i ] = 0.16;

		} );

	}

	/** Standing on something that flies: upright as it goes slowly; the faster, the lower, one side first. */
	private stands(): void {

		const { flight, stance: { numbers, turns }, mount, lead: side, knees, manner: { rides: { slow, fast } } } = this, { lean: { at: lean }, bank: { at: bank } } = flight, t = this.clock + this.phase;
		const low = clamp( this.lows.at[ 0 ], 0, 1 ), climb = this.lows.at[ 1 ];
		// the sword goes the way it goes, and lies into its turns
		about( _q, 0, X, - climb * 0.8 );
		about( _r, 0, Z, - bank[ 0 ] );
		mul( mount, 0, _q, 0, _r, 0 );
		const bob = 0.012 * Math.sin( t * 1.9 ) + 0.006 * Math.sin( t * 3.1 );
		// the body stands on it as the push has it, never as steep as it goes
		const crouch = mix( slow.leg, fast.leg, low ) - clamp( knees.at[ 0 ], - 0.02, 0.25 ), aside = - bank[ 0 ] * 0.86;
		_v[ 0 ] = lean[ 1 ] * ( lean[ 1 ] > 0 ? 0.7 : 0.4 ) - climb * 0.35;
		_v[ 1 ] = 0;
		_v[ 2 ] = - lean[ 0 ] * 0.6;
		fromVector( _q, 0, _v, 0 );
		about( _r, 0, Z, aside );
		mul( _q, 0, _r, 0, _q, 0 );
		turn( _v, 0, _q, 0, [ 0, 1, 0 ], 0 );
		const half = mix( slow.half, fast.half, low ), middle = - 0.02;
		for ( let k = 0; k < 3; k ++ ) numbers[ AT + k ] = _v[ k ] * crouch;
		numbers[ AT + 1 ] += bob;
		numbers[ AT + 2 ] += middle;
		// (one side comes first: which way his hips face from the way he goes)
		const round = - side * mix( slow.round, fast.round, low ) * DEG;
		about( _r, 0, Y, round );
		mul( turns, 0, _q, 0, _r, 0 );
		about( _r, 0, X, mix( 0, 14, low ) * DEG );
		mul( turns, 0, turns, 0, _r, 0 );
		this.trunk( mix( slow.bow, fast.bow, low ), side * mix( slow.aside, fast.aside, low ), side * mix( slow.turn, fast.turn, low ) );
		for ( const [ i, own ] of ( [ 1, - 1 ] as const ).entries() ) {

			const first = own === side, l = i + 2, out = - side * mix( first ? 4 : 38, first ? 36 : 80, low ) * DEG;
			_w[ 0 ] = own * mix( 0.035, 0.012, low );
			_w[ 1 ] = ANKLE;
			_w[ 2 ] = ( first ? half : - half ) + middle * 0.5;
			turn( _w, 0, mount, 0, _w, 0 );
			_w[ 1 ] += bob * 0.4;
			about( _r, 0, Y, out );
			mul( _r, 0, mount, 0, _r, 0 );
			this.foot( l, _w, _r, mix( 0.05, 0.25, low ) );
			numbers[ TOES + i ] = 0;

		}

	}

	// A foot that stands somewhere (`at`: its ankle, in the body's space, legs), turned so; the knee over it, and a little out.
	private foot( l: number, at: ArrayLike<number>, turned: Float64Array, out: number ): void {

		const { stance, body: { offsets } } = this, { turns, numbers } = stance, hip = ( l === 2 ? 13 : 17 ) * 3, to = new Float64Array( 3 ), knee = new Float64Array( 3 ), foot = new Float64Array( 4 );
		turn( to, 0, turns, 0, offsets, hip );
		const length = Math.abs( offsets[ hip + 4 ] ) + Math.abs( offsets[ hip + 7 ] );
		for ( let k = 0; k < 3; k ++ ) to[ k ] = ( at[ k ] - numbers[ AT + k ] - to[ k ] ) / length;
		const far = Math.hypot( to[ 0 ], to[ 1 ], to[ 2 ] );
		for ( let k = 0; k < 3; k ++ ) to[ k ] *= reaches( far, true ) / far;
		seenFrom( to, 0, turns, 0, to, 0 );
		turn( knee, 0, turned, 0, [ ( l === 2 ? 1 : - 1 ) * out, 0.1, 1 ], 0 );
		seenFrom( knee, 0, turns, 0, knee, 0 );
		QUAT.from( foot, 0, turns, 0, turned, 0 );
		reachFor( stance, l, offsets, to, foot, knee as unknown as V3 );

	}

	/** Seated, the legs crossed, on the ground or on nothing. */
	private sits(): void {

		const { flight, stance } = this, { lean: { at: lean } } = flight, t = this.clock + this.phase, floats = smooth( ( this.base.y - this.floor - 0.04 ) / FLOATS );
		const bob = floats * ( 0.016 * Math.sin( t * 1.35 ) + 0.007 * Math.sin( t * 0.8 + 1 ) );
		this.leans( lean[ 0 ] * 0.6, lean[ 1 ] * 0.6, 0, mix( 0.155, 0.62, floats ) + bob );
		stance.numbers[ AT + 2 ] -= BEHIND * ( 1 - floats );
		// (the hips roll back as the thighs come up, and the back is straight over them)
		const { calm, hurt } = this.manner.seats, by = this.weighs.at[ 0 ];
		about( _r, 0, X, mix( calm.hips, hurt.hips, by ) * DEG );
		mul( stance.turns, 0, stance.turns, 0, _r, 0 );
		this.trunk( mix( calm.bow, hurt.bow, by ), 0, 0 );
		for ( const [ i, own ] of ( [ 1, - 1 ] as const ).entries() ) {

			// (the ankle under the other knee, that of the one leg before that of the other)
			const over = own > 0, ankle: V3 = [ - 0.15 * own, over ? - 0.03 : - 0.088, over ? 0.355 : 0.225 ], knee: V3 = [ 0.78 * own, 0.02, 0.62 ];
			// (the shin lies on its outer side, and the foot along it)
			const shin = unit( [ ankle[ 0 ] - knee[ 0 ] * 0.51, ankle[ 1 ] - knee[ 1 ] * 0.51, ankle[ 2 ] - knee[ 2 ] * 0.51 ] ), foot = new Float64Array( 4 );
			facing( foot, 0, [ 0, - 1, 0 ], [ own, 0, 0 ], shin, square( [ 0, - 1, 0 ], shin ) );
			about( _r, 0, X, 38 * DEG );
			mul( foot, 0, foot, 0, _r, 0 );
			reachFor( stance, i + 2, this.body.offsets, ankle, foot, knee );
			stance.numbers[ TOES + i ] = 0.1;

		}

	}

	/** Struck and thrown: bent about where it hit, everything else behind; then open again, to come to rest. */
	private falls(): void {

		const { flight, stance, manner: { legs } } = this, { lean: { at: lean } } = flight, open = smooth( ( HELPLESS - this.helpless - OPENS ) / ( HELPLESS - OPENS ) );
		this.leans( lean[ 0 ], mix( - 0.3, - 0.36, open ), 0, 1 );
		this.trunk( mix( 62, - 12, open ), 0, 9 * Math.sin( this.phase ) );
		[ 1, - 1 ].forEach( ( side, i ) => {

			putLeg( stance, this.body.offsets, side as 1 | - 1, mixLeg( legs.struck[ i ], legs.brake[ i ], open ) );
			stance.numbers[ TOES + i ] = 0.1;

		} );
		const wide = this.helpless < HELPLESS - OPENS;
		this.hand( 1, wide ? CATCH : STRUCK, wide ? 'catch' : 'struck', wide ? 0.6 : 0.34 );
		this.hand( - 1, wide ? CATCH : STRUCK, wide ? 'catch' : 'struck', wide ? 0.68 : 0.38 );

	}

	// ---- what the hands are at

	private hand( side: 1 | - 1, pose: HandPose, name: string, seconds: number, shrug = 0 ): void {

		const i = side > 0 ? 0 : 1, { hands, flow, stance: { numbers } } = this, s = side > 0 ? 'left' : 'right';
		if ( hands[ i ] !== name ) {

			const parts = [ `${ s }Arm`, `${ s }Hand`, `${ s }Fingers` ] as const;
			if ( seconds > 0 ) flow.go( parts, seconds );
			else flow.after( parts );
			hands[ i ] = name;

		}
		putHand( this.stance, this.body.offsets, side, pose, this.aims, shrug );
		const bends = this.shapeOf( pose.shape );
		for ( let k = 0; k < BENDS; k ++ ) if ( ( k < 30 ? k < 15 : k < 40 ? k < 35 : k < 41 ) === side > 0 ) numbers[ FINGERS + k ] = bends[ k ];

	}

	// The fingers of who does something with his whole body.
	private grips( { left, right }: MoveKeys ): void {

		const { mirrored } = this.moving, { numbers } = this.stance, own = ( shape: ShapeName ) => this.shapeOf( shape === 'loose' ? this.manner.moves.hand : shape ), shapes = [ own( mirrored ? right : left ), own( this.armed && ! mirrored ? 'fist' : mirrored ? left : right ) ];
		for ( let k = 0; k < BENDS; k ++ ) numbers[ FINGERS + k ] = shapes[ ( k < 30 ? k < 15 : k < 40 ? k < 35 : k < 41 ) ? 0 : 1 ][ k ];

	}

	private shapeOf( name: ShapeName | null ): Float64Array {

		let bends = this.shapes.get( name );
		if ( bends ) return bends;
		bends = new Float64Array( BENDS );
		const { fingers } = this.body;
		if ( name && fingers ) for ( const side of [ 0, 1 ] ) shaped( fingers[ side ], side, HAND_SHAPES[ name ], 0, bends );
		this.shapes.set( name, bends );
		return bends;

	}

	// The wrist on the thigh, so far along it from the knee and so far over it, which is where the figure's own legs are to have it, from where its shoulder is.
	private onThigh( side: 1 | - 1, pose: HandPose, along: number, over: number ): HandPose {

		const { seated: { turns, places }, now, body: { offsets, volume } } = this, s = side > 0 ? 'left' : 'right', knee = J[ `${ s }LowerLeg` ] * 3, shoulder = J[ `${ s }UpperArm` ] * 3, on = J[ `${ s }UpperLeg` ], at = new Float64Array( 3 ), out = new Float64Array( 3 );
		for ( let k = 0; k < 3; k ++ ) at[ k ] = mix( places[ knee + k ], places[ on * 3 + k ], along ) + ( k === 1 ? 0.09 : 0 );
		const gap = gapFrom( ( volume ?? PERSON )[ FLESH.indexOf( on ) ], turns, places, at[ 0 ], at[ 1 ], at[ 2 ], out ), arm = Math.abs( offsets[ J[ `${ s }LowerArm` ] * 3 ] ) + Math.abs( offsets[ J[ `${ s }Hand` ] * 3 ] );
		for ( let k = 0; k < 3; k ++ ) at[ k ] = ( at[ k ] + out[ k ] * ( over - gap ) - now.places[ shoulder + k ] ) / arm;
		seenFrom( at, 0, now.turns, J.chest * 4, at, 0 );
		return { ...pose, at: [ at[ 0 ] * side, at[ 1 ], at[ 2 ] ] };

	}

	// And at a place over the ground, told from where he stands and as he faces.
	private onGround( side: 1 | - 1, pose: HandPose ): HandPose {

		const { now, body: { offsets } } = this, s = side > 0 ? 'left' : 'right', shoulder = J[ `${ s }UpperArm` ] * 3, arm = Math.abs( offsets[ J[ `${ s }LowerArm` ] * 3 ] ) + Math.abs( offsets[ J[ `${ s }Hand` ] * 3 ] );
		const seen = ( [ x, y, z ]: V3 ): V3 => {

			const v = new Float64Array( 3 );
			seenFrom( v, 0, now.turns, J.chest * 4, [ x * side, y, z ], 0 );
			return [ v[ 0 ] * side, v[ 1 ], v[ 2 ] ];

		}, [ x, y, z ] = pose.at;
		return { ...pose, at: seen( [ ( x - now.places[ shoulder ] * side ) / arm, ( y - now.places[ shoulder + 1 ] ) / arm, ( z - now.places[ shoulder + 2 ] ) / arm ] ), fingers: seen( pose.fingers ), palm: seen( pose.palm ) };

	}

	private hold( { guard }: Command ): void {

		this.seats = Math.max( this.seats - STEP, 0 );
		const { acts, casting: { doing, spell }, flight: { along }, carried, manner: { rests: poses, eases, seats, guard: guards } } = this, t = this.clock + this.phase;
		this.guarded = clamp( this.guarded + ( guard && ! spell && this.helpless <= 0 ? STEP / 0.3 : - STEP / 0.3 ), 0, 1 );
		if ( carried === 'struck' ) return;
		if ( this.moving.name ) {

			this.moving.trails = Math.max( this.moving.trails - STEP / 0.2, 0 );
			this.grips( this.moving.keys );
			if ( ! this.moving.isStance ) return;

		}
		const breath = this.breath.shoulders * DEG, feet = carried === 'feet';
		if ( guard && ! this.armed && ! spell && this.helpless <= 0 ) {

			this.hand( 1, guards.hand, 'guard', 0.42, breath );
			this.hand( - 1, guards.other, 'guard', 0.54, breath );

		} else {

			// (fast enough for his hands to be another way, until he is well under that again)
			const fast = carried === 'sword' ? this.lows.at[ 0 ] : along;
			this.fleet = fast > ( this.fleet ? 0.3 : 0.5 );

			// a spell, or nothing: as what carries it has them, and who is ready has two fingers up
			const ready = this.ready > 0, slow = this.pace < 2, still = ! this.ground || this.stays( 0.4 );
			const drags = this.armed && ! ready && ! doing.right && ! acts.right && ( feet ? this.ground!.pace > DRAGS && ! this.leap.does : this.fleet );
			this.moving.trails = clamp( this.moving.trails + ( drags ? STEP : - STEP ) / 0.3, 0, 1 );
			const rests = this.armed ? [ eases[ ready ? 'seal' : this.ease ][ 0 ], 'low' ] as const : eases[ ready ? 'seal' : this.ease ];
			for ( const [ i, side ] of ( [ 1, - 1 ] as const ).entries() ) {

				const does = side > 0 ? doing.left : doing.right, back = this.hands[ i ] === 'cast' || this.hands[ i ] === 'guard' ? 1.25 : this.hands[ i ].startsWith( 'act' ) ? acts.home * LETS_GO : 1, acted = side > 0 ? acts.left : acts.right;
				if ( does ) {

					// (the times are the spell's own)
					this.hand( side, does, 'cast', 0, breath );
					continue;

				}
				if ( this.moving.name ) {

					// (who stands ready has them as that is, and comes back to that from what he did)
					if ( this.hands[ i ] !== 'move' && this.hands[ i ] !== 'from move' ) this.flow.go( side > 0 ? LEFT : RIGHT, 0.5 );
					this.hands[ i ] = 'move';
					continue;

				}
				if ( acted ) {

					this.hand( side, acted.on === 'thigh' ? this.onThigh( side, acted, acted.along ?? 0.2, 0.05 ) : acted.on === 'ground' ? this.onGround( side, acted ) : acted, acts.moment, acts.seconds, breath );
					continue;

				}
				if ( drags && side < 0 && carried !== 'seat' ) {

					this.hand( side, poses.drags, 'drags', 0.5, breath );
					continue;

				}
				const hangs = rests[ i ] === 'low' ? 'adrift' : rests[ i ], { at: d } = this.drifts[ i ], sways = ( pose: HandPose, by = 1 ): HandPose => ( { ...pose, at: [ pose.at[ 0 ] + side * d[ 0 ] * by, pose.at[ 1 ] + d[ 1 ] * by + 0.008 * Math.sin( t * 1.6 + i ), pose.at[ 2 ] + d[ 2 ] * by ] } );
				if ( carried === 'seat' && this.seats > 0 ) this.hand( side, poses.gathers, 'seat gathers', GATHERS, breath );
				else if ( carried === 'seat' ) {

					// (who is weak has no hand to spare; and one that lies there is turned over without haste)
					const seat = seats[ this.weak ? 'hurt' : 'calm' ], seals = ready && side < 0 && ! this.weak, own = seals ? 'seat seal' : `seat ${ seat.hands[ i ] }`;
					this.hand( side, seals ? poses.seal : seat.along === null ? poses[ seat.hands[ i ] ] : this.onThigh( side, poses[ seat.hands[ i ] ], seat.along, seat.over ), own, this.hands[ i ].startsWith( 'seat' ) && ! this.hands[ i ].endsWith( 'gathers' ) ? TURNS_OVER : back * 1.4, breath + seats.hurt.shoulders * this.weighs.at[ 0 ] * DEG );

				}
				else if ( feet ) {

					// (a hand that hangs swings as he walks and leaps, which is his steps' to say, and so does any once he hurries)
					const own = rests[ i ] !== 'low' && ! this.leap.does && ( still || ! ready && slow ) ? rests[ i ] : null;
					if ( own ) this.hand( side, poses[ own ], `feet ${ own }`, back, breath );
					else if ( this.hands[ i ] !== 'feet' ) {

						const s = side > 0 ? 'left' : 'right';
						if ( this.hands[ i ] ) this.flow.go( [ `${ s }Arm`, `${ s }Hand`, `${ s }Fingers` ], back );
						this.hands[ i ] = 'feet';

					}

				} else if ( carried === 'sword' ) {

					const own = this.fleet ? `sword ${ side === this.lead ? 'first' : 'last' }` as const : hangs;
					this.hand( side, sways( ready && own === 'sword first' ? { ...poses[ own ], shape: 'sword' } : poses[ own ], 0.7 ), `sword ${ own }`, back, breath );

				} else {

					const own = this.fleet ? 'trailing' : hangs;
					this.hand( side, sways( poses[ own ], 1 - along * 0.6 ), `air ${ own }`, back, breath );

				}

			}

		}
		// (a blade stays in the hand that has it)
		if ( this.armed ) {

			const fist = this.shapeOf( 'fist' ), { numbers } = this.stance;
			for ( let k = 0; k < BENDS; k ++ ) if ( ! ( k < 30 ? k < 15 : k < 40 ? k < 35 : k < 41 ) ) numbers[ FINGERS + k ] = fist[ k ];

		}
		// and the trunk goes with them
		const trunk = doing.trunk ?? acts.trunk, guarding = guard && ! this.armed && ! spell && this.moving.name !== GUARDS.bare.name ? 1 : 0, [ bow, aside, round ] = this.shaken.at;
		if ( trunk || guarding || Math.abs( bow ) + Math.abs( aside ) + Math.abs( round ) > 0.01 ) this.twist( ( trunk?.bow ?? 0 ) + guarding * guards.trunk.bow + clamp( bow, - 40, 40 ), ( trunk?.aside ?? 0 ) + clamp( aside, - 34, 34 ), ( trunk?.turn ?? 0 ) - guarding * guards.trunk.turn + clamp( round, - 40, 40 ) );
		if ( guarding !== this.guarding ) {

			this.guarding = guarding;
			this.flow.go( [ 'trunk', 'hips' ], 0.5 );

		}

	}

	// The trunk bent and turned by so much more (degrees), the hips of who hangs in the air going with it a little.
	private twist( bow: number, aside: number, left: number ): void {

		const { turns } = this.stance, hips = this.carried === 'air' ? 0.22 : 0;
		if ( hips ) {

			turned( _q, 0, left * hips * DEG, bow * hips * DEG, aside * hips * DEG );
			mul( turns, 0, turns, 0, _q, 0 );

		}
		for ( const t of [ T.spine, T.chest ] ) {

			turned( _q, 0, left * ( 1 - hips ) * 0.5 * DEG, bow * ( 1 - hips ) * 0.5 * DEG, aside * ( 1 - hips ) * 0.5 * DEG );
			mul( turns, t * 4, turns, t * 4, _q, 0 );

		}

	}

	// ---- the look

	private look( { go, look, aim, fast }: Command, busy: boolean ): void {

		const { stance: { turns }, base, looks, face } = this, chest = new Float64Array( 4 );
		// (who does something turns his chest to it)
		const { follows } = this;
		follows.step( STEP, clamp( wrap( look.yaw - base.turn ), - 1, 1 ), look.pitch );
		face.step( STEP, busy ? 1 : 0 );
		if ( face.at[ 0 ] > 0.001 && this.carried !== 'struck' && ( ! this.moving.name || this.moving.isStance ) ) {

			const share = face.at[ 0 ] * ( this.carried === 'sword' ? 0.75 : 0.45 );
			turned( _q, 0, follows.at[ 0 ] * share * 0.5, - follows.at[ 1 ] * 0.16 * face.at[ 0 ] * ( 1 - this.flight.along ), 0 );
			for ( const t of [ T.spine, T.chest ] ) mul( turns, t * 4, _q, 0, turns, t * 4 );

		}
		// the way to it, as the body faces
		let yaw = wrap( look.yaw - base.turn ), pitch = look.pitch;
		if ( aim ) {

			const x = aim.x - base.x, y = aim.y - base.y - 1.35, z = aim.z - base.z, flat = Math.hypot( x, z );
			if ( flat > 0.5 ) {

				yaw = wrap( Math.atan2( x, z ) - base.turn );
				pitch = Math.atan2( y, flat );

			}

		}
		// (his arms have a weight: they do not go round as soon as he does)
		const { points } = this;
		points.step( STEP, points.at[ 0 ] + wrap( yaw - points.at[ 0 ] ), pitch );
		about( _q, 0, Y, points.at[ 0 ] );
		about( _r, 0, X, - points.at[ 1 ] );
		mul( _q, 0, _q, 0, _r, 0 );
		// (the hands aim from the chest as it is, wherever it is still to turn to)
		const { shown: { turns: is } } = this.flow;
		mul( chest, 0, is, 0, is, T.spine * 4 );
		mul( chest, 0, chest, 0, is, T.chest * 4 );
		QUAT.from( _r, 0, chest, 0, _q, 0 );
		// (what is behind him he aims at no further round than his arms go, and the less the more it is right behind: his body comes round)
		toVector( _v, 0, _r, 0 );
		const goes = within( Math.hypot( _v[ 0 ], _v[ 1 ], _v[ 2 ] ), AIMS );
		for ( let k = 0; k < 3; k ++ ) _v[ k ] *= goes;
		// (what goes by behind him is at his other side at once, and an arm is not: by what it would have to go too fast for that it is late, and has it by and by)
		const { asks, late, lates } = this, more = Math.hypot( _v[ 0 ] - asks[ 0 ], _v[ 1 ] - asks[ 1 ], _v[ 2 ] - asks[ 2 ] ), over = more > ROUND * STEP ? 1 - ROUND * STEP / more : 0;
		for ( let k = 0; k < 3; k ++ ) {

			late[ k ] -= ( _v[ k ] - asks[ k ] ) * over;
			asks[ k ] = _v[ k ];
			decay( late, lates, k, LATE, STEP );
			_v[ k ] += late[ k ];

		}
		fromVector( this.aims, 0, _v, 0 );
		// (who only goes somewhere looks where he goes, and turns his head there before the rest of him comes round)
		const sent = ! busy && this.ready <= 0 && this.carried !== 'seat' ? this.sent( { go, look, fast } ) : null;
		if ( sent ) yaw = this.carried === 'feet' ? this.ground!.eyes : SIDEWAYS * Math.tanh( wrap( sent.yaw - base.turn ) / SIDEWAYS ), pitch = sent.pitch;
		// (a head has a weight: it is not carried round at once as he comes round under it, nor carried on past what it is for)
		const round = wrap( base.turn - this.before.turn );
		looks.rate[ 0 ] -= round / STEP - this.rounds;
		// (nor do his eyes go along with him as he comes round to where they are already)
		if ( this.carried === 'feet' ) looks.at[ 0 ] -= this.going.turn * STEP;
		this.rounds = round / STEP;
		this.tilts.step( STEP, LIES_TOO * ( this.carried === 'air' || this.carried === 'sword' ? - this.flight.bank.at[ 0 ] : 0 ) );
		// (one that is seated looks before it, one that is struck wherever its chest does, and nobody at what is behind him)
		const inward = this.carried === 'seat' && ! busy && this.ready <= 0, behind = Math.abs( yaw ) > 2.2, { face: at } = this.acts, { seats, carriage } = this.manner;
		if ( at ) looks.step( STEP, at.round * DEG, at.up * DEG, 1 );
		else looks.step( STEP, inward || behind ? 0 : yaw, ( inward ? mix( seats.calm.face, seats.hurt.face, this.weighs.at[ 0 ] ) * DEG : behind ? 0 : pitch + ( busy ? 0 : carriage.face * DEG ) ) + this.casting.doing.up * DEG, this.carried === 'struck' ? 0 : 1 );

	}

	// Where he looks who goes somewhere and has an eye on nothing: along his way. Null: he goes nowhere, or he hangs in the air and goes about as he looks.
	private sent( { go, look, fast }: Pick<Command, 'go' | 'look' | 'fast'> ): { yaw: number; pitch: number } | null {

		const afoot = this.carried === 'feet', { speed, pace } = this.flight;
		if ( afoot ) return Math.hypot( go.x, go.z ) > 0.1 ? { yaw: wrap( look.yaw - Math.atan2( go.x, go.z ) ), pitch: 0 } : null;
		return fast && pace > 3 && Math.hypot( speed.x, speed.z ) > 1 ? { yaw: this.flight.goesTo, pitch: Math.asin( clamp( speed.y / pace, - 1, 1 ) ) } : null;

	}

	// The head comes last, when the rest of him is where it is: on what he looks at, whatever his trunk does under it, as far as a neck lets it; and level, but in a bend, into which it
	// lies as the rest of him does.
	private heads( { turns }: Stance, by = 1 ): void {

		for ( let k = 0; k < 8; k ++ ) _heads[ k ] = turns[ T.neck * 4 + k ];
		const { looks: { at: [ yaw, pitch, free ] }, flight: { rolled } } = this;
		mul( _r, 0, turns, 0, turns, T.spine * 4 );
		mul( _r, 0, _r, 0, turns, T.chest * 4 );
		about( _q, 0, Y, yaw );
		about( _turned, 0, X, - pitch );
		mul( _q, 0, _q, 0, _turned, 0 );
		about( _turned, 0, Z, this.tilts.at[ 0 ] );
		mul( _q, 0, _q, 0, _turned, 0 );
		QUAT.from( _q, 0, _r, 0, _q, 0 );
		toVector( _v, 0, _q, 0 );
		// (whoever rolls goes round head and all)
		const goes = within( Math.hypot( _v[ 0 ], _v[ 1 ], _v[ 2 ] ), NECK ) * free * ( 1 + Math.cos( rolled ) ) / 2;
		for ( let k = 0; k < 3; k ++ ) _w[ k ] = _v[ k ] * goes * 0.42;
		fromVector( _q, 0, _w, 0 );
		// (the neck is drawn up at its root, and the head level on it)
		about( _r, 0, X, - this.manner.carriage.neck * DEG );
		mul( turns, T.neck * 4, _r, 0, _q, 0 );
		for ( let k = 0; k < 3; k ++ ) _w[ k ] = _v[ k ] * goes;
		fromVector( _q, 0, _w, 0 );
		QUAT.from( turns, T.head * 4, turns, T.neck * 4, _q, 0 );
		if ( by < 1 ) for ( const o of [ 0, 4 ] ) {

			const at = T.neck * 4 + o, same = Math.sign( _heads[ o ] * turns[ at ] + _heads[ o + 1 ] * turns[ at + 1 ] + _heads[ o + 2 ] * turns[ at + 2 ] + _heads[ o + 3 ] * turns[ at + 3 ] ) || 1;
			for ( let k = 0; k < 4; k ++ ) turns[ at + k ] = mix( _heads[ o + k ] * same, turns[ at + k ], by );
			QUAT.normalize( turns, at );

		}

	}

	private breathe(): void {

		about( _q, 0, X, - this.breath.chest * DEG );
		mul( this.stance.turns, T.chest * 4, this.stance.turns, T.chest * 4, _q, 0 );

	}

	// ---- what is seen of it

	private leavesHand( { aim, look }: Command ): Release {

		const { casting } = this, side = casting.hand, from = casting.spell!.hand === 'both' ? this.between() : this.palm( side );
		const way = aim ? { x: aim.x - from.x, y: aim.y - from.y, z: aim.z - from.z } : { x: Math.sin( look.yaw ) * Math.cos( look.pitch ), y: Math.sin( look.pitch ), z: Math.cos( look.yaw ) * Math.cos( look.pitch ) }, l = Math.hypot( way.x, way.y, way.z ) || 1;
		return { spell: casting.spell!, from, way: { x: way.x / l, y: way.y / l, z: way.z / l }, side };

	}

	/** A point of the body in the world: of a joint (packages/motion `J`), and from it in its own space (legs). */
	point( joint: number, from: V3 = [ 0, 0, 0 ] ): Vec {

		const { now: { turns, places }, base, body: { leg } } = this, v = new Float64Array( 3 );
		turn( v, 0, turns, joint * 4, from, 0 );
		const x = ( v[ 0 ] + places[ joint * 3 ] ) * leg, y = ( v[ 1 ] + places[ joint * 3 + 1 ] ) * leg, z = ( v[ 2 ] + places[ joint * 3 + 2 ] ) * leg, s = Math.sin( base.turn ), c = Math.cos( base.turn );
		return { x: base.x + x * c + z * s, y: base.y + y, z: base.z - x * s + z * c };

	}

	/** Before the palm of a hand (1 the left, -1 the right), and between both. */
	palm( side: 1 | - 1 ): Vec { return this.point( side > 0 ? 8 : 12, [ side * 0.12, - 0.06, 0 ] ); }
	/** Whether he was felled, and is not on his feet again. */
	get lies(): boolean { const { moving } = this; return moving.name !== null && ( moving.keys.then !== null || /^rises/.test( moving.name ) && ! moving.opens ); }
	/** Which feet stand where they are, of one who is on his feet. */
	get standing(): readonly boolean[] { return this.moving.name ? this.moving.stands : this.ground?.stands ?? NEITHER; }
	/** Whether he slips out of the way just now, and what flies or cuts at him goes by. */
	get untouched(): boolean { return this.slips > SLIP - UNTOUCHED || this.flight.darting && this.carried !== 'feet'; }
	/** Whether he does something with his whole body, or just did and still steps to where he stands. */
	get steadies(): boolean { return this.moving.name !== null || this.moved < STEADIES; }
	/** And which of them do by now, and are on no step to there. */
	get treading(): readonly boolean[] { return this.standing.map( ( stands, i ) => stands && this.planted.stands( i ) ); }

	/** Where a blade is in its right hand: its hilt, the way it points and the way its flat faces (world). */
	grip(): { at: Vec; blade: Vec; flat: Vec } {

		const at = this.point( 12, GRIP.at ), less = ( to: V3 ): Vec => { const p = this.point( 12, [ GRIP.at[ 0 ] + to[ 0 ], GRIP.at[ 1 ] + to[ 1 ], GRIP.at[ 2 ] + to[ 2 ] ] ), l = this.body.leg; return { x: ( p.x - at.x ) / l, y: ( p.y - at.y ) / l, z: ( p.z - at.z ) / l }; };
		return { at, blade: less( this.moving.blade ), flat: less( GRIP.flat ) };

	}
	/** Where the blade in its right hand ends, one that is so long from the hand on (m). */
	tip( long = 0.78 ): Vec { const { at, blade } = this.grip(); return { x: at.x + blade.x * long, y: at.y + blade.y * long, z: at.z + blade.z * long }; }
	/** The tips of its first two fingers. */
	tips( side: 1 | - 1 ): Vec { return this.point( side > 0 ? 8 : 12, [ side * 0.21, 0, 0.012 ] ); }
	between(): Vec {

		const a = this.palm( 1 ), b = this.palm( - 1 );
		return { x: ( a.x + b.x ) / 2, y: ( a.y + b.y ) / 2, z: ( a.z + b.z ) / 2 };

	}

	/** Its joints and its place between the last step and the one before (`share` 1: as of the last), as a rig takes them. */
	show( share: number ): Joints & { place: Vec & { turn: number } } {

		const { now, was, out, base, before, body: { leg } } = this;
		for ( let j = 0; j < COUNT; j ++ ) {

			const o = j * 4, s = now.turns[ o ] * was.turns[ o ] + now.turns[ o + 1 ] * was.turns[ o + 1 ] + now.turns[ o + 2 ] * was.turns[ o + 2 ] + now.turns[ o + 3 ] * was.turns[ o + 3 ] < 0 ? - 1 : 1;
			for ( let k = 0; k < 4; k ++ ) out.turns[ o + k ] = mix( was.turns[ o + k ] * s, now.turns[ o + k ], share );
			QUAT.normalize( out.turns, o );
			for ( let k = 0; k < 3; k ++ ) out.places[ j * 3 + k ] = mix( was.places[ j * 3 + k ], now.places[ j * 3 + k ], share ) * leg;

		}
		for ( let i = 0; i < BENDS; i ++ ) out.bends[ i ] = mix( was.bends[ i ], now.bends[ i ], share );
		return { ...out, place: { x: mix( before.x, base.x, share ), y: mix( before.y, base.y, share ), z: mix( before.z, base.z, share ), turn: before.turn + wrap( base.turn - before.turn ) * share } };

	}

}

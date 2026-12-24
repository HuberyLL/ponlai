import { COMING, folded, type Choice, type Found, type Goal } from './Choice.ts';
import { AHEAD, BETWEEN, FEATURES, FROM, Library, legsOf, newPose, spotOf, type Arrival, type Pose } from './Library.ts';
import { Feet, smooth, type Ground } from './Feet.ts';
import { Fit } from './Fit.ts';
import type { Fingers } from './Fingers.ts';
import { Touches } from './Touch.ts';
import { PARTS, PERSON, halfOf, stretched, type Volume } from './Volume.ts';
import { Hands, type Bodily } from './Hands.ts';
import { barOf, foldsOf, holdOf, layOf, newBar, palmOn, singly, type Lay, type Load } from './Load.ts';
import { Inertia, PUSH, away, decay, newRates, ratesOf, type Rates } from './Inertia.ts';
import { AHEAD as EARLY, STEP, Shown } from './Shown.ts';
import { Space } from './Space.ts';
import { COUNT, J, PARENT, STANDARD, chain } from './Skeleton.ts';
import { from, mul, wrap } from './quat.ts';

// One body, always moving: each step answers how it goes on from the pose and the speed it has,
// toward what it is asked for.
//
// It is asked for a way of moving, where to be, and what to carry (`Intent`), never for a motion. It goes on by
// steps of its own, all as long, a little ahead of what is seen of it (`shown`, Shown.ts). A step does five things,
// each in one place:
//
// - the wish: what it goes for now. To be somewhere in a way of moving; or, first, to take up the load it
//   is to carry, or to put down the one its hands hold and are wanted without;
// - the choice (Choice.ts): the moment of the library to go on from. It is on its way (its next second
//   goes where its own is to), or comes to what it goes for by a captured arrival there, whichever is
//   nearer to how it now is. That is all there is to walking up, turning, stopping, sitting down,
//   lying down, bending for a load: none has a state or a rule of its own. Between searches the
//   capture plays on at its own pace. A smaller body moves quicker, as its shorter legs swing quicker
//   under the same gravity: time runs as the root of the legs' lengths;
// - the inertia (Inertia.ts): what the body differs by from the capture dies away;
// - the travel: the capture's own steps carry the body. What an arrival will end off its place by is
//   made up over all that the body still moves until then, and on its way it is drawn to where it should
//   be by a share of the way it goes anyway, so it never glides;
// - the fit: that the feet stand on the ground (Feet.ts), that the hands have hold of what they hold (Hands.ts) and
//   that no part goes through another (Touch.ts) is asked of the whole body at once (Fit.ts).
//
// A body asked for more than the captures of its way do goes at their quickest and falls behind.
//
// Its hands are full or empty as the captured person's are, so it goes on only to moments where they are as
// its own: a load comes into its hands, and leaves them, by a captured taking up and putting down alone. What
// one hand holds is no part of how the rest of the body moves: it goes on as a body with free hands does, comes to
// it and lets go of it by a captured going down with one hand, and carries it wherever its other hand is
// enough (Library.ts `keeps`).

/** A place on the ground and the way faced there: x, z (m) and rad about the vertical, 0 along +z. */
export interface Place { x: number; z: number; turn: number }

export interface Intent {
	/** how it is to move: one of the library's ways. One that goes with travelling is the load's own
	 * while it carries one in both hands */
	way: string;
	/** the way it travels in with its hands empty */
	by: string;
	/** where the body is to be `ahead` seconds from what is seen of it now (x, z in m) */
	where( ahead: number, out: Float64Array ): void;
	/** where it is to be in the end, and the way it faces there; for a way of moving made on the
	 * spot, where its hips are in it (null: wherever it is) */
	to: Readonly<Place> | null;
	/** what it is to carry as it travels. It lies beside the body while its hands are wanted for
	 * another way */
	load?: Load | null;
	/** where the load it is to take up lies, or the one it no longer has is to lie: its middle, and
	 * the way its length lies (null: before the body) */
	lies?: Readonly<Place> | null;
}

/** The figure that is posed (Rig.ts reads it from one). Lengths but the first are in legs. */
export interface Figure {
	/** the height of its hip joints over the ground (m) */
	leg: number;
	/** its joints' places from their parents at the T pose (Skeleton.ts) */
	offsets: ArrayLike<number>;
	/** where a foot turns about, from where a person's ankle is (up, ahead) */
	ankle?: readonly [ number, number ] | null;
	/** the end of a foot whose toes do not bend, from where it turns about (up, ahead): such a foot
	 * rises as it rolls over its end, where a person's bends */
	tip?: readonly [ number, number ] | null;
	/** how the body holds itself beside what it does: what each joint leans forward by (rad), beyond
	 * what carries it (an old back's stoop) */
	bearing?: ArrayLike<number> | null;
	/** the fingers of its left and its right hand (null: they stay as they rest) */
	fingers?: readonly [ Fingers, Fingers ] | null;
	/** how thick its parts are (null: as a mean person's) */
	volume?: Volume | null;
}

const GOLDEN = 0.6180339887498949;
/** seconds: what the followed place lags the body's by is made up in the first, and what it faces off
 * by halves in the second */
const FOLLOW = 0.35, FACE = 0.22;
/** frames before a hand does something with what it holds from which its arm goes as the capture's */
const ACTS = 24;
/** m/s²: how quickly a body gathers speed, and how gently it is sure to lose it */
const GATHER = 3, BRAKE = 1.4;
/** how far (legs) the place a body follows goes on ahead of it */
const SLACK = 0.2;
/** m/s from which a body faces the way it goes */
const GOING = 0.35;
/** seconds between two searches */
const SEARCH = 0.12;
/** how much nearer another moment must be before the body leaves the one it follows */
const WORTH = 0.5;
/** a cost under which a body goes on as it is without looking */
const FINE = 0.35;
/** what it costs a body to be still on its way to what it goes for, and more for each second it waits
 * there */
const AWAY = 4, IMPATIENT = 3;
/** and what it costs for each second it goes on in another way of moving than it is asked for: how long it waits for a moment
 * to leave that from */
const LATE = 10;
/** how near (legs) counts as waiting there, and from how far on (legs) an arrival is looked for */
const THERE = 0.35, SIGHT = 6;
/** frames before a capture's end at which the body goes on elsewhere */
const LAST = 6;
/** times to and fro after which a body at rest goes on to another rest as near as OTHER */
const ROUNDS = 2, OTHER = 2.5;
/** what it costs a body at work to come to the same moment again at once, and the seconds in which it
 * forgets half of that; how long ago at most a body put somewhere takes itself to have come to one */
const AGAIN = 2, FORGETS = 90, LONG_AGO = 180;
/** how freely a load is put down about its place, against how exactly a body sits */
const FREELY = 5;
/** the share of a way's seconds that are slower than what counts as its quickest */
const QUICKEST = 0.995;
/** frames over which a capture's speed at a moment is read */
const H = 0.25;
/** the share of its travel a body may be drawn aside by, and of what it moves on its way to an
 * arrival; how far (legs) the foot it stands on may be left behind by that */
const DRAWN = 0.18, MADE_UP = 0.6, HELD = 0.3;
/** how far before a body, or beside it, a load lies clear of its feet (legs), and the step in the ground it
 * is not put down over (m) */
const CLEAR = 0.5, EVEN = 0.05;

/** What a body goes for: the arrivals that end there, and where that is. */
interface Wish {
	arrivals: readonly Arrival[];
	/** the way it travels in until then */
	by: number;
	/** whose captures show what it goes for: one hand may lead in it */
	way: number;
	/** where it, or the middle of the load, is to be (m; turn null: any way round; null: wherever it is) */
	goal: { x: number; z: number; turn: number | null } | null;
	/** how high over the ground there its palms are to be on the load (legs; null: the goal is the body's own) */
	height: number | null;
	/** how far the load reaches as it lies there */
	lay: Lay;
	folds: number;
	loose: number;
	/** where its load is to lie once it is put down (null: wherever that brings it) */
	lies: Readonly<Place> | null;
	/** where it goes on its feet to come there (null: where the intent leads) */
	start: Place | null;
}

export class Performer {

	readonly library: Library;
	private readonly choice: Choice;
	body: Figure;
	/** what is seen of it now. All else here is the body as far ahead of that as it is worked out */
	readonly shown = new Shown();
	/** where the body is, and which way it faces */
	readonly place: Place = { x: 0, z: 0, turn: 0 };
	/** its pose: each joint's turn in the space of the place, and its place there (legs, from the ground under it) */
	readonly turns = new Float32Array( COUNT * 4 );
	readonly places = new Float32Array( COUNT * 3 );
	/** which hand leads where one does */
	leftHanded = false;
	/** its hands, and the load in them or on the ground beside it */
	readonly hands = new Hands();
	readonly feet = new Feet();
	/** the space its pose is in */
	readonly space = new Space();
	/** what its parts are to each other, and the pose fitted to that */
	readonly touches = new Touches();
	readonly whole = new Fit();
	/** seconds from what is seen of it to the last of its steps */
	private early = 0;

	// the moment of the library it follows, and the arrival it comes by (null: it is on its way)
	private at = 0;
	private mirrored = false;
	private arrival: Arrival | null = null;
	private wish: Wish = { arrivals: [], by: 0, way: 0, goal: null, height: null, lay: { long: 0, deep: 0, high: 0, both: false }, folds: 1, loose: 1, lies: null, start: null };
	private wished = '';
	// its goal is another than at the last step
	private moved = false;
	// seconds since the last search, and those it has waited where it can come to what it goes for
	private since = 0;
	private waited = 0;
	// and those it has moved in another way than it is asked for
	private late = 0;
	// the seconds it has moved, and when it was last at each arrival; those it never came to count as
	// long ago each by its own `pick`, so no two bodies go about a thing in the same order
	private age = 0;
	private pick = 0;
	private readonly left = new Map<Arrival, number>();
	private readonly again: number[] = [];
	// it goes back through its stay at rest, and how often it has turned round there
	private back = false;
	private rounds = 0;

	private readonly inertia = new Inertia();
	private readonly pose = newPose();
	private readonly spare = newPose();
	private readonly was = newPose();
	private readonly wasRates = newRates();
	private readonly is = newPose();
	private readonly isRates = newRates();
	// the place it follows, moving as a body can: x, z, facing, their rates
	private readonly led = new Float64Array( 3 );
	private readonly ledRate = new Float64Array( 3 );
	// what the root's own speed differs by from the capture's, and the seconds until that is gone
	private readonly rootOff = new Float64Array( 3 );
	private readonly rootRate = new Float64Array( 3 );
	private readonly rootPush = new Float64Array( 3 );
	private rootLeft = 0;
	// how much quicker than the captured body's its time runs, and how much slower than it would for what it holds
	// (`Hands.pace`); and how many frames that is in this step
	private quicker = 1;
	private pace = 1;
	private goes = 0;
	// how the capture goes, seen from the place (m/s), and by how much longer than its steps the body's are
	private readonly going = new Float64Array( 2 );
	private stride = 0;
	// how much higher than the ground under the body the capture has that under each foot (legs)
	private readonly tread = new Float64Array( 2 );
	// the capture's own pose; when each of its feet comes down, and where; and as the body passes to it, how much quicker each
	// of the one it left goes
	private readonly own = newPose();
	private readonly lands: ( { in: number; x: number; z: number } | null )[] = [ null, null ];
	private readonly swung = new Float64Array( 6 );
	private readonly swings = new Float64Array( 6 );
	private readonly query = new Float32Array( FEATURES );
	/** the quickest each way's captures get along (legs a second): a body asked for more goes at
	 * that, and falls behind */
	private readonly paces: readonly number[];
	private fresh = true;
	// it went on from another moment in this step
	private passed = false;
	// the hand that goes down alone has touched in this step what it went for
	private touched = false;

	constructor( choice: Choice, body: Figure ) {

		this.choice = choice;
		this.library = choice.library;
		this.body = body;
		const { root, fps, runs } = this.library;
		this.paces = runs.map( ( own ) => {

			const gone: number[] = [];
			for ( const r of own ) for ( let f = r.start + fps; f < r.end; f ++ ) gone.push( Math.hypot( root[ f * 3 ] - root[ ( f - fps ) * 3 ], root[ f * 3 + 1 ] - root[ ( f - fps ) * 3 + 1 ] ) );
			return gone.sort( ( a, b ) => a - b )[ Math.floor( gone.length * QUICKEST ) ] ?? 0;

		} );

	}

	/** The way of moving it goes for: it shows it, or is on the way to it. */
	get moves(): string {

		return this.library.ways[ this.wish.way ];

	}

	/** Whether its hands hold its load. */
	get holding(): boolean {

		return this.full || this.hands.single && this.hands.held;

	}

	// whether the captured person's do
	private get full(): boolean {

		return this.library.contact[ Math.floor( this.at ) ] >> 2 > 0;

	}

	private wayOf( name: string ): number {

		const w = this.library.ways.indexOf( name );
		if ( w < 0 || ! this.library.runs[ w ].length ) throw new Error( `the library shows no way of moving named ${ name }` );
		return w;

	}

	// the way of moving with a load in both hands or on the shoulder, and that of a hand going down alone
	private wayWith( load: Load ): number {

		const { library: { holds, runs }, hands } = this, by = load.id === hands.load?.id ? hands.hold! : holdOf( load, this.body.leg ), w = load.way && ! singly( by ) ? this.wayOf( load.way ) : holds.findIndex( ( h, i ) => runs[ i ].length > 0 && h === ( singly( by ) ? 'hand' : by === 'shoulder' ? by : 'hands' ) );
		if ( w < 0 ) throw new Error( `the library shows no way of moving with ${ load.id }` );
		return w;

	}

	/** Put it somewhere, already moving as asked, or at rest so. `pick` in [ 0, 1): which of the moments
	 * the library has of that. `load`: what it carries, or what lies beside it. */
	put( place: Readonly<Place>, way: string, pick: number, load: Load | null, ground: Ground ): void {

		const { library, body: { leg } } = this, asked = this.wayOf( way ), goes = library.travels[ asked ], single = load !== null && singly( holdOf( load, leg ) ), w = goes && load && ! single ? this.wayWith( load ) : asked;
		const still = library.comes[ w ].filter( ( a ) => a.still ), enters = library.enters[ w ], a = still[ Math.floor( pick * still.length ) ] ?? enters[ Math.floor( pick * enters.length ) ];
		this.at = a.still ? Math.floor( a.at + pick * 7919 % 1 * ( a.end - 1 - a.at ) ) : a.at;
		this.mirrored = library.handed[ w ] ? this.leftHanded : Math.floor( pick * 1024 ) % 2 === 1;
		this.arrival = a;
		this.pick = pick;
		this.age = 0;
		this.left.clear();
		this.wished = '';
		this.since = this.stride = this.waited = this.late = this.rounds = 0;
		this.pace = 1;
		this.back = false;
		this.going.fill( 0 );
		Object.assign( this.place, { x: place.x, z: place.z, turn: place.turn } );
		this.led.set( [ place.x, place.z, place.turn ] );
		for ( const rate of [ this.ledRate, this.rootOff, this.rootRate, this.rootPush ] ) rate.fill( 0 );
		this.inertia.reset();
		this.feet.reset();
		this.whole.reset();
		this.hands.reset( load, leg, single ? goes || library.keeps[ asked ] : this.full );
		this.touches.reset();
		if ( load && ! this.holding ) this.beside( load, place, ground );
		this.fresh = true;
		this.shown.reset();
		// (bodies put down together do not all take their steps in the same frame)
		this.early = - ( pick * 7919 % 1 ) * STEP;

	}

	/** `dt` seconds go by. `ground`: its height at a point (m). */
	step( dt: number, intent: Intent, ground: Ground ): void {

		if ( ! ( dt > 0 ) ) return;
		this.early -= dt;
		while ( this.early < EARLY ) {

			this.early += STEP;
			this.goOn( STEP, intent, ground );

		}
		this.shown.see( this.body, this.early );

	}

	// a step of its own
	private goOn( dt: number, intent: Intent, ground: Ground ): void {

		const { library, body } = this;
		this.pace += ( this.hands.pace - this.pace ) * ( 1 - 2 ** ( - dt / 0.06 ) );
		this.quicker = Math.sqrt( library.stretches[ library.stretch[ Math.floor( this.at ) ] ].leg / body.leg ) * this.pace;
		const rate = this.quicker, go = this.goes = dt * rate * library.fps;
		const anew = this.aim( intent, ground );
		this.lead( dt, intent );

		// on along the capture
		const was = this.at, { arrival } = this;
		if ( arrival?.still && was >= arrival.at ) this.sway( arrival, go );
		else this.at = Math.min( was + go, library.last( Math.floor( was ) ) );
		this.travel( dt, was );
		this.inertia.step( dt );
		this.since += dt;
		this.age += dt;
		if ( this.arrival && this.at >= this.arrival.at ) this.left.set( this.arrival, this.age );
		this.touched = this.reaches !== null && was < this.reaches.at && this.at >= this.reaches.at;
		this.choose( dt, rate, intent, anew, ground );

		library.sample( this.at, this.mirrored, this.pose );
		this.own.turns.set( this.pose.turns );
		this.own.hips.set( this.pose.hips );
		this.inertia.apply( this.pose );
		// (a hand that has something to do with what it holds does it as the capture does)
		this.hands.carry( dt * rate, this.pose, library, body.leg, this.leftHanded ? 0 : 1, this.acts );
		if ( body.bearing ) for ( const pose of [ this.pose, this.own ] ) this.bear( body.bearing, pose );
		this.fit( dt, ground );
		this.tell();
		this.fresh = this.passed = false;

	}

	// what is to be seen of that
	private tell(): void {

		const { place, feet, hands, whole, library, body, space } = this, moment = this.shown.next(), frame = Math.floor( this.at ), way = library.way[ frame ];
		moment.place.set( [ place.x, place.z, place.turn, feet.height, feet.tilt[ 0 ], feet.tilt[ 1 ] ] );
		whole.tell( moment );
		feet.tell( moment, body, space );
		hands.tell( moment );
		moment.way = way === BETWEEN ? null : library.ways[ way ];
		moment.take = library.stretches[ library.stretch[ frame ] ].take;
		moment.frame = frame;
		moment.mirrored = this.mirrored;

	}

	// ---- the wish

	// What it goes for now. Returns whether that is another thing than before.
	private aim( intent: Intent, ground: Ground ): boolean {

		const { library, hands, wish, place, body } = this, { load = null, lies = null } = intent, asked = this.wayOf( intent.way ), goes = library.travels[ asked ], { holding } = this;
		if ( load?.id !== hands.load?.id && hands.off ) {

			// another load than the one that lies there: it lies where it is said to, or where that did, or
			// before a body that goes off with it, or beside one that stays
			const had = hands.load;
			hands.has( load, body.leg );
			if ( load && lies ) hands.lay( lies.x, lies.z, lies.turn, ground );
			else if ( load && had ) hands.lay( hands.at[ 0 ], hands.at[ 2 ], hands.turn, ground );
			else if ( load ) this.beside( load, goes ? place : intent.to ?? place, ground, goes );

		}
		const held = holding ? hands.load : null, frame = Math.floor( this.at ), { single } = hands;
		// (one hand may keep its load on the spot too)
		const bears = goes || single && library.keeps[ asked ], by = held && ! single ? this.wayWith( held ) : this.wayOf( intent.by );
		const rid = held !== null && ( ! bears || load?.id !== held.id ), take = ! holding && bears && load !== null && load.id === hands.load?.id;
		const way = take ? this.wayWith( load ) : held && ! single && goes ? by : asked, entering = ! rid && ! take && goes && library.way[ frame ] !== way;
		const wished = rid ? `rid ${ held.id }` : take ? `take ${ load.id }` : `${ entering ? 'into' : 'be' } ${ way }`, anew = wished !== this.wished;
		this.wished = wished;
		if ( ! rid ) wish.lies = null;
		wish.by = rid || take || ! goes ? by : way;
		wish.way = rid ? this.wayWith( held ) : way;
		wish.arrivals = rid ? library.lets[ wish.way ] : take ? library.takes[ way ] : entering ? library.enters[ way ] : library.comes[ way ];
		const { x, z, turn } = intent.to ?? place;
		if ( rid ) {

			// (where it is put down is settled as it begins to be)
			if ( anew ) {

				wish.lies = load?.id !== held.id ? lies : null;
				if ( wish.lies ) this.to( held, wish.lies.x, wish.lies.z, wish.lies.turn );
				else if ( goes ) this.goal( x + Math.sin( turn ) * CLEAR * body.leg, z + Math.cos( turn ) * CLEAR * body.leg, null );
				else this.goal( ...this.aside( held, { x, z, turn }, ground ), null );

			}
			this.kind( held, wish.lies ? 1 : FREELY );

		} else if ( take ) {

			this.to( load, hands.at[ 0 ], hands.at[ 2 ], hands.turn );
			this.kind( load, 1 );

		} else {

			if ( entering || ! intent.to ) wish.goal = null;
			else this.goal( x, z, turn );
			this.kind( null, 1 );

		}
		if ( anew ) this.waited = 0;
		if ( ! rid && ! take && goes ) wish.start = null;
		else if ( ! wish.start || anew || this.moved ) wish.start = this.before( wish );
		this.moved = false;
		return anew;

	}

	private goal( x: number, z: number, turn: number | null ): void {

		const { wish } = this, was = wish.goal;
		if ( was && was.turn !== null === ( turn !== null ) && Math.hypot( was.x - x, was.z - z ) < 0.03 && Math.abs( wrap( ( was.turn ?? 0 ) - ( turn ?? 0 ) ) ) < 0.05 ) {

			Object.assign( was, { x, z, turn } );
			return;

		}
		wish.goal = { x, z, turn };
		this.moved = true;

	}

	// its hands are to come to a load that lies there, or is to
	private to( load: Load, x: number, z: number, turn: number ): void {

		if ( ! this.hands.single ) return this.goal( x, z, turn - acrossOf( load ) );
		// (one hand comes to where it holds it, and to what is not long from any side)
		const { at, way } = barOf( load, _bar ), c = Math.cos( turn ), s = Math.sin( turn );
		this.goal( x + at[ 0 ] * c + at[ 2 ] * s, z + at[ 2 ] * c - at[ 0 ] * s, way[ 0 ] ? turn + Math.PI / 2 : way[ 2 ] ? turn : null );

	}

	private kind( load: Load | null, loose: number ): void {

		const { wish, hands: { hold, single }, body: { leg } } = this;
		wish.height = load ? palmOn( load, hold!, leg ) : null;
		if ( load ) wish.lay = layOf( load, single, leg );
		wish.folds = ! load ? 1 : single ? 2 : foldsOf( load );
		wish.loose = loose;

	}

	/** The captured going down, of one hand, that it follows to take its load up or put it down. */
	private get reaches(): Arrival | null {

		const { arrival, wish, hands } = this;
		return arrival && wish.height !== null && hands.single && wish.arrivals.includes( arrival ) ? arrival : null;

	}

	// whether the hand that holds something does, or is about to do, as the captured one does: it puts it down, or
	// brings it to the mouth
	private get acts(): boolean {

		const { arrival, wish, library } = this;
		return arrival !== null && ! library.travels[ wish.way ] && library.handed[ wish.way ] && wish.arrivals.includes( arrival ) && arrival.at - this.at < ACTS;

	}

	// where a load lies out of the way of a body that works at a place: on the side of the hand it does not
	// lead with, on the nearest ground there without a step in it
	private aside( { half }: Load, { x, z, turn }: Readonly<Place>, ground: Ground ): [ number, number ] {

		const side = this.leftHanded ? - 1 : 1, sx = Math.cos( turn ) * side, sz = - Math.sin( turn ) * side, long = Math.max( half[ 0 ], half[ 2 ] );
		const step = ( px: number, pz: number, dx: number, dz: number ) => Math.abs( ground( px, pz ) - ( ground( px + dx, pz + dz ) + ground( px - dx, pz - dz ) ) / 2 );
		let out = CLEAR * this.body.leg + Math.min( half[ 0 ], half[ 2 ] );
		for ( let k = 0; k < 8; k ++, out += 0.1 ) {

			const px = x + sx * out, pz = z + sz * out;
			if ( step( px, pz, sx * long, sz * long ) < EVEN && step( px, pz, sz * long, - sx * long ) < EVEN ) break;

		}
		return [ x + sx * out, z + sz * out ];

	}

	// lay a load beside a place, or before it, its length across
	private beside( load: Load, place: Readonly<Place>, ground: Ground, before = false ): void {

		const { x, z, turn } = place, far = CLEAR * this.body.leg + Math.min( load.half[ 0 ], load.half[ 2 ] );
		if ( before ) this.hands.lay( x + Math.sin( turn ) * far, z + Math.cos( turn ) * far, turn + Math.PI / 2, ground );
		else this.hands.lay( ...this.aside( load, place, ground ), turn, ground );

	}

	// Where to be on the feet, facing which way, to come to what is wished for as some arrival does:
	// the nearest.
	private before( { arrivals, goal, height, lay, folds, way }: Wish ): Place {

		const { place, body: { leg } } = this, out: Place = { ...place };
		if ( ! goal ) return out;
		let best = Infinity;
		const heading = Math.hypot( goal.x - place.x, goal.z - place.z ) > CLEAR * leg ? Math.atan2( goal.x - place.x, goal.z - place.z ) : place.turn;
		for ( const a of arrivals ) for ( const mirrored of this.sides( way ) ) for ( let k = 0; k < folds; k ++ ) {

			const flip = mirrored ? - 1 : 1, [ sx, sz, st ] = spotOf( a, lay, _s ), hands = height !== null;
			this.library.between( a.stood, a.at, mirrored, _d );
			let turn = ( goal.turn ?? heading ) + k * 2 * Math.PI / folds - ( hands && goal.turn !== null ? st * flip : 0 );
			let x = goal.x, z = goal.z;
			const back = ( dx: number, dz: number ) => {

				const c = Math.cos( turn ), s = Math.sin( turn );
				x -= ( dx * c + dz * s ) * leg;
				z -= ( dz * c - dx * s ) * leg;

			};
			if ( hands ) back( sx * flip, sz );
			turn -= _d[ 2 ];
			back( _d[ 0 ], _d[ 1 ] );
			const cost = Math.hypot( x - place.x, z - place.z ) / leg + Math.abs( wrap( turn - place.turn ) ) / 2 + ( hands ? Math.abs( a.spot[ 3 ] - height ) * 4 : 0 );
			if ( cost >= best ) continue;
			best = cost;
			Object.assign( out, { x, z, turn: place.turn + wrap( turn - place.turn ) } );

		}
		return out;

	}

	private sides( way: number ): readonly boolean[] {

		return this.library.handed[ way ] ? this.leftHanded ? RIGHT : LEFT : BOTH;

	}

	// A body at rest, or standing where it was going, goes to and fro through its stay there, slower to
	// either end: a stay as long as it is asked for, with no way from its end to its start to be found.
	private sway( run: Arrival, go: number ): void {

		const last = run.end - 1, left = this.back ? this.at - run.at : last - this.at;
		if ( left < 0.5 ) {

			this.back = ! this.back;
			this.rounds ++;

		}
		const slower = Math.min( Math.sqrt( Math.max( Math.min( this.at - run.at, last - this.at ), 0 ) / 12 ) + 0.05, 1 );
		this.at = Math.min( Math.max( this.at + ( this.back ? - go : go ) * slower, run.at ), last );

	}

	// ---- the way it goes

	// The place the body follows goes on toward where it is asked to be, as a body can: it gathers
	// speed and loses it no quicker than people do, and brakes in time to stand where it is going.
	private lead( dt: number, intent: Intent ): void {

		const { led, ledRate, place, body } = this;
		this.go( led, ledRate, 0, dt, intent );
		// it waits for a body that has not kept up, and goes on from the body's own speed: what is looked
		// for is what a body can do from where it is
		const x = led[ 0 ] - place.x, z = led[ 1 ] - place.z, far = Math.hypot( x, z ), slack = SLACK * body.leg;
		if ( far > slack ) {

			led[ 0 ] = place.x + x * slack / far;
			led[ 1 ] = place.z + z * slack / far;
			const c = Math.cos( place.turn ), s = Math.sin( place.turn ), ux = x / far, uz = z / far, { going } = this;
			const ahead = ledRate[ 0 ] * ux + ledRate[ 1 ] * uz, own = ( going[ 0 ] * c + going[ 1 ] * s ) * ux + ( going[ 1 ] * c - going[ 0 ] * s ) * uz, over = Math.max( ahead - Math.max( own, 0 ), 0 );
			ledRate[ 0 ] -= ux * over;
			ledRate[ 1 ] -= uz * over;

		}

	}

	private go( at: Float64Array, speed: Float64Array, ahead: number, dt: number, intent: Intent ): void {

		const { wish: { start, by }, body, place } = this, where = ( t: number, out: Float64Array ) => {

			if ( start ) out[ 0 ] = start.x, out[ 1 ] = start.z;
			else intent.where( this.early + t, out );

		};
		where( ahead, _p );
		where( ahead + 0.1, _n );
		where( ahead + 1.5, _e );
		const vx = ( _n[ 0 ] - _p[ 0 ] ) * 10, vz = ( _n[ 1 ] - _p[ 1 ] ) * 10, pace = Math.hypot( vx, vz );
		let x = vx + ( _p[ 0 ] - at[ 0 ] ) / FOLLOW, z = vz + ( _p[ 1 ] - at[ 1 ] ) / FOLLOW;
		// no quicker than a quarter over the pace it follows (left well behind, half as quick again),
		// nor, having a step to make up, than a stroll; and no quicker than it can stop from by where
		// it is going
		const behind = Math.hypot( _p[ 0 ] - at[ 0 ], _p[ 1 ] - at[ 1 ] ) / body.leg, brisk = 1.25 + 0.25 * smooth( behind / 3 );
		const left = Math.hypot( _e[ 0 ] - at[ 0 ], _e[ 1 ] - at[ 1 ] );
		const can = this.paces[ by ] * body.leg * this.quicker * ( 1 + DRAWN );
		const most = Math.min( Math.max( pace * brisk, ( 0.8 + 0.5 * smooth( ( behind - 1 ) / 2 ) ) * Math.sqrt( body.leg ) ), Math.sqrt( 2 * BRAKE * left ) + 0.02, can ), fast = Math.hypot( x, z );
		if ( fast > most ) {

			x *= most / fast;
			z *= most / fast;

		}
		const ax = x - speed[ 0 ], az = z - speed[ 1 ], change = Math.hypot( ax, az ), k = change > GATHER * dt ? GATHER * dt / change : 1;
		speed[ 0 ] += ax * k;
		speed[ 1 ] += az * k;
		at[ 0 ] += speed[ 0 ] * dt;
		at[ 1 ] += speed[ 1 ] * dt;
		// it faces the way it goes, and as it is asked to where it comes to stand
		const goes = Math.hypot( speed[ 0 ], speed[ 1 ] ), facing = ( start ?? intent.to ?? place ).turn;
		const face = facing + wrap( Math.atan2( speed[ 0 ], speed[ 1 ] ) - facing ) * smooth( ( goes / GOING - 0.6 ) / 0.8 );
		_f[ 0 ] = wrap( at[ 2 ] - face );
		_fr[ 0 ] = speed[ 2 ];
		decay( _f, _fr, 0, FACE, dt );
		at[ 2 ] = face + _f[ 0 ];
		speed[ 2 ] = _fr[ 0 ];

	}

	// The next second of that, as a search looks for it.
	private look( rate: number, intent: Intent, ground: Ground ): void {

		const { place, body, query, library } = this, h = 1 / 30;
		const c = Math.cos( place.turn ), s = Math.sin( place.turn ), path = library.scale[ FROM.path ] / body.leg, face = library.scale[ FROM.facing ], rise = library.scale[ FROM.rise ] / body.leg;
		_at.set( this.led );
		_speed.set( this.ledRate );
		const here = ground( place.x, place.z );
		let t = 0;
		for ( let i = 0; i < AHEAD.length; i ++ ) {

			const until = AHEAD[ i ] / rate;
			while ( t < until - 1e-6 ) {

				const step = Math.min( h, until - t );
				this.go( _at, _speed, t, step, intent );
				t += step;

			}
			const x = _at[ 0 ] - place.x, z = _at[ 1 ] - place.z, a = _at[ 2 ] - place.turn;
			query[ FROM.path + i * 2 ] = ( x * c - z * s ) * path;
			query[ FROM.path + i * 2 + 1 ] = ( x * s + z * c ) * path;
			query[ FROM.facing + i * 2 ] = Math.sin( a ) * face;
			query[ FROM.facing + i * 2 + 1 ] = Math.cos( a ) * face;
			query[ FROM.rise + i ] = ( ground( _at[ 0 ], _at[ 1 ] ) - here ) * rise;

		}

	}

	private movedAt( at: number ): number {

		const { moved } = this.library, f = Math.floor( at ), g = Math.min( f + 1, this.library.last( f ) );
		return moved[ f ] + ( moved[ g ] - moved[ f ] ) * ( at - f );

	}

	// What the arrival, played on from here, ends off its goal by (m, rad).
	private short( arrival: Arrival, { goal, height, lay, folds }: Wish, out: Float64Array ): void {

		const { at } = arrival, { place, body: { leg }, mirrored } = this, flip = mirrored ? - 1 : 1;
		this.library.between( Math.min( this.at, at ), at, mirrored, _d );
		let turn = place.turn;
		const C = Math.cos( turn ), S = Math.sin( turn );
		let x = place.x + ( _d[ 0 ] * C + _d[ 1 ] * S ) * leg, z = place.z + ( _d[ 1 ] * C - _d[ 0 ] * S ) * leg;
		turn += _d[ 2 ];
		if ( height !== null ) {

			const c = Math.cos( turn ), s = Math.sin( turn );
			spotOf( arrival, lay, _s );
			x += ( _s[ 0 ] * flip * c + _s[ 1 ] * s ) * leg;
			z += ( _s[ 1 ] * c - _s[ 0 ] * flip * s ) * leg;
			turn += _s[ 2 ] * flip;

		}
		out[ 0 ] = goal!.x - x;
		out[ 1 ] = goal!.z - z;
		out[ 2 ] = goal!.turn === null ? 0 : folded( goal!.turn - turn, folds );

	}

	// The capture's step carries the body, and what its last capture's speed differs by dies away.
	private travel( dt: number, was: number ): void {

		const { place, body, rootOff, rootRate, rootPush, led, library, arrival, wish } = this, { leg } = body;
		library.rootAt( was, this.mirrored, _r0 );
		library.rootAt( this.at, this.mirrored, _r1 );
		const c = Math.cos( _r0[ 2 ] ), s = Math.sin( _r0[ 2 ] ), x = _r1[ 0 ] - _r0[ 0 ], z = _r1[ 1 ] - _r0[ 1 ];
		for ( let k = 0; k < 3; k ++ ) away( rootOff, rootRate, rootPush, k, this.rootLeft, dt );
		this.rootLeft -= dt;
		const side = ( x * c - z * s ) * leg + rootOff[ 0 ] * dt, forward = ( x * s + z * c ) * leg + rootOff[ 1 ] * dt, turned = _r1[ 2 ] - _r0[ 2 ] + rootOff[ 2 ] * dt;
		const C = Math.cos( place.turn ), S = Math.sin( place.turn ), X = place.x, Z = place.z;
		place.x += side * C + forward * S;
		place.z += forward * C - side * S;
		place.turn += turned;
		if ( arrival && this.at < arrival.at ) {

			// what it will end off its place by is made up over all it moves until then
			const moves = this.movedAt( this.at ) - this.movedAt( was ), left = library.moved[ arrival.at ] - this.movedAt( was ), share = Math.min( moves / Math.max( left, 1e-6 ), 1 );
			if ( wish.goal && wish.arrivals.includes( arrival ) ) {

				this.short( arrival, wish, _e3 );
				place.turn += within( _e3[ 2 ] * share, moves * MADE_UP * 2 );
				this.short( arrival, wish, _e3 );
				const far = Math.hypot( _e3[ 0 ], _e3[ 1 ] ), k = Math.min( share, moves * leg * MADE_UP / Math.max( far, 1e-6 ) );
				place.x += _e3[ 0 ] * k;
				place.z += _e3[ 1 ] * k;

			}

		} else {

			// (once there it keeps to its place, and otherwise to where it is to be)
			const { goal } = wish, there = arrival && goal && wish.height === null;
			const gone = Math.hypot( side, forward ), dx = ( there ? goal.x : led[ 0 ] ) - place.x, dz = ( there ? goal.z : led[ 1 ] ) - place.z, far = Math.hypot( dx, dz );
			if ( far > 1e-6 && ( there || ! arrival ) ) {

				// (no further than the foot it stands on lets it)
				const { planted, foot } = this.feet, lag = Math.max( ...foot.map( ( [ fx, fz ], i ) => planted[ i ] ? - ( fx * dx + fz * dz ) / far : 0 ) ) / leg;
				const k = Math.min( far * ( 1 - 2 ** ( - dt / 0.25 ) ), gone * DRAWN * ( 1 - smooth( lag / HELD ) ) ) / far;
				place.x += dx * k;
				place.z += dz * k;

			}
			const a = there ? wrap( ( goal.turn ?? place.turn ) - place.turn ) : arrival ? 0 : wrap( led[ 2 ] - place.turn );
			place.turn += within( a * ( 1 - 2 ** ( - dt / 0.25 ) ), Math.abs( turned ) * DRAWN + gone / leg * 0.35 );

		}
		// its steps are as much longer or shorter than the capture's as it goes further or less far
		const ex = ( place.x - X ) / dt, ez = ( place.z - Z ) / dt, ox = ( x * c - z * s ) * leg / dt, oz = ( x * s + z * c ) * leg / dt;
		const ease = 1 - 2 ** ( - dt / 0.06 ), { going } = this;
		going[ 0 ] += ( ox - going[ 0 ] ) * ease;
		going[ 1 ] += ( oz - going[ 1 ] ) * ease;
		const pace = Math.hypot( ox, oz ), went = ( ( ex * C - ez * S ) * ox + ( ex * S + ez * C ) * oz ) / Math.max( pace, 1e-6 );
		const longer = smooth( pace / 0.4 ) * within( went / Math.max( pace, 0.1 ) - 1, 0.35 );
		this.stride += ( longer - this.stride ) * ( 1 - 2 ** ( - dt / 0.08 ) );

	}

	// ---- the choice

	private choose( dt: number, rate: number, intent: Intent, anew: boolean, ground: Ground ): void {

		const { library, query, place, body, wish, choice, mirrored, full } = this, frame = Math.floor( this.at ), { arrivals, by } = wish, entering = library.enters[ by ];
		// (an arrival it came by, not over yet, may serve what it now goes for)
		const { arrival } = this, serves = ( a: Arrival ) => frame >= a.lead && frame < ( a.still ? a.end : a.end - LAST ) && ( frame < a.at || arrival === a || ! library.travels[ wish.way ] );
		const here = arrival && arrivals.includes( arrival ) && serves( arrival ) ? arrival : arrivals.find( serves ) ?? null;
		const start = wish.start ?? intent.to ?? place, shows = library.way[ frame ], shown = shows === by, run = shows === BETWEEN ? null : library.runs[ shows ].find( ( r ) => frame >= r.start && frame < r.end )!;
		intent.where( this.early + 1, _n );
		const waits = wish.start !== null || Math.hypot( _n[ 0 ] - start.x, _n[ 1 ] - start.z ) < THERE * body.leg;
		this.late = shown || here !== null && this.arrival === here ? 0 : this.late + dt;
		// (it stays as impatient as it was when it set out for one, or it would go back to waiting)
		if ( here && this.arrival === here ) this.waited = frame < here.at ? this.waited : 0;
		else if ( waits && Math.hypot( start.x - place.x, start.z - place.z ) < THERE * body.leg ) this.waited += this.since;

		// what it costs to go on as it is, by the arrival and on its way
		const goal = this.seen( wish ), restless = here !== null && here === this.arrival && here.still && frame >= here.at && this.rounds >= ROUNDS;
		// (and by one into the way it travels in)
		const into = arrival && arrival !== here && frame < arrival.at && entering.includes( arrival ) ? arrival : null;
		const coming = ! here ? Infinity : restless ? OTHER : choice.coming( here, frame, mirrored, goal, 0 );
		if ( here && ( coming < FINE || anew && this.arrival === here ) ) {

			this.arrival = here;
			return;

		}
		const ending = ( ! here || this.arrival !== here ) && ! into && ( ! run || run.end - frame < LAST );
		if ( this.since < SEARCH && ! anew && ! ending ) return;
		if ( ! anew && ending && this.since < SEARCH / 3 && this.arrival ) return;
		this.since = 0;

		const own = _own, o = frame * FEATURES;
		if ( mirrored ) Library.mirror( library.features, o, own );
		else own.set( library.features.subarray( o, o + FEATURES ) );
		query.set( own.subarray( FROM.feet ), FROM.feet );
		// its feet where they stand, whatever the capture it goes by has them
		const { planted, foot } = this.feet, c = Math.cos( place.turn ), s = Math.sin( place.turn ), scale = library.scale[ FROM.feet ] / body.leg;
		for ( let i = 0; i < 2; i ++ ) if ( planted[ i ] ) {

			query[ FROM.feet + i * 3 ] += ( foot[ i ][ 0 ] * c - foot[ i ][ 1 ] * s ) * scale;
			query[ FROM.feet + i * 3 + 2 ] += ( foot[ i ][ 0 ] * s + foot[ i ][ 1 ] * c ) * scale;

		}
		this.look( rate, intent, ground );
		const away = AWAY + this.waited * IMPATIENT, onward = into ? choice.into( query, into, frame, mirrored ) + away : run && run.end - frame >= LAST ? choice.cost( query, frame, mirrored ) + away + this.late * LATE : Infinity;
		const now = Math.min( coming, onward );
		if ( shown && onward - away < FINE && onward <= coming && Math.hypot( start.x - place.x, start.z - place.z ) > SIGHT * body.leg ) {

			this.arrival = null;
			return;

		}

		// what it would cost to go on from the best other moment
		let best: Found | null = null, least = now - ( now === Infinity ? 0 : WORTH );
		const way = shown ? choice.along( query, by, this.sides( by ), least - away, frame ) : arrivals === entering ? null : choice.toward( query, entering, null, this.sides( by ), full, least - away, frame, { until: 1 } );
		if ( way ) {

			best = way;
			least = way.cost + away;

		}
		const near = wish.goal === null || Math.hypot( wish.goal.x - place.x, wish.goal.z - place.z ) < SIGHT * body.leg;
		if ( near ) best = choice.toward( query, arrivals, goal, this.sides( wish.way ), full, least, frame, { until: wish.height !== null ? - COMING : arrivals === entering ? 1 : Infinity, not: restless ? [ here.at, here.end ] : undefined, again: library.travels[ wish.way ] || library.rests[ wish.way ] ? undefined : this.familiar( arrivals ) } ) ?? best;
		if ( restless ) this.rounds = 0;
		if ( ! best ) {

			this.arrival = coming <= onward ? here : into;
			return;

		}
		this.follow( best, rate );

	}

	// What each arrival at its work costs for having been come to not long ago: a person does not do the
	// same over again, though it is what lies nearest to how they are. (Where it stands, sits or lies
	// it keeps to what brings it there best.)
	private familiar( arrivals: readonly Arrival[] ): readonly number[] {

		const { again, left, pick, age } = this;
		again.length = arrivals.length;
		for ( let i = 0; i < arrivals.length; i ++ ) again[ i ] = AGAIN * 2 ** ( ( ( left.get( arrivals[ i ] ) ?? - ( pick + i * GOLDEN ) % 1 * LONG_AGO ) - age ) / FORGETS );
		return again;

	}

	// What it goes for, seen from where it is.
	private seen( { goal, height, lay, folds, loose }: Wish ): Goal | null {

		if ( ! goal ) return null;
		const { place, body: { leg } } = this, c = Math.cos( place.turn ), s = Math.sin( place.turn ), x = ( goal.x - place.x ) / leg, z = ( goal.z - place.z ) / leg;
		return { x: x * c - z * s, z: x * s + z * c, turn: goal.turn === null ? null : goal.turn - place.turn, height, lay, folds, loose };

	}

	// The body passes to another moment of the library, keeping its pose and its speed.
	private follow( found: Found, rate: number ): void {

		const { was, wasRates, is, isRates, rootOff, swung, swings } = this;
		this.motion( this.at, this.mirrored, rate, was, wasRates, _s0 );
		swung.set( swings );
		this.motion( found.frame, found.mirrored, rate, is, isRates, _s1 );
		for ( let k = 0; k < 6; k ++ ) swung[ k ] -= swings[ k ];
		if ( this.fresh ) this.inertia.reset();
		else this.inertia.pass( was, wasRates, is, isRates, this.quicker );
		for ( let k = 0; k < 3; k ++ ) rootOff[ k ] = this.fresh ? 0 : rootOff[ k ] + _s0[ k ] - _s1[ k ];
		this.rootLeft = timeToGo( Math.hypot( rootOff[ 0 ], rootOff[ 1 ] ) / this.body.leg + Math.abs( rootOff[ 2 ] ) * TURNING, this.quicker );
		this.passed = true;
		this.at = found.frame;
		this.mirrored = found.mirrored;
		this.since = this.rounds = 0;
		this.back = false;
		this.arrival = found.arrival;

	}

	private treads(): void {

		const f = Math.floor( this.at ), g = Math.min( f + 1, this.library.last( f ) ), { ground } = this.library;
		for ( let k = 0; k < 2; k ++ ) {

			const i = 1 + ( this.mirrored ? 1 - k : k );
			this.tread[ k ] = ground[ f * 3 + i ] + ( ground[ g * 3 + i ] - ground[ f * 3 + i ] ) * ( this.at - f );

		}

	}

	// when the capture's feet that are in the air come down, and where that is from where the body now is
	private falls(): void {

		const { library, mirrored, lands } = this, frame = Math.floor( this.at );
		for ( let i = 0; i < 2; i ++ ) {

			const on = library.lands[ frame * 2 + ( mirrored ? 1 - i : i ) ];
			lands[ i ] = null;
			if ( ! on || on > SOON * library.fps ) continue;
			library.between( this.at, frame + on, mirrored, _d );
			library.footAt( frame + on, mirrored, i, _p );
			const c = Math.cos( _d[ 2 ] ), s = Math.sin( _d[ 2 ] );
			lands[ i ] = { in: ( frame + on - this.at ) / this.quicker / library.fps, x: _d[ 0 ] + _p[ 0 ] * c + _p[ 1 ] * s, z: _d[ 1 ] + _p[ 1 ] * c - _p[ 0 ] * s };

		}

	}

	/** A moment of the library: its pose, how fast that changes, how fast its feet go (`swings`), and how fast its root
	 * goes (m and rad a second: to its side, ahead, and turning). */
	private motion( at: number, mirrored: boolean, rate: number, pose: Pose, rates: Rates, root: Float64Array ): void {

		const { library, spare, swings } = this, last = library.last( Math.floor( at ) ), a = Math.min( at, last - H ), per = library.fps * rate / H;
		ratesOf( library.sample( a, mirrored, pose ), library.sample( a + H, mirrored, spare ), 1 / per, rates );
		swings.fill( 0 );
		for ( const { turns, hips } of [ pose, spare ] ) {

			_feet.set( hips );
			chain( turns, STANDARD, _all, _feet );
			for ( let k = 0; k < 6; k ++ ) swings[ k ] = _feet[ ( k < 3 ? J.leftFoot : J.rightFoot ) * 3 + k % 3 ] - swings[ k ];

		}
		for ( let k = 0; k < 6; k ++ ) swings[ k ] *= per;
		this.library.between( a, a + H, mirrored, root );
		root[ 0 ] *= this.body.leg * per;
		root[ 1 ] *= this.body.leg * per;
		root[ 2 ] *= per;
		library.sample( at, mirrored, pose );

	}

	// ---- the fit

	private fit( dt: number, ground: Ground ): void {

		const { library, body, pose, own, turns, places, place, hands, feet, space, mirrored, wish } = this, frame = Math.floor( this.at ), contact = library.contact[ frame ], volume = body.volume ?? ( this.mean ??= stretched( PERSON, STANDARD, body.offsets ) );
		this.treads();
		this.falls();
		feet.fit( dt, { body, place, pose, own, turns, places, going: this.going, stride: this.stride, planted: mirrored ? ( contact & 1 ) << 1 | contact >> 1 & 1 : contact & 3, treads: this.tread, lands: this.lands, passed: this.passed ? this.swung : null, sole: halfOf( volume[ FOOT ] ), thing: hands.load && ! hands.held ? { at: hands.at, turn: hands.turn, half: hands.load.half } : null }, ground );

		space.set( place, feet.height, feet.tilt[ 0 ], feet.tilt[ 1 ], body.leg );

		// all that is asked of it at once: that no part of it is in another, that it touches what it is to, that its hands have
		// hold of what they hold; and that it stands and looks as it does
		const { reaches, touched, whole, touches } = this, { leg } = body, C = Math.cos( place.turn ), S = Math.sin( place.turn ), { tilt } = feet;
		const under = ( x: number, z: number ) => ( ground( place.x + ( x * C + z * S ) * leg, place.z + ( z * C - x * S ) * leg ) - feet.height ) / leg - z * tilt[ 0 ] - x * tilt[ 1 ];
		const until = reaches || touched ? touched ? Infinity : Math.max( reaches!.at - this.at, 0 ) : this.arrival && frame < this.arrival.at && library.contact[ frame ] >> 2 && ! ( library.contact[ this.arrival.at ] >> 2 ) ? this.arrival.at - this.at : Infinity;
		const anew = this.meets( ground ), both = hands.load !== null && ! hands.single, left = this.met && this.met === this.arrival && this.at < this.met.at ? this.met.at - this.at : Infinity;
		if ( both ) {

			const ago = Math.max( this.at - this.goes, library.stretches[ library.stretch[ frame ] ].start );
			this.alone( own, this.at, this.now );
			library.sample( ago, mirrored, this.spare );
			if ( body.bearing ) this.bear( body.bearing, this.spare );
			this.alone( this.spare, ago, this.ago );

		}
		const later = ( frames: number ): Bodily => {

			const at = Math.min( this.at + frames, library.last( frame ) );
			library.sample( at, mirrored, this.spare );
			if ( body.bearing ) this.bear( body.bearing, this.spare );
			this.alone( this.spare, at, this.then );
			return this.then;

		};
		const by = { library, body, space, under, turns, places, volume, captured: feet.captured, turned: feet.turned, own: this.now, before: this.ago, passed: this.passed, there: this.met && this.there, legs: this.standing, anew, frame, mirrored, lies: wish.lies, busy: wish.height !== null, until, left, pace: this.quicker * library.fps, slow: this.pace, later, touched, leftHanded: this.leftHanded };
		hands.wish( dt, by, ground );
		touches.read( dt, feet.turned, feet.captured, turns, places, volume, under, hands.free );
		whole.start( dt, turns, places, body.offsets, hands.begin( dt, by, whole ) );
		if ( whole.solve( () => {

			touches.ask( whole, volume, under );
			hands.ask( whole, touches, under );

		}, () => {

			feet.ask( whole );
			whole.face( J.head, turns, J.head * 4, feet.turned, J.head * 4, LOOKS );

		}, this.fresh ) ) feet.stand( body, turns, places );
		hands.settle( dt, by, whole );

	}

	private mean: Volume | null = null;

	// Its hands are to take a load, or to let go of it, at a moment of the capture it goes on to, or did at one it comes
	// from (`met`): the body by itself then, seen from where it now is (`there`), and where its legs are (`standing`).
	// Returns whether that is another than at the last step.
	private meets( ground: Ground ): boolean {

		const { arrival, wish, library, body, mirrored, place, there, meeting, spare, feet } = this, { leg } = body, goes = arrival !== null && wish.height !== null && wish.arrivals.includes( arrival );
		const to = goes ? arrival : this.passed || this.fresh ? null : this.met, anew = this.passed || to !== this.met;
		this.met = to;
		if ( ! to ) return anew;
		if ( anew ) {

			library.pose( to.at, mirrored, spare );
			if ( body.bearing ) this.bear( body.bearing, spare );
			this.alone( spare, to.at, meeting );
			there.high = meeting.high;

		}
		library.between( this.at, to.at, mirrored, _d );
		const C = Math.cos( place.turn ), S = Math.sin( place.turn );
		let x = place.x + ( _d[ 0 ] * C + _d[ 1 ] * S ) * leg, z = place.z + ( _d[ 1 ] * C - _d[ 0 ] * S ) * leg, turn = place.turn + _d[ 2 ];
		if ( goes && this.at < to.at ) {

			// (with what it still makes up on its way there: `travel`)
			const left = ( library.moved[ to.at ] - this.movedAt( this.at ) ) * MADE_UP, flip = mirrored ? - 1 : 1, { goal } = wish;
			this.short( to, wish, _e3 );
			turn += within( _e3[ 2 ], left * 2 );
			spotOf( to, wish.lay, _s );
			const c = Math.cos( turn ), s = Math.sin( turn ), dx = goal!.x - ( _s[ 0 ] * flip * c + _s[ 1 ] * s ) * leg - x, dz = goal!.z - ( _s[ 1 ] * c - _s[ 0 ] * flip * s ) * leg - z, k = Math.min( left * leg / Math.max( Math.hypot( dx, dz ), 1e-6 ), 1 );
			x += dx * k;
			z += dz * k;

		}
		const up = ( ground( x, z ) - ground( place.x, place.z ) ) / leg, dx = ( x - place.x ) / leg, dz = ( z - place.z ) / leg, way = turn - place.turn, c = Math.cos( way ), s = Math.sin( way ), ox = dx * C - dz * S, oz = dx * S + dz * C;
		_x[ 0 ] = _x[ 2 ] = 0;
		_x[ 1 ] = Math.sin( way / 2 );
		_x[ 3 ] = Math.cos( way / 2 );
		for ( let j = 0; j < COUNT; j ++ ) {

			const o = j * 3, px = meeting.places[ o ], pz = meeting.places[ o + 2 ];
			there.places[ o ] = ox + px * c + pz * s;
			there.places[ o + 1 ] = meeting.places[ o + 1 ] + up;
			there.places[ o + 2 ] = oz + pz * c - px * s;
			mul( there.turns, j * 4, _x, 0, meeting.turns, j * 4 );

		}
		legsOf( there.places, this.standing );
		legsOf( this.places, _legs );
		for ( let i = 0; i < 2; i ++ ) if ( feet.planted[ i ] && library.stands( this.at, to.at, mirrored ? 1 - i : i ) ) for ( let k = i * 9 + 3; k < i * 9 + 9; k ++ ) this.standing[ k ] = _legs[ k ];
		return anew;

	}

	private met: Arrival | null = null;
	private readonly meeting = bodily();
	private readonly there = bodily();
	private readonly standing = new Float64Array( 18 );
	private readonly now = bodily();
	private readonly ago = bodily();
	private readonly then = bodily();

	// the body by itself in a pose of a capture's, at a moment of it
	private alone( { hips, turns }: Pose, at: number, out: Bodily ): void {

		out.high = this.library.highAt( at );
		out.places.set( hips );
		chain( turns, this.body.offsets, out.turns, out.places );

	}

	// The body leans at its joints: about the axis to its own side, a joint carrying those after it.
	private bear( lean: ArrayLike<number>, { turns: local }: Pose ): void {

		const turns = _all;
		for ( let j = 0; j < COUNT; j ++ ) {

			const p = PARENT[ j ];
			if ( lean[ j ] ) {

				// (its parent already leans: the axis is the space's own, seen from there)
				_x[ 0 ] = Math.sin( lean[ j ] / 2 );
				_x[ 1 ] = _x[ 2 ] = 0;
				_x[ 3 ] = Math.cos( lean[ j ] / 2 );
				if ( p >= 0 ) {

					mul( _x, 0, _x, 0, turns, p * 4 );
					from( _x, 0, turns, p * 4, _x, 0 );

				}
				mul( local, j * 4, _x, 0, local, j * 4 );

			}
			if ( p < 0 ) for ( let k = 0; k < 4; k ++ ) turns[ k ] = local[ k ];
			else mul( turns, j * 4, turns, p * 4, local, j * 4 );

		}

	}

}

/** how much it matters that a body looks where the captured one does (Fit.ts) */
const LOOKS = 1.5;

/** the part of a volume that is a foot; and from how many seconds before it comes down one is on its way there */
const FOOT = PARTS.indexOf( J.leftFoot ), SOON = 1;
/** what a rad of turning counts for in how fast a body goes (legs) */
const TURNING = 0.3;
/** seconds in which it comes to go `by` legs a second quicker or slower, on legs that step at their own time */
const timeToGo = ( by: number, quick: number ): number => Math.max( by * 1.875 / PUSH / quick ** 2, 0.1 );

/** the way a load's length lies from the way a body faces that has it before it (rad) */
const acrossOf = ( load: Load ) => foldsOf( load ) === 2 ? Math.PI / 2 : 0;
const LEFT = [ false ] as const, RIGHT = [ true ] as const, BOTH = [ false, true ] as const;
const bodily = (): Bodily => ( { turns: new Float64Array( COUNT * 4 ), places: new Float64Array( COUNT * 3 ), high: 0 } );
const within = ( v: number, most: number ) => Math.min( Math.max( v, - most ), most );

const _bar = newBar(), _s = new Float64Array( 3 ), _r0 = new Float64Array( 3 ), _r1 = new Float64Array( 3 ), _s0 = new Float64Array( 3 ), _s1 = new Float64Array( 3 );
const _p = new Float64Array( 2 ), _n = new Float64Array( 2 ), _e = new Float64Array( 2 ), _at = new Float64Array( 3 ), _speed = new Float64Array( 3 ), _d = new Float64Array( 3 ), _e3 = new Float64Array( 3 );
const _f = new Float64Array( 1 ), _fr = new Float64Array( 1 ), _x = new Float64Array( 4 ), _own = new Float32Array( FEATURES ), _all = new Float64Array( COUNT * 4 ), _feet = new Float64Array( COUNT * 3 ), _legs = new Float64Array( 18 );

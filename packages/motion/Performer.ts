import { COMING, EACH, MAKES_UP, ROAD, folded, type MotionChoice, type Found, type Goal } from './Choice.ts';
import { AHEAD, BETWEEN, FEATURES, FROM, Library, NEAR, TURNING, legsOf, newPose, palmsOf, spotOf, type Arrival, type Pose, type Tool } from './Library.ts';
import { Above, type Upper } from './Above.ts';
import { Feet, smooth, type Ground } from './Feet.ts';
import { Fit } from './Fit.ts';
import { BENDS, Play, SHAPE, shaped, type Fingers } from './Fingers.ts';
import { SHAPES, type ShapeName } from './Shapes.ts';
import { Touches } from './Touch.ts';
import { PARTS, PERSON, halfOf, stretched, type Volume } from './Volume.ts';
import { Hands, type Bodily } from './Hands.ts';
import { barOf, foldsOf, holdOf, layOf, newBar, palmOn, singly, unevenUnder, type Lay, type Load } from './Load.ts';
import { Inertia, gone as goneBy, newRates, ratesOf, strays, timeOver, type Rates } from './Inertia.ts';
import { Lead, SOON, stopsIn, type Going } from './Lead.ts';
import { AHEAD as EARLY, STEP, Shown } from './Shown.ts';
import { Space } from './Space.ts';
import { COUNT, J, PARENT, STANDARD, chain } from './Skeleton.ts';
import { from, mul, wrap } from './quat.ts';
import type { Part, Together } from './Together.ts';

// One body, always moving: each step answers how it goes on from the pose and the speed it has,
// toward what it is asked for.
//
// It is asked for a way of moving, where to be, and what to carry (`Intent`), never for a motion. It goes on by
// steps of its own, all as long, a little ahead of what is seen of it (`shown`, Shown.ts). A step does six things,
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
// - the lead (Lead.ts): the way it goes, as a person going so would go it, which the choice looks for;
// - the inertia (Inertia.ts): what the body differs by from the capture dies away;
// - the travel: the capture's own steps carry the body. What an arrival will end off its place by is
//   made up over all that the body still moves until then, and what its capture will be off its way by in a
//   moment is made up until then, by a share of the way it goes anyway, so it never glides. What it goes so
//   beside its capture is a speed of its own, which changes as a push changes it and no more suddenly; and as
//   the body passes to another capture, the whole of its speed stays what it was;
// - the fit: that the feet stand on the ground (Feet.ts), that the hands have hold of what they hold (Hands.ts) and
//   that no part goes through another (Touch.ts) is asked of the whole body at once (Fit.ts).
//
// A body asked for more than the captures of its way do goes at their quickest and falls behind.
//
// What a body carries is no part of how the rest of it moves: it goes as whoever walks so, and holds its arms as those do
// who carry so (`captured`). A load comes into its hands, and leaves them, by a captured taking up and putting down alone;
// one hand comes to it and lets go of it by a captured going down with one hand, and carries it wherever its other hand is
// enough (Library.ts `keeps`). Its arms go over to how the captured ones lay theirs down over all the way that those go down,
// from when they set out for it (`acts`).

/** A place on the ground and the way faced there: x, z (m) and rad about the vertical, 0 along +z. */
export interface BodyPlace { x: number; z: number; turn: number }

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
	to: Readonly<BodyPlace> | null;
	/** what it is to carry as it travels. It lies beside the body while its hands are wanted for
	 * another way */
	load?: Load | null;
	/** where the load it is to take up lies, or the one it no longer has is to lie: its middle, and
	 * the way its length lies (null: before the body) */
	lies?: Readonly<BodyPlace> | null;
	/** what it is to do over its hips by itself, whatever its legs are at (Above.ts): it waits for both hands to be rid of what they carry */
	upper?: Upper | null;
	/** the shapes its left hand and its right are to have while they hold nothing (null: as the captured ones') */
	shapes?: readonly [ ShapeName | null, ShapeName | null ] | null;
	/** what it is to do with another (Together.ts): it goes to it, and does that until it is over, whatever else is said here */
	with?: Together | null;
}

/** The figure that is posed (Rig.ts reads it from one). Lengths but the first are in legs. */
export interface BodyFigure {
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
	/** the middle of its left hand's palm, on the skin, from the wrist (null: as a captured person's, `PALM`) */
	palm?: Tool | null;
}

const GOLDEN = 0.6180339887498949;
/** by how much a body's steps are quicker than its capture's at most, and as much longer, for people go faster by both alike */
const BRISK = 0.25;
/** frames before the hands do something with what they hold from which the arms go over to how the captured ones do it, where those set out later */
const ACTS = 24;
/** how far (legs) the place a body follows goes on ahead of it */
const SLACK = 0.2;
/** seconds between two searches */
const SEARCH = 0.12;
/** how much nearer another moment must be before the body leaves the one it follows */
const WORTH = 1;
/** a cost under which a body goes on as it is without looking */
const FINE = 0.35;
/** what it costs a body to be still on its way to what it goes for, and more for each second it waits
 * there */
const AWAY = 4, IMPATIENT = 8;
/** and what it costs for each second it goes on in another way of moving than it is asked for: how long it waits for a moment
 * to leave that from */
const LATE = 3;
/** the most seconds that count of those in which it hardly stirs though it is to go: the share of its pace that is hardly, and the
 * least pace that is going (m/s) */
const LONG = 3, HARDLY = 0.4, GOES = 0.35;
/** how near (legs) counts as waiting there, and from how far on (legs) an arrival is looked for */
const THERE = 0.35, SIGHT = 6;
/** frames before a capture's end at which the body goes on elsewhere, and those after the end of what it came to do in which it
 * may go on as the captured one did then */
const LAST = 6, AFTER = 120;
/** frames in which what its limbs are at may end before it leaves that */
const ENDS = 15;
/** how many times as much nearer another moment must be right after the body has passed to one, and the seconds that halve that */
const AGAIN_SOON = 2, SETTLES = 0.35;
/** times to and fro after which a body at rest goes on to another rest as near as OTHER */
const ROUNDS = 2, OTHER = 2.5;
/** what it costs a body at work to come to the same moment again at once, and the seconds in which it
 * forgets half of that; how long ago at most a body put somewhere takes itself to have come to one */
const AGAIN = 2, FORGETS = 90, LONG_AGO = 180;
/** how freely a load is put down about its place, against how exactly a body sits */
const FREELY = 5;
/** frames over which a capture's speed at a moment is read */
const H = 0.25;
/** the share of its travel a body may be drawn aside by; how far (legs) the foot it stands on may be left behind by that */
const DRAWN = 0.18, HELD = 0.3;
/** and how much it turns beside its capture at most for each leg it goes (rad) */
const TURNED = 0.35;
/** how suddenly at most what it goes and turns beside its capture changes (legs/s², rad/s²) */
const PUSHES = 5, TWISTS = 12, EASILY = 0.7;
/** how far before a body, or beside it, a load lies clear of its feet (legs), and how far from even the ground is that
 * it is not put down on (m) */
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
	lies: Readonly<BodyPlace> | null;
	/** where it goes on its feet to come there (null: where the intent leads) */
	start: BodyPlace | null;
}

export class Performer {

	readonly library: Library;
	private readonly choice: MotionChoice;
	body: BodyFigure;
	/** what is seen of it now. All else here is the body as far ahead of that as it is worked out */
	readonly shown = new Shown();
	/** where the body is, and which way it faces */
	readonly place: BodyPlace = { x: 0, z: 0, turn: 0 };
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
	// the act it is asked for has left it down on the ground: there is no beginning it again from there, and it stays as that left it
	private felled = false;
	// its goal is another than at the last step
	private moved = false;
	// seconds since the last search, and those it has waited where it can come to what it goes for
	private since = 0;
	private waited = 0;
	// and those it has moved in another way than it is asked for
	private late = 0;
	// and those in which it has hardly stirred though it is to go; and how fast it moves, its turning included (m/s)
	private stalled = 0;
	private readonly sought: BodyPlace = { x: 0, z: 0, turn: 0 };
	private stirs = 0;
	// and those since it passed to the moment it follows; and how many frames more it goes by that, once it is to leave it (Infinity: it is not)
	private held = 0;
	private leaves = Infinity;
	// the seconds it has moved, and when it was last at each arrival; those it never came to count as
	// long ago each by its own `pick`, so no two bodies go about a thing in the same order
	private age = 0;
	private pick = 0;
	private readonly left = new Map<Arrival, number>();
	private readonly again: number[] = [];
	// it goes back through its stay at rest, and how often it has turned round there
	private back = false;
	private rounds = 0;

	// it has a load in both hands, or on the shoulder; whether it goes by a capture then whose hands are empty; and whether it still
	// goes by the one by which it took that up
	private laden = false;
	private lent = false;
	private took = false;

	private readonly inertia = new Inertia();
	// what it does over its hips by itself; and its fingers, the shapes they are asked for, and whether those, or the capture they are
	// from, are others than at the last step
	private readonly above = new Above();
	private readonly play = new Play();
	private readonly fingers = new Float64Array( BENDS );
	private readonly fingersSoon = new Float64Array( BENDS );
	private shapes = '';
	private reshaped = false;
	private readonly pose = newPose();
	private readonly spare = newPose();
	private readonly was = newPose();
	private readonly wasRates = newRates();
	private readonly is = newPose();
	private readonly isRates = newRates();
	// the place it follows, moving as a body can, and what that is to do: go the way it is asked to go, or to where it comes from to
	// what it goes for
	private readonly lead = new Lead();
	private readonly going: Going = { turn: 0, can: 0, leg: 1, where: ( ahead, out ) => {

		const { start } = this.wish;
		if ( start ) out[ 0 ] = start.x, out[ 1 ] = start.z;
		else this.intent!.where( this.early + ahead, out );

	} };
	private intent: Intent | null = null;
	private ground: Ground | null = null;
	// it moves in a way nobody stands in
	private hastes = false;
	// how the body goes (m/s) and turns (rad/s), and what of that is beside its capture
	private readonly speed = new Float64Array( 3 );
	private readonly beyond = new Float64Array( 3 );
	// how much quicker than the captured body's its time runs, and how much slower than it would for what it holds
	// (`Hands.pace`); and how many frames that is in this step
	private quicker = 1;
	private pace = 1;
	private brisk = 1;
	private goes = 0;
	// how the capture goes, seen from the place (m/s), and by how much longer than its steps the body's are
	private readonly gait = new Float64Array( 2 );
	private stride = 0;
	// how much higher than the ground under the body the capture has that under each foot (legs)
	private readonly tread = new Float64Array( 2 );
	// the capture's own pose; when each of its feet comes down, and where; and how far each goes over the ground in this step
	// (Feet.ts `Stepping`)
	private readonly own = newPose();
	private readonly lands: ( { in: number; x: number; z: number; way: number } | null )[] = [ null, null ];
	private readonly went = new Float64Array( 6 );
	private readonly query = new Float32Array( FEATURES );
	private fresh = true;
	// what it is at with another, how far it was off its place in that as it began, how fast it went beside it, and the seconds it takes to
	// get there; how far each hand is at what of that one, and where (legs, seen from it), and how free each is of that
	private part: Part | null = null;
	// and whom it is to do that with, on its way to it too
	private nearby: Together | null = null;
	private readonly apart = new Float64Array( 3 );
	private readonly veers = new Float64Array( 3 );
	private nears = 0;
	private readonly share = new Float64Array( 2 );
	private readonly palms = new Float64Array( 6 );
	private readonly freed = new Float64Array( 2 );
	private readonly other = newPose();
	// the age at which its query was last set for `offBy`
	private weighed = - 1;
	// it went on from another moment in this step
	private passed = false;
	// the hand that goes down alone has touched in this step what it went for
	private touched = false;

	constructor( choice: MotionChoice, body: BodyFigure ) {

		this.choice = choice;
		this.library = choice.library;
		this.body = body;

	}

	/** The way of moving it goes for: it shows it, or is on the way to it. */
	get moves(): string {

		return this.library.ways[ this.wish.way ];

	}

	/** How fast it goes in a way of moving that goes with travelling, as those captured in it mostly did (m/s). */
	paceOf( way: string ): number {

		const { body: { leg }, library: { stretches, paces } } = this;
		return paces[ this.wayOf( way ) ][ 0 ] * leg * Math.sqrt( stretches[ 0 ].leg / leg );

	}

	/** How fast it goes when it walks somewhere at its ease (m/s). */
	get strolls(): number {

		const { body: { leg }, library: { stretches, strolls } } = this;
		return strolls[ this.wayOf( 'free' ) ] * leg * Math.sqrt( stretches[ 0 ].leg / leg );

	}

	/** Where it comes to stand if it goes no further: who walks takes a step or two for that. */
	stops(): BodyPlace {

		const { place: { x, z, turn }, speed } = this, fast = Math.hypot( speed[ 0 ], speed[ 1 ] ), far = stopsIn( fast ) / Math.max( fast, 0.01 );
		return { x: x + speed[ 0 ] * far, z: z + speed[ 1 ] * far, turn };

	}

	/** Whether its hands hold its load. */
	get holding(): boolean {

		return this.laden || this.hands.single && this.hands.held;

	}

	// whether it goes by one who carries something so, as it does
	private bearing( way: number ): boolean {

		return this.laden && way !== BETWEEN && this.library.holds[ way ] !== null;

	}

	// whether it goes by one who shows a way of moving, or who carries something as it does, whatever way that is
	private goesBy( way: number ): boolean {

		const shows = this.library.way[ Math.floor( this.at ) ];
		return shows === way || this.bearing( shows );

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
	put( place: Readonly<BodyPlace>, way: string, pick: number, load: Load | null, ground: Ground ): void {

		const { library, body: { leg } } = this, asked = this.wayOf( way ), goes = library.travels[ asked ], single = load !== null && singly( holdOf( load, leg ) ), w = goes && load && ! single ? this.wayWith( load ) : asked;
		const still = library.comes[ w ].filter( ( a ) => a.still ), enters = library.enters[ w ], a = still[ Math.floor( pick * still.length ) ] ?? enters[ Math.floor( pick * enters.length ) ];
		this.at = a.still ? Math.floor( a.at + pick * 7919 % 1 * ( a.end - 1 - a.at ) ) : a.at;
		this.mirrored = library.handed[ w ] ? this.leftHanded : Math.floor( pick * 1024 ) % 2 === 1;
		this.arrival = a;
		// (who is put somewhere fallen lies there)
		if ( this.felled = a.down ) {

			this.lies( a );
			this.wish.way = w;

		}
		this.pick = pick;
		this.age = 0;
		this.left.clear();
		this.wished = '';
		this.since = this.stride = this.waited = this.late = this.stalled = this.stirs = this.held = this.rounds = 0;
		this.leaves = Infinity;
		this.pace = this.brisk = 1;
		this.back = false;
		this.gait.fill( 0 );
		Object.assign( this.place, { x: place.x, z: place.z, turn: place.turn } );
		this.lead.put( place.x, place.z, place.turn );
		this.hastes = false;
		this.speed.fill( 0 );
		this.beyond.fill( 0 );
		this.inertia.reset();
		this.above.reset();
		this.feet.reset();
		this.whole.reset();
		this.laden = load !== null && ! single && library.contact[ Math.floor( this.at ) ] >> 2 > 0;
		this.lent = this.took = false;
		this.part = this.nearby = null;
		this.weighed = - 1;
		this.hands.reset( load, this.body, single ? goes || library.keeps[ asked ] : this.laden );
		this.touches.reset();
		if ( load && ! this.holding ) this.beside( load, place, ground );
		this.fresh = true;
		this.shown.reset();
		// (bodies put down together do not all take their steps in the same frame)
		this.early = - ( pick * 7919 % 1 ) * STEP;

	}

	// It is as an act left it that begins so: at the rest that is nearest to how that ends.
	private lies( { end }: Arrival ): void {

		const { library, query, mirrored, choice } = this, o = ( end - 1 ) * FEATURES, own = library.features.subarray( o, o + FEATURES );
		if ( mirrored ) Library.mirror( own, 0, query );
		else query.set( own );
		choice.look( 0, false, false, 0 );
		let least = Infinity;
		for ( const a of library.stays ) for ( let f = a.at; f < a.end; f ++ ) for ( const side of BOTH ) {

			const cost = choice.passing( query, f, side );
			if ( cost >= least ) continue;
			least = cost;
			this.at = f;
			this.mirrored = side;
			this.arrival = a;

		}

	}

	/** `dt` seconds go by. `ground`: its height at a point (m). */
	step( dt: number, intent: Intent, ground: Ground ): void {

		// (one that was just put somewhere is to be seen there, though no time has passed)
		if ( ! ( dt > 0 ) && ! this.fresh ) return;
		this.early -= dt;
		intent.with?.goes( this, dt );
		while ( this.early < EARLY ) {

			this.early += STEP;
			this.goOn( STEP, intent, ground );

		}
		this.shown.see( this.body, this.early );

	}

	// a step of its own
	private goOn( dt: number, intent: Intent, ground: Ground ): void {

		const { library, body } = this, part = intent.with?.at( this, this.early ) ?? null;
		if ( part ) return this.goWith( dt, intent, part, ground );
		this.nearby = intent.with ?? null;
		if ( intent.with && ! intent.with.begun ) intent = intent.with.sends( this, intent );
		// (what it was at with another is over: it looks for what to go on with as if it were asked for something else)
		if ( this.part ) this.wished = '';
		this.part = null;
		this.pace += ( this.hands.pace - this.pace ) * ( 1 - 2 ** ( - dt / 0.06 ) );
		this.quicker = Math.sqrt( library.stretches[ library.stretch[ Math.floor( this.at ) ] ].leg / body.leg ) * this.pace * this.brisk;
		const rate = this.quicker, go = this.goes = dt * rate * library.fps;
		this.intent = intent;
		this.ground = ground;
		const anew = this.aim( intent, ground );
		this.keepUp( dt, intent );

		// on along the capture
		const was = this.at, { arrival } = this;
		if ( arrival?.still && was >= arrival.at ) this.sway( arrival, go );
		else this.at = Math.min( was + go, library.last( Math.floor( was ) ) );
		this.travel( dt, was );
		this.inertia.step( dt );
		this.since += dt;
		this.held += dt;
		this.leaves -= go;
		this.age += dt;
		if ( this.arrival && this.at >= this.arrival.at ) this.left.set( this.arrival, this.age );
		const { reaches } = this, now = reaches !== null && was < reaches.at && this.at >= reaches.at;
		this.touched = now && this.hands.single;
		if ( now && ! this.hands.single ) this.laden = this.took = library.contact[ reaches.at ] >> 2 > 0;
		this.hands.bears( dt * rate, this.acts( was ), this.acts( this.at ) );
		this.over( intent.upper ?? null, this.at - was );
		this.choose( dt, rate, intent, anew, ground );
		this.show( dt, ground );

	}

	// A step in which it does something with another: the moment of the library it goes by, and where it is, are the act's to say.
	private goWith( dt: number, intent: Intent, part: Part, ground: Ground ): void {

		this.nearby = intent.with!;
		const { library, place, wish, lead, gait } = this, anew = this.part?.nth !== part.nth, rate = this.quicker, was = this.at;
		this.intent = intent;
		this.ground = ground;
		this.part = part;
		Object.assign( wish, { arrivals: [], goal: null, height: null, lies: null, start: part.place } );
		this.arrival = null;
		this.took = false;
		this.pace = 1;
		this.at = anew ? Math.min( was + dt * rate * library.fps, library.last( Math.floor( was ) ) ) : part.frame;
		this.goes = this.at - was;
		// (as it passes over to it, it goes on as it went; and what it is then off where that has it, it has some time for)
		this.travel( dt, was, anew ? 'free' : part );
		if ( anew ) this.apart.set( [ place.x - part.place.x, place.z - part.place.z, wrap( place.turn - part.place.turn ) ] );
		this.inertia.step( dt );
		this.since += dt;
		this.held += dt;
		this.age += dt;
		this.waited = this.late = this.stalled = 0;
		this.hands.bears( dt * rate, 0, 0 );
		this.over( null, this.goes );
		this.quicker = part.quicker;
		this.brisk = 1;
		if ( anew ) this.follow( { frame: part.frame, mirrored: part.mirrored, cost: 0, arrival: null }, part.quicker );
		// (whoever it goes on as after that goes on from here, as fast as it now goes)
		const C = Math.cos( place.turn ), S = Math.sin( place.turn );
		lead.put( place.x, place.z, place.turn );
		lead.now.rate.set( [ gait[ 0 ] * C + gait[ 1 ] * S, gait[ 1 ] * C - gait[ 0 ] * S, 0 ] );
		lead.soon.copy( lead.now );
		this.show( dt, ground );
		intent.with!.tells( this, part );

	}

	// What it does over its hips goes on, or passes to something else. (Whoever carries something in both hands has none free for that.)
	private over( upper: Upper | null, frames: number ): void {

		const { above, library, mirrored, places } = this;
		this.keepsPace();
		above.step( frames );
		const next = above.next( library, this.laden ? null : upper, { at: this.at, mirrored }, places, ( way ) => this.sides( way ) );
		if ( next === undefined ) return;
		this.pass( this.quicker, () => {

			above.now = next;
			this.keepsPace();

		}, true );

	}

	// (each half by its own performer's legs, and what it does over its hips no quicker for a brisker step)
	private keepsPace(): void {

		const { above, library: { stretches, stretch }, body: { leg } } = this;
		if ( above.now ) above.pace = Math.sqrt( stretches[ stretch[ above.now.run.start ] ].leg / leg ) / this.quicker;

	}

	private show( dt: number, ground: Ground ): void {

		this.captured( this.at, this.mirrored, this.pose );
		this.own.turns.set( this.pose.turns );
		this.own.hips.set( this.pose.hips );
		this.inertia.apply( this.pose );
		this.fit( dt, ground );
		this.tell();
		this.fresh = this.passed = false;

	}

	// A moment of the library as this body does it: it holds itself in its own way, and its arms as those do who carry what it has.
	private captured( at: number, mirrored: boolean, out: Pose ): Pose {

		const { library, hands, body } = this;
		library.sample( at, mirrored, out );
		this.above.lay( library, at - this.at, out );
		if ( hands.held ) hands.bear( out, this.bears( at ), library, this.laden ? library.bearings[ this.wayWith( hands.load! ) ] : null, this.lent, this.leftHanded );
		if ( body.bearing ) this.bear( body.bearing, out );
		return out;

	}

	// what is to be seen of that
	private tell(): void {

		const { place, feet, hands, whole, library, body, space } = this, moment = this.shown.next(), frame = Math.floor( this.at ), way = library.way[ frame ];
		moment.place.set( [ place.x, place.z, place.turn, feet.height, feet.tilt[ 0 ], feet.tilt[ 1 ] ] );
		whole.tell( moment );
		feet.tell( moment, body, space );
		hands.tell( moment );
		moment.way = this.lent ? library.ways[ this.wayWith( hands.load! ) ] : way === BETWEEN ? null : library.ways[ way ];
		moment.above = this.above.now && library.ways[ library.way[ this.above.now.run.start ] ];
		moment.take = library.stretches[ library.stretch[ frame ] ].take;
		moment.frame = frame;
		moment.mirrored = this.mirrored;

	}

	// ---- the wish

	// What it goes for now. Returns whether that is another thing than before.
	private aim( intent: Intent, ground: Ground ): boolean {

		const { library, hands, wish, place, body } = this, { load = null, lies = null } = intent, asked = this.asked( intent ), goes = library.travels[ asked ], { holding } = this;
		this.felled = library.through[ asked ] && ( this.felled && wish.way === asked || this.arrival !== null && this.arrival.down && library.enters[ asked ].includes( this.arrival ) && this.at + this.goes >= this.arrival.end - LAST );
		if ( load?.id !== hands.load?.id && hands.off ) {

			// another load than the one that lies there: it lies where it is said to, or where that did, or
			// before a body that goes off with it, or beside one that stays
			const had = hands.load;
			hands.has( load, body );
			if ( load && lies ) hands.lay( lies.x, lies.z, lies.turn, ground );
			else if ( load && had ) hands.lay( hands.at[ 0 ], hands.at[ 2 ], hands.turn, ground );
			else if ( load ) this.beside( load, goes ? place : intent.to ?? place, ground, goes );

		}
		const held = holding ? hands.load : null, frame = Math.floor( this.at ), { single } = hands;
		// (one hand may keep its load on the spot too)
		const bears = goes || single && library.keeps[ asked ], by = this.wayOf( intent.by );
		const rid = held !== null && ( ! bears || load?.id !== held.id ), take = ! holding && bears && load !== null && load.id === hands.load?.id;
		// (what it has taken up it first rises with, as those do who carry so)
		const now = library.way[ frame ], rises = held !== null && this.took && ! this.bearing( now );
		const way = take ? this.wayWith( load ) : rises ? this.wayWith( held ) : asked, { arrival } = this;
		// (one who comes to stand by what leads up to that is on his way there, whatever that shows)
		const comes = arrival !== null && frame < arrival.at && library.comes[ way ].includes( arrival ), entering = ! rid && ! take && ( goes || rises ) && now !== way && ! this.bearing( now ) && ! comes;
		const wished = rid ? `rid ${ held.id }` : take ? `take ${ load.id }` : `${ entering ? 'into' : this.felled ? 'after' : 'be' } ${ way }`, anew = wished !== this.wished;
		this.wished = wished;
		if ( ! rid ) wish.lies = null;
		wish.by = rid || take || ! goes ? by : way;
		wish.way = rid ? this.wayWith( held ) : way;
		wish.arrivals = rid ? library.lets[ wish.way ] : take ? library.takes[ way ] : entering ? library.enters[ way ] : this.felled ? library.stays : library.comes[ way ];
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

			if ( entering || this.felled || ! intent.to ) wish.goal = null;
			else this.goal( x, z, turn );
			this.kind( null, 1 );

		}
		if ( anew ) this.waited = 0;
		if ( ! rid && ! take && goes ) wish.start = null;
		else if ( ! wish.start || anew || this.moved ) wish.start = this.before( wish );
		this.moved = false;
		return anew;

	}

	// The way it is asked to move in. One that nobody stands in, as nobody stands running, is left for the way it travels in with
	// its hands empty as far before its place as it takes to stop, and taken up only for a way that is longer than that from its pace.
	private asked( intent: Intent ): number {

		const { library, lead, body: { leg } } = this, asked = this.wayOf( intent.way );
		if ( ! library.travels[ asked ] || library.comes[ asked ].length ) return asked;
		this.hastes = lead.left > Math.max( stopsIn( this.hastes ? lead.now.fast : this.paceOf( intent.way ) ), THERE * leg );
		return this.hastes ? asked : this.wayOf( intent.by );

	}

	private goal( x: number, z: number, turn: number | null ): void {

		// (one that creeps on is another once it is that far from where it was when it was last looked for a way there)
		const { wish, sought } = this, was = wish.goal;
		if ( was && was.turn !== null === ( turn !== null ) && Math.hypot( sought.x - x, sought.z - z ) < 0.03 && Math.abs( wrap( sought.turn - ( turn ?? 0 ) ) ) < 0.05 ) {

			Object.assign( was, { x, z, turn } );
			return;

		}
		wish.goal = { x, z, turn };
		Object.assign( sought, { x, z, turn: turn ?? 0 } );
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

	/** The arrival it follows, where that ends at the place it goes for. */
	private get bound(): Arrival | null {

		const { arrival, wish } = this;
		return arrival && wish.goal && wish.arrivals.includes( arrival ) ? arrival : null;

	}

	/** The captured going down that it follows to take its load up or put it down. */
	private get reaches(): Arrival | null {

		const { arrival, wish } = this;
		return arrival && wish.height !== null && wish.arrivals.includes( arrival ) ? arrival : null;

	}

	// How far the arms that hold something do as the captured ones at a moment of its capture (0 to 1): once those put it down, or
	// bring it to the mouth, or both have just taken it up; and over all the way that theirs go to it more and more.
	private acts( at: number ): number {

		const { arrival, wish, library, took } = this;
		if ( took ) return 1;
		if ( ! arrival || wish.height === null && ( library.travels[ wish.way ] || ! library.handed[ wish.way ] ) || ! wish.arrivals.includes( arrival ) ) return 0;
		const from = Math.min( arrival.sets, arrival.at - ACTS );
		return smooth( ( at - from ) / ( arrival.at - from ) );

	}

	// and how far they are as those who carry so have them
	private bears( at: number ): number {

		const { hands } = this;
		return Math.min( Math.max( hands.carries[ 0 ] + ( hands.held ? this.acts( this.at ) - this.acts( at ) : 0 ), 0 ), 1 );

	}

	// where a load lies out of the way of a body that works at a place: on the side of the hand it does not
	// lead with, on the nearest even ground there, along the body or across it
	private aside( load: Load, { x, z, turn }: Readonly<BodyPlace>, ground: Ground ): [ number, number ] {

		const side = this.leftHanded ? - 1 : 1, sx = Math.cos( turn ) * side, sz = - Math.sin( turn ) * side, uneven = ( way: number ) => unevenUnder( load, ground, x + sx * out, z + sz * out, way ) >= EVEN;
		let out = CLEAR * this.body.leg + Math.min( load.half[ 0 ], load.half[ 2 ] );
		for ( let k = 0; k < 8 && ( uneven( turn ) || uneven( turn + Math.PI / 2 ) ); k ++ ) out += 0.1;
		return [ x + sx * out, z + sz * out ];

	}

	// how much the ground is no place for the load in its hands where these come to with it (legs, rad, from the body): 1 for EVEN
	private readonly uneven = ( x: number, z: number, turn: number ): number => {

		const { place, body: { leg }, hands } = this, load = hands.load!, c = Math.cos( place.turn ), s = Math.sin( place.turn ), lies = place.turn + turn + ( hands.single ? 0 : acrossOf( load ) );
		return ( unevenUnder( load, this.ground!, place.x + ( x * c + z * s ) * leg, place.z + ( z * c - x * s ) * leg, lies ) / EVEN ) ** 2;

	};

	// lay a load beside a place, or before it, its length across
	private beside( load: Load, place: Readonly<BodyPlace>, ground: Ground, before = false ): void {

		const { x, z, turn } = place, far = CLEAR * this.body.leg + Math.min( load.half[ 0 ], load.half[ 2 ] );
		if ( before ) this.hands.lay( x + Math.sin( turn ) * far, z + Math.cos( turn ) * far, turn + Math.PI / 2, ground );
		else this.hands.lay( ...this.aside( load, place, ground ), turn, ground );

	}

	// Where to be on the feet, facing which way, to come to what is wished for as some arrival does:
	// the nearest.
	private before( { arrivals, goal, height, lay, folds, way }: Wish ): BodyPlace {

		const { place, body: { leg } } = this, out: BodyPlace = { ...place };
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

	// The place the body follows goes on, and the body with it: it steps as much quicker than its capture, and as much further
	// (`travel`), as makes up for how much slower that will go in a moment than it is to go then itself.
	private keepUp( dt: number, intent: Intent ): void {

		const { lead, going, gait, wish, place, body: { leg }, library } = this, by = this.quicker / this.brisk;
		going.turn = ( wish.start ?? intent.to ?? place ).turn;
		going.can = library.paces[ wish.by ][ 1 ] * leg * by * ( 1 + BRISK );
		going.leg = leg;
		lead.step( dt, going );
		// (it waits for a body that has not kept up, and goes on from the body's own speed: what is looked for is what a body can do from
		// where it is)
		const c = Math.cos( place.turn ) * this.brisk, s = Math.sin( place.turn ) * this.brisk;
		lead.hold( place.x, place.z, gait[ 0 ] * c + gait[ 1 ] * s, gait[ 1 ] * c - gait[ 0 ] * s, SLACK * leg );
		const frame = Math.floor( this.at ), own = this.paceAt( Math.min( frame + Math.round( SOON * library.fps * by ), library.last( frame ) ) ) * leg * by;
		const brisk = this.bound ? 1 : 1 + within( Math.sqrt( lead.soon.fast / Math.max( own, 0.1 ) ) - 1, BRISK ) * smooth( own / leg / 0.6 );
		this.brisk += ( brisk - this.brisk ) * ( 1 - 2 ** ( - dt / 0.25 ) );

	}

	// The way ahead, as a search looks for it: the next second of it, and more roughly some seconds more.
	private look( rate: number, ground: Ground ): void {

		const { place, body, query, library, choice } = this, { road } = choice;
		const c = Math.cos( place.turn ), s = Math.sin( place.turn ), path = library.scale[ FROM.path ], face = library.scale[ FROM.facing ], rise = library.scale[ FROM.rise ] / body.leg;
		const here = ground( place.x, place.z ), quicker = rate / this.brisk;
		choice.due = quicker * this.lead.foresee( EACH / quicker, ROAD, NEAR * body.leg, this.going, ( { at }, i ) => {

			const x = ( at[ 0 ] - place.x ) / body.leg, z = ( at[ 1 ] - place.z ) / body.leg, a = at[ 2 ] - place.turn, o = i * 3, q = ( i - 1 ) * 2;
			road[ o ] = x * c - z * s;
			road[ o + 1 ] = x * s + z * c;
			road[ o + 2 ] = a;
			if ( i > AHEAD.length ) return;
			query[ FROM.path + q ] = road[ o ] * path;
			query[ FROM.path + q + 1 ] = road[ o + 1 ] * path;
			query[ FROM.facing + q ] = Math.sin( a ) * face;
			query[ FROM.facing + q + 1 ] = Math.cos( a ) * face;
			query[ FROM.rise + i - 1 ] = ( ground( at[ 0 ], at[ 1 ] ) - here ) * rise;

		} );
		choice.look( Math.hypot( this.gait[ 0 ], this.gait[ 1 ] ) / body.leg, this.laden, this.above.now !== null, this.stalled );

	}

	// How fast the capture goes about a frame, over about a stride (legs a second).
	private paceAt( frame: number ): number {

		const { library: { root, fps, stretches, stretch }, library } = this, a = Math.max( frame - ( fps >> 1 ), stretches[ stretch[ frame ] ].start ), b = Math.min( frame + ( fps >> 1 ), library.last( frame ) );
		return Math.hypot( root[ b * 3 ] - root[ a * 3 ], root[ b * 3 + 1 ] - root[ a * 3 + 1 ] ) * fps / Math.max( b - a, 1 );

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

	// The capture's step carries the body, and beside that it goes as it must to be where it is to be. What it goes so changes no more suddenly
	// than a person pushes, however suddenly it must; and as the body passes to another capture, it goes on just as it went.
	private travel( dt: number, was: number, part: Part | 'free' | null = null ): void {

		const { place, body, speed, beyond, library, wish } = this, { leg } = body;
		library.rootAt( was, this.mirrored, _r0 );
		library.rootAt( this.at, this.mirrored, _r1 );
		const c = Math.cos( _r0[ 2 ] ), s = Math.sin( _r0[ 2 ] ), x = ( _r1[ 0 ] - _r0[ 0 ] ) * this.brisk, z = ( _r1[ 1 ] - _r0[ 1 ] ) * this.brisk;
		const side = ( x * c - z * s ) * leg, forward = ( x * s + z * c ) * leg, turned = _r1[ 2 ] - _r0[ 2 ];
		const { x: X, z: Z, turn: W } = place, C = Math.cos( W ), S = Math.sin( W );
		place.x += side * C + forward * S;
		place.z += forward * C - side * S;
		place.turn += turned;
		if ( this.held === 0 && ! this.fresh ) {

			beyond[ 0 ] = speed[ 0 ] - ( place.x - X ) / dt;
			beyond[ 1 ] = speed[ 1 ] - ( place.z - Z ) / dt;
			beyond[ 2 ] = speed[ 2 ] - turned / dt;

		}
		// (what it must go, and turn, beside it in this step)
		const shift = ( dx: number, dz: number ) => {

			const ax = dx / dt - beyond[ 0 ], az = dz / dt - beyond[ 1 ], k = Math.min( PUSHES * leg * dt / Math.max( Math.hypot( ax, az ), 1e-9 ), 1 );
			place.x += ( beyond[ 0 ] += ax * k ) * dt;
			place.z += ( beyond[ 1 ] += az * k ) * dt;

		}, twist = ( by: number ) => {

			place.turn += ( beyond[ 2 ] += within( by / dt - beyond[ 2 ], TWISTS * dt ) ) * dt;

		};
		const { bound } = this;
		if ( part === 'free' ) {

			twist( 0 );
			shift( 0, 0 );

		} else if ( part ) {

			// (what it is off that is made up as a person goes from one place to another, from the speed it has beside the other's)
			const { apart, veers } = this, { place: to, since } = part;
			if ( this.held === 0 ) {

				// (and in no less time than that takes)
				veers.set( beyond );
				this.nears = Math.max( part.soon, timeOver( Math.hypot( apart[ 0 ], apart[ 1 ] ), Math.hypot( veers[ 0 ], veers[ 1 ] ), PUSHES * EASILY * leg ), timeOver( Math.abs( apart[ 2 ] ), Math.abs( veers[ 2 ] ), TWISTS * EASILY ) );

			}
			const { nears } = this, off = ( k: number ) => apart[ k ] * ( 1 - goneBy( since / nears ) ) + veers[ k ] * nears * strays( since / nears );
			twist( wrap( to.turn + off( 2 ) - place.turn ) );
			shift( to.x + off( 0 ) - place.x, to.z + off( 1 ) - place.z );

		} else if ( bound && this.at < bound.at ) {

			// what it will end off its place by is made up over all it moves until then
			const moves = this.movedAt( this.at ) - this.movedAt( was ), left = library.moved[ bound.at ] - this.movedAt( was ), share = Math.min( moves / Math.max( left, 1e-6 ), 1 );
			this.short( bound, wish, _e3 );
			twist( within( _e3[ 2 ] * share, moves * MAKES_UP * 2 ) );
			this.short( bound, wish, _e3 );
			const far = Math.hypot( _e3[ 0 ], _e3[ 1 ] ), k = Math.min( share, moves * leg * MAKES_UP / Math.max( far, 1e-6 ) );
			shift( _e3[ 0 ] * k, _e3[ 1 ] * k );

		} else {

			// (no further than the foot it stands on lets it)
			const gone = Math.hypot( side, forward ), { planted, foot } = this.feet, { goal } = wish, { soon } = this.lead, n = SOON * library.fps * this.quicker, m = Math.min( n, library.last( Math.floor( this.at ) ) - this.at );
			const drawn = ( dx: number, dz: number, share: number ) => {

				const far = Math.max( Math.hypot( dx, dz ), 1e-6 );
				const lag = Math.max( ...foot.map( ( [ fx, fz ], i ) => planted[ i ] ? - ( fx * dx + fz * dz ) / far : 0 ) ) / leg, k = Math.min( far * share, gone * DRAWN * ( 1 - smooth( lag / HELD ) ) ) / far;
				shift( dx * k, dz * k );

			}, most = Math.abs( turned ) * DRAWN + gone / leg * TURNED;
			if ( bound && goal && wish.height === null ) {

				// once there it keeps to its place
				const share = 1 - 2 ** ( - dt / 0.25 );
				drawn( goal.x - place.x, goal.z - place.z, share );
				twist( within( wrap( ( goal.turn ?? place.turn ) - place.turn ) * share, most ) );

			} else if ( ! bound && m > 2 ) {

				// on its way, what its capture will be off by in a moment from where it is to be then is made up until then
				library.between( this.at, this.at + m, this.mirrored, _d );
				const off = within( wrap( soon.at[ 2 ] - place.turn - _d[ 2 ] * n / m ), most * SOON / dt ), a = place.turn + off / 2, C = Math.cos( a ) * leg * this.brisk * n / m, S = Math.sin( a ) * leg * this.brisk * n / m;
				twist( off * dt / SOON );
				drawn( soon.at[ 0 ] - place.x - _d[ 0 ] * C - _d[ 1 ] * S, soon.at[ 1 ] - place.z - _d[ 1 ] * C + _d[ 0 ] * S, dt / SOON );

			} else {

				twist( 0 );
				shift( 0, 0 );

			}

		}
		const ex = speed[ 0 ] = ( place.x - X ) / dt, ez = speed[ 1 ] = ( place.z - Z ) / dt;
		speed[ 2 ] = ( place.turn - W ) / dt;
		// its steps are as much longer or shorter than the capture's as it goes further or less far
		const ox = ( x * c - z * s ) * leg / dt / this.brisk, oz = ( x * s + z * c ) * leg / dt / this.brisk;
		const ease = 1 - 2 ** ( - dt / 0.06 ), { gait } = this;
		gait[ 0 ] += ( ox - gait[ 0 ] ) * ease;
		gait[ 1 ] += ( oz - gait[ 1 ] ) * ease;
		this.stirs += ( Math.hypot( ex, ez ) + Math.abs( speed[ 2 ] ) * TURNING * leg - this.stirs ) * ease;
		const { fast } = this.lead.soon;
		this.going.where( 0, _n );
		// (one that is a step from where it is to stand is to go, however little further that is; and one that is still getting up to go
		// does what it can)
		const goes = fast > GOES || Math.hypot( _n[ 0 ] - place.x, _n[ 1 ] - place.z ) > THERE * leg;
		// (a shuffle on the spot is not going: what has added up only wears off while it goes)
		this.stalled = bound || ! goes || ! this.goesBy( wish.by ) ? 0 : this.stirs > Math.max( fast, GOES ) * HARDLY ? Math.max( this.stalled - dt, 0 ) : Math.min( this.stalled + dt, LONG );
		const pace = Math.hypot( ox, oz ), went = ( ( ex * C - ez * S ) * ox + ( ex * S + ez * C ) * oz ) / Math.max( pace, 1e-6 );
		const longer = smooth( pace / 0.4 ) * within( went / Math.max( pace, 0.1 ) - 1, 0.35 );
		this.stride += ( longer - this.stride ) * ( 1 - 2 ** ( - dt / LENGTHENS ) );

	}

	// ---- the choice

	private choose( dt: number, rate: number, intent: Intent, anew: boolean, ground: Ground ): void {

		const { library, query, place, body, wish, choice, mirrored } = this, frame = Math.floor( this.at ), { arrivals, by } = wish, entering = library.enters[ by ];
		// (an arrival it came by, not over yet, may serve what it now goes for)
		const { arrival } = this, over = ( a: Arrival ) => a.still ? a.end : arrival !== a || library.travels[ wish.way ] ? a.end - LAST : Math.min( a.end + AFTER, library.last( frame ) - LAST );
		const serves = ( a: Arrival ) => frame >= a.lead && frame < over( a ) && ( frame < a.at || arrival === a || ! library.travels[ wish.way ] );
		const here = arrival && arrivals.includes( arrival ) && serves( arrival ) ? arrival : arrivals.find( serves ) ?? null;
		const start = wish.start ?? intent.to ?? place, shows = library.way[ frame ], shown = this.goesBy( by ), run = shows === BETWEEN ? null : library.runs[ shows ].find( ( r ) => frame >= r.start && frame < r.end )!;
		// (nobody leaves a somersault half way, whatever he is to do next; but who lies where one left him may)
		// (nor may who goes on with it over his hips alone)
		if ( run && library.through[ shows ] && run.end - frame > LAST && ! ( arrival?.still && frame >= arrival.at ) && this.above.now?.run !== run ) return;
		intent.where( this.early + 1, _n );
		const waits = wish.start !== null || Math.hypot( _n[ 0 ] - start.x, _n[ 1 ] - start.z ) < THERE * body.leg;
		this.late = shown || here !== null && this.arrival === here ? 0 : this.late + dt;
		// (it stays as impatient as it was when it set out for one, or it would go back to waiting)
		if ( here && this.arrival === here ) this.waited = frame < here.at ? this.waited : 0;
		else if ( waits && Math.hypot( start.x - place.x, start.z - place.z ) < THERE * body.leg ) this.waited += dt;

		// what it costs to go on as it is, by the arrival and on its way
		const goal = this.seen( wish ), restless = ! this.felled && here !== null && here === this.arrival && here.still && frame >= here.at && this.rounds >= ROUNDS;
		// (and by one into the way it travels in)
		const into = arrival && arrival !== here && frame < arrival.at && entering.includes( arrival ) ? arrival : null;
		const comes = ! here ? Infinity : restless ? OTHER : choice.coming( here, frame, mirrored, goal, 0 ), bound = here !== null && here !== this.arrival && frame < here.at && ! goal && library.travels[ wish.way ];
		if ( here && ( comes < FINE && ! bound || anew && this.arrival === here ) ) {

			this.arrival = here;
			return;

		}
		const ending = ( ! here || this.arrival !== here ) && ! into && this.lasts( frame ) < LAST;
		const { leaves } = this;
		if ( ! anew && ! ending && ( leaves < Infinity ? leaves > 0 : this.since < SEARCH ) ) return;
		if ( ! anew && ending && this.since < SEARCH / 3 && this.arrival ) return;
		this.since = 0;
		this.leaves = Infinity;

		this.asks( rate );
		this.look( rate, ground );
		// (one it has just come by, that leads nowhere in particular, costs what it goes off its way by until there, as those it looks for do)
		const coming = bound ? comes + choice.leads( query, here!, frame, mirrored ) : comes;
		const away = AWAY + this.waited * IMPATIENT, off = choice.passing( query, frame, mirrored ), onward = into ? choice.into( query, into, frame, mirrored ) + off + away : ending || this.felled ? Infinity : choice.onward( query, frame, mirrored, run?.end ?? frame ) + away + this.late * LATE;
		const now = Math.min( coming + off, onward );
		if ( shown && onward - away < WORTH && onward <= coming && Math.hypot( start.x - place.x, start.z - place.z ) > SIGHT * body.leg ) {

			this.arrival = null;
			return;

		}

		// what it would cost to go on from the best other moment (one left lying goes nowhere: it is for a rest alone)
		let best: Found | null = null, least = now - ( now === Infinity ? 0 : WORTH * ( 1 + AGAIN_SOON * 2 ** ( - this.held / SETTLES ) ) );
		if ( ! this.felled ) for ( const way of [ choice.along( query, by, this.sides( by ), least - away, frame, mirrored ), shown || arrivals === entering ? null : choice.toward( query, entering, null, this.sides( by ), least - away, frame, { until: 1 } ) ] ) if ( way && way.cost + away < least ) {

			best = way;
			least = way.cost + away;

		}
		const near = wish.goal === null || Math.hypot( wish.goal.x - place.x, wish.goal.z - place.z ) < SIGHT * body.leg;
		if ( near ) best = choice.toward( query, arrivals, goal, this.sides( wish.way ), least, frame, { until: wish.height !== null ? - COMING : arrivals === entering ? 1 : Infinity, not: restless ? [ here.at, here.end ] : undefined, again: library.travels[ wish.way ] || library.rests[ wish.way ] || this.felled ? undefined : this.familiar( arrivals ) } ) ?? best;
		if ( restless ) this.rounds = 0;
		if ( ! best ) {

			this.arrival = coming + off <= onward ? here : into;
			return;

		}
		// (who stands, sits or lies is at nothing to end)
		const more = ending || arrival?.still && frame >= arrival.at ? 0 : choice.ends( frame, mirrored, best, this.lasts( frame, ENDS ), LATE );
		if ( more > 0 ) this.leaves = more;
		else this.follow( best, rate );

	}

	// How it is now, as a search compares it: its parts, and how they move. (Where it goes is `look`'s.)
	private asks( rate: number ): void {

		const { library, query, place, body, mirrored } = this, frame = Math.floor( this.at );
		const own = _own, o = frame * FEATURES, n = Math.min( frame + 1, library.last( frame ) ) * FEATURES, u = this.at - frame;
		for ( let k = FROM.feet; k < FEATURES; k ++ ) own[ k ] = library.features[ o + k ] * ( 1 - u ) + library.features[ n + k ] * u;
		if ( mirrored ) Library.mirror( own, 0, query );
		else query.set( own );
		// (as it shows itself, with what is left of what it was off that by)
		// (what it does over its hips by itself says nothing of what its legs are to go on by)
		if ( this.inertia.parts( this.captured( this.at, mirrored, this.spare ), _way, _wayRate ) ) for ( const [ to, by, i, n ] of this.above.now ? LEGS_SHOW : SHOWS ) for ( let k = 0; k < n; k ++ ) query[ to + k ] += ( by ? _wayRate[ i + k ] / rate : _way[ i + k ] ) * library.scale[ to ];
		// its feet where they stand, whatever the capture it goes by has them
		const { planted, foot } = this.feet, c = Math.cos( place.turn ), s = Math.sin( place.turn ), scale = library.scale[ FROM.feet ] / body.leg;
		for ( let i = 0; i < 2; i ++ ) if ( planted[ i ] ) {

			query[ FROM.feet + i * 3 ] += ( foot[ i ][ 0 ] * c - foot[ i ][ 1 ] * s ) * scale;
			query[ FROM.feet + i * 3 + 2 ] += ( foot[ i ][ 0 ] * s + foot[ i ][ 1 ] * c ) * scale;

		}

	}

	/** What a moment of the library is off how it now is by. */
	offBy( frame: number, mirrored: boolean ): number {

		if ( this.weighed !== this.age ) {

			this.asks( this.quicker );
			this.weighed = this.age;

		}
		this.choice.look( Math.hypot( this.gait[ 0 ], this.gait[ 1 ] ) / this.body.leg, false, false, 0 );
		return this.choice.passing( this.query, frame, mirrored );

	}

	/** The seconds in which it comes to a place in the world that a moment of the library has one at, if it goes on by that from now, so much
	 * quicker than the captured one. */
	comesTo( { x, z, turn }: Readonly<BodyPlace>, frame: number, mirrored: boolean, quicker: number ): number {

		const { place, speed, library, body: { leg } } = this, each = library.fps * quicker * leg;
		library.rootAt( frame, mirrored, _r0 );
		library.rootAt( frame + 1, mirrored, _r1 );
		const c = Math.cos( turn - _r0[ 2 ] ), s = Math.sin( turn - _r0[ 2 ] ), dx = ( _r1[ 0 ] - _r0[ 0 ] ) * each, dz = ( _r1[ 1 ] - _r0[ 1 ] ) * each;
		return timeOver( Math.hypot( place.x - x, place.z - z ), Math.hypot( speed[ 0 ] - dx * c - dz * s, speed[ 1 ] - dz * c + dx * s ), PUSHES * EASILY * leg );

	}

	/** How thick its parts are (legs). */
	get volume(): Volume {

		return this.body.volume ?? ( this.mean ??= stretched( PERSON, STANDARD, this.body.offsets ) );

	}

	/** Its body, on its own bones, at a moment of the library: seen from where it is then. */
	showing( at: number, mirrored: boolean, out: Bodily ): void {

		this.alone( this.captured( at, mirrored, this.other ), at, out );

	}

	/** The same, as it is now. */
	appears( out: Bodily ): void {

		this.showing( this.at, this.mirrored, out );

	}

	// For how many frames, of `most`, it may go on by its capture, whatever that shows: until that is over, or its hands take
	// something or let go of it.
	private lasts( frame: number, most = LAST ): number {

		const { library: { contact }, library } = this, last = Math.min( library.last( frame ), frame + most ), full = contact[ frame ] >> 2 > 0;
		let f = frame;
		while ( f < last && contact[ f + 1 ] >> 2 > 0 === full ) f ++;
		return f - frame;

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
		return { x: x * c - z * s, z: x * s + z * c, turn: goal.turn === null ? null : goal.turn - place.turn, height, lay, folds, loose, uneven: loose > 1 ? this.uneven : null };

	}

	// The body passes to another moment of the library, keeping its pose and its speed.
	private follow( found: Found, rate: number ): void {

		this.pass( rate, () => {

			this.passed = true;
			this.at = found.frame;
			this.mirrored = found.mirrored;
			this.since = this.held = this.rounds = 0;
			this.leaves = Infinity;
			this.back = false;
			this.arrival = found.arrival;
			this.lent = this.laden && ! ( this.library.contact[ Math.floor( found.frame ) ] >> 2 );
			this.took = false;
			this.hands.bears( null, 0, this.acts( this.at ) );

		} );

	}

	// What it goes by becomes another, all of it or what is `over` its hips alone.
	private pass( rate: number, to: () => void, over = false ): void {

		const { was, wasRates, is, isRates } = this;
		this.motion( rate, was, wasRates );
		to();
		this.reshaped = true;
		this.motion( rate, is, isRates );
		if ( this.fresh ) this.inertia.reset();
		else this.inertia.pass( was, wasRates, is, isRates, this.quicker, over || this.above.now !== null, over );

	}

	// Its fingers in a step: as the captured ones are, or as it is asked to have them.
	private shape( dt: number ): void {

		const { body, play, pose, fingers, fingersSoon, goes } = this, asked = this.intent!.shapes ?? null, as = `${ asked }`;
		if ( ! body.fingers ) return;
		const reshaped = this.reshaped || as !== this.shapes, to = ( { fingers: captured, fingered }: Pose, out: Float64Array ) => {

			out.fill( 0 );
			for ( const side of SIDES ) {

				const name = asked?.[ side ];
				if ( name ) shaped( body.fingers![ side ], side, SHAPES[ name ], 0, out );
				else if ( fingered >> side & 1 ) shaped( body.fingers![ side ], side, captured, side * SHAPE, out );

			}
			return out;

		};
		this.shapes = as;
		this.reshaped = false;
		to( pose, fingers );
		play.step( dt, fingers, reshaped ? to( this.captured( Math.min( this.at + goes, this.library.last( Math.floor( this.at ) ) ), this.mirrored, this.spare ), fingersSoon ) : null, this.fresh );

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

		// (the step until now, or the first one its capture has)
		const { library, mirrored, lands } = this, frame = Math.floor( this.at ), was = Math.max( this.at - this.goes, library.stretches[ library.stretch[ frame ] ].start ), to = was + this.goes;
		for ( let i = 0; i < 2; i ++ ) {

			const on = library.lands[ frame * 2 + ( mirrored ? 1 - i : i ) ];
			lands[ i ] = null;
			if ( ! on || on > FALLS * library.fps ) continue;
			this.ball( this.at, frame + on, i );
			lands[ i ] = { in: ( frame + on - this.at ) / this.quicker / library.fps, x: _p[ 0 ], z: _p[ 2 ], way: library.trodAt( frame + on, mirrored, i ) - library.trodAt( was, mirrored, i ) };

		}
		// and as far as they go in a step now
		for ( let i = 0; i < 2; i ++ ) {

			library.ballAt( to, mirrored, i, _e3 );
			this.ball( to, was, i );
			for ( let k = 0; k < 3; k ++ ) this.went[ i * 3 + k ] = _e3[ k ] - _p[ k ];

		}

	}
	// where the ball of one of the capture's feet is at another moment, seen from where its root is `at` one
	private ball( at: number, then: number, i: number ): void {

		const { library, mirrored } = this;
		library.between( at, then, mirrored, _d );
		library.ballAt( then, mirrored, i, _p );
		const c = Math.cos( _d[ 2 ] ), s = Math.sin( _d[ 2 ] ), x = _p[ 0 ];
		_p[ 0 ] = _d[ 0 ] + x * c + _p[ 2 ] * s;
		_p[ 2 ] = _d[ 1 ] + _p[ 2 ] * c - x * s;

	}

	// The moment it follows: its pose, and how fast that changes.
	private motion( rate: number, pose: Pose, rates: Rates ): void {

		const { library, spare, at, mirrored } = this, last = library.last( Math.floor( at ) ), a = Math.min( at, last - H ), per = library.fps * rate / H;
		ratesOf( this.captured( a, mirrored, pose ), this.captured( a + H, mirrored, spare ), 1 / per, rates );
		this.captured( at, mirrored, pose );

	}

	// ---- the fit

	private fit( dt: number, ground: Ground ): void {

		const { library, body, pose, own, turns, places, place, hands, feet, space, mirrored, wish } = this, frame = Math.floor( this.at ), contact = library.contact[ frame ], { volume } = this;
		this.treads();
		this.falls();
		feet.fit( dt, { body, place, pose, own, turns, places, going: this.gait, stride: this.stride, planted: mirrored ? ( contact & 1 ) << 1 | contact >> 1 & 1 : contact & 3, treads: this.tread, lands: this.lands, went: this.went, passed: this.passed, sole: halfOf( volume[ FOOT ] ), thing: hands.load && ! hands.held ? { at: hands.at, turn: hands.turn, half: hands.load.half } : null }, ground );

		space.set( place, feet.height, feet.tilt[ 0 ], feet.tilt[ 1 ], body.leg );

		// all that is asked of it at once: that no part of it is in another, that it touches what it is to, that its hands have
		// hold of what they hold; and that it stands and looks as it does
		const { reaches, touched, whole, touches } = this, { leg } = body, C = Math.cos( place.turn ), S = Math.sin( place.turn ), { tilt } = feet;
		const under = ( x: number, z: number ) => ( ground( place.x + ( x * C + z * S ) * leg, place.z + ( z * C - x * S ) * leg ) - feet.height ) / leg - z * tilt[ 0 ] - x * tilt[ 1 ];
		const single = hands.single, until = single && ( reaches || touched ) ? touched ? Infinity : Math.max( reaches!.at - this.at, 0 ) : this.arrival && frame < this.arrival.at && library.contact[ frame ] >> 2 && ! ( library.contact[ this.arrival.at ] >> 2 ) ? this.arrival.at - this.at : Infinity;
		const anew = this.meets( ground ), both = hands.load !== null && ! single, left = this.met && this.met === this.arrival && this.at < this.met.at ? this.met.at - this.at : Infinity;
		if ( both ) {

			const ago = Math.max( this.at - this.goes, library.stretches[ library.stretch[ frame ] ].start );
			this.alone( own, this.at, this.now, this.laden );
			this.alone( this.captured( ago, mirrored, this.spare ), ago, this.ago, this.laden );

		} else if ( this.met ) this.alone( own, this.at, this.now, this.laden );
		const later = ( frames: number ): Bodily => {

			const at = Math.min( this.at + frames, library.last( frame ) );
			this.alone( this.captured( at, mirrored, this.spare ), at, this.then, this.laden );
			return this.then;

		};
		this.shape( dt );
		const by = { fingers: this.play.bends, library, body, space, under, turns, places, volume, captured: feet.captured, turned: feet.turned, own: this.now, before: this.ago, passed: this.passed, laden: this.laden, lent: this.lent, there: this.met && this.there, near: ( frames: number ): number => this.met ? smooth( library.nearAt( this.met, this.at + frames ) ) : 0, legs: this.standing, anew, frame, mirrored, lies: wish.lies, busy: wish.height !== null, until, left, pace: this.quicker * library.fps, slow: this.pace, later, touched, leftHanded: this.leftHanded };
		hands.wish( dt, by, ground );
		this.reach( ground );
		const beside = this.nearby && this.nearby.beside( this, this.early, ground, this.part !== null );
		for ( let i = 0; i < 2; i ++ ) this.freed[ i ] = hands.free[ i ] * ( 1 - this.share[ i ] );
		touches.read( dt, feet.turned, feet.captured, turns, places, volume, under, this.freed, ( seconds ) => {

			const { spare, then } = this, stretch = library.stretches[ library.stretch[ frame ] ];
			this.captured( Math.min( Math.max( this.at + seconds * library.fps * this.quicker, stretch.start ), library.last( frame ) ), mirrored, spare );
			then.places.set( spare.hips );
			chain( spare.turns, STANDARD, then.turns, then.places );
			return then;

		} );
		whole.start( dt, turns, places, body.offsets, hands.begin( dt, by, whole ) );
		if ( whole.solve( () => {

			touches.ask( whole, volume, under );
			hands.ask( whole, touches, under );
			this.touch();
			if ( beside ) touches.leave( whole, space, beside );

		}, () => {

			feet.ask( whole );
			whole.face( J.head, turns, J.head * 4, feet.turned, J.head * 4, LOOKS );

		}, this.fresh ) ) feet.stand( body, turns, places );
		hands.settle( dt, by, whole );

	}

	private mean: Volume | null = null;

	// Where its palms are to be for what they are at with another, seen from it: as far on the way there from where the pose has them as
	// they are at that.
	private reach( ground: Ground ): void {

		const { share, palms: to, space, turns, places } = this;
		if ( ! this.part ) return void share.fill( 0 );
		this.intent!.with!.reaches( this, this.early, ground, to, share );
		palmsOf( turns, places, _palms, 0, this.body.palm ?? undefined );
		for ( let i = 0; i < 2; i ++ ) if ( share[ i ] ) {

			space.into( to, i * 3, to, i * 3 );
			for ( let k = i * 3; k < i * 3 + 3; k ++ ) to[ k ] = _palms[ k ] + ( to[ k ] - _palms[ k ] ) * share[ i ];

		}

	}

	private touch(): void {

		const { share, palms: to, whole } = this;
		if ( ! share[ 0 ] && ! share[ 1 ] ) return;
		palmsOf( whole.turns, whole.places, _palms, 0, this.body.palm ?? undefined );
		for ( let i = 0; i < 2; i ++ ) if ( share[ i ] ) {

			const o = i * 3, at = _palms.subarray( o, o + 3 );
			whole.bring( i ? J.rightHand : J.leftHand, at, to[ o ] - at[ 0 ], to[ o + 1 ] - at[ 1 ], to[ o + 2 ] - at[ 2 ], AT * Math.min( share[ i ] / FULL, 1 ) );

		}

	}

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
			const left = ( library.moved[ to.at ] - this.movedAt( this.at ) ) * MAKES_UP, flip = mirrored ? - 1 : 1, { goal } = wish;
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

	// the body by itself in a pose of a capture's, at a moment of it; `laden`: with its load where it carries it, as far as its arms do
	// not yet, or no longer, do as the captured ones, who take it up or lay it down
	private alone( { hips, turns }: Pose, at: number, out: Bodily, laden = false ): void {

		const high = this.library.highAt( at );
		out.high = laden ? high + ( 1 - high ) * this.bears( at ) : high;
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

/** how much it matters that a hand is at what it is at of another (Fit.ts), and how far it is there from when on it does in full */
const AT = 300, FULL = 0.1;
/** how much it matters that a body looks where the captured one does (Fit.ts) */
const LOOKS = 1.5;

/** the part of a volume that is a foot; and from how many seconds before it comes down one is on its way there */
const FOOT = PARTS.indexOf( J.leftFoot ), FALLS = 1;
/** the seconds in which its steps are half as long as they come to be */
const LENGTHENS = 0.15;

/** the way a load's length lies from the way a body faces that has it before it (rad) */
const acrossOf = ( load: Load ) => foldsOf( load ) === 2 ? Math.PI / 2 : 0;
const LEFT = [ false ] as const, RIGHT = [ true ] as const, BOTH = [ false, true ] as const;
const bodily = (): Bodily => ( { turns: new Float64Array( COUNT * 4 ), places: new Float64Array( COUNT * 3 ), high: 0 } );
const within = ( v: number, most: number ) => Math.min( Math.max( v, - most ), most );

/** where in a query the parts of a body are, and how fast they go: from, whether that is their speed, which of them (Inertia.ts
 * `parts`: the hips, the head, the hands, the feet, the elbows, what is before the eyes), how many numbers */
const SHOWS: readonly ( readonly [ number, boolean, number, number ] )[] = [ [ FROM.feet, false, 12, 6 ], [ FROM.hands, false, 6, 6 ], [ FROM.head, false, 3, 3 ], [ FROM.elbows, false, 18, 6 ], [ FROM.gaze, false, 24, 3 ], [ FROM.feetSpeed, true, 12, 6 ], [ FROM.handsSpeed, true, 6, 6 ], [ FROM.hipsSpeed, true, 0, 3 ] ];
/** and those of them that are its legs' */
const LEGS_SHOW = SHOWS.filter( ( [ from ] ) => from === FROM.feet || from === FROM.feetSpeed || from === FROM.hipsSpeed );
const SIDES = [ 0, 1 ] as const;
const _palms = new Float64Array( 6 ), _way = new Float32Array( 27 ), _wayRate = new Float32Array( 27 );
const _bar = newBar(), _s = new Float64Array( 3 ), _r0 = new Float64Array( 3 ), _r1 = new Float64Array( 3 );
const _p = new Float64Array( 3 ), _n = new Float64Array( 2 ), _d = new Float64Array( 3 ), _e3 = new Float64Array( 3 ), _x = new Float64Array( 4 ), _own = new Float32Array( FEATURES ), _all = new Float64Array( COUNT * 4 ), _legs = new Float64Array( 18 );

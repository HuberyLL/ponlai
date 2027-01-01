import type { BodyFigure, BodyPlace } from './Performer.ts';
import { OFF, type Moment } from './Shown.ts';
import { Space } from './Space.ts';
import type { Fingers } from './Fingers.ts';
import { ANOTHER, INTO, STAYS, type Touches } from './Touch.ts';
import { AXES, OUT, SOFT, SPAN, THING, rolledOf, type Fit } from './Fit.ts';
import { Grasp } from './Fingers.ts';
import { PALM, across, clearOf, legsOf, past, spaced, type Bearing, type Library, type Pose, type Tool } from './Library.ts';
import { BEARS, FINGERS, SCOOPS, barOf, foldsOf, gapTo, holdOf, layOf, lieOn, lowest, newBar, newLying, outOf, over, reachOf, restOf, sideOf, singly, surface, weightOf, type Hold, type Load, type Lying } from './Load.ts';
import { smooth, type Ground } from './Feet.ts';
import { PUSH, Passing, decay } from './Inertia.ts';
import { J, MIRROR } from './Skeleton.ts';
import { PARTS, lowestOf, type Volume } from './Volume.ts';
import { folded } from './Choice.ts';
import { between, from, fromVector, mul, normalize, partOf, seenFrom, toVector, turn, wrap, type Floats } from './quat.ts';

// A body's hands and the load they hold: what is asked of the body for their sake.
//
// How a load is held is its own to say (Load.ts). What the hands do about it is the same for every one: while they have
// hold of it, it is where they carry it; while they do not, it lies where it was let go of. Here is said where the load is
// to be, which place of it each hand is to be at and how it lies there (`wish`); that is asked of the whole body at once,
// with all else that is asked of it (`ask`, Fit.ts); and then the hands have hold of what came of that, and their fingers
// close on it (`settle`, Fingers.ts). So a load of any size is held by what it is, whatever the captured person held, and
// no part of the body is put right after another.
//
// Whoever carries something, his legs go as they do without it, and his arms are held as that is carried. So a body with a
// load goes by the captures of whoever walks so (Performer.ts `captured`), and its arms, and its back, are held as those do
// who carry so (`bear`). It is taken up, laid down and brought to the mouth as captured.
//
// What one hand holds goes with that hand, whatever else the body does: the arm the more as one that carries, the heavier
// it is, and swinging on with the steps for the rest; the hand keeps upright what would spill, and level what is long. The
// body goes down for it by the captures of one hand going down, which touch something at a moment (`touched`).
//
// What takes both hands goes a way of its own (`goesOn`). It is where the captured hands hold theirs, before the body or as
// far up on the shoulder as they have it, going round the joint on the way there (`borneBy`); and what it is off that, for
// having lain elsewhere or being to lie elsewhere, goes as all does that a body adds of its own (Inertia.ts):
// - it goes no quicker than theirs, or than anyone moves a thing before them. Where it has further to go, the whole body
//   takes longer over it (`slower`);
// - the palms are at its sides, or the fingers where it is lower than a hand, until there is room under it; how far they
//   then come in under it follows from its height alone (`rise`). So they never move it;
// - it is laid clear of the legs, always to the same side of them (`offLegs`), and over the last of its way it goes that way
//   whatever the pose has it (`LAST`): so it is let go of where it lies, and not over it.
//
// A load is not where the captured one was, nor are the arms as long. How far from it the hands of the pose would end
// is known all along (`Holding.there`: the body as it will be then). They have that much further to go, and it is laid
// over the way they go anyway (Witkin and Popovic, "Motion Warping", SIGGRAPH 1995): they have done as much of it as the
// captured hands have of their own way to the touch, seen from their own body (`Holding.near`), and give it back the same way
// as they leave. So a body that has to bend further than the captured one does so while that one bends, in one movement;
// it walks up to the load as upright as that one; and nothing is made up for at the end. Where its hands had to go quicker for
// that than anyone moves them, the whole body takes longer (`further`). Where their way led through the load they go
// round it, on the side the captured hand comes by (`round`). It is the same with how a hand is turned (`twist`): it turns over
// as the captured one does, and by what ours is to lie otherwise than that, the nearer it is to being there; and by that the way
// round which an arm can turn (`goesRound`).
//
// All that is asked of the hands so goes on from what was asked before when it is another at once, whether they take the load,
// let go of it, or follow another capture: `Passing`, in as long as anything takes that a body does of its own.

/** frames before a hold, and after it, over which a hand comes to its place on the load for good and leaves it */
const NEAR = 10;
/** frames before letting go over which what one hand holds turns to how it is to lie */
const LAY = 14;
/** how far off the place it is to lie at a load is still brought there by the hands alone as they lay
 * it (m, rad) */
const AIMED = 0.2, ASKEW = 0.4;
/** by how much in one step a hand's share in the load is another for the hand to go there, or to leave it, of its own */
const LEAPS = 0.25;
/** from how far up on the shoulder a load is only steadied by the other hand; how far over the joint and beside the
 * middle of the head it then lies (legs), and how much its front end is down, under the hand on it (rad) */
const STEADIED_FROM = 0.6, OVER = 0.07, HEAD = 0.11, TIPPED = 0.12, QUARTER = Math.PI / 2;
/** by how much longer than it takes at ease what both hands hold sets off for where it is to lie before it is there; and
 * the slowest a body moves for that to have its time */
const AHEAD_OF = 1.5, SLOWEST = 0.5;
/** as quickly as a person at ease moves the hands before the body (legs a second); and how far ahead of that a body begins to move slower for
 * what is quicker (s) */
const LIFTS = 1.2, SEES = 0.2;
/** how much further in one step a place is for it to be another (legs) */
const ELSEWHERE = 0.015;
/** how far from a thing the palm of a hand goes round it (legs) */
const ROUND = 0.05;
/** how high over the ground a load is clear of the legs, and leaves a hand room to go round its lower edge (legs); and how what
 * is let go of over the ground falls (m/s²) */
const FOOT = 0.15, ROOM = 0.08, FALLS = 9.81;
/** over how much of its rise, for how far the palms go along its surface, they do */
const SPREADS = 4;
/** how late on its way there what both hands lay down goes that way whatever the pose has it: a power of how near it is; and the seconds
 * before it is let go of in which it comes to rest */
const LAST = 4, RESTS = 0.15;
/** the chest's own depth before its joint (legs) */
const BELLY = 0.14;
/** the palms are this far behind the middle of what they hold between them, and where that is out of the reach of arms at
 * ease, no further before the chest's joint than this (legs) */
const BEHIND = 0.05, EASE = 0.33;
/** how far behind the middle of a load the palms are that is as `deep` from there to its front (legs); `off`: how far
 * they have come in under it */
const behind = ( deep: number, off: number ): number => Math.min( Math.max( BEHIND * ( 1 - off ), BELLY + deep - EASE ), deep / 2 );
/** how much a hand tends to come from above to what lies on the ground, the share of its half width out to
 * which the palms lie under what is too wide to be held by its sides, half the width from which that is so, how
 * far in under the rim they lie of what is kept level on them, and how far from its edge a palm begins to turn
 * round that (legs) */
const GROUNDED = 0.6, PALMS = 0.6, SPANNED = 0.36, RIM = 0.015, EDGE = 0.06;
/** which way the leading palm on what lies on the shoulder faces, inward and up: it has that by its outer side, from below. The other one but
 * steadies it, by its inner side; and the seconds in which that lets go of it and takes hold of it from below, to bear it down */
const STEADIED = [ 0.83, 0.55 ] as const, REGRIPS = 0.5;
/** where the mouth is from the head's joint (legs: up, ahead), how near it a hand is at it, and how near the
 * captured one is with what it holds there; how far back what one drinks from is tipped (rad) */
const MOUTH = [ 0.03, 0.11 ] as const, AT_MOUTH = 0.32, SIPS = 0.13, TIPS = 0.7;
/** a hand's share in a load under which it is off it; how hard a hand is turned that comes to lie on it otherwise (rad/s²); by
 * how much in one step what it is to be turned by is another; and how much further from the middle its arm may be turned for it to
 * stay on the side it is on (rad) */
const FREE = 0.02, TURNS_BY = 30, OTHERWISE = 0.2, HARDLY = 0.6;
/** where a left hand holds a thing: in the palm, at the roots of the bent fingers, and
 * between the tips of the fingers and the thumb */
const IN: Readonly<Record<'palm' | 'hook' | 'tips', Tool>> = { palm: [ PALM[ 0 ] + 0.03, PALM[ 1 ], 0 ], hook: [ 0.15, - 0.022, 0 ], tips: [ 0.165, - 0.03, 0.02 ] };
/** how much of an arm's swing a load takes away: what is kept upright; and at least, by each kg, by each leg of
 * its length, and at most. Seconds in which the arm is half way to how it carries */
const LEVEL = 0.9, STEADY = 0.3, BY_WEIGHT = 0.12, BY_LENGTH = 0.25, STEADIEST = 0.92, CARRIES = 0.16;
/** how much it matters, against what a joint's turn costs (Fit.ts): that a hand goes the further way it has to, that
 * it has hold of what it holds, that it is turned as it is to lie on that, and as it carries something alone */
const DRAWN = 60, HELD = 1500, LAID = 5, POINTS = 2;
/** how far the other way his thumb is to lean for that to become the way it points (its share along the body) */
const LEANS = - 0.4;
/** from how far on it matters all it does (legs); and from how far off a thing the other hand comes to what one has already (legs) */
const FAR = 0.03, JOINS = 0.3;
/** what a load's change costs from where the hands would have it (Fit.ts `heavy`): of its way, and as it is taken from
 * where it lies or laid there; of its turning, and of the tilt of what would spill */
const GIVES = 4, LIES = 3000, TURNS = 8, SPILLS = 200;

/** What the hands are fitted to: a body on its feet (`turns`, `places`: legs, from the ground under it). */
export interface Holding {
	/** its fingers as long as its hands are empty (Fingers.ts `Grasp.bends`) */
	fingers: ArrayLike<number>;
	library: Library;
	body: BodyFigure;
	space: Space;
	/** the ground's height under a point of it (legs) */
	under: Ground;
	turns: Float32Array;
	places: Float32Array;
	/** how thick it is */
	volume: Volume;
	/** the captured person's joints (Feet.ts) */
	captured: Float32Array;
	turned: Float32Array;
	/** the body by itself as the capture has it, whatever is laid over that: now, and a step before; and whether it is
	 * another capture than at the last step */
	own: Bodily;
	before: Bodily;
	passed: boolean;
	/** the body by itself at the moment its hands take the load, or let go of it, if the capture goes there or
	 * comes from there, seen from where it now is; and whether that is another moment than at the last step */
	there: Bodily | null;
	anew: boolean;
	/** how near the captured hands are to where they are at that moment, so many frames on, from 0 (they have not set out for there, or are back)
	 * to 1 */
	near( frames: number ): number;
	/** where its legs then are (Library.ts `legsOf`): of one that stands until then, its foot where it is */
	legs: ArrayLike<number>;
	/** whether the body has its load in both hands, or on the shoulder; and whether it goes by a capture then whose hands are empty */
	laden: boolean;
	lent: boolean;
	frame: number;
	mirrored: boolean;
	/** whether its hands are to go for the load, or to let go of it */
	busy: boolean;
	/** frames until they do (Infinity: they do not; for the one that is to take a load in both hands, that is not said here),
	 * until that moment, whatever it is, and how many go by in a second; and where the load is to lie once they let go of it
	 * (null: wherever they bring it) */
	until: number;
	left: number;
	pace: number;
	/** how much slower than it would the body moves for what it holds, from 0 to 1 */
	slow: number;
	/** the body by itself as the capture has it so many frames on */
	later( frames: number ): Bodily;
	lies: Readonly<BodyPlace> | null;
	/** whether the hand that goes down alone has just touched what it went for */
	touched: boolean;
	leftHanded: boolean;
}

/** A body's joints: each one's turn, and its place (legs); and how far up on the shoulder it has what it holds, from 0 (before
 * it) to 1. */
export interface Bodily { turns: Float64Array; places: Float64Array; high: number }

/** A place on a load for a hand, along the load's axes: where (legs, from its middle), which way the palm there faces,
 * into it, and which way the thumb points, or against that (all 0: any). */
interface Spot { on: Float64Array; face: Float64Array; along: Float64Array }
const newSpot = (): Spot => ( { on: new Float64Array( 3 ), face: new Float64Array( 3 ), along: new Float64Array( 3 ) } );

export class Hands {

	/** what the body has to do with: in its hands or on the ground, and how it holds it */
	load: Load | null = null;
	hold: Hold | null = null;
	held = false;
	/** the middle of the load (world, m) and its turn there; the way its length lies (rad, 0 along +z) and how
	 * much its front end is up */
	readonly at = new Float64Array( 3 );
	readonly turned = Float64Array.of( 0, 0, 0, 1 );
	turn = 0;
	tip = 0;
	/** how one hand has hold of it (`Held`) */
	lead = 1;
	readonly within = Float64Array.of( 0, 0, 0, 1 );
	tasted = 0;
	/** how far each hand is free to be where the captured one is, from 0 to 1 */
	readonly free = Float64Array.of( 1, 1 );
	/** the fingers (Fingers.ts) */
	readonly grasp = new Grasp();
	/** the load in the body's space (legs), as the pose has it */
	readonly now = newLying();
	// and where it lies or is to lie, where the hands would have it, and where they would if they were the captured person's
	private readonly rest = newLying();
	private readonly carried = newLying();
	private readonly given = newLying();
	// where it was taken from (world)
	private readonly was = { at: new Float64Array( 3 ), turned: Float64Array.of( 0, 0, 0, 1 ) };
	// how it lies in both hands: its length from the line between them (rad)
	private fold = 0;
	// where the pose has each hand's point, how much further they are to go, and where they were asked to be from there at the last
	// step; and where on the load they are in the pose that came of it, seen from that
	private readonly own = new Float64Array( 6 );
	private readonly ways = new Passing( 6 );
	private readonly asked = new Float64Array( 6 );
	private readonly grips = new Float64Array( 6 );
	// how the pose has each hand turned, and what it is to be turned by beyond that, seen from itself (the axis times the angle);
	// what that was to be at the last step, and how it was to come to lie by it; and how much it matters
	private readonly posed = new Float64Array( 8 );
	// which way along the body the thumb points of the hand that carries something long alone: ahead (1) or back (-1), 0 not known
	private points = 0;
	private readonly twists = new Passing( 6, TURNS_BY );
	private readonly twisted = new Float64Array( 6 );
	private readonly turnedSo = new Float64Array( 8 );
	private readonly matters = new Float64Array( 2 );
	// to which side of its middle that turns each arm about its length (1 or -1; 0: it does not yet)
	private readonly over = new Float64Array( 2 );
	// what the load is off how the hand that holds it has it, or off where the captured ones have theirs in both: its way,
	// and a turn as the axis times the angle
	private readonly laid = new Passing( 6 );
	// where both would have it at the last step, and what that changed by a second; and whether it is on its way to where it is
	// to lie, and how firmly it still is where it was taken from
	private readonly last = newLying();
	private readonly goes = new Float64Array( 6 );
	// what the pose has the load in both off that by (Fit.ts), and what of it is left on its way to where it is to lie
	private readonly offs = new Float64Array( 6 );
	private readonly gives = new Passing( 6 );
	private lays = false;
	private lifts = 0;
	// the hand that does not lead but steadies what lies on the shoulder
	private steadies = false;
	// how far up on the shoulder it is, from 0 to 1, and how fast it goes up; and by how much that is off how far up the
	// captured hands are, which goes round the joint, a quarter of the way round it in all
	private high = 0;
	private rises = 0;
	private readonly up = new Passing( 1, PUSH / QUARTER );
	// how far over the ground it was let go of, and how fast it falls (m)
	private drop = 0;
	private falls = 0;
	/** how much slower than the captured person the body is to move, for what both hands hold to have the time it takes; and
	 * that for it to be in time where it is to lie, as it was when it set off for there */
	pace = 1;
	private hurries = 1;
	// how far from where the hands would lay it it comes to lie, to be clear of the legs: as it now is, and is to be (legs, the
	// world's ways); and to which side of its length that is (Library.ts `clearOf`)
	private readonly aside = new Passing( 3 );
	private readonly clear = new Float64Array( 3 );
	private beside = 0;
	// how near to where it takes the load, or lets go of it, each hand is, and the load in both, from 0 to 1 (that of a hand is
	// from being there to being away about a quarter of a turn of it); and in how many seconds one that is on its way to it is there
	// (Infinity: it is not)
	private readonly near = new Float64Array( 3 );
	private readonly nears = new Passing( 2, TURNS_BY / QUARTER );
	private readonly soon = new Float64Array( 2 );
	// and on which side of it each goes to it, and from it (its own ways; all 0: it is not yet said)
	private readonly by = new Float64Array( 6 );
	// each hand's place on it, and where that is on it without a jump as it is another (the left one's, the right one's)
	private readonly spots = [ newSpot(), newSpot() ] as const;
	private readonly placed = new Passing( 6 );
	// how far it is off the ground, from 0 (there is no room for a hand under it) to 1, and how far the palms are in under it
	private clears = 0;
	// how high its middle is where it is to lie, as it last was (legs)
	private lands = 0;
	private borne = 0;
	// how far each hand reaches down from the middle of its palm, as it last was (legs)
	private readonly hangs = new Float64Array( 2 );
	// whether where it was is known from the last step, and whether the body was only just put here
	private known = false;
	private fresh = true;
	// the body's space, and the figure's own size (m); and which way from the mouth what one hand holds there is
	private space = new Space();
	private leg = 1;
	/** the middle of the body's own palm, on its skin */
	palm: Tool = PALM;
	private readonly mouth = new Float64Array( 3 );
	// whether it has let go of the load and its hands are on their way from it still. (A capture's hands
	// may be on theirs where this body, which goes on from there, never held a thing.)
	private leaves = false;
	// each hand's share in the load, and what it was to be at the last step
	private readonly share = new Float64Array( 2 );
	private readonly sharing = [ new Passing( 1 ), new Passing( 1 ) ] as const;
	private readonly shares = new Float64Array( 2 );
	/** how far the arms that hold something are held as that is carried, and not as the captured ones are, from 0 to 1 */
	readonly carries = new Float64Array( 1 );
	private readonly carriesRate = new Float64Array( 1 );

	/** The hands of a body put somewhere else, holding a load already or empty. */
	reset( load: Load | null, body: BodyFigure, held: boolean ): void {

		this.has( load, body );
		this.held = held;
		this.known = false;
		this.fresh = true;
		this.leaves = held;
		for ( const a of [ this.carriesRate, this.asked, this.twisted, this.over, this.offs ] ) a.fill( 0 );
		for ( const passing of [ this.ways, this.nears, this.twists, this.laid, this.gives, this.aside, this.placed, this.up ] ) passing.set();
		this.grasp.reset();
		this.goes.fill( 0 );
		this.lays = false;
		this.lifts = this.high = this.rises = this.drop = this.clears = this.borne = this.beside = this.points = 0;
		this.hangs.fill( 0 );
		this.pace = 1;
		this.within.set( UNTURNED );
		this.share.fill( held ? 1 : 0 );
		this.carries[ 0 ] = held ? 1 : 0;
		if ( load ) this.fold = foldsOf( load ) === 2 ? Math.PI / 2 : 0;

	}

	/** Another load than it had, or none. */
	has( load: Load | null, body: BodyFigure ): void {

		if ( load?.id !== this.load?.id ) this.other = true;
		this.load = load;
		this.hold = load && holdOf( load, body.leg );
		this.leg = body.leg;
		this.palm = body.palm ?? PALM;

	}

	/** Whether one hand holds it, or is to. */
	get single(): boolean {

		return this.hold !== null && singly( this.hold );

	}

	/** Whether they are off the load. */
	get off(): boolean {

		return ! this.held && Math.max( this.share[ 0 ], this.share[ 1 ] ) < FREE;

	}

	/** Whether the body is to have the load in its hands wherever they and all else have it (Fit.ts `holds`). */
	get both(): boolean {

		return this.held && ! this.single;

	}

	/** Lay the load on the ground, along which its length lies. */
	lay( x: number, z: number, turned: number, ground: Ground ): void {

		this.at[ 0 ] = x;
		this.at[ 2 ] = z;
		this.drop = 0;
		lying( this.turned, turned, 0 );
		this.down( null, ground );

	}

	// It is let go of: from over the ground it falls.
	private leave( ground: Ground ): void {

		const { at } = this, high = at[ 1 ];
		this.down( null, ground );
		this.drop = Math.max( high - at[ 1 ], 0 );
		this.falls = 0;
		at[ 1 ] += this.drop;

	}

	private fall( dt: number ): void {

		if ( ! ( this.drop > 0 ) ) return;
		this.falls += FALLS * dt;
		const by = Math.min( this.falls * dt, this.drop );
		this.drop -= by;
		this.at[ 1 ] -= by;

	}

	// It comes to lie there as it was held: on the side of it that is nearest to being under it, its length as far as hands
	// turn it to where that is said to lie (rad).
	private down( to: number | null, ground: Ground ): void {

		const { load, at, turned } = this;
		seenFrom( _v, 0, turned, 0, UPWARD, 0 );
		const tall = load ? restOf( load, _v ) : 0;
		turn( _w, 0, turned, 0, _v, 0 );
		between( _q, 0, _w, 0, UPWARD, 0 );
		mul( turned, 0, _q, 0, turned, 0 );
		const lies = wayOf( turned ), way = this.turn = lies + ( to === null || ! load ? 0 : Math.min( Math.max( folded( to - lies, foldsOf( load ) ), - ASKEW ), ASKEW ) );
		// (and as the ground rises along it)
		lieOn( ground, at[ 0 ], at[ 2 ], way, load?.half[ 2 ] ?? 0, _l );
		lying( _q, lies, 0 );
		from( _o, 0, _q, 0, turned, 0 );
		lying( _q, way, this.tip = _l[ 1 ] );
		mul( turned, 0, _q, 0, _o, 0 );
		normalize( turned, 0 );
		at[ 1 ] = _l[ 0 ] + tall;

	}

	/** `dt` seconds of its own time go by (null: it passes to another capture, and what that is off this by is gone otherwise).
	 * `was`, `now`: how far its arms were to do as the captured ones do a step before, and are now (0: they hold what they hold, 1: they put it
	 * down). */
	bears( dt: number | null, was: number, now: number ): void {

		const { carries, carriesRate } = this, holds = this.load && this.held ? 1 : 0;
		if ( dt === null ) carries[ 0 ] = carriesRate[ 0 ] = 0;
		else {

			carries[ 0 ] -= holds * ( 1 - was );
			decay( carries, carriesRate, 0, CARRIES, dt );

		}
		carries[ 0 ] += holds * ( 1 - now );

	}

	/** The arms of a body that carries something, as those who carry so have them, over what a capture has them do, by that `share`: the pose is a
	 * body's joints' turns from their parents'. `bearing`: how it holds itself with what it has in both hands, or on the shoulder;
	 * `lent`: its back too, over that of one whose hands are empty. */
	bear( pose: Pose, share: number, { arms }: Library, bearing: Bearing | null, lent: boolean, leftHanded: boolean ): void {

		const { load, leg } = this, { turns } = pose;
		if ( ! load || share < 1e-3 ) return;
		if ( ! this.single ) {

			if ( ! bearing ) return;
			const flip = leftHanded ? - 1 : 1, as = ( turn: ArrayLike<number> ) => {

				_own[ 0 ] = turn[ 0 ];
				_own[ 1 ] = turn[ 1 ] * flip;
				_own[ 2 ] = turn[ 2 ] * flip;
				_own[ 3 ] = turn[ 3 ];

			};
			for ( const { joint, turn } of bearing.arms ) {

				const o = ( leftHanded ? MIRROR[ joint ] : joint ) * 4;
				as( turn );
				mix( turns, o, turns, o, _own, share );

			}
			if ( lent ) for ( const { joint, turn } of bearing.back ) {

				as( turn );
				partOf( _own, 0, _own, 0, share );
				mul( turns, joint * 4, _own, 0, turns, joint * 4 );

			}
			return;

		}
		const upright = load.open && this.hold !== 'hang', arm = upright ? arms.level : arms.hang, by = share * ( upright ? LEVEL : Math.min( STEADY + weightOf( load ) * BY_WEIGHT + load.half[ 2 ] / leg * BY_LENGTH, STEADIEST ) );
		if ( ! arm ) return;
		const first = leftHanded ? J.leftShoulder : J.rightShoulder;
		// (what is carried hangs: however the chest leans, the arm is held as on an upright one)
		mul( _q, 0, turns, J.hips * 4, turns, J.spine * 4 );
		mul( _q, 0, _q, 0, turns, J.chest * 4 );
		turn( _w, 0, _q, 0, UPWARD, 0 );
		between( _o, 0, _w, 0, UPWARD, 0 );
		mul( _o, 0, _o, 0, _q, 0 );
		for ( let i = 0; i < 4; i ++ ) {

			for ( let k = 0; k < 4; k ++ ) _own[ k ] = arm[ i * 4 + k ] * ( leftHanded && ( k === 1 || k === 2 ) ? - 1 : 1 );
			if ( i < 2 ) mul( _o, 0, _o, 0, _own, 0 );
			if ( i === 1 ) from( _own, 0, _q, 0, _o, 0 );
			mix( turns, ( first + i ) * 4, turns, ( first + i ) * 4, _own, by );
			if ( i === 0 ) mul( _q, 0, _q, 0, turns, first * 4 );

		}

	}

	// ---- what is asked for

	/** What the hands are to do now, and the load with them: before the body is fitted. */
	wish( dt: number, by: Holding, ground: Ground ): void {

		const { library, body, turns, places, there, anew, frame, mirrored, busy, until, touched, leftHanded } = by, { load, single, share, own, near, ways, spots, rest, carried, free, leg, held: had } = this;
		const lead = this.lead = leftHanded ? 0 : 1;
		this.leg = body.leg;
		this.palm = body.palm ?? PALM;
		this.space = by.space;
		this.pace = 1;
		near.fill( 0 );
		_to.fill( 0 );
		this.soon.fill( Infinity );
		let elsewhere = false;
		for ( const i of SIDES ) {

			const hand = ( i ? J.rightHand : J.leftHand ) * 4;
			pointOf( turns, places, i, this.tool, own, i * 3 );
			for ( let k = 0; k < 4; k ++ ) this.posed[ i * 4 + k ] = turns[ hand + k ];

		}
		if ( ! load ) {

			share.fill( 0 );
			ways.step( dt, _to, this.other ? ways.now : null );
			this.nears.set();
			this.twist( dt, by, rest, false, this.other );
			this.asked.set( ways.now );
			free.fill( 1 );
			this.held = this.leaves = this.other = false;
			this.known = true;
			return;

		}
		if ( there ) for ( const i of SIDES ) pointOf( there.turns, there.places, i, this.tool, _there, i * 3 );
		const holds = single ? had !== touched : by.laden, lets = until < Infinity;
		if ( had && ! holds ) this.leave( ground );
		else if ( ! holds ) this.fall( dt );
		if ( ! holds || ! had ) {

			this.was.at.set( this.at );
			this.was.turned.set( this.turned );
			this.raised.set();
			this.deep = 0;

		}
		this.held = holds;
		if ( single && holds && ! had ) this.taken = true;
		// (by which of its sides it is taken is settled before the hands are at it)
		if ( this.off ) this.turnTo( by.space.place, there ? _there : own );

		// where it lies, was taken from, or is to lie
		if ( ! holds || ! lets ) this.seen( by, holds ? this.was.at : this.at, holds ? this.was.turned : this.turned, rest );
		else if ( there ) {

			if ( single ) this.inHand( there.turns, there.places, rest );
			else this.inBoth( there.places, _there, 0, rest );
			this.offLegs( dt, by, rest );
			this.comes( by, rest, ground );

		}
		if ( holds && ! single ) this.goesOn( dt, by, had );
		else this.lays = false;
		if ( ! single ) this.rise( holds ? carried : rest, by.under );
		const high = single || ! holds ? 0 : this.high;
		// (what lies on the shoulder the other hand but steadies, until it is to bear it down. It lies on it the other way round for that; so it lets
		// go of it first, and takes hold of it anew)
		const steadies = high > STEADIED_FROM && this.highOf( by.later( REGRIPS * by.pace / by.slow ) ) > STEADIED_FROM, regrips = steadies !== this.steadies && this.known && share[ 1 - lead ] > FREE;
		if ( ! regrips ) this.steadies = steadies;
		// each hand's place on it, how near it is to being there for good, and how much further than the pose has it it is to
		// go for that
		const on = holds && ! single ? carried : rest, any = by.lent ? 0 : Math.min( library.grip[ frame * 2 ], library.grip[ frame * 2 + 1 ] ), known = there !== null && ! ( holds && ! single );
		if ( single ) for ( const i of SIDES ) this.onBar( spots[ i ], holds && i === lead ? null : ( there ?? by ).turns, ( i ? J.rightHand : J.leftHand ) * 4, rest );
		else if ( this.hold === 'arms' || this.hold === 'shoulder' ) this.onLength( known ? _there : own, on, high );
		else for ( const i of SIDES ) this.onSide( spots[ i ], i, known ? _there : own );
		if ( single ) this.reach( lead, rest, rest.mid[ 1 ] - by.under( rest.mid[ 0 ], rest.mid[ 2 ] ), 1 );
		else for ( const i of SIDES ) this.reach( i, on, load.half[ 1 ] / leg, 1 - this.clears );
		this.place( dt, this.off || ! this.known, had !== holds || anew );
		this.leaves = holds || this.leaves && any < NEAR;
		// (ours have done as much of what they have further to go as the captured ones of their own way)
		const nearer = by.near( 0 ), soon = by.near( SEES * by.pace / by.slow );
		_more.fill( 0 );
		for ( const i of SIDES ) {

			const o = i * 3, mine = by.lent && ( i === lead || this.hold !== 'shoulder' ) ? 0 : library.grip[ frame * 2 + ( mirrored ? 1 - i : i ) ];
			// (the one that but steadies it does so when the captured one does)
			const goal = _one[ 0 ] = single ? i !== lead ? 0 : holds ? 1 : smooth( 1 - until / NEAR ) : ( busy || this.leaves ) && ( i === lead || ! regrips ) ? smooth( 1 - ( i !== lead && this.steadies ? mine : any ) / NEAR ) : 0;
			turn( _w, 0, on.turned, 0, spots[ i ].on, 0 );
			for ( let k = 0; k < 3; k ++ ) _w[ k ] += on.mid[ k ];
			// (where that is another at once, the hand goes there as anything goes: the further the longer)
			const sharing = this.sharing[ i ], leaps = Math.abs( goal - this.shares[ i ] ) > LEAPS;
			this.shares[ i ] = goal;
			if ( this.known ) sharing.step( dt, _one, leaps ? sharing.now : null, null, leaps ? sharing.needs( _one, Math.hypot( _w[ 0 ] - own[ o ], _w[ 1 ] - own[ o + 1 ], _w[ 2 ] - own[ o + 2 ] ) ) : null );
			else sharing.set( _one );
			share[ i ] = Math.min( Math.max( sharing.now[ 0 ], 0 ), 1 );
			if ( share[ i ] < 1e-3 ) share[ i ] = 0;
			if ( ! holds && ( ! single || i === lead ) ) this.soon[ i ] = by.left / by.pace;
			if ( ! known || single && i !== lead || single && holds && ! lets && ! this.known ) {

				this.by.fill( 0, o, o + 3 );
				continue;

			}
			near[ i ] = nearer;
			for ( let k = 0; k < 3; k ++ ) {

				const further = _w[ k ] - _there[ o + k ];
				_more[ o + k ] = further * ( soon - nearer );
				_to[ o + k ] = further * nearer;

			}
			if ( ! ( single && holds ) && this.round( i, by, on ) ) elsewhere = true;

		}
		if ( soon !== nearer ) this.pace = Math.min( this.pace, this.further( by, _more ) );
		const { nears, asked } = this, passes = anew || this.other;
		for ( const i of SIDES ) _near[ i ] = near[ i ];
		if ( this.known ) {

			ways.step( dt, _to, had !== holds ? asked : passes || elsewhere ? ways.now : null );
			nears.step( dt, _near, had !== holds || passes ? nears.now : null );

		} else {

			ways.set( _to );
			nears.set( _near );

		}
		for ( const i of SIDES ) {

			const at = single && ( holds || i !== lead ) ? 0 : share[ i ];
			near[ i ] = Math.min( Math.max( nears.now[ i ], 0 ), 1 );
			turn( _w, 0, on.turned, 0, spots[ i ].on, 0 );
			for ( let k = 0, o = i * 3; k < 3; k ++ ) asked[ o + k ] = ways.now[ o + k ] * ( 1 - at ) + ( on.mid[ k ] + _w[ k ] - own[ o + k ] ) * at;

		}
		this.twist( dt, by, on, known, had !== holds || passes );
		this.known = true;
		this.other = false;
		const { given } = this;
		given.mid.set( on.mid );
		given.turned.set( on.turned );
		if ( holds && single ) {

			// (as the captured person would have it in the hand, the nearer to how it lies there the nearer that is)
			this.inHand( by.turned, by.captured, given );
			const down = near[ lead ] ** 2;
			for ( let k = 0; k < 3; k ++ ) given.mid[ k ] += ( rest.mid[ k ] - given.mid[ k ] ) * down;
			mix( given.turned, 0, given.turned, 0, rest.turned, down );

		}
		for ( const i of SIDES ) free[ i ] = 1 - Math.min( Math.max( share[ i ], near[ i ], single && holds && i === lead ? this.carries[ 0 ] : 0 ), 1 );
		this.tasted = single && holds ? this.taste( lead, by ) * Math.min( Math.max( this.carries[ 0 ], 0 ), 1 ) : 0;

	}

	// How each hand is to be turned beyond how the pose has it, as its way is said: by what the captured one, where that takes the
	// thing, would lie on it otherwise than ours is to, the nearer it is to being there. And one that carries something alone by what it
	// takes to have its thumb up on what stands, and along the body, whichever way that is nearer to as his is, on what lies.
	private twist( dt: number, { turns, there }: Holding, on: Lying, known: boolean, anew: boolean ): void {

		const { single, held, lead, share, near, spots, posed, twists, twisted, turnedSo, matters, load } = this;
		let other = anew;
		_to.fill( 0 );
		for ( const i of SIDES ) {

			const o = i * 3, by = Math.max( ! load || single && ( held || i !== lead ) ? 0 : share[ i ], near[ i ] ), alone = single && held && i === lead ? Math.min( Math.max( this.carries[ 0 ], 0 ), 1 ) * ( 1 - near[ i ] ) : 0;
			matters[ i ] = LAID * by + POINTS * alone;
			if ( load && by > 1e-3 ) {

				const pose = known ? there!.turns : turns, hand = i ? J.rightHand : J.leftHand;
				this.lies( pose, hand * 4, spots[ i ], on.turned );
				this.over[ i ] = this.goesRound( i, rolledOf( pose, hand ), _r, 0 );
				for ( let k = 0; k < 3; k ++ ) _to[ o + k ] = _r[ k ] * by;

			} else this.over[ i ] = 0;
			const way = alone > 1e-3 ? barOf( load!, _bar ).way : NONE;
			if ( i === lead && ! ( alone > 1e-3 ) ) this.points = 0;
			if ( way[ 0 ] || way[ 1 ] || way[ 2 ] ) {

				turn( _v, 0, posed, i * 4, THUMB, 0 );
				// (by his thumb, not by its own: that may still point as it took hold of what lay there, half round from how an arm hangs, and
				// would stay so for as long as it carries it)
				if ( ! this.points || _v[ 2 ] * this.points < LEANS ) this.points = Math.sign( _v[ 2 ] );
				between( _q, 0, _v, 0, way[ 1 ] ? UPWARD : this.points < 0 ? BACK : AHEAD, 0 );
				toVector( _w, 0, _q, 0 );
				seenFrom( _w, 0, posed, i * 4, _w, 0 );
				for ( let k = 0; k < 3; k ++ ) _to[ o + k ] += _w[ k ] * alone;

			}
			// (it is another at once where the hand comes to lie otherwise by it: not where the captured one turns quickly under one
			// that stays. Or where it goes the other way round)
			const far = Math.hypot( _to[ o ] - twisted[ o ], _to[ o + 1 ] - twisted[ o + 1 ], _to[ o + 2 ] - twisted[ o + 2 ] );
			fromVector( _q, 0, _to, o );
			mul( _q, 0, posed, i * 4, _q, 0 );
			let like = 0;
			for ( let k = 0; k < 4; k ++ ) like += _q[ k ] * turnedSo[ i * 4 + k ];
			if ( far > OTHERWISE && ( far > Math.PI || Math.abs( like ) < Math.cos( OTHERWISE / 2 ) ) ) other = true;
			for ( let k = 0; k < 4; k ++ ) turnedSo[ i * 4 + k ] = _q[ k ];

		}
		twisted.set( _to );
		if ( ! this.known ) return twists.set( _to );
		if ( other ) for ( const i of SIDES ) this.goesRound( i, rolledOf( turns, i ? J.rightHand : J.leftHand ), twists.now, i * 3 );
		twists.step( dt, _to, other ? twists.now : null );

	}

	// Which way round a hand is turned by `v`, whose arm is turned about its length by `arm`. It comes to lie the same the one way
	// round and the other, but an arm is turned so only so far to either side (Fit.ts `SPAN`), and what lies between two turns within
	// that is within it too. So where the shorter way leads past it, it goes the longer one if its arm is less far from the middle then;
	// and it stays on the side it is on (`over`) while that is hardly further. Returns which side that is.
	private goesRound( i: number, arm: number, v: Floats, o: number ): number {

		const on = this.over[ i ], back = 1 - 2 * Math.PI / Math.max( Math.hypot( v[ o ], v[ o + 1 ], v[ o + 2 ] ), 1e-6 );
		const far = ( to: number ) => Math.abs( to ) - ( Math.sign( to ) === on ? HARDLY : 0 ), to = arm + v[ o ];
		if ( Math.abs( to ) > SPAN && far( arm + v[ o ] * back ) < far( to ) ) for ( let k = o; k < o + 3; k ++ ) v[ k ] *= back;
		return Math.sign( arm + v[ o ] );

	}

	// What a hand turned so is to be turned by, seen from itself, for its palm to lie on its place and its thumb to point along what it
	// closes round (either way, where that is as good: the nearer), into `_r`.
	private lies( turns: ArrayLike<number>, hand: number, { face, along }: Spot, turned: ArrayLike<number> ): void {

		turn( _v, 0, turns, hand, DOWN, 0 );
		turn( _w, 0, turned, 0, face, 0 );
		between( _q, 0, _v, 0, _w, 0 );
		mul( _q, 0, _q, 0, turns, hand );
		if ( along[ 0 ] || along[ 1 ] || along[ 2 ] ) {

			turn( _v, 0, _q, 0, THUMB, 0 );
			turn( _s, 0, turned, 0, along, 0 );
			const on = _v[ 0 ] * _s[ 0 ] + _v[ 1 ] * _s[ 1 ] + _v[ 2 ] * _s[ 2 ], out = _w[ 0 ] * ( _v[ 1 ] * _s[ 2 ] - _v[ 2 ] * _s[ 1 ] ) + _w[ 1 ] * ( _v[ 2 ] * _s[ 0 ] - _v[ 0 ] * _s[ 2 ] ) + _w[ 2 ] * ( _v[ 0 ] * _s[ 1 ] - _v[ 1 ] * _s[ 0 ] );
			const back = on < 0 && this.single && ! along[ 1 ] ? - 1 : 1, angle = Math.atan2( out * back, on * back );
			for ( let k = 0; k < 3; k ++ ) _o[ k ] = _w[ k ] * Math.sin( angle / 2 );
			_o[ 3 ] = Math.cos( angle / 2 );
			mul( _q, 0, _o, 0, _q, 0 );

		}
		for ( let k = 0; k < 4; k ++ ) _o[ k ] = k < 3 ? - turns[ hand + k ] : turns[ hand + k ];
		mul( _q, 0, _o, 0, _q, 0 );
		toVector( _r, 0, _q, 0 );

	}

	// A hand's further way (`_to`) by which it goes round the thing that lies so, and not through it: where it leads into that,
	// out of it on the side the captured hand is on. Returns whether that is another than it was.
	private round( i: number, { turned, captured }: Holding, { mid, turned: lies }: Lying ): boolean {

		const { leg, own } = this, load = this.load!, o = i * 3, side = this.by.subarray( o, o + 3 ), known = side.some( Boolean );
		pointOf( turned, captured, i, this.tool, _p, 0 );
		for ( let k = 0; k < 3; k ++ ) _p[ k ] -= mid[ k ];
		seenFrom( _p, 0, lies, 0, _p, 0 );
		seenFrom( _v, 0, lies, 0, DOWN, 0 );
		sideOf( load, leg, _p, _p, _s, _v, known ? side : null, STAYS );
		const other = known && _s[ 0 ] * side[ 0 ] + _s[ 1 ] * side[ 1 ] + _s[ 2 ] * side[ 2 ] < Math.cos( ANOTHER );
		side.set( _s );
		for ( let k = 0; k < 3; k ++ ) _p[ k ] = own[ o + k ] + _to[ o + k ] - mid[ k ];
		seenFrom( _p, 0, lies, 0, _p, 0 );
		const into = smooth( ( ROUND - outOf( load, leg, _p, _s ) ) / INTO );
		if ( into ) {

			const far = ( reachOf( load, side[ 0 ], side[ 1 ], side[ 2 ] ) / leg + ROUND - _p[ 0 ] * side[ 0 ] - _p[ 1 ] * side[ 1 ] - _p[ 2 ] * side[ 2 ] ) * into;
			turn( _s, 0, lies, 0, side, 0 );
			for ( let k = 0; k < 3; k ++ ) _to[ o + k ] += _s[ k ] * far;

		}
		return other;

	}

	/** The load the body has in both hands, as they would have it, for the fit to begin from (null: it has none so). */
	begin( dt: number, { until, pace }: Holding, fit: Fit ): Lying | null {

		const { gives, offs } = this;
		if ( ! this.both ) {

			offs.fill( 0 );
			gives.set();
			return null;

		}
		const { heavy, off } = fit;
		heavy[ 0 ] = GIVES;
		heavy[ 1 ] = this.load!.open ? SPILLS : TURNS;
		heavy[ 2 ] = TURNS;
		// (where it lies, and on the shoulder, it is not for the hands to say where it is; and on its way to where it is to lie
		// what the pose has it off that by goes away as all does that a body adds of its own, in the same time)
		if ( ! this.lays ) gives.set();
		else if ( gives.left > 0 ) gives.step( dt, NONE, null, null, until / pace );
		else {

			for ( let k = 0; k < 6; k ++ ) _rate[ k ] = ( off[ k ] - offs[ k ] ) / dt;
			gives.step( dt, NONE, off, _rate, until / pace );

		}
		offs.set( off );
		fit.to.set( gives.now );
		fit.firm = LIES * Math.max( this.near[ 2 ] ** 2, this.high ** 2 );
		return this.carried;

	}

	/** Ask it all of the pose as it now is. `ground`: its height under a point of the body's space (legs). */
	ask( fit: Fit, touches: Touches, ground: Ground ): void {

		const { load, single, held, share, near, own, ways: { now: ways }, spots, now, rest, lead } = this, { turns, places } = fit;
		if ( load ) this.pose( fit );
		const on = this.both ? now : rest;
		for ( const i of SIDES ) {

			const hand = i ? J.rightHand : J.leftHand, o = i * 3, at = ! load || single && ( held || i !== lead ) ? 0 : share[ i ];
			const weight = DRAWN * Math.min( Math.hypot( ways[ o ], ways[ o + 1 ], ways[ o + 2 ] ) / FAR, 1 ) * ( 1 - at ) + HELD * Math.max( at * at, near[ i ] ** 6 );
			if ( weight > 1e-3 ) {

				pointOf( turns, places, i, this.tool, _p, 0 );
				if ( at ) {

					turn( _w, 0, on.turned, 0, spots[ i ].on, 0 );
					for ( let k = 0; k < 3; k ++ ) _w[ k ] += on.mid[ k ];
					if ( this.both && at < 1 ) {

						// (it comes to what the other has already, and leaves it, from outside, and not through it)
						turn( _v, 0, on.turned, 0, spots[ i ].face, 0 );
						for ( let k = 0; k < 3; k ++ ) _w[ k ] -= _v[ k ] * ( 1 - at ) * JOINS;

					}

				}
				for ( let k = 0; k < 3; k ++ ) {

					fit.pull( hand, _p[ 0 ], _p[ 1 ], _p[ 2 ], AXES[ k ], 1 );
					if ( at && this.both ) fit.pull( THING, _w[ 0 ], _w[ 1 ], _w[ 2 ], AXES[ k ], - at );
					fit.end( _p[ k ] - ( own[ o + k ] + ways[ o + k ] ) * ( 1 - at ) - _w[ k ] * at, weight );

				}

			}
			// (and how it is turned)
			const { now: by } = this.twists, matters = Math.max( this.matters[ i ], POINTS * Math.min( Math.hypot( by[ o ], by[ o + 1 ], by[ o + 2 ] ) / OTHERWISE, 1 ) );
			if ( matters < 1e-3 ) continue;
			fromVector( _q, 0, by, o );
			mul( _q, 0, this.posed, i * 4, _q, 0 );
			for ( const way of [ DOWN, THUMB ] ) {

				// (which way the thumb of a palm points that only lies on something is its own matter)
				if ( way === THUMB && load && ! spots[ i ].along.some( Boolean ) ) continue;
				turn( _v, 0, turns, hand * 4, way, 0 );
				turn( _w, 0, _q, 0, way, 0 );
				fit.aim( hand, _v, _w, matters );

			}

		}
		if ( ! load ) return;
		if ( this.tasted > 1e-3 ) this.sip( fit );
		const goes = held ? single ? lead ? J.rightHand : J.leftHand : THING : null, ends = this.ends( now );
		// (nothing gets under what lies on the ground, or is hardly off it)
		let high = Infinity;
		for ( let p = 0; p < ends; p += 3 ) high = Math.min( high, _low[ p + 1 ] - ground( _low[ p ], _low[ p + 2 ] ) );
		if ( goes === THING && this.hold !== 'shoulder' ) touches.before( this.given, load, this.leg );
		touches.clear( fit, load, this.leg, now, this.given, goes, high < FOOT, share, spots, this.soon );
		if ( goes === null ) return;
		// (it is out of the ground, at every end of it)
		for ( let p = this.ends( now ) - 3; p >= 0; p -= 3 ) {

			const over = _low[ p + 1 ] - ground( _low[ p ], _low[ p + 2 ] ) + SOFT / 2;
			if ( over >= SOFT ) continue;
			fit.pull( goes, _low[ p ], _low[ p + 1 ], _low[ p + 2 ], UPWARD, 1 );
			fit.keep( over, OUT );

		}

	}

	// the points of a load that are lowest, as it is held so, into `_low`; returns how many numbers they are
	private ends( { mid, turned }: Lying ): number {

		for ( let a = 0; a < 3; a ++ ) turn( _axes, a * 3, turned, 0, AXES[ a ], 0 );
		const n = lowest( this.load!, _axes, _low ) * 3;
		for ( let i = 0; i < n; i ++ ) _low[ i ] = _low[ i ] / this.leg + mid[ i % 3 ];
		return n;

	}

	// it as high as takes all of it out of the ground; past an edge of that it goes there as all does that a body adds of its
	// own, in no more than `time` seconds
	private raise( dt: number, lies: Lying, ground: Ground, time: number ): void {

		const { raised } = this;
		let deep = 0;
		for ( let p = this.ends( lies ) - 3; p >= 0; p -= 3 ) deep = Math.max( deep, ground( _low[ p ], _low[ p + 2 ] ) - _low[ p + 1 ] );
		_one[ 0 ] = deep;
		if ( this.fresh ) raised.set( _one );
		else raised.step( dt, _one, Math.abs( deep - this.deep ) > ELSEWHERE ? raised.now : null );
		raised.within( time );
		this.deep = deep;
		lies.mid[ 1 ] += raised.now[ 0 ];

	}

	/** The load in the hands, in the pose that came of it, and the hands closed on it. */
	settle( dt: number, by: Holding, fit: Fit ): void {

		const { load, single, held, near, grips, spots, now, rest, carried, lead, laid } = this, { turns, places, body, until, anew } = by;
		if ( load ) {

			this.pose( fit );
			if ( held && single ) {

				// (as it was taken from where it lay, and as it is to lie once it is let go of: it turns in the hand to that, the
				// nearer the hand is to being there)
				this.inHand( turns, places, now );
				const down = until < Infinity ? smooth( 1 - until / LAY ) : 0, { on } = spots[ lead ];
				_then.turned.set( now.turned );
				mix( _then.turned, 0, now.turned, 0, rest.turned, Math.max( near[ lead ] ** 2, down ) );
				turn( _v, 0, now.turned, 0, on, 0 );
				turn( _w, 0, _then.turned, 0, on, 0 );
				for ( let k = 0; k < 3; k ++ ) _then.mid[ k ] = now.mid[ k ] + _v[ k ] - _w[ k ];
				for ( let k = 0; k < 3; k ++ ) _then.mid[ k ] += ( rest.mid[ k ] - _then.mid[ k ] ) * down;
				apart( _to, _then, now );
				if ( this.fresh ) laid.set();
				else laid.step( dt, _to, anew || this.taken ? laid.now : null );
				moved( now, laid.now, 1 );
				this.raise( dt, now, by.under, until / by.pace );

			} else if ( held ) {

				// (the nearer it is to where it lay, or is to lie, the more it goes its own way there, whatever the pose has it)
				const there = near[ 2 ] ** LAST;
				for ( let k = 0; k < 3; k ++ ) now.mid[ k ] += ( carried.mid[ k ] - now.mid[ k ] ) * there;
				mix( now.turned, 0, now.turned, 0, carried.turned, there );

			} else if ( single ) {

				// (what it is off how the hand would have it, for when that takes it)
				this.grip( lead, turns );
				this.inHand( turns, places, _then );
				apart( _to, now, _then );
				laid.set( _to );

			}
			this.taken = false;
			if ( held ) this.put( by, now );

		}
		for ( const i of SIDES ) {

			pointOf( turns, places, i, this.tool, _p, 0 );
			this.hangs[ i ] = _p[ 1 ] - lowestOf( by.volume[ HAND[ i ] ], turns, places );
			for ( let k = 0; k < 3; k ++ ) _p[ k ] -= now.mid[ k ];
			seenFrom( grips, i * 3, now.turned, 0, _p, 0 );

		}
		if ( body.fingers ) this.clasp( dt, body.fingers, by.fingers, turns, places );
		this.fresh = false;

	}

	/** What they hold, and where on it they are, into a moment. */
	tell( m: Moment ): void {

		const { load, held, single, share, near, lead, carried, laid } = this;
		m.load = load;
		m.hold = this.hold;
		m.held = held;
		m.lead = lead;
		m.tasted = this.tasted;
		m.within.set( this.within );
		m.near = ! held ? 1 : single ? near[ lead ] ** 2 : near[ 2 ] ** LAST;
		m.bends.set( this.grasp.bends );
		for ( const i of SIDES ) m.firm[ i ] = held && ! single ? smooth( share[ i ] * 2 - 1 ) : 0;
		m.ends.set( this.grips );
		m.at.set( this.at );
		m.at.set( this.turned, 3 );
		m.carried.set( carried.mid );
		m.carried.set( carried.turned, 3 );
		if ( ! held || ! single ) return;
		for ( let k = 0; k < 3; k ++ ) m.change[ OFF + k ] = laid.now[ k ];
		m.change[ OFF + 1 ] += this.raised.now[ 0 ];
		fromVector( m.change, OFF + 3, laid.now, 3 );

	}

	// how deep in the ground what they hold would be, and by how much it is raised for that; whether one hand took it in this
	// step; and whether it is another load than at the last
	private deep = 0;
	private readonly raised = new Passing( 1 );
	private taken = false;
	private other = false;

	// ---- the body's space, and the world

	private seen( { space }: Holding, at: ArrayLike<number>, turned: ArrayLike<number>, out: Lying ): void {

		space.into( out.mid, 0, at, 0 );
		space.turnInto( out.turned, 0, turned, 0 );

	}

	private put( { space }: Holding, { mid, turned }: Lying ): void {

		space.outOf( this.at, 0, mid, 0 );
		space.turnOut( this.turned, 0, turned, 0 );
		this.turn = wayOf( this.turned );
		this.tip = Math.asin( Math.min( Math.max( _w[ 1 ], - 1 ), 1 ) );

	}

	// Where a load that the hands would have there comes to lie: where it is said to, as far as hands bring it, and on
	// the ground.
	private comes( by: Holding, out: Lying, ground: Ground ): void {

		const { at, turned } = this, { lies } = by;
		_at.set( at );
		_turned.set( turned );
		this.put( by, out );
		if ( lies ) {

			const x = lies.x - at[ 0 ], z = lies.z - at[ 2 ], near = Math.min( AIMED / Math.max( Math.hypot( x, z ), 1e-6 ), 1 );
			at[ 0 ] += x * near;
			at[ 2 ] += z * near;

		}
		this.down( lies && lies.turn, ground );
		this.seen( by, at, turned, out );
		at.set( _at );
		turned.set( _turned );

	}

	// ---- where the hands carry it

	// Both hands have it where the captured ones have theirs (`carried`), and what it is off that goes as all does that a body
	// adds of its own: from where it was as they took it, or as the body passed to this capture; and to where it is to lie as
	// they let go of it, in the time there is until then. How the palms come in under it, and out from there, is their own
	// matter: it goes its way whatever they do. (What the pose has it off all that goes away in the same time: `begin`.) How
	// far up on the shoulder it is does so by itself: from there to before the body it goes round the joint, and not through
	// the head.
	private goesOn( dt: number, by: Holding, had: boolean ): void {

		const { carried, rest, laid, up, last, goes, near } = this, { there, until, pace, slow } = by, lets = there !== null && until < Infinity, time = until / pace, on = this.known && had;
		if ( ! lets || by.passed ) this.lays = false;
		// (in the body's own time, but for what is to be there in time)
		const own = this.lays ? 1 : slow;
		const is = this.highOf( by.own ), was = this.high;
		if ( ! on ) up.set();
		else if ( by.passed ) {

			_one[ 0 ] = was + this.rises * dt - is;
			_rises[ 0 ] = ( this.rises - ( is - this.highOf( by.before ) ) / dt ) / own;
			up.step( dt * own, NONE, _one, _rises );

		} else {

			up.within( time + dt );
			up.step( dt * own, NONE );

		}
		this.high = Math.min( Math.max( is + up.now[ 0 ], 0 ), 1 );
		this.rises = on ? ( this.high - was ) / dt : 0;
		this.borneBy( by.own, this.high, carried );
		_to.fill( 0 );
		if ( lets ) {

			this.borneBy( there, this.highOf( there ), _then );
			apart( _to, rest, _then );

		}
		let from: Float64Array | null = null;
		if ( ! this.known ) laid.set();
		else if ( ! had || by.passed ) {

			// (it goes on from where it is, as fast as it goes)
			if ( had ) {

				_then.mid.set( last.mid );
				_then.turned.set( last.turned );
				moved( _then, goes, dt );

			} else {

				this.seen( by, this.at, this.turned, _then );
				goes.fill( 0 );
				this.lifts = 1;

			}
			apart( _from, _then, carried );
			this.borneBy( by.before, had ? was : this.highOf( by.before ), _then );
			apart( _rate, _then, carried );
			for ( let k = 0; k < 6; k ++ ) _rate[ k ] = ( goes[ k ] + _rate[ k ] / dt ) / own;
			from = _from;
			laid.step( dt * own, NONE, from, _rate );

		}
		if ( lets && ! this.lays ) {

			for ( let k = 0; k < 6; k ++ ) _from[ k ] = laid.now[ k ] + this.offs[ k ];
			const needs = Math.max( laid.needs( _to, 1, _from ), up.left );
			if ( time <= needs * AHEAD_OF ) {

				this.lays = true;
				this.hurries = time / needs;
				laid.step( dt, _to, laid.now, null, time );
				from = laid.now;

			}

		} else if ( this.lays && Math.abs( rest.mid[ 1 ] - this.lands ) > ELSEWHERE ) {

			// (the ground where it is to lie is another at once, past the edge of a bed: it goes there from where it is)
			laid.step( dt, _to, laid.now, null, time );
			from = laid.now;

		}
		this.lands = rest.mid[ 1 ];
		if ( ! from ) laid.step( dt * ( this.lays ? 1 : slow ), this.lays ? _to : NONE, null, null, this.lays ? time : null );
		this.lifts = this.lays ? 0 : Math.min( this.lifts, 1 - smooth( laid.gone ) );
		near[ 2 ] = this.lays ? smooth( laid.gone ) : this.lifts;
		moved( carried, laid.now, 1 );
		if ( this.lays ) {

			// (and comes to rest there, whatever the hands still go on by)
			const rests = smooth( 1 - time / RESTS );
			for ( let k = 0; k < 3; k ++ ) carried.mid[ k ] += ( rest.mid[ k ] - carried.mid[ k ] ) * rests;
			mix( carried.turned, 0, carried.turned, 0, rest.turned, rests );

		}
		if ( this.known ) {

			apart( goes, carried, had ? last : carried );
			for ( let k = 0; k < 6; k ++ ) goes[ k ] /= dt;

		}
		this.pace = Math.max( Math.min( this.slower( by, this.lays ? _to : NONE ), this.lays ? this.hurries : 1 ), SLOWEST );
		last.mid.set( carried.mid );
		last.turned.set( carried.turned );
		this.raise( dt, carried, by.under, time );
		_to.fill( 0 );

	}

	// How much slower the body is to move for what it has in both hands to go no quicker than the captured hands do there, or
	// than anyone moves a thing before them: where it has further to go than theirs had, the whole body takes longer over it.
	private slower( by: Holding, to: ArrayLike<number> ): number {

		const { carried, laid, up } = this, then = by.later( SEES * by.pace / by.slow );
		this.middle( by.own, _v );
		this.borneBy( then, Math.min( Math.max( this.highOf( then ) + up.now[ 0 ] * up.later( SEES ), 0 ), 1 ), _then );
		const own = laid.later( SEES );
		for ( let k = 0; k < 3; k ++ ) _then.mid[ k ] += to[ k ] + ( laid.now[ k ] - to[ k ] ) * own - carried.mid[ k ];
		this.middle( then, _w );
		return slows( Math.hypot( _w[ 0 ] - _v[ 0 ], _w[ 1 ] - _v[ 1 ], _w[ 2 ] - _v[ 2 ] ), Math.hypot( _then.mid[ 0 ], _then.mid[ 1 ], _then.mid[ 2 ] ) );

	}

	// The same for hands that go for it empty, or with what one holds, and go `more` further than the captured ones until then.
	private further( by: Holding, more: ArrayLike<number> ): number {

		const then = by.later( SEES * by.pace / by.slow );
		let pace = 1;
		for ( const i of SIDES ) {

			pointOf( by.own.turns, by.own.places, i, this.tool, _v, 0 );
			pointOf( then.turns, then.places, i, this.tool, _w, 0 );
			for ( let k = 0; k < 3; k ++ ) _w[ k ] -= _v[ k ];
			pace = Math.min( pace, slows( Math.hypot( _w[ 0 ], _w[ 1 ], _w[ 2 ] ), Math.hypot( _w[ 0 ] + more[ i * 3 ], _w[ 1 ] + more[ i * 3 + 1 ], _w[ 2 ] + more[ i * 3 + 2 ] ) ) );

		}
		return Math.max( pace, SLOWEST );

	}

	// the middle between a body's palms
	private middle( { turns, places }: Bodily, out: Floats ): void {

		for ( const i of SIDES ) pointOf( turns, places, i, this.tool, _palms, i * 3 );
		for ( let k = 0; k < 3; k ++ ) out[ k ] = ( _palms[ k ] + _palms[ 3 + k ] ) / 2;

	}

	// where the captured person's hands have theirs, with a body's own sides, and that far up on its shoulder
	private borneBy( { turns, places }: Bodily, high: number, out: Lying ): void {

		for ( const i of SIDES ) pointOf( turns, places, i, this.tool, _palms, i * 3 );
		this.inBoth( places, _palms, 1, out );
		if ( high > 0 ) this.shoulder( places, out, high );

	}

	// the load as the pose being fitted has it: where it lies, or in one hand, as much off that as it was, or where it is
	// fitted to
	private pose( fit: Fit ): void {

		const { now, rest, single, held } = this;
		if ( held && single ) {

			this.inHand( fit.turns, fit.places, now );
			moved( now, this.laid.now, 1 );

		} else {

			now.mid.set( held ? fit.at : rest.mid );
			now.turned.set( held ? fit.turned : rest.turned );

		}

	}

	// by which of its sides both hands take it
	private turnTo( place: Readonly<BodyPlace>, palms: ArrayLike<number> ): void {

		const turned = wrap( this.turn - place.turn - across( palms ) ), quarter = Math.PI / 2;
		this.fold = foldsOf( this.load! ) === 2 ? Math.sign( turned || 1 ) * quarter : Math.round( turned / quarter ) * quarter;

	}

	// half its sides as both hands have it (legs): across to them, up, and ahead
	private sides(): [ number, number, number ] {

		const { fold, leg } = this, { half } = this.load!, own = Math.abs( Math.cos( fold ) ) > 0.5;
		return [ half[ own ? 0 : 2 ] / leg, half[ 1 ] / leg, half[ own ? 2 : 0 ] / leg ];

	}

	// Between both hands of a pose, whose palms are as far in under it as `borne`: before the body, clear of its belly
	// and, where it is low, of its legs.
	private inBoth( places: ArrayLike<number>, palms: ArrayLike<number>, borne: number, { mid, turned }: Lying ): void {

		const [ wide, tall, deep ] = this.sides(), way = across( palms ), lies = this.hold === 'arms' || this.hold === 'shoulder', off = this.under( wide ) ? borne : 0;
		for ( let k = 0; k < 3; k ++ ) mid[ k ] = ( palms[ k ] + palms[ 3 + k ] ) / 2;
		mid[ 1 ] += lies ? tall * ( SCOOPS[ 0 ] + ( BEARS[ 0 ] - SCOOPS[ 0 ] ) * off ) : - over( tall ) + ( tall + over( tall ) ) * off;
		mid[ 2 ] += lies ? deep * ( SCOOPS[ 1 ] + ( BEARS[ 1 ] - SCOOPS[ 1 ] ) * off ) : behind( deep, off );
		const chest = J.chest * 3, clear = places[ chest + 2 ] + BELLY + deep;
		mid[ 2 ] += Math.max( clear - mid[ 2 ], 0 ) * ( 1 - smooth( ( places[ chest + 1 ] - mid[ 1 ] - 0.35 ) / 0.2 ) );
		const low = 1 - smooth( ( mid[ 1 ] - tall - FOOT ) / FOOT ), more = low > 0 ? Math.max( past( legsOf( places, _legs ), mid[ 0 ], mid[ 2 ], way, { long: wide, high: mid[ 1 ] + tall, both: true } ) + deep, 0 ) * low : 0;
		mid[ 0 ] += Math.sin( way ) * more;
		mid[ 2 ] += Math.cos( way ) * more;
		lying( turned, way + this.fold, 0 );

	}

	// What is laid there lies clear of the legs, as they then are: as far off where the hands would have it as those are in
	// the way, always to the same side of them; and where one comes to stand elsewhere, it is off by that as soon as all that
	// goes of its own.
	private offLegs( dt: number, { legs, space, anew }: Holding, { mid, turned }: Lying ): void {

		const load = this.load!, { single, leg, aside, clear } = this;
		if ( single ) turn( _w, 0, turned, 0, barOf( load, _bar ).way, 0 );
		this.beside = clearOf( legs, mid[ 0 ], mid[ 2 ], single ? Math.atan2( _w[ 0 ], _w[ 2 ] ) : across( _there ), layOf( load, single, leg ), _x, anew ? 0 : this.beside );
		_v[ 0 ] = _x[ 0 ] - mid[ 0 ];
		_v[ 1 ] = 0;
		_v[ 2 ] = _x[ 1 ] - mid[ 2 ];
		turn( _v, 0, space.turned, 0, _v, 0 );
		if ( anew ) aside.set( _v );
		else aside.step( dt, _v, Math.hypot( _v[ 0 ] - clear[ 0 ], _v[ 1 ] - clear[ 1 ], _v[ 2 ] - clear[ 2 ] ) > ELSEWHERE ? aside.now : null );
		clear.set( _v );
		seenFrom( _v, 0, space.turned, 0, aside.now, 0 );
		mid[ 0 ] += _v[ 0 ];
		mid[ 2 ] += _v[ 2 ];

	}

	// how far up on the shoulder a pose has this load
	private highOf( { high }: Bodily ): number {

		return this.hold === 'shoulder' ? high : 0;

	}

	// From before the body to over the shoulder, clear of the head, going round the joint.
	private shoulder( places: ArrayLike<number>, { mid, turned }: Lying, high: number ): void {

		const { lead, load, leg } = this, tall = load!.half[ 1 ] / leg, joint = ( lead ? J.rightUpperArm : J.leftUpperArm ) * 3, way = lead ? - 1 : 1;
		const lies = wayOf( turned );
		// (its end on the other side goes to the front of the shoulder: each hand stays on its own side of it)
		const over = this.fold + way * Math.PI / 2;
		const aside = way * Math.max( places[ joint ] * way, places[ J.head * 3 ] * way + HEAD + load!.half[ 0 ] / leg );
		mid[ 0 ] -= aside;
		mid[ 1 ] -= places[ joint + 1 ];
		mid[ 2 ] -= places[ joint + 2 ];
		const far = Math.hypot( mid[ 0 ], mid[ 1 ], mid[ 2 ] ), flat = Math.hypot( mid[ 0 ], mid[ 2 ] ) || 1, now = Math.atan2( mid[ 1 ], flat );
		const rise = now + ( Math.PI / 2 - now ) * high, out = far + ( OVER + tall - far ) * high, c = out * Math.cos( rise ) / flat;
		mid[ 0 ] = mid[ 0 ] * c + aside;
		mid[ 1 ] = out * Math.sin( rise ) + places[ joint + 1 ];
		mid[ 2 ] = mid[ 2 ] * c + places[ joint + 2 ];
		lying( turned, lies + ( way * Math.PI / 2 - wrap( lies - this.fold ) ) * high, - TIPPED * high * Math.cos( over ) );

	}

	// How far what both hands have is off the ground, which is for how high it is to be to say: once a hand has room under it
	// the palms begin to go to where they carry it, along its surface no quicker than it rises, and are back from there
	// before it is down.
	private rise( { mid }: Lying, ground: Ground ): void {

		const [ wide, tall ] = this.sides(), goes = ( this.hold === 'arms' || this.hold === 'shoulder' ? tall * QUARTER : tall + wide * ( 1 - PALMS ) ) + Math.max( Math.max( this.hangs[ 0 ], this.hangs[ 1 ] ) - 2 * tall, 0 );
		this.clears = smooth( ( mid[ 1 ] - tall - ground( mid[ 0 ], mid[ 2 ] ) - ROOM ) / Math.max( goes * SPREADS, FOOT ) );
		this.borne = this.under( wide ) ? this.clears : 0;

	}

	// Whether the palms bear a load, half as wide as this to them, from under it once it is off the ground.
	private under( wide: number ): boolean {

		return this.hold === 'palms' || this.hold === 'arms' || this.hold === 'shoulder' || wide > SPANNED;

	}

	// How the hand would have hold of what lies there, now: its thumb along it.
	private grip( side: number, turns: Float32Array ): void {

		const { way } = barOf( this.load!, _bar ), { within } = this;
		from( within, 0, turns, ( side ? J.rightHand : J.leftHand ) * 4, this.now.turned, 0 );
		if ( ! way[ 0 ] && ! way[ 1 ] && ! way[ 2 ] ) return;
		turn( _w, 0, within, 0, way, 0 );
		// (what stands is held with the thumb up)
		between( _q, 0, _w, 0, _w[ 2 ] < 0 && ! way[ 1 ] ? BACK : AHEAD, 0 );
		mul( within, 0, _q, 0, within, 0 );

	}

	// what one hand holds, as a pose has it
	private inHand( turns: ArrayLike<number>, places: ArrayLike<number>, out: Lying ): void {

		inHand( this, this.leg, this.space.up, turns, places, out );

	}

	/** the point of a hand that holds something, and how far from it the thing's surface is */
	get tool(): Tool {

		return toolOf( this.hold, this.palm );

	}

	get apart(): number {

		return apartOf( this.hold );

	}

	// ---- each hand's place on it

	// One hand closes round it from the side it comes from, and from above the more while it lies on the ground; its
	// thumb up on what stands. The one that has hold of it (no `turns`) has it as it took it.
	private onBar( { on, face, along }: Spot, turns: ArrayLike<number> | null, hand: number, { turned }: Lying ): void {

		const bar = barOf( this.load!, _bar ), { leg } = this;
		if ( turns ) {

			turn( _v, 0, turns, hand, DOWN, 0 );
			_v[ 1 ] -= GROUNDED;
			square( _v, turned, bar.way );
			seenFrom( face, 0, turned, 0, _v, 0 );

		} else {

			seenFrom( face, 0, this.within, 0, DOWN, 0 );
			square( face, UNTURNED, bar.way );

		}
		const far = surface( bar, face[ 0 ], face[ 1 ], face[ 2 ] ) / leg + this.apart;
		for ( let k = 0; k < 3; k ++ ) on[ k ] = bar.at[ k ] / leg - face[ k ] * far;
		along.set( bar.way );

	}

	// Both along its length, each where it is but not on the other: from before the body under it, the thumb to the hand's
	// own side. Of what lies on the shoulder the leading one goes round to the outer side, and the other is on the inner one, its thumb back.
	private onLength( palms: ArrayLike<number>, { mid, turned }: Lying, high: number ): void {

		const load = this.load!, { leg, borne } = this, bar = barOf( load, _bar ), long = load.half[ 2 ] / leg, order = Math.sign( this.fold );
		turn( _w, 0, turned, 0, bar.way, 0 );
		const [ l, r ] = SIDES.map( ( i ) => Math.min( Math.max( ( palms[ i * 3 ] - mid[ 0 ] ) * _w[ 0 ] + ( palms[ i * 3 + 2 ] - mid[ 2 ] ) * _w[ 2 ], - long ), long ) ), apart = ( l - r ) * order, more = spaced( apart ) - apart;
		for ( const side of SIDES ) {

			const { on, face, along } = this.spots[ side ], leads = side === this.lead, inner = ! leads && this.steadies, outer = leads ? high : 0, own = ( side ? - 1 : 1 ) * order, at = ( side ? r : l ) + own * more / 2;
			_v[ 0 ] = ( side ? 1 : - 1 ) * ( inner ? 1 : STEADIED[ 0 ] * outer );
			_v[ 1 ] = inner ? 0 : ( SCOOPS[ 0 ] + ( BEARS[ 0 ] - SCOOPS[ 0 ] ) * borne ) * ( 1 - outer ) + STEADIED[ 1 ] * outer;
			_v[ 2 ] = inner ? 0 : ( SCOOPS[ 1 ] + ( BEARS[ 1 ] - SCOOPS[ 1 ] ) * borne ) * ( 1 - outer );
			square( _v, turned, bar.way );
			seenFrom( face, 0, turned, 0, _v, 0 );
			const far = surface( bar, face[ 0 ], face[ 1 ], face[ 2 ] ) / leg;
			for ( let k = 0; k < 3; k ++ ) {

				on[ k ] = bar.at[ k ] / leg + bar.way[ k ] * at - face[ k ] * far;
				along[ k ] = bar.way[ k ] * ( inner ? - own : own );

			}

		}

	}

	// Where a thing on the ground, its middle `high` over that, is too low for the palm that is to be on it, the fingers have it: the
	// palm is as much further up as the hand, as it now points, reaches down to the ground (`by`: as much of that). It goes to its
	// place once the thing is off that.
	private reach( side: number, { turned }: Lying, high: number, by: number ): void {

		const { on } = this.spots[ side ];
		turn( _v, 0, turned, 0, on, 0 );
		const more = Math.max( this.hangs[ side ] - _v[ 1 ] - high, 0 ) * by;
		if ( ! more ) return;
		seenFrom( _v, 0, turned, 0, UPWARD, 0 );
		for ( let k = 0; k < 3; k ++ ) on[ k ] += _v[ k ] * more;

	}

	// The hands' places on it as they are now to be, and from what they were to that without a jump.
	private place( dt: number, atOnce: boolean, others: boolean ): void {

		const { spots, placed } = this;
		spots.forEach( ( { on }, i ) => _on.set( on, i * 3 ) );
		if ( atOnce ) return placed.set( _on );
		placed.step( dt, _on, others ? placed.now : null );
		spots.forEach( ( { on }, i ) => {

			for ( let k = 0; k < 3; k ++ ) on[ k ] = placed.now[ i * 3 + k ];

		} );

	}

	// The palms on its two sides, or under it: one wider than the arms go round, and one that lies on them. From
	// the one to the other they go along its surface, down the side and in under it.
	private onSide( { on, face, along }: Spot, side: number, palms: ArrayLike<number> ): void {

		const { fold, borne } = this, [ wide, tall, deep ] = this.sides(), apart = Math.hypot( palms[ 0 ] - palms[ 3 ], palms[ 2 ] - palms[ 5 ] ) / 2, lies = this.hold === 'palms', far = lies ? Math.max( wide - RIM, wide / 2 ) : Math.min( apart, wide * PALMS ), up = over( tall );
		const gone = ( up + tall + wide - far ) * borne - up - tall, by = smooth( gone / EDGE / 2 + 0.5 ), out = wide - Math.max( gone, 0 ), high = - Math.min( Math.max( gone + tall, - up ), tall );
		// (the way to the hand, and ahead, along the load's own axes)
		const c = Math.cos( fold ), s = Math.sin( fold ), x = side ? - c : c, z = side ? - s : s, back = behind( deep, borne );
		on.set( [ x * out + s * back, high, z * out - c * back ] );
		face.set( [ x * ( 1 - by ), - by, z * ( 1 - by ) ] );
		this.onto( on, face );
		for ( let k = 0; k < 3; k ++ ) face[ k ] *= - 1;
		along.fill( 0 );

	}

	// A point of the load's box, and the way that faces there, brought onto its surface. (The way is that of a little
	// before it, where it turns gradually round every edge.)
	private onto( at: Float64Array, out: Float64Array ): void {

		const load = this.load!, { leg } = this, l = Math.hypot( out[ 0 ], out[ 1 ], out[ 2 ] ) || 1;
		const x = ( at[ 0 ] + out[ 0 ] / l * EDGE ) * leg, y = ( at[ 1 ] + out[ 1 ] / l * EDGE ) * leg, z = ( at[ 2 ] + out[ 2 ] / l * EDGE ) * leg, here = gapTo( load, x, y, z ), h = 1e-3;
		out[ 0 ] = gapTo( load, x + h, y, z ) - here;
		out[ 1 ] = gapTo( load, x, y + h, z ) - here;
		out[ 2 ] = gapTo( load, x, y, z + h ) - here;
		const steep = Math.hypot( out[ 0 ], out[ 1 ], out[ 2 ] ) || 1;
		for ( let k = 0; k < 3; k ++ ) out[ k ] /= steep;
		let far = here;
		for ( let n = 0; n < 4; n ++ ) far += gapTo( load, x - out[ 0 ] * far, y - out[ 1 ] * far, z - out[ 2 ] * far );
		at[ 0 ] = ( x - out[ 0 ] * far ) / leg;
		at[ 1 ] = ( y - out[ 1 ] * far ) / leg;
		at[ 2 ] = ( z - out[ 2 ] * far ) / leg;

	}

	// ---- at the mouth

	// The hand has what it brings there at the mouth: the near side of its rim to the lips.
	private sip( fit: Fit ): void {

		const { lead, leg, tasted, now, mouth } = this, load = this.load!, hand = lead ? J.rightHand : J.leftHand, head = J.head * 3, { places } = fit;
		_w[ 0 ] = 0;
		_w[ 1 ] = MOUTH[ 0 ];
		_w[ 2 ] = MOUTH[ 1 ];
		turn( _m, 0, fit.turns, J.head * 4, _w, 0 );
		turn( _w, 0, now.turned, 0, UPWARD, 0 );
		const up = load.open ? load.half[ 1 ] / leg : 0, back = load.half[ 2 ] / leg;
		for ( let k = 0; k < 3; k ++ ) {

			_p[ k ] = now.mid[ k ] + _w[ k ] * up - ( k === 2 ? back : 0 );
			_m[ k ] += places[ head + k ];

		}
		for ( let k = 0; k < 3; k ++ ) {

			fit.pull( hand, _p[ 0 ], _p[ 1 ], _p[ 2 ], AXES[ k ], 1 );
			fit.pull( J.head, _m[ 0 ], _m[ 1 ], _m[ 2 ], AXES[ k ], - 1 );
			fit.end( ( _p[ k ] - _m[ k ] - mouth[ k ] ) * tasted, DRAWN * 4 * tasted );

		}

	}

	// How near the captured hand is to its mouth, from 0 to 1, and where what this one holds then is from its own.
	private taste( side: number, { captured, turned }: Holding ): number {

		const { mouth } = this, head = J.head;
		_w[ 0 ] = 0;
		_w[ 1 ] = MOUTH[ 0 ];
		_w[ 2 ] = MOUTH[ 1 ];
		turn( _m, 0, turned, head * 4, _w, 0 );
		pointOf( turned, captured, side, PALM, mouth, 0 );
		for ( let k = 0; k < 3; k ++ ) mouth[ k ] -= captured[ head * 3 + k ] + _m[ k ];
		const far = Math.hypot( mouth[ 0 ], mouth[ 1 ], mouth[ 2 ] ), off = Math.max( far - SIPS, 0 ) / Math.max( far, 1e-6 );
		for ( let k = 0; k < 3; k ++ ) mouth[ k ] *= off;
		return smooth( ( AT_MOUTH - far ) / AT_MOUTH * 2 );

	}

	// The fingers of each hand, closed on the load by its share in it.
	private clasp( dt: number, fingers: readonly [ Fingers, Fingers ], free: ArrayLike<number>, turns: Float32Array, places: Float32Array ): void {

		const { load, share, leg, single, now } = this;
		for ( const i of SIDES ) {

			const hand = i ? J.rightHand : J.leftHand;
			if ( ! load || share[ i ] < 1e-3 ) {

				this.grasp.close( dt, i, fingers[ i ], 0, null, this.fresh, free );
				continue;

			}
			// (the hand's space seen from the load)
			from( _q, 0, now.turned, 0, turns, hand * 4 );
			for ( let k = 0; k < 3; k ++ ) _w[ k ] = places[ hand * 3 + k ] - now.mid[ k ];
			seenFrom( _u, 0, now.turned, 0, _w, 0 );
			this.grasp.close( dt, i, fingers[ i ], share[ i ], ( x, y, z ) => {

				_v[ 0 ] = x;
				_v[ 1 ] = y;
				_v[ 2 ] = z;
				turn( _v, 0, _q, 0, _v, 0 );
				return gapTo( load, ( _v[ 0 ] + _u[ 0 ] ) * leg, ( _v[ 1 ] + _u[ 1 ] ) * leg, ( _v[ 2 ] + _u[ 2 ] ) * leg, single ) / leg;

			}, this.fresh, free );

		}

	}

}

/** A thing as one hand has hold of it: how, which hand (0 the left one), the turn it had as it was taken, seen from the
 * hand, and how near the mouth it is, from 0 to 1. */
export interface Held { load: Load | null; hold: Hold | null; lead: number; within: ArrayLike<number>; tasted: number; palm: Tool }

/** Where that is, and how it is turned, in a pose of a body whose legs are `leg` long (m): on the side of the palm,
 * wherever that is; and what is open, or hangs, upright, as `up` is from there. */
export function inHand( { load, hold, lead, within, tasted, palm }: Held, leg: number, up: ArrayLike<number>, turns: ArrayLike<number>, places: ArrayLike<number>, { mid, turned }: Lying ): void {

	const bar = barOf( load!, _bar ), hand = ( lead ? J.rightHand : J.leftHand ) * 4;
	mul( turned, 0, turns, hand, within, 0 );
	if ( load!.open || hold === 'hang' ) {

		// (but as one drinks from it)
		const tips = load!.open ? TIPS * tasted : 0;
		turn( _w, 0, turned, 0, UPWARD, 0 );
		_q[ 0 ] = - Math.sin( tips / 2 );
		_q[ 1 ] = _q[ 2 ] = 0;
		_q[ 3 ] = Math.cos( tips / 2 );
		turn( _v, 0, _q, 0, up, 0 );
		between( _q, 0, _w, 0, _v, 0 );
		mul( turned, 0, _q, 0, turned, 0 );

	}
	normalize( turned, 0 );
	pointOf( turns, places, lead, toolOf( hold, palm ), mid, 0 );
	turn( _v, 0, turns, hand, DOWN, 0 );
	square( _v, turned, bar.way );
	seenFrom( _w, 0, turned, 0, _v, 0 );
	const far = surface( bar, _w[ 0 ], _w[ 1 ], _w[ 2 ] ) / leg + apartOf( hold );
	turn( _w, 0, turned, 0, bar.at, 0 );
	for ( let k = 0; k < 3; k ++ ) mid[ k ] += _v[ k ] * far - _w[ k ] / leg;

}

/** The point of a left hand that is at what it holds so: what lies on the palm touches its skin, `palm`, as thick as that is. */
export const toolOf = ( hold: Hold | null, palm: Tool ): Tool => hold === 'fingers' ? IN.tips : hold === 'hang' ? IN.hook : hold === 'fist' ? IN.palm : palm;
const apartOf = ( hold: Hold | null ): number => hold === 'fingers' ? FINGERS : 0;

/** How much slower a body moves whose hands go so far where the captured ones go so far, a while (`SEES`) on. */
const slows = ( theirs: number, ours: number ): number => Math.min( Math.max( theirs, LIFTS * SEES ) / Math.max( ours, 1e-6 ), 1 );

const SIDES = [ 0, 1 ] as const;
/** the parts of a volume that are the hands */
const HAND = [ J.leftHand, J.rightHand ].map( ( j ) => PARTS.indexOf( j ) );
const UPWARD = [ 0, 1, 0 ] as const, DOWN = [ 0, - 1, 0 ] as const, AHEAD = [ 0, 0, 1 ] as const, BACK = [ 0, 0, - 1 ] as const, THUMB = AHEAD, UNTURNED = [ 0, 0, 0, 1 ] as const;

/** A point of a hand, given for the left one from the wrist at the T pose, in the body's space. */
export function pointOf( turns: ArrayLike<number>, places: ArrayLike<number>, side: number, tool: ArrayLike<number>, out: Floats, o = 0 ): void {

	const hand = side ? J.rightHand : J.leftHand;
	_u[ 0 ] = side ? - tool[ 0 ] : tool[ 0 ];
	_u[ 1 ] = tool[ 1 ];
	_u[ 2 ] = tool[ 2 ];
	turn( _u, 0, turns, hand * 4, _u, 0 );
	for ( let k = 0; k < 3; k ++ ) out[ o + k ] = _u[ k ] + places[ hand * 3 + k ];

}

/** A way made square to the way a bar runs in a thing turned so (all 0: it has none), and as long as 1. */
function square( v: Float64Array, turned: ArrayLike<number>, way: ArrayLike<number> ): void {

	turn( _s, 0, turned, 0, way, 0 );
	const on = v[ 0 ] * _s[ 0 ] + v[ 1 ] * _s[ 1 ] + v[ 2 ] * _s[ 2 ];
	for ( let k = 0; k < 3; k ++ ) v[ k ] -= _s[ k ] * on;
	const l = Math.hypot( v[ 0 ], v[ 1 ], v[ 2 ] ) || 1;
	for ( let k = 0; k < 3; k ++ ) v[ k ] /= l;

}

/** The turn of a thing whose length lies along `turn` (rad, 0 along +z), its front end up by `tip`. */
function lying( out: Float64Array, turn: number, tip: number ): void {

	const s = Math.sin( turn / 2 ), c = Math.cos( turn / 2 ), t = Math.sin( - tip / 2 ), u = Math.cos( tip / 2 );
	out[ 0 ] = c * t;
	out[ 1 ] = s * u;
	out[ 2 ] = - s * t;
	out[ 3 ] = c * u;

}

/** The way the length of a thing turned so lies (rad, 0 along +z); `_w` is then that way. */
function wayOf( turned: ArrayLike<number> ): number {

	turn( _w, 0, turned, 0, AHEAD, 0 );
	return Math.atan2( _w[ 0 ], _w[ 2 ] );

}

/** What a thing that lies as `a` is off one that lies as `b`: how far, and by what turn (the axis times the angle). */
function apart( out: Float64Array, a: Lying, b: Lying ): void {

	for ( let k = 0; k < 3; k ++ ) {

		out[ k ] = a.mid[ k ] - b.mid[ k ];
		_r[ k ] = - b.turned[ k ];

	}
	_r[ 3 ] = b.turned[ 3 ];
	mul( _r, 0, a.turned, 0, _r, 0 );
	toVector( out, 3, _r, 0 );

}

/** A thing that much further, by what `apart` says of two, times `by`. */
function moved( { mid, turned }: Lying, way: ArrayLike<number>, by: number ): void {

	for ( let k = 0; k < 3; k ++ ) {

		mid[ k ] += way[ k ] * by;
		_r[ k ] = way[ 3 + k ] * by;

	}
	fromVector( _r, 0, _r, 0 );
	mul( turned, 0, _r, 0, turned, 0 );
	normalize( turned, 0 );

}

/** From the turn a to b by a share of the way, the shorter one. */
function mix( out: Float32Array | Float64Array, o: number, a: ArrayLike<number>, i: number, b: ArrayLike<number>, by: number ): void {

	from( _r, 0, a, i, b, 0 );
	partOf( _r, 0, _r, 0, by );
	mul( out, o, a, i, _r, 0 );
	normalize( out, o );

}

const _bar = newBar(), _then = newLying();
const _q = new Float64Array( 4 ), _own = new Float64Array( 4 ), _o = new Float64Array( 4 ), _r = new Float64Array( 4 ), _turned = new Float64Array( 4 );
const _u = new Float64Array( 3 ), _v = new Float64Array( 3 ), _w = new Float64Array( 3 ), _m = new Float64Array( 3 ), _p = new Float64Array( 3 ), _s = new Float64Array( 3 ), _at = new Float64Array( 3 ), _l = new Float64Array( 2 );
const _axes = new Float64Array( 9 ), _low = new Float64Array( 12 ), _legs = new Float64Array( 18 ), _x = new Float64Array( 2 );
const NONE = new Float64Array( 6 ), _near = new Float64Array( 2 ), _one = new Float64Array( 1 ), _rises = new Float64Array( 1 ), _to = new Float64Array( 6 ), _more = new Float64Array( 6 ), _from = new Float64Array( 6 ), _rate = new Float64Array( 6 ), _palms = new Float64Array( 6 ), _there = new Float64Array( 6 ), _on = new Float64Array( 6 );

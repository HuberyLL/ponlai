import { COLUMNS, FINGER, FINGERS, PLACE, TURN, decode, giveWay, type Act, type Raw, type Stretch } from './Coding.ts';
import { SHAPE } from './Fingers.ts';
import { mul, normalize, turn, type Floats } from './quat.ts';
import { chain, COUNT, gazeOf, J, MIRROR, STANDARD } from './Skeleton.ts';
import type { Lay } from './Load.ts';

// The library of motion as a body moves by it: every frame's pose, its way of moving, and what a
// search compares.
//
// A frame is a number; its mirror image (left and right exchanged) is asked for beside it, so one
// capture serves both sides. The root is the place on the ground a body goes along with: a frame's
// pose is seen from it, and how it moves from frame to frame is how the body travels
// (tools/motion/take.mjs says how it is found). Lengths are in legs (Skeleton.ts), times in the
// capture's own seconds.
//
// A body that goes somewhere to stand, to sit, to work, to take something up or to put it down comes to
// a moment of a capture that ends there: an `Arrival`, with what leads up to it. How far a frame's
// body still goes until it is there is in the capture, so where a body will end up is known from
// whichever frame it goes on from.
//
// FEATURES are what two moments are compared by, after Holden et al., "Learned Motion Matching"
// (SIGGRAPH 2020), with the hands, the elbows and the head added, which tell apart what a body does
// standing in one place, and the ground's rise, which tells a climb from a walk: where the root goes
// over the next second, which way it then faces and how high it then is, where the feet, the hands, the
// elbows and the head are, and how the feet, the hands and the hips move. (With the hands where they
// are to be an arm may still be another: it is the elbow that is then seen to jerk. With the head where it is to be a body
// may still look over its shoulder: so what is before its eyes is looked at too.) Each group has a unit: how far off is as bad as
// another group's.

/** The seconds ahead a way is looked along. */
export const AHEAD: readonly number[] = [ 1 / 3, 2 / 3, 1 ];
/** the features' groups, in order: each one's length, and how far off (legs, legs a second) costs 1. Where a body goes and
 * faces is weighed by itself (Choice.ts `going`) */
const GROUPS = [
	[ 'path', AHEAD.length * 2, 1 ], [ 'facing', AHEAD.length * 2, 1 ],
	[ 'feet', 6, 0.12 ], [ 'hands', 6, 0.22 ], [ 'head', 3, 0.1 ], [ 'elbows', 6, 0.22 ], [ 'gaze', 3, 0.25 ],
	[ 'feetSpeed', 6, 1 ], [ 'handsSpeed', 6, 2 ], [ 'hipsSpeed', 3, 0.5 ],
	[ 'rise', AHEAD.length, 0.35 ],
] as const;
export type Group = typeof GROUPS[ number ][ 0 ];
/** where each group begins */
export const FROM = Object.fromEntries( GROUPS.map( ( [ name ], i ) => [ name, GROUPS.slice( 0, i ).reduce( ( n, g ) => n + g[ 1 ], 0 ) ] ) ) as Record<Group, number>;
export const FEATURES = GROUPS.reduce( ( n, g ) => n + g[ 1 ], 0 );

/** A frame between two ways of moving. */
export const BETWEEN = 255;

/** What holds a load in a way of moving: both hands, a shoulder; or one `hand`, which touches it where the way begins
 * (the captures say nothing of what it then holds). */
export type Holder = 'hands' | 'shoulder' | 'hand';

/** Frames a way of moving is shown in without a break, [start, end). */
export interface Run { start: number; end: number }

/** A moment a body comes to, `at`, what leads up to it in the same stretch, [lead, at), its hands holding
 * a load, or empty, all through, and until when it then goes on, `end`. */
export interface Arrival {
	lead: number;
	at: number;
	end: number;
	/** what comes to the place it goes to, from the root as it is there: x, z (legs), rad about the
	 * vertical, and its height over the ground: the root itself, or the middle of the load it takes up
	 * or puts down, which lies along its hands */
	spot: readonly [ number, number, number, number ];
	/** where its legs then are (`legsOf`) */
	legs: Floats;
	/** when its hands, or the one that leads, set out for where they then are */
	sets: number;
	/** how far from there they still get, seen from the body itself, from each frame from `lead` on until then, and how far from there they have
	 * got at each after it (legs) */
	off: Floats;
	/** the last frame before it in which the body is on its feet: it goes there first */
	stood: number;
	/** and the first from which on it is no more than a step (NEAR) from where that is */
	near: number;
	/** whether it then stays as it is, on to `end` */
	still: boolean;
	/** whether it is the beginning of an act that leaves the body lying on the ground */
	down: boolean;
}

/** How one holds himself who carries something so: how the joints of the arms that hold it are turned from their parents (those of
 * the right one alone, where one hand leads), and what those of his back are turned by from how one has them whose hands are empty. */
export interface Bearing { readonly arms: readonly Turned[]; readonly back: readonly Turned[] }
interface Turned { readonly joint: number; readonly turn: Float64Array }

/** seconds before a way of moving begins that count as leading up to it, and on its feet before it goes down for it */
const LEAD = 4, FROM_FEET = 1;
/** the frames at a capture's end by which it is told how it would go on */
const ENDS = 6;
/** frames whose features are read before what else the page does has its turn */
const PIECE = 1024;
/** how slow (legs a second) a body is that stays as it is, and its hands where they are not at its sides;
 * the shortest stand (s) */
const STILL = 0.08, IDLE = 0.35, STAND = 0.7;
/** how near each joint of one that was struck down is to where it ends when he lies (legs), and for how long he does at the least (s) */
const SETTLED = 0.02, COMES_TO_REST = 0.1;
/** how near to where it comes to stand it is as good as there (legs) */
export const NEAR = 0.3;
/** the height of the hips (legs) over which a body is on its feet; and the share of their way that hands have before them until they set
 * out for good */
const STOOD = 0.92, SETS = 0.85;
/** the height of the chest (legs) under which a body lies: it is over twice as high in one that sits, and well over it in one held up on its
 * forearms */
const LIES = 0.3;
/** the mean pace (legs a second) from which a way of moving goes with travelling; and the share of a way's seconds that are slower than
 * what it mostly goes at, and than the quickest that is gone in it */
const TRAVELS = 0.17, MOSTLY = 0.5, QUICKEST = 0.99;
/** a point of a left hand, from its wrist at the T pose (legs) */
export type Tool = readonly [ number, number, number ];
/** the middle of a captured person's palm, along the arm and under it */
export const PALM: Tool = [ 0.1, - 0.02, 0 ];
/** how far before the palm the middle of what one hand touches is taken to be (legs) */
const UNDER = 0.04;
/** the joints of each leg from the knee down, how thick it is about them (legs), and the ball of the foot, which its toes get
 * past by that: this many times as far from the ankle as their joint */
const LEGS = [ [ J.leftLowerLeg, J.leftFoot, J.leftToes ], [ J.rightLowerLeg, J.rightFoot, J.rightToes ] ].map( ( leg ) => leg.map( ( j ) => j * 3 ) ), THICK = [ 0.075, 0.05, 0.05 ] as const, BALL = 1.1;
/** what of a leg is higher than a load counts as this many times as much further off that */
const HIGHER = 2, NOWHERE = new Float32Array( 18 );
/** what a rad of turning counts for in how much a body moves (legs) */
export const TURNING = 0.3;
/** those are looked at who carry something for how they hold themselves every so many frames, as they get so far in a second (legs),
 * what goes on the shoulder that far up on it; and the joints that say it */
const SOME = 10, GOES = 0.3, UP = 0.9, ARM = [ 0, 1, 2, 3 ], BACK = [ J.spine, J.chest, J.neck, J.head ];

/** A pose: each joint's turn relative to its parent since the T pose, and the hips' place from the
 * root (legs). And the shape of the left hand and of the right (Fingers.ts `Shape`), of those whose fingers were captured: `fingered` is
 * 1 for the left, 2 for the right, 3 for both. */
export interface Pose { turns: Float32Array; hips: Float32Array; fingers: Float32Array; fingered: number }
export const newPose = (): Pose => ( { turns: new Float32Array( COUNT * 4 ), hips: new Float32Array( 3 ), fingers: new Float32Array( FINGERS ), fingered: 0 } );

const _at = new Int32Array( 4 ), _w = new Float64Array( 4 ), _v = new Float64Array( 3 ), _root = new Float64Array( 3 );

/** The longest part of a run in which the body stays at its place; all of it where it never does. */
function longest( calm: Uint8Array, run: Run ): Run {

	let found: Run | null = null;
	for ( let f = run.start; f < run.end; f ++ ) {

		const start = f;
		while ( f < run.end && calm[ f ] ) f ++;
		if ( f > start && ( ! found || f - start > found.end - found.start ) ) found = { start, end: f };

	}
	return found ?? run;

}

export class Library {

	readonly fps: number;
	readonly frames: number;
	readonly ways: readonly string[];
	/** whether one hand leads in a way of moving: the right one, and the left in the mirror image */
	readonly handed: readonly boolean[];
	/** whether a body stays in a way of moving as it is; in the others it does something */
	readonly rests: readonly boolean[];
	/** how a way of moving holds a load (null: its hands are free) */
	readonly holds: readonly ( Holder | null )[];
	/** whether a way of moving is one act: a body begins it at its beginning, and once in it goes through to its end, as
	 * one who is in the air over his hands must */
	readonly through: readonly boolean[];
	/** whether one hand may keep what it holds in a way of moving made on the spot */
	readonly keeps: readonly boolean[];
	/** how the right arm carries something: the turns of its four joints from their parents', by what it is held for */
	readonly arms: Readonly<Partial<Record<string, readonly number[]>>>;
	/** and how one holds himself who carries something in both hands, or on the shoulder, by way (null: it is not carried so) */
	bearings: readonly ( Bearing | null )[] = [];
	/** whether a way of moving goes with travelling; the others are made on the spot */
	readonly travels: readonly boolean[];
	/** and how fast each way's captures get along mostly, and at their quickest (legs a second) */
	readonly paces: readonly ( readonly [ number, number ] )[];
	/** and how fast they go when they do get along (legs a second) */
	readonly strolls: readonly number[];
	readonly stretches: readonly Stretch[];
	/** what two do together: `who[ ].from` is a frame of the library */
	readonly acts: readonly Act[];
	/** a frame's way of moving (an index into `ways`), and what the body has hold of: 1 and 2 the ground
	 * under its left and its right foot, 4 and 8 a load in its left and its right hand */
	readonly way: Uint8Array;
	/** the way of moving a frame is of, or, between two, the one it comes out of (BETWEEN: none before it in its stretch) */
	readonly out: Uint8Array;
	readonly contact: Uint8Array;
	/** what it costs to leave the capture at each frame (Coding.ts `Raw`) */
	readonly leaving: Uint8Array;
	/** the frames from each to the nearest in which the left hand, and the right, holds a load */
	readonly grip: Uint8Array;
	/** how far up on the shoulder what it holds is, from 0 (before the body) to 1 */
	readonly high: Float32Array;
	/** the frames from each to the next in which the left foot, and the right, stands, or its stretch is over (255: none so soon) */
	readonly lands: Uint8Array;
	/** where the ball of each foot is from the root in each frame, the left one first: to its side, how high the ankle over it is,
	 * and ahead (legs) */
	readonly balls: Float32Array;
	/** and how far each has gone over the ground since its stretch began (legs) */
	readonly trod: Float32Array;
	/** a frame's stretch */
	readonly stretch: Uint16Array;
	/** the root's place (x, z) and the way it faces, in its stretch */
	readonly root: Float32Array;
	/** the height of the ground under the root in its stretch, and of the ground each foot stands on or is
	 * on its way to over that (legs) */
	readonly ground: Float32Array;
	/** how much the body has moved since its stretch began (legs) */
	readonly moved: Float32Array;
	/** FEATURES to a frame, weighed */
	readonly features: Float32Array;
	/** what each feature was multiplied by */
	readonly scale: Float32Array;
	/** each way's runs */
	readonly runs: readonly ( readonly Run[] )[];
	/** by way: where a body begins it */
	readonly enters: readonly ( readonly Arrival[] )[];
	/** by way: where a body comes to be in the end: to stand in one it travels by, to begin one made on
	 * the spot */
	readonly comes: readonly ( readonly Arrival[] )[];
	/** where a body lies as it is for as long as it likes, in whichever way that is: one that an act has left lying is there already, and
	 * nothing leads up to it */
	readonly stays: readonly Arrival[];
	/** by way: where a body takes up the load it then holds so, and has let go of the one it held so */
	readonly takes: readonly ( readonly Arrival[] )[];
	readonly lets: readonly ( readonly Arrival[] )[];
	private readonly turns: Int16Array;
	private readonly hips: Int16Array;
	// the fingers of the stretches that have them; and what to add to a frame of each to find its row there
	private readonly fingers: Int16Array;
	private readonly rows: Int32Array;

	/** The library of some files' motion, made ready a few milliseconds at a time. */
	static async of( raws: readonly Raw[] ): Promise<Library> {

		const library = new Library( raws );
		await library.fill( raws );
		await library.measure();
		await giveWay();
		return library;

	}

	private constructor( raws: readonly Raw[] ) {

		const first = raws[ 0 ].header;
		this.fps = first.fps;
		this.ways = first.ways;
		this.handed = first.ways.map( ( name ) => first.handed.includes( name ) );
		this.rests = first.ways.map( ( name ) => first.resting.includes( name ) );
		this.holds = first.ways.map( ( name ) => ( first.holds[ name ] ?? null ) as Holder | null );
		this.through = first.ways.map( ( name ) => first.through.includes( name ) );
		this.keeps = first.ways.map( ( name ) => first.keeps.includes( name ) );
		this.arms = first.arms;
		const n = this.frames = raws.reduce( ( s, r ) => s + r.header.frames, 0 );
		const stretches: Stretch[] = [], acts: Act[] = [];
		this.way = new Uint8Array( n );
		this.contact = new Uint8Array( n );
		this.leaving = new Uint8Array( n );
		this.stretch = new Uint16Array( n );
		this.root = new Float32Array( n * 3 );
		this.ground = new Float32Array( n * 3 );
		this.moved = new Float32Array( n );
		this.grip = new Uint8Array( n * 2 ).fill( 255 );
		this.high = new Float32Array( n );
		this.lands = new Uint8Array( n * 2 );
		this.balls = new Float32Array( n * 6 );
		this.trod = new Float32Array( n * 2 );
		this.turns = new Int16Array( n * COUNT * 3 );
		this.hips = new Int16Array( n * 3 );
		this.fingers = new Int16Array( raws.reduce( ( s, r ) => s + r.fingers.length, 0 ) );
		let at = 0, row = 0;
		const rows: number[] = [];
		for ( const { header, columns, fingers, ways, contacts, leaving } of raws ) {

			if ( header.fps !== this.fps || header.ways.join() !== this.ways.join() ) throw new Error( 'the motion libraries read together were not built together' );
			const nth = stretches.length;
			for ( const act of header.acts ?? [] ) acts.push( { ...act, who: act.who.map( ( role ) => ( { ...role, stretch: nth + role.stretch, from: at + header.stretches[ role.stretch ].start + role.from } ) ) as Act[ 'who' ] } );
			for ( const s of header.stretches ) {

				this.stretch.fill( stretches.length, at + s.start, at + s.start + s.count );
				stretches.push( { ...s, start: at + s.start } );
				rows.push( row - at - s.start );
				if ( s.fingers ) row += s.count;

			}
			this.fingers.set( fingers, row * FINGERS - fingers.length );
			this.way.set( ways, at );
			this.contact.set( contacts, at );
			this.leaving.set( leaving, at );
			for ( let f = 0; f < header.frames; f ++ ) for ( let k = 0; k < 3; k ++ ) {

				this.root[ ( at + f ) * 3 + k ] = columns[ f * COLUMNS + COUNT * 3 + 3 + k ] / PLACE;
				this.ground[ ( at + f ) * 3 + k ] = columns[ f * COLUMNS + COUNT * 3 + 6 + k ] / PLACE;

			}
			at += header.frames;

		}
		this.stretches = stretches;
		this.rows = Int32Array.from( rows );
		this.acts = acts;
		this.out = this.way.slice();
		for ( const { start, count } of stretches ) for ( let f = start + 1; f < start + count; f ++ ) if ( this.out[ f ] === BETWEEN ) this.out[ f ] = this.out[ f - 1 ];
		this.gripped();
		this.runs = this.ways.map( ( _, w ) => this.runsOf( w ) );
		this.shouldered();
		// by how far the captures get in a second, not by how they shift about
		const gone = this.runs.map( ( runs ) => {

			const far: number[] = [];
			for ( const r of runs ) for ( let f = r.start + this.fps; f < r.end; f ++ ) far.push( this.gone( f - this.fps, f ) );
			return Float64Array.from( far ).sort();

		} );
		// (an act is begun at its place, however far it takes a body)
		this.travels = gone.map( ( far, w ) => ! this.through[ w ] && far.reduce( ( a, b ) => a + b, 0 ) > TRAVELS * far.length );
		// (half of all the way is gone slower than that: who stands about between is not slow to walk)
		this.strolls = gone.map( ( far ) => {

			let left = far.reduce( ( a, b ) => a + b, 0 ) / 2;
			return far.find( ( by ) => ( left -= by ) <= 0 ) ?? 0;

		} );
		this.paces = gone.map( ( far ) => [ far[ Math.floor( far.length * MOSTLY ) ] ?? 0, far[ Math.floor( far.length * QUICKEST ) ] ?? 0 ] );
		this.enters = [];
		this.comes = [];
		this.stays = [];
		this.takes = [];
		this.lets = this.ways.map( () => [] );
		this.scale = new Float32Array( FEATURES );
		this.features = new Float32Array( n * FEATURES );

	}

	// the poses' numbers
	private async fill( raws: readonly Raw[] ): Promise<void> {

		let to = 0;
		for ( const { header, columns } of raws ) for ( let f = 0; f < header.frames; f ++, to ++ ) {

			const row = f * COLUMNS;
			for ( let k = 0; k < COUNT * 3; k ++ ) this.turns[ to * COUNT * 3 + k ] = columns[ row + k ];
			for ( let k = 0; k < 3; k ++ ) this.hips[ to * 3 + k ] = columns[ row + COUNT * 3 + k ];
			if ( to % ( PIECE * 4 ) === 0 ) await giveWay();

		}

	}

	private runsOf( way: number ): Run[] {

		const out: Run[] = [];
		for ( const s of this.stretches ) for ( let f = s.start; f < s.start + s.count; f ++ ) {

			if ( this.way[ f ] !== way ) continue;
			const start = f;
			while ( f < s.start + s.count && this.way[ f ] === way ) f ++;
			out.push( { start, end: f } );

		}
		return out;

	}

	/** The first frame that leads up to one, no earlier than `from`, its hands full, or empty, as they are there (`holds`). Who lies
	 * because an act left him so did not lie down: nobody who is to lie down falls for it. And who stands at it, or for a while before
	 * it, comes to it out of what he did last and nothing before that: nobody who is to stand lies down first, to get up again. */
	private leads( to: number, from: number, holds = this.contact[ to ] >> 2 > 0 ): number {

		const { way, fps } = this, own = way[ to ], stands = this.hips[ to * 3 + 1 ] / PLACE >= STOOD;
		// (`last`: what he did last before it, and `since` when)
		let f = to, stood = 0, last = own, since = to;
		while ( f > from && this.contact[ f - 1 ] >> 2 > 0 === holds && ! ( this.through[ way[ f - 1 ] ] && this.lies( f - 1 ) ) && ( to - f < LEAD * fps || stood < FROM_FEET * fps ) ) {

			const does = way[ f - 1 ];
			if ( does !== BETWEEN && does !== last ) {

				if ( last !== own && ( stands || stood >= FROM_FEET * fps ) ) break;
				last = does;

			}
			if ( this.hips[ -- f * 3 + 1 ] / PLACE >= STOOD ) stood ++;
			if ( does === last ) since = f;

		}
		return last === own ? f : since;

	}

	private gripped(): void {

		const { grip, lands, contact, frames } = this;
		for ( const foot of [ 0, 1 ] ) for ( let f = frames - 1, far = 255; f >= 0; f -- ) {

			// (one that is in the air as its stretch ends is on its way to there, as far as anyone knows)
			if ( f === frames - 1 || this.stretch[ f ] !== this.stretch[ f + 1 ] ) far = - 1;
			lands[ f * 2 + foot ] = far = contact[ f ] >> foot & 1 ? 0 : Math.min( far + 1, 255 );

		}
		for ( const hand of [ 0, 1 ] ) for ( const back of [ false, true ] ) for ( let i = 0, far = 255, s = - 1; i < frames; i ++ ) {

			const f = back ? frames - 1 - i : i;
			if ( this.stretch[ f ] !== s ) far = 255;
			s = this.stretch[ f ];
			far = contact[ f ] >> 2 + hand & 1 ? 0 : Math.min( far + 1, 255 );
			grip[ f * 2 + hand ] = Math.min( grip[ f * 2 + hand ], far );

		}

	}

	// What goes on the shoulder is up there where the captures have it so, and before the body as the hands take it or let
	// go of it: it goes from the one to the other as anything goes, at the least jerk, in all the time they take for that.
	// (How high their hands are does not say it: they get there sooner, and by a shorter way, than what is held.)
	private shouldered(): void {

		const { high, contact, runs, holds, stretch } = this, held = ( f: number, s: number ) => stretch[ f ] === s && contact[ f ] >> 2 > 0;
		holds.forEach( ( by, w ) => by === 'shoulder' && runs[ w ].forEach( ( { start, end } ) => {

			const s = stretch[ start ];
			let from = start, to = end;
			while ( from > 0 && held( from - 1, s ) ) from --;
			while ( to < this.frames && held( to, s ) ) to ++;
			for ( let f = from; f < to; f ++ ) {

				const t = f < start ? ( f - from ) / ( start - from ) : f < end ? 1 : ( to - 1 - f ) / ( to - end );
				high[ f ] = Math.max( high[ f ], t ** 3 * ( 10 - 15 * t + 6 * t * t ) );

			}

		} ) );

	}

	/** Whether the body lies in a frame. */
	private lies( frame: number ): boolean {

		return this.joints( frame )[ J.chest * 3 + 1 ] < LIES;

	}

	// where a frame's joints are (legs, from its root)
	private joints( frame: number ): Float32Array {

		const pose = this.pose( frame, false, newPose() ), places = new Float32Array( COUNT * 3 );
		places.set( pose.hips );
		chain( pose.turns, STANDARD, new Float32Array( COUNT * 4 ), places );
		return places;

	}

	/** How far the root gets between two frames of a stretch (legs). */
	private gone( a: number, b: number ): number {

		const { root } = this;
		return Math.hypot( root[ b * 3 ] - root[ a * 3 ], root[ b * 3 + 1 ] - root[ a * 3 + 1 ] );

	}

	// where the captures' bodies come to. `calm`: of each frame, 1 where the body stays at its place, 2
	// where it stays as it is, its hands too
	private arrive( calm: Uint8Array, palms: Float32Array ): void {

		const { runs, travels, rests, contact, stretches, fps } = this, H = 3, pose = newPose(), places = new Float32Array( COUNT * 3 ), turns = new Float32Array( COUNT * 4 );
		// `one`: the right hand leads; `load`: they come to a load, or let go of one
		const arrival = ( at: number, lead: number, end: number, stays: boolean, one: boolean, load = false ): Arrival => {

			let stood = at, sets = at - 1, past = at + 1;
			while ( stood > lead && this.hips[ stood * 3 + 1 ] / PLACE < STOOD ) stood --;
			let near = stood;
			while ( near > lead && this.gone( near - 1, stood ) < NEAR ) near --;
			const down = this.through[ this.way[ at ] ] && this.lies( end - 1 );
			if ( ! load ) return { lead, at, end, stood, near, sets, off: NOWHERE, still: stays, down, spot: [ 0, 0, 0, 0 ], legs: NOWHERE };
			const last = Math.min( this.last( at ), at + LEAD * fps ), full = contact[ at ] >> 2 > 0;
			while ( past <= last && contact[ past ] >> 2 > 0 === full ) past ++;
			const off = Float32Array.from( { length: past - lead }, ( _, i ) => {

				let sum = 0;
				for ( let k = one ? 3 : 0; k < 6; k ++ ) sum += ( palms[ ( lead + i ) * 6 + k ] - palms[ at * 6 + k ] ) ** 2;
				return Math.sqrt( one ? sum : sum / 2 );

			} ), then = at - lead;
			for ( let i = then - 1; i >= 0; i -- ) off[ i ] = Math.max( off[ i ], off[ i + 1 ] );
			for ( let i = then + 1; i < off.length; i ++ ) off[ i ] = Math.max( off[ i ], off[ i - 1 ] );
			while ( sets > lead && off[ sets - lead ] < off[ 0 ] * SETS ) sets --;
			// the load lies between the palms, along them
			const own = { lead, at, end, stood, near, sets, off, still: stays, down };
			const p = palms.subarray( at * 6, at * 6 + 6 ), x = ( p[ 0 ] + p[ 3 ] ) / 2, z = ( p[ 2 ] + p[ 5 ] ) / 2;
			this.pose( at, false, pose );
			places.set( pose.hips );
			chain( pose.turns, STANDARD, turns, places );
			const legs = legsOf( places, new Float32Array( 18 ) );
			if ( one ) {

				// (what the right hand touches is under its palm, and lies along its thumb)
				turn( _v, 0, turns, J.rightHand * 4, [ 0, 0, 1 ], 0 );
				const lies = Math.atan2( _v[ 0 ], _v[ 2 ] );
				turn( _v, 0, turns, J.rightHand * 4, [ 0, - 1, 0 ], 0 );
				return { ...own, spot: [ p[ 3 ] + _v[ 0 ] * UNDER, p[ 5 ] + _v[ 2 ] * UNDER, lies, p[ 4 ] ], legs };

			}
			return { ...own, spot: [ x, z, across( p ), ( p[ 1 ] + p[ 4 ] ) / 2 ], legs };

		};
		runs.forEach( ( own, w ) => {

			const enters: Arrival[] = [], stands: Arrival[] = [], takes: Arrival[] = [];
			own.forEach( ( r, i ) => {

				// (what leads up to it begins no earlier than the way was last left)
				const first = stretches[ this.stretch[ r.start ] ].start, left = Math.max( first, i ? own[ i - 1 ].end : 0 );
				// (it is at rest from when it has settled: its shifting about before that is on the way there)
				const at = rests[ w ] ? longest( calm, r ) : r;
				enters.push( arrival( at.start, this.leads( at.start, left ), at.end, rests[ w ], this.handed[ w ] ) );
				for ( let f = r.start + H; travels[ w ] && f < r.end - H; f ++ ) {

					const start = f;
					while ( f < r.end - H && calm[ f ] === 2 ) f ++;
					if ( f - start >= STAND * fps ) stands.push( arrival( start, this.leads( start, Math.max( first, stands.length ? stands[ stands.length - 1 ].at + 1 : 0 ) ), f, true, this.handed[ w ] ) );

				}
				// a load is taken up on the way to the first run that holds it, and let go of after
				// the last
				if ( ! this.holds[ w ] ) return;
				if ( this.holds[ w ] === 'hand' ) {

					// (the same going down does for both)
					takes.push( arrival( r.start, this.leads( r.start, left ), r.end, false, true, true ) );
					( this.lets[ w ] as Arrival[] ).push( takes[ takes.length - 1 ] );
					return;

				}
				let f = r.start;
				while ( f > first && contact[ f - 1 ] >> 2 ) f --;
				if ( f > first && takes[ takes.length - 1 ]?.at !== f ) takes.push( arrival( f, this.leads( f, first, false ), r.end, false, false, true ) );
				const last = this.last( r.start ), lets = this.lets[ w ] as Arrival[];
				for ( f = r.end; f <= last && contact[ f ] >> 2; ) f ++;
				let end = f;
				while ( end <= last && ! ( contact[ end ] >> 2 ) ) end ++;
				if ( f <= last && lets[ lets.length - 1 ]?.at !== f ) lets.push( arrival( f, this.leads( f, first, true ), end, false, false, true ) );

			} );
			( this.enters as Arrival[][] ).push( enters );
			( this.comes as Arrival[][] ).push( travels[ w ] ? stands : enters );
			// (who is struck down lies as he came down: in his capture's last pose, and as long before it as no part of him was away from there,
			// where it goes on until he is still)
			for ( const { at, end, down } of enters ) if ( down ) {

				const last = this.joints( end - 1 );
				let f = end - 1;
				while ( f > at && this.joints( f - 1 ).every( ( x, i ) => Math.abs( x - last[ i ] ) < SETTLED ) ) f --;
				// (he is as good as there as soon as he may pass to anything else)
				if ( end - f >= COMES_TO_REST * fps ) ( this.stays as Arrival[] ).push( arrival( f, Math.max( Math.min( f, end - ENDS - 2 ), at ), end, true, false ) );

			}
			if ( rests[ w ] ) ( this.stays as Arrival[] ).push( ...enters.filter( ( a ) => this.lies( a.at ) ).map( ( a ) => ( { ...a, lead: a.at, stood: a.at, near: a.at } ) ) );
			( this.takes as Arrival[][] ).push( takes );

		} );
		// (what no capture shows taken up so, or put down, is so as what is held alike)
		for ( const all of [ this.takes, this.lets ] as Arrival[][][] ) {

			const own = [ ...all ];
			this.holds.forEach( ( held, w ) => {

				if ( held && ! own[ w ].length ) all[ w ] = own.flatMap( ( a, v ) => this.holds[ v ] === held ? a : [] );

			} );

		}

	}

	// how those hold themselves who carry something so, on their way with it: their mean
	private borne(): ( Bearing | null )[] {

		const { ways, runs, holds, travels, handed, contact, high, fps } = this, pose = newPose(), half = fps >> 1;
		const mean = ( w: number, joints: readonly number[], full: boolean, sides: readonly boolean[] ): Float64Array[] => {

			const sums = joints.map( () => new Float64Array( 4 ) );
			for ( const r of runs[ w ] ) for ( let f = r.start; f < r.end; f += SOME ) {

				if ( contact[ f ] >> 2 > 0 !== full || holds[ w ] === 'shoulder' && high[ f ] < UP || this.gone( Math.max( f - half, r.start ), Math.min( f + half, r.end - 1 ) ) < GOES ) continue;
				for ( const mirrored of sides ) {

					this.pose( f, mirrored, pose );
					joints.forEach( ( j, i ) => {

						for ( let k = 0; k < 4; k ++ ) sums[ i ][ k ] += pose.turns[ j * 4 + k ];

					} );

				}

			}
			for ( const sum of sums ) normalize( sum, 0 );
			return sums;

		};
		const long = ( w: number ) => holds[ w ] || ! travels[ w ] ? 0 : runs[ w ].reduce( ( n, r ) => n + r.end - r.start, 0 ), walks = ways.map( ( _, w ) => w ).reduce( ( a, b ) => long( b ) > long( a ) ? b : a );
		const own = mean( walks, BACK, false, [ false, true ] );
		return ways.map( ( _, w ) => {

			if ( ! travels[ w ] || holds[ w ] !== 'hands' && holds[ w ] !== 'shoulder' ) return null;
			const sides = handed[ w ] ? [ false ] : [ false, true ], joints = ( handed[ w ] ? [ J.rightShoulder ] : [ J.leftShoulder, J.rightShoulder ] ).flatMap( ( j ) => ARM.map( ( k ) => j + k ) );
			const arms = mean( w, joints, true, sides ), back = mean( w, BACK, true, sides );
			back.forEach( ( turn, i ) => {

				_w.set( [ - own[ i ][ 0 ], - own[ i ][ 1 ], - own[ i ][ 2 ], own[ i ][ 3 ] ] );
				mul( turn, 0, turn, 0, _w, 0 );

			} );
			return { arms: joints.map( ( joint, i ) => ( { joint, turn: arms[ i ] } ) ), back: BACK.map( ( joint, i ) => ( { joint, turn: back[ i ] } ) ) };

		} );

	}

	/** How far up on the shoulder what it holds is at a moment between two frames. */
	highAt( at: number ): number {

		const f = Math.floor( at ), { high } = this;
		return high[ f ] + ( high[ Math.min( f + 1, this.last( f ) ) ] - high[ f ] ) * ( at - f );

	}

	/** How much of their way to where they touch something, or of that back from there, the captured hands have between them and where they
	 * set out from, or go to, at a moment: 1 as they are there. Their body's own way over the ground is none of it. */
	nearAt( { lead, at, off }: Arrival, moment: number ): number {

		const end = off.length - 1, f = Math.min( Math.max( moment - lead, 0 ), end ), n = Math.floor( f ), far = off[ n ] + ( off[ Math.min( n + 1, end ) ] - off[ n ] ) * ( f - n );
		return Math.max( 1 - far / Math.max( off[ moment < at ? 0 : end ] * SETS, 1e-6 ), 0 );

	}

	/** Whether a foot (0 the left one) stands all the way from one moment to another. */
	stands( from: number, to: number, foot: number ): boolean {

		for ( let f = Math.floor( Math.min( from, to ) ); f <= Math.max( from, to ); f ++ ) if ( ! ( this.contact[ f ] >> foot & 1 ) ) return false;
		return true;

	}

	/** The last frame of a frame's stretch. */
	last( frame: number ): number {

		const s = this.stretches[ this.stretch[ frame ] ];
		return s.start + s.count - 1;

	}

	/** The pose at a frame. `mirrored`: its mirror image. */
	pose( frame: number, mirrored: boolean, out: Pose ): Pose {

		const t = frame * COUNT * 3, flip = mirrored ? - 1 : 1;
		for ( let j = 0; j < COUNT; j ++ ) {

			const from = t + ( mirrored ? MIRROR[ j ] : j ) * 3, to = j * 4;
			const x = this.turns[ from ] / TURN, y = this.turns[ from + 1 ] / TURN, z = this.turns[ from + 2 ] / TURN;
			out.turns[ to ] = x;
			out.turns[ to + 1 ] = y * flip;
			out.turns[ to + 2 ] = z * flip;
			out.turns[ to + 3 ] = Math.sqrt( Math.max( 1 - x * x - y * y - z * z, 0 ) );

		}
		for ( let k = 0; k < 3; k ++ ) out.hips[ k ] = this.hips[ frame * 3 + k ] / PLACE;
		out.hips[ 0 ] *= flip;
		_w.set( [ 1, 0, 0, 0 ] );
		_at.fill( frame );
		this.hands( mirrored, out );
		return out;

	}

	// The shapes of the hands at the moment that `about` was asked for. (They are the same numbers for either hand.)
	private hands( mirrored: boolean, out: Pose ): void {

		const { fingers } = this, s = this.stretch[ _at[ 0 ] ], had = this.stretches[ s ].fingers ?? 0;
		out.fingered = mirrored ? ( had & 1 ) << 1 | had >> 1 : had;
		if ( ! had ) return;
		for ( let k = 0; k < FINGERS; k ++ ) {

			const from = mirrored ? ( k + SHAPE ) % FINGERS : k;
			let sum = 0;
			for ( let i = 0; i < 4; i ++ ) if ( _w[ i ] ) sum += fingers[ ( _at[ i ] + this.rows[ s ] ) * FINGERS + from ] * _w[ i ];
			out.fingers[ k ] = sum / FINGER;

		}

	}

	/** The pose at a moment between two frames: on the smooth curve through the four about it
	 * (Catmull-Rom), as straight lines from frame to frame would change speed at each. */
	sample( at: number, mirrored: boolean, out: Pose ): Pose {

		const f = Math.floor( at );
		if ( at - f < 1e-4 || f >= this.last( f ) ) return this.pose( f, mirrored, out );
		this.about( f, at - f );
		const { turns, hips } = this, flip = mirrored ? - 1 : 1;
		for ( let j = 0; j < COUNT; j ++ ) {

			const from = ( mirrored ? MIRROR[ j ] : j ) * 3, to = j * 4;
			let X = 0, Y = 0, Z = 0, W = 0, x0 = 0, y0 = 0, z0 = 0, w0 = 0;
			for ( let i = 0; i < 4; i ++ ) {

				const o = _at[ i ] * COUNT * 3 + from, x = turns[ o ] / TURN, y = turns[ o + 1 ] / TURN, z = turns[ o + 2 ] / TURN, w = Math.sqrt( Math.max( 1 - x * x - y * y - z * z, 0 ) );
				// (a turn and its opposite are the same: each on the side of the first)
				if ( i === 0 ) [ x0, y0, z0, w0 ] = [ x, y, z, w ];
				const k = x0 * x + y0 * y + z0 * z + w0 * w < 0 ? - _w[ i ] : _w[ i ];
				X += x * k;
				Y += y * k;
				Z += z * k;
				W += w * k;

			}
			const n = Math.sqrt( X * X + Y * Y + Z * Z + W * W ) || 1;
			out.turns[ to ] = X / n;
			out.turns[ to + 1 ] = Y / n * flip;
			out.turns[ to + 2 ] = Z / n * flip;
			out.turns[ to + 3 ] = W / n;

		}
		for ( let k = 0; k < 3; k ++ ) out.hips[ k ] = ( hips[ _at[ 0 ] * 3 + k ] * _w[ 0 ] + hips[ _at[ 1 ] * 3 + k ] * _w[ 1 ] + hips[ _at[ 2 ] * 3 + k ] * _w[ 2 ] + hips[ _at[ 3 ] * 3 + k ] * _w[ 3 ] ) / PLACE;
		out.hips[ 0 ] *= flip;
		this.hands( mirrored, out );
		return out;

	}

	/** The root at a moment between two frames of a stretch, on the same curve: x, z and the way it
	 * faces. */
	rootAt( at: number, mirrored: boolean, out: Float32Array | Float64Array ): void {

		const f = Math.floor( at ), { root } = this;
		this.about( f, at - f );
		for ( let k = 0; k < 3; k ++ ) out[ k ] = root[ _at[ 0 ] * 3 + k ] * _w[ 0 ] + root[ _at[ 1 ] * 3 + k ] * _w[ 1 ] + root[ _at[ 2 ] * 3 + k ] * _w[ 2 ] + root[ _at[ 3 ] * 3 + k ] * _w[ 3 ];
		if ( mirrored ) {

			out[ 0 ] *= - 1;
			out[ 2 ] *= - 1;

		}

	}

	/** Where the ball of a foot (0 the left one) is from the root at a moment between two frames (`balls`). */
	ballAt( at: number, mirrored: boolean, side: number, out: Floats ): void {

		const f = Math.floor( at ), o = ( mirrored ? 1 - side : side ) * 3, { balls } = this;
		this.about( f, at - f );
		for ( let k = 0; k < 3; k ++ ) out[ k ] = balls[ _at[ 0 ] * 6 + o + k ] * _w[ 0 ] + balls[ _at[ 1 ] * 6 + o + k ] * _w[ 1 ] + balls[ _at[ 2 ] * 6 + o + k ] * _w[ 2 ] + balls[ _at[ 3 ] * 6 + o + k ] * _w[ 3 ];
		if ( mirrored ) out[ 0 ] *= - 1;

	}

	/** How far it has gone over the ground at such a moment (`trod`). */
	trodAt( at: number, mirrored: boolean, side: number ): number {

		const { trod } = this, f = Math.floor( at ), i = mirrored ? 1 - side : side, a = trod[ f * 2 + i ];
		return a + ( trod[ Math.min( f + 1, this.last( f ) ) * 2 + i ] - a ) * ( at - f );

	}

	/** How far the root goes between two moments of a stretch, seen from the first: x, z (legs) and the way it turns. */
	between( a: number, b: number, mirrored: boolean, out: Float64Array ): void {

		this.rootAt( a, mirrored, _root );
		this.rootAt( b, mirrored, out );
		const c = Math.cos( _root[ 2 ] ), s = Math.sin( _root[ 2 ] ), x = out[ 0 ] - _root[ 0 ], z = out[ 1 ] - _root[ 1 ];
		out[ 0 ] = x * c - z * s;
		out[ 1 ] = x * s + z * c;
		out[ 2 ] -= _root[ 2 ];

	}

	// the four frames about a moment, the nearest before it first, and what each counts for
	private about( f: number, t: number ): void {

		const first = this.stretches[ this.stretch[ f ] ].start, last = this.last( f ), t2 = t * t, t3 = t2 * t;
		_at[ 0 ] = f;
		_at[ 1 ] = Math.min( f + 1, last );
		_at[ 2 ] = Math.max( f - 1, first );
		_at[ 3 ] = Math.min( f + 2, last );
		_w[ 0 ] = 1.5 * t3 - 2.5 * t2 + 1;
		_w[ 1 ] = - 1.5 * t3 + 2 * t2 + 0.5 * t;
		_w[ 2 ] = - 0.5 * t3 + t2 - 0.5 * t;
		_w[ 3 ] = 0.5 * t3 - 0.5 * t2;
		// (before its first frame and after its last a stretch goes on as it goes there: it would set off and end at half its speed)
		if ( f === first ) {

			_w[ 0 ] += 2 * _w[ 2 ];
			_w[ 1 ] -= _w[ 2 ];
			_w[ 2 ] = 0;

		}
		if ( f + 1 >= last ) {

			_w[ 1 ] += 2 * _w[ 3 ];
			_w[ 0 ] -= _w[ 3 ];
			_w[ 3 ] = 0;

		}

	}

	private async measure(): Promise<void> {

		const n = this.frames, out = this.features;
		const pose = newPose(), turns = new Float32Array( COUNT * 4 ), places = new Float32Array( COUNT * 3 );
		const tips = [ J.leftFoot, J.rightFoot, J.leftHand, J.rightHand, J.head, J.leftLowerArm, J.rightLowerArm, J.hips ], [ head, hips ] = [ J.head, J.hips ].map( ( j ) => tips.indexOf( j ) );
		const eyes = new Float32Array( n * 3 ), seen = new Float32Array( n * tips.length * 3 ), W = tips.length * 3, palms = new Float32Array( n * 6 );
		for ( let f = 0; f < n; f ++ ) {

			if ( f % PIECE === 0 ) await giveWay();
			this.pose( f, false, pose );
			places.set( pose.hips );
			chain( pose.turns, STANDARD, turns, places );
			tips.forEach( ( j, i ) => {

				for ( let k = 0; k < 3; k ++ ) seen[ f * W + i * 3 + k ] = places[ j * 3 + k ];

			} );
			for ( const [ i, j ] of [ J.leftFoot, J.rightFoot ].entries() ) {

				this.balls.set( [ places[ j * 3 + 3 ], places[ j * 3 + 1 ], places[ j * 3 + 5 ] ], f * 6 + i * 3 );
				if ( ! f || this.stretch[ f ] !== this.stretch[ f - 1 ] ) continue;
				const [ x, z ] = [ f - 1, f ].map( ( g ) => {

					const a = this.root[ g * 3 + 2 ], bx = this.balls[ g * 6 + i * 3 ], bz = this.balls[ g * 6 + i * 3 + 2 ];
					return [ this.root[ g * 3 ] + bx * Math.cos( a ) + bz * Math.sin( a ), this.root[ g * 3 + 1 ] + bz * Math.cos( a ) - bx * Math.sin( a ) ];

				} ).reduce( ( a, b ) => [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ] );
				this.trod[ f * 2 + i ] = this.trod[ f * 2 - 2 + i ] + Math.hypot( x, z );

			}
			gazeOf( turns, places, eyes, f * 3 );
			palmsOf( turns, places, palms, f * 6 );

		}
		const calm = new Uint8Array( n );
		for ( const s of this.stretches ) for ( let f = s.start; f < s.start + s.count; f ++ ) {

			if ( f % ( PIECE * 2 ) === 0 ) await giveWay();
			const o = f * FEATURES, last = s.start + s.count - 1, r = f * 3, c = Math.cos( this.root[ r + 2 ] ), sn = Math.sin( this.root[ r + 2 ] );
			AHEAD.forEach( ( t, i ) => {

				// (past the capture's end it goes on as it did in its last moments, round the same bend)
				const to = f + Math.round( t * this.fps ), g = Math.min( to, last ), G = g * 3, past = to - g, e = Math.max( last - ENDS, s.start ) * 3, n = Math.max( last - e / 3, 1 ), bend = ( this.root[ last * 3 + 2 ] - this.root[ e + 2 ] ) / n;
				let x = this.root[ G ] - this.root[ r ], z = this.root[ G + 1 ] - this.root[ r + 1 ], a = this.root[ G + 2 ] - this.root[ r + 2 ];
				out[ o + FROM.rise + i ] = this.ground[ G ] - this.ground[ r ];
				const ex = ( this.root[ last * 3 ] - this.root[ e ] ) / n, ez = ( this.root[ last * 3 + 1 ] - this.root[ e + 1 ] ) / n;
				for ( let k = 1; k <= past; k ++ ) {

					const b = bend * ( k + n / 2 ), C = Math.cos( b ), S = Math.sin( b );
					x += ex * C + ez * S;
					z += ez * C - ex * S;

				}
				a += bend * past;
				out[ o + FROM.path + i * 2 ] = x * c - z * sn;
				out[ o + FROM.path + i * 2 + 1 ] = x * sn + z * c;
				out[ o + FROM.facing + i * 2 ] = Math.sin( a );
				out[ o + FROM.facing + i * 2 + 1 ] = Math.cos( a );

			} );
			for ( let k = 0; k < hips * 3; k ++ ) out[ o + FROM.feet + k ] = seen[ f * W + k ];
			for ( let k = 0; k < 3; k ++ ) out[ o + FROM.gaze + k ] = eyes[ r + k ];
			// speeds as the ground sees them: the root's own is part of each
			const g0 = Math.max( f - 1, s.start ), g1 = Math.min( f + 1, last ), per = this.fps / Math.max( g1 - g0, 1 );
			const vx = ( this.root[ g1 * 3 ] - this.root[ g0 * 3 ] ) * per, vz = ( this.root[ g1 * 3 + 1 ] - this.root[ g0 * 3 + 1 ] ) * per, va = ( this.root[ g1 * 3 + 2 ] - this.root[ g0 * 3 + 2 ] ) * per;
			const forward = vx * sn + vz * c, side = vx * c - vz * sn;
			const speed = ( to: number, i: number ) => {

				for ( let k = 0; k < 3; k ++ ) out[ o + to + k ] = ( seen[ g1 * W + i * 3 + k ] - seen[ g0 * W + i * 3 + k ] ) * per;
				out[ o + to ] += side + va * seen[ f * W + i * 3 + 2 ];
				out[ o + to + 2 ] += forward - va * seen[ f * W + i * 3 ];

			};
			speed( FROM.feetSpeed, 0 );
			speed( FROM.feetSpeed + 3, 1 );
			speed( FROM.handsSpeed, 2 );
			speed( FROM.handsSpeed + 3, 3 );
			speed( FROM.hipsSpeed, hips );
			// how much it moves: its hips and its head together, and its turning
			const step = ( i: number ) => Math.hypot( seen[ f * W + i * 3 ] - seen[ g0 * W + i * 3 ] + ( side + va * seen[ f * W + i * 3 + 2 ] ) / this.fps, seen[ f * W + i * 3 + 1 ] - seen[ g0 * W + i * 3 + 1 ], seen[ f * W + i * 3 + 2 ] - seen[ g0 * W + i * 3 + 2 ] + ( forward - va * seen[ f * W + i * 3 ] ) / this.fps );
			if ( f > s.start ) this.moved[ f ] = this.moved[ f - 1 ] + ( step( head ) + step( hips ) ) / 2 + Math.abs( va ) / this.fps * TURNING;
			// it stays where it is, and so do its hands and its head
			const swift = ( to: number ) => Math.hypot( out[ o + to ], out[ o + to + 1 ], out[ o + to + 2 ] );
			const stays = Math.hypot( vx, vz ) < STILL && Math.abs( va ) < STILL * 3, down = ( this.contact[ f ] & 3 ) === 3 || seen[ f * W + hips * 3 + 1 ] < 0.6;
			calm[ f ] = ! stays ? 0 : down && Math.max( swift( FROM.handsSpeed ), swift( FROM.handsSpeed + 3 ) ) < IDLE ? 2 : 1;

		}
		this.arrive( calm, palms );
		this.bearings = this.borne();
		for ( const [ name, size, unit ] of GROUPS ) this.scale.fill( 1 / unit, FROM[ name ], FROM[ name ] + size );
		await giveWay();
		for ( let i = 0; i < out.length; i ++ ) out[ i ] *= this.scale[ i % FEATURES ];

	}

	/** A query's or a frame's features as its mirror image has them. */
	static mirror( from: ArrayLike<number>, o: number, to: Float32Array ): void {

		for ( let i = 0; i < AHEAD.length; i ++ ) {

			to[ FROM.path + i * 2 ] = - from[ o + FROM.path + i * 2 ];
			to[ FROM.path + i * 2 + 1 ] = from[ o + FROM.path + i * 2 + 1 ];
			to[ FROM.facing + i * 2 ] = - from[ o + FROM.facing + i * 2 ];
			to[ FROM.facing + i * 2 + 1 ] = from[ o + FROM.facing + i * 2 + 1 ];

		}
		for ( const pair of [ FROM.feet, FROM.hands, FROM.elbows, FROM.feetSpeed, FROM.handsSpeed ] ) for ( let k = 0; k < 6; k ++ ) to[ pair + k ] = from[ o + pair + ( k + 3 ) % 6 ] * ( k % 3 === 0 ? - 1 : 1 );
		for ( let k = 0; k < AHEAD.length; k ++ ) to[ FROM.rise + k ] = from[ o + FROM.rise + k ];
		for ( const one of [ FROM.head, FROM.gaze, FROM.hipsSpeed ] ) for ( let k = 0; k < 3; k ++ ) to[ one + k ] = from[ o + one + k ] * ( k === 0 ? - 1 : 1 );

	}

}

/** Where the legs of a body whose joints are placed so are, from the knee down: of each its knee, its ankle and the ball of
 * its foot, x, y, z. */
export function legsOf( places: ArrayLike<number>, out: Floats ): Floats {

	LEGS.forEach( ( [ knee, ankle, toes ], i ) => {

		for ( let k = 0; k < 3; k ++ ) {

			const from = places[ ankle + k ];
			out[ i * 9 + k ] = places[ knee + k ];
			out[ i * 9 + 3 + k ] = from;
			out[ i * 9 + 6 + k ] = from + ( places[ toes + k ] - from ) * BALL;

		}

	} );
	return out;

}

/** How far the legs get past a line on the ground, across it, `way` (rad), that a load of such a height (`high`) is to be laid
 * along, its middle at the point given: of them what is beside it, and no higher than it is. Both hands lay it ahead of both
 * feet, however long it is, but a knee may be beside it. */
export function past( legs: ArrayLike<number>, x: number, z: number, way: number, { long, high, both }: Pick<Lay, 'long' | 'high' | 'both'> ): number {

	const s = Math.sin( way ), c = Math.cos( way );
	let most = - Infinity;
	for ( let leg = 0; leg < 18; leg += 9 ) for ( let i = 0; i < 2; i ++ ) {

		// (along each part of it: how far aside it is, how far it gets, and how much higher than the load it is)
		const o = leg + i * 3, x0 = legs[ o ] - x, z0 = legs[ o + 2 ] - z, x1 = legs[ o + 3 ] - x, z1 = legs[ o + 5 ] - z;
		const a = x0 * c - z0 * s, aside = x1 * c - z1 * s - a, p = x0 * s + z0 * c + THICK[ i ], on = x1 * s + z1 * c + THICK[ i + 1 ] - p, h = legs[ o + 1 ] - THICK[ i ] - high, up = legs[ o + 4 ] - THICK[ i + 1 ] - high - h;
		const beside = i && both ? Infinity : long + THICK[ i + 1 ], u = ( - beside - a ) / ( aside || 1e-9 ), v = ( beside - a ) / ( aside || 1e-9 ), from = Math.max( Math.min( u, v ), 0 ), to = Math.min( Math.max( u, v ), 1 );
		if ( from > to ) continue;
		const even = Math.min( Math.max( - h / ( up || 1e-9 ), from ), to );
		for ( const at of [ from, even, to ] ) most = Math.max( most, p + on * at - Math.max( h + up * at, 0 ) * HIGHER );

	}
	return most;

}

/** Where the middle of a load lies clear of the legs of the body that would have it at a place, turned so (rad): as much
 * further off them as it must be, ahead of both hands, or to the side of its length that is the nearer for what one hand has
 * hold of. `out`: x, z. `side`: the one it is to go to (0: whichever is nearer); returns that, 0 where nothing is in its way. */
export function clearOf( legs: ArrayLike<number>, x: number, z: number, turned: number, lay: Lay, out: Floats, side = 0 ): number {

	let more = lay.both || side ? past( legs, x, z, turned + side * Math.PI / 2, lay ) + lay.deep : Infinity;
	if ( more === Infinity ) for ( const s of ASIDE ) {

		const far = past( legs, x, z, turned + s * Math.PI / 2, lay ) + lay.deep;
		if ( far >= more ) continue;
		more = far;
		side = s;

	}
	more = Math.max( more, 0 );
	const way = turned + side * Math.PI / 2;
	out[ 0 ] = x + Math.sin( way ) * more;
	out[ 1 ] = z + Math.cos( way ) * more;
	return more ? side : 0;

}
const ASIDE = [ - 1, 1 ] as const;

/** Where the middle of a load comes to lie as a body takes it up or puts it down so, from the body: x, z (legs), rad.
 * Where the captured hands have it, clear of the legs. */
export function spotOf( { spot, legs }: Arrival, lay: Lay, out: Floats ): Floats {

	clearOf( legs, spot[ 0 ], spot[ 1 ], spot[ 2 ], lay, out );
	out[ 2 ] = spot[ 2 ];
	return out;

}

/** how far apart along a thing the hands that hold it are at the least (legs) */
const SPACED = 0.11;
/** How far apart along a thing the hands that hold it are, that would be so far (less than 0: past each other): each stays on
 * its own side of the other. */
export function spaced( far: number ): number {

	const near = SPACED - far;
	return near < - SPACED ? far : near > SPACED ? SPACED : far + ( near + SPACED ) ** 2 / SPACED / 4;

}

/** Which way what both palms hold between them faces (rad, 0 as the body does). However near each other the captured ones
 * come, or past each other, as they do when they have it by one end, it does not turn round for that. */
export const across = ( palms: ArrayLike<number> ): number => Math.atan2( palms[ 5 ] - palms[ 2 ], spaced( palms[ 0 ] - palms[ 3 ] ) );

/** Where the palms are, the left and the right, of a body whose joints turn and are placed so; `palm`: where its own is. */
export function palmsOf( turns: ArrayLike<number>, places: ArrayLike<number>, out: Floats, o: number, palm: Tool = PALM ): void {

	for ( const [ i, j ] of [ J.leftHand, J.rightHand ].entries() ) {

		_v[ 0 ] = i ? - palm[ 0 ] : palm[ 0 ];
		_v[ 1 ] = palm[ 1 ];
		_v[ 2 ] = palm[ 2 ];
		turn( out, o + i * 3, turns, j * 4, _v, 0 );
		for ( let k = 0; k < 3; k ++ ) out[ o + i * 3 + k ] += places[ j * 3 + k ];

	}

}

async function inflate( bytes: ArrayBuffer ): Promise<Uint8Array> {

	return new Uint8Array( await new Response( new Blob( [ bytes ] ).stream().pipeThrough( new DecompressionStream( 'deflate-raw' ) ) ).arrayBuffer() );

}

/** A library of the files a body moves by, as they were fetched. */
export async function readLibrary( files: readonly ArrayBuffer[] ): Promise<Library> {

	return Library.of( await Promise.all( files.map( async ( f ) => decode( await inflate( f ) ) ) ) );

}

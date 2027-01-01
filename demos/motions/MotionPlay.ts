// What the motion preview's figure does, moment by moment: it stands, goes in the way shown, or goes to a place
// and does there what is shown, and goes off and stands.
//
// The figure is asked as a game asks it (packages/motion Performer.ts), by a script of a few lines, and to walk as fast
// as the mean person of its age goes with what they carry. A way that goes with travelling is shown over a
// long way with corners to both sides, at the pace its captures have: nobody runs as slowly as they walk. One made on the
// spot is made at a place a few steps off, so its taking up and its leaving show too. One that holds something in both
// hands, or on a shoulder, is shown with a box or a log, taken up at the start and put down at the end. Any thing of the
// general set (things.ts) may be chosen instead: the figure takes it up, does with it what a hand that holds something
// may do on the spot, and carries it off, each held as its shape and weight say. It is stepped at a fixed step from its
// start, so the pose at a time is the same whatever showed before it. And any way may be done over its hips alone
// while its legs walk on, from the middle of a step to the middle of another; an act is done again a little after it is over.
//
// The preview draws it (MotionPlayer.ts), and tools/motion/verify-moves.mjs reads the same plays for what no
// person's body does.
import { usualWalk, type Sex } from '../../packages/figure/data.ts';
import { holdOf, singly, type MotionChoice, type Load, type Performer, type BodyPlace, type ShapeName } from '../../packages/motion/index.ts';
import { THINGS, type ThingName } from './things.ts';

/** the figures step at the display's rate (s) */
export const STEP = 1 / 60;
/** seconds standing first, and last; those in which a load is taken up first, and put down last; and those more that one takes to get up
 * from where he fell */
const LEAD = 1, TAIL = 2, TAKES = 4, LETS = 5, RISES = 5;
/** seconds it walks before it does something over its hips, after that is over before it does it again, and before it stands when it is last asked to */
const BEFORE = 1.5, AGAIN = 1, UNTIL = 3;
/** an ordinary adult's walk (m/s) */
export const WALK = 1.3;

/** Corners to go round (m at that walk), and how long that is. */
interface Way { by: readonly ( readonly [ number, number ] )[]; long: number }
const wayBy = ( ...by: [ number, number ][] ): Way => ( { by, long: by.slice( 1 ).reduce( ( far, [ x, z ], i ) => far + Math.hypot( x - by[ i ][ 0 ], z - by[ i ][ 1 ] ), 0 ) } );
/** to where it stops first, or does what is shown; from there off, and off with what goes with travelling */
const THERE = wayBy( [ 0, 0 ], [ 0, 2.5 ] ), OFF = wayBy( [ 0, 2.5 ], [ 0, 5.5 ], [ 3, 5.5 ] ), AROUND = wayBy( [ 0, 2.5 ], [ 0, 7.5 ], [ 4, 7.5 ], [ 7, 4.5 ], [ 12, 4.5 ] );

const START: BodyPlace = { x: 0, z: 0, turn: 0 };

/** what a way that holds something is shown with, by what holds it (packages/motion Library.ts `Holder`) */
const CARRIED: Readonly<Partial<Record<string, ThingName>>> = { hands: 'box', shoulder: 'log' };

/** What is to be shown. */
export interface Showing {
	/** the way it moves in */
	way: string;
	/** what it is to hold (null: what the way is shown with, if it holds anything) */
	holds: ThingName | null;
	/** m/s, of a grown one with its hands empty: a child, an old one and one with a load on it go slower. In
	 * another way it goes as its captures do */
	walkSpeed: number;
	/** whether it walks on as it moves so, over its hips alone (packages/motion Above.ts) */
	walking: boolean;
	/** the shapes its left hand and its right have while they are empty (null: the captured one's) */
	shapes: readonly [ ShapeName | null, ShapeName | null ];
	/** seconds it moves as asked at the place */
	stays: number;
	/** which body it is, from 1: each goes through a way's captures in its own order (Performer.ts `put`) */
	body: number;
	/** and whose */
	sex: Sex;
	years: number;
	/** how high what it goes on is at a point (m) */
	ground: ( x: number, z: number ) => number;
}

export const SHOWN: Readonly<Showing> = { way: 'free', holds: null, walking: false, shapes: [ null, null ], walkSpeed: WALK, stays: 10, body: 1, sex: 'male', years: 30, ground: () => 0 };

/** The ways of moving a library has captures of. */
export const waysOf = ( { library: { ways, runs } }: MotionChoice ): string[] => ways.filter( ( _, i ) => runs[ i ].length > 0 );

/** The library a way is shown by: its sex's own, or the further one, of the ways seldom asked for (packages/figure/Motions.ts). */
export const shownBy = ( way: string, own: MotionChoice, further: MotionChoice ): MotionChoice => waysOf( own ).includes( way ) ? own : further;

/** Whether a way is an act that leaves a body lying. */
export const fells = ( { ways, enters }: MotionChoice[ 'library' ], way: string ): boolean => enters[ ways.indexOf( way ) ].some( ( { down } ) => down );

/** The point `far` along a way whose corners are `wide` times as far apart. */
function along( { by }: Way, far: number, wide: number, out: Float64Array | number[] ): void {

	let left = Math.max( far, 0 ), [ x, z ] = by[ 0 ];
	for ( const [ a, b ] of by.slice( 1 ) ) {

		const d = Math.hypot( a - x, b - z ) * wide, k = Math.min( left / d, 1 );
		x += ( a - x ) * k;
		z += ( b - z ) * k;
		left -= d * k;
		if ( k < 1 ) break;

	}
	out[ 0 ] = x * wide;
	out[ 1 ] = z * wide;

}

export class MotionPlay {

	readonly performer: Performer;
	/** what it takes up, and puts down at the end */
	readonly load: Load | null;
	/** how long it is (s) */
	readonly length: number;
	/** how many steps it has gone (0: it has not begun) */
	steps = 0;
	private readonly showing: Readonly<Showing>;
	/** whether it moves so on the spot at all with what it holds, and whether it goes on with it as it walks */
	private readonly shows: boolean;
	private readonly travels: boolean;
	private readonly walks: boolean;
	/** how many times it has done what it does over its hips, and for how long it has not been at it (s) */
	private times = 0;
	private idle = 0;
	/** when it leaves the place (s): until then it is asked for what is shown */
	readonly off: number;
	/** when it sets off, and when what it holds is to be put down (s) */
	private readonly lead: number;
	private readonly lets: number;
	/** how fast it goes (m/s), how much further apart the corners are for that, and the way it goes off by */
	private readonly pace: number;
	private readonly wide: number;
	private readonly round: Way;
	private readonly at: BodyPlace[];

	constructor( performer: Performer, showing: Readonly<Showing> ) {

		const { library, body: { leg } } = performer, { way, holds, walkSpeed, stays, sex, years } = showing, i = library.ways.indexOf( way );
		const shown = CARRIED[ library.holds[ i ] ?? '' ], id = holds ?? shown, load: Load | null = id ? { id, ...THINGS[ id ], ...( shown && { way } ) } : null;
		this.performer = performer;
		this.showing = showing;
		this.load = load;
		this.walks = showing.walking && ! load && way !== 'free';
		this.shows = ! this.walks && ( ! load || library.keeps[ i ] && singly( holdOf( load, leg ) ) );
		this.travels = this.walks || ! load && library.travels[ i ];
		this.pace = this.travels && ! this.walks && way !== 'free' ? performer.paceOf( way ) : walkSpeed * usualWalk( sex, years, load?.weight ?? 0 );
		this.wide = this.pace / WALK;
		this.round = load || this.travels ? AROUND : OFF;
		this.lead = LEAD + ( load ? TAKES : 0 );
		this.off = this.lead + THERE.long * this.wide / this.pace + ( this.travels || ! this.shows ? 1.5 : stays );
		this.lets = this.off + this.round.long * this.wide / this.pace + TAIL;
		this.length = this.lets + ( load ? LETS : fells( library, way ) ? RISES : 0 );
		this.at = [ THERE, this.round ].map( ( { by } ) => {

			const [ [ x0, z0 ], [ x, z ] ] = by.slice( - 2 );
			return { x: x * this.wide, z: z * this.wide, turn: Math.atan2( x - x0, z - z0 ) };

		} );

	}

	/** One step on; the first puts it at its start. */
	step(): void {

		const { performer, load, lead, off, showing: { way, body, shapes, ground } } = this;
		if ( this.steps === 0 ) {

			this.times = this.idle = 0;
			performer.put( START, 'free', ( 0.35 + ( body - 1 ) * 0.618 ) % 1, null, ground );

		}
		const s = ++ this.steps * STEP, goes = s >= lead, over = this.walks && s >= lead + BEFORE && s < this.lets - TAIL - UNTIL;
		this.idle = performer.shown.above ? 0 : this.idle + STEP;
		if ( over && this.idle > AGAIN ) this.times ++, this.idle = 0;
		performer.step( STEP, {
			way: this.shows && goes && ( this.travels || s < off ) ? way : 'free', by: 'free',
			load: s < this.lets ? load : null, shapes,
			upper: over ? { way, nth: this.times } : null,
			to: goes ? this.at[ s < off ? 0 : 1 ] : START,
			where: ( ahead, out ) => this.place( s, ahead, out ),
		}, ground );

	}

	/** Where it is to be some seconds after a time: on, as far as it has been sent by then. */
	place<Out extends Float64Array | number[]>( s: number, ahead: number, out: Out ): Out {

		const { off, lead, pace, wide } = this;
		if ( s < off ) along( THERE, s < lead ? 0 : ( s + ahead - lead ) * pace, wide, out );
		else along( this.round, ( s + ahead - off ) * pace, wide, out );
		return out;

	}

}

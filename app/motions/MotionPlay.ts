// What the motion preview's islander does, moment by moment: it stands, moves in the way shown, walks off and
// stands.
//
// The figure is asked as the game asks it (packages/motion Performer.ts), by a script of a few lines: a way
// that goes with walking is walked round a corner, one made on the spot is made at a place a few steps
// off, so its taking up and its leaving show too, and one that holds something in both hands, or on a
// shoulder, is shown with a box or a log, taken up at the start and put down at the end. Any thing of the
// general set (things.ts) may be chosen instead: the islander takes it up, does with it what a hand that holds
// something may do on the spot, and carries it off, each held as its shape and weight say. It is stepped at
// a fixed step from its start, so the pose at a time is the same whatever showed before it.
//
// The preview draws it (MotionPlayer.ts), and tools/motion/verify-moves.mjs reads the same plays for what no
// person's body does.
import { holdOf, singly, type Choice, type Load, type Performer, type Place } from '../../packages/motion/index.ts';
import { THINGS, type ThingName } from './things.ts';

/** the figures step at the display's rate (s) */
export const STEP = 1 / 60;
/** seconds standing first, and last; those in which a load is taken up first, and put down last */
const LEAD = 1, TAIL = 2, TAKES = 4, LETS = 5;
/** the game's walk (m/s) at its day of 1440 s (the game's sim/types.ts WALK_SPEED) */
export const GAME_WALK = 1.3;
/** where it is to be there, and at last */
const THERE_AT: Place = { x: 0, z: 2.5, turn: 0 }, OFF_AT: Place = { x: 3, z: 5.5, turn: Math.PI / 2 };
/** the corners of the walk there and of the walk off, and how long each is (m) */
const THERE_BY = [ [ 0, 0 ], [ 0, 2.5 ] ], OFF_BY = [ [ 0, 2.5 ], [ 0, 5.5 ], [ 3, 5.5 ] ], THERE = 2.5, OFF = 6;

/** what a way that holds something is shown with, by what holds it (packages/motion Library.ts `Holder`) */
const CARRIED: Readonly<Partial<Record<string, ThingName>>> = { hands: 'box', shoulder: 'log' };

/** What is to be shown. */
export interface Showing {
	/** the way it moves in */
	way: string;
	/** what it is to hold (null: what the way is shown with, if it holds anything) */
	holds: ThingName | null;
	/** m/s */
	walkSpeed: number;
	/** seconds it moves as asked at the place */
	stays: number;
	/** which body it is, from 1: each goes through a way's captures in its own order (Performer.ts `put`) */
	body: number;
}

export const SHOWN: Readonly<Showing> = { way: 'free', holds: null, walkSpeed: GAME_WALK, stays: 10, body: 1 };

/** The ways of moving a library has captures of. */
export const waysOf = ( { library: { ways, runs } }: Choice ): string[] => ways.filter( ( _, i ) => runs[ i ].length > 0 );

/** The library a way is shown by: the game's own, or the further one, of what no job of the game asks for (Motions.ts). */
export const shownBy = ( way: string, own: Choice, further: Choice ): Choice => waysOf( own ).includes( way ) ? own : further;

/** The point `far` along a line of corners. */
function along( line: readonly ( readonly number[] )[], far: number, out: Float64Array ): void {

	let left = Math.max( far, 0 ), [ x, z ] = line[ 0 ];
	for ( const [ a, b ] of line.slice( 1 ) ) {

		const d = Math.hypot( a - x, b - z ), k = Math.min( left / d, 1 );
		x += ( a - x ) * k;
		z += ( b - z ) * k;
		left -= d * k;
		if ( k < 1 ) break;

	}
	out[ 0 ] = x;
	out[ 1 ] = z;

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
	/** when it sets off, when it leaves the place, and when what it holds is to be put down (s) */
	private readonly lead: number;
	private readonly off: number;
	private readonly lets: number;

	constructor( performer: Performer, showing: Readonly<Showing> ) {

		const { library, body: { leg } } = performer, { way, holds, walkSpeed, stays } = showing, i = library.ways.indexOf( way );
		const shown = CARRIED[ library.holds[ i ] ?? '' ], id = holds ?? shown, load: Load | null = id ? { id, ...THINGS[ id ], ...( shown && { way } ) } : null;
		this.performer = performer;
		this.showing = showing;
		this.load = load;
		this.shows = ! load || library.keeps[ i ] && singly( holdOf( load, leg ) );
		this.travels = ! load && library.travels[ i ];
		this.lead = LEAD + ( load ? TAKES : 0 );
		this.off = this.lead + THERE / walkSpeed + ( way === 'free' || ! this.shows ? 1 : stays );
		this.lets = this.off + OFF / walkSpeed + TAIL;
		this.length = this.lets + ( load ? LETS : 0 );

	}

	/** One step on; the first puts it at its start. */
	step(): void {

		const { performer, load, off, showing: { way, body } } = this;
		if ( this.steps === 0 ) performer.put( { x: 0, z: 0, turn: 0 }, 'free', ( 0.35 + ( body - 1 ) * 0.618 ) % 1, null, () => 0 );
		const s = ++ this.steps * STEP;
		performer.step( STEP, {
			way: this.shows && s >= this.lead && ( this.travels || s < off ) ? way : 'free', by: 'free',
			load: s < this.lets ? load : null,
			to: s < off ? THERE_AT : OFF_AT,
			where: ( ahead, out ) => this.place( s + ahead, out ),
		}, () => 0 );

	}

	/** Where it is to be at a time. */
	private place( s: number, out: Float64Array ): void {

		const { off, lead, showing: { walkSpeed } } = this;
		if ( s < off ) along( THERE_BY, ( s - lead ) * walkSpeed, out );
		else along( OFF_BY, ( s - off ) * walkSpeed, out );

	}

}

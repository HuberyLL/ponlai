import type { Library, Pose, Run } from './Library.ts';
import { newPose } from './Library.ts';
import { chain, COUNT, J, STANDARD } from './Skeleton.ts';
import { from, mul, normalize, partOf } from './quat.ts';

// The part of a body over its hips, where that is at something of its own: a sign made while walking, a spell cast from a chair.
//
// It goes by a moment of the library of its own (`at`), and the legs by the one the whole body would go by. The two are one pose before
// anything else is asked of the body (`lay`), so inertia, fit and all that follows know of one body only (Performer.ts).
//
// How the two are joined: what a captured body does over its hips is told from the way that body goes, not from its pelvis, which
// sways with every step. So the chest is turned as the one who does it has it, seen from the way the body goes, with what the legs' own
// captured chest leans and sways by, for that comes of walking so; the back shares what lies between that and the
// pelvis; the arms and the neck are as that one has them, from the chest; and the head stays up as his is, as people keep theirs.
// (In games this is a layered blend in the space of the mesh; that nothing jumps as one half passes to another capture is the inertia's.)

/** What a body is to do over its hips whatever its legs are at: one of the library's ways of moving. One that is an act is done once,
 * and once more for each other `nth`; any other goes on for as long as it is asked for. */
export interface Upper { way: string; nth?: number }

/** What it goes on by: a moment of the library, mirrored or not, and the run of its way that is in. */
export interface Turned { at: number; mirrored: boolean; run: Run }

/** frames before the end of what it does at which it goes on to something else */
const LAST = 6;
/** how far off a hand, an elbow or the head is that costs 1 (legs); what it costs to do again at once what was done last, and the times
 * it is asked for something over which half of that is forgotten */
const OFF = 0.22, AGAIN = 6, FORGETS = 3;
/** how far a chest is turned from the pelvis, and a head from the neck, at the most (rad) */
const BACK = 1.1, NECK = 0.8;
const PARTS = [ J.head, J.leftLowerArm, J.leftHand, J.rightLowerArm, J.rightHand ];

export class Above {

	/** what it goes by (null: the whole body is at one thing) */
	now: Turned | null = null;
	/** how many frames of that go by in one of the legs' */
	pace = 1;
	// what it was asked for last, whether it has done that, and when it last did each: by the run
	private asked = '';
	private times = 0;
	private readonly done = new Map<Run, number>();

	reset(): void {

		this.now = null;
		this.asked = '';
		this.times = 0;
		this.done.clear();

	}

	/** What it is to go on by instead: null is with the rest of the body; undefined, as it does. `whole`: the moment the whole body goes by,
	 * which it goes on with if that is what it is asked for: one who does something standing may walk off as he does it. `places`: where
	 * its joints are, seen from where it is (legs). `sides`: which way round it may do it. */
	next( library: Library, upper: Upper | null, whole: Readonly<{ at: number; mirrored: boolean }>, places: ArrayLike<number>, sides: ( way: number ) => readonly boolean[] ): Turned | null | undefined {

		const { now } = this, asked = upper ? `${ upper.way } ${ upper.nth ?? 0 }` : '', anew = asked !== this.asked, over = now !== null && now.at >= now.run.end - LAST;
		this.asked = asked;
		if ( ! anew && ! over ) return undefined;
		if ( ! upper ) return now ? null : undefined;
		const way = library.ways.indexOf( upper.way );
		if ( way < 0 || ! library.runs[ way ].length ) throw new Error( `the library shows no way of moving named ${ upper.way }` );
		if ( over && ! anew && library.through[ way ] ) return null;
		const run = anew && ! now ? library.runs[ way ].find( ( { start, end } ) => whole.at >= start && whole.at < end - LAST ) : undefined;
		return this.begins( run ? { ...whole, run } : this.nearest( library, way, places, sides( way ) ) );

	}

	private begins( next: Turned ): Turned {

		this.done.set( next.run, ++ this.times );
		return next;

	}

	// the beginning nearest to how it is, but for those it has done not long ago
	private nearest( library: Library, way: number, places: ArrayLike<number>, sides: readonly boolean[] ): Turned {

		let best: Turned | null = null, least = Infinity;
		for ( const run of library.runs[ way ] ) for ( const mirrored of sides ) {

			library.pose( run.start, mirrored, _pose );
			_places.set( _pose.hips );
			chain( _pose.turns, STANDARD, _turns, _places );
			let cost = AGAIN * 2 ** ( ( ( this.done.get( run ) ?? - Infinity ) - this.times ) / FORGETS );
			for ( const j of PARTS ) for ( let k = 0; k < 3; k ++ ) cost += ( ( _places[ j * 3 + k ] - places[ j * 3 + k ] ) / OFF ) ** 2 / PARTS.length;
			if ( cost >= least ) continue;
			least = cost;
			best = { at: run.start, mirrored, run };

		}
		return best!;

	}

	/** So many of the legs' frames go by. */
	step( frames: number ): void {

		if ( this.now ) this.now.at = Math.min( this.now.at + frames * this.pace, this.now.run.end - 1 );

	}

	/** Laid over a pose of the whole body, `later` frames of the legs' from now. */
	lay( library: Library, later: number, out: Pose ): void {

		const { now } = this;
		if ( ! now ) return;
		const stretch = library.stretches[ library.stretch[ now.run.start ] ], up = library.sample( Math.min( Math.max( now.at + later * this.pace, stretch.start ), stretch.start + stretch.count - 1 ), now.mirrored, _pose );
		// each one's chest, and its head, seen from the way that body goes; and the legs' chest with the other's laid over it
		mul( _legs, 0, out.turns, J.spine * 4, out.turns, J.chest * 4 );
		mul( _legs, 0, out.turns, 0, _legs, 0 );
		mul( _chest, 0, up.turns, J.spine * 4, up.turns, J.chest * 4 );
		mul( _chest, 0, up.turns, 0, _chest, 0 );
		mul( _head, 0, up.turns, J.neck * 4, up.turns, J.head * 4 );
		mul( _head, 0, _chest, 0, _head, 0 );
		mul( _chest, 0, _legs, 0, _chest, 0 );
		// the back from the pelvis to there, by halves
		from( _q, 0, out.turns, 0, _chest, 0 );
		within( _q, BACK );
		mul( _chest, 0, out.turns, 0, _q, 0 );
		partOf( _q, 0, _q, 0, 0.5 );
		out.turns.set( _q, J.spine * 4 );
		out.turns.set( _q, J.chest * 4 );
		// what hangs from that, and the head as it was
		out.turns.set( up.turns.subarray( J.neck * 4, ( J.rightHand + 1 ) * 4 ), J.neck * 4 );
		mul( _q, 0, _chest, 0, up.turns, J.neck * 4 );
		from( _q, 0, _q, 0, _head, 0 );
		within( _q, NECK );
		out.turns.set( _q, J.head * 4 );
		out.fingers.set( up.fingers );
		out.fingered = up.fingered;

	}

}

// a turn by no more than so much
function within( q: Float64Array, most: number ): void {

	normalize( q, 0 );
	const angle = 2 * Math.acos( Math.min( Math.abs( q[ 3 ] ), 1 ) );
	if ( angle > most ) partOf( q, 0, q, 0, most / angle );

}


const _pose = newPose(), _turns = new Float32Array( COUNT * 4 ), _places = new Float32Array( COUNT * 3 ), _legs = new Float64Array( 4 ), _chest = new Float64Array( 4 ), _head = new Float64Array( 4 ), _q = new Float64Array( 4 );

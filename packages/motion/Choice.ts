import { FEATURES, FROM, Library, spotOf, type Arrival } from './Library.ts';
import type { Lay } from './Load.ts';
import { wrap } from './quat.ts';

// Which moment of the library a body goes on from.
//
// This is motion matching (Clavet, "Motion Matching and the Road to Next-Gen Animation", GDC 2016), and
// it asks one question in two ways. A body on its way goes on from the moment nearest to how it now
// is whose next second goes where its own is to (`along`). A body that is to come to be somewhere goes
// on from one that leads to such a moment (Library.ts `Arrival`), nearest to how it now is and ending
// nearest to that place (`toward`). So walking up, turning round and sitting down, or walking up,
// bending down and taking something up, are one captured motion, found by where it ends. Both costs
// are in the same unit, and a body takes whichever is less.
//
// Nothing is said here of any one motion; more captures make better answers.
//
// The nearest is found exactly, without looking at every frame: runs of 16 and of 64 frames keep the
// bounds of their features, and a run whose bounds are already further than the best found so far
// is passed over (Holden et al., "Learned Motion Matching", SIGGRAPH 2020, section 3.3). An arrival
// that ends elsewhere is passed over before any pose is compared.

export interface Found { frame: number; mirrored: boolean; cost: number; arrival: Arrival | null }

/** Where a body is to come to be, or the load its hands are to come to, seen from the body (legs, rad). */
export interface Goal {
	x: number;
	z: number;
	/** null: any way round */
	turn: number | null;
	/** the height of the hands on the load as it lies there (null: it is the body that is to be there) */
	height: number | null;
	/** how far that load reaches as it lies there */
	lay: Lay;
	/** in how many ways round a load is the same to the hands */
	folds: number;
	/** how far off counts as near, against what does for a seat */
	loose: number;
}

/** what a second of leading up costs beside the pose's distance */
const WAIT = 0.35;
/** what each second costs that what a body comes to goes on for less than others do (up to STAY s), if it
 * stays as it is there, and if it does something */
const BRIEF = 0.15, SHORT = 1.2, STAY = 6;
/** how far off (legs, rad) costs 1 in the end, by how much more on the way there for each leg the body
 * still moves, and once there */
const OFF = 0.06, OFF_MORE = 0.15, ASIDE = 0.12, ASIDE_MORE = 0.3, OFF_THERE = 0.25, ASIDE_THERE = 0.6;
/** the same for how high the hands are on a load (legs) */
const HIGHER = 0.2;
/** frames of a way of moving that must follow the one a search goes to: the second it was looked at for */
const LEFT = 30;
/** frames before a load is taken up or put down by which the hands must be on their way */
export const COMING = 15;
/** every how many frames an arrival is looked at */
const EVERY = 2;
/** frames about the one a body follows that are no other moment to go on from: it would only do over what it has just
 * done */
const SAME = 10;
const SMALL = 16, LARGE = 64;

const _s = new Float64Array( 3 );

export class Choice {

	readonly library: Library;
	// the least and the most of each feature over each run of SMALL and of LARGE frames
	private readonly small: Float32Array;
	private readonly large: Float32Array;
	private readonly other = new Float32Array( FEATURES );

	constructor( library: Library ) {

		this.library = library;
		const { frames, features } = library;
		const empty = ( size: number ) => new Float32Array( Math.ceil( frames / size ) * FEATURES * 2 ).map( ( _, i ) => i % 2 ? - Infinity : Infinity );
		const small = this.small = empty( SMALL ), large = this.large = empty( LARGE ), row = FEATURES * 2;
		for ( let f = 0, from = 0; f < frames; f ++ ) for ( let k = 0, to = Math.floor( f / SMALL ) * row; k < FEATURES; k ++, from ++, to += 2 ) {

			const v = features[ from ];
			if ( v < small[ to ] ) small[ to ] = v;
			if ( v > small[ to + 1 ] ) small[ to + 1 ] = v;

		}
		for ( let from = 0; from < small.length; from += 2 ) {

			const to = Math.floor( from / row / ( LARGE / SMALL ) ) * row + from % row;
			large[ to ] = Math.min( large[ to ], small[ from ] );
			large[ to + 1 ] = Math.max( large[ to + 1 ], small[ from + 1 ] );

		}

	}

	/** How far a frame is from a query, in its pose, its speeds and its next second. */
	cost( query: Float32Array, frame: number, mirrored: boolean ): number {

		return this.distance( this.seen( query, mirrored ), frame, 0, FEATURES, Infinity );

	}

	/** What it costs to come to a goal by an arrival from one of its frames, whatever the body's pose.
	 * `longest`: frames the arrivals beside it go on for at most. */
	coming( arrival: Arrival, frame: number, mirrored: boolean, goal: Goal | null, longest: number ): number {

		const { library } = this, { fps } = library, there = frame >= arrival.at;
		const goes = ( Math.min( longest, STAY * fps ) - ( arrival.end - ( arrival.still ? arrival.at : Math.max( frame, arrival.at ) ) ) ) / fps;
		let cost = ( there ? 0 : ( arrival.at - frame ) / fps * WAIT ) + Math.max( goes, 0 ) * ( arrival.still ? BRIEF : SHORT );
		if ( ! goal ) return cost;
		const { root, moved } = library, a = frame * 3, b = Math.max( arrival.at, frame ) * 3, flip = mirrored ? - 1 : 1;
		const c = Math.cos( root[ a + 2 ] ), s = Math.sin( root[ a + 2 ] ), dx = root[ b ] - root[ a ], dz = root[ b + 1 ] - root[ a + 1 ];
		let x = dx * c - dz * s, z = dx * s + dz * c, turn = root[ b + 2 ] - root[ a + 2 ];
		const moves = moved[ b / 3 ] - moved[ frame ];
		if ( goal.height !== null ) {

			const C = Math.cos( turn ), S = Math.sin( turn );
			spotOf( arrival, goal.lay, _s );
			x += _s[ 0 ] * C + _s[ 1 ] * S;
			z += _s[ 1 ] * C - _s[ 0 ] * S;
			turn += _s[ 2 ];
			cost += ( ( arrival.spot[ 3 ] - goal.height ) / HIGHER ) ** 2;

		}
		const far = ( ( x * flip - goal.x ) ** 2 + ( z - goal.z ) ** 2 );
		cost += far / ( ( there ? OFF_THERE : OFF + OFF_MORE * moves ) * goal.loose ) ** 2;
		if ( goal.turn !== null ) cost += ( folded( turn * flip - goal.turn, goal.folds ) / ( there ? ASIDE_THERE : ASIDE + ASIDE_MORE * moves ) / goal.loose ) ** 2;
		return cost;

	}

	/** What it costs a body to go on by the arrival it follows, into another way of moving: as `toward` has it of others. */
	into( query: Float32Array, arrival: Arrival, frame: number, mirrored: boolean ): number {

		return this.coming( arrival, frame, mirrored, null, 0 ) + this.distance( this.seen( query, mirrored ), arrival.at, 0, FROM.feet, Infinity );

	}

	private seen( query: Float32Array, mirrored: boolean ): Float32Array {

		if ( ! mirrored ) return query;
		Library.mirror( query, 0, this.other );
		return this.other;

	}

	private distance( q: Float32Array, frame: number, from: number, to: number, most: number ): number {

		const features = this.library.features, o = frame * FEATURES;
		let sum = 0;
		for ( let k = from; k < to; k ++ ) {

			const d = q[ k ] - features[ o + k ];
			sum += d * d;
			if ( ( k & 7 ) === 7 && sum >= most ) return sum;

		}
		return sum;

	}

	private outside( q: Float32Array, bounds: Float32Array, b: number, most: number ): boolean {

		let sum = 0;
		for ( let k = 0, o = b * FEATURES * 2; k < FEATURES; k ++, o += 2 ) {

			const v = q[ k ], d = v < bounds[ o ] ? bounds[ o ] - v : v > bounds[ o + 1 ] ? v - bounds[ o + 1 ] : 0;
			sum += d * d;
			if ( sum >= most ) return true;

		}
		return false;

	}

	/** The nearest frame that shows a way of moving, within `most`. `sides`: whether the captures as
	 * they are, and their mirror images, may be taken. `now`: the frame it follows. */
	along( query: Float32Array, way: number, sides: readonly boolean[], most: number, now: number ): Found | null {

		let frame = - 1, mirrored = false, best = most;
		for ( const side of sides ) {

			const q = this.seen( query, side );
			for ( const run of this.library.runs[ way ] ) for ( let f = run.start, end = run.end - LEFT; f < end; ) {

				if ( f % LARGE === 0 && f + LARGE <= end && this.outside( q, this.large, f / LARGE, best ) ) f += LARGE;
				else if ( f % SMALL === 0 && f + SMALL <= end && this.outside( q, this.small, f / SMALL, best ) ) f += SMALL;
				else for ( const stop = Math.min( end, ( Math.floor( f / SMALL ) + 1 ) * SMALL ); f < stop; f ++ ) {

					const cost = this.distance( q, f, 0, FEATURES, best );
					if ( cost >= best || Math.abs( f - now ) < SAME ) continue;
					best = cost;
					frame = f;
					mirrored = side;

				}

			}

		}
		return frame < 0 ? null : { frame, mirrored, cost: best, arrival: null };

	}

	/** The nearest frame that leads to one of some arrivals, or follows it, within `most`. `now`: the frame it follows.
	 * `holding`: whether the body's hands hold a load, as the frame's must. `until`: how far past the arrival
	 * itself its frames are looked at. `not`: frames [ from, to ] left out. `again`: what each arrival
	 * costs this body beside that. */
	toward( query: Float32Array, arrivals: readonly Arrival[], goal: Goal | null, sides: readonly boolean[], holding: boolean, most: number, now: number, { until = Infinity, not, again }: { until?: number; not?: readonly [ number, number ]; again?: ArrayLike<number> } = {} ): Found | null {

		const { contact } = this.library, longest = longestOf( arrivals );
		let found: Found | null = null, best = most;
		for ( const mirrored of sides ) {

			const q = this.seen( query, mirrored );
			for ( let i = 0; i < arrivals.length; i ++ ) {

				const a = arrivals[ i ], more = again?.[ i ] ?? 0;
				if ( more >= best ) continue;
				for ( let f = a.lead, end = Math.min( a.at + until, a.end ); f < end; f += EVERY ) {

					if ( contact[ f ] >> 2 > 0 !== holding || Math.abs( f - now ) < SAME || not && f >= not[ 0 ] && f <= not[ 1 ] ) continue;
					const coming = this.coming( a, f, mirrored, goal, longest ) + more;
					if ( coming >= best ) continue;
					let cost = coming + this.distance( q, f, FROM.feet, FROM.rise, best - coming );
					// (one that leads nowhere in particular is to set off where the body is to go)
					if ( ! goal && cost < best ) cost += this.distance( q, Math.max( f, a.at ), 0, FROM.feet, best - cost );
					if ( cost >= best ) continue;
					best = cost;
					found = { frame: f, mirrored, cost, arrival: a };

				}

			}

		}
		return found;

	}

}

/** The frames the longest of some arrivals goes on for. */
const longestOf = ( arrivals: readonly Arrival[] ): number => arrivals.reduce( ( n, a ) => Math.max( n, a.end - a.at ), 0 );

/** An angle between two ways round that are the same `folds` times in a full turn (rad). */
export function folded( a: number, folds: number ): number {

	return wrap( a * folds ) / folds;

}

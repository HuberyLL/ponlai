import { AHEAD, BETWEEN, FEATURES, FROM, Library, TURNING, spotOf, type Arrival, type Run } from './Library.ts';
import { LEAVING } from './Coding.ts';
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
// The nearest moment may be one that is hard to leave: a runner who passes to one who brakes to turn round soon stands, though he
// was to run on. So a moment is weighed by what follows from it too, as a state is by its value (Treuille, Lee and Popovic,
// "Near-optimal Character Animation with Continuous Control", SIGGRAPH 2007; Lee et al., "Motion Fields for Interactive Character
// Locomotion", SIGGRAPH Asia 2010): how far off its way a body gets by it for as long as it had best go by it, and what it costs to
// pass from there to another (`later`). What that costs at each frame is in the library (tools/motion/leaving.mjs).
//
// Nothing is said here of any one motion; more captures make better answers.
//
// The nearest is found exactly, without looking at every frame: runs of 8 and of 64 frames keep the
// bounds of their features, and a run whose bounds are already further than the best found so far
// is passed over (Holden et al., "Learned Motion Matching", SIGGRAPH 2020, section 3.3). The run whose
// bounds are nearest is looked at first, so that the best is near from the start and most of the others
// are passed over. An arrival that ends elsewhere is passed over before any pose is compared.

/** `frame`: where a body goes on from, between two frames where that is nearer: at a run a foot goes a hand's length from one to the
 * next */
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
	/** what the ground is no place for a load that may lie anywhere about here costs, where that would be (legs, rad, as the goal is
	 * seen); null: it is to lie just here, or it is nothing to be laid */
	uneven: ( ( x: number, z: number, turn: number ) => number ) | null;
}

/** what a second of leading up costs beside the pose's distance; and how much more where a body only gets up to go, which it then
 * lags behind by */
const WAIT = 0.35, LAGS = 0.5;
/** how many seconds sooner than it is to be there costs 1, and how many more for each second it still has */
const EARLY = 0.3, EARLY_MORE = 0.07;
/** what each second costs that what a body comes to goes on for less than others do (up to STAY s), if it
 * stays as it is there, and if it does something */
const BRIEF = 0.15, SHORT = 1.2, STAY = 6;
/** how far off (legs, rad) costs 1 in the end, by how much more on the way there for each leg the body
 * still moves, and once there */
const OFF = 0.06, OFF_MORE = 0.15, ASIDE = 0.12, ASIDE_MORE = 0.3, OFF_THERE = 0.25, ASIDE_THERE = 0.6;
/** the same for how high the hands are on a load (legs) */
const HIGHER = 0.2;
/** the share of what a body still moves until it is there by which it makes up at most what that is off by */
export const MAKES_UP = 0.6;
/** frames of a way of moving that must follow the one a search goes to: the second it was looked at for */
const LEFT = 20;
/** frames from the beginning of an act within which it may still be begun */
const BEGUN = 15;
/** frames before a load is taken up or put down by which the hands must be on their way */
export const COMING = 15;
/** every how many frames an arrival is looked at */
const EVERY = 2;
/** frames about the one a body follows that are no other moment to go on from: it would only do over what it has just
 * done */
const SAME = 10;
const SMALL = 8, LARGE = 64;
/** what it counts for where a body goes and which way it faces; how far off that passes for the same (legs, rad), and by how much
 * more for each leg it goes until then */
const WAY = 0.5, FACE = 0.3, CLOSE = 0.1, MADE_UP = 0.18, HASTE = 0.2, TURNED = 0.2, TURNS = 0.15;
/** How far along a body's way a capture is followed, to see how long it had best go by that: every so many seconds, to so many times that */
export const EACH = 1 / 3, ROAD = 12;
/** what each of those seconds costs in which it goes by that no more: about what a body on its way spends in one on passing from capture to
 * capture; and for how many times EACH it goes on as far off its way as it is as it leaves one, before the next has it */
const SOONER = 0.35, TRAILS = 2;
/** a walk, at the quickest that is one (legs a second) */
const WALKS = 1.6;
/** what each second costs in which a body goes on after what it came to do is over, as the captured one did then */
const PAST = 2;
/** what a moment by which a body would not stir costs for each second in which it has hardly stirred though it is to go */
const STALLS = 4;

/** the parts of a body two moments are compared by: where each is among the features, how it goes, and where its elbow, or what is before the eyes, is; and those
 * of one that carries something in both hands: its arms are held as that is carried, whatever the captured ones do; and those of one
 * whose legs alone go by the moment looked for (Above.ts) */
const PARTS: readonly ( readonly [ number, number, number ] )[] = [ [ FROM.feet, FROM.feetSpeed, - 1 ], [ FROM.feet + 3, FROM.feetSpeed + 3, - 1 ], [ FROM.head, FROM.hipsSpeed, FROM.gaze ], [ FROM.hands, FROM.handsSpeed, FROM.elbows ], [ FROM.hands + 3, FROM.handsSpeed + 3, FROM.elbows + 3 ] ];
const LADEN = PARTS.slice( 0, 3 ), PARTED = PARTS.slice( 0, 2 );
/** What being off by the root of `d` costs: next to nothing while it is not seen, and from there on about as much as it is; and for
 * where a body goes and which way it faces less and less the further off it is */
const off = ( d: number ) => {

	// ( 1 + d / p ) ** p - 1 for p of 3 / 4, by roots, which take a tenth of the time
	const far = 1 + d / 0.75;
	return Math.sqrt( far * Math.sqrt( far ) ) - 1;

}, offs = ( d: number ) => Math.sqrt( 1 + 2 * d ) - 1;
/** What being off by 1 counts for, squared, where a body is to be `x`, `z` from where it is: which way that is; what counts for being off
 * along that, which a body makes up by its pace, and beside it; and for facing another way there. */
function ease( x: number, z: number, out: Float64Array, o: number ): void {

	const far = Math.hypot( x, z );
	out[ o ] = far > 1e-6 ? x / far : 0;
	out[ o + 1 ] = far > 1e-6 ? z / far : 1;
	out[ o + 2 ] = ( CLOSE + HASTE * far ) ** - 2;
	out[ o + 3 ] = ( CLOSE + MADE_UP * far ) ** - 2;
	out[ o + 4 ] = ( TURNED + TURNS * far ) ** - 2;

}
const aside = ( x: number, z: number, eased: Float64Array, o: number ): number => ( x * eased[ o ] + z * eased[ o + 1 ] ) ** 2 * eased[ o + 2 ] + ( x * eased[ o + 1 ] - z * eased[ o ] ) ** 2 * eased[ o + 3 ];

/** How much a body moves until the last time it is looked ahead, by a row of features (legs) */
const stirs = ( row: Float32Array, o: number ): number => {

	const i = o + AHEAD.length * 2 - 2, p = i + FROM.path, f = i + FROM.facing;
	return Math.hypot( row[ p ], row[ p + 1 ] ) + Math.abs( Math.atan2( row[ f ], row[ f + 1 ] ) ) * TURNING;

};

/** what each part is off a frame's by, squared, how much of that is made up by the way to the next, and that way, squared */
const _parts = new Float64Array( PARTS.length * 3 );

export class MotionChoice {

	readonly library: Library;
	// the least and the most of each feature over each run of SMALL and of LARGE frames
	private readonly small: Float32Array;
	private readonly large: Float32Array;
	private readonly other = new Float32Array( FEATURES );
	// what being off by 1 counts for in a query, squared: of its way and of its facing in turn, for each time it is looked ahead
	private readonly eased = new Float64Array( AHEAD.length * 5 );
	/** the way a body is to go on from where it is (x, z in legs, the way it faces in rad), `EACH` seconds after another */
	readonly road = new Float64Array( ( ROAD + 1 ) * 3 );
	/** and how many seconds it takes so until it is as good as where it is to stand (`Arrival.near`) */
	due = 0;
	// what being off by 1 counts for, squared, in how far it goes from each of those to the next, and in the way it faces there
	private readonly roadEased = new Float64Array( ROAD * 5 );
	// what the parts being off their place, and their speed, counts for, squared
	private still = 1;
	private moving = 1;
	private parts = PARTS;
	private laden = false;
	// what it costs not to stir
	private stalled = 0;
	// what going by a capture from each frame on costs beside the next second at the least, wherever a body is to go (`later`), and the
	// least of that in each run of SMALL and of LARGE frames
	private readonly after: Float32Array;
	private readonly afterSmall: Float32Array;
	private readonly afterLarge: Float32Array;
	// the least that the frames of each run of LARGE cost, as they are and mirrored; and where the load of an arrival comes to lie
	private readonly least: Float32Array;
	private readonly spot = new Float64Array( 3 );
	private spotted: Arrival | null = null;
	private lain: Lay | null = null;

	constructor( library: Library ) {

		this.library = library;
		const { frames, features, stretch } = library;
		const empty = ( size: number ) => new Float32Array( Math.ceil( frames / size ) * FEATURES * 2 ).map( ( _, i ) => i % 2 ? - Infinity : Infinity );
		const small = this.small = empty( SMALL ), large = this.large = empty( LARGE ), row = FEATURES * 2;
		this.least = new Float32Array( large.length / row * 2 );
		const after = this.after = new Float32Array( frames ), afterSmall = this.afterSmall = new Float32Array( small.length / row ).fill( Infinity ), afterLarge = this.afterLarge = new Float32Array( large.length / row ).fill( Infinity );
		for ( let f = 0; f < frames; f ++ ) {

			const a = after[ f ] = soonest( library, f );
			afterSmall[ Math.floor( f / SMALL ) ] = Math.min( afterSmall[ Math.floor( f / SMALL ) ], a );
			afterLarge[ Math.floor( f / LARGE ) ] = Math.min( afterLarge[ Math.floor( f / LARGE ) ], a );

		}
		// (with the one after its last, for what is between the two)
		for ( let f = 0; f < frames; f ++ ) for ( let b = f % SMALL === 0 && f > 0 && stretch[ f ] === stretch[ f - 1 ] ? f - 1 : f; b <= f; b ++ ) for ( let k = 0, from = f * FEATURES, to = Math.floor( b / SMALL ) * row; k < FEATURES; k ++, from ++, to += 2 ) {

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

	/** The way ahead is another (`road`). `pace`: how fast the body goes (legs a second): the faster than a walk, the more what its
	 * parts are off by is lost in how they move. `laden`: whether it carries something in both hands. (It may go by any capture
	 * then; one that does not, only by those whose hands are empty.) `parted`: whether only its legs are to go on by it.
	 * `stalled`: the seconds in which it has hardly stirred though it is
	 * to go. */
	look( pace: number, laden: boolean, parted: boolean, stalled: number ): void {

		const { road, roadEased } = this, swift = Math.max( pace / WALKS, 1 );
		this.laden = laden;
		this.stalled = stalled * STALLS;
		this.parts = parted ? PARTED : laden ? LADEN : PARTS;
		this.still = 1 / swift;
		this.moving = 1 / swift ** 2;
		for ( let i = 0, o = 0; i < ROAD; i ++, o += 3 ) {

			// (the further it is until there, the less it matters which way it faces)
			ease( road[ o + 3 ], road[ o + 4 ], roadEased, i * 5 );
			const facing = roadEased[ i * 5 + 4 ];
			ease( road[ o + 3 ] - road[ o ], road[ o + 4 ] - road[ o + 1 ], roadEased, i * 5 );
			roadEased[ i * 5 + 4 ] = facing;

		}

	}

	/** What it costs a body to go on by the frame it follows: what it is still off that by, and that that does not go where it is
	 * to, or not for long. `end`: where its way of moving is over there. */
	onward( query: Float32Array, frame: number, mirrored: boolean, end: number ): number {

		const q = this.seen( query, mirrored );
		return this.distance( q, frame, Infinity ) + this.going( q, frame ) + this.later( frame, mirrored, end );

	}

	// What it costs beside the next second that a body goes by a capture from one of its frames on, for as long as it had best: how far
	// that goes off its way until it leaves it and as it does, what it costs to leave it there (Library.ts `leaving`), and that it would go on
	// by others for longer. `end`: the frame it is over at.
	private later( frame: number, mirrored: boolean, end: number ): number {

		const { library: { root, fps, leaving }, library, road, roadEased } = this, r = frame * 3, x0 = root[ r ], z0 = root[ r + 1 ], a0 = root[ r + 2 ], c = Math.cos( a0 ), s = Math.sin( a0 ), flip = mirrored ? - 1 : 1;
		const each = Math.round( EACH * fps ), half = each >> 1, last = library.last( frame ), until = Math.min( end - 1, last );
		let least = Infinity, gone = 0, x = 0, z = 0;
		for ( let i = 0, g = frame; i < ROAD && gone < least && ( g <= until || i === 0 ); i ++, g += each ) {

			// how much further off its way it gets until the next of those (as fast as it goes until the capture's end)
			const h = Math.min( g + each, last ), o = i * 3, dx = root[ h * 3 ] - x0, dz = root[ h * 3 + 1 ] - z0, nx = ( dx * c - dz * s ) * flip, nz = dx * s + dz * c, share = each / Math.max( h - g, 1 );
			const strays = WAY * offs( aside( ( nx - x ) * share - road[ o + 3 ] + road[ o ], ( nz - z ) * share - road[ o + 4 ] + road[ o + 1 ], roadEased, i * 5 ) ), soon = i < AHEAD.length;
			least = Math.min( least, gone + strays * TRAILS + leaving[ g ] / LEAVING + SOONER * ( ROAD - i ) * EACH );
			if ( g + half <= until ) least = Math.min( least, gone + strays * ( soon ? TRAILS : TRAILS + 0.5 ) + leaving[ g + half ] / LEAVING + SOONER * ( ROAD - i - 0.5 ) * EACH );
			// (what it is off in the next second is told already: `going`)
			if ( ! soon ) gone += strays + FACE * offs( 2 * ( 1 - Math.cos( ( root[ h * 3 + 2 ] - a0 ) * flip - road[ o + 5 ] ) ) * roadEased[ i * 5 + 4 ] );
			x = nx;
			z = nz;

		}
		return least;

	}

	/** And what of that is for what it is off the frame's pose by. */
	passing( query: Float32Array, frame: number, mirrored: boolean ): number {

		return this.distance( this.seen( query, mirrored ), frame, Infinity );

	}

	/** What it costs to come to a goal by an arrival from one of its frames, whatever the body's pose.
	 * `longest`: frames the arrivals beside it go on for at most. `most`: what is of no matter from there on. */
	coming( arrival: Arrival, frame: number, mirrored: boolean, goal: Goal | null, longest: number, most = Infinity ): number {

		const { library } = this, { fps } = library, there = frame >= arrival.at;
		const goes = ( Math.min( longest, STAY * fps ) - ( arrival.end - ( arrival.still ? arrival.at : Math.max( frame, arrival.at ) ) ) ) / fps;
		// (what leaves a body down is not over sooner for being short: it lies there for as long as is asked)
		let cost = ( there ? 0 : ( arrival.at - frame ) / fps * WAIT ) + Math.max( goes, 0 ) * ( arrival.down ? 0 : arrival.still ? BRIEF : ! goal && library.travels[ library.way[ arrival.at ] ] ? 0 : SHORT ) + Math.max( frame - arrival.end, 0 ) / fps * PAST;
		if ( ! goal ) return cost + ( there ? 0 : ( arrival.at - frame ) / fps * LAGS );
		// (who gets there sooner than it is to be there has hurried, and stands and waits; not who puts a thing down about where he
		// is: for that no moment is too soon)
		const sooner = there || goal.loose > 1 ? 0 : this.due - Math.max( arrival.near - frame, 0 ) / fps;
		if ( sooner > 0 ) cost += ( sooner / ( EARLY + EARLY_MORE * this.due ) ) ** 2;
		if ( goal.height !== null ) cost += ( ( arrival.spot[ 3 ] - goal.height ) / HIGHER ) ** 2;
		if ( cost >= most ) return cost;
		const { root, moved } = library, a = frame * 3, b = Math.max( arrival.at, frame ) * 3, flip = mirrored ? - 1 : 1;
		const c = Math.cos( root[ a + 2 ] ), s = Math.sin( root[ a + 2 ] ), dx = root[ b ] - root[ a ], dz = root[ b + 1 ] - root[ a + 1 ];
		let x = dx * c - dz * s, z = dx * s + dz * c, turn = root[ b + 2 ] - root[ a + 2 ];
		const moves = moved[ b / 3 ] - moved[ frame ];
		if ( goal.height !== null ) {

			// (that is the same for all the frames that lead there)
			const { spot } = this, C = Math.cos( turn ), S = Math.sin( turn );
			if ( this.spotted !== arrival || this.lain !== goal.lay ) spotOf( this.spotted = arrival, this.lain = goal.lay, spot );
			x += spot[ 0 ] * C + spot[ 1 ] * S;
			z += spot[ 1 ] * C - spot[ 0 ] * S;
			turn += spot[ 2 ];

		}
		const offX = goal.x - x * flip, offZ = goal.z - z, far = Math.hypot( offX, offZ );
		cost += ( far / ( there ? OFF_THERE : OFF + OFF_MORE * moves ) / goal.loose ) ** 2;
		if ( goal.turn !== null ) cost += ( folded( turn * flip - goal.turn, goal.folds ) / ( there ? ASIDE_THERE : ASIDE + ASIDE_MORE * moves ) / goal.loose ) ** 2;
		if ( ! goal.uneven || cost >= most ) return cost;
		// (it comes to lie where that leads with what the body makes up on its way)
		const made = Math.min( moves * MAKES_UP / Math.max( far, 1e-6 ), 1 );
		return cost + goal.uneven( x * flip + offX * made, z + offZ * made, turn * flip );

	}

	/** What it costs a body to go on by the arrival it follows, into another way of moving: as `toward` has it of others. */
	into( query: Float32Array, arrival: Arrival, frame: number, mirrored: boolean ): number {

		return this.coming( arrival, frame, mirrored, null, 0 ) + this.leads( query, arrival, frame, mirrored );

	}

	/** What it costs a body that the arrival it follows does not go where it is to: as `toward` has it of others. */
	leads( query: Float32Array, arrival: Arrival, frame: number, mirrored: boolean ): number {

		return this.leading( this.seen( query, mirrored ), arrival, frame, mirrored );

	}

	// What it costs that an arrival that leads nowhere in particular does not go where the body is to: on its way there, if that is one,
	// and else as it sets off.
	private leading( q: Float32Array, arrival: Arrival, frame: number, mirrored: boolean ): number {

		const { library: { travels, way } } = this, on = travels[ way[ frame ] ], from = on ? frame : Math.max( frame, arrival.at );
		return this.going( q, from ) + ( on || travels[ way[ arrival.at ] ] ? this.later( from, mirrored, arrival.end ) : 0 );

	}

	private seen( query: Float32Array, mirrored: boolean ): Float32Array {

		if ( mirrored ) Library.mirror( query, 0, this.other );
		const q = mirrored ? this.other : query;
		for ( let i = 0; i < AHEAD.length; i ++ ) ease( q[ FROM.path + i * 2 ], q[ FROM.path + i * 2 + 1 ], this.eased, i * 5 );
		return q;

	}

	// What a body in one pose, going so, is off a capture's by at a frame, or `part` of the way to the next where it is nearer: part by
	// part, the feet, the hands, and the trunk with the head on it. (From `most` on it is of no matter how much.)
	private distance( q: Float32Array, frame: number, most: number ): number {

		const { parts, still, moving, library: { features, stretch } } = this, o = frame * FEATURES, n = stretch[ frame + 1 ] === stretch[ frame ] ? o + FEATURES : o, count = parts.length;
		const over = ( 1 + most ) * ( 1 + most );
		let along = 0, long = 0, least = 0;
		for ( let p = 0; p < count; p ++ ) {

			const part = parts[ p ], at = part[ 0 ], goes = part[ 1 ], bends = part[ 2 ];
			let far = 0, by = 0, way = 0;
			for ( let k = 0; k < 3; k ++ ) {

				const f = features[ o + at + k ], a = q[ at + k ] - f, b = features[ n + at + k ] - f, g = features[ o + goes + k ], c = q[ goes + k ] - g, d = features[ n + goes + k ] - g;
				far += a * a * still + c * c * moving;
				by += a * b * still + c * d * moving;
				way += b * b * still + d * d * moving;

			}
			if ( bends >= 0 ) for ( let k = 0; k < 3; k ++ ) {

				const f = features[ o + bends + k ], a = q[ bends + k ] - f, b = features[ n + bends + k ] - f;
				far += a * a * still;
				by += a * b * still;
				way += b * b * still;

			}
			_parts[ p * 3 ] = far;
			_parts[ p * 3 + 1 ] = by;
			_parts[ p * 3 + 2 ] = way;
			along += by;
			long += way;
			// (wherever between the two it is, those parts are no nearer than this, and cost no less than one that is off by all of it)
			least += way > 0 ? Math.max( far - by * by / way, 0 ) : far;
			const all = 1 + least / 0.75;
			if ( all * all * all >= over * over ) return Infinity;

		}
		const u = this.part = long > 0 ? Math.min( Math.max( along / long, 0 ), 1 ) : 0;
		let sum = 0;
		for ( let p = 0; p < count && sum < most; p ++ ) sum += off( Math.max( _parts[ p * 3 ] + ( _parts[ p * 3 + 2 ] * u - 2 * _parts[ p * 3 + 1 ] ) * u, 0 ) );
		return sum;

	}

	private part = 0;

	// What it costs that a frame does not go where the body is to; and, of a body that has not stirred though it is to go, how much less
	// it would stir by that than it is to.
	private going( q: Float32Array, frame: number ): number {

		const { eased, stalled, library: { features } } = this, o = frame * FEATURES;
		let way = 0, face = 0, rise = 0;
		for ( let i = 0; i < AHEAD.length; i ++ ) {

			const p = FROM.path + i * 2, f = FROM.facing + i * 2, s = q[ f ] - features[ o + f ], c = q[ f + 1 ] - features[ o + f + 1 ];
			way += offs( aside( q[ p ] - features[ o + p ], q[ p + 1 ] - features[ o + p + 1 ], eased, i * 5 ) );
			face += offs( ( s * s + c * c ) * eased[ i * 5 + 4 ] );
			rise += ( q[ FROM.rise + i ] - features[ o + FROM.rise + i ] ) ** 2;

		}
		return WAY * way + FACE * face + rise + ( stalled && stalled * Math.max( 1 - stirs( features, o ) / stirs( q, 0 ), 0 ) );

	}

	// The least that any frame costs of a run of them whose features have these bounds. (From `most` on it is of no matter how much.)
	private within( q: Float32Array, bounds: Float32Array, b: number, most: number ): number {

		const { parts, eased, still, moving } = this, row = b * FEATURES * 2;
		let sum = 0;
		for ( let i = 0; i < AHEAD.length; i ++ ) {

			const p = FROM.path + i * 2, f = FROM.facing + i * 2, e = i * 5;
			sum += WAY * offs( ( past( q, bounds, row, p ) + past( q, bounds, row, p + 1 ) ) * Math.min( eased[ e + 2 ], eased[ e + 3 ] ) ) + FACE * offs( ( past( q, bounds, row, f ) + past( q, bounds, row, f + 1 ) ) * eased[ e + 4 ] ) + past( q, bounds, row, FROM.rise + i );

		}
		for ( let p = 0; p < parts.length && sum < most; p ++ ) {

			const part = parts[ p ], at = part[ 0 ], goes = part[ 1 ], bends = part[ 2 ];
			let is = 0, moves = 0;
			for ( let k = 0; k < 3; k ++ ) {

				is += past( q, bounds, row, at + k );
				moves += past( q, bounds, row, goes + k );
				if ( bends >= 0 ) is += past( q, bounds, row, bends + k );

			}
			sum += off( is * still + moves * moving );

		}
		return sum;

	}

	/** For how many frames more, of `most`, a body had better go on by the one it follows before it passes to another (`to`): until what
	 * its limbs are at is over, where that is soon. Who is called away ends the stroke he is at; torn from it halfway, his arm would fly on
	 * and be caught. `price`: what each second costs that he goes on. */
	ends( frame: number, mirrored: boolean, to: Found, most: number, price: number ): number {

		const { other, library: { features, fps } } = this;
		let more = 0, least = Infinity;
		for ( let k = 0; k <= most && k / fps * price < least; k ++ ) {

			const o = ( frame + k ) * FEATURES, cost = k / fps * price;
			if ( mirrored === to.mirrored ) other.set( features.subarray( o, o + FEATURES ) );
			else Library.mirror( features, o, other );
			const off = cost + this.distance( other, Math.floor( to.frame ), least - cost );
			if ( off >= least ) continue;
			least = off;
			more = k;

		}
		return more;

	}

	/** The nearest frame that shows a way of moving, within `most`. `sides`: whether the captures as
	 * they are, and their mirror images, may be taken. `now`, `mirror`: the frame it follows, which it leaves because that
	 * serves no longer: one that leads there again serves until then. */
	along( query: Float32Array, way: number, sides: readonly boolean[], most: number, now: number, mirror: boolean ): Found | null {

		if ( ! ( most > 0 ) ) return null;
		const { laden, small, large, after, afterSmall, afterLarge, least, library: { contact, runs } } = this;
		let frame = - 1, mirrored = false, best = most;
		// (the frames of a run that are in one of LARGE)
		const look = ( q: Float32Array, side: boolean, { start, end }: Run, b: number ) => {

			for ( let s = Math.max( b * LARGE, Math.floor( start / SMALL ) * SMALL ), to = Math.min( ( b + 1 ) * LARGE, end - LEFT ); s < to; s += SMALL ) if ( this.within( q, small, s / SMALL, best ) + afterSmall[ s / SMALL ] < best ) for ( let f = Math.max( s, start ), stop = Math.min( s + SMALL, to ); f < stop; f ++ ) {

				if ( Math.abs( f - now ) < SAME || ! laden && contact[ f ] >> 2 ) continue;
				let cost = this.going( q, f );
				if ( cost + after[ f ] >= best ) continue;
				cost += this.distance( q, f, best - cost - after[ f ] );
				if ( cost + after[ f ] >= best ) continue;
				const { part } = this;
				cost += this.later( f, side, now > f && now < end && side === mirror ? now : end );
				if ( cost >= best ) continue;
				best = cost;
				frame = f + part;
				mirrored = side;

			}

		};
		let near = most, first: Run | null = null, at = 0, by = false;
		for ( const side of sides ) {

			const q = this.seen( query, side );
			for ( const run of runs[ way ] ) for ( let b = Math.floor( run.start / LARGE ); b * LARGE < run.end - LEFT; b ++ ) {

				const far = least[ b * 2 + Number( side ) ] = this.within( q, large, b, most ) + afterLarge[ b ];
				if ( far >= near ) continue;
				near = far;
				first = run;
				at = b;
				by = side;

			}

		}
		if ( ! first ) return null;
		look( this.seen( query, by ), by, first, at );
		for ( const side of sides ) {

			const q = this.seen( query, side );
			for ( const run of runs[ way ] ) for ( let b = Math.floor( run.start / LARGE ); b * LARGE < run.end - LEFT; b ++ ) if ( least[ b * 2 + Number( side ) ] < best && ( run !== first || b !== at || side !== by ) ) look( q, side, run, b );

		}
		return frame < 0 ? null : { frame, mirrored, cost: best, arrival: null };

	}

	/** The nearest frame that leads to one of some arrivals, or follows it, within `most`. `now`: the frame it follows.
	 * `until`: how far past the arrival itself its frames are looked at. `not`: frames [ from, to ] left out. `again`: what
	 * each arrival costs this body beside that. */
	toward( query: Float32Array, arrivals: readonly Arrival[], goal: Goal | null, sides: readonly boolean[], most: number, now: number, { until = Infinity, not, again }: { until?: number; not?: readonly [ number, number ]; again?: ArrayLike<number> } = {} ): Found | null {

		const { laden, library: { contact, way, out, through, travels } } = this, longest = longestOf( arrivals ), does = out[ now ];
		let found: Found | null = null, best = most;
		for ( const mirrored of sides ) {

			const q = this.seen( query, mirrored );
			for ( let i = 0; i < arrivals.length; i ++ ) {

				const a = arrivals[ i ], more = again?.[ i ] ?? 0;
				if ( more >= best ) continue;
				// (an act is gone through from its beginning; and what is over at once is not worth beginning, or it would be begun again and again)
				const late = through[ way[ a.at ] ] ? a.at + BEGUN : a.still ? a.end : Math.max( a.end - LEFT, a.at + 1 );
				for ( let f = a.lead, end = Math.min( a.at + until, late ); f < end; f += EVERY ) {

					// (it is come to out of what one does, or on one's feet, and never out of a third thing that nobody asked for)
					if ( out[ f ] !== BETWEEN && out[ f ] !== way[ a.at ] && out[ f ] !== does && ! travels[ out[ f ] ] && does !== BETWEEN ) continue;
					if ( ! laden && contact[ f ] >> 2 || Math.abs( f - now ) < SAME || not && f >= not[ 0 ] && f <= not[ 1 ] ) continue;
					const coming = this.coming( a, f, mirrored, goal, longest, best - more ) + more;
					if ( coming >= best ) continue;
					let cost = coming + this.distance( q, f, best - coming );
					const { part } = this;
					if ( ! goal && cost < best ) cost += this.leading( q, a, f, mirrored );
					if ( cost >= best ) continue;
					best = cost;
					found = { frame: f + part, mirrored, cost, arrival: a };

				}

			}

		}
		return found;

	}

}

/** What going by a capture from a frame on costs at the least beside the next second, that goes just where a body is to: what it costs to leave
 * it, whenever that is best. */
function soonest( library: Library, frame: number ): number {

	const { fps, leaving } = library, last = library.last( frame ), each = Math.round( EACH * fps ), half = each >> 1;
	let least = Infinity;
	for ( let i = 0, g = frame; i < ROAD && g <= last; i ++, g += each ) {

		least = Math.min( least, leaving[ g ] / LEAVING + SOONER * ( ROAD - i ) * EACH );
		if ( g + half <= last ) least = Math.min( least, leaving[ g + half ] / LEAVING + SOONER * ( ROAD - i - 0.5 ) * EACH );

	}
	return least;

}

/** How far a feature is out of the bounds of a run of frames, squared. */
function past( q: Float32Array, bounds: Float32Array, row: number, k: number ): number {

	const v = q[ k ], o = row + k * 2, d = Math.max( bounds[ o ] - v, v - bounds[ o + 1 ], 0 );
	return d * d;

}

/** The frames the longest of some arrivals goes on for. */
const longestOf = ( arrivals: readonly Arrival[] ): number => arrivals.reduce( ( n, a ) => Math.max( n, a.end - a.at ), 0 );

/** An angle between two ways round that are the same `folds` times in a full turn (rad). */
export function folded( a: number, folds: number ): number {

	return wrap( a * folds ) / folds;

}

import { LowerBody, PARTS } from './LowerBody.ts';
import type { PersonFile, PersonNumbers } from './PeopleFile.ts';

// What hangs from the belt: a wrap, a child's skirt, the ends of a sash.
//
// Such cloth is no part of the body. A thigh that is raised lifts what lies on it, and the rest falls.
// So the cloth goes with bones of its own, which nobody poses: the knots of a coarse ring round the
// legs, rows of them from the belt down to the hem. The points of the cloth, with every fold it was made
// with, go with the four knots round them as the skin goes with the joints (Skeleton.ts): no shader knows a
// difference.
//
// Where the body alone would have a knot, as if the cloth were skin, is always a place it can be in: it
// lies as far over the skin there as where it was made. From there it falls, as far as the threads
// between the knots let it, and never into the body: not into the skin below that place, which goes with
// it, nor into the hips and legs, wherever along them it slid (LowerBody.ts).
//
// The knots move as position based dynamics has it: each goes on as it went, then threads that are too
// long are drawn together and knots under the skin are put out of it, once in each of many short steps,
// which holds cloth better than many rounds in a few long ones (Macklin et al. 2019, "Small Steps in
// Physics Simulation").
//
// Somebody who stands wears the cloth as it was made: there its weight is what shaped it, so it pulls
// at nothing. It pulls as far as a knot's part of the body is tilted from there.
//
// Lengths are metres in the person's own space, times seconds.

/** the longest step, and the longest time a frame may take to be followed */
const STEP = 1 / 240, LONGEST = 1 / 12;
const GRAVITY = 9.81;
/** how strongly the cloth goes back to where the body has it (1 / s²): hanging, as a pendulum of its length does;
 * lifted, more, for people lay it over their knees. How soon it stops swinging (1 / s) */
const HANGS = 30, LAID = 90, DRAG = 2.5;
/** how soon a knot comes to go as those beside it do (1 / s): a cloth does not flutter knot by knot */
const ALIKE = 80;
/** how near the innermost folds come to the skin, how round the body is below them and how far down it is so
 * (what slid off a thigh does not hang in the gap behind it), and how much of the cloth's weight on it holds
 * it there (what threads draw at slides) */
const NEAR = 0.0035, ROUND = 0.09, BULGE = 0.035, FRICTION = 1;
/** the time the cloth is given to come to rest where a body is first seen, and how soon it stops swinging then */
const REST = 1.5, SETTLING = 8;
/** further than this a knot does not go with the body from one frame to the next: the body was set down elsewhere */
const JUMP = 0.25;
/** a cloth no knot of which goes further than this in a step is at rest */
const STILL = 1e-6;

/** The numbers of a bone's row: how it carries a point of the standing body (Skeleton.ts). */
const ROW = 12;

export class Hanging {

	private readonly numbers: NonNullable<PersonNumbers[ 'hangs' ]>;
	private readonly count: number;
	/** the knots where the cloth was made, how each goes with the body's bones, the way it faces there (along
	 * its row, out, down), and how much nearer to the skin it may come */
	private readonly made: Float32Array;
	private readonly bones: Uint16Array;
	private readonly shares: Float64Array;
	private readonly frames: Float64Array;
	private readonly free: Float64Array;
	/** the threads: the knots at both ends, the least and the most they are apart, that most at the frame's
	 * beginning and at its end, and how much of what they are too near is given back in a step */
	private readonly ends: Uint16Array;
	private readonly least: Float64Array;
	private readonly most: Float64Array;
	private readonly slack: Float64Array;
	private readonly taut: Float64Array;
	private readonly give: Float64Array;
	/** where the knots are, where they were a step before, and how far they went in it */
	private readonly at: Float64Array;
	private readonly was: Float64Array;
	private readonly went: Float64Array;
	/** where the body alone would have them: at the frame's beginning, at its end, in this step; there, how each is
	 * carried and which way is out; what pulls at it, and how strongly it is held */
	private readonly from: Float64Array;
	private readonly to: Float64Array;
	private readonly goal: Float64Array;
	private readonly carried: Float64Array;
	private readonly out: Float64Array;
	private readonly pull: Float64Array;
	private readonly hold: Float64Array;
	/** the hips and legs, where places lie to them at the frame's beginning, at its end and in this step, and how
	 * far over each part of them each knot has to stay */
	private readonly body: LowerBody;
	private readonly laid: Float64Array;
	private readonly lies: Float64Array;
	private readonly lie: Float64Array;
	private readonly low: Float64Array;
	/** how much of each is over the hips, not over the legs */
	private readonly high: Float64Array;
	private placed = false;
	private resting = false;

	/** `joints`: their names, in the order of the file's. */
	constructor( person: PersonFile, joints: string[] ) {

		const numbers = this.numbers = person.numbers.hangs!, { columns, rows, more } = numbers;
		const made = this.made = person.array( 'ring', 'float32' ), deep = person.array( 'ringDeep', 'float32' ), holds = person.array( 'ringHolds', 'uint16' );
		const count = this.count = columns * rows, wide = count * 3;
		this.bones = holds.map( ( h ) => h >> 10 );
		this.shares = Float64Array.from( holds, ( h ) => ( h & 1023 ) / 1023 );
		this.free = Float64Array.from( person.array( 'ringOver', 'float32' ), ( far, k ) => Math.max( far - deep[ k ] - NEAR, 0 ) );
		[ this.at, this.was, this.went, this.from, this.to, this.goal, this.out, this.pull ] = Array.from( { length: 8 }, () => new Float64Array( wide ) );
		this.hold = new Float64Array( count );
		this.carried = new Float64Array( count * ROW );
		this.frames = new Float64Array( count * 9 );
		for ( let k = 0; k < count; k ++ ) this.facing( made, k, this.frames, k * 9 );
		this.body = new LowerBody( person, joints );
		[ this.laid, this.lies, this.lie ] = Array.from( { length: 3 }, () => new Float64Array( PARTS.length * ROW ) );
		this.low = Float64Array.from( { length: count * PARTS.length }, ( _, n ) => deep[ Math.floor( n / PARTS.length ) ] + NEAR );
		// (as the person stands nothing pushes at it)
		const stands = new Float32Array( joints.length * ROW ).map( ( _, n ) => n % ROW % 5 === 0 ? 1 : 0 );
		this.body.lay( stands, 0, this.lie, 0 );
		for ( let k = 0; k < count; k ++ ) this.body.over( made, k * 3, this.lie, this.low, k * PARTS.length, this.frames, k * 9 + 3 );
		this.high = Float64Array.from( { length: count }, ( _, k ) => 1 - this.body.below( made, k * 3, this.lie ) );

		// (a row's cloth is longer than from knot to knot: it lies in folds, which open before it is taut, and
		// close with little to stop them)
		const ends: number[] = [], least: number[] = [], most: number[] = [], give: number[] = [];
		const thread = ( a: number, b: number, less: number, longer: number, back: number, length = apart( made, a, b ) ): void => {

			ends.push( a, b );
			least.push( length * less );
			most.push( length * longer );
			give.push( back );

		};
		for ( let i = 1; i < rows; i ++ ) for ( let j = 0; j < columns; j ++ ) {

			const k = i * columns + j, next = i * columns + ( j + 1 ) % columns, over = k - columns, loose = 1 + more[ i ];
			thread( over, k, 0.5, 1, 0.1 );
			thread( k, next, 0.6, loose, 0.1 );
			thread( over, next, 0.6, loose, 0.05 );
			thread( next - columns, k, 0.6, loose, 0.05 );
			thread( k, i * columns + ( j + 2 ) % columns, 0.5, loose, 0.03 );
			if ( i + 1 < rows ) thread( over, k + columns, 0.4, 1, 0.03 );

		}
		// (and none is further from the belt than its thread is long, however few the rounds)
		for ( let j = 0; j < columns; j ++ ) for ( let i = 2, length = apart( made, j, columns + j ); i < rows; i ++ ) {

			length += apart( made, ( i - 1 ) * columns + j, i * columns + j );
			thread( j, i * columns + j, 0, 1, 0, length );

		}
		this.ends = Uint16Array.from( ends );
		this.least = Float64Array.from( least );
		this.most = Float64Array.from( most );
		this.slack = new Float64Array( most.length );
		this.taut = new Float64Array( most.length );
		this.give = Float64Array.from( give );

	}

	/** Lets the cloth fall for `seconds`, in which the body went from where it last was to where `bones`
	 * (rows from the `at`-th number on) have it. A body set down somewhere, or posed while no time passes,
	 * is given the cloth at rest. */
	fall( bones: Float32Array, at: number, seconds: number ): void {

		const { from, to, ends, most, slack, taut, laid, lies } = this;
		from.set( to );
		slack.set( taut );
		laid.set( lies );
		this.carry( bones, at );
		this.body.lay( bones, at, lies, 0 );
		let moved = 0;
		for ( let n = 0; n < to.length; n ++ ) moved = Math.max( moved, Math.abs( to[ n ] - from[ n ] ) );
		if ( this.placed && moved < STILL && ( seconds === 0 || this.resting ) ) return;
		// (skin stretches where a joint is bent; so does the cloth over it, rather than be drawn through it)
		for ( let t = 0; t < most.length; t ++ ) taut[ t ] = Math.max( most[ t ], apart( to, ends[ t * 2 ], ends[ t * 2 + 1 ] ) );
		if ( this.placed && moved < JUMP && seconds > 0 ) {

			this.steps( Math.min( seconds, LONGEST ), DRAG );
			return;

		}
		from.set( to );
		slack.set( taut );
		laid.set( lies );
		this.at.set( to );
		this.was.set( to );
		this.steps( REST, SETTLING );
		this.placed = true;

	}

	/** Writes how each knot carries the cloth round it: rows from the `at`-th number on. */
	write( out: Float32Array, at: number ): void {

		const { count, made, frames, carried, numbers: { columns } } = this, x = this.at;
		for ( let k = 0; k < count; k ++ ) {

			const o = at + k * ROW, i = k * 3, f = k * 9;
			// (the belt is tied to the body)
			if ( k < columns ) {

				for ( let n = 0; n < ROW; n ++ ) out[ o + n ] = carried[ k * ROW + n ];
				continue;

			}
			this.facing( x, k, _frame, 0 );
			for ( let r = 0; r < 3; r ++ ) {

				let t = x[ i + r ];
				for ( let c = 0; c < 3; c ++ ) {

					const v = _frame[ r ] * frames[ f + c ] + _frame[ 3 + r ] * frames[ f + 3 + c ] + _frame[ 6 + r ] * frames[ f + 6 + c ];
					out[ o + r * 4 + c ] = v;
					t -= v * made[ i + c ];

				}
				out[ o + r * 4 + 3 ] = t;

			}

		}

	}

	/** Writes where places lie to the hips and legs, for what lies between the knots (LowerBody.ts, `lay`). */
	writeBody( out: Float32Array, at: number ): void {

		out.set( this.lies, at );

	}

	/** Where the body alone would have each knot, and what pulls at it there. */
	private carry( bones: Float32Array, at: number ): void {

		const { count, shares, made, frames, carried, to, out, pull, hold } = this;
		for ( let k = 0; k < count; k ++ ) {

			const o = k * ROW, i = k * 3, f = k * 9 + 3;
			for ( let n = 0; n < ROW; n ++ ) {

				let v = 0;
				for ( let b = k * 4; b < k * 4 + 4; b ++ ) v += shares[ b ] * bones[ at + this.bones[ b ] * ROW + n ];
				carried[ o + n ] = v;

			}
			let size = 0;
			for ( let r = 0; r < 3; r ++ ) {

				const x = carried[ o + r * 4 ], y = carried[ o + r * 4 + 1 ], z = carried[ o + r * 4 + 2 ];
				to[ i + r ] = x * made[ i ] + y * made[ i + 1 ] + z * made[ i + 2 ] + carried[ o + r * 4 + 3 ];
				out[ i + r ] = x * frames[ f ] + y * frames[ f + 1 ] + z * frames[ f + 2 ];
				size += out[ i + r ] * out[ i + r ];

			}
			for ( let r = 0; r < 3; r ++ ) out[ i + r ] /= Math.sqrt( size ) || 1;
			// (what was up where it was made, as it lies now)
			const x = carried[ o + 1 ], y = carried[ o + 5 ], z = carried[ o + 9 ], long = Math.sqrt( x * x + y * y + z * z ) || 1, stands = Math.max( y / long, 0 );
			pull[ i ] = GRAVITY * stands * x / long;
			pull[ i + 1 ] = GRAVITY * ( stands * y / long - 1 );
			pull[ i + 2 ] = GRAVITY * stands * z / long;
			hold[ k ] = LAID + ( HANGS - LAID ) * stands;

		}

	}

	private steps( seconds: number, drag: number ): void {

		const { at, was, went, from, to, goal, pull, hold, count, numbers: { columns } } = this;
		const n = Math.ceil( seconds / STEP - 0.01 ), h = seconds / n, keep = Math.exp( - drag * h ), hh = h * h, alike = 1 - Math.exp( - ALIKE * h );
		for ( let s = 1; s <= n; s ++ ) {

			const part = s / n;
			for ( let i = 0; i < went.length; i ++ ) went[ i ] = at[ i ] - was[ i ];
			for ( let k = 0; k < count; k ++ ) {

				const j = k % columns, left = ( j === 0 ? columns - 1 : - 1 ) * 3, right = ( j === columns - 1 ? 1 - columns : 1 ) * 3, under = k + columns < count ? columns * 3 : - columns * 3;
				for ( let i = k * 3; i < k * 3 + 3; i ++ ) {

					const x = at[ i ], g = goal[ i ] = from[ i ] + ( to[ i ] - from[ i ] ) * part;
					if ( k < columns ) {

						// (the belt goes with the body)
						was[ i ] = x;
						at[ i ] = g;
						continue;

					}
					const beside = ( went[ i + left ] + went[ i + right ] + went[ i - columns * 3 ] + went[ i + under ] ) / 4;
					at[ i ] = x + ( went[ i ] + ( beside - went[ i ] ) * alike ) * keep + hh * ( pull[ i ] + hold[ k ] * ( g - x ) );
					was[ i ] = x;

				}

			}
			for ( let i = 0; i < this.lie.length; i ++ ) this.lie[ i ] = this.laid[ i ] + ( this.lies[ i ] - this.laid[ i ] ) * part;
			this.draw( part );
			this.leave( hh * GRAVITY, 1 / n );

		}
		let far = 0;
		for ( let i = columns * 3; i < at.length; i ++ ) far = Math.max( far, Math.abs( at[ i ] - was[ i ] ) );
		this.resting = far < STILL;

	}

	/** Threads that are too long are drawn together, and those too short pushed apart a little. `part`: how
	 * much of the frame has gone. */
	private draw( part: number ): void {

		const { at, ends, least, slack, taut, give, numbers: { columns } } = this;
		for ( let t = 0; t < taut.length; t ++ ) {

			const a = ends[ t * 2 ], p = a * 3, q = ends[ t * 2 + 1 ] * 3;
			const x = at[ q ] - at[ p ], y = at[ q + 1 ] - at[ p + 1 ], z = at[ q + 2 ] - at[ p + 2 ], d = Math.sqrt( x * x + y * y + z * z ), longest = slack[ t ] + ( taut[ t ] - slack[ t ] ) * part;
			const off = d > longest ? d - longest : d < least[ t ] ? ( d - least[ t ] ) * give[ t ] : 0;
			if ( off === 0 || d === 0 ) continue;
			// (the belt does not give way)
			const first = a < columns ? 0 : off / d / 2, second = off / d - first;
			at[ p ] += x * first;
			at[ p + 1 ] += y * first;
			at[ p + 2 ] += z * first;
			at[ q ] -= x * second;
			at[ q + 1 ] -= y * second;
			at[ q + 2 ] -= z * second;

		}

	}

	/** Knots under the skin, which below each bulges as a ball under where the body has it, or in the hips and legs are
	 * put out of it and held there by their weight (how far that would carry them in a step); none goes under
	 * the ground. `part`: how much of the frame's way the body goes in a step. */
	private leave( weight: number, part: number ): void {

		const { at, was, from, to, goal, out, free, high, frames, body, lie, low, count, numbers: { columns } } = this;
		for ( let k = columns; k < count; k ++ ) {

			const i = k * 3, deep = free[ k ] + ROUND, ox = out[ i ], oy = out[ i + 1 ], oz = out[ i + 2 ];
			let x = at[ i ] - goal[ i ] + ox * deep, y = at[ i + 1 ] - goal[ i + 1 ] + oy * deep, z = at[ i + 2 ] - goal[ i + 2 ] + oz * deep;
			const under = Math.max( ROUND - BULGE - x * ox - y * oy - z * oz, 0 );
			x += ox * under;
			y += oy * under;
			z += oz * under;
			const off = Math.max( ROUND / Math.sqrt( x * x + y * y + z * z ) - 1, 0 );
			_place[ 0 ] = at[ i ] + ( x * off + ox * under ) * high[ k ];
			_place[ 1 ] = at[ i + 1 ] + ( y * off + oy * under ) * high[ k ];
			_place[ 2 ] = at[ i + 2 ] + ( z * off + oz * under ) * high[ k ];
			body.put( _place, lie, low, k * PARTS.length, frames, k * 9 + 3 );
			const px = _place[ 0 ] - at[ i ], py = _place[ 1 ] - at[ i + 1 ], pz = _place[ 2 ] - at[ i + 2 ], lack = Math.sqrt( px * px + py * py + pz * pz );
			if ( lack > 0 ) {

				const nx = px / lack, ny = py / lack, nz = pz / lack;
				// (how it goes over the skin, which goes itself; put out, it does not fly on)
				let sx = at[ i ] - was[ i ] - ( to[ i ] - from[ i ] ) * part, sy = at[ i + 1 ] - was[ i + 1 ] - ( to[ i + 1 ] - from[ i + 1 ] ) * part, sz = at[ i + 2 ] - was[ i + 2 ] - ( to[ i + 2 ] - from[ i + 2 ] ) * part;
				const along = sx * nx + sy * ny + sz * nz, on = Math.max( along + lack, 0 );
				sx -= nx * along;
				sy -= ny * along;
				sz -= nz * along;
				const slip = Math.sqrt( sx * sx + sy * sy + sz * sz ), held = slip > 0 ? Math.min( 1, FRICTION * Math.min( lack, weight ) / slip ) : 0;
				at[ i ] += px - sx * held;
				at[ i + 1 ] += py - sy * held;
				at[ i + 2 ] += pz - sz * held;
				was[ i ] += nx * on;
				was[ i + 1 ] += ny * on;
				was[ i + 2 ] += nz * on;

			}
			if ( at[ i + 1 ] < NEAR ) {

				at[ i + 1 ] = NEAR;
				was[ i ] = at[ i ];
				was[ i + 2 ] = at[ i + 2 ];

			}

		}

	}

	/** The way the cloth faces at a knot: along its row, out of it, down, as rows from the `o`-th number on. */
	private facing( p: ArrayLike<number>, k: number, out: Float64Array, o: number ): void {

		const { columns, rows } = this.numbers, i = Math.floor( k / columns ), j = k % columns;
		const left = ( i * columns + ( j + columns - 1 ) % columns ) * 3, right = ( i * columns + ( j + 1 ) % columns ) * 3;
		const over = ( Math.max( i - 1, 0 ) * columns + j ) * 3, under = ( Math.min( i + 1, rows - 1 ) * columns + j ) * 3;
		let ax = p[ right ] - p[ left ], ay = p[ right + 1 ] - p[ left + 1 ], az = p[ right + 2 ] - p[ left + 2 ];
		const bx = p[ under ] - p[ over ], by = p[ under + 1 ] - p[ over + 1 ], bz = p[ under + 2 ] - p[ over + 2 ];
		let nx = by * az - bz * ay, ny = bz * ax - bx * az, nz = bx * ay - by * ax;
		const a = 1 / Math.max( Math.sqrt( ax * ax + ay * ay + az * az ), 1e-9 ), n = 1 / Math.max( Math.sqrt( nx * nx + ny * ny + nz * nz ), 1e-9 );
		ax *= a;
		ay *= a;
		az *= a;
		nx *= n;
		ny *= n;
		nz *= n;
		out[ o ] = ax;
		out[ o + 1 ] = ay;
		out[ o + 2 ] = az;
		out[ o + 3 ] = nx;
		out[ o + 4 ] = ny;
		out[ o + 5 ] = nz;
		out[ o + 6 ] = ay * nz - az * ny;
		out[ o + 7 ] = az * nx - ax * nz;
		out[ o + 8 ] = ax * ny - ay * nx;

	}

}

const _frame = new Float64Array( 9 ), _place = new Float64Array( 3 );

function apart( p: ArrayLike<number>, a: number, b: number ): number {

	const x = p[ a * 3 ] - p[ b * 3 ], y = p[ a * 3 + 1 ] - p[ b * 3 + 1 ], z = p[ a * 3 + 2 ] - p[ b * 3 + 2 ];
	return Math.sqrt( x * x + y * y + z * z );

}

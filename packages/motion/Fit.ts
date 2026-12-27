import { COUNT, J, PARENT } from './Skeleton.ts';
import { from, fromVector, mul, normalize, partOf, seenFrom, toVector, turn, wrap, type Floats } from './quat.ts';
import type { Moment } from './Shown.ts';

// A body fitted to all that is asked of it at once: the least it has to change of the captured pose.
//
// A figure is not the person who was captured. Its arms are shorter, its chest is deeper, the thing it lifts is
// another; so the same turns put a hand in a thigh and a knee in the chest, and what is put right in one place after
// another puts the last one wrong again. Here nothing is put right in turn. Every wish is a row of one system (a foot
// is to stand there, a hand to lie on that, two parts to stay out of each other), every joint gives way to all of them
// as easily as a person's does, and the system is solved for the whole body, what it holds included. So a load that
// comes at the knees goes ahead a little, the arms go with it and the back gives, each by its share, as nobody had to
// say.
//
// What is solved for is the change from the pose given (`start`), which dies away when nothing asks for it: with no
// wish the body moves exactly as captured. It dies away no quicker than a body part goes at ease (`EASY`), however
// far it is, so that letting go of a thing is not a jerk. Each frame is fitted by itself: how the change goes from one
// to the next as it is seen is Shown.ts's.
//
// It is Gauss-Newton on the joints' turns with each joint's change weighed (damped least squares; Buss, "Introduction to
// Inverse Kinematics with Jacobian Transpose, Pseudoinverse and Damped Least Squares Methods", 2009), begun from the
// last frame's answer. A step after which more is amiss than before it is taken back by half. Lengths are in legs.

/** the joints that turn in it: a foot keeps the turn it has, whatever it hangs from, as it lies on the ground */
const TURNS: readonly number[] = Array.from( { length: COUNT }, ( _, j ) => j ).filter( ( j ) => ! [ J.leftFoot, J.leftToes, J.rightFoot, J.rightToes ].includes( j as never ) );
/** unknowns: where the hips are, the joints' turns, and where the thing held is and how it is turned */
const BLOCKS = 1 + TURNS.length, ALL = BLOCKS + 2, N = ALL * 3;
/** the thing's own two, as a joint is named: what goes with it goes with neither of the body's */
export const THING = - 1;
/** each joint's unknown, and those that move what goes with a joint: its own and all it hangs from */
const BLOCK: readonly number[] = Array.from( { length: COUNT }, ( _, j ) => TURNS.indexOf( j ) + 1 );
const CHAIN: readonly ( readonly number[] )[] = Array.from( { length: COUNT }, ( _, j ) => {

	const out: number[] = [];
	for ( let k = j; k >= 0; k = PARENT[ k ] ) if ( BLOCK[ k ] ) out.push( k );
	return out;

} );

/** what a joint's change costs, a radian of it (and a leg's length of the hips' way): what of the body gives way first.
 * An arm does before a back, and a wrist no more than an elbow. */
const COSTS: Readonly<Record<number, number>> = {
	[ J.hips ]: 4, [ J.spine ]: 2.4, [ J.chest ]: 2.4, [ J.neck ]: 1.2, [ J.head ]: 1.2,
	...Object.fromEntries( [ J.leftShoulder, J.rightShoulder ].flatMap( ( s ) => [ [ s, 2.5 ], [ s + 1, 0.5 ], [ s + 2, 0.4 ], [ s + 3, 0.6 ] ] ) ),
	...Object.fromEntries( [ J.leftUpperLeg, J.rightUpperLeg ].flatMap( ( s ) => [ [ s, 0.4 ], [ s + 1, 0.3 ] ] ) ),
};
const WAY = [ 14, 18, 14 ] as const;
/** how much it matters, against that, that two things stay out of each other */
export const OUT = 900;
/** and of a knee any way but the one it bends, and of an elbow out of its plane: nearly none */
const STIFF = 400;
const HINGES: Readonly<Record<number, readonly [ number, number, number ]>> = { [ J.leftLowerArm ]: [ 0, - 1, 0 ], [ J.rightLowerArm ]: [ 0, 1, 0 ], [ J.leftLowerLeg ]: [ 1, 0, 0 ], [ J.rightLowerLeg ]: [ 1, 0, 0 ] };
/** how far a knee and an elbow bend, how far they stay bent where the captured one is (nearer to straight the least shift of
 * its end would jerk it), how far a wrist bends, and what it costs to go further; and how far an arm turns about its length, from
 * the upper arm to the hand, either way (`rolledOf`; rad) */
const FOLDS = 2.55, OPENS = 0.35, WRIST = 0.95, LIMIT = 300;
export const SPAN = 2.1;
/** how near to the opposite of where it is to point something no longer tends there by the shorter way (rad) */
const TURNS_OVER = 0.5;
/** the quickest a part of the body goes back to the captured pose (legs a second), and the seconds in which it is half
 * way there at the least */
const EASY = 0.8, SOON = 0.07;
/** the parts whose way back is looked at */
const ENDS = [ J.hips, J.head, J.leftLowerArm, J.leftHand, J.rightLowerArm, J.rightHand, J.leftLowerLeg, J.rightLowerLeg ];
/** the furthest a joint turns in one round (rad) */
const MOST = 0.4;
/** from how far on what is to stay out of something begins to give way to it (legs), and as far in it does wholly */
export const SOFT = 0.012;
/** rounds a frame at the most, and at first; how little is changed (rad, legs) by one after which there is no other; how
 * many times as much may be amiss after one as before it, and how often it is taken back by half where that is more */
const ROUNDS = 6, FIRST = 12, ENOUGH = 0.01, WORSE = 1.02, HALVES = 2;

/** no change of any joint */
const STILL: Readonly<Float64Array> = Float64Array.from( { length: COUNT * 4 }, ( _, i ) => i % 4 === 3 ? 1 : 0 ), still = () => STILL.slice();

export class Fit {

	/** the pose as it is fitted: each joint's turn and place */
	turns: Float32Array = new Float32Array( COUNT * 4 );
	places: Float32Array = new Float32Array( COUNT * 3 );
	/** where the thing held is and how it is turned, while it is fitted too (`holds`) */
	readonly at = new Float64Array( 3 );
	readonly turned = Float64Array.of( 0, 0, 0, 1 );
	holds = false;
	/** what the thing's change costs: a leg's length of its way, a radian of its tilt, and of its turning about the way up; and
	 * how much it matters that it is off where it would be by no more than `to`, whatever it was */
	readonly heavy = Float64Array.of( 3, 1, 1 );
	readonly to = new Float64Array( 6 );
	firm = 0;
	// the pose it begins from: its joints' turns (`laidOver`) and places
	private readonly local = new Float64Array( COUNT * 4 );
	private readonly before = new Float64Array( COUNT * 3 );
	private offsets: ArrayLike<number> = [];
	// what is changed of it: each joint's turn, seen from its parent, and the hips' way; and what of that would be left by itself
	private readonly change = still();
	private readonly rest = still();
	readonly way = new Float64Array( 3 );
	private readonly wayRest = new Float64Array( 3 );
	// the same of the thing: where it would be, and its way and its turn from there
	private readonly wish = new Float64Array( 7 );
	readonly off = new Float64Array( 6 );
	private readonly offRest = new Float64Array( 6 );
	private had = false;
	private readonly H = new Float64Array( N * N );
	private readonly g = new Float64Array( N );
	// the row being written, and which of the unknowns are in it
	private readonly row = new Float64Array( N );
	private readonly used: number[] = [];
	private readonly uses = new Uint8Array( ALL );
	private idle = true;
	private far = 0;
	// how much is amiss, all told, in the pose the rows were last written for, and whether that is all they were written for;
	// the last step, and what was changed before it
	private amiss = 0;
	private weighs = false;
	private readonly last = new Float64Array( N );
	private readonly begun = new Float64Array( COUNT * 4 + 9 );

	reset(): void {

		this.change.set( STILL );
		for ( const a of [ this.way, this.off ] ) a.fill( 0 );
		this.idle = true;
		this.had = false;
		this.far = 0;

	}

	/** The pose to be fitted (its joints' turns and places), of a body with these bones; what the last step changed is
	 * laid over it, less what of that has died away in `dt` seconds. `thing`: the middle of what is fitted with it and its
	 * turn, if nothing stood in its way. */
	start( dt: number, turns: Float32Array, places: Float32Array, offsets: ArrayLike<number>, thing: { mid: ArrayLike<number>; turned: ArrayLike<number> } | null ): void {

		const { local, before, change, rest, way, wayRest, wish, off, offRest } = this, half = Math.max( this.far * Math.LN2 / EASY, SOON ), left = 2 ** ( - dt / half );
		this.holds = thing !== null;
		if ( ! this.holds || ! this.had ) off.fill( 0 );
		this.had = this.holds;
		// (as much as it costs to be off the captured pose, and as much more as has it die away so when nothing asks for it)
		this.stiff = 1 / Math.max( 1 - left, 1e-3 );
		this.turns = turns;
		this.places = places;
		this.offsets = offsets;
		before.set( places );
		for ( let j = 0; j < COUNT; j ++ ) {

			if ( PARENT[ j ] < 0 || ! BLOCK[ j ] ) for ( let k = 0; k < 4; k ++ ) local[ j * 4 + k ] = turns[ j * 4 + k ];
			else from( local, j * 4, turns, PARENT[ j ] * 4, turns, j * 4 );

		}
		if ( ! this.idle ) for ( const j of TURNS ) partOf( change, j * 4, change, j * 4, left );
		rest.set( change );
		for ( let k = 0; k < 3; k ++ ) wayRest[ k ] = way[ k ] *= left;
		if ( thing ) {

			for ( let k = 0; k < 6; k ++ ) offRest[ k ] = off[ k ] *= left;
			for ( let k = 0; k < 3; k ++ ) wish[ k ] = thing.mid[ k ];
			for ( let k = 0; k < 4; k ++ ) wish[ 3 + k ] = thing.turned[ k ];
			this.lie();

		}
		if ( ! this.idle ) this.pose();

	}

	// the thing as far off where it would be as it now is
	private lie(): void {

		const { at, turned, wish, off } = this;
		for ( let k = 0; k < 3; k ++ ) at[ k ] = wish[ k ] + off[ k ];
		fromVector( _q, 0, off, 3 );
		mul( turned, 0, _q, 0, wish, 3 );
		normalize( turned, 0 );

	}

	/** Fit the pose. `ask` writes the rows (`pull`, `spin`, `end`) for the pose as it then is, and is asked again each
	 * round; `keep` those for what is to stay as it is while anything else is asked. Returns whether anything of the
	 * pose given is changed. */
	solve( ask: () => void, keep: () => void, first = false ): boolean {

		const { H, g, last } = this, n = ( this.holds ? ALL : BLOCKS ) * 3;
		let least = Infinity, halves = 0, looked = false;
		for ( let round = first ? FIRST : ROUNDS; round > 0 && ! looked; round -- ) {

			for ( let i = 0; i < n; i ++ ) H.fill( 0, i * N, i * N + i + 1 );
			g.fill( 0 );
			if ( ! this.rows( ask, keep ) ) return false;
			if ( halves < HALVES && this.amiss > least * WORSE ) {

				this.back( n );
				halves ++;
				continue;

			}
			least = this.amiss;
			halves = 0;
			this.begins();
			if ( ! solved( H, g, n ) ) break;
			let most = 0;
			for ( let i = 0; i < n; i ++ ) most = Math.max( most, Math.abs( g[ i ] ) );
			for ( let i = 0; i < n; i ++ ) last[ i ] = g[ i ] * Math.min( MOST / most, 1 );
			this.step();
			looked = most < ENOUGH;

		}
		// (nobody has looked at what the last one made of it)
		this.weighs = true;
		for ( ; ! looked && halves < HALVES; halves ++ ) {

			this.rows( ask, keep );
			if ( ( looked = this.amiss <= least * WORSE ) ) break;
			this.back( n );

		}
		this.weighs = false;
		this.measure();
		return true;

	}

	// all that is asked of the pose as it now is; returns whether that is anything
	private rows( ask: () => void, keep: () => void ): boolean {

		this.asked = this.amiss = 0;
		ask();
		if ( ! this.asked && this.idle && ! this.holds ) return false;
		keep();
		this.limits();
		this.costs();
		return true;

	}

	// what is changed as a step begins, kept
	private begins(): void {

		const { begun, change, way, off } = this;
		begun.set( change );
		begun.set( way, COUNT * 4 );
		begun.set( off, COUNT * 4 + 3 );

	}

	// the last step taken back, and half of it taken
	private back( n: number ): void {

		const { begun, change, way, off, last } = this;
		for ( let i = 0; i < change.length; i ++ ) change[ i ] = begun[ i ];
		for ( let k = 0; k < 3; k ++ ) way[ k ] = begun[ COUNT * 4 + k ];
		for ( let k = 0; k < 6; k ++ ) off[ k ] = begun[ COUNT * 4 + 3 + k ];
		if ( this.holds ) this.lie();
		this.pose();
		for ( let i = 0; i < n; i ++ ) last[ i ] /= 2;
		this.step();

	}

	/** What it began from and what it changed of that, into a moment. */
	tell( { local, hips, change }: Moment ): void {

		local.set( this.local );
		for ( let k = 0; k < 3; k ++ ) hips[ k ] = this.before[ k ];
		change.set( this.change );
		change.set( this.way, COUNT * 4 );
		for ( let k = 0; k < 3; k ++ ) change[ COUNT * 4 + 3 + k ] = this.off[ k ];
		fromVector( change, COUNT * 4 + 6, this.off, 3 );

	}

	private asked = 0;
	private stiff = 1;

	// ---- a row: how much what it speaks of changes with each unknown

	/** What goes with a joint (or the thing) at the point `x, y, z` moves along `way`, `by` times that. */
	pull( joint: number, x: number, y: number, z: number, way: ArrayLike<number>, by: number ): void {

		const { row, places, at } = this, a = way[ 0 ] * by, b = way[ 1 ] * by, c = way[ 2 ] * by;
		if ( joint === THING ) {

			this.on( BLOCKS );
			this.on( BLOCKS + 1 );
			const o = BLOCKS * 3, X = x - at[ 0 ], Y = y - at[ 1 ], Z = z - at[ 2 ];
			row[ o ] += a;
			row[ o + 1 ] += b;
			row[ o + 2 ] += c;
			row[ o + 3 ] += Y * c - Z * b;
			row[ o + 4 ] += Z * a - X * c;
			row[ o + 5 ] += X * b - Y * a;
			return;

		}
		this.on( 0 );
		row[ 0 ] += a;
		row[ 1 ] += b;
		row[ 2 ] += c;
		// (a foot keeps its turn: all of it goes as its joint does)
		if ( ! BLOCK[ joint ] ) {

			const foot = joint === J.leftToes ? J.leftFoot : joint === J.rightToes ? J.rightFoot : joint;
			x = places[ foot * 3 ];
			y = places[ foot * 3 + 1 ];
			z = places[ foot * 3 + 2 ];

		}
		for ( const j of CHAIN[ joint ] ) {

			const o = BLOCK[ j ] * 3, X = x - places[ j * 3 ], Y = y - places[ j * 3 + 1 ], Z = z - places[ j * 3 + 2 ];
			this.on( BLOCK[ j ] );
			row[ o ] += Y * c - Z * b;
			row[ o + 1 ] += Z * a - X * c;
			row[ o + 2 ] += X * b - Y * a;

		}

	}

	/** What goes with a joint (or the thing) turns about `axis`, `by` times that. */
	spin( joint: number, axis: ArrayLike<number>, by: number ): void {

		const { row } = this, add = ( block: number ) => {

			this.on( block );
			for ( let k = 0; k < 3; k ++ ) row[ block * 3 + k ] += axis[ k ] * by;

		};
		if ( joint === THING ) add( BLOCKS + 1 );
		else for ( const j of CHAIN[ joint ] ) add( BLOCK[ j ] );

	}

	/** The end of a row: what it speaks of is `off` where it is to be, which matters by `weight`. */
	end( off: number, weight: number ): void {

		const { row, used, uses, H, g } = this, { length } = used;
		this.asked ++;
		this.amiss += weight * off * off;
		if ( ! this.weighs ) used.sort( ( a, b ) => a - b );
		for ( let p = 0; p < length && ! this.weighs; p ++ ) {

			const a = used[ p ] * 3;
			for ( let i = a; i < a + 3; i ++ ) {

				const v = row[ i ] * weight;
				g[ i ] += v * off;
				if ( ! v ) continue;
				for ( let q = 0; q <= p; q ++ ) {

					const b = used[ q ] * 3, o = i * N + b;
					H[ o ] += v * row[ b ];
					H[ o + 1 ] += v * row[ b + 1 ];
					H[ o + 2 ] += v * row[ b + 2 ];

				}

			}

		}
		for ( const b of used ) {

			row[ b * 3 ] = row[ b * 3 + 1 ] = row[ b * 3 + 2 ] = 0;
			uses[ b ] = 0;

		}
		used.length = 0;

	}

	/** The end of a row whose value, now `over`, is to be 0 or more, which matters by `weight`. It gives way from `SOFT` on,
	 * the more the nearer it is, so that nothing is stopped short; a row that is further off is not to be written. */
	keep( over: number, weight: number ): void {

		const near = ( SOFT - over ) / SOFT / 2;
		if ( near >= 1 ) this.end( over, weight );
		else this.end( - near * SOFT, weight * near * near );

	}

	private on( block: number ): void {

		if ( this.uses[ block ] ) return;
		this.uses[ block ] = 1;
		this.used.push( block );

	}

	/** A point that goes with a joint (or the thing) is to be `x, y, z` further on: three rows. */
	bring( joint: number, at: ArrayLike<number>, x: number, y: number, z: number, weight: number ): void {

		this.pull( joint, at[ 0 ], at[ 1 ], at[ 2 ], X, 1 );
		this.end( - x, weight );
		this.pull( joint, at[ 0 ], at[ 1 ], at[ 2 ], Y, 1 );
		this.end( - y, weight );
		this.pull( joint, at[ 0 ], at[ 1 ], at[ 2 ], Z, 1 );
		this.end( - z, weight );

	}

	/** A joint (or the thing) is to be turned as `to` (three rows): seen from the `on` one as it now is, if there is one. */
	face( joint: number, now: ArrayLike<number>, i: number, to: ArrayLike<number>, o: number, weight: number ): void {

		for ( let k = 0; k < 4; k ++ ) _q[ k ] = k < 3 ? - to[ o + k ] : to[ o + k ];
		mul( _q, 0, now, i, _q, 0 );
		toVector( _e, 0, _q, 0 );
		for ( let k = 0; k < 3; k ++ ) {

			this.spin( joint, AXES[ k ], 1 );
			this.end( _e[ k ], weight );

		}

	}

	/** A way that goes with a joint (or the thing), now `now`, is to be `to` (unit vectors): two rows. The nearer it is to
	 * the opposite, from where it would as soon come round by the other side, the less that matters. */
	aim( joint: number, now: ArrayLike<number>, to: ArrayLike<number>, weight: number ): void {

		const x = now[ 1 ] * to[ 2 ] - now[ 2 ] * to[ 1 ], y = now[ 2 ] * to[ 0 ] - now[ 0 ] * to[ 2 ], z = now[ 0 ] * to[ 1 ] - now[ 1 ] * to[ 0 ], sine = Math.hypot( x, y, z );
		const angle = Math.atan2( sine, now[ 0 ] * to[ 0 ] + now[ 1 ] * to[ 1 ] + now[ 2 ] * to[ 2 ] ), by = weight * Math.min( ( Math.PI - angle ) / TURNS_OVER, 1 );
		if ( by < 1e-6 ) return;
		if ( sine > 1e-6 ) {

			_a[ 0 ] = x / sine;
			_a[ 1 ] = y / sine;
			_a[ 2 ] = z / sine;

		} else {

			// (any way square to it)
			const k = Math.abs( now[ 0 ] ) < 0.6 ? 0 : 1, on = now[ k ], l = Math.sqrt( 1 - on * on );
			for ( let n = 0; n < 3; n ++ ) _a[ n ] = ( ( n === k ? 1 : 0 ) - now[ n ] * on ) / l;

		}
		_b[ 0 ] = now[ 1 ] * _a[ 2 ] - now[ 2 ] * _a[ 1 ];
		_b[ 1 ] = now[ 2 ] * _a[ 0 ] - now[ 0 ] * _a[ 2 ];
		_b[ 2 ] = now[ 0 ] * _a[ 1 ] - now[ 1 ] * _a[ 0 ];
		this.spin( joint, _a, 1 );
		this.end( - angle, by );
		this.spin( joint, _b, 1 );
		this.end( 0, by );

	}

	// ---- the solving

	// No knee bends the wrong way or further than one does, nor an elbow, which bends in its plane alone; no wrist does, and
	// no arm is turned about its length further: but for how far the captured one does.
	private limits(): void {

		const { turns, local } = this;
		for ( const shin of [ J.leftLowerLeg, J.rightLowerLeg ] ) {

			const over = past( kneeOf( turns, shin ), bentOf( local, shin * 4 ) );
			if ( ! over ) continue;
			turn( _h, 0, turns, PARENT[ shin ] * 4, X, 0 );
			this.about( shin, _h );
			this.end( over, LIMIT );

		}
		for ( const hand of [ J.leftHand, J.rightHand ] ) {

			const fore = hand - 1, upper = hand - 2, side = hand === J.leftHand ? 1 : - 1;
			from( _q, 0, turns, fore * 4, turns, hand * 4 );
			from( _r, 0, turns, upper * 4, turns, fore * 4 );
			// how far the hand is bent from the forearm, and about what
			const c = Math.hypot( _q[ 0 ], _q[ 3 ] ), y = ( _q[ 1 ] * _q[ 3 ] - _q[ 2 ] * _q[ 0 ] ) / ( c || 1 ), z = ( _q[ 2 ] * _q[ 3 ] + _q[ 1 ] * _q[ 0 ] ) / ( c || 1 ), sine = Math.hypot( y, z ), bent = 2 * Math.atan2( sine, c );
			const over = bent - Math.max( WRIST, 2 * Math.acos( Math.min( Math.hypot( local[ hand * 4 ], local[ hand * 4 + 3 ] ), 1 ) ) );
			if ( over > 0 ) {

				_l[ 0 ] = 0;
				_l[ 1 ] = y / sine;
				_l[ 2 ] = z / sine;
				turn( _l, 0, turns, fore * 4, _l, 0 );
				this.about( hand, _l );
				this.end( over, LIMIT );

			}
			// how far the hand is turned about the arm's length, from the upper arm on
			const rolled = rollOf( _q, 0 ) + rollOf( _r, 0 ), most = Math.max( SPAN, Math.abs( rollOf( local, hand * 4 ) + rollOf( local, fore * 4 ) ) ), round = Math.abs( rolled ) - most;
			turn( _l, 0, turns, fore * 4, X, 0 );
			if ( round > 0 ) {

				this.about( fore, _l );
				this.about( hand, _l );
				this.end( round * Math.sign( rolled ), LIMIT );

			}
			// (which way the forearm goes from the upper arm: ahead of it, or it bends the wrong way)
			const amiss = past( elbowOf( _r, 0, side ), Math.max( elbowOf( local, fore * 4, side ), 0 ) );
			turn( _h, 0, turns, upper * 4, HINGES[ fore ], 0 );
			if ( amiss ) {

				this.about( fore, _h );
				this.end( amiss, LIMIT );

			}
			turn( _l, 0, turns, fore * 4, X, 0 );
			turn( _e, 0, local, fore * 4, X, 0 );
			const out = _l[ 0 ] * _h[ 0 ] + _l[ 1 ] * _h[ 1 ] + _l[ 2 ] * _h[ 2 ] - _e[ 1 ] * HINGES[ fore ][ 1 ];
			_e[ 0 ] = _l[ 1 ] * _h[ 2 ] - _l[ 2 ] * _h[ 1 ];
			_e[ 1 ] = _l[ 2 ] * _h[ 0 ] - _l[ 0 ] * _h[ 2 ];
			_e[ 2 ] = _l[ 0 ] * _h[ 1 ] - _l[ 1 ] * _h[ 0 ];
			this.about( fore, _e );
			this.end( out, STIFF );

		}

	}

	// a joint alone turns about `axis`, against its parent
	private about( joint: number, axis: ArrayLike<number> ): void {

		const o = BLOCK[ joint ] * 3;
		this.on( BLOCK[ joint ] );
		for ( let k = 0; k < 3; k ++ ) this.row[ o + k ] += axis[ k ];

	}

	// what each joint's change costs, from what would be left of it by itself
	private costs(): void {

		const { H, g, turns, change, rest, way, wayRest, off, offRest, heavy, to, firm, stiff } = this;
		for ( let k = 0; k < 3; k ++ ) {

			const d = way[ k ] - wayRest[ k ];
			H[ k * N + k ] += WAY[ k ] * stiff;
			g[ k ] += WAY[ k ] * stiff * d;
			this.amiss += WAY[ k ] * stiff * d * d;

		}
		for ( const j of TURNS ) {

			const o = BLOCK[ j ] * 3, c = j * 4, cost = COSTS[ j ] * stiff, p = PARENT[ j ], hinge = HINGES[ j ];
			for ( let k = 0; k < 4; k ++ ) _q[ k ] = k < 3 ? - rest[ c + k ] : rest[ c + k ];
			mul( _q, 0, change, c, _q, 0 );
			toVector( _e, 0, _q, 0 );
			if ( p >= 0 ) turn( _e, 0, turns, p * 4, _e, 0 );
			for ( let k = 0; k < 3; k ++ ) {

				H[ ( o + k ) * N + o + k ] += cost;
				g[ o + k ] += cost * _e[ k ];
				this.amiss += cost * _e[ k ] * _e[ k ];

			}
			// (a knee turns about its hinge alone; an elbow about its forearm's length too: `limits`)
			if ( ! hinge?.[ 0 ] ) continue;
			toVector( _e, 0, change, c );
			turn( _e, 0, turns, p * 4, _e, 0 );
			turn( _h, 0, turns, p * 4, hinge, 0 );
			for ( let a = 0; a < 3; a ++ ) for ( let b = 0; b < 3; b ++ ) {

				const s = STIFF * ( ( a === b ? 1 : 0 ) - _h[ a ] * _h[ b ] );
				if ( b <= a ) H[ ( o + a ) * N + o + b ] += s;
				g[ o + a ] += s * _e[ b ];
				this.amiss += s * _e[ a ] * _e[ b ];

			}

		}
		if ( ! this.holds ) return;
		const o = BLOCKS * 3;
		for ( let k = 0; k < 3; k ++ ) {

			for ( let i = k; i < 6; i += 3 ) {

				const by = heavy[ i < 3 ? 0 : k === 1 ? 2 : 1 ] * stiff, d = off[ i ] - offRest[ i ], e = off[ i ] - to[ i ];
				H[ ( o + i ) * N + o + i ] += by + firm;
				g[ o + i ] += by * d + firm * e;
				this.amiss += by * d * d + firm * e * e;

			}

		}

	}

	// a step (`last`) laid over the pose
	private step(): void {

		const { last, turns, change, way, off } = this;
		for ( let k = 0; k < 3; k ++ ) way[ k ] -= last[ k ];
		// (from the ends of the limbs in: each is seen from its parent as that was)
		for ( let i = TURNS.length - 1; i >= 0; i -- ) {

			const j = TURNS[ i ], o = BLOCK[ j ] * 3, p = PARENT[ j ];
			for ( let k = 0; k < 3; k ++ ) _e[ k ] = - last[ o + k ];
			if ( p >= 0 ) seenFrom( _e, 0, turns, p * 4, _e, 0 );
			fromVector( _q, 0, _e, 0 );
			mul( change, j * 4, _q, 0, change, j * 4 );
			normalize( change, j * 4 );

		}
		if ( this.holds ) {

			const o = BLOCKS * 3;
			for ( let k = 0; k < 3; k ++ ) {

				off[ k ] -= last[ o + k ];
				_e[ k ] = - last[ o + 3 + k ];

			}
			fromVector( _q, 0, _e, 0 );
			fromVector( _r, 0, off, 3 );
			mul( _q, 0, _q, 0, _r, 0 );
			toVector( off, 3, _q, 0 );
			this.lie();

		}
		this.pose();

	}

	// the pose given, changed so
	private pose(): void {

		const { turns, places, local, before, offsets, change, way } = this;
		for ( let k = 0; k < 3; k ++ ) places[ k ] = before[ k ] + way[ k ];
		laidOver( local, change, offsets, turns, places );

	}

	// how far it is from the pose given, which says how long it takes back there
	private measure(): void {

		const { places, before, change, way } = this;
		let far = 0, most = Math.abs( way[ 0 ] ) + Math.abs( way[ 1 ] ) + Math.abs( way[ 2 ] );
		for ( const j of ENDS ) far = Math.max( far, Math.hypot( places[ j * 3 ] - before[ j * 3 ], places[ j * 3 + 1 ] - before[ j * 3 + 1 ], places[ j * 3 + 2 ] - before[ j * 3 + 2 ] ) );
		for ( let i = 0; i < change.length; i ++ ) if ( i % 4 < 3 ) most = Math.max( most, Math.abs( change[ i ] ) * 2 );
		this.far = far;
		this.idle = most < 1e-4;
		if ( ! this.idle ) return;
		change.set( STILL );
		way.fill( 0 );

	}

}

/** A pose with a change laid over it. `local`: each joint's turn from its parent's, but a foot's and its toes', which keep
 * their own. `change`: what each turns by from there, seen from its parent. The hips are placed by the caller, in `places`,
 * first. */
export function laidOver( local: ArrayLike<number>, change: ArrayLike<number>, offsets: ArrayLike<number>, turns: Floats, places: Floats ): void {

	for ( let j = 0; j < COUNT; j ++ ) {

		const p = PARENT[ j ], o = j * 4;
		if ( BLOCK[ j ] ) {

			mul( _q, 0, change, o, local, o );
			if ( p >= 0 ) mul( turns, o, turns, p * 4, _q, 0 );
			else for ( let k = 0; k < 4; k ++ ) turns[ o + k ] = _q[ k ];
			normalize( turns, o );

		} else for ( let k = 0; k < 4; k ++ ) turns[ o + k ] = local[ o + k ];
		if ( p < 0 ) continue;
		turn( places, j * 3, turns, p * 4, offsets, j * 3 );
		for ( let k = 0; k < 3; k ++ ) places[ j * 3 + k ] += places[ p * 3 + k ];

	}

}

/** H x = g by Cholesky's way, the lower half of H given and lost; x into `g`. Returns whether there is an answer. */
function solved( H: Float64Array, g: Float64Array, n: number ): boolean {

	for ( let i = 0; i < n; i ++ ) {

		const I = i * N;
		for ( let j = 0; j <= i; j ++ ) {

			const O = j * N;
			let sum = H[ I + j ];
			for ( let k = 0; k < j; k ++ ) sum -= H[ I + k ] * H[ O + k ];
			if ( j < i ) H[ I + j ] = sum * H[ O + j ];
			else {

				if ( ! ( sum > 0 ) ) return false;
				// (kept as what one divides by it)
				H[ I + i ] = 1 / Math.sqrt( sum );

			}

		}

	}
	for ( let i = 0; i < n; i ++ ) {

		let sum = g[ i ];
		for ( let k = 0; k < i; k ++ ) sum -= H[ i * N + k ] * g[ k ];
		g[ i ] = sum * H[ i * N + i ];

	}
	for ( let i = n - 1; i >= 0; i -- ) {

		let sum = g[ i ];
		for ( let k = i + 1; k < n; k ++ ) sum -= H[ k * N + i ] * g[ k ];
		g[ i ] = sum * H[ i * N + i ];

	}
	return true;

}

/** how far a shin is bent back from the thigh, by its turn from that one's (rad, from - 2 on; below 0: the wrong way) */
function bentOf( q: ArrayLike<number>, o: number ): number {

	turn( _v, 0, q, o, DOWN, 0 );
	return folds( Math.atan2( - _v[ 2 ], - _v[ 1 ] ) );

}

/** and a forearm from the upper arm (`side`: 1 the left one, - 1 the right one) */
function elbowOf( q: ArrayLike<number>, o: number, side: number ): number {

	turn( _v, 0, q, o, X, 0 );
	return folds( Math.atan2( _v[ 2 ] * side, _v[ 0 ] ) );

}

const folds = ( angle: number ): number => angle < - 2 ? angle + 2 * Math.PI : angle;

function kneeOf( turns: ArrayLike<number>, shin: number ): number {

	from( _q, 0, turns, PARENT[ shin ] * 4, turns, shin * 4 );
	return bentOf( _q, 0 );

}

/** how much too straight a knee or an elbow is (below 0), or too far folded, as much as the captured one is let be (rad) */
const past = ( bent: number, own: number ): number => Math.min( bent - Math.min( own, OPENS ), 0 ) + Math.max( bent - Math.max( own, FOLDS ), 0 );

/** how far something is turned about x, of all its turn (rad) */
const rollOf = ( q: ArrayLike<number>, o: number ): number => wrap( 2 * Math.atan2( q[ o ], q[ o + 3 ] ) );
/** How far the arm of a hand is turned about its length, from the upper arm to the hand (rad, either way from the middle). */
export function rolledOf( turns: ArrayLike<number>, hand: number ): number {

	from( _q, 0, turns, ( hand - 1 ) * 4, turns, hand * 4 );
	from( _r, 0, turns, ( hand - 2 ) * 4, turns, ( hand - 1 ) * 4 );
	return rollOf( _q, 0 ) + rollOf( _r, 0 );

}

const X = [ 1, 0, 0 ] as const, Y = [ 0, 1, 0 ] as const, Z = [ 0, 0, 1 ] as const, DOWN = [ 0, - 1, 0 ] as const;
export const AXES = [ X, Y, Z ] as const;
const _a = new Float64Array( 3 ), _b = new Float64Array( 3 ), _v = new Float64Array( 3 );
const _q = new Float64Array( 4 ), _r = new Float64Array( 4 ), _e = new Float64Array( 3 ), _h = new Float64Array( 3 ), _l = new Float64Array( 3 );

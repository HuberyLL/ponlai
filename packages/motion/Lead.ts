import { smooth } from './Feet.ts';
import { decay } from './Inertia.ts';
import { STEP } from './Shown.ts';
import { wrap } from './quat.ts';

// The place a body follows: how a person going as the body does would go on from here, along the way the body is to go.
//
// Where a body is to be is a point that goes at its own pace: it sets off at once, stops at once and turns corners on the spot. No
// body does. So the body follows a place that goes that way as people do. It gathers speed and loses it no quicker, slows down in
// time for a corner and for where it is to stand, cuts the corner by as much, and faces where it is about to go. The search looks for
// captures that go as this place will (`foresee`), and what those are off by is made up beside them (Performer.ts `travel`).
//
// The place goes along the way of the point, and never across to the point: a body that has not kept up goes round what the point
// went round. So the way is kept from where the body is on it (`wear`). The place goes toward the first of it that is as far off as it
// goes in half a second (pure pursuit: Coulter, "Implementation of the Pure Pursuit Path Tracking Algorithm", 1992).

/** What a body is to do as it goes. */
export interface Going {
	/** where it is to be `ahead` seconds from now (x, z in m) */
	where( ahead: number, out: Float64Array ): void;
	/** the way it is to face where it comes to stand (rad), how fast it can go (m/s), and how long its legs are (m) */
	turn: number;
	can: number;
	leg: number;
}

/** how many seconds of its way a body has in view: it goes to where that is to be then, and so cuts its corners as people do */
const SEES = 0.75;
/** seconds between two marks of its way, how many of them are kept, and how many are looked at */
const MARK = 4 * STEP, KEPT = 64, MOST = 144, NEAR = Math.round( SEES / MARK ), BACK = 2 * NEAR;
/** how people set off, whether to walk or to run: half way to their pace in so many seconds, gently at first */
const SETS_OFF = 0.42;
/** and how they stop: what of their way (m) that takes from so many m/s, and as how fast they go at most they can stop in so much of it: from a
 * walk they lose 0.9 m/s of their speed in a second, and more from a run. How many seconds before they are there they see where that is to be,
 * and how hard they brake where they have not (m/s²) */
const SLOWS = 1.8, SIGHTED = 2.5, BRAKES = 5;
export const stopsIn = ( fast: number ): number => fast * Math.min( fast, Math.sqrt( fast ) ) / SLOWS;
const stopping = ( far: number ): number => ( SLOWS * far ) ** ( SLOWS * far > 1 ? 2 / 3 : 1 / 2 );
/** how hard they turn at most as they go (m/s²), and how many seconds they take for a corner: who runs slows down for one */
const SIDEWAYS = 4.5, CORNER = 0.65;
/** by how much a body hurries that is behind its point, against its pace and in all (m/s), and by how many legs it is behind then */
const HURRIES = 0.5, HURRIED = 0.7, BEHIND = 2;
/** how fast a body goes that has a step to make up, and how much faster if that is far (m/s, for legs of a metre) */
const STROLL = 0.8, STROLLS = 0.5;
/** how many times as far its way may take to come by a body again, as that is off what it was to go by next, for that to be left out */
const PASSES = 2;
/** m/s from which a body faces the way it goes; how many seconds before it goes there; and what halves what it faces off that */
const GOES = 0.35, BEFORE = 0.1, FACE = 0.33;
/** as many seconds as it takes to where it is to stand if that is not in sight */
const UNSEEN = 60;
/** how many seconds from now it is looked at how a body will go (`soon`) */
export const SOON = 1 / 3;

/** How a place goes: where it is and the way it faces (m, rad), how fast that changes, how fast its speed does, and which mark of its way it goes
 * toward. */
export class Gait {

	readonly at = new Float64Array( 3 );
	readonly rate = new Float64Array( 3 );
	readonly push = new Float64Array( 2 );
	on = 0;

	copy( { at, rate, push, on }: Gait ): this {

		this.at.set( at );
		this.rate.set( rate );
		this.push.set( push );
		this.on = on;
		return this;

	}

	get fast(): number {

		return Math.hypot( this.rate[ 0 ], this.rate[ 1 ] );

	}

}

export class Lead {

	/** how it goes now, and how it will in a moment (SOON) */
	readonly now = new Gait();
	readonly soon = new Gait();
	/** how far it has to go until it is to stand (m; Infinity: further than it sees) */
	left = Infinity;
	private readonly then = new Gait();
	// the marks of its way that are kept (x, z), how many there have been, and the seconds since the last
	private readonly kept = new Float64Array( KEPT * 2 );
	private marks = 0;
	private since = 0;
	// its way as it is seen now, from a mark on: each mark's place, how far it is along the way (m), and as if to stop within how much
	// of it a body may go there at most, that is to turn where the way turns and to stand where it ends
	private readonly sight = new Float64Array( MOST * 4 );
	private first = 0;
	private last = 0;
	private ends = Infinity;

	/** It stands somewhere. */
	put( x: number, z: number, turn: number ): void {

		const { now, soon, kept } = this;
		now.at.set( [ x, z, turn ] );
		now.rate.fill( 0 );
		now.push.fill( 0 );
		now.on = this.since = 0;
		this.left = Infinity;
		kept.set( [ x, z ] );
		this.marks = 1;
		soon.copy( now );

	}

	/** `dt` seconds go by. */
	step( dt: number, going: Going ): void {

		const { now, soon } = this;
		this.wear( dt, going );
		this.see( SEES + SOON, going );
		this.go( now, 0, dt, going );
		this.left = this.rest( now );
		soon.copy( now );
		for ( let i = 0; i < 4; i ++ ) this.go( soon, i * SOON / 4, SOON / 4, going );

	}

	/** The body goes less far, or elsewhere: the place is no further ahead of it than `slack`, and gets no further ahead than the body goes itself. */
	hold( x: number, z: number, vx: number, vz: number, slack: number ): void {

		const { at, rate } = this.now, dx = at[ 0 ] - x, dz = at[ 1 ] - z, far = Math.hypot( dx, dz );
		if ( ! ( far > slack ) ) return;
		const ux = dx / far, uz = dz / far, over = Math.max( rate[ 0 ] * ux + rate[ 1 ] * uz - Math.max( vx * ux + vz * uz, 0 ), 0 );
		at[ 0 ] = x + ux * slack;
		at[ 1 ] = z + uz * slack;
		rate[ 0 ] -= ux * over;
		rate[ 1 ] -= uz * over;

	}

	/** How it will go on: `tell` is called with that for each of `n` times, `each` seconds after another. Returns the seconds it takes until it is
	 * as near as `near` (m) to where it is to stand. */
	foresee( each: number, n: number, near: number, going: Going, tell: ( gait: Gait, i: number ) => void ): number {

		const { then, now } = this;
		this.see( each * n + SEES, going );
		then.copy( now );
		let t = 0, due = 0;
		for ( let i = 1; i <= n; i ++ ) {

			const steps = Math.ceil( ( i * each - t ) / ( i <= 3 ? STEP : MARK ) - 1e-6 ), step = ( i * each - t ) / steps;
			for ( let k = 0; k < steps; k ++, t += step ) this.go( then, t, step, going );
			tell( then, i );
			// (from the last of those times on as fast as it goes then)
			const left = this.rest( then ) - near;
			if ( left > 0 ) due = t + left / Math.max( then.fast, 0.01 );

		}
		return Math.min( due, UNSEEN );

	}

	// ---- its way

	// Keeps a mark of its way where that is now, every MARK seconds in which it goes on.
	private wear( dt: number, { where }: Going ): void {

		const { kept, now } = this;
		this.since += dt;
		if ( this.since < MARK - 1e-6 ) return;
		this.since = 0;
		where( 0, _p );
		const was = ( this.marks - 1 ) % KEPT * 2;
		if ( Math.hypot( _p[ 0 ] - kept[ was ], _p[ 1 ] - kept[ was + 1 ] ) > 1e-3 ) kept.set( _p, this.marks ++ % KEPT * 2 );
		// (what lay ahead is a mark nearer)
		else if ( now.on > this.marks - 1 ) now.on = Math.max( now.on - 1, this.marks - 1 );

	}

	// Looks along its way, from what it has not passed yet on for so many seconds from now and as many more as it takes to stop.
	private see( seconds: number, { where }: Going ): void {

		const { sight, kept, marks, since } = this, first = this.first = Math.max( Math.floor( this.now.on ) - BACK, marks - KEPT, 0 );
		const n = Math.min( Math.ceil( marks - 1 + ( since + seconds + SIGHTED ) / MARK ) - first + 1, MOST );
		this.last = n - 1;
		this.ends = Infinity;
		for ( let i = 0, gone = 0; i < n; i ++ ) {

			const k = first + i, o = i * 4;
			if ( k < marks ) _p[ 0 ] = kept[ k % KEPT * 2 ], _p[ 1 ] = kept[ k % KEPT * 2 + 1 ];
			else where( ( k - marks + 1 ) * MARK - since, _p );
			const goes = i ? Math.hypot( _p[ 0 ] - sight[ o - 4 ], _p[ 1 ] - sight[ o - 3 ] ) : 0;
			if ( i && k >= marks && goes < 1e-4 && this.ends === Infinity ) this.ends = gone;
			sight[ o ] = _p[ 0 ];
			sight[ o + 1 ] = _p[ 1 ];
			sight[ o + 2 ] = gone += goes;

		}
		const to = ( a: number, b: number ) => Math.hypot( _to[ 0 ] = sight[ b * 4 ] - sight[ a * 4 ], _to[ 1 ] = sight[ b * 4 + 1 ] - sight[ a * 4 + 1 ] );
		for ( let i = n - 1, can = Infinity; i >= 0; i -- ) {

			const o = i * 4, after = to( i, Math.min( i + NEAR, n - 1 ) ), x = _to[ 0 ] / after, z = _to[ 1 ] / after, before = to( Math.max( i - NEAR, 0 ), i );
			const turns = after > 1e-3 && before > 1e-3 ? Math.hypot( x - _to[ 0 ] / before, z - _to[ 1 ] / before ) : 0;
			can = Math.min( can + ( i < n - 1 ? sight[ o + 6 ] - sight[ o + 2 ] : 0 ), Math.max( this.ends - sight[ o + 2 ], 0 ), turns > 1e-3 ? stopsIn( SIDEWAYS * CORNER / turns ) : Infinity );
			sight[ o + 3 ] = can;

		}

	}

	// what `sight` has at a mark, or between two
	private at( mark: number, k: number ): number {

		const { sight, first, last } = this, m = Math.min( Math.max( mark - first, 0 ), last ), i = Math.min( Math.floor( m ), last - 1 ), a = sight[ i * 4 + k ], b = sight[ i * 4 + 4 + k ];
		return a === b ? a : a + ( b - a ) * ( m - i );

	}

	// how far a place has to go until it is to stand
	private rest( gait: Gait ): number {

		return this.ends - this.at( this.along( gait ), 2 );

	}

	// The mark a place is at itself: as far back from the one it goes toward as that is off.
	private along( { at, on }: Gait ): number {

		const { sight, first } = this, far = Math.hypot( this.at( on, 0 ) - at[ 0 ], this.at( on, 1 ) - at[ 1 ] ), gone = this.at( on, 2 ) - far;
		let i = Math.min( Math.floor( on - first ), this.last - 1 );
		while ( i > 0 && sight[ i * 4 + 2 ] > gone ) i --;
		const a = sight[ i * 4 + 2 ], b = sight[ i * 4 + 6 ];
		return Math.min( first + i + ( b > a ? Math.max( gone - a, 0 ) / ( b - a ) : 0 ), on );

	}

	// ---- how it goes

	// It goes on for `dt` seconds, from so many from now.
	private go( gait: Gait, ahead: number, dt: number, { turn, can, leg }: Going ): void {

		const { at, rate, push } = gait, { marks, since } = this, quick = Math.sqrt( leg ), by = marks - 1 + ( since + ahead ) / MARK, to = by + SEES / MARK, was = Math.atan2( rate[ 0 ] + push[ 0 ] * BEFORE, rate[ 1 ] + push[ 1 ] * BEFORE ), fast = gait.fast;
		this.onward( gait, Math.max( fast, STROLL * quick ) * SEES, to );
		let x = this.at( gait.on, 0 ) - at[ 0 ], z = this.at( gait.on, 1 ) - at[ 1 ];
		const near = Math.hypot( x, z ), rest = this.at( to, 2 ) - this.at( gait.on, 2 );
		// (as fast as the point goes, or went where the body now is: one that is left behind does not stroll there because the point has stopped)
		const pace = Math.max( Math.hypot( this.at( to, 0 ) - this.at( by, 0 ), this.at( to, 1 ) - this.at( by, 1 ) ), this.at( gait.on + NEAR / 2, 2 ) - this.at( gait.on - NEAR / 2, 2 ) ) / SEES, behind = Math.max( near + rest - pace * SEES, 0 ) / leg;
		// no quicker than the point, but for what it is behind; nor, having a step to make up, than a stroll; no quicker than it can stop from
		// by where it is to stand, and turn; and it turns itself, too, no harder than people do
		const stops = stopping( this.at( this.along( gait ), 3 ) ) + 0.02, turns = near > 1e-3 && fast > 0.1 ? Math.hypot( x / near - rate[ 0 ] / fast, z / near - rate[ 1 ] / fast ) : 0;
		const most = Math.min( Math.max( pace + Math.min( pace * HURRIES, HURRIED ) * smooth( behind / BEHIND ), ( STROLL + STROLLS * smooth( ( behind - 1 ) / 2 ) ) * quick ), stops, can, turns > 1e-3 ? SIDEWAYS * CORNER / turns : Infinity );
		const goes = Math.min( ( near + rest ) / SEES, most ) / Math.max( near, 1e-6 );
		x *= goes;
		z *= goes;
		_g[ 0 ] = rate[ 0 ] - x;
		_g[ 1 ] = rate[ 1 ] - z;
		for ( let k = 0; k < 2; k ++ ) decay( _g, push, k, SETS_OFF, dt );
		rate[ 0 ] = x + _g[ 0 ];
		rate[ 1 ] = z + _g[ 1 ];
		// (it sees where it is to stop, and slows down in time)
		const over = gait.fast;
		if ( over > stops ) for ( let k = 0; k < 2; k ++ ) rate[ k ] *= Math.max( stops, over - BRAKES * dt ) / over;
		at[ 0 ] += rate[ 0 ] * dt;
		at[ 1 ] += rate[ 1 ] * dt;
		// it faces where it is about to go, turning as that does, and as it is asked to where it comes to stand
		const is = Math.atan2( rate[ 0 ] + push[ 0 ] * BEFORE, rate[ 1 ] + push[ 1 ] * BEFORE ), moves = smooth( ( gait.fast / GOES - 0.6 ) / 0.8 ), face = turn + wrap( is - turn ) * moves;
		_f[ 0 ] = wrap( at[ 2 ] + wrap( is - was ) * moves * smooth( ( fast / GOES - 0.6 ) / 0.8 ) - face );
		_fr[ 0 ] = rate[ 2 ];
		decay( _f, _fr, 0, FACE, dt );
		at[ 2 ] = face + _f[ 0 ];
		rate[ 2 ] = _fr[ 0 ];

	}

	// It goes toward the first of its way, from what it went toward on, that is `far` from it, and no further on than `to`.
	private onward( gait: Gait, far: number, to: number ): void {

		const { at } = gait, last = Math.min( to, this.first + this.last ), off = ( mark: number ) => Math.hypot( this.at( mark, 0 ) - at[ 0 ], this.at( mark, 1 ) - at[ 1 ] );
		let on = Math.min( gait.on, last ), is = off( on );
		// (what lies behind it it leaves out: where its way comes by it again before long)
		if ( is > far ) for ( let next = Math.floor( on ) + 1, start = this.at( on, 2 ), long = is * PASSES; next <= last && this.at( next, 2 ) - start < long; next ++ ) if ( off( next ) < is ) on = next, is = off( next );
		while ( on < last && is < far ) {

			const next = Math.min( Math.floor( on ) + 1, last ), then = off( next );
			if ( then >= far ) {

				// (where the way between the two is as far off)
				const ax = this.at( on, 0 ) - at[ 0 ], az = this.at( on, 1 ) - at[ 1 ], dx = this.at( next, 0 ) - at[ 0 ] - ax, dz = this.at( next, 1 ) - at[ 1 ] - az, a = dx * dx + dz * dz, b = ax * dx + az * dz;
				on += ( next - on ) * Math.min( ( - b + Math.sqrt( Math.max( b * b + a * ( far * far - is * is ), 0 ) ) ) / Math.max( a, 1e-12 ), 1 );
				break;

			}
			on = next;
			is = then;

		}
		gait.on = on;

	}

}

const _p = new Float64Array( 2 ), _to = new Float64Array( 2 ), _g = new Float64Array( 2 ), _f = new Float64Array( 1 ), _fr = new Float64Array( 1 );

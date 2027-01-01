import type { BodyPlace, BodyFigure } from './Performer.ts';
import type { Pose } from './Library.ts';
import type { Fit } from './Fit.ts';
import { PUSH, Passing, away, decay, gone, takes, timeFor } from './Inertia.ts';
import type { Moment } from './Shown.ts';
import type { Space } from './Space.ts';
import { bend } from './Limb.ts';
import { chain, COUNT, J, STANDARD } from './Skeleton.ts';
import { turn } from './quat.ts';

// A body's feet on the ground as it lies: each stands on its own ground, and the legs are bent to them.
//
// A foot stands or is in the air. One that stands does not move until the capture's is lifted, or until it is too far
// from that one's place, or in something: then it takes a step of its own there, one foot after the other. One in the air
// goes as the capture's does and comes down when that does. What it is off that one by, for having stood elsewhere or for
// steps that are longer, it makes up in step with the way that one still goes: most of it in the swing, and none as it comes
// down. So it is never made to hurry, and never put down sliding; it stands where that has brought it. Only one that is too
// far off for that goes on once the capture's is down, lifted for it, as anything goes that a body moves of its own
// (Inertia.ts `Off`): clear of the other foot and of what lies there. When the body passes to another capture its feet do
// not go with the rest of the pose, which takes as long as it has far to go: they come to the places that one has for them.
// Only how high one in the air is goes with its leg as that swings, and is that one's by about when it comes down: brought
// down by itself it would draw the thigh back.
//
// Whoever swings his leg bends his knee, however far his foot is behind him (`BENT`). So a body whose steps are longer than
// his whom it goes by is longer off the ground, and does not reach further back.
//
// Where the ground rises and falls, a foot in the air goes over a string pulled taut from where it was to where it comes
// down (`taut`), and so is over an edge before it gets there; over what lies low on its way too. It is lifted no quicker than
// people lift one (`LIFTS`), and goes on only as it gets there: one that stood right before a step goes up it first. That can
// change at once, so it is asked of the body with all else (`ask`, Fit.ts), and the pose it is asked of has the ground eased
// (`given`). For a foot that is far down the hips go lower: no leg is pulled straighter than a person's is in motion
// (`REACHES`).

/** legs: a foot that stands further than this from the capture's steps there, and waits for the other to
 * stand first unless it is as far again; and how near to where it is to come down one is there */
const SLIP = 0.15, THERE = 0.015;
/** by how much (legs) it is to be another height in one step for it to go there of its own */
const LEAPS = 0.03;
/** as slowly as a body goes that hardly goes anywhere (legs a second) */
const HARDLY = 0.2;
/** how high one goes for what it has to go once the capture's is down: for each leg of that, and at most (legs); and over
 * how much of that height it passes from the capture's to its own */
const HIGH = 0.45, MOST = 0.09, BLENDS = 0.3;
/** legs: a foot deeper than this in what lies there, or in the other foot, steps out of it; where along a foot that is
 * looked for, from its heel by the ankle (0) and the toes' joint (1) to their tip; and from where to where the other foot goes so */
const TREADS = 0.015, ALONG = [ - 0.3, 0, 0.35, 0.7, 1.05, 1.4 ], FOOT = [ - 0.3, 1.45 ] as const;
/** the share of the way the capture's foot goes that one in the air makes up beside it at most, and the seconds in which it no longer
 * goes on as it went before that was the one it goes with */
const MADE_UP = 0.6, HALTS = 0.25;
/** the least seconds in which one that is higher or lower than the capture's as the body passes to that comes to be as high */
const LOWERS = 0.2;
/** how much longer the way out of that to the side it is on now may be than the shortest, half (legs) */
const NEARER = 0.05;
/** what of a foot is on the ground, from the ankle: under the heel, the ball of the foot, and the back of the heel (legs) */
export const SOLE = [ [ 0, - 0.074, - 0.05 ], [ 0, - 0.074, 0.184 ], [ 0, - 0.03, - 0.075 ] ] as const;
/** how high the hips are (legs) once a body is wholly down on the ground (on its feet from twice that),
 * and the steepest it leans (m a metre) */
const DOWN = 0.3, STEEP = 0.6;
/** at how many places the ground is looked at between a foot in the air and where it comes down; and how fast one is lifted over what is
 * higher there, and let down from it, at most (m/s, for legs of a metre) */
const BETWEEN = 6, LIFTS = 1.5;
/** how high what lies there may be for a foot to go over it (legs): a corner of what is higher it but grazes, as whoever walks up to it does */
const LOW = 0.23;
/** the share of its length up to which a leg is as straight as the captured one, and to which it is stretched
 * before the hips go lower: nearer to its whole length the least shift of a foot would jerk the knee */
export const REACHES = 0.985;
/** the share of what the captured leg lacks to be straight that one lacks at the least while its foot is in the air, and from what share on it
 * nears that; and the seconds that halve what it lacked less than that as the foot was lifted */
const BENT = 0.5, BENDS = 0.8, YIELDS = 0.06;
/** how much it matters that a foot is where it is to be, against what a joint's turn costs (Fit.ts): one that stands, and
 * one in the air, which goes round the other leg; and the seconds in which the one half passes into the other */
const STANDS = 3000, GOES = 150, FIRM = 0.04;

export const smooth = ( t: number ) => t <= 0 ? 0 : t >= 1 ? 1 : t * t * ( 3 - 2 * t );

export type Ground = ( x: number, z: number ) => number;

/** What the feet are fitted to: the figure, where it is, and its pose, written into `turns` and `places`
 * (legs, from the ground under the body). */
export interface Stepping {
	body: BodyFigure;
	place: Readonly<BodyPlace>;
	pose: Pose;
	/** the capture's own, whatever is still laid over it: its feet are where the body's are to be */
	own: Pose;
	turns: Float32Array;
	places: Float32Array;
	/** how the capture goes, seen from the place (m/s), and by how much longer than its steps the
	 * body's are */
	going: ArrayLike<number>;
	stride: number;
	/** the capture's planted feet (1 the left, 2 the right), and how much higher than the ground under its
	 * root each foot's own is (legs) */
	planted: number;
	treads: ArrayLike<number>;
	/** of each foot that is not, when it next is (s), if that is soon, where its ball is then, from where the body now is (x, z:
	 * legs), and how far that goes over the ground until then, this step included (legs) */
	lands: readonly ( { readonly in: number; readonly x: number; readonly z: number; readonly way: number } | null )[];
	/** how far the ball of each foot of the capture goes over the ground in this step, and how much higher its ankle gets (x, y, z:
	 * legs), and whether the body has just passed to this capture */
	went: ArrayLike<number>;
	passed: boolean;
	/** half the width of its feet (legs) */
	sole: number;
	/** what lies on the ground there */
	thing: Lies | null;
}

/** Something on the ground: its middle, the way its length points and half its sides (world, m). */
interface Lies { at: ArrayLike<number>; turn: number; half: readonly number[] }

export class Feet {

	/** the ground under the body (m), and how it rises (Space.ts `tilt`) */
	height = 0;
	readonly tilt = new Float64Array( 2 );
	/** the capture's joints' places (legs) and turns: the standard body's */
	readonly captured = new Float32Array( COUNT * 3 );
	readonly turned = new Float32Array( COUNT * 4 );
	/** where the figure's ankles are to be (legs); and where the pose that is fitted has them, which never goes up or down at
	 * once, as the ground does */
	readonly to = [ new Float64Array( 3 ), new Float64Array( 3 ) ];
	private readonly given = [ new Float64Array( 3 ), new Float64Array( 3 ) ];
	/** whether each foot stands, and what it is off the capture's by (world: x, z in m; and how much higher, in legs) */
	readonly planted = [ false, false ];
	readonly foot = [ new Float64Array( 3 ), new Float64Array( 3 ) ];
	// what one that goes a way of its own is off its place by (world: x, z), and what each is off the capture's height (legs); how
	// fast that changes, and the rate of that; and the seconds until it is gone
	private readonly strays = [ 0, 1 ].map( () => ( { by: new Float64Array( 3 ), rate: new Float64Array( 3 ), push: new Float64Array( 3 ), left: 0 } ) );
	// whether one in the air comes down with the capture's; where that was at the last step (world: x, z) and how fast it
	// went (m/s); and what it still goes on by from what it went as before it went with that (x, z: legs), how fast, the rate of that, and until when
	private readonly falling = [ false, false ];
	private readonly last = [ new Float64Array( 2 ), new Float64Array( 2 ) ];
	private readonly lastGoes = [ new Float64Array( 2 ), new Float64Array( 2 ) ];
	private readonly halts = [ 0, 1 ].map( () => ( { by: new Float64Array( 2 ), rate: new Float64Array( 2 ), push: new Float64Array( 2 ), left: 0 } ) );
	// and how far from the capture's place it is to come down, to be clear of what is there (world: x, z; m)
	private readonly clear = [ new Float64Array( 2 ), new Float64Array( 2 ) ];
	// seconds since it was lifted, and how much higher than the capture's height it goes
	private readonly since = new Float64Array( 2 );
	private readonly lift = [ new Passing( 1 ), new Passing( 1 ) ];
	private readonly highs = new Float64Array( 2 );
	// where its toes are (world: x, z; and the ankle's height), how fast they go there, and the way from them to the ankle
	private readonly at = [ new Float64Array( 3 ), new Float64Array( 3 ) ];
	private readonly atRate = [ new Float64Array( 3 ), new Float64Array( 3 ) ];
	private readonly heel = [ new Float64Array( 2 ), new Float64Array( 2 ) ];
	// how high the ground is that it stands on or goes over (m), and the same without a jump where that steps up or down
	private readonly under = new Float64Array( 2 );
	private readonly eased = new Float64Array( 2 );
	private readonly easedRate = new Float64Array( 2 );
	// how much higher than that one in the air goes for what lies on its way (m); and what it is held back by until it is high enough, and
	// how fast that changes, as if it stopped and went on no more suddenly than a foot does (world: x, z; m)
	private readonly above = new Float64Array( 2 );
	private readonly held = [ new Float64Array( 2 ), new Float64Array( 2 ) ];
	private readonly heldRate = [ new Float64Array( 2 ), new Float64Array( 2 ) ];
	private readonly drop = new Float64Array( 1 );
	private readonly dropRate = new Float64Array( 1 );
	private readonly rise = new Float64Array( 2 );
	private readonly riseRate = new Float64Array( 2 );
	// how much less than BENDS its leg lacked as its foot was lifted, and what is left of that
	private readonly straighter = new Float64Array( 2 );
	private readonly straighterRate = new Float64Array( 2 );
	// the seconds until one that was in the air as the body passed to this capture is as high as that one's, and those it had for that
	private readonly swings = [ new Float64Array( 2 ), new Float64Array( 2 ) ];
	// how firmly each stands, from 0 to 1
	private readonly firm = new Float64Array( 2 );
	private readonly firmRate = new Float64Array( 2 );
	// by how much longer its steps were than the capture's
	private strode = 0;
	private fresh = true;

	/** The feet of a body put somewhere else. */
	reset(): void {

		for ( const a of [ ...this.foot, ...this.atRate, ...this.clear, ...this.swings, ...this.held, ...this.heldRate, this.above, this.since, this.highs, this.easedRate, this.drop, this.dropRate, this.riseRate, this.straighter, this.straighterRate ] ) a.fill( 0 );
		for ( const a of this.strays ) {

			for ( const b of [ a.by, a.rate, a.push ] ) b.fill( 0 );
			a.left = 0;

		}
		for ( const a of this.halts ) a.left = 0;
		this.falling.fill( false );
		for ( const a of this.lift ) a.set();
		this.planted.fill( false );
		this.firm.fill( 0 );
		this.firmRate.fill( 0 );
		this.fresh = true;

	}

	fit( dt: number, { body, place, pose, own, turns, places, going, stride, planted: bits, treads, lands, went, passed, sole, thing }: Stepping, ground: Ground ): void {

		const leg = body.leg, C = Math.cos( place.turn ), S = Math.sin( place.turn ), { captured, fresh } = this;
		// the capture's body, and where its feet are for good
		captured.set( pose.hips );
		chain( pose.turns, STANDARD, turns, captured );
		this.turned.set( turns );
		_own.set( own.hips );
		chain( own.turns, STANDARD, _ownTurns, _own );
		// the figure's
		const hips = _hips;
		for ( let k = 0; k < 3; k ++ ) hips[ k ] = pose.hips[ k ];
		const X = ( x: number, z: number ) => place.x + ( x * C + z * S ) * leg, Z = ( x: number, z: number ) => place.z + ( z * C - x * S ) * leg;
		// (how far the body is on its feet: down on the ground it takes no steps, and has nowhere lower to go)
		const up = smooth( ( hips[ 1 ] - DOWN ) / DOWN );
		this.lean( dt, body, place, ground, 1 - up );
		// (the way its steps are longer along; one that hardly goes has none, and may turn right round in a step: so the slower it goes, the less
		// of what is along that counts, to nothing where it stands)
		const { tilt } = this, pace = Math.hypot( going[ 0 ], going[ 1 ], HARDLY ), ux = going[ 0 ] / pace, uz = going[ 1 ] / pace;
		let low = 0;
		for ( let i = 0; i < 2; i ++ ) {

			const ankle = i ? J.rightFoot : J.leftFoot, toes = i ? J.rightToes : J.leftToes, target = this.to[ i ], off = this.foot[ i ], stray = this.strays[ i ], at = this.at[ i ], atRate = this.atRate[ i ];
			// where the figure's foot turns about, its sole as high as the capture's: as far aside as the captured person's was, and as
			// much further along the way as its steps are longer. (How far aside a person treads goes by his feet, which are to pass each
			// other. How wide his hips are says nothing of it, least of all as a capture's solver has them: from half to one and a half
			// times as wide as a figure's.)
			_v[ 0 ] = 0;
			_v[ 1 ] = body.ankle?.[ 0 ] ?? 0;
			_v[ 2 ] = body.ankle?.[ 1 ] ?? 0;
			turn( _v, 0, turns, ankle * 4, _v, 0 );
			const ax = _v[ 0 ], az = _v[ 2 ];
			const ahead = ( x: number, z: number ) => ( ( x - own.hips[ 0 ] ) * ux + ( z - own.hips[ 2 ] ) * uz ) * up;
			target[ 0 ] = _own[ ankle * 3 ] + ax;
			const down = _v[ 1 ] - lowest( turns, ankle );
			target[ 1 ] = _own[ ankle * 3 + 1 ] + lowest( _ownTurns, ankle ) + down - treads[ i ];
			target[ 2 ] = _own[ ankle * 3 + 2 ] + az;
			// (and one in the air as the body passes to this capture as high as its leg swings, until that one's comes down)
			const swing = this.swings[ i ], next = lands[ i ];
			if ( passed ) swing.fill( fresh || this.planted[ i ] || bits >> i & 1 || ! next ? 0 : Math.max( next.in, LOWERS ) );
			if ( swing[ 0 ] > 0 ) {

				target[ 1 ] += ( captured[ ankle * 3 + 1 ] + lowest( turns, ankle ) - _own[ ankle * 3 + 1 ] - lowest( _ownTurns, ankle ) ) * gone( swing[ 0 ] / swing[ 1 ] );
				swing[ 0 ] -= dt;

			}
			const far = ahead( target[ 0 ], target[ 2 ] ), more = far * ( stride - this.strode ) * leg;
			target[ 0 ] += ux * far * stride;
			target[ 2 ] += uz * far * stride;
			turn( _v, 0, turns, ankle * 4, body.offsets, toes * 3 );
			// the toes in the world
			const tx = X( target[ 0 ] + _v[ 0 ], target[ 2 ] + _v[ 2 ] ), tz = Z( target[ 0 ] + _v[ 0 ], target[ 2 ] + _v[ 2 ] ), heel = this.heel[ i ];
			const on = ( bits >> i & 1 ) === 1;
			heel[ 0 ] = ( - _v[ 0 ] * C - _v[ 2 ] * S ) * leg;
			heel[ 1 ] = ( _v[ 0 ] * S - _v[ 2 ] * C ) * leg;
			// how far out of what lies there, and of the other foot where that stands, one there would have to be, into `_out`
			const treadsIn = ( x: number, z: number ): boolean => {

				_out.fill( 0 );
				let is = false;
				const past = ( what: Lies, wide: number ) => {

					if ( ! outOf( what, wide, x + _out[ 0 ] + heel[ 0 ], z + _out[ 1 ] + heel[ 1 ], x + _out[ 0 ], z + _out[ 1 ], at[ 0 ] - x, at[ 1 ] - z, leg, _more ) ) return;
					is = true;
					for ( let k = 0; k < 2; k ++ ) _out[ k ] += _more[ k ];

				};
				if ( thing ) past( thing, sole * leg );
				if ( this.planted[ 1 - i ] ) past( this.other( 1 - i, sole * leg ), 0 );
				return is;

			};
			let sets = passed, high = 0, comes = false;
			if ( fresh ) {

				off.fill( 0 );
				this.planted[ i ] = on;

			} else {

				// how far it goes in this step as the capture's does over the ground, as much further along the way as its steps are longer
				const w = i * 3, longer = ( went[ w ] * ux + went[ w + 2 ] * uz ) * stride * up, gx = went[ w ] + ux * longer, gz = went[ w + 2 ] + uz * longer, { by, rate, push } = stray;
				_goes[ 0 ] = ( gx * C + gz * S ) * leg;
				_goes[ 1 ] = ( gz * C - gx * S ) * leg;
				_goes[ 2 ] = went[ w + 1 ];
				// (how fast the foot goes beside the capture's is known of the last step alone: that one may stop within this)
				const beside = ( k: number ) => atRate[ k ] - ( passed ? _goes[ k ] / dt : this.lastGoes[ i ][ k ] );
				off[ 0 ] = at[ 0 ] - tx;
				off[ 1 ] = at[ 1 ] - tz;
				if ( this.planted[ i ] ) {

					// it stays where it stands until it steps, or is lifted with the capture's
					const slip = Math.hypot( off[ 0 ], off[ 1 ] ), least = Math.hypot( this.foot[ 1 - i ][ 0 ], this.foot[ 1 - i ][ 1 ] );
					if ( ! on || ( slip > SLIP * leg || slip >= least && treadsIn( at[ 0 ], at[ 1 ] ) ) && ( this.planted[ 1 - i ] || slip > SLIP * 2 * leg ) ) {

						this.planted[ i ] = false;
						this.since[ i ] = 0;
						sets = true;

					}

				}
				// (one that has come down with the capture's stands where that has brought it, if that is near enough and in nothing)
				const clear = this.clear[ i ], halt = this.halts[ i ], over = this.under[ i ] + this.above[ i ] - ground( at[ 0 ], at[ 1 ] ) > LEAPS * leg;
				if ( ! this.planted[ i ] && this.falling[ i ] && on && ! over && ! passed && Math.hypot( off[ 0 ] - clear[ 0 ], off[ 1 ] - clear[ 1 ] ) < SLIP * leg && ! treadsIn( at[ 0 ], at[ 1 ] ) ) this.planted[ i ] = true;
				const air = ! this.planted[ i ], land = air && ! on ? lands[ i ] : null;
				let rise = 0, until = Infinity;
				if ( air ) {

					// where it is to come down, clear of what is there
					const further = land ? ahead( land.x, land.z ) * stride : 0, lx = land ? land.x + ux * further : 0, lz = land ? land.z + uz * further : 0;
					_down[ 0 ] = land ? X( lx, lz ) : tx;
					_down[ 1 ] = land ? Z( lx, lz ) : tz;
					if ( ! treadsIn( _down[ 0 ], _down[ 1 ] ) ) _out.fill( 0 );
					if ( Math.hypot( _out[ 0 ] - clear[ 0 ], _out[ 1 ] - clear[ 1 ] ) > THERE * leg ) {

						clear.set( _out );
						if ( ! land ) sets = true;

					}
					for ( let k = 0; k < 2; k ++ ) _down[ k ] += clear[ k ];
					comes = on || land !== null;
					if ( this.falling[ i ] !== ( land !== null ) ) sets = true;

				}
				this.falling[ i ] = land !== null;
				if ( land ) {

					// it goes with the body as the capture's does, but for its steps getting longer, and makes up what it is off that by in step
					// with the way that one still goes
					const last = this.last[ i ];
					if ( ! passed ) {

						_goes[ 0 ] = tx - last[ 0 ] - ( ux * C + uz * S ) * more;
						_goes[ 1 ] = tz - last[ 1 ] - ( uz * C - ux * S ) * more;

					}
					for ( let k = 0; k < 2; k ++ ) _e[ k ] = clear[ k ] - off[ k ] - _goes[ k ];
					const goes = Math.hypot( went[ w ], went[ w + 2 ] ), shareOf = () => Math.min( goes / Math.max( land.way, 1e-6 ), MADE_UP * goes * leg / Math.max( Math.hypot( _e[ 0 ], _e[ 1 ] ), 1e-6 ), 1 );
					if ( sets ) {

						// (from as fast as it went)
						const share = shareOf();
						halt.left = Math.min( HALTS, Math.max( land.in, dt * 2 ) );
						for ( let k = 0; k < 2; k ++ ) {

							halt.rate[ k ] = ( beside( k ) - _e[ k ] * share / dt ) / leg;
							halt.by[ k ] = - halt.rate[ k ] * halt.left / 2;
							halt.push[ k ] = by[ k ] = rate[ k ] = push[ k ] = 0;

						}

					}
					for ( let k = 0; k < 2; k ++ ) _e[ k ] += halt.by[ k ] * leg;
					const share = shareOf();
					for ( let k = 0; k < 2; k ++ ) {

						const was = halt.by[ k ];
						away( halt.by, halt.rate, halt.push, k, halt.left, dt );
						off[ k ] += _goes[ k ] + _e[ k ] * share + ( halt.by[ k ] - was ) * leg;

					}
					halt.left = Math.max( halt.left - dt, 0 );
					// (what is too far for that it is lifted for, to go on once that one is down)
					const rest = Math.hypot( _e[ 0 ], _e[ 1 ] ) / leg - MADE_UP * land.way;
					if ( rest > SLIP ) rise = rises( rest );

				} else for ( let k = 0; k < 2; k ++ ) {

					if ( ! air ) by[ k ] = rate[ k ] = push[ k ] = 0;
					else if ( sets ) by[ k ] = ( off[ k ] + _goes[ k ] - clear[ k ] ) / leg;

				}
				if ( passed ) by[ 2 ] = at[ 2 ] + _goes[ 2 ] - target[ 1 ];
				if ( sets && ( passed || air && ! land ) ) {

					// (from as fast as it went)
					for ( let k = air && ! land ? 0 : 2; k < ( passed ? 3 : 2 ); k ++ ) {

						rate[ k ] = k < 2 ? beside( k ) / leg : atRate[ k ] - _goes[ k ] / dt;
						push[ k ] = 0;

					}
					stray.left = Math.max( takes( by, rate, 0, PUSH ), air && on ? timeFor( rises( Math.hypot( by[ 0 ], by[ 1 ] ) ) ) * 2 : 0 );

				}
				// (and it is as high as the capture's by when that is down, or a little later)
				if ( land && passed ) stray.left = Math.min( stray.left, Math.max( land.in, LOWERS ) );
				else if ( air && on ) rise = rises( Math.hypot( by[ 0 ], by[ 1 ] ) ), until = stray.left;
				for ( let k = 0; k < 3; k ++ ) away( by, rate, push, k, stray.left, dt );
				stray.left = Math.max( stray.left - dt, 0 );
				if ( air ) {

					if ( ! land ) for ( let k = 0; k < 2; k ++ ) off[ k ] = by[ k ] * leg + clear[ k ];
					this.since[ i ] += dt;
					if ( rise ) high = rise * gone( this.since[ i ] / timeFor( rise ) ) * gone( until / timeFor( rise ) );
					if ( on && ! over && ! stray.left ) this.planted[ i ] = true;

				}
				off[ 2 ] = by[ 2 ];

			}
			const last = this.last[ i ], lastGoes = this.lastGoes[ i ];
			lastGoes[ 0 ] = fresh ? 0 : ( passed ? _goes[ 0 ] : tx - last[ 0 ] ) / dt;
			lastGoes[ 1 ] = fresh ? 0 : ( passed ? _goes[ 1 ] : tz - last[ 1 ] ) / dt;
			last[ 0 ] = tx;
			last[ 1 ] = tz;
			// (as high as the capture's, and as it goes for its own way: whichever is more)
			const lift = this.lift[ i ], lacks = high - target[ 1 ] - off[ 2 ] + down;
			_more[ 0 ] = ( lacks + Math.hypot( lacks, high * BLENDS ) ) / 2;
			lift.step( dt, _more, ( sets || Math.abs( high - this.highs[ i ] ) > LEAPS ) && ! fresh ? lift.now : null );
			this.highs[ i ] = high;
			const short = fresh ? 0 : this.reaches( dt, i, body.offsets, hips, turns, target, ( off[ 0 ] * C - off[ 1 ] * S ) / leg, off[ 2 ] + lift.now[ 0 ], ( off[ 0 ] * S + off[ 1 ] * C ) / leg, up );
			if ( short ) {

				off[ 0 ] -= ( _h[ 0 ] * C + _h[ 2 ] * S ) * short * leg;
				off[ 1 ] -= ( _h[ 2 ] * C - _h[ 0 ] * S ) * short * leg;
				off[ 2 ] -= _h[ 1 ] * short;

			}
			const now = [ tx + off[ 0 ], tz + off[ 1 ], target[ 1 ] + off[ 2 ] ];
			if ( comes && ! this.planted[ i ] ) this.over( dt, i, now, leg, sole, thing, ground );
			else {

				this.under[ i ] = ground( now[ 0 ], now[ 1 ] );
				this.above[ i ] = 0;

			}
			for ( let k = 0; k < 3; k ++ ) {

				atRate[ k ] = fresh ? 0 : ( now[ k ] - at[ k ] ) / dt;
				at[ k ] = now[ k ];

			}
			// (and never under the ground, whatever it goes on by)
			target[ 1 ] = Math.max( target[ 1 ] + off[ 2 ] + lift.now[ 0 ], down );
			if ( body.tip ) {

				_w[ 0 ] = 0;
				_w[ 1 ] = body.tip[ 0 ];
				_w[ 2 ] = body.tip[ 1 ];
				turn( _w, 0, turns, ankle * 4, _w, 0 );
				target[ 1 ] += Math.max( - ( target[ 1 ] + _w[ 1 ] ), 0 );

			}
			target[ 0 ] += ( off[ 0 ] * C - off[ 1 ] * S ) / leg;
			target[ 2 ] += ( off[ 0 ] * S + off[ 1 ] * C ) / leg;
			// (over the plane the body leans with)
			const { eased, easedRate } = this, under = this.under[ i ] - ( ( target[ 2 ] + _v[ 2 ] ) * tilt[ 0 ] + ( target[ 0 ] + _v[ 0 ] ) * tilt[ 1 ] ) * leg;
			eased[ i ] -= under;
			if ( fresh ) eased[ i ] = 0;
			else decay( eased, easedRate, i, 0.06, dt );
			const held = this.held[ i ];
			for ( let k = 0; k < 2; k ++ ) decay( held, this.heldRate[ i ], k, 0.06, dt );
			this.given[ i ].set( [ target[ 0 ] + ( held[ 0 ] * C - held[ 1 ] * S ) / leg, ( eased[ i ] - this.above[ i ] ) / leg, target[ 2 ] + ( held[ 0 ] * S + held[ 1 ] * C ) / leg ] );
			eased[ i ] += under;
			target[ 1 ] += ( under + this.above[ i ] ) / leg;
			low += eased[ i ] / 2;

		}
		this.height = low;
		this.strode = stride;
		// each foot by its own ground, and the hips lower where a leg would not reach
		let need = 0;
		for ( let i = 0; i < 2; i ++ ) {

			const thigh = i ? J.rightUpperLeg : J.leftUpperLeg, target = this.to[ i ];
			target[ 1 ] -= low / leg;
			this.given[ i ][ 1 ] += target[ 1 ];
			turn( _v, 0, turns, 0, body.offsets, thigh * 3 );
			// (one in the air is as far from its place as it is; the body does not go down after it)
			const [ dx, dz ] = this.foot[ i ], by = ( 1 - smooth( this.firm[ i ] ) ) / leg;
			const x = target[ 0 ] - ( dx * C - dz * S ) * by - hips[ 0 ] - _v[ 0 ], z = target[ 2 ] - ( dx * S + dz * C ) * by - hips[ 2 ] - _v[ 2 ], y = hips[ 1 ] + _v[ 1 ] - target[ 1 ];
			const length = lengthOf( body.offsets, thigh );
			const most = length * REACHES, flat = Math.min( Math.hypot( x, z ), most * 0.995 ), far = Math.hypot( flat, y );
			if ( far > most ) need = Math.max( need, y - Math.sqrt( most ** 2 - flat * flat ) );

		}
		need *= up;
		this.drop[ 0 ] -= need;
		if ( this.fresh ) this.drop[ 0 ] = 0;
		else decay( this.drop, this.dropRate, 0, 0.08, dt );
		this.drop[ 0 ] += need;
		hips[ 1 ] -= Math.max( this.drop[ 0 ], 0 );

		places.set( hips );
		chain( pose.turns, body.offsets, turns, places );
		this.stand( body, turns, places, this.given );
		for ( let i = 0; i < 2; i ++ ) {

			const { firm, firmRate } = this, on = this.planted[ i ] ? 1 : 0;
			firm[ i ] -= on;
			if ( this.fresh ) firm[ i ] = 0;
			else decay( firm, firmRate, i, FIRM, dt );
			firm[ i ] += on;

		}
		this.fresh = false;

	}

	/** The legs bent for the feet to be where they are to, as firmly as each stands; or wholly for them to be where they are
	 * `given`. */
	stand( { offsets }: BodyFigure, turns: Float32Array, places: Float32Array, given: readonly Float64Array[] | null = null ): void {

		for ( let i = 0; i < 2; i ++ ) {

			const thigh = i ? J.rightUpperLeg : J.leftUpperLeg, ankle = ( thigh + 2 ) * 3, by = given ? 1 : smooth( this.firm[ i ] ), to = given ? given[ i ] : this.to[ i ];
			if ( ! by ) continue;
			for ( let k = 0; k < 3; k ++ ) _v[ k ] = places[ ankle + k ] + ( to[ k ] - places[ ankle + k ] ) * by;
			bend( turns, places, offsets, thigh, thigh + 1, thigh + 2, _v, [ 1, 0, 0 ], this.longest( offsets, i ) );
			turn( places, ( thigh + 3 ) * 3, turns, ( thigh + 2 ) * 4, offsets, ( thigh + 3 ) * 3 );
			for ( let k = 0; k < 3; k ++ ) places[ ( thigh + 3 ) * 3 + k ] += places[ ( thigh + 2 ) * 3 + k ];

		}

	}

	/** Where they are, into a moment: how firmly, and how long the legs may be. */
	tell( { ends, firm, long }: Moment, { offsets }: BodyFigure, space: Space ): void {

		for ( let i = 0; i < 2; i ++ ) {

			space.outOf( ends, 6 + i * 3, this.to[ i ], 0 );
			firm[ 2 + i ] = this.firm[ i ];
			long[ i ] = this.longest( offsets, i );

		}

	}

	// One in the air goes on toward `now` over what is higher from there to where it comes down (`_down`), and over what lies there, unless that is too
	// high for it, or it is in that already. It is lifted, and let down, no quicker than people do it, and goes no further on than it is high enough for.
	private over( dt: number, i: number, now: number[], leg: number, sole: number, thing: Lies | null, ground: Ground ): void {

		const { under, above, at: { [ i ]: at }, heel: { [ i ]: heel }, strays: { [ i ]: stray }, falling: { [ i ]: falling } } = this, was = under[ i ] + above[ i ], most = LIFTS * Math.sqrt( leg ) * dt;
		const top = thing ? thing.at[ 1 ] + thing.half[ 1 ] : 0, isIn = ( x: number, z: number ) => outOf( thing!, sole * leg, x + heel[ 0 ], z + heel[ 1 ], x, z, 0, 0, leg, _more );
		const steps = thing !== null && thing.half[ 1 ] * 2 < LOW * leg && ( was > top - LEAPS * leg || ! isIn( at[ 0 ], at[ 1 ] ) ), on: Ground = steps ? ( x, z ) => Math.max( ground( x, z ), isIn( x, z ) ? top : - Infinity ) : ground;
		const rise = taut( was, at, now, _down, on ) - was, waits = rise <= most ? 0 : on( now[ 0 ], now[ 1 ] ) > was + most ? 1 : 1 - most / rise;
		under[ i ] += within( taut( under[ i ], at, now, _down, ground ) - under[ i ], most );
		above[ i ] = was + within( rise, most ) - under[ i ];
		if ( ! waits ) return;
		for ( let k = 0; k < 2; k ++ ) {

			const back = ( now[ k ] - at[ k ] ) * waits;
			now[ k ] -= back;
			this.foot[ i ][ k ] -= back;
			this.held[ i ][ k ] += back;
			// (what goes a way of its own has as much more of that to go, and the time for it)
			if ( ! falling ) stray.by[ k ] -= back / leg;

		}
		if ( ! falling ) stray.left = Math.max( stray.left, takes( stray.by, stray.rate, 0, PUSH ) );

	}

	// How much shorter, as a share, the leg of a foot in the air is to be than the way from the hip to where its ankle would be, `x`, `y`, `z` off
	// `target`; that way is written into `_h`.
	private reaches( dt: number, i: number, offsets: ArrayLike<number>, hips: ArrayLike<number>, turns: ArrayLike<number>, target: ArrayLike<number>, x: number, y: number, z: number, up: number ): number {

		const { straighter, straighterRate, planted } = this, thigh = i ? J.rightUpperLeg : J.leftUpperLeg, whole = lengthOf( offsets, thigh );
		turn( _h, 0, turns, 0, offsets, thigh * 3 );
		_h[ 0 ] = target[ 0 ] + x - hips[ 0 ] - _h[ 0 ];
		_h[ 1 ] = target[ 1 ] + y - hips[ 1 ] + Math.max( this.drop[ 0 ], 0 ) - _h[ 1 ];
		_h[ 2 ] = target[ 2 ] + z - hips[ 2 ] - _h[ 2 ];
		const far = Math.hypot( _h[ 0 ], _h[ 1 ], _h[ 2 ] ), lacks = 1 - far / whole, own = Math.max( 1 - legOf( this.captured, thigh ), 1e-3 );
		if ( planted[ i ] ) {

			straighter[ i ] = Math.max( own * BENDS - lacks, 0 );
			straighterRate[ i ] = 0;
			return 0;

		}
		decay( straighter, straighterRate, i, YIELDS, dt );
		const least = own * BENT - straighter[ i ], soft = own * ( BENDS - BENT ), off = lacks - least - soft;
		return off < 0 ? ( 1 - ( 1 - least - soft * Math.exp( off / soft ) ) * whole / far ) * up : 0;

	}

	// how long a leg may be: stretched as far as the captured one, or as far as one is without jerking the knee
	private longest( offsets: ArrayLike<number>, i: number ): number {

		const thigh = i ? J.rightUpperLeg : J.leftUpperLeg;
		return Math.min( legOf( this.captured, thigh ), REACHES ) * lengthOf( offsets, thigh );

	}

	/** Ask of a pose that is fitted that they stay there. */
	ask( fit: Fit ): void {

		const { places } = fit;
		for ( let i = 0; i < 2; i ++ ) {

			const ankle = i ? J.rightFoot : J.leftFoot, o = ankle * 3, to = this.to[ i ];
			for ( let k = 0; k < 3; k ++ ) _v[ k ] = places[ o + k ];
			fit.bring( ankle, _v, to[ 0 ] - _v[ 0 ], to[ 1 ] - _v[ 1 ], to[ 2 ] - _v[ 2 ], GOES + ( STANDS - GOES ) * this.firm[ i ] );

		}

	}

	// a foot that stands as what the other is to be clear of, both as wide as this to either side (m)
	private other( i: number, wide: number ): Lies {

		const { at: { [ i ]: at }, heel: { [ i ]: heel } } = this, long = Math.hypot( heel[ 0 ], heel[ 1 ] ), middle = 1 - ( FOOT[ 0 ] + FOOT[ 1 ] ) / 2;
		_other.at[ 0 ] = at[ 0 ] + heel[ 0 ] * middle;
		_other.at[ 2 ] = at[ 1 ] + heel[ 1 ] * middle;
		_other.turn = Math.atan2( - heel[ 0 ], - heel[ 1 ] );
		_other.half[ 0 ] = wide * 2;
		_other.half[ 2 ] = long * ( FOOT[ 1 ] - FOOT[ 0 ] ) / 2;
		return _other;

	}

	// how the ground rises under a body that is down on it, by `share`
	private lean( dt: number, body: BodyFigure, place: Readonly<BodyPlace>, ground: Ground, share: number ): void {

		const { tilt, rise, riseRate } = this;
		if ( share > 0 || rise[ 0 ] || rise[ 1 ] ) {

			const h = 0.45 * body.leg, s = Math.sin( place.turn ) * h, c = Math.cos( place.turn ) * h;
			const { x, z } = place, most = ( v: number ) => Math.min( Math.max( v / h / 2, - STEEP ), STEEP );
			const now = [ most( ground( x + s, z + c ) - ground( x - s, z - c ) ), most( ground( x + c, z - s ) - ground( x - c, z + s ) ) ];
			for ( let k = 0; k < 2; k ++ ) {

				rise[ k ] -= now[ k ];
				if ( this.fresh ) rise[ k ] = riseRate[ k ] = 0;
				else decay( rise, riseRate, k, 0.15, dt );
				rise[ k ] += now[ k ];

			}

		}
		tilt[ 0 ] = rise[ 0 ] * share;
		tilt[ 1 ] = rise[ 1 ] * share;

	}

}

// The ground a foot goes over from where it was, there `height` high, to where it is now, on its way to where it comes
// `down`: along a string pulled taut from it to there over all that lies between. So it rises as evenly as a slope does,
// and is over an edge before it gets there.
function taut( height: number, was: ArrayLike<number>, is: ArrayLike<number>, down: ArrayLike<number>, ground: Ground ): number {

	const x = down[ 0 ] - was[ 0 ], z = down[ 1 ] - was[ 1 ], far = Math.hypot( x, z ), left = Math.hypot( down[ 0 ] - is[ 0 ], down[ 1 ] - is[ 1 ] );
	// (what is as high as the next place from each on; and how far of those it has got)
	_over[ 0 ] = height;
	for ( let k = 1; k <= BETWEEN; k ++ ) _over[ k ] = ground( was[ 0 ] + x * k / BETWEEN, was[ 1 ] + z * k / BETWEEN );
	for ( let k = 1; k < BETWEEN; k ++ ) _over[ k ] = Math.max( _over[ k ], _over[ k + 1 ] );
	const got = left < far ? ( 1 - left / far ) * BETWEEN : 0;
	let high = ground( is[ 0 ], is[ 1 ] );
	for ( let a = 0; a <= got; a ++ ) for ( let b = Math.max( Math.ceil( got ), a + 1 ); b <= BETWEEN; b ++ ) high = Math.max( high, _over[ a ] + ( _over[ b ] - _over[ a ] ) * ( got - a ) / ( b - a ) );
	return high;

}

/** How high a foot goes for so far to go once the capture's is down (legs). */
const rises = ( way: number ): number => Math.min( HIGH * way, MOST );

const within = ( v: number, most: number ) => Math.min( Math.max( v, - most ), most );
/** how long a body's leg is, from its `thigh` on, and how far the standard body's is stretched, of its length */
const lengthOf = ( o: ArrayLike<number>, thigh: number ) => Math.hypot( o[ thigh * 3 + 3 ], o[ thigh * 3 + 4 ], o[ thigh * 3 + 5 ] ) + Math.hypot( o[ thigh * 3 + 6 ], o[ thigh * 3 + 7 ], o[ thigh * 3 + 8 ] );
const legOf = ( at: ArrayLike<number>, thigh: number ) => Math.min( Math.hypot( at[ thigh * 3 + 6 ] - at[ thigh * 3 ], at[ thigh * 3 + 7 ] - at[ thigh * 3 + 1 ], at[ thigh * 3 + 8 ] - at[ thigh * 3 + 2 ] ) / LEG, 1 );
const LEG = lengthOf( STANDARD, J.leftUpperLeg );

/** how high the lowest of a foot's sole is over its ankle, as that is turned (legs) */
function lowest( turns: ArrayLike<number>, ankle: number ): number {

	let low = Infinity;
	for ( const at of SOLE ) {

		turn( _w, 0, turns, ankle * 4, at, 0 );
		low = Math.min( low, _w[ 1 ] );

	}
	return low;

}

// Whether a foot, its ankle and its toes' joint there, is too deep in what lies there, that is so much wider all round for the
// foot's own width (`more`, m); and the shortest way out of it (m), or one hardly longer to the side it is on now, so far from
// there (`x`, `z`): it does not go over that to stand beyond.
function outOf( { at, turn: way, half }: Lies, more: number, ax: number, az: number, tx: number, tz: number, x: number, z: number, leg: number, out: Float64Array ): boolean {

	const s = Math.sin( way ), c = Math.cos( way ), wide = half[ 0 ] + more, long = half[ 2 ] + more, sides = _sides.fill( 0 );
	let most = 0;
	for ( const u of ALONG ) {

		const X = ax + ( tx - ax ) * u - at[ 0 ], Z = az + ( tz - az ) * u - at[ 2 ], across = X * c - Z * s, along = X * s + Z * c;
		most = Math.max( most, Math.min( wide - Math.abs( across ), long - Math.abs( along ) ) );
		sides[ 0 ] = Math.max( sides[ 0 ], wide - across );
		sides[ 1 ] = Math.max( sides[ 1 ], wide + across );
		sides[ 2 ] = Math.max( sides[ 2 ], long - along );
		sides[ 3 ] = Math.max( sides[ 3 ], long + along );

	}
	if ( most <= TREADS * leg ) return false;
	const near = within( x * c - z * s, NEARER * leg ), ahead = within( x * s + z * c, NEARER * leg ), ways = [ sides[ 0 ] - near, sides[ 1 ] + near, sides[ 2 ] - ahead, sides[ 3 ] + ahead ];
	const side = ways.indexOf( Math.min( ...ways ) ), far = sides[ side ] * ( side & 1 ? - 1 : 1 );
	out[ 0 ] = far * ( side < 2 ? c : s );
	out[ 1 ] = far * ( side < 2 ? - s : c );
	return true;

}

const _goes = new Float64Array( 3 ), _e = new Float64Array( 2 ), _out = new Float64Array( 2 ), _more = new Float64Array( 2 ), _down = new Float64Array( 2 ), _sides = new Float64Array( 4 ), _over = new Float64Array( BETWEEN + 1 ), _other = { at: [ 0, 0, 0 ], turn: 0, half: [ 0, 0, 0 ] };
const _own = new Float64Array( COUNT * 3 ), _ownTurns = new Float64Array( COUNT * 4 );
const _v = new Float64Array( 3 ), _w = new Float64Array( 3 ), _h = new Float64Array( 3 ), _hips = new Float64Array( 3 );

import { FLESH, gapFrom, J, PERSON, QUAT, fingerTip, type BodyFigure, type Volume } from '../motion/index.ts';
import { EACH, FINGERS, LIMB, LIMBS, SIDE, jointsOf, reachFor, reaches, type Joints, type Stance } from './Stance.ts';
import { Spring } from './Spring.ts';

// Arms that go round the body they belong to, and lie on it where they touch it.
//
// A stance knows nothing of how thick a figure is (Poses.ts), and what lies half way between two of them knows it less. So once the body
// is where it is to be, each hand and forearm is asked how far it is from the trunk, the head and the thighs, by the figure's own
// skin (packages/motion/Volume.ts), and goes out of what it is in by the nearest way. It is slowed a little before it touches, so that
// it comes to lie on it and does not stop dead.
//
// How far it is out of its stance's way is kept from step to step, and drawn back to nothing as by a spring. So a hand that is taken
// right through a thigh does not leap to the other side of it when that becomes the nearer one: it is still where it was, and goes
// round (the "god-object" of haptics: Zilles and Salisbury, 1995; its speed is what it has moved by: Müller et al., "Position Based
// Dynamics", 2007). An upper arm is kept out likewise, by where the elbow is.

const { seenFrom, turn } = QUAT;

/** what an arm keeps out of: the parts by the joint each goes with */
const PARTS = [ J.hips, J.spine, J.chest, J.neck, J.head, J.leftUpperLeg, J.rightUpperLeg ].map( ( j ) => FLESH.indexOf( j ) );
/** the points of an arm that do so: the joint each goes with, how far out from it (legs), how thick the arm is there, how much more
 * than the point itself the wrist is to go for it, how far before the palm it is once the fingers are bent into it, and how far to the thumb's side (legs) */
const POINTS = ( [ [ 'Hand', 0.02, 0.03, 1, 0, 0 ], [ 'Hand', 0.1, 0.022, 1, 0, 0 ], [ 'Hand', 0.17, 0.016, 1, 0, 0 ], [ 'Hand', 0.215, 0.012, 1, 0, 0 ], [ 'Hand', 0.095, 0.022, 1, 0.04, 0 ], [ 'Hand', 0.085, 0.016, 1, 0, 0.055 ], [ 'LowerArm', 0.17, 0.042, 1.5, 0, 0 ], [ 'LowerArm', 0.08, 0.048, 1.5, 0, 0 ] ] as const );
/** which of a hand's bends tells that: the ring finger's middle joint (packages/motion/Fingers.ts), and how far it is bent then (rad) */
const RING = 10, CURLED = 1.4;
/** the tip of the thumb, which is where its joints have it: a hand that is open has it a long way out from the palm */
const THUMB = [ 'Hand', 0.1, 0.012, 1, 0, 0.055 ] as const;
/** the same for the upper arm, which the elbow takes out */
const UPPER = [ 'UpperArm', 0.2, 0.058, 1, 0, 0 ] as const;
const ALL = [ ...POINTS, THUMB, UPPER ] as const, TIP = POINTS.length, ELBOW = TIP + 1;
/** how much before it touches it is slowed (legs), and how often it is looked at anew */
const SOFT = 0.012, ROUNDS = 5;
/** how far ahead of itself a point looks (s): the faster it comes, the sooner it gives way */
const AHEAD = 0.028;
/** how hard an arm is stopped at most (legs/s², and rad/s² for its elbow's turn) */
const STOPS = 150, TWISTS = 120;
/** how near two parts are to the point for it to be of both (legs) */
const MELTS = 0.012;
/** how quickly an arm that nothing holds off is back in its way (rad/s) */
const QUICK = 21;
/** how far an elbow is out of the line from the shoulder to the wrist for half of the way out to be its own (legs): that of a straight
 * arm turns nothing, and the whole arm goes. And how far it turns at most (rad) */
const BOWED = 0.08, TURNS = 0.6;

const _a = new Float64Array( 3 ), _o = new Float64Array( 3 ), _p = new Float64Array( 3 ), _n = new Float64Array( 3 ), _to = new Float64Array( 3 ), _h = new Float64Array( 3 ), _was = new Float64Array( 8 ), _went = new Float64Array( 8 );

// How far a point (`_p`) is from all of the body its arms keep out of, taken as one flesh: where two parts meet, the way out (`_n`) is
// that of both. Each part has it where it will be a moment on (`ahead`, in steps), as it comes nearer to that part: `was`, from `o` on,
// is where it was in the space of each.
function gapOf( parts: Volume, { turns, places }: Joints, was: Float64Array, o: number, ahead: number ): number {

	let sum = 0;
	_n.fill( 0 );
	PARTS.forEach( ( p, i ) => {

		_a.set( _p );
		if ( ahead ) {

			const { joint } = parts[ p ];
			turn( _o, 0, turns, joint * 4, was, o + i * 3 );
			for ( let k = 0; k < 3; k ++ ) _a[ k ] += ( _p[ k ] - _o[ k ] - places[ joint * 3 + k ] ) * ahead;

		}
		const w = Math.exp( - Math.min( gapFrom( parts[ p ], turns, places, _a[ 0 ], _a[ 1 ], _a[ 2 ], _o ), 1 ) / MELTS );
		sum += w;
		for ( let k = 0; k < 3; k ++ ) _n[ k ] += _o[ k ] * w;

	} );
	const l = Math.hypot( _n[ 0 ], _n[ 1 ], _n[ 2 ] ) || 1;
	for ( let k = 0; k < 3; k ++ ) _n[ k ] /= l;
	return - MELTS * Math.log( sum );

}

/** An arm as its stance has it, before anything is in its way: what it is moved from. */
class Arm {

	/** how far the wrist is out of its way (in the chest's space, legs), and the elbow (rad) */
	readonly off = new Spring( 4, QUICK, 1 );
	private readonly numbers = new Float64Array( EACH );
	private readonly at = new Float64Array( 3 );
	private readonly reached = new Float64Array( EACH );
	private length = 1;

	private readonly l: number;

	constructor( l: number ) { this.l = l; }

	begin( stance: Stance, offsets: ArrayLike<number>, { turns, places }: Joints ): void {

		const { l, at } = this, { root, mid, end } = LIMBS[ l ], n = LIMB + l * EACH, { numbers } = stance;
		for ( let k = 0; k < EACH; k ++ ) this.numbers[ k ] = numbers[ n + k ];
		this.length = Math.hypot( offsets[ mid * 3 ], offsets[ mid * 3 + 1 ], offsets[ mid * 3 + 2 ] ) + Math.hypot( offsets[ end * 3 ], offsets[ end * 3 + 1 ], offsets[ end * 3 + 2 ] );
		for ( let k = 0; k < 3; k ++ ) at[ k ] = places[ end * 3 + k ] - places[ root * 3 + k ];
		seenFrom( at, 0, turns, J.chest * 4, at, 0 );
		// (what is asked of a joint is more than it gives, Stance.ts: so what the arm is moved by is told as the change of it)
		this.reach( stance, offsets, 0, 0, 0, 0 );
		for ( let k = 0; k < EACH; k ++ ) this.reached[ k ] = numbers[ n + k ];
		this.back( stance );

	}

	// as it was
	private back( stance: Stance ): void {

		const { l } = this, n = LIMB + l * EACH;
		for ( let k = 0; k < EACH; k ++ ) stance.numbers[ n + k ] = this.numbers[ k ];

	}

	private reach( stance: Stance, offsets: ArrayLike<number>, x: number, y: number, z: number, round: number ): void {

		const { at, length } = this;
		_h[ 0 ] = ( at[ 0 ] + x ) / length;
		_h[ 1 ] = ( at[ 1 ] + y ) / length;
		_h[ 2 ] = ( at[ 2 ] + z ) / length;
		// (an elbow next to straight turns by no end for a little more reach: so an arm that is pushed out gets there with more and more ado)
		const far = Math.hypot( _h[ 0 ], _h[ 1 ], _h[ 2 ] ), gets = reaches( far ) / far;
		for ( let k = 0; k < 3; k ++ ) _h[ k ] *= gets;
		reachFor( stance, this.l, offsets, _h, null, this.numbers[ SIDE ] + round );

	}

	/** The stance with this arm where it is held off to, the hand going along with the forearm. */
	lies( stance: Stance, offsets: ArrayLike<number> ): void {

		const { l, off: { at: [ x, y, z, round ] } } = this, n = LIMB + l * EACH, { numbers } = stance;
		if ( Math.abs( x ) + Math.abs( y ) + Math.abs( z ) + Math.abs( round ) < 1e-6 ) {

			this.back( stance );
			return;

		}
		this.reach( stance, offsets, x, y, z, round );
		for ( let k = 0; k < EACH; k ++ ) numbers[ n + k ] += this.numbers[ k ] - this.reached[ k ];

	}

}

/** How far each arm of one figure is out of its stance's way, from step to step. */
export class Clear {

	private readonly arms = [ new Arm( 0 ), new Arm( 1 ) ] as const;
	// where each point of an arm was, as each part has it
	private readonly before = [ 0, 1 ].map( () => new Float64Array( ALL.length * PARTS.length * 3 ) );
	// where each of them is from its joint
	private readonly spots = [ 0, 1 ].map( () => new Float64Array( ALL.length * 3 ) );
	private begun = false;

	/** The next step's stance is had at once. */
	cut(): void {

		this.begun = false;
		for ( const { off } of this.arms ) off.reset( 0, 0, 0, 0 );

	}

	/** The joints of the figure in a stance, a step on, its arms clear of the rest of it. The stance is changed to what they are. */
	step( dt: number, stance: Stance, { offsets, volume, fingers }: BodyFigure, out: Joints ): void {

		const parts = volume ?? PERSON, { turns, places } = out;
		jointsOf( stance, { offsets }, out );
		this.spots.forEach( ( spots, l ) => {

			const curled = Math.min( Math.max( stance.numbers[ FINGERS + l * 15 + RING ] / CURLED, 0 ), 1 );
			ALL.forEach( ( [ , far, , , palm, thumb ], i ) => spots.set( [ far * ( l ? - 1 : 1 ), - palm * curled, thumb ], i * 3 ) );
			if ( ! fingers ) return;
			fingerTip( fingers[ l ][ 0 ], l, 0, stance.numbers, FINGERS, _p );
			spots.set( _p, TIP * 3 );

		} );
		let moved = false;
		this.arms.forEach( ( arm, l ) => {

			const { at, rate } = arm.off;
			arm.begin( stance, offsets, out );
			for ( let k = 0; k < 4; k ++ ) _was[ l * 4 + k ] = at[ k ], _went[ l * 4 + k ] = rate[ k ];
			if ( at.every( ( x, k ) => Math.abs( x ) + Math.abs( rate[ k ] ) < 1e-5 ) ) return;
			arm.off.step( dt );
			arm.lies( stance, offsets );
			moved = true;

		} );
		if ( moved ) jointsOf( stance, { offsets }, out );
		// (what it is moved by adds to how fast it goes, and so to how far ahead it looks)
		const pushed = [ false, false ], ahead = this.begun ? AHEAD / dt : 0, gives = 1 / ( 1 + ahead );
		for ( let round = 0; round < ROUNDS; round ++ ) {

			let again = false;
			this.arms.forEach( ( arm, l ) => {

				const s = l ? 'right' : 'left', { root, end } = LIMBS[ l ], { at } = arm.off;
				const looks = ( i: number ): number => {

					const [ name, , thick ] = ALL[ i ];
					this.point( _p, out, J[ `${ s }${ name }` ], l, i );
					const off = thick + SOFT - gapOf( parts, out, this.before[ l ], i * PARTS.length * 3, ahead );
					return off <= 0 ? 0 : off < 2 * SOFT ? off * off / ( 4 * SOFT ) : off - SOFT;

				};
				_to.fill( 0 );
				// (each of its points that is in it tells a way out, the deeper the more, so that none takes the word from another at once)
				let sum = 0;
				for ( let i = 0; i < ELBOW; i ++ ) {

					const by = looks( i ) * ALL[ i ][ 3 ] * gives;
					sum += by;
					for ( let k = 0; k < 3; k ++ ) _to[ k ] += _n[ k ] * by * by;

				}
				const by = looks( ELBOW ) * gives;
				if ( sum < 1e-6 && by < 1e-6 ) return;
				again = pushed[ l ] = true;
				if ( by > 0 ) {

					// (round the line from the shoulder to the wrist)
					let long = 0, far = 0, on = 0;
					for ( let k = 0; k < 3; k ++ ) _o[ k ] = places[ end * 3 + k ] - places[ root * 3 + k ], long += _o[ k ] ** 2;
					for ( let k = 0; k < 3; k ++ ) _o[ k ] /= Math.sqrt( long ), _p[ k ] -= places[ root * 3 + k ];
					for ( let k = 0; k < 3; k ++ ) {

						const i = ( k + 1 ) % 3, j = ( k + 2 ) % 3, d = _o[ i ] * _p[ j ] - _o[ j ] * _p[ i ];
						far += d * d;
						on += d * _n[ k ];

					}
					const own = far / ( far + BOWED * BOWED );
					at[ 3 ] += by * on / ( far + BOWED * BOWED ) * Math.max( 1 - ( at[ 3 ] / TURNS ) ** 2, 0 );
					// (the wrist is about twice as far from the shoulder)
					const rest = 2 * by * ( 1 - own );
					sum += rest;
					for ( let k = 0; k < 3; k ++ ) _to[ k ] += _n[ k ] * rest * rest;

				}
				if ( sum > 1e-6 ) {

					for ( let k = 0; k < 3; k ++ ) _to[ k ] /= sum;
					seenFrom( _to, 0, turns, J.chest * 4, _to, 0 );
					for ( let k = 0; k < 3; k ++ ) at[ k ] += _to[ k ];

				}
				arm.lies( stance, offsets );

			} );
			if ( ! again ) break;
			jointsOf( stance, { offsets }, out );

		}
		// (it stops no harder than flesh does: what comes too fast for that goes in a little, and out again)
		let gave = false;
		this.arms.forEach( ( arm, l ) => {

			if ( ! pushed[ l ] ) return;
			const { at, rate } = arm.off, more = _to;
			for ( let k = 0; k < 4; k ++ ) rate[ k ] = ( at[ k ] - _was[ l * 4 + k ] ) / dt;
			for ( let k = 0; k < 3; k ++ ) more[ k ] = rate[ k ] - _went[ l * 4 + k ];
			const hard = Math.hypot( more[ 0 ], more[ 1 ], more[ 2 ] ) / dt, round = ( rate[ 3 ] - _went[ l * 4 + 3 ] ) / dt;
			if ( hard <= STOPS && Math.abs( round ) <= TWISTS ) return;
			for ( let k = 0; k < 3; k ++ ) rate[ k ] = _went[ l * 4 + k ] + more[ k ] * Math.min( STOPS / hard, 1 );
			rate[ 3 ] = _went[ l * 4 + 3 ] + Math.min( Math.max( round, - TWISTS ), TWISTS ) * dt;
			for ( let k = 0; k < 4; k ++ ) at[ k ] = _was[ l * 4 + k ] + rate[ k ] * dt;
			arm.lies( stance, offsets );
			gave = true;

		} );
		if ( gave ) jointsOf( stance, { offsets }, out );
		this.before.forEach( ( before, l ) => ALL.forEach( ( [ name ], i ) => {

			this.point( _p, out, J[ `${ l ? 'right' : 'left' }${ name }` ], l, i );
			PARTS.forEach( ( p, n ) => {

				const { joint } = parts[ p ];
				for ( let k = 0; k < 3; k ++ ) _o[ k ] = _p[ k ] - places[ joint * 3 + k ];
				seenFrom( before, ( i * PARTS.length + n ) * 3, turns, joint * 4, _o, 0 );

			} );

		} ) );
		this.begun = true;

	}

	private point( to: Float64Array, { turns, places }: Joints, j: number, l: number, i: number ): void {

		turn( to, 0, turns, j * 4, this.spots[ l ], i * 3 );
		for ( let k = 0; k < 3; k ++ ) to[ k ] += places[ j * 3 + k ];

	}

}

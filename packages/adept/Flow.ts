import { away, QUAT } from '../motion/index.ts';
import { AT, BENT, EACH, FINGERS, LIMB, LIMBS, NUMBERS, ROLL, SIDE, T, TOES, TURNS, copyStance, newStance, unit, type Stance } from './Stance.ts';

// How a body passes from one stance to another: the one place where it does.
//
// Whoever says how a body is to be may say something else from one step to the next. The body does not jump there: what it is off
// by, in where each part is and in how fast it goes, is kept beside what it is to be and dies away on the way of the least jerk, gently
// off and gently to rest (Flash and Hogan, "The Coordination of Arm Movements", 1985; Bollo, "Inertialization", GDC 2018), in the time
// that is asked for. Nothing has to be over before the next thing begins: what is under way when another is asked for is part of
// what the body is off by. So a blow may begin before the hand has come to where it is drawn back to, and flows out of it.
//
// A limb that was on its way elsewhere when it is asked for keeps of its speed what takes it to where it is to be. What would take
// it past that, or another way, it stops as soon as it can, however long it has to get there: spread over all of that time it would
// throw an arm on to where no shoulder goes, a hand right round, and a thigh into the breast.
//
// A hand that goes to the back or comes from there goes round the body, out past the hip, as it has to: on top of what it is off by it is
// led aside on the way, and that is over when it is there. So does a leg that is crossed before the other: its foot goes round the other one, under him.
//
// Each part passes by itself, so a trunk may lead, an arm come after it and the hand come last, which is how people throw. Within an arm that is so
// whatever it does: the shoulder has it first, then the elbow, then the wrist, each as fast as it gets while the one before it slows down already.

const { between, fromVector, mul, toVector, turn, wrap } = QUAT;

/** (`hips`: how they are turned, which is any part's that has them turn with it; `seat`: where they are, which is for what carries the body alone. One who
 * gets up as he casts turns as fast as his spell, and gets up as fast as his legs) */
export type Part = 'hips' | 'seat' | 'trunk' | 'head' | 'leftArm' | 'rightArm' | 'leftHand' | 'rightHand' | 'leftLeg' | 'rightLeg' | 'leftFingers' | 'rightFingers';
const PARTS: readonly ( Part | 'leftElbow' | 'rightElbow' )[] = [ 'hips', 'seat', 'trunk', 'head', 'leftArm', 'rightArm', 'leftElbow', 'rightElbow', 'leftHand', 'rightHand', 'leftLeg', 'rightLeg', 'leftFingers', 'rightFingers' ];
const ARM = PARTS.indexOf( 'leftArm' ), ELBOW = PARTS.indexOf( 'leftElbow' ), HAND = PARTS.indexOf( 'leftHand' );

const ALL = TURNS * 3 + NUMBERS, HIPS = PARTS.indexOf( 'hips' );
/** which of the numbers says how high the hips are */
const RISES = TURNS * 3 + AT + 1;
// which part each number of what a body is off by belongs to
const OF = new Uint8Array( ALL );
{

	const part = ( name: typeof PARTS[ number ] ) => PARTS.indexOf( name ), turned = ( t: number, name: Part ) => OF.fill( part( name ), t * 3, t * 3 + 3 ), plain = ( from: number, count: number, name: typeof PARTS[ number ] ) => OF.fill( part( name ), TURNS * 3 + from, TURNS * 3 + from + count );
	turned( T.hips, 'hips' );
	plain( AT, 3, 'seat' );
	for ( const t of [ T.spine, T.chest ] ) turned( t, 'trunk' );
	for ( const t of [ T.neck, T.head ] ) turned( t, 'head' );
	( [ 'left', 'right' ] as const ).forEach( ( s, i ) => {

		turned( T[ `${ s }Shoulder` ], `${ s }Arm` );
		plain( LIMB + i * EACH, EACH, `${ s }Arm` );
		plain( LIMB + i * EACH + BENT, 1, `${ s }Elbow` );
		turned( T[ `${ s }Hand` ], `${ s }Hand` );
		turned( T[ `${ s }Foot` ], `${ s }Leg` );
		plain( LIMB + ( 2 + i ) * EACH, EACH, `${ s }Leg` );
		plain( TOES + i, 1, `${ s }Leg` );
		plain( ROLL + i, 1, `${ s }Hand` );

	} );
	// (the fingers' numbers are, for each hand, five times three bends, then five that lean aside, then one the thumb turns by:
	// packages/motion/Fingers.ts)
	for ( let i = 0; i < NUMBERS - FINGERS; i ++ ) OF[ TURNS * 3 + FINGERS + i ] = part( i < 30 ? ( i < 15 ? 'leftFingers' : 'rightFingers' ) : i < 40 ? ( i < 35 ? 'leftFingers' : 'rightFingers' ) : i < 41 ? 'leftFingers' : 'rightFingers' );

}
const ROUND = new Set( [ 0, 1, 2, 3 ].map( ( l ) => TURNS * 3 + LIMB + l * EACH + SIDE ) );

/** where a hand is as it passes the hip, and a foot as it goes round the other leg: the way there from the middle of its ways (LIMBS),
 * and how far the elbow or the knee is bent (rad) */
const PASSES = LIMBS.map( ( { middle }, l ) => {

	const q = new Float64Array( 4 ), v = new Float64Array( 3 ), side = l % 2 ? - 1 : 1, way = l < 2 ? unit( [ 0.71 * side, - 0.68, - 0.18 ] ) : unit( [ 0.1 * side, - 0.95, 0.3 ] );
	between( q, 0, middle, 0, way, 0 );
	toVector( v, 0, q, 0 );
	return [ ...v, l < 2 ? 1.07 : 1.95 ];

} );
/** how much of the way there a hand is led that has to go right round (at the middle of its way it is still off by half) */
const LED = 0.9;
/** the least time an arm and a leg, and with it the whole body, take to come round by a rad (s). They have a weight, and what pushes
 * them is only so strong: four times as far takes twice as long. (An arm's is that of the quickest fifth of what was captured of people) */
export const THROWS = 0.38;
const SWINGS = 0.3;

/** how much longer than its shoulder an elbow takes, and at the least a wrist */
const ELBOWS = 1.25, WRISTS = 1.3;
/** to be led out and back takes the push of a way so many times as long */
const ROUNDS = 4;

/** the parts that stop what they have of speed and no use for, each by those of its numbers that go one way together: a limb's way and its elbow
 * or knee, a hand's turn and its roll */
const STOPS = [
	...( [ 'leftArm', 'rightArm', 'leftLeg', 'rightLeg' ] as const ).map( ( name, l ) => ( { p: PARTS.indexOf( name ), of: ( l < 2 ? [ 0, 1, 2 ] : [ 0, 1, 2, BENT ] ).map( ( k ) => TURNS * 3 + LIMB + l * EACH + k ) } ) ),
	...( [ 'leftElbow', 'rightElbow' ] as const ).map( ( name, l ) => ( { p: PARTS.indexOf( name ), of: [ TURNS * 3 + LIMB + l * EACH + BENT ] } ) ),
	...( [ 'leftHand', 'rightHand' ] as const ).map( ( name, l ) => ( { p: PARTS.indexOf( name ), of: [ ...[ 0, 1, 2 ].map( ( k ) => T[ name ] * 3 + k ), TURNS * 3 + ROLL + l ] } ) ),
];
/** what goes one way together of each limb: where it goes, its elbow or its knee, the side that is turned to, and how its hand or its foot is turned; and how fast none of them is ever to go
 * (rad/s): what seems to was put there */
const WAYS = ( [ [ 'leftArm', 'leftElbow', 'leftHand', 'leftHand' ], [ 'rightArm', 'rightElbow', 'rightHand', 'rightHand' ], [ 'leftLeg', 'leftLeg', 'leftLeg', 'leftFoot' ], [ 'rightLeg', 'rightLeg', 'rightLeg', 'rightFoot' ] ] as const ).flatMap( ( [ way, bent, turned, end ], l ) => {

	const at = TURNS * 3 + LIMB + l * EACH, p = PARTS.indexOf( way );
	return [ { p, of: [ at, at + 1, at + 2 ] }, { p: PARTS.indexOf( bent ), of: [ at + BENT ] }, { p, of: [ at + SIDE ] }, { p: PARTS.indexOf( turned ), of: [ 0, 1, 2 ].map( ( k ) => T[ end ] * 3 + k ) } ];

} ), LEAPS = 15;
const LEGS = new Set( [ PARTS.indexOf( 'leftLeg' ), PARTS.indexOf( 'rightLeg' ) ] );
/** how long that takes them (s a rad/s), and at the least (s); and how much longer a leg takes, which weighs more */
const HALTS = 0.022, HALTED = 0.15, HEAVY = 1.5;
/** which of the numbers are how far an elbow or a knee is bent, how far it is at the least (rad), how far it gets as it stops (a share of its speed by the time), and the
 * least time it does so in (s) */
const BENDS_AT = new Set( LIMBS.map( ( _, l ) => TURNS * 3 + LIMB + l * EACH + BENT ) ), STRAIGHTENS = 0.12, GETS = 0.196, LOCKS = 0.06;

const _a = new Float64Array( 4 ), _b = new Float64Array( 4 ), _p = new Float64Array( 3 );
const over = ( x: number, from: number, to: number ): number => { const t = Math.min( Math.max( ( x - from ) / ( to - from ), 0 ), 1 ); return t * t * ( 3 - 2 * t ); };

/** How much a hand is on its body's back, and not beside it (0 to 1). */
function behind( { numbers }: Readonly<Stance>, l: number ): number {

	fromVector( _a, 0, numbers, LIMB + l * EACH );
	turn( _p, 0, _a, 0, LIMBS[ l ].middle, 0 );
	const far = Math.cos( numbers[ LIMB + l * EACH + BENT ] / 2 );
	return ( 1 - over( _p[ 0 ] * far * ( l ? - 1 : 1 ), 0.1, 0.45 ) ) * over( - _p[ 2 ] * far, 0, 0.22 );

}

/** How much a leg is crossed before the other, drawn up as one's is who sits so (0 to 1): a step that crosses the other foot goes straight there. */
function crossed( { numbers }: Readonly<Stance>, l: number ): number {

	const drawnUp = over( numbers[ LIMB + l * EACH + BENT ], 1.1, 1.7 );
	if ( drawnUp === 0 ) return 0;
	fromVector( _a, 0, numbers, LIMB + l * EACH );
	turn( _p, 0, _a, 0, LIMBS[ l ].middle, 0 );
	return drawnUp * over( - _p[ 0 ] * Math.cos( numbers[ LIMB + l * EACH + BENT ] / 2 ) * ( l % 2 ? - 1 : 1 ), 0.05, 0.2 );

}
const aways = [ behind, behind, crossed, crossed ] as const, NAMES = [ 'leftArm', 'rightArm', 'leftLeg', 'rightLeg' ] as const;

/** What a stance is off another by: a turn each, as the axis times the angle, then the numbers. */
function less( stance: Readonly<Stance>, other: Readonly<Stance>, out: Float64Array ): void {

	for ( let t = 0; t < TURNS; t ++ ) {

		for ( let k = 0; k < 4; k ++ ) _a[ k ] = k < 3 ? - other.turns[ t * 4 + k ] : other.turns[ t * 4 + k ];
		mul( _b, 0, stance.turns, t * 4, _a, 0 );
		toVector( out, t * 3, _b, 0 );

	}
	for ( let i = 0; i < NUMBERS; i ++ ) out[ TURNS * 3 + i ] = stance.numbers[ i ] - other.numbers[ i ];
	for ( const i of ROUND ) out[ i ] = wrap( out[ i ] );
	// (an arm that has gone past right behind him is told on from there, farther round than half a turn: it comes back the nearer way)
	for ( let n = LIMB; n < LIMB + 2 * EACH; n += EACH ) {

		const { numbers: to } = stance, { numbers: at } = other, far = Math.hypot( to[ n ], to[ n + 1 ], to[ n + 2 ] );
		if ( far < Math.PI && Math.hypot( at[ n ], at[ n + 1 ], at[ n + 2 ] ) < Math.PI ) continue;
		const back = 2 * Math.PI / Math.max( far, 1e-6 ), o = TURNS * 3 + n, [ x, y, z ] = [ 0, 1, 2 ].map( ( k ) => out[ o + k ] - to[ n + k ] * back );
		if ( x * x + y * y + z * z < out[ o ] ** 2 + out[ o + 1 ] ** 2 + out[ o + 2 ] ** 2 ) out[ o ] = x, out[ o + 1 ] = y, out[ o + 2 ] = z;

	}

}

/** A stance and what a body is off it by. */
function lay( stance: Readonly<Stance>, off: Float64Array, by: number, out: Stance ): void {

	for ( let t = 0; t < TURNS; t ++ ) {

		for ( let k = 0; k < 3; k ++ ) _b[ k ] = off[ t * 3 + k ] * by;
		fromVector( _a, 0, _b, 0 );
		mul( out.turns, t * 4, _a, 0, stance.turns, t * 4 );

	}
	for ( let i = 0; i < NUMBERS; i ++ ) out.numbers[ i ] = stance.numbers[ i ] + off[ TURNS * 3 + i ] * by;

}

export class Flow {

	/** the body as it is */
	readonly shown = newStance();
	private readonly off = new Float64Array( ALL );
	private readonly rate = new Float64Array( ALL );
	private readonly push = new Float64Array( ALL );
	// how fast the body goes, all told
	private readonly pace = new Float64Array( ALL );
	private readonly left = new Float64Array( PARTS.length );
	private readonly asked = new Float64Array( PARTS.length ).fill( - 1 );
	private readonly fresh = new Uint8Array( PARTS.length );
	private went = 0;
	private readonly was = newStance();
	private readonly to = newStance();
	private readonly some = new Float64Array( ALL );
	// how each limb is led aside on its way (as its numbers are), and how long that way takes
	private readonly aside = LIMBS.map( () => new Float64Array( 4 ) );
	private readonly long = new Float64Array( 4 );
	// what the body is off by for the speed it has to stop, on top of that, and how long each part still takes to
	private readonly spare = new Float64Array( ALL );
	private readonly spareRate = new Float64Array( ALL );
	private readonly sparePush = new Float64Array( ALL );
	private readonly halts = new Float64Array( PARTS.length );
	private readonly all = new Float64Array( ALL );
	private begun = false;

	/** What these parts are to be is another thing from the next step on: they are there in so many seconds. */
	go( parts: readonly Part[], seconds: number ): void {

		for ( const name of parts ) {

			const p = PARTS.indexOf( name );
			this.asked[ p ] = Math.max( seconds, 0.03 );
			// (the elbow goes with its arm)
			if ( p === ARM || p === ARM + 1 ) this.asked[ p - ARM + ELBOW ] = this.asked[ p ];

		}

	}

	/** What these parts are to be is told only now, a step after they were told to go: they are there when they were to be. */
	after( parts: readonly Part[] ): void {

		for ( const name of parts ) {

			const p = PARTS.indexOf( name );
			if ( this.fresh[ p ] && this.asked[ p ] < 0 ) this.go( [ name ], this.left[ p ] );

		}

	}

	/** What carries the body goes up so much faster at a stroke (`up`, legs a second), as where feet meet the ground or leave it, and it was just told to go: the
	 * hips go on as fast in the world as they went. (A stance does not tell how fast it is carried.)
	 * `went`: how far that still went down in this step (legs), which the hips are not to go once more. */
	jolt( up: number, went = 0 ): void {

		this.pace[ RISES ] -= up;
		this.went = went;

	}

	/** What the body is seen from turned under it by so much (rad, about the upright): it is as it was in the world, and goes on as it went. */
	rounds( by: number ): void {

		const around = ( v: Float64Array, o: number ) => turn( v, o, _b, 0, v, o );
		_b[ 0 ] = _b[ 2 ] = 0;
		_b[ 1 ] = Math.sin( by / 2 );
		_b[ 3 ] = Math.cos( by / 2 );
		for ( const { turns, numbers } of [ this.shown, this.was, this.to ] ) {

			mul( turns, 0, _b, 0, turns, 0 );
			around( numbers, AT );

		}
		// (all else of a stance is told from the hips)
		for ( const way of [ this.off, this.rate, this.push, this.pace ] ) {

			around( way, 0 );
			around( way, TURNS * 3 + AT );

		}

	}

	/** The next step's stance is had at once. */
	cut(): void { this.begun = false; }

	/** A step toward the stance that is asked for. */
	step( dt: number, stance: Readonly<Stance> ): void {

		const { shown, off, rate, push, pace, left, asked, fresh, was, to, some } = this;
		if ( ! this.begun ) {

			this.begun = true;
			for ( const a of [ off, rate, push, pace, left ] ) a.fill( 0 );
			asked.fill( - 1 );
			fresh.fill( 0 );
			this.went = 0;
			for ( const a of [ ...this.aside, this.spare, this.spareRate, this.sparePush, this.halts ] ) a.fill( 0 );
			copyStance( stance, shown );
			copyStance( stance, to );
			return;

		}
		// (how fast what is newly asked for goes is known a step later. What the body is then off by, going on as it did, tells how that
		// goes: of two turns that is not the one's speed less the other's)
		if ( fresh.some( ( f ) => f > 0 ) ) {

			lay( shown, pace, dt, was );
			less( was, stance, some );
			for ( let i = 0; i < ALL; i ++ ) if ( fresh[ OF[ i ] ] ) rate[ i ] = ( some[ i ] - off[ i ] ) / dt;
			for ( const i of ROUND ) if ( fresh[ OF[ i ] ] ) rate[ i ] = wrap( some[ i ] - off[ i ] ) / dt;
			// (and past half a turn the way back is the other way round)
			for ( let i = 0; i < TURNS * 3; i += 3 ) if ( fresh[ OF[ i ] ] && Math.hypot( some[ i ] - off[ i ], some[ i + 1 ] - off[ i + 1 ], some[ i + 2 ] - off[ i + 2 ] ) > 1 ) for ( let k = 0; k < 3; k ++ ) rate[ i + k ] = pace[ i + k ];
			// (nor is it a speed if what is asked for was put elsewhere right after it was asked for: the body is off by that, too)
			for ( const { p, of } of WAYS ) if ( fresh[ p ] && Math.hypot( ...of.map( ( i ) => rate[ i ] - pace[ i ] ) ) > LEAPS ) for ( const i of of ) off[ i ] = some[ i ], rate[ i ] = pace[ i ];
			for ( const { p, of } of STOPS ) if ( fresh[ p ] ) this.parts( p, of );
			fresh.fill( 0 );

		}
		copyStance( shown, was );
		if ( asked.some( ( a ) => a > 0 ) ) {

			lay( shown, pace, dt, shown );
			shown.numbers[ AT + 1 ] += this.went;
			less( shown, stance, some );
			for ( let i = 0; i < ALL; i ++ ) if ( asked[ OF[ i ] ] > 0 ) {

				off[ i ] = some[ i ];
				rate[ i ] = pace[ i ];

			}
			// (what it is off by for its speed is in that)
			for ( const { p, of } of STOPS ) if ( asked[ p ] > 0 ) {

				for ( const i of of ) push[ i ] += this.sparePush[ i ], this.spare[ i ] = this.spareRate[ i ] = this.sparePush[ i ] = 0;
				this.halts[ p ] = 0;

			}

		}
		for ( let i = 0; i < ALL; i ++ ) if ( ! ( asked[ OF[ i ] ] > 0 ) && left[ OF[ i ] ] > 0 ) away( off, rate, push, i, left[ OF[ i ] ], dt );
		for ( const { p, of } of STOPS ) if ( this.halts[ p ] > 0 ) {

			for ( const i of of ) away( this.spare, this.spareRate, this.sparePush, i, this.halts[ p ], dt );
			this.halts[ p ] = Math.max( this.halts[ p ] - dt, 0 );

		}
		this.aside.forEach( ( aside, l ) => {

			const p = PARTS.indexOf( NAMES[ l ] );
			if ( asked[ p ] < 0 ) return;
			const round = Math.abs( aways[ l ]( was, l ) - aways[ l ]( stance, l ) ) * LED, n = LIMB + l * EACH;
			for ( let k = 0; k < 4; k ++ ) aside[ k ] = ( PASSES[ l ][ k ] - ( was.numbers[ n + k ] + stance.numbers[ n + k ] ) / 2 ) * round;
			// (no arm is quicker than a person throws, whatever it is asked, and no leg than it swings)
			const way = Math.hypot( ROUNDS * aside[ 0 ], ROUNDS * aside[ 1 ], ROUNDS * aside[ 2 ], off[ TURNS * 3 + n ], off[ TURNS * 3 + n + 1 ], off[ TURNS * 3 + n + 2 ] );
			this.long[ l ] = asked[ p ] = Math.max( asked[ p ], ( l < 2 ? THROWS : SWINGS ) * Math.sqrt( way ) );
			if ( l > 1 ) return;
			asked[ ELBOW + l ] = asked[ p ] * ELBOWS;
			if ( asked[ HAND + l ] > 0 ) asked[ HAND + l ] = Math.max( asked[ HAND + l ], asked[ p ] * WRISTS );

		} );
		if ( asked[ HIPS ] > 0 ) asked[ HIPS ] = Math.max( asked[ HIPS ], SWINGS * Math.sqrt( Math.hypot( off[ 0 ], off[ 1 ], off[ 2 ] ) ) );
		for ( let p = 0; p < PARTS.length; p ++ ) {

			if ( asked[ p ] > 0 ) {

				left[ p ] = asked[ p ];
				asked[ p ] = - 1;
				fresh[ p ] = 1;

			} else left[ p ] = Math.max( left[ p ] - dt, 0 );

		}
		for ( let i = 0; i < ALL; i ++ ) this.all[ i ] = off[ i ] + this.spare[ i ];
		lay( stance, this.all, 1, shown );
		this.aside.forEach( ( aside, l ) => {

			const t = 1 - left[ PARTS.indexOf( NAMES[ l ] ) ] / this.long[ l ], by = 64 * ( t * ( 1 - t ) ) ** 3;
			if ( by > 0 ) for ( let k = 0; k < 4; k ++ ) shown.numbers[ LIMB + l * EACH + k ] += aside[ k ] * by;

		} );
		less( shown, was, pace );
		for ( let i = 0; i < ALL; i ++ ) pace[ i ] /= dt;
		pace[ RISES ] -= this.went / dt;
		this.went = 0;
		copyStance( stance, to );

	}

	// What a part has of speed and of push, parted into what takes it to where it is to be in the time it has, and the rest. (On the way of the
	// least jerk it comes there from its own side as long as four times the speed by that time, and half the push by its square, are no more
	// than ten times the way.)
	private parts( p: number, of: readonly number[] ): void {

		const { off, rate, push, spare, spareRate, sparePush } = this, time = this.left[ p ];
		let far = 1e-9, goes = 0, pushed = 0, had = 0;
		for ( const i of of ) far += off[ i ] ** 2, goes -= off[ i ] * rate[ i ], pushed -= off[ i ] * push[ i ];
		far = Math.sqrt( far );
		const speed = Math.min( Math.max( goes / far, 0 ), 2.5 * far / time ), more = Math.min( Math.max( pushed / far, 0 ), ( 20 * far - 8 * speed * time ) / time ** 2 );
		for ( const i of of ) {

			const way = - off[ i ] / far;
			spare[ i ] = 0;
			spareRate[ i ] = rate[ i ] - way * speed;
			sparePush[ i ] = push[ i ] - way * more;
			rate[ i ] = way * speed;
			push[ i ] = way * more;
			had += spareRate[ i ] ** 2;

		}
		let halts = Math.min( Math.max( HALTS * Math.sqrt( had ), HALTED ) * ( LEGS.has( p ) ? HEAVY : 1 ), time );
		// (an elbow or a knee that stretches has only so far to go until it is straight: a fifth of its speed by the time it stops in is how far it still gets)
		for ( const i of of ) if ( BENDS_AT.has( i ) && spareRate[ i ] < 0 ) halts = Math.min( halts, Math.max( ( this.shown.numbers[ i - TURNS * 3 ] - STRAIGHTENS ) / ( GETS * - spareRate[ i ] ), LOCKS ) );
		this.halts[ p ] = halts;

	}

}

import { J, QUAT } from '../motion/index.ts';
import { DEG, X, mix, putLeg } from './Hands.ts';
import { Spring } from './Spring.ts';
import { AT, BENT, EACH, LIMB, LIMBS, ROLL, SIDE, T, TOES, about, atLeast, copyStance, jointsOf, newJoints, newStance, reachFor, type Stance, type V3 } from './Stance.ts';
import { overIt } from './Tread.ts';

// How a body on its feet gets off the ground, how it hangs over it, and what it does as it comes back.
//
// Nobody rises from the ground without being thrown. He bends his knees and is thrown, and stays on the toes that throw him to the last; one knee is drawn up and the
// other leg is left behind, his arms open; and he comes down onto the step he goes on with. How high his hips are is one curve, without a jump in
// its speed: bent, thrown, falling, and taken by his knees, which go on down as fast as he came. Whoever goes on to fly is thrown the same way.

/** how strongly he falls who leaps (m/s²: less than a man does, an adept is light), how high he gets, standing and running (m), how deep he bends for it (legs), how long that takes (s),
 * how far he is on his toes as they leave the ground (legs), and how long his knees take a fall (s) */
const FALLS = 7.5, HIGH = [ 0.85, 0.75 ] as const, DEEP = [ 0.16, 0.13 ] as const, BENDS = [ 0.11, 0.09 ] as const, TIPTOE = 0.01, TAKES = [ 0.13, 0.11 ] as const;
/** how far the heels come up of who is thrown (rad), how long his legs still stretch once they have left the ground (s), and how far (shares of their length), from how near the ground on they give way before
 * they meet it (m), and how long his arms take to come home once he is down (s) */
const HEELS = 58 * DEG, ONWARD = 0.045, STRAIGHT = 0.995, SOFT = 0.08, HOME = 0.45;
/** how fast his heels still come up as he leaves the ground (shares of their mean speed); and how high the foot is at the least that is brought ahead, and from how much higher on it is kept so (legs) */
const ROLLS = 1.4, OVER = [ 0, 0.05 ] as const;
/** how much of a stride before the leg that leads is farthest ahead he comes down at the soonest, as he is thrown, and where in it he does come down */
const BEFORE = 0.32, DOWN = 1.03;

/** The leg that leads and the one that trails: how far the thigh is ahead, the knee bent and the toes down; how far the arms are ahead and out, and the elbows bent; and how far
 * the hips, the spine and the chest are pitched ahead (degrees). */
interface Held { lead: V3; trail: V3; arms: V3; trunk: V3 }
const THROWN: Held = { lead: [ 34, 66, 40 ], trail: [ - 14, 8, 58 ], arms: [ 6, 20, 26 ], trunk: [ 3, 3, 0 ] };
const FLOATS: Held = { lead: [ 66, 84, 32 ], trail: [ - 6, 24, 72 ], arms: [ - 22, 40, 22 ], trunk: [ 3, 1, - 5 ] };

const { from, mul, partOf, seenFrom, wrap } = QUAT;
const smoothest = ( v: number ): number => { const x = Math.min( Math.max( v, 0 ), 1 ); return x * x * x * ( x * ( x * 6 - 15 ) + 10 ); };
const _q = new Float64Array( 4 ), _v = new Float64Array( 3 );

type Of = 'trunk' | 'leftArm' | 'rightArm' | 'leftLeg' | 'rightLeg';
/** what of a stance each part is: its turns, and its numbers */
const PARTS: Readonly<Record<Of, { turns: readonly number[]; numbers: readonly number[] }>> = {
	trunk: { turns: [ T.hips, T.spine, T.chest ], numbers: [ AT, AT + 2 ] },
	leftArm: { turns: [ T.leftShoulder, T.leftHand ], numbers: [ ...limb( 0 ), ROLL ] }, rightArm: { turns: [ T.rightShoulder, T.rightHand ], numbers: [ ...limb( 1 ), ROLL + 1 ] },
	leftLeg: { turns: [ T.leftFoot ], numbers: [ ...limb( 2 ), TOES ] }, rightLeg: { turns: [ T.rightFoot ], numbers: [ ...limb( 3 ), TOES + 1 ] },
};
const SIDES = new Set( LIMBS.map( ( _, l ) => LIMB + l * EACH + SIDE ) ), LEGS = [ 'leftLeg', 'rightLeg' ] as const, ARMS = [ 'leftArm', 'rightArm' ] as const;
function limb( l: number ): number[] { return Array.from( { length: EACH }, ( _, k ) => LIMB + l * EACH + k ); }

/** So much of the way from one stance to another, in these parts of it. */
function toward( is: Stance, to: Readonly<Stance>, by: number, parts: readonly Of[] ): void {

	if ( by === 0 ) return;
	for ( const name of parts ) {

		const { turns, numbers } = PARTS[ name ];
		for ( const t of turns ) {

			from( _q, 0, is.turns, t * 4, to.turns, t * 4 );
			partOf( _q, 0, _q, 0, by );
			mul( is.turns, t * 4, is.turns, t * 4, _q, 0 );

		}
		for ( const n of numbers ) is.numbers[ n ] += ( SIDES.has( n ) ? wrap( to.numbers[ n ] - is.numbers[ n ] ) : to.numbers[ n ] - is.numbers[ n ] ) * by;

	}

}

export class Leap {

	/** he is about to leave the ground; or is over it because he leapt, and comes down again */
	does: 'off' | 'hop' | null = null;
	private readonly leg: number;
	private readonly offsets: ArrayLike<number>;
	// how he is thrown, and hangs, for either leg that leads (0: the left)
	private readonly held: readonly ( readonly [ Stance, Stance ] )[];
	private readonly pose = newStance();
	// how he was as his toes left the ground, and how high his hips are without all this (legs)
	private readonly left = newStance();
	private readonly before = newStance();
	private tick = 1;
	private level = 0;
	private leads = 0;
	private time = 0;
	private goes = 0;
	// how long he is in the air (s), and for how long he has been down (s)
	private long = 1;
	private down = HOME;
	// what his knees have still to take of a fall (legs)
	private takes = new Spring( 1, 1 / TAKES[ 0 ], 1 );

	/** `stands`: how he stands, whose arms the leap's own are told from. */
	constructor( leg: number, offsets: ArrayLike<number>, stands: Readonly<Stance> ) {

		this.leg = leg;
		this.offsets = offsets;
		this.held = [ 0, 1 ].map( ( leads ) => [ made( THROWN, leads, offsets, stands ), made( FLOATS, leads, offsets, stands ) ] as const );

	}

	stop(): void { this.does = null; }
	reset(): void { this.stop(); this.takes.reset( 0 ); this.down = HOME; }

	private get deep(): number { return mix( ...DEEP, this.goes ); }
	// (his toes leave the ground at a step, not between two: his hips would have gone on for what is left of it as fast as they are thrown, on legs that are straight by then)
	private get bends(): number { return Math.ceil( ( mix( ...BENDS, this.goes ) + this.throws ) / this.tick ) * this.tick - this.throws; }
	/** how fast his legs throw him (m/s), and in how long they do, once they are bent (s) */
	get thrown(): number { return Math.sqrt( 2 * FALLS * mix( ...HIGH, this.goes ) ); }
	private get throws(): number { return 2 * ( this.deep + TIPTOE ) * this.leg / this.thrown; }

	/** He is to leave the ground: `goes`, how much of his pace he is at (0 to 1); `phase`, where in his stride: the leg that swings ahead leads. */
	leaves( goes: number, phase: number ): void { Object.assign( this, { does: 'off', time: 0, goes, leads: goes > 0 && phase < 0.5 ? 1 : 0 } ); }

	/** His feet have left it. */
	get isOff(): boolean { return this.does === 'off' && this.time > this.bends + this.throws - this.tick / 2; }

	/** He is in the air, to come down again at once. */
	hops(): void {

		this.time -= this.bends + this.throws;
		this.does = 'hop';
		this.long = ( this.thrown + Math.sqrt( this.thrown ** 2 + 2 * FALLS * ( TIPTOE * this.leg + SOFT ) ) ) / FALLS;

	}

	/** Until he is down again who leapt (s), how fast he goes up (m/s), and how high over the ground he is (m). */
	get until(): number { return this.long - this.time; }
	get rises(): number { return this.thrown - FALLS * this.time; }
	get high(): number { return this.rises > 0 ? this.free : atLeast( this.free, 0, SOFT ); }
	// (how high he would be if there were no ground; and how much he still is on his toes: legs)
	private get free(): number { return ( TIPTOE - this.toes ) * this.leg + ( this.thrown - FALLS * this.time / 2 ) * this.time; }
	private get toes(): number { return TIPTOE * ( 1 - smoothest( this.time / this.long ) ); }

	/** Where in his stride he is to be who goes on as he leaps, so that he comes down onto the leg that leads. `stride`: how long one takes (s). */
	phase( stride: number ): number | null { return this.does === 'hop' && this.goes > 0 ? DOWN + this.leads / 2 - Math.min( this.until / stride, BEFORE ) : null; }

	/** How far each heel is up of who is thrown (rad): both, or of who goes that of the leg he is thrown by. */
	get heels(): readonly [ number, number ] {

		if ( this.does !== 'off' ) return [ 0, 0 ];
		// (they are still on their way up as his toes leave the ground, and so his feet go on to point down)
		const u = Math.min( Math.max( ( this.time - this.bends * 0.8 ) / ( this.bends * 0.2 + this.throws ), 0 ), 1 ), by = HEELS * u * u * ( 3 - 2 * u + ROLLS * ( u - 1 ) );
		return this.goes > 0 ? this.leads ? [ by, 0 ] : [ 0, by ] : [ by, by ];

	}

	/** How much lower his hips are for it (legs). */
	get lower(): number {

		const { does, time: t, bends, throws, deep } = this, taken = this.takes.at[ 0 ], u = ( t - bends ) / throws;
		if ( does === 'hop' ) return ( this.high - this.free ) / this.leg - this.toes;
		if ( does === null ) return taken;
		return t < bends ? mix( taken, deep, smoothest( t / bends ) ) : deep - ( deep + TIPTOE ) * ( u < 1 ? u * u : 2 * u - 1 );

	}

	/** His feet are on the ground, which he came to so fast; `goes`: how much of his pace he is at (0 to 1). */
	touches( falls: number, goes: number ): void {

		const { does, lower } = this;
		this.stop();
		this.down = does === 'hop' ? 0 : HOME;
		this.takes = new Spring( 1, 1 / mix( ...TAKES, goes ), 1 );
		this.takes.at[ 0 ] = does === 'hop' ? lower : 0;
		this.takes.rate[ 0 ] = falls / this.leg;

	}

	step( dt: number ): void {

		this.tick = dt;
		this.time += dt;
		this.down += dt;
		this.takes.step( dt, 0 );

	}

	/** Laid over how he stands or goes. */
	lays( stance: Stance ): void {

		const { offsets, does, time: t, pose, left, before, bends, throws, long, leads, lower, held: { [ leads ]: [ thrown, floats ] } } = this, high = AT + 1;
		if ( does === 'off' ) {

			const by = smoothest( ( t - bends * 0.45 ) / ( bends * 0.55 + throws ) );
			// (the leg that throws him has its foot on the ground)
			this.level = stance.numbers[ high ] + lower;
			toward( stance, thrown, by, this.goes > 0 ? [ LEGS[ leads ] ] : [] );
			if ( this.goes > 0 ) overIt( stance, offsets, leads + 2, ...OVER, smoothest( t / ( bends * 0.6 ) ) );
			toward( stance, thrown, smoothest( ( t - bends * 0.5 ) / ( bends * 0.5 + throws ) ), ARMS );
			copyStance( left, before );
			copyStance( stance, left );

		} else if ( does === 'hop' ) {

			const by = 1 - smoothest( ( t / long - 0.45 ) / 0.5 );
			copyStance( left, pose );
			// (his legs stretch on for a moment, as fast as they threw him, till they are all but straight: his toes would else be torn off the ground)
			toward( pose, before, - ONWARD / this.tick * ( 1 - Math.exp( - t / ONWARD ) ), LEGS );
			for ( const l of [ 2, 3 ] ) {

				const n = LIMB + l * EACH + BENT, was = Math.cos( left.numbers[ n ] / 2 ), fast = ( was - Math.cos( before.numbers[ n ] / 2 ) ) / this.tick, lasts = fast > 0 ? Math.min( ONWARD, Math.max( STRAIGHT - was, 0 ) / fast ) : ONWARD;
				pose.numbers[ n ] = 2 * Math.acos( Math.min( was + fast * lasts * ( 1 - Math.exp( - t / Math.max( lasts, 1e-6 ) ) ), 1 ) );

			}
			toward( pose, floats, smoothest( ( t / long + 0.02 ) / 0.45 ), [ 'trunk', ...ARMS, ...LEGS ] );
			toward( stance, pose, by, [ 'trunk', ...LEGS ] );
			toward( stance, pose, 1 - 0.75 * smoothest( ( t / long - 0.5 ) / 0.5 ), ARMS );
			stance.numbers[ high ] += ( this.level - lower - stance.numbers[ high ] ) * by;

		} else if ( this.down < HOME ) toward( stance, floats, 0.25 * ( 1 - smoothest( this.down / HOME ) ), ARMS );

	}

}

// One of them as a stance.
function made( { lead, trail, arms: [ ahead, out, elbow ], trunk }: Held, leads: number, offsets: ArrayLike<number>, stands: Readonly<Stance> ): Stance {

	const stance = newStance(), { turns, numbers } = stance, joints = newJoints();
	copyStance( stands, stance );
	numbers[ AT ] = 0;
	trunk.forEach( ( pitch, k ) => about( turns, ( T.hips + k ) * 4, X, ( pitch - ( k ? trunk[ k - 1 ] : 0 ) ) * DEG ) );
	jointsOf( stance, { offsets }, joints );
	[ 1, - 1 ].forEach( ( side, i ) => {

		const [ thigh, knee, toes ] = i === leads ? lead : trail, { mid, end } = LIMBS[ i ], [ a, b ] = [ mid, end ].map( ( j ) => Math.hypot( offsets[ j * 3 ], offsets[ j * 3 + 1 ], offsets[ j * 3 + 2 ] ) );
		// (told from the hips as they are pitched)
		putLeg( stance, offsets, side as 1 | - 1, { ahead: thigh + trunk[ 0 ], aside: 0, knee, stretch: toes + thigh - knee } );
		numbers[ TOES + i ] = 0;
		// the arm: its two bones hang so far out, the lower one farther ahead
		const way = ( up: number ): V3 => [ side * Math.sin( out * DEG ), - Math.cos( out * DEG ) * Math.cos( up * DEG ), Math.cos( out * DEG ) * Math.sin( up * DEG ) ], upper = way( ahead ), fore = way( ahead + elbow ), to = new Float64Array( 3 );
		for ( let k = 0; k < 3; k ++ ) to[ k ] = ( upper[ k ] * a + fore[ k ] * b ) / ( a + b );
		seenFrom( to, 0, joints.turns, J.chest * 4, to, 0 );
		seenFrom( _v, 0, joints.turns, J.chest * 4, upper, 0 );
		reachFor( stance, i, offsets, to, null, [ _v[ 0 ], _v[ 1 ], _v[ 2 ] ] );

	} );
	return stance;

}

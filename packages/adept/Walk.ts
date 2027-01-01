import { QUAT, type BodyFigure } from '../motion/index.ts';
import type { Vec } from './Command.ts';
import type { Drive } from './Drive.ts';
import type { Solids } from './Flight.ts';
import { X, clamp, mix, smooth } from './Hands.ts';
import { FEET, type Feet } from './Poses.ts';
import { Spring } from './Spring.ts';
import { AT, FINGERS, LIMB, LIMBS, EACH, SIDE, T, TOES, about, jointsOf, newJoints, newStance, reachFor, reaches, type Stance } from './Stance.ts';

// A body on its feet: it stands, walks and runs, and turns and stops by the way.
//
// Three loops are all there is to it: how he stands, one stride of a walk and one of a run (strides.data.ts). They are a captured person's, under an adept's bearing, and
// each is told with the pace it is at. So the pace is what he is asked for, and his legs follow from it: he stands and walks by shares as he sets off, walks and runs by
// shares as he gets faster, both at the same moment of their stride, and what of a foot is on the ground goes back under him as fast as he goes on.
//
// He goes the way he faces, and comes round to where he is sent by the way. Whoever looks at something goes any way without turning from it: his feet then go to and fro along
// that way, by shorter steps.
//
// What no loop has is put on top of it, and is little: the ground under each foot, a foot that is to stand elsewhere (for what he does, or because he has turned over it, or
// come to a halt), which takes one step there, and hips that are lower for it.
//
// That a foot which stands stays where it is in the world, whatever he does over it, is Tread.ts's.

/** A loop: how fast he goes by it (m/s), how long it takes (s), from when to when the left foot and the right one stand (shares of it), and its moments: the turns of a stance but its
 * neck and head as vectors, then its numbers up to the fingers (ten thousandths). */
export interface Loop { speed: number; time: number; stands: readonly [ readonly [ number, number ], readonly [ number, number ] ] | null; keys: readonly ( readonly number[] )[] }
export interface Strides { stands: Loop; walk: Loop; run: Loop }

/** how high a step is that it takes, and how far before it an edge is seen by who comes down to walk on (m) */
export const STEP_UP = 0.5, EDGE = 1;

/** how long he takes to be at a walk from a stand, and at a run from a walk (s); and how soon he goes slower or faster than either (1/s) */
const SETS_OFF = 0.3, HURRIES = 0.4, SETTLES = 9;
/** how fast he comes round for how far that is (1/s), at the most (rad/s), and how soon he turns that fast (1/s) */
const COMES = 7, ROUND = 11, TURNS = 30;
/** how far to the side he looks who turns, at the most (rad) */
const LOOKS = 0.9;
/** how soon he goes another way who does not turn to it (1/s), and how long he takes from the one way of going to the other (s) */
const SENDS = 16, LOOKS_ON = 0.42;
/** how fast he goes aside, and back (shares of his pace ahead), how far his feet go to and fro then (likewise), and how much farther apart they are who goes aside (legs) */
const BESIDES = 0.6, BACK = 0.62, SHORT = 0.36, SHORTER = 0.7, WIDE = 0.07;
/** from how fast on he comes down running on (m/s), how soon what he had more of is gone (1/s), and from how much of it on his feet do not stand (m/s) */
const RUNS_ON = 1.2, LOSES = 7, SLIDES = 0.9;
/** how soon he is as fast as a push has him (1/s) */
const PUSHED = 28;
/** where in a stride he sets off: the left foot is on its way back */
const BEGINS = 0.12;
/** from how far from where it is to stand on a foot takes a step (legs), of who stands and of who still goes, how long that takes, a short and a long one (s), and how high it goes (legs) */
const AWAY = [ 0.12, 0.28 ] as const, TAKES = [ 0.26, 0.42 ] as const, LIFTS = 0.055;
/** how soon he is as high as the ground, and a foot is (1/s); and how far before a foot that swings the ground is seen (m) */
const RISES = 16, FINDS = 17, BEFORE = 0.42;
/** how much lower he is at the most for a foot that stands lower than he does (legs), and how soon (1/s) */
const SINKS = 0.24, LOWERS = 16;
/** how steep the ground under a sole is at the most (rad): what is steeper is an edge; how far its heel is behind its ball, and where that is from the ankle (legs) */
const STEEP = 0.45, LONG = 0.185, BALL = [ - 0.054, 0.135 ] as const;
/** how far behind his feet the hips of one are who is bent at a right angle, and of one who has bent his knees (shares of how far) */
const BACKS = 0.2, SITS = 0.25;

const { from, fromVector, mul, seenFrom, turn, wrap } = QUAT;
const TURNED = [ T.hips, T.spine, T.chest, T.leftShoulder, T.rightShoulder, T.leftHand, T.rightHand, T.leftFoot, T.rightFoot ] as const, NUMBERS = TURNED.length * 3, TOLD_TO = FINGERS - AT, TOLD = 1e-4;
/** how far down the front of what is turned so points (rad) */
const pitchOf = ( [ x, y, z, w ]: ArrayLike<number> & Iterable<number> ): number => Math.asin( clamp( 2 * ( w * x - y * z ), - 1, 1 ) );
const smoothest = ( u: number ): number => u * u * u * ( u * ( u * 6 - 15 ) + 10 );
const _q = new Float64Array( 4 ), _r = new Float64Array( 4 ), _to = new Float64Array( 3 ), _v = new Float64Array( 3 ), joints = newJoints();

/** How one stands by his strides, before he breathes. */
export function standing( { stands }: Strides ): Stance {

	const told = new Float64Array( NUMBERS + TOLD_TO ), out = newStance();
	read( stands, 0, 1, told );
	tells( told, out );
	return out;

}

// A loop's numbers as a stance.
function tells( told: Float64Array, { turns, numbers }: Stance ): void {

	TURNED.forEach( ( t, i ) => fromVector( turns, t * 4, told, i * 3 ) );
	for ( let k = NUMBERS; k < told.length; k ++ ) numbers[ AT + k - NUMBERS ] = told[ k ];

}

/** A loop at a moment of it, between its own as smoothly as they are (Catmull and Rom), `by` so much of it over what is there. */
function read( { keys }: Loop, at: number, by: number, out: Float64Array ): void {

	const n = keys.length, x = ( at - Math.floor( at ) ) * n, i = Math.floor( x ), t = x - i, a = keys[ ( i + n - 1 ) % n ], b = keys[ i % n ], c = keys[ ( i + 1 ) % n ], d = keys[ ( i + 2 ) % n ];
	const wa = ( ( 2 - t ) * t - 1 ) * t / 2, wb = ( ( 3 * t - 5 ) * t * t + 2 ) / 2, wc = ( ( 4 - 3 * t ) * t + 1 ) * t / 2, wd = ( t - 1 ) * t * t / 2;
	for ( let k = 0; k < out.length; k ++ ) out[ k ] += ( ( a[ k ] * wa + b[ k ] * wb + c[ k ] * wc + d[ k ] * wd ) * TOLD - out[ k ] ) * by;

}

/** A foot, beside what the loops say of it. */
class Foot {

	/** how far from where it stands in truth it is as he has it (world: m), which Tread.ts tells */
	readonly off = { x: 0, z: 0 };
	/** how far aside and ahead of where it would stand by itself it is to stand (legs), as it is by now; and the step it takes there: from where to where, how much of it is over (1: all), and in how long (s) */
	aside = 0;
	ahead = 0;
	fromAside = 0;
	fromAhead = 0;
	toAside = 0;
	toAhead = 0;
	step = 1;
	takes = 1;
	lifts = 0;
	/** how high the ground is that it is over (world: m), as it has it by now and as it is, and how steep (rad) */
	readonly ground = new Spring( 1, FINDS, 1 );
	under = 0;
	slope = 0;
	/** it has left the ground, and is not down again before its own time */
	swings = false;

}

export class Walk {

	private readonly body: BodyFigure;
	private readonly strides: Strides;
	readonly place = { x: 0, y: 0, z: 0, turn: 0 };
	readonly feet = [ new Foot(), new Foot() ] as const;
	/** which of its feet stand */
	readonly stands: [ boolean, boolean ] = [ true, true ];
	/** it was to go over an edge higher than a step: it stands before it */
	edge = false;
	/** where its feet are to be from where they stand by themselves, how far each heel is raised (rad), and how far he bends ahead from the hips: what he does says so (Acts.ts, Leap.ts) */
	apart: Feet = FEET;
	heels: readonly [ number, number ] = [ 0, 0 ];
	bows = 0;

	// how much he goes and does not stand, and runs and does not walk, on their way there (0 to 1), and how much of a whole walk it is
	private sets = 0;
	private hurries = 0;
	private share = 1;
	// how many of his strides are over
	private at = BEGINS;
	private still: number;
	private turning = 0;
	private wants = 0;
	// the way he goes who looks at something, and how much he does that (0 to 1); and the way he goes at all: how much of his pace, to the east and the south
	private readonly sent = new Spring( 2, SENDS, 1 );
	private looks = 0;
	private readonly way = { x: 0, z: 1 };
	// the same as his feet have it, who go as far to and fro whichever way (0 to 1: none as he turns back)
	private readonly along = { x: 0, z: 1 };
	// what he has of speed that his feet do not give him (m/s)
	private readonly more = { x: 0, z: 0 };
	private readonly rise = new Spring( 1, RISES, 1 );
	private readonly sinks = new Spring( 1, LOWERS, 1 );
	private readonly told = new Float64Array( NUMBERS + TOLD_TO );
	private readonly rests = newStance();

	/** (`phase`: where he is in how he stands, s) */
	constructor( body: BodyFigure, strides: Strides, phase = 0 ) {

		this.body = body;
		this.strides = strides;
		this.still = phase;

	}

	/** how much he goes and does not stand, and how much he runs (0 to 1) */
	get goes(): number { return smooth( this.sets ) * this.share; }
	get runs(): number { return smooth( this.hurries ) * smooth( this.sets ); }
	/** how long a stride of his takes (s), and which moment of it he is at (0 to 1: the left foot is farthest ahead at 0, the right one at a half) */
	get time(): number { return mix( this.strides.walk.time, this.strides.run.time, smooth( this.hurries ) ); }
	get phase(): number { return this.at % 1; }
	set phase( to: number ) { this.at = to; }
	/** how fast he goes (m/s) */
	get pace(): number { return Math.hypot( this.steps * this.way.x + this.more.x, this.steps * this.way.z + this.more.z ); }
	/** how far round from where he faces he looks who turns (rad) */
	get eyes(): number { return LOOKS * Math.tanh( wrap( this.wants - this.place.turn ) / LOOKS ); }

	// how fast his steps take him, if he goes the way he faces (m/s)
	private get steps(): number {

		const { walk, run } = this.strides, by = smooth( this.hurries );
		return this.goes * mix( walk.speed * walk.time, run.speed * run.time, by ) / this.time;

	}

	/** It stands there, or goes on from there as fast as it comes (m/s), and is there in so many seconds (`until`): a foot comes down then. */
	put( at: Readonly<Vec>, heading: number, room: Solids, speed: Readonly<{ x: number; z: number }> | null = null, until = 0 ): void {

		const { walk, run } = this.strides, { place, way, more } = this, vx = speed?.x ?? 0, vz = speed?.z ?? 0, pace = Math.hypot( vx, vz ), goes = pace > RUNS_ON;
		Object.assign( place, { x: at.x, y: room.ground( at.x, at.z ), z: at.z, turn: heading } );
		this.rise.reset( place.y );
		this.sinks.reset( 0 );
		this.wants = heading;
		this.turning = this.looks = 0;
		this.edge = false;
		this.sets = goes ? 1 : 0;
		this.share = 1;
		this.hurries = clamp( ( pace - walk.speed ) / ( run.speed - walk.speed ), 0, 1 );
		way.x = Math.sin( heading );
		way.z = Math.cos( heading );
		more.x = vx - way.x * this.steps;
		more.z = vz - way.z * this.steps;
		this.at = goes ? 1 + ( this.hurries > 0.5 ? run : walk ).stands![ 0 ][ 0 ] - until / this.time : BEGINS;
		for ( const foot of this.feet ) {

			Object.assign( foot, { aside: 0, ahead: 0, fromAside: 0, fromAhead: 0, toAside: 0, toAhead: 0, step: 1, lifts: 0, under: place.y, slope: 0, swings: false } );
			foot.ground.reset( place.y );

		}
		this.tells();

	}

	/** He faces so from now on, as if he had all along. */
	faces( to: number ): void { this.place.turn = this.wants = to; this.turning = 0; }

	/** One step, asked to go by ( x, z ) metres a second, facing so (`face`: rad; else the way it goes). `air`: it is over the ground; `push`: what throws it aside meanwhile (m/s), and whether it goes just so (`firm`). */
	step( dt: number, x: number, z: number, face: number | null, room: Solids, air = false, push: Readonly<{ x: number; z: number; firm?: boolean }> | null = null ): void {

		const { strides: { stands, walk, run }, place, sent, way, more } = this, asked = Math.hypot( x, z ), goes = asked > 1e-3, ease = ( is: number, to: number, by: number ) => is + clamp( to - is, - by, by );
		this.still += dt;

		// how fast
		const fast = clamp( ( asked - walk.speed ) / ( run.speed - walk.speed ), 0, 1 );
		this.sets = ease( this.sets, goes ? 1 : 0, dt / SETS_OFF );
		this.hurries = ease( this.hurries, fast, dt / HURRIES );
		if ( goes ) this.share += ( Math.min( asked / walk.speed, 1 ) - this.share ) * ( this.sets < 0.05 ? 1 : 1 - Math.exp( - dt * SETTLES ) );

		// which way he faces, and goes
		if ( face !== null ) this.wants = face; else if ( goes ) this.wants = Math.atan2( x, z ); else if ( this.looks > 0 || ! this.sets ) this.wants = place.turn + this.turning / TURNS;
		const off = wrap( this.wants - place.turn );
		this.turning += ( clamp( off * COMES, - ROUND, ROUND ) - this.turning ) * ( 1 - Math.exp( - dt * TURNS ) );
		place.turn = wrap( place.turn + this.turning * dt );
		const s = Math.sin( place.turn ), c = Math.cos( place.turn );
		if ( face !== null && this.looks === 0 ) if ( this.sets > 0.05 || ! goes ) sent.reset( this.sets > 0.05 ? way.x : s, this.sets > 0.05 ? way.z : c ); else sent.reset( x / asked, z / asked );
		this.looks = ease( this.looks, face === null ? 0 : 1, dt / LOOKS_ON );
		if ( goes ) sent.step( dt, x / asked, z / asked );
		const by = smoothest( this.looks );
		way.x = mix( s, sent.at[ 0 ], by );
		way.z = mix( c, sent.at[ 1 ], by );
		// (nobody goes aside or back as fast as ahead, nor by steps as long)
		const l = Math.hypot( way.x, way.z ), ahead = l > 1e-6 ? ( way.x * s + way.z * c ) / l : 1, slower = mix( BESIDES, ahead > 0 ? 1 : BACK, ahead * ahead ), shorter = this.shorter( ahead );
		this.along.x = way.x;
		this.along.z = way.z;
		way.x *= slower;
		way.z *= slower;

		// where he is
		const pace = this.steps;
		if ( push ) for ( const a of [ 'x', 'z' ] as const ) more[ a ] += ( push[ a ] - way[ a ] * pace - more[ a ] ) * ( push.firm ? 1 : 1 - Math.exp( - dt * PUSHED ) );
		else if ( ! air ) more.x *= Math.exp( - dt * LOSES ), more.z *= Math.exp( - dt * LOSES );
		this.moves( dt, ( way.x * pace + more.x ) * dt, ( way.z * pace + more.z ) * dt, room );
		if ( this.sets === 0 ) this.at = BEGINS; else this.at += dt / this.time * mix( 1, slower * l / shorter, by );

		// what the loops have for it
		this.told.fill( 0 );
		read( walk, this.at, 1, this.told );
		read( run, this.at, smooth( this.hurries ), this.told );
		read( stands, this.still / stands.time, 1 - this.goes, this.told );

		this.treads( dt, room, air );
		this.tells();

	}

	private shorter( ahead: number ): number { return mix( SHORT, ahead > 0 ? 1 : SHORTER, ahead * ahead ); }

	// What stands there it goes round, a step too high it does not take, and over an edge it does not walk.
	private moves( dt: number, dx: number, dz: number, room: Solids ): void {

		const { place, rise } = this, was = room.ground( place.x, place.z ), free = { x: place.x + dx, y: 0, z: place.z + dz };
		let y = room.ground( free.x, free.z );
		this.edge = false;
		if ( y > was + STEP_UP ) free.x = place.x, free.z = place.z, y = was;
		free.y = y + 0.9;
		room.clear( free, 0.35 );
		y = room.ground( free.x, free.z );
		if ( y < was - STEP_UP ) this.edge = true, y = was;
		else place.x = free.x, place.z = free.z;
		// (as high as the ground is where he will be by the time he is: he goes up to a step before he is on it)
		const { x, z } = place, soon = 2 / RISES, next = room.ground( x + dx / dt * soon, z + dz / dt * soon );
		if ( Math.abs( y - rise.at[ 0 ] ) > STEP_UP * 2 ) rise.reset( y );
		rise.step( dt, Math.abs( next - y ) < STEP_UP ? next : y );
		place.y = rise.at[ 0 ];

	}

	// Which feet stand, which take a step, and how high the ground is under each.
	private treads( dt: number, room: Solids, air: boolean ): void {

		const { strides: { walk, run }, feet, stands, place, way, body: { leg } } = this, goes = this.goes, runs = smooth( this.hurries ), s = Math.sin( place.turn ), c = Math.cos( place.turn ), slides = Math.hypot( this.more.x, this.more.z ) > SLIDES;
		let low = 0;
		feet.forEach( ( foot, i ) => {

			// (each to where it is to stand by one step, one foot after the other; and who goes has them where his steps do)
			const { aside, ahead } = this.apart[ i ? 'right' : 'left' ], still = goes < 0.02, x = still ? aside * ( i ? - 1 : 1 ) : 0, z = still ? ahead : 0, far = Math.hypot( x - foot.aside, z - foot.ahead ), strays = Math.hypot( foot.off.x, foot.off.z ) / leg;
			if ( foot.step >= 1 && ! air && ( feet[ 1 - i ].step >= 1 || feet[ 1 - i ].step > 0.7 ) && ( far > 0.02 || strays > AWAY[ still ? 0 : 1 ] ) ) {

				const long = Math.max( far, strays );
				Object.assign( foot, { step: 0, fromAside: foot.aside, fromAhead: foot.ahead, toAside: x, toAhead: z, takes: mix( ...TAKES, smooth( long / 0.4 ) ), lifts: LIFTS * Math.min( long / 0.15, 1 ) } );

			}
			if ( foot.step < 1 ) {

				foot.step = Math.min( foot.step + dt / foot.takes, 1 );
				const by = smoothest( foot.step );
				foot.aside = mix( foot.fromAside, foot.toAside, by );
				foot.ahead = mix( foot.fromAhead, foot.toAhead, by );

			}
			const [ a, b ] = [ walk, run ].map( ( loop ) => loop.stands![ i ] ), on = mix( a[ 0 ], b[ 0 ], runs ), since = this.at - on - Math.floor( this.at - on ), stand = since < mix( a[ 1 ] - a[ 0 ], b[ 1 ] - b[ 0 ], runs );
			// (one that has left the ground as he ran is not back on it because he walks by now, whose feet stand for longer)
			if ( still || air || since * this.time < dt * 1.5 ) foot.swings = false; else if ( ! stand ) foot.swings = true;
			const stood = stands[ i ];
			stands[ i ] = ! air && ! slides && foot.step >= 1 && ( stand && ! foot.swings || still );

			// (a foot that is over an edge stands on the edge)
			const j = ( LIMBS[ i + 2 ].end + 1 ) * 3, fx = joints.places[ j ] * leg, fz = joints.places[ j + 2 ] * leg, wx = place.x + fx * c + fz * s, wz = place.z + fz * c - fx * s, l = Math.hypot( way.x, way.z ) || 1;
			const under = ( u: number, w: number ) => { const y = room.ground( u, w ); return Math.abs( y - place.y ) > STEP_UP ? place.y : y; };
			// (one that stands stays on what it came down on)
			if ( ! stood || ! stands[ i ] ) foot.under = still ? under( wx, wz ) : Math.max( under( wx, wz ), under( wx + way.x / l * BEFORE, wz + way.z / l * BEFORE ) );
			foot.ground.step( dt, foot.under );
			const steep = Math.atan2( under( wx, wz ) - under( wx - s * LONG * leg, wz - c * LONG * leg ), LONG * leg );
			foot.slope += ( ( Math.abs( steep ) < STEEP ? steep : 0 ) - foot.slope ) * ( 1 - Math.exp( - dt * RISES ) );
			if ( stands[ i ] ) low = Math.max( low, ( place.y - foot.ground.at[ 0 ] ) / leg );

		} );
		this.sinks.step( dt, Math.min( low, SINKS ) );

	}

	// The loops' numbers as a stance.
	private tells(): void {

		const { told, rests, strides, still } = this;
		if ( ! told.some( Boolean ) ) read( strides.stands, still / strides.stands.time, 1, told ), this.goes > 0 && read( this.hurries > 0.5 ? strides.run : strides.walk, this.at, this.goes, told );
		tells( told, rests );
		jointsOf( rests, this.body, joints );

	}

	/** How it stands and goes, as a stance: all of it but the head. `lower`: how much lower its hips are than as it does so by itself (legs), its soles staying where
	 * they are; `sinks`: how much more for what it does, which says itself where its hips are over them; `drive`: how they go for what he lets go. */
	stance( out: Stance, lower = 0, sinks = 0, drive: Drive | null = null ): void {

		const { rests, body: { leg, offsets }, feet, along, place } = this, { turns, numbers } = out, s = Math.sin( place.turn ), c = Math.cos( place.turn );
		out.turns.set( rests.turns );
		out.numbers.set( rests.numbers );
		jointsOf( rests, this.body, joints );
		// (who bows has his seat behind his heels, and so has who bends his knees, or he would fall)
		const down = lower + sinks + Math.max( this.sinks.at[ 0 ], 0 );
		about( _q, 0, X, this.bows );
		mul( turns, 0, _q, 0, turns, 0 );
		numbers[ AT + 1 ] -= down;
		numbers[ AT + 2 ] -= Math.sin( this.bows ) * BACKS + Math.max( lower, 0 ) * SITS;
		if ( drive ) {

			mul( turns, 0, drive.turns, 0, turns, 0 );
			numbers[ AT ] += drive.aside;
			numbers[ AT + 1 ] -= drive.down;
			numbers[ AT + 2 ] += drive.ahead;

		}
		const aside = along.x * c - along.z * s, ahead = along.x * s + along.z * c, looks = smoothest( this.looks ) * this.goes, far = looks > 0 ? this.shorter( ahead / ( Math.hypot( along.x, along.z ) || 1 ) ) : 1;
		feet.forEach( ( foot, i ) => {

			const { root, end, mid } = LIMBS[ i + 2 ], own = i ? - 1 : 1, at = [ 0, 1, 2 ].map( ( k ) => joints.places[ end * 3 + k ] ), sole = Float64Array.from( joints.turns.subarray( end * 4, end * 4 + 4 ) );
			let toes = numbers[ TOES + i ];
			if ( looks > 0 ) {

				// (his feet go to and fro along the way he goes, and the flatter the less that is ahead)
				const flat = looks * ( 1 - Math.max( ahead, 0 ) ), goes = at[ 2 ];
				at[ 0 ] += looks * ( aside * goes * far + own * WIDE * Math.abs( aside ) );
				at[ 2 ] += looks * goes * ( ahead * far - 1 );
				about( _q, 0, X, - pitchOf( sole ) * flat );
				mul( sole, 0, sole, 0, _q, 0 );
				toes *= 1 - flat;

			}
			at[ 0 ] += foot.aside;
			at[ 1 ] += ( foot.ground.at[ 0 ] - place.y ) / leg + foot.lifts * Math.sin( Math.PI * foot.step ) ** 2;
			at[ 2 ] += foot.ahead;
			// (a heel that is up already comes up by so much less)
			const heel = Math.max( this.heels[ i ] - Math.max( pitchOf( sole ), 0 ), 0 ), pitch = heel - foot.slope;
			if ( Math.abs( pitch ) > 1e-6 ) {

				// (about the ball of the foot, which stays where it is)
				about( _q, 0, X, pitch );
				turn( _to, 0, sole, 0, [ 0, ...BALL ], 0 );
				turn( _v, 0, _q, 0, _to, 0 );
				if ( heel ) for ( let k = 0; k < 3; k ++ ) at[ k ] += _to[ k ] - _v[ k ];
				mul( sole, 0, _q, 0, sole, 0 );
				toes -= heel;

			}
			if ( ! drive && ! down && ! this.bows && ! looks && ! heel && at.every( ( v, k ) => Math.abs( v - joints.places[ end * 3 + k ] ) < 1e-6 ) ) return;
			turn( _to, 0, turns, 0, offsets, root * 3 );
			const long = Math.hypot( ...[ 0, 1, 2 ].map( ( k ) => offsets[ mid * 3 + k ] ) ) + Math.hypot( ...[ 0, 1, 2 ].map( ( k ) => offsets[ end * 3 + k ] ) );
			for ( let k = 0; k < 3; k ++ ) _to[ k ] = ( at[ k ] - numbers[ AT + k ] - _to[ k ] ) / long;
			const is = Math.hypot( _to[ 0 ], _to[ 1 ], _to[ 2 ] );
			for ( let k = 0; k < 3; k ++ ) _to[ k ] *= reaches( is, true ) / is;
			seenFrom( _to, 0, turns, 0, _to, 0 );
			from( _r, 0, turns, 0, sole, 0 );
			reachFor( out, i + 2, offsets, _to, _r, numbers[ LIMB + ( i + 2 ) * EACH + SIDE ] );
			numbers[ TOES + i ] = toes;

		} );

	}

}

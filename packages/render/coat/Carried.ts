// How a beast is carried from one step of its motion to the next: where its bones have the points of its skin, and what that does to all that
// grows on it.
//
// The motion goes on in even steps whatever the screen does; a picture shows the pose that is as far between two of them as its clock is. Most of
// those that are about are out of its sight, so what a bone does to what lies on it is only worked out once it is asked for.
//
// What grows does not go along with its root at once. A long hair is a weight on a spring that hangs from the bone: it lags as the bone starts
// and swings past as it stops. Its middle is a lighter weight on a quicker spring, so a jolt runs out along the hair, and the bone's turns are
// followed late as its ways are: thrown round, a head takes the ends of its mane along last, and the farther out the wider. One set of such
// weights a bone does for all that stands on it: how much of it a hair, a feather or a fin takes is a matter of its length ( stirs.wgsl ). That
// also has what the air does, for which each bone tells how fast it goes through it.
//
// A body need not be of the build that its model was made with: each bone may stretch what it carries ( `Shaped` ), and all that lies on it,
// skin, hair, scales and feathers, comes out as much larger, broader or longer.
import * as THREE from 'three/webgpu';

export type Triple = readonly [ number, number, number ];
/** A pose: how each bone is turned in the world from how it lies at rest, and where its joint is. */
export interface Posed { turn: readonly ( readonly number[] )[]; at: readonly ( readonly number[] )[] }

/** How much thicker what lies about a bone has grown at its two joints: `way` goes from the one at `at` to the other, places of the model. */
export interface Flesh { at: Triple; way: Triple; from: number; to: number }
/** What the build of a body makes of the space about each bone ( `ways`: three rows of three, from a way in the model to one of the body; `flesh`, over that: beast.wgsl `mixedOf` ), how many times as large as its model it is on the whole, and how many times as long as that its short hair. */
export interface Shaped { ways: readonly ( readonly number[] )[]; flesh: readonly ( Flesh | null )[]; large: number; coat: number }

/** a bone's numbers in a pose; in what stirs on it; and in a picture: three rows of four, from where a point stands at rest to where it is, and four more: how far behind the end of a long hair is, and its middle; how far behind what stands on it has turned ( a way whose length is the angle ); how fast it goes. Over the middle's stands how far the beat has gone that all of it waves to, and over the turn's the second */
const POSE = 7, STIR = 12;
export const ROWS = 28;
/** the spring: how fast it swings ( rad / s ), how soon it comes to rest, and how much faster that of the middle does */
const SWINGS = 8.5, DAMPED = 0.24, QUICKER = 2.1;
/** the farthest an end is left behind ( m, rad ), of a hair so long that it takes it all */
const FARTHEST = 0.35, TURNS = 0.8;
/** how soon the air knows how fast a bone goes ( s ) */
const KNOWS = 0.07;
/** how often a second what grows waves in still air, how much oftener for each metre a second that the air goes by, and up to how fast that is */
const WAVES = 0.32, OFTENER = 0.13, FASTEST = 12;

const _turns: [ number, number, number ] = [ 0, 0, 0 ];
const _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _p = new THREE.Vector3(), _one = new THREE.Vector3( 1, 1, 1 ), _m = new THREE.Matrix4();

/** How far a bone turns from the one pose to the other, radians about each axis; the same array each time. */
function turnOf( was: Float64Array, now: Float64Array, o: number ): [ number, number, number ] {

	_q.fromArray( was, o ).conjugate().premultiply( _r.fromArray( now, o ) );
	const side = _q.w < 0 ? - 1 : 1, sine = Math.hypot( _q.x, _q.y, _q.z ), angle = sine > 1e-9 ? 2 * Math.atan2( sine, side * _q.w ) / sine * side : 0;
	_turns[ 0 ] = _q.x * angle;
	_turns[ 1 ] = _q.y * angle;
	_turns[ 2 ] = _q.z * angle;
	return _turns;

}

export class Carried {

	/** the rows of the bones as they are shown, and how often it had been shown when each was worked out */
	private readonly made: Float64Array;
	private readonly at: Uint32Array;
	private shows = { part: 1, times: 0 };
	private now: Float64Array;
	private was: Float64Array;
	/** a bone's weights: where the end's and the middle's are and how fast, and how fast what turns on it does */
	private readonly weight: Float64Array;
	/** what stirs on each bone now, and a step ago: the end, the middle, the turn, the speed */
	private stir: Float64Array;
	private stirred: Float64Array;
	private readonly beat = { now: 0, was: 0 };
	private readonly clock = { now: 0, was: 0 };
	private begun = false;
	/** nothing stirred on it in its last step */
	private stiff = false;
	/** how long the last step was, and how much of it a picture has yet to show, seconds */
	private long = 0;
	ahead = 0;
	/** the wind where it is, metres a second */
	wind: Triple = [ 0, 0, 0 ];
	/** what is told of each step as soon as it is taken, and of each part of a long one: `rows` are then where that has brought it */
	after: ( () => void ) | null = null;
	/** none: it is as its model */
	shape: Shaped | null = null;

	/** `rest`: where each bone's joint is in the model */
	constructor( private readonly rest: readonly Triple[] ) {

		const n = rest.length, of = ( k: number ): Float64Array => new Float64Array( n * k );
		this.at = new Uint32Array( n );
		[ this.made, this.now, this.was, this.weight, this.stir, this.stirred ] = [ of( ROWS ), of( POSE ), of( POSE ), of( 15 ), of( STIR ), of( STIR ) ];

	}

	/**
	 * The pose of one more step of `dt` seconds. `parts`: as how many it counts, for one far off goes on by longer ones. `stiff`: nobody could see
	 * what stirs on it, and nothing does: that is most of what a step costs here.
	 */
	take( { turn, at }: Posed, dt: number, parts = 1, stiff = false ): void {

		[ this.now, this.was ] = [ this.was, this.now ];
		[ this.stir, this.stirred ] = [ this.stirred, this.stir ];
		const { now, was, begun, beat, clock } = this, large = this.shape?.large ?? 1;
		for ( let i = 0; i < turn.length; i ++ ) {

			now.set( turn[ i ], i * POSE );
			now.set( at[ i ], i * POSE + 4 );
			if ( ! begun ) this.settle( i );

		}
		if ( ! begun ) { was.set( now ); this.stir.fill( 0 ); this.stirred.fill( 0 ); }
		else if ( stiff ) for ( let i = 0; i < turn.length; i ++ ) this.goesAlong( i, dt );
		// ( a long step is too long for the quicker springs: they go through it in its parts )
		else for ( let k = 1; k <= parts; k ++ ) for ( let i = this.stiff ? this.wakes( turn.length, dt ) : 0; i < turn.length; i ++ ) this.follow( i, ( k - 1 ) / parts, k / parts, dt / parts, k === 1 ? this.stirred : this.stir, large );
		const fast = Math.min( Math.hypot( ...[ 0, 1, 2 ].map( ( k ) => this.wind[ k ] - this.stir[ 9 + k ] ) ), FASTEST );
		beat.was = beat.now;
		beat.now += dt * ( WAVES + OFTENER * fast ) / Math.sqrt( large );
		clock.was = clock.now;
		clock.now += dt;
		this.begun = true;
		this.stiff = stiff;
		this.long = dt;
		if ( this.after ) for ( let k = 1; k <= parts; k ++ ) { this.show( k / parts ); this.after(); }

	}

	/** All that hangs on a bone hangs still. */
	private settle( i: number ): void {

		const { weight: w, now } = this;
		for ( let k = 0; k < 3; k ++ ) { w[ i * 15 + k ] = w[ i * 15 + 6 + k ] = now[ i * POSE + 4 + k ]; w[ i * 15 + 3 + k ] = w[ i * 15 + 9 + k ] = w[ i * 15 + 12 + k ] = 0; }

	}

	/** What hangs on a bone goes as that does. */
	private goesAlong( i: number, dt: number ): void {

		const { now, was, stir } = this, o = i * POSE + 4, s = i * STIR;
		stir.fill( 0, s, s + 9 );
		for ( let k = 0; k < 3; k ++ ) stir[ s + 9 + k ] = ( now[ o + k ] - was[ o + k ] ) / dt;

	}

	/** It is seen again: all that hangs on its bones has their speed, or it would be flung back. Returns the first bone. */
	private wakes( bones: number, dt: number ): number {

		const { now, was, weight: w } = this;
		for ( let i = 0; i < bones; i ++ ) {

			const o = i * POSE, p = i * 15, turns = turnOf( was, now, o );
			for ( let k = 0; k < 3; k ++ ) {

				w[ p + k ] = w[ p + 6 + k ] = was[ o + 4 + k ];
				w[ p + 3 + k ] = w[ p + 9 + k ] = ( now[ o + 4 + k ] - was[ o + 4 + k ] ) / dt;
				w[ p + 12 + k ] = turns[ k ] / dt;

			}

		}
		this.stiff = false;
		return 0;

	}

	/** What hangs on a bone goes on by `dt`, while the bone goes from the part `a` to the part `b` of its step. `from`: how it stirred before. */
	private follow( i: number, a: number, b: number, dt: number, from: Float64Array, large: number ): void {

		const { now, was, weight: w, stir } = this, p = i * 15, o = i * POSE, s = i * STIR, swings = SWINGS / Math.sqrt( large ), farthest = FARTHEST * large;
		// --- its end and its middle ( Euler's step with the new speed: it neither gains nor loses swing )
		for ( let m = 0; m < 2; m ++ ) {

			const fast = m ? swings * QUICKER : swings, e = p + m * 6;
			let far = 0;
			for ( let k = 0; k < 3; k ++ ) {

				const goes = now[ o + 4 + k ] - was[ o + 4 + k ], to = was[ o + 4 + k ] + goes * b;
				w[ e + 3 + k ] += dt * ( fast * fast * ( to - w[ e + k ] ) + 2 * DAMPED * fast * ( goes * ( b - a ) / dt - w[ e + 3 + k ] ) );
				w[ e + k ] += dt * w[ e + 3 + k ];
				stir[ s + m * 3 + k ] = w[ e + k ] - to;
				far += stir[ s + m * 3 + k ] ** 2;

			}
			// ( it is held the more, the farther it is left: a hair does not stretch )
			const held = 1 / Math.sqrt( 1 + far / farthest ** 2 );
			for ( let k = 0; k < 3; k ++ ) stir[ s + m * 3 + k ] *= held;

		}
		// --- how far behind the bone's own turn what stands on it has turned
		const turns = turnOf( was, now, o );
		for ( let k = 0; k < 3; k ++ ) turns[ k ] *= b - a;
		let round = 0;
		for ( let k = 0; k < 3; k ++ ) {

			// ( as it was before it was held )
			const e = from[ s + 6 + k ] - turns[ k ];
			w[ p + 12 + k ] += dt * ( - swings * swings * e + 2 * DAMPED * swings * ( turns[ k ] / dt - w[ p + 12 + k ] ) );
			stir[ s + 6 + k ] = e + dt * w[ p + 12 + k ];
			round += stir[ s + 6 + k ] ** 2;
			stir[ s + 9 + k ] = from[ s + 9 + k ] + ( ( now[ o + 4 + k ] - was[ o + 4 + k ] ) * ( b - a ) / dt - from[ s + 9 + k ] ) * Math.min( dt / ( KNOWS * Math.sqrt( large ) ), 1 );

		}
		if ( round > TURNS ** 2 ) for ( let k = 0; k < 3; k ++ ) { stir[ s + 6 + k ] *= TURNS / Math.sqrt( round ); w[ p + 12 + k ] = turns[ k ] / dt; }

	}

	/** Shows the pose `part` of the way from the step before to the last. */
	show( part: number ): void {

		this.ahead = ( 1 - part ) * this.long;
		this.shows = { part, times: this.shows.times + 1 };

	}

	/** The rows of all bones as they are shown now, in the world. */
	get rows(): Readonly<Float64Array> {

		for ( let i = 0; i < this.rest.length; i ++ ) this.row( i );
		return this.made;

	}

	private row( i: number ): void {

		const { rest, made: rows, now, was, stir, stirred, beat, clock, at, shows: { part, times } } = this;
		if ( at[ i ] === times ) return;
		at[ i ] = times;
		const o = i * POSE, [ x, y, z ] = rest[ i ], s = i * STIR, more = i * ROWS + 12, g = this.shape?.ways[ i ];
		_q.fromArray( was, o ).slerp( _r.fromArray( now, o ), part );
		const e = _m.compose( _p.set( 0, 0, 0 ), _q, _one ).elements;
		for ( let r = 0; r < 3; r ++ ) {

			const to = i * ROWS + r * 4;
			for ( let c = 0; c < 3; c ++ ) rows[ to + c ] = g ? e[ r ] * g[ c ] + e[ 4 + r ] * g[ 3 + c ] + e[ 8 + r ] * g[ 6 + c ] : e[ c * 4 + r ];
			rows[ to + 3 ] = this.joint( i, r ) - rows[ to ] * x - rows[ to + 1 ] * y - rows[ to + 2 ] * z;
			for ( let m = 0; m < 4; m ++ ) rows[ more + m * 4 + r ] = stirred[ s + m * 3 + r ] + ( stir[ s + m * 3 + r ] - stirred[ s + m * 3 + r ] ) * part;

		}
		rows[ more + 7 ] = ( beat.was + ( beat.now - beat.was ) * part ) % 64;
		rows[ more + 11 ] = ( clock.was + ( clock.now - clock.was ) * part ) % 4096;

	}

	/** Where a bone's joint is as it is shown now, along one of the world's axes. */
	joint( bone: number, axis: number ): number {

		const { now, was, shows: { part } } = this, k = bone * POSE + 4 + axis;
		return was[ k ] + ( now[ k ] - was[ k ] ) * part;

	}

	/** Where a place of the model is now, by one of its bones. */
	place( bone: number, [ x, y, z ]: Triple ): [ number, number, number ] {

		this.row( bone );
		const { made } = this, at = ( r: number ): number => { const o = bone * ROWS + r * 4; return made[ o ] * x + made[ o + 1 ] * y + made[ o + 2 ] * z + made[ o + 3 ]; };
		return [ at( 0 ), at( 1 ), at( 2 ) ];

	}

	/** It is somewhere else at once: nothing of how it moved before is left. */
	cut(): void { this.begun = false; }

}

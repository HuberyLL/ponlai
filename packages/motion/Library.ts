import { COLUMNS, PLACE, TURN, decode, giveWay, type Raw, type Stretch } from './Coding.ts';
import { turn, type Floats } from './quat.ts';
import { chain, COUNT, J, MIRROR, STANDARD } from './Skeleton.ts';

// The library of motion as a body moves by it: every frame's pose, its way of moving, and what a
// search compares.
//
// A frame is a number; its mirror image (left and right exchanged) is asked for beside it, so one
// capture serves both sides. The root is the place on the ground a body goes along with: a frame's
// pose is seen from it, and how it moves from frame to frame is how the body travels
// (tools/motion/take.mjs says how it is found). Lengths are in legs (Skeleton.ts), times in the
// capture's own seconds.
//
// A body that goes somewhere to stand, to sit, to work, to take something up or to put it down comes to
// a moment of a capture that ends there: an `Arrival`, with what leads up to it. How far a frame's
// body still goes until it is there is in the capture, so where a body will end up is known from
// whichever frame it goes on from.
//
// FEATURES are what two moments are compared by, after Holden et al., "Learned Motion Matching"
// (SIGGRAPH 2020), with the hands and the head added, which tell apart what a body does standing in
// one place, and the ground's rise, which tells a climb from a walk: where the root goes over the next
// second, which way it then faces and how high it then is, where the feet, the hands and the head
// are, and how the feet, the hands and the hips move. Each group but the rise is divided by its own
// spread over the library, so none outweighs another by its unit; most captures are of level
// ground, and what they spread by there says nothing.

/** The seconds ahead a way is looked along. */
export const AHEAD: readonly number[] = [ 1 / 3, 2 / 3, 1 ];
/** the features' groups, in order: each one's length, and its weight */
const GROUPS = [
	[ 'path', 6, 1.4 ], [ 'facing', 6, 1.3 ],
	[ 'feet', 6, 0.8 ], [ 'hands', 6, 0.5 ], [ 'head', 3, 0.7 ],
	[ 'feetSpeed', 6, 1 ], [ 'handsSpeed', 6, 0.35 ], [ 'hipsSpeed', 3, 1 ],
	[ 'rise', 3, 5 ],
] as const;
export type Group = typeof GROUPS[ number ][ 0 ];
/** where each group begins */
export const FROM = Object.fromEntries( GROUPS.map( ( [ name ], i ) => [ name, GROUPS.slice( 0, i ).reduce( ( n, g ) => n + g[ 1 ], 0 ) ] ) ) as Record<Group, number>;
export const FEATURES = GROUPS.reduce( ( n, g ) => n + g[ 1 ], 0 );

/** A frame between two ways of moving. */
export const BETWEEN = 255;

/** What holds a load in a way of moving: both hands, a shoulder, a hand it hangs from, a hip; or one `hand`, which
 * touches it where the way begins (the captures say nothing of what it then holds). */
export type Holder = 'hands' | 'shoulder' | 'side' | 'hip' | 'hand';

/** Frames a way of moving is shown in without a break, [start, end). */
export interface Run { start: number; end: number }

/** A moment a body comes to, `at`, what leads up to it in the same stretch, [lead, at), its hands holding
 * a load, or empty, all through, and until when it then goes on, `end`. */
export interface Arrival {
	lead: number;
	at: number;
	end: number;
	/** what comes to the place it goes to, from the root as it is there: x, z (legs), rad about the
	 * vertical, and its height over the ground: the root itself, or the middle of the load it takes up
	 * or puts down, which lies along its hands */
	spot: readonly [ number, number, number, number ];
	/** how far its feet then get past the middle of that load (`past`; one hand's lies beside them) */
	past: number;
	/** the last frame before it in which the body is on its feet: it goes there first */
	stood: number;
	/** whether it then stays as it is, on to `end` */
	still: boolean;
}

/** seconds before a way of moving begins that count as leading up to it */
const LEAD = 4;
/** frames whose features are read before what else the page does has its turn */
const PIECE = 1024;
/** how slow (legs a second) a body is that stays as it is, and its hands where they are not at its sides;
 * the shortest stand (s) */
const STILL = 0.08, IDLE = 0.35, STAND = 0.7;
/** the height of the hips (legs) over which a body is on its feet */
const STOOD = 0.92;
/** the mean pace (legs a second) from which a way of moving goes with travelling */
const TRAVELS = 0.17;
/** the middle of the palm from the wrist, along the arm and under it (legs) */
export const PALM: readonly [ number, number ] = [ 0.1, - 0.02 ];
/** how far before the palm the middle of what one hand touches is taken to be (legs) */
const UNDER = 0.04;
/** the joints of each foot, and the end of the toes: this many times as far from the ankle as their
 * joint */
const FEET = [ [ J.leftFoot * 3, J.leftToes * 3 ], [ J.rightFoot * 3, J.rightToes * 3 ] ] as const, TIP = 1.4;
/** what a rad of turning counts for in how much a body moves (legs) */
const TURNING = 0.3;

/** A pose: each joint's turn relative to its parent since the T pose, and the hips' place from the
 * root (legs). */
export interface Pose { turns: Float32Array; hips: Float32Array }
export const newPose = (): Pose => ( { turns: new Float32Array( COUNT * 4 ), hips: new Float32Array( 3 ) } );

const _at = new Int32Array( 4 ), _w = new Float64Array( 4 ), _v = new Float64Array( 3 );

/** The longest part of a run in which the body stays at its place; all of it where it never does. */
function longest( calm: Uint8Array, run: Run ): Run {

	let found: Run | null = null;
	for ( let f = run.start; f < run.end; f ++ ) {

		const start = f;
		while ( f < run.end && calm[ f ] ) f ++;
		if ( f > start && ( ! found || f - start > found.end - found.start ) ) found = { start, end: f };

	}
	return found ?? run;

}

export class Library {

	readonly fps: number;
	readonly frames: number;
	readonly ways: readonly string[];
	/** whether one hand leads in a way of moving: the right one, and the left in the mirror image */
	readonly handed: readonly boolean[];
	/** whether a body stays in a way of moving as it is; in the others it does something */
	readonly rests: readonly boolean[];
	/** how a way of moving holds a load (null: its hands are free) */
	readonly holds: readonly ( Holder | null )[];
	/** whether one hand may keep what it holds in a way of moving made on the spot */
	readonly keeps: readonly boolean[];
	/** how the right arm carries something: the turns of its four joints from their parents', by what it is held for */
	readonly arms: Readonly<Partial<Record<string, readonly number[]>>>;
	/** whether a way of moving goes with travelling; the others are made on the spot */
	readonly travels: readonly boolean[];
	readonly stretches: readonly Stretch[];
	/** a frame's way of moving (an index into `ways`), and what the body has hold of: 1 and 2 the ground
	 * under its left and its right foot, 4 and 8 a load in its left and its right hand */
	readonly way: Uint8Array;
	readonly contact: Uint8Array;
	/** the frames from each to the nearest in which the left hand, and the right, holds a load */
	readonly grip: Uint8Array;
	/** a frame's stretch */
	readonly stretch: Uint16Array;
	/** the root's place (x, z) and the way it faces, in its stretch */
	readonly root: Float32Array;
	/** the height of the ground under the root in its stretch, and of the ground each foot stands on or is
	 * on its way to over that (legs) */
	readonly ground: Float32Array;
	/** how much the body has moved since its stretch began (legs) */
	readonly moved: Float32Array;
	/** FEATURES to a frame, weighed */
	readonly features: Float32Array;
	/** what each feature was multiplied by */
	readonly scale: Float32Array;
	/** each way's runs */
	readonly runs: readonly ( readonly Run[] )[];
	/** by way: where a body begins it */
	readonly enters: readonly ( readonly Arrival[] )[];
	/** by way: where a body comes to be in the end: to stand in one it travels by, to begin one made on
	 * the spot */
	readonly comes: readonly ( readonly Arrival[] )[];
	/** by way: where a body takes up the load it then holds so, and has let go of the one it held so */
	readonly takes: readonly ( readonly Arrival[] )[];
	readonly lets: readonly ( readonly Arrival[] )[];
	private readonly turns: Int16Array;
	private readonly hips: Int16Array;

	/** The library of some files' motion, made ready a few milliseconds at a time. */
	static async of( raws: readonly Raw[] ): Promise<Library> {

		const library = new Library( raws );
		await library.fill( raws );
		await library.measure();
		await giveWay();
		return library;

	}

	private constructor( raws: readonly Raw[] ) {

		const first = raws[ 0 ].header;
		this.fps = first.fps;
		this.ways = first.ways;
		this.handed = first.ways.map( ( name ) => first.handed.includes( name ) );
		this.rests = first.ways.map( ( name ) => first.resting.includes( name ) );
		this.holds = first.ways.map( ( name ) => ( first.holds[ name ] ?? null ) as Holder | null );
		this.keeps = first.ways.map( ( name ) => first.keeps.includes( name ) );
		this.arms = first.arms;
		const n = this.frames = raws.reduce( ( s, r ) => s + r.header.frames, 0 );
		const stretches: Stretch[] = [];
		this.way = new Uint8Array( n );
		this.contact = new Uint8Array( n );
		this.stretch = new Uint16Array( n );
		this.root = new Float32Array( n * 3 );
		this.ground = new Float32Array( n * 3 );
		this.moved = new Float32Array( n );
		this.grip = new Uint8Array( n * 2 ).fill( 255 );
		this.turns = new Int16Array( n * COUNT * 3 );
		this.hips = new Int16Array( n * 3 );
		let at = 0;
		for ( const { header, columns, ways, contacts } of raws ) {

			if ( header.fps !== this.fps || header.ways.join() !== this.ways.join() ) throw new Error( 'the motion libraries read together were not built together' );
			for ( const s of header.stretches ) {

				this.stretch.fill( stretches.length, at + s.start, at + s.start + s.count );
				stretches.push( { ...s, start: at + s.start } );

			}
			this.way.set( ways, at );
			this.contact.set( contacts, at );
			for ( let f = 0; f < header.frames; f ++ ) for ( let k = 0; k < 3; k ++ ) {

				this.root[ ( at + f ) * 3 + k ] = columns[ f * COLUMNS + COUNT * 3 + 3 + k ] / PLACE;
				this.ground[ ( at + f ) * 3 + k ] = columns[ f * COLUMNS + COUNT * 3 + 6 + k ] / PLACE;

			}
			at += header.frames;

		}
		this.stretches = stretches;
		this.gripped();
		this.runs = this.ways.map( ( _, w ) => this.runsOf( w ) );
		// by how far the captures get in a second, not by how they shift about
		this.travels = this.runs.map( ( runs ) => {

			let gone = 0, count = 0;
			for ( const r of runs ) for ( let f = r.start + this.fps; f < r.end; f ++, count ++ ) gone += this.gone( f - this.fps, f );
			return gone > TRAVELS * count && count > 0;

		} );
		this.enters = [];
		this.comes = [];
		this.takes = [];
		this.lets = this.ways.map( () => [] );
		this.scale = new Float32Array( FEATURES );
		this.features = new Float32Array( n * FEATURES );

	}

	// the poses' numbers
	private async fill( raws: readonly Raw[] ): Promise<void> {

		let to = 0;
		for ( const { header, columns } of raws ) for ( let f = 0; f < header.frames; f ++, to ++ ) {

			const row = f * COLUMNS;
			for ( let k = 0; k < COUNT * 3; k ++ ) this.turns[ to * COUNT * 3 + k ] = columns[ row + k ];
			for ( let k = 0; k < 3; k ++ ) this.hips[ to * 3 + k ] = columns[ row + COUNT * 3 + k ];
			if ( to % ( PIECE * 4 ) === 0 ) await giveWay();

		}

	}

	private runsOf( way: number ): Run[] {

		const out: Run[] = [];
		for ( const s of this.stretches ) for ( let f = s.start; f < s.start + s.count; f ++ ) {

			if ( this.way[ f ] !== way ) continue;
			const start = f;
			while ( f < s.start + s.count && this.way[ f ] === way ) f ++;
			out.push( { start, end: f } );

		}
		return out;

	}

	/** The first frame that leads up to one, no earlier than `from`, its hands as they are just
	 * before it. */
	private leads( to: number, from: number ): number {

		let f = to;
		const holds = this.contact[ Math.max( to - 1, from ) ] >> 2 > 0;
		while ( f > Math.max( from, to - LEAD * this.fps ) && this.contact[ f - 1 ] >> 2 > 0 === holds ) f --;
		return f;

	}

	private gripped(): void {

		const { grip, contact, frames } = this;
		for ( const hand of [ 0, 1 ] ) for ( const back of [ false, true ] ) for ( let i = 0, far = 255, s = - 1; i < frames; i ++ ) {

			const f = back ? frames - 1 - i : i;
			if ( this.stretch[ f ] !== s ) far = 255;
			s = this.stretch[ f ];
			far = contact[ f ] >> 2 + hand & 1 ? 0 : Math.min( far + 1, 255 );
			grip[ f * 2 + hand ] = Math.min( grip[ f * 2 + hand ], far );

		}

	}

	/** How far the root gets between two frames of a stretch (legs). */
	private gone( a: number, b: number ): number {

		const { root } = this;
		return Math.hypot( root[ b * 3 ] - root[ a * 3 ], root[ b * 3 + 1 ] - root[ a * 3 + 1 ] );

	}

	// where the captures' bodies come to. `calm`: of each frame, 1 where the body stays at its place, 2
	// where it stays as it is, its hands too
	private arrive( calm: Uint8Array, palms: Float32Array ): void {

		const { runs, travels, rests, contact, stretches, fps } = this, H = 3, pose = newPose(), places = new Float32Array( COUNT * 3 ), turns = new Float32Array( COUNT * 4 );
		const arrival = ( at: number, lead: number, end: number, stays: boolean, load = false, alone = false ): Arrival => {

			let stood = at;
			while ( stood > lead && this.hips[ stood * 3 + 1 ] / PLACE < STOOD ) stood --;
			// the load lies between the palms, along them
			const own = { lead, at, end, stood, still: stays };
			if ( ! load ) return { ...own, spot: [ 0, 0, 0, 0 ], past: 0 };
			const p = palms.subarray( at * 6, at * 6 + 6 ), x = ( p[ 0 ] + p[ 3 ] ) / 2, z = ( p[ 2 ] + p[ 5 ] ) / 2, along = Math.atan2( p[ 5 ] - p[ 2 ], p[ 0 ] - p[ 3 ] );
			this.pose( at, false, pose );
			places.set( pose.hips );
			chain( pose.turns, STANDARD, turns, places );
			if ( alone ) {

				// (what the right hand touches is under its palm, and lies along its thumb)
				turn( _v, 0, turns, J.rightHand * 4, [ 0, 0, 1 ], 0 );
				const lies = Math.atan2( _v[ 0 ], _v[ 2 ] );
				turn( _v, 0, turns, J.rightHand * 4, [ 0, - 1, 0 ], 0 );
				return { ...own, spot: [ p[ 3 ] + _v[ 0 ] * UNDER, p[ 5 ] + _v[ 2 ] * UNDER, lies, p[ 4 ] ], past: - Infinity };

			}
			return { ...own, spot: [ x, z, along, ( p[ 1 ] + p[ 4 ] ) / 2 ], past: past( places, x, z, along ) };

		};
		runs.forEach( ( own, w ) => {

			const enters: Arrival[] = [], stands: Arrival[] = [], takes: Arrival[] = [];
			own.forEach( ( r, i ) => {

				// (what leads up to it begins no earlier than the way was last left)
				const first = stretches[ this.stretch[ r.start ] ].start, left = Math.max( first, i ? own[ i - 1 ].end : 0 );
				// (it is at rest from when it has settled: its shifting about before that is on the way there)
				const at = rests[ w ] ? longest( calm, r ) : r;
				enters.push( arrival( at.start, this.leads( at.start, left ), at.end, rests[ w ] ) );
				for ( let f = r.start + H; travels[ w ] && f < r.end - H; f ++ ) {

					const start = f;
					while ( f < r.end - H && calm[ f ] === 2 ) f ++;
					if ( f - start >= STAND * fps ) stands.push( arrival( start, this.leads( start, Math.max( first, stands.length ? stands[ stands.length - 1 ].at + 1 : 0 ) ), f, true ) );

				}
				// a load is taken up on the way to the first run that holds it, and let go of after
				// the last
				if ( ! this.holds[ w ] ) return;
				if ( this.holds[ w ] === 'hand' ) {

					// (the same going down does for both)
					takes.push( arrival( r.start, this.leads( r.start, left ), r.end, false, true, true ) );
					( this.lets[ w ] as Arrival[] ).push( takes[ takes.length - 1 ] );
					return;

				}
				let f = r.start;
				while ( f > first && contact[ f - 1 ] >> 2 ) f --;
				if ( f > first && takes[ takes.length - 1 ]?.at !== f ) takes.push( arrival( f, this.leads( f, first ), r.end, false, true ) );
				const last = this.last( r.start ), lets = this.lets[ w ] as Arrival[];
				for ( f = r.end; f <= last && contact[ f ] >> 2; ) f ++;
				let end = f;
				while ( end <= last && ! ( contact[ end ] >> 2 ) ) end ++;
				if ( f <= last && lets[ lets.length - 1 ]?.at !== f ) lets.push( arrival( f, this.leads( f, first ), end, false, true ) );

			} );
			( this.enters as Arrival[][] ).push( enters );
			( this.comes as Arrival[][] ).push( travels[ w ] ? stands : enters );
			( this.takes as Arrival[][] ).push( takes );

		} );

	}

	/** The last frame of a frame's stretch. */
	last( frame: number ): number {

		const s = this.stretches[ this.stretch[ frame ] ];
		return s.start + s.count - 1;

	}

	/** The pose at a frame. `mirrored`: its mirror image. */
	pose( frame: number, mirrored: boolean, out: Pose ): Pose {

		const t = frame * COUNT * 3, flip = mirrored ? - 1 : 1;
		for ( let j = 0; j < COUNT; j ++ ) {

			const from = t + ( mirrored ? MIRROR[ j ] : j ) * 3, to = j * 4;
			const x = this.turns[ from ] / TURN, y = this.turns[ from + 1 ] / TURN, z = this.turns[ from + 2 ] / TURN;
			out.turns[ to ] = x;
			out.turns[ to + 1 ] = y * flip;
			out.turns[ to + 2 ] = z * flip;
			out.turns[ to + 3 ] = Math.sqrt( Math.max( 1 - x * x - y * y - z * z, 0 ) );

		}
		for ( let k = 0; k < 3; k ++ ) out.hips[ k ] = this.hips[ frame * 3 + k ] / PLACE;
		out.hips[ 0 ] *= flip;
		return out;

	}

	/** The pose at a moment between two frames: on the smooth curve through the four about it
	 * (Catmull-Rom), as straight lines from frame to frame would change speed at each. */
	sample( at: number, mirrored: boolean, out: Pose ): Pose {

		const f = Math.floor( at );
		if ( at - f < 1e-4 || f >= this.last( f ) ) return this.pose( f, mirrored, out );
		this.about( f, at - f );
		const { turns, hips } = this, flip = mirrored ? - 1 : 1;
		for ( let j = 0; j < COUNT; j ++ ) {

			const from = ( mirrored ? MIRROR[ j ] : j ) * 3, to = j * 4;
			let X = 0, Y = 0, Z = 0, W = 0, x0 = 0, y0 = 0, z0 = 0, w0 = 0;
			for ( let i = 0; i < 4; i ++ ) {

				const o = _at[ i ] * COUNT * 3 + from, x = turns[ o ] / TURN, y = turns[ o + 1 ] / TURN, z = turns[ o + 2 ] / TURN, w = Math.sqrt( Math.max( 1 - x * x - y * y - z * z, 0 ) );
				// (a turn and its opposite are the same: each on the side of the first)
				if ( i === 0 ) [ x0, y0, z0, w0 ] = [ x, y, z, w ];
				const k = x0 * x + y0 * y + z0 * z + w0 * w < 0 ? - _w[ i ] : _w[ i ];
				X += x * k;
				Y += y * k;
				Z += z * k;
				W += w * k;

			}
			const n = Math.sqrt( X * X + Y * Y + Z * Z + W * W ) || 1;
			out.turns[ to ] = X / n;
			out.turns[ to + 1 ] = Y / n * flip;
			out.turns[ to + 2 ] = Z / n * flip;
			out.turns[ to + 3 ] = W / n;

		}
		for ( let k = 0; k < 3; k ++ ) out.hips[ k ] = ( hips[ _at[ 0 ] * 3 + k ] * _w[ 0 ] + hips[ _at[ 1 ] * 3 + k ] * _w[ 1 ] + hips[ _at[ 2 ] * 3 + k ] * _w[ 2 ] + hips[ _at[ 3 ] * 3 + k ] * _w[ 3 ] ) / PLACE;
		out.hips[ 0 ] *= flip;
		return out;

	}

	/** The root at a moment between two frames of a stretch, on the same curve: x, z and the way it
	 * faces. */
	rootAt( at: number, mirrored: boolean, out: Float32Array | Float64Array ): void {

		const f = Math.floor( at ), { root } = this;
		this.about( f, at - f );
		for ( let k = 0; k < 3; k ++ ) out[ k ] = root[ _at[ 0 ] * 3 + k ] * _w[ 0 ] + root[ _at[ 1 ] * 3 + k ] * _w[ 1 ] + root[ _at[ 2 ] * 3 + k ] * _w[ 2 ] + root[ _at[ 3 ] * 3 + k ] * _w[ 3 ];
		if ( mirrored ) {

			out[ 0 ] *= - 1;
			out[ 2 ] *= - 1;

		}

	}

	// the four frames about a moment, the nearest before it first, and what each counts for
	private about( f: number, t: number ): void {

		const first = this.stretches[ this.stretch[ f ] ].start, last = this.last( f ), t2 = t * t, t3 = t2 * t;
		_at[ 0 ] = f;
		_at[ 1 ] = Math.min( f + 1, last );
		_at[ 2 ] = Math.max( f - 1, first );
		_at[ 3 ] = Math.min( f + 2, last );
		_w[ 0 ] = 1.5 * t3 - 2.5 * t2 + 1;
		_w[ 1 ] = - 1.5 * t3 + 2 * t2 + 0.5 * t;
		_w[ 2 ] = - 0.5 * t3 + t2 - 0.5 * t;
		_w[ 3 ] = 0.5 * t3 - 0.5 * t2;

	}

	private async measure(): Promise<void> {

		const n = this.frames, out = this.features;
		const pose = newPose(), turns = new Float32Array( COUNT * 4 ), places = new Float32Array( COUNT * 3 );
		const tips = [ J.leftFoot, J.rightFoot, J.leftHand, J.rightHand, J.head ];
		const seen = new Float32Array( n * ( tips.length + 1 ) * 3 ), W = ( tips.length + 1 ) * 3, palms = new Float32Array( n * 6 );
		for ( let f = 0; f < n; f ++ ) {

			if ( f % PIECE === 0 ) await giveWay();
			this.pose( f, false, pose );
			places.set( pose.hips );
			chain( pose.turns, STANDARD, turns, places );
			tips.forEach( ( j, i ) => {

				for ( let k = 0; k < 3; k ++ ) seen[ f * W + i * 3 + k ] = places[ j * 3 + k ];

			} );
			seen.set( pose.hips, f * W + tips.length * 3 );
			palmsOf( turns, places, palms, f * 6 );

		}
		const calm = new Uint8Array( n );
		for ( const s of this.stretches ) for ( let f = s.start; f < s.start + s.count; f ++ ) {

			if ( f % ( PIECE * 2 ) === 0 ) await giveWay();
			const o = f * FEATURES, last = s.start + s.count - 1, r = f * 3, c = Math.cos( this.root[ r + 2 ] ), sn = Math.sin( this.root[ r + 2 ] );
			AHEAD.forEach( ( t, i ) => {

				const g = Math.min( f + Math.round( t * this.fps ), last ) * 3;
				out[ o + FROM.rise + i ] = this.ground[ g ] - this.ground[ r ];
				const x = this.root[ g ] - this.root[ r ], z = this.root[ g + 1 ] - this.root[ r + 1 ], a = this.root[ g + 2 ] - this.root[ r + 2 ];
				out[ o + FROM.path + i * 2 ] = x * c - z * sn;
				out[ o + FROM.path + i * 2 + 1 ] = x * sn + z * c;
				out[ o + FROM.facing + i * 2 ] = Math.sin( a );
				out[ o + FROM.facing + i * 2 + 1 ] = Math.cos( a );

			} );
			for ( let k = 0; k < 15; k ++ ) out[ o + FROM.feet + k ] = seen[ f * W + k ];
			// speeds as the ground sees them: the root's own is part of each
			const g0 = Math.max( f - 1, s.start ), g1 = Math.min( f + 1, last ), per = this.fps / Math.max( g1 - g0, 1 );
			const vx = ( this.root[ g1 * 3 ] - this.root[ g0 * 3 ] ) * per, vz = ( this.root[ g1 * 3 + 1 ] - this.root[ g0 * 3 + 1 ] ) * per, va = ( this.root[ g1 * 3 + 2 ] - this.root[ g0 * 3 + 2 ] ) * per;
			const forward = vx * sn + vz * c, side = vx * c - vz * sn;
			const speed = ( to: number, i: number ) => {

				for ( let k = 0; k < 3; k ++ ) out[ o + to + k ] = ( seen[ g1 * W + i * 3 + k ] - seen[ g0 * W + i * 3 + k ] ) * per;
				out[ o + to ] += side + va * seen[ f * W + i * 3 + 2 ];
				out[ o + to + 2 ] += forward - va * seen[ f * W + i * 3 ];

			};
			speed( FROM.feetSpeed, 0 );
			speed( FROM.feetSpeed + 3, 1 );
			speed( FROM.handsSpeed, 2 );
			speed( FROM.handsSpeed + 3, 3 );
			speed( FROM.hipsSpeed, 5 );
			// how much it moves: its hips and its head together, and its turning
			const step = ( i: number ) => Math.hypot( seen[ f * W + i * 3 ] - seen[ g0 * W + i * 3 ] + ( side + va * seen[ f * W + i * 3 + 2 ] ) / this.fps, seen[ f * W + i * 3 + 1 ] - seen[ g0 * W + i * 3 + 1 ], seen[ f * W + i * 3 + 2 ] - seen[ g0 * W + i * 3 + 2 ] + ( forward - va * seen[ f * W + i * 3 ] ) / this.fps );
			if ( f > s.start ) this.moved[ f ] = this.moved[ f - 1 ] + ( step( 4 ) + step( 5 ) ) / 2 + Math.abs( va ) / this.fps * TURNING;
			// it stays where it is, and so do its hands and its head
			const swift = ( to: number ) => Math.hypot( out[ o + to ], out[ o + to + 1 ], out[ o + to + 2 ] );
			const stays = Math.hypot( vx, vz ) < STILL && Math.abs( va ) < STILL * 3, down = ( this.contact[ f ] & 3 ) === 3 || seen[ f * W + tips.length * 3 + 1 ] < 0.6;
			calm[ f ] = ! stays ? 0 : down && Math.max( swift( FROM.handsSpeed ), swift( FROM.handsSpeed + 3 ) ) < IDLE ? 2 : 1;

		}
		this.arrive( calm, palms );
		// each group by its spread, a group's sides and axes alike
		for ( const [ name, size, weight ] of GROUPS ) {

			if ( name === 'rise' ) {

				this.scale.fill( weight / Math.sqrt( size ), FROM.rise, FROM.rise + size );
				continue;

			}
			const from = FROM[ name ], mean = new Float64Array( size );
			let spread = 0;
			await giveWay();
			for ( let f = 0; f < n; f ++ ) for ( let k = 0; k < size; k ++ ) mean[ k ] += out[ f * FEATURES + from + k ] / n;
			for ( let f = 0; f < n; f ++ ) for ( let k = 0; k < size; k ++ ) spread += ( out[ f * FEATURES + from + k ] - mean[ k ] ) ** 2 / n / size;
			this.scale.fill( weight / Math.sqrt( spread * size ), from, from + size );

		}
		await giveWay();
		for ( let i = 0; i < out.length; i ++ ) out[ i ] *= this.scale[ i % FEATURES ];

	}

	/** A query's or a frame's features as its mirror image has them. */
	static mirror( from: ArrayLike<number>, o: number, to: Float32Array ): void {

		for ( let i = 0; i < 3; i ++ ) {

			to[ FROM.path + i * 2 ] = - from[ o + FROM.path + i * 2 ];
			to[ FROM.path + i * 2 + 1 ] = from[ o + FROM.path + i * 2 + 1 ];
			to[ FROM.facing + i * 2 ] = - from[ o + FROM.facing + i * 2 ];
			to[ FROM.facing + i * 2 + 1 ] = from[ o + FROM.facing + i * 2 + 1 ];

		}
		for ( const pair of [ FROM.feet, FROM.hands, FROM.feetSpeed, FROM.handsSpeed ] ) for ( let k = 0; k < 6; k ++ ) to[ pair + k ] = from[ o + pair + ( k + 3 ) % 6 ] * ( k % 3 === 0 ? - 1 : 1 );
		for ( let k = 0; k < 3; k ++ ) to[ FROM.rise + k ] = from[ o + FROM.rise + k ];
		for ( const one of [ FROM.head, FROM.hipsSpeed ] ) for ( let k = 0; k < 3; k ++ ) to[ one + k ] = from[ o + one + k ] * ( k === 0 ? - 1 : 1 );

	}

}

/** How far the feet of a body whose joints are placed so get past a line on the ground, away from the
 * body: the middle of a load that lies along the hands, turned `along` from across it. */
export function past( places: ArrayLike<number>, x: number, z: number, along: number ): number {

	const s = Math.sin( along ), c = Math.cos( along );
	let most = - Infinity;
	for ( const [ ankle, toes ] of FEET ) for ( const u of [ 0, TIP ] ) most = Math.max( most, ( places[ ankle ] + ( places[ toes ] - places[ ankle ] ) * u - x ) * s + ( places[ ankle + 2 ] + ( places[ toes + 2 ] - places[ ankle + 2 ] ) * u - z ) * c );
	return most;

}

/** Where the middle of a load comes to lie as a body takes it up or puts it down so, from the body:
 * x, z (legs), rad. Where the captured hands have it, or as much further off as a load half as deep
 * as `deep` (legs) must be to lie before the feet. */
export function spotOf( { spot, past }: Arrival, deep: number, out: Floats ): Floats {

	const more = Math.max( past + deep, 0 );
	out[ 0 ] = spot[ 0 ] + Math.sin( spot[ 2 ] ) * more;
	out[ 1 ] = spot[ 1 ] + Math.cos( spot[ 2 ] ) * more;
	out[ 2 ] = spot[ 2 ];
	return out;

}

/** Where the palms are, the left and the right, of a body whose joints turn and are placed so. */
export function palmsOf( turns: ArrayLike<number>, places: ArrayLike<number>, out: Floats, o: number ): void {

	for ( const [ i, j ] of [ J.leftHand, J.rightHand ].entries() ) {

		_v[ 0 ] = i ? - PALM[ 0 ] : PALM[ 0 ];
		_v[ 1 ] = PALM[ 1 ];
		_v[ 2 ] = 0;
		turn( out, o + i * 3, turns, j * 4, _v, 0 );
		for ( let k = 0; k < 3; k ++ ) out[ o + i * 3 + k ] += places[ j * 3 + k ];

	}

}

async function inflate( bytes: ArrayBuffer ): Promise<Uint8Array> {

	return new Uint8Array( await new Response( new Blob( [ bytes ] ).stream().pipeThrough( new DecompressionStream( 'deflate-raw' ) ) ).arrayBuffer() );

}

/** A library of the files a body moves by, as they were fetched. */
export async function readLibrary( files: readonly ArrayBuffer[] ): Promise<Library> {

	return Library.of( await Promise.all( files.map( async ( f ) => decode( await inflate( f ) ) ) ) );

}

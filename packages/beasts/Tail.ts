// A tail, or anything else that hangs behind a body and is late: a row of bones, each of which is drawn
// toward the way it is carried and gets there as a weight on a spring does, the tip last.
//
// A link also gives way to the air that its own movement makes: swung round, a long tail stays behind and
// follows in an arc. It does not go into the ground.
import { about, add, after, back, between, clamp, cross, dot, ease, mix, size, slerp, sub, turned, unit, type Turn, type Vec } from './turns.ts';

/** How a tail swings: how often a second at its root and at its tip, how soon its root is still ( its tip swings on for longer ), and how much the air holds it. */
export interface Swing { root: number; tip: number; damp: number; air: number }
/** how much less a tip is held than its root */
const LOOSE = 0.55;
/** how far a link turns about itself in one step at most, beyond what the whole of it does ( rad ); and how far a row may be bent all in all, each of its links by its share of it, before it would fold */
const UNTWISTS = 0.1, BENDS = 10;

/** A tail laid over the back points nearly the other way than it did at rest, and then no turn is the shortest: it goes there up and over, about what lies across the body. */
function laidOver( was: Vec, way: Vec, side: Vec ): Turn {

	const a = Math.atan2( dot( cross( was, way ), side ), dot( was, way ) - dot( was, side ) * dot( way, side ) ), up = about( side, a < - Math.PI / 2 ? a + 2 * Math.PI : a );
	return after( between( turned( up, was ), way ), up );

}

export class Tail {

	readonly bones: readonly number[];
	/** from root to tip ( m ) */
	readonly length: number;
	/** how much quicker than by itself it is where it is carried: what strikes with it holds it so */
	brisk = 1;
	private readonly swing: Swing;
	private readonly large: number;
	private readonly ways0: Vec[];
	private readonly lengths: number[];
	private readonly ways: Vec[];
	private readonly speeds: Vec[];
	private readonly ends: Vec[];
	private readonly movement: Vec[];
	/** its links' turns, and what they were in the step before, seen from what it grows from */
	private readonly now: Turn[] = [];
	private readonly last: Turn[] = [];

	/** `large`: how many times as large its body is as one of a tiger's size: it is as much thicker, and swings more slowly by the root of that */
	constructor( bones: readonly number[], rest: readonly Vec[], swing: Swing, large = 1 ) {

		this.bones = bones;
		this.swing = swing;
		this.large = large;
		const links = bones.map( ( b, i ): Vec => i + 1 < bones.length ? sub( rest[ bones[ i + 1 ] ], rest[ b ] ) : sub( rest[ b ], rest[ bones[ i - 1 ] ] ) );
		this.ways0 = links.map( unit );
		this.lengths = links.map( size );
		this.length = this.lengths.reduce( ( a, b ) => a + b, 0 );
		this.ways = this.ways0.map( ( w ) => [ ...w ] );
		this.speeds = this.ways0.map( () => [ 0, 0, 0 ] );
		this.ends = this.ways0.map( () => [ 0, 0, 0 ] );
		this.movement = this.ways0.map( () => [ 0, 0, 0 ] );

	}
	/** Every link at once where it is carried, its root at a place. */
	put( root: Vec, carried: ( i: number ) => Vec ): void {

		let at = root;
		this.ways.forEach( ( _, i ) => {

			this.ways[ i ] = [ ...carried( i ) ];
			this.speeds[ i ] = [ 0, 0, 0 ];
			this.movement[ i ] = [ 0, 0, 0 ];
			this.ends[ i ] = at = add( at, this.ways[ i ], this.lengths[ i ] );

		} );

	}
	/** What it grows from is flung round, by so much in this step: it goes round with that, its tip less than its root. */
	flung( yaw: number ): void {

		this.ways.forEach( ( p, i ) => {

			const a = yaw * mix( 1, 0.6, i / Math.max( this.ways.length - 1, 1 ) ), s = Math.sin( a ), c = Math.cos( a );
			for ( const v of [ p, this.speeds[ i ] ] ) { const [ x, , z ] = v; v[ 0 ] = c * x + s * z; v[ 2 ] = c * z - s * x; }

		} );

	}
	/** `carried`: the way link `i` is to point, in the world. */
	step( dt: number, root: Vec, carried: ( i: number ) => Vec, ground: ( x: number, z: number ) => number ): void {

		const n = this.bones.length, { swing, large } = this, slow = 2 * Math.PI * this.brisk / Math.sqrt( large ), lies = 0.015 * large, folds = Math.cos( Math.min( 2, BENDS / n ) );
		// (every link of every tail and crest, at every step: what it is, is written over, not made anew)
		let ox = 0, oy = 0, oz = 0, at = root;
		for ( let i = 0; i < n; i ++ ) {

			const out = i / Math.max( n - 1, 1 ), damp = swing.damp * ( 1 - LOOSE * out ), w = slow * mix( swing.root, swing.tip, out ), v = this.speeds[ i ], p = this.ways[ i ], m = this.movement[ i ], end = this.ends[ i ], to = carried( i );
			// (held back by the air, and up from the ground before it is there)
			const low = clamp( 0.35 - ( end[ 1 ] - ground( end[ 0 ], end[ 2 ] ) ) / ( 0.6 * large ), 0, 1 );
			let hx = to[ 0 ] - m[ 0 ] * swing.air, hy = to[ 1 ] - m[ 1 ] * swing.air + 2 * low, hz = to[ 2 ] - m[ 2 ] * swing.air, one = 1 / ( Math.hypot( hx, hy, hz ) || 1 );
			hx *= one; hy *= one; hz *= one;
			// (a link goes along with what the one before it is off its way by, or the row would fold)
			let gx = hx, gy = hy, gz = hz;
			if ( i ) { gx += ox * 0.7; gy += oy * 0.7; gz += oz * 0.7; one = 1 / ( Math.hypot( gx, gy, gz ) || 1 ); gx *= one; gy *= one; gz *= one; }
			const f = 1 + 2 * dt * damp * w + w * w * dt * dt, long = this.lengths[ i ];
			// (one that is carried the other way than it points swings round to there, and does not go through itself)
			const round = ease( 0.2, - 0.4, gx * p[ 0 ] + gy * p[ 1 ] + gz * p[ 2 ] );
			v[ 0 ] = clamp( ( v[ 0 ] + w * w * dt * ( gx - p[ 0 ] ) ) / f, - 12, 12 );
			v[ 1 ] = clamp( ( v[ 1 ] + w * w * dt * ( gy - p[ 1 ] ) ) / f, - 12, 12 );
			v[ 2 ] = clamp( ( v[ 2 ] + w * w * dt * ( gz - p[ 2 ] ) ) / f, - 12, 12 );
			if ( round ) { const on = round * ( v[ 0 ] * p[ 0 ] + v[ 1 ] * p[ 1 ] + v[ 2 ] * p[ 2 ] ); v[ 0 ] -= on * p[ 0 ]; v[ 1 ] -= on * p[ 1 ]; v[ 2 ] -= on * p[ 2 ]; }
			p[ 0 ] += v[ 0 ] * dt; p[ 1 ] += v[ 1 ] * dt; p[ 2 ] += v[ 2 ] * dt;
			one = 1 / ( Math.hypot( p[ 0 ], p[ 1 ], p[ 2 ] ) || 1 );
			p[ 0 ] *= one; p[ 1 ] *= one; p[ 2 ] *= one;
			if ( i ) {

				const o = this.ways[ i - 1 ], d = p[ 0 ] * o[ 0 ] + p[ 1 ] * o[ 1 ] + p[ 2 ] * o[ 2 ];
				if ( d < folds ) {

					let sx = p[ 0 ] - d * o[ 0 ], sy = p[ 1 ] - d * o[ 1 ], sz = p[ 2 ] - d * o[ 2 ];
					one = Math.sqrt( 1 - folds * folds ) / ( Math.hypot( sx, sy, sz ) || 1 );
					sx *= one; sy *= one; sz *= one;
					p[ 0 ] = folds * o[ 0 ] + sx; p[ 1 ] = folds * o[ 1 ] + sy; p[ 2 ] = folds * o[ 2 ] + sz;

				}

			}
			let x = at[ 0 ] + p[ 0 ] * long, y = at[ 1 ] + p[ 1 ] * long, z = at[ 2 ] + p[ 2 ] * long;
			// (what lies on the ground lies on it, and comes down on it softly: the nearer the slower)
			const floor = ground( x, z ) + lies + Math.max( 0, end[ 1 ] - ground( end[ 0 ], end[ 2 ] ) - lies ) * Math.max( 0, 1 - 9 * dt );
			if ( y < floor ) {

				const up = clamp( ( floor - at[ 1 ] ) / long, - 1, 0.9 ), flat = Math.hypot( p[ 0 ], p[ 2 ] ) || 1, k = Math.sqrt( 1 - up * up ) / flat;
				p[ 0 ] *= k; p[ 1 ] = up; p[ 2 ] *= k;
				v[ 1 ] = Math.max( v[ 1 ], 0 );
				x = at[ 0 ] + p[ 0 ] * long; y = at[ 1 ] + p[ 1 ] * long; z = at[ 2 ] + p[ 2 ] * long;

			}
			const late = Math.min( 1, 10 * dt );
			ox = p[ 0 ] - hx; oy = p[ 1 ] - hy; oz = p[ 2 ] - hz;
			m[ 0 ] = mix( m[ 0 ], ( x - end[ 0 ] ) / dt, late ); m[ 1 ] = mix( m[ 1 ], ( y - end[ 1 ] ) / dt, late ); m[ 2 ] = mix( m[ 2 ], ( z - end[ 2 ] ) / dt, late );
			end[ 0 ] = x; end[ 1 ] = y; end[ 2 ] = z;
			at = end;

		}

	}
	/** The way a link points at rest. */
	resting( i: number ): Vec { return this.ways0[ i ]; }
	/** The links' turns from how they lay at rest, each going on from the one before it ( the first from what it grows from ) without a twist of its own. Where the row bends back on itself that
	 * is another turn from one step to the next, though the row has hardly moved: then a link keeps the one it had, and comes round to the other little by little. */
	turns( grows: Turn ): Turn[] {

		const { last } = this;
		let q = grows;
		this.ways.forEach( ( way, i ) => {

			const was = turned( q, this.ways0[ i ] ), over = ease( - 0.3, - 0.85, dot( was, way ) );
			q = after( over > 0 ? slerp( between( was, way ), laidOver( was, way, turned( q, [ 1, 0, 0 ] ) ), over ) : between( was, way ), q );
			if ( last[ i ] ) {

				const had = after( grows, last[ i ] ), kept = after( between( turned( had, this.ways0[ i ] ), way ), had ), off = 2 * Math.acos( Math.min( 1, Math.abs( kept[ 0 ] * q[ 0 ] + kept[ 1 ] * q[ 1 ] + kept[ 2 ] * q[ 2 ] + kept[ 3 ] * q[ 3 ] ) ) );
				if ( off > UNTWISTS ) q = slerp( kept, q, UNTWISTS / off );

			}
			this.now[ i ] = q;

		} );
		const from = back( grows );
		this.now.forEach( ( q, i ) => { last[ i ] = after( from, q ); } );
		return this.now;

	}

}

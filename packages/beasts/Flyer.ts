// The way of one that is borne by the air or the water: it turns toward where it is wished to, no more sharply than
// it can, and never starts or ends a turn at once.
import { about, add, angle, clamp, cross, dot, size, times, turned, unit, type Vec } from './turns.ts';

/** Where one that flies is wished to go. */
export interface FlyWish {
	/** the way, in the world */
	way: Vec;
	/** ( m/s ) */
	speed: number;
	/** what it is to look at */
	look?: Vec | null;
	/** a place on the ground it is to stand at, or to stay at when it is there */
	land?: Vec | null;
	/** how much harder than it does by itself it hastens, slows down and turns, and how fast it turns at least, also as it hangs in one place ( rad/s ) */
	hard?: number;
	turns?: number;
}
export interface FlyMeans {
	/** how hard it speeds up and slows down ( m/s2 ) */
	starts: number;
	brakes: number;
	/** its tightest turn's radius ( m ) */
	tight: number;
	/** the hardest turn it bears ( in g ) */
	load: number;
	/** how soon it turns as fast as it means to ( 1/s ) */
	nimble: number;
	/** the steepest it climbs and dives ( rad ) */
	steep: number;
}

/** how much of its nimbleness it puts into a turn, for each rad that it is off its way */
const TURNS = 0.45;

export class Flyer {

	at: Vec;
	/** where it is going, one long */
	way: Vec;
	/** the same without the bends it goes there in */
	course: Vec;
	speed: number;
	/** how fast its way turns, about which axis ( rad/s ), and how fast its course does */
	turning: Vec = [ 0, 0, 0 ];
	bending: Vec = [ 0, 0, 0 ];
	/** how fast its speed grows ( m/s2 ) */
	gain = 0;
	private readonly means: FlyMeans;

	constructor( means: FlyMeans, at: Vec, way: Vec, speed: number ) { this.means = means; this.at = at; this.course = this.way = unit( way ); this.speed = speed; }

	/** How wide a round it goes about what lies abeam of it, at a speed ( m ): to what is nearer than that it never comes. */
	wide( speed: number ): number { const { tight, load, nimble } = this.means; return speed / Math.min( speed / tight, load * 9.81 / speed, 1.4 * nimble * TURNS ); }

	/** Its way is told it, as it comes down, stands and leaps: where it is and heads, how fast, and how that changes. */
	led( at: Vec, way: Vec, speed: number, a: Vec ): void {

		this.at = at;
		this.way = this.course = way;
		this.speed = speed;
		this.gain = dot( a, way );
		this.bending = this.turning = speed > 0.3 ? times( cross( way, a ), 1 / speed ) : [ 0, 0, 0 ];

	}

	/** `side` and `up`: how far its way bends off its course now ( rad ). */
	step( dt: number, wish: FlyWish, side = 0, up = 0 ): void {

		const { hard = 1, turns = 0 } = wish, { tight } = this.means, [ starts, brakes, load, nimble ] = [ this.means.starts * hard, this.means.brakes * hard, this.means.load * hard, this.means.nimble * hard ], steep = Math.min( this.means.steep * Math.sqrt( hard ), Math.max( this.means.steep, 1.3 ) ), want = clamp( ( wish.speed - this.speed ) * 1.5, - brakes, starts );
		this.gain += ( want - this.gain ) * Math.min( 1, 3 * hard * dt );
		this.speed = Math.max( 0, this.speed + this.gain * dt );
		// (it goes round to what is behind it and never over its head: a quarter of a turn at a time, the way it is turning
		// already where both are as near, and no steeper than it can)
		const on = unit( wish.way ), flat = Math.hypot( on[ 0 ], on[ 2 ] ), now = Math.atan2( this.course[ 0 ], this.course[ 2 ] ), behind = flat > 0.05 ? angle( Math.atan2( on[ 0 ], on[ 2 ] ) - now ) : 0;
		const aside = Math.abs( behind ) > 2.6 ? Math.sign( this.bending[ 1 ] || behind ) * 1.4 : clamp( behind, - 1.4, 1.4 ), rises = clamp( Math.atan2( on[ 1 ], flat ), - steep, steep ), level = Math.cos( rises );
		const to: Vec = [ Math.sin( now + aside ) * level, Math.sin( rises ), Math.cos( now + aside ) * level ], c = cross( this.course, to ), off = Math.atan2( size( c ), dot( this.course, to ) ), axis = unit( c );
		// (it leans into the turn first, and out of it before it is there)
		const most = Math.max( turns, Math.min( this.speed / tight * Math.sqrt( hard ), load * 9.81 / Math.max( this.speed, 0.1 ) ) ), fast = Math.min( most, off * Math.max( nimble * TURNS, 1.3 * turns ) ), k = 1 - Math.exp( - Math.max( nimble, 3 * turns ) * dt );
		this.bending = add( this.bending, add( times( axis, fast ), this.bending, - 1 ), k );
		const rate = size( this.bending ), was = this.way;
		if ( rate > 1e-6 ) this.course = unit( turned( about( times( this.bending, 1 / rate ), rate * dt ), this.course ) );
		// (a steep way has little left: there it bends less)
		const left = cross( [ 0, 1, 0 ], this.course );
		this.way = unit( add( add( this.course, left, Math.tan( side ) ), cross( this.course, left ), Math.tan( up ) ) );
		this.turning = times( cross( was, this.way ), 1 / dt );
		this.at = add( this.at, this.way, this.speed * dt );

	}

}

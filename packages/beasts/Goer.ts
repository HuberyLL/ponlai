// Where a beast goes: it is told a way and a speed, and gets there as a body of its weight can.
//
// It has a speed, a heading and a rate of turning, each of which changes only so fast; so it leans into its
// start, brakes, and takes a bend as wide as its speed asks for.
import { angle, clamp, ease, mix } from './turns.ts';

export interface Wish {
	/** the way it is to go ( rad; 0 is + z, a quarter turn to the left + x ) */
	heading: number;
	/** m/s */
	speed: number;
	/** what it looks at, if anything */
	look?: readonly [ number, number, number ] | null;
	/** how many times as hard as by itself it brakes: something is in its way */
	checks?: number;
}

export interface Means {
	/** the hardest it starts, brakes, and is pressed sideways in a bend, in gravities */
	starts: number;
	brakes: number;
	bends: number;
	/** the fastest it turns, on the spot ( rad/s ) */
	turns: number;
}

const G = 9.81;

export class Goer {

	x: number;
	z: number;
	heading: number;
	speed = 0;
	/** m/s² */
	gain = 0;
	/** rad/s, to the left */
	turning = 0;
	/** the speed it is on its way to */
	bound = 0;
	readonly means: Means;

	constructor( means: Means, x = 0, z = 0, heading = 0 ) { this.means = means; this.x = x; this.z = z; this.heading = heading; }

	step( dt: number, wish: Wish ): void {

		const { means } = this, off = angle( wish.heading - this.heading ), far = Math.abs( off );
		// (it slows for a sharp turn, and goes round it in a few steps rather than on the spot)
		this.bound = wish.speed * mix( 1, 0.35, ease( 0.5, 1.8, far ) );
		const { checks = 1 } = wish, want = clamp( ( this.bound - this.speed ) / 0.3 * checks, - means.brakes * G * checks, means.starts * G * mix( 0.5, 1, ease( 0, 2, this.bound ) ) );
		this.gain += clamp( want - this.gain, - 2.4 * G * dt * checks ** 2, 2.4 * G * dt );
		this.speed = Math.max( 0, this.speed + this.gain * dt );
		if ( this.speed === 0 && this.bound === 0 ) this.gain = 0;

		const most = Math.min( means.turns, means.bends * G / Math.max( this.speed, 0.1 ) ), quick = 3.2 * means.turns;
		const rate = Math.sign( off ) * Math.min( most, 0.8 * Math.sqrt( 2 * quick * far ), 2.6 * far );
		this.turning += clamp( rate - this.turning, - quick * dt, quick * dt );
		this.heading += this.turning * dt;
		this.x += Math.sin( this.heading ) * this.speed * dt;
		this.z += Math.cos( this.heading ) * this.speed * dt;

	}

	/** Where it will be, and how it will face, after a while of going on as now. */
	after( t: number ): { x: number; z: number; heading: number } {

		// (it goes on gaining or losing speed until it has the one it is bound for)
		const rate = this.bound < this.speed ? - this.means.brakes * G : this.means.starts * G, until = Math.min( t, ( this.bound - this.speed ) / rate || 0 );
		const way = this.speed * until + 0.5 * rate * until * until + this.bound * ( t - until ), turn = this.turning * t, mean = this.heading + turn / 2;
		const chord = Math.abs( turn ) > 1e-3 ? Math.sin( turn / 2 ) / ( turn / 2 ) : 1;
		return { x: this.x + Math.sin( mean ) * way * chord, z: this.z + Math.cos( mean ) * way * chord, heading: this.heading + turn };

	}

}

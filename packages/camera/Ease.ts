// How numbers move: a spring that keeps up with what it follows, and a way to let a difference go.
//
// - `Follower` is a critically damped spring drawn to a moving target. It takes the target's own pace
//   as the state of rest, so what moves steadily is followed without a lag, and only its starts,
//   stops and shakes are softened. The step is the exact solution for a target that moves steadily
//   within it, so the way does not depend on the frame rate.
//   Told instead where to end up ( `settle` ), it takes the target as one that stands, so a target that
//   jumps draws it there without carrying it past.
// - `letGo` is a difference that ends after a set time: it starts with the pace the difference had and
//   ends at rest. A change from one picture to another is the old one's difference from the new one,
//   let go; begun again half way, it goes on from the pace it had (inertialization: D. Bollo,
//   "Inertialization: High-Performance Animation Transitions in Gears of War", GDC 2018).

export class Follower {

	at = 0;
	pace = 0;
	private target = 0;

	/** Stands at the target, moving at `pace`. */
	start( target: number, pace = 0 ): void {

		this.at = this.target = target;
		this.pace = pace;

	}

	/** One step toward a target that got to `target` in `dt` seconds. `time` is how long the spring takes
	 * to make up most of a difference (s); 0 keeps to the target. */
	step( target: number, time: number, dt: number ): number {

		return dt <= 0 ? this.at : this.draw( target, ( target - this.target ) / dt, this.target, time, dt );

	}

	/** One step toward a target that stands at `target`, whatever it was before. */
	settle( target: number, time: number, dt: number ): number {

		return dt <= 0 ? this.at : this.draw( target, 0, target, time, dt );

	}

	// from an offset to where the target `was`, which moves at `pace` until it is at `target`
	private draw( target: number, pace: number, was: number, time: number, dt: number ): number {

		if ( time <= 0 ) {

			this.at = this.target = target;
			this.pace = pace;
			return target;

		}
		const rate = 2 / time, off = this.at - was, e = Math.exp( - rate * dt ), b = this.pace - pace + rate * off;
		const left = ( off + b * dt ) * e, slip = ( b - rate * ( off + b * dt ) ) * e;
		this.target = target;
		// (too little to be seen: at rest it stands still to the last bit)
		const still = Math.abs( left ) < 1e-6 && Math.abs( slip ) < 1e-5;
		this.at = still ? target : target + left;
		this.pace = still ? pace : pace + slip;
		return this.at;

	}

}

/** From 0 to 1 while `s` does, starting and ending at rest. */
export function smooth( s: number ): number {

	const c = Math.min( Math.max( s, 0 ), 1 );
	return c * c * ( 3 - 2 * c );

}

/** A difference of `x` that moved at `v`, after `t` of the `time` seconds it is let go in. */
export function letGo( x: number, v: number, t: number, time: number ): number {

	if ( t >= time || x === 0 && v === 0 ) return 0;
	const s = t / time, p = v * time, s3 = s * s * s;
	return x + p * s + s3 * ( - 10 * x - 6 * p + s * ( 15 * x + 8 * p + s * ( - 6 * x - 3 * p ) ) );

}

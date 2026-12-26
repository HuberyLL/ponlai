// What unsettles a picture: a hand that holds the camera, and a blow that shakes it.
//
// Both turn the camera and never move it, so they cannot push it into a wall, and both are measured in
// shares of the frame's height, so a long lens is not shaken more than a wide one. They are functions
// of the camera's own time, so the same calls shake the same way.

// slow wandering, with a little of a hand's tremor: cycles a second and shares, for each of the three turns
const HAND: readonly ( readonly [ number, number ] )[] = [ [ 0.13, 0.5 ], [ 0.31, 0.3 ], [ 0.73, 0.14 ], [ 1.9, 0.045 ], [ 3.7, 0.015 ] ];
const BLOW: readonly ( readonly [ number, number ] )[] = [ [ 7.3, 0.5 ], [ 11.9, 0.33 ], [ 17.1, 0.17 ] ];
// how fast a blow dies away (s)
const FADE = 0.45;

const wander = ( waves: typeof HAND, t: number, which: number ) => waves.reduce( ( sum, [ rate, share ], i ) => sum + share * Math.sin( 2 * Math.PI * rate * t + 2.399 * ( i + 1 ) * ( which + 1 ) ), 0 );

export class Sway {

	private time = 0;
	private blow = 0;
	private hand = 0;

	/** `strength` is how far the picture jumps at first (a share of the frame's height). */
	shake( strength: number ): void { this.blow = Math.hypot( this.blow, strength ); }

	/** The turns to add (radians): yaw, pitch and roll, for a hand's `unrest`. */
	step( dt: number, unrest: number, fov: number ): readonly [ number, number, number ] {

		this.time += dt;
		// (a shot's unrest comes and goes softly)
		this.hand += ( unrest - this.hand ) * ( 1 - Math.exp( - dt / 0.4 ) );
		if ( Math.abs( unrest - this.hand ) < 1e-6 ) this.hand = unrest;
		this.blow *= Math.exp( - dt / FADE );
		if ( this.blow < 1e-5 ) this.blow = 0;
		const { time, blow, hand } = this;
		if ( blow === 0 && hand === 0 ) return [ 0, 0, 0 ];
		const turn = ( which: number ) => fov * ( hand * wander( HAND, time, which ) + blow * wander( BLOW, time, which ) );
		return [ turn( 0 ), turn( 1 ), turn( 2 ) * 0.6 ];

	}

}

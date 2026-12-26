// What unsettles a picture: a hand that holds the camera, and a blow that shakes it.
//
// Both turn the camera and never move it, so they cannot push it into a wall, and both are measured in
// shares of the frame's height, so a long lens is not shaken more than a wide one. They are functions
// of the camera's own time, so the same calls shake the same way. A hand that holds a camera walks: as the
// camera goes along, its steps are in the picture too.

// slow wandering, with a little of a hand's tremor: cycles a second and shares, for each of the three turns
const HAND: readonly ( readonly [ number, number ] )[] = [ [ 0.13, 0.5 ], [ 0.31, 0.3 ], [ 0.73, 0.14 ], [ 1.9, 0.045 ], [ 3.7, 0.015 ] ];
const BLOW: readonly ( readonly [ number, number ] )[] = [ [ 7.3, 0.5 ], [ 11.9, 0.33 ], [ 17.1, 0.17 ] ];
// how fast a blow dies away (s)
const FADE = 0.45;
// the steps of whoever carries it: so many a second standing and more for each m/s, up to so many; at this
// pace (m/s) they shake the picture as far as the hand's own unrest does
const STEPS = { least: 1.3, more: 0.42, most: 3, whole: 2.5 };

const wander = ( waves: typeof HAND, t: number, which: number ) => waves.reduce( ( sum, [ rate, share ], i ) => sum + share * Math.sin( 2 * Math.PI * rate * t + 2.399 * ( i + 1 ) * ( which + 1 ) ), 0 );

export class Sway {

	private time = 0;
	private blow = 0;
	private hand = 0;
	private pace = 0;
	private walked = 0;

	/** `strength` is how far the picture jumps at first (a share of the frame's height). */
	shake( strength: number ): void { this.blow = Math.hypot( this.blow, strength ); }

	/** The turns to add (radians): yaw, pitch and roll, for a hand's `unrest`, while the camera goes along at
	 * `pace` (m/s). */
	step( dt: number, unrest: number, fov: number, pace: number ): readonly [ number, number, number ] {

		this.time += dt;
		// (a shot's unrest comes and goes softly)
		this.hand += ( unrest - this.hand ) * ( 1 - Math.exp( - dt / 0.4 ) );
		if ( Math.abs( unrest - this.hand ) < 1e-6 ) this.hand = unrest;
		this.pace += ( Math.min( pace, 6 ) - this.pace ) * ( 1 - Math.exp( - dt / 0.3 ) );
		this.walked += dt * Math.min( STEPS.least + STEPS.more * this.pace, STEPS.most );
		this.blow *= Math.exp( - dt / FADE );
		if ( this.blow < 1e-5 ) this.blow = 0;
		const { time, blow, hand } = this;
		if ( blow === 0 && hand === 0 ) return [ 0, 0, 0 ];
		// (up and down with every step, to the side and over with every second one)
		const steps = hand * Math.min( this.pace / STEPS.whole, 1 ) * 0.7, foot = Math.PI * this.walked;
		const turn = ( which: number, step: number ) => fov * ( hand * wander( HAND, time, which ) + steps * step + blow * wander( BLOW, time, which ) );
		return [ turn( 0, 0.5 * Math.sin( foot ) ), turn( 1, Math.sin( 2 * foot ) ), turn( 2, 0.5 * Math.cos( foot ) ) * 0.6 ];

	}

}

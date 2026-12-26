// Which of the screen's refreshes get a picture: every one, every second, every third, always the same.
//
// A picture that takes 10 ms on a screen of 120 a second is ready now after one refresh and now after two, and what moves
// goes by fits and starts though there are enough pictures. So a rate is chosen that divides the screen's evenly, and
// held; between, nothing is drawn.
export class Beat {

	/** how many pictures a second are wanted */
	rate: number;
	private last = 0;
	private count = 0;
	/** the times between the last refreshes, and what the screen's own is by them, milliseconds */
	private readonly times: number[] = [];
	private period = 0;

	constructor( rate: number ) {

		this.rate = rate;

	}

	/** Whether this refresh gets one; `ms`: its time, as the browser tells it. */
	due( ms: number ): boolean {

		const time = ms - this.last;
		this.last = ms;
		this.count ++;
		if ( time > 0 && time < 100 ) this.times.push( time );
		if ( this.times.length === 60 || ( this.period === 0 && this.times.length === 12 ) ) {

			// ( refreshes that were missed are whole ones too long: the short ones tell it )
			this.period = this.times.sort( ( a, b ) => a - b )[ Math.floor( this.times.length / 4 ) ];
			this.times.length = 0;

		}
		return this.count % this.each === 0;

	}

	/** one refresh in so many */
	get each(): number {

		return this.period === 0 ? 1 : Math.max( 1, Math.round( 1000 / this.rate / this.period ) );

	}

}

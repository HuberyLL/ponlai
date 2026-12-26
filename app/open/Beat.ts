// Which of the screen's refreshes get a picture: every one, every second, every third, always the same.
//
// A picture that takes 10 ms on a screen of 120 a second is ready now after one refresh and now after two, and what moves
// goes by fits and starts though there are enough pictures. So a rate is chosen that divides the screen's evenly, and
// held; between, nothing is drawn.
export class Beat {

	/** how many pictures a second are wanted */
	rate: number;
	private last = 0;
	private drawn = - 1e9;
	/** the times between the last refreshes, and what the screen's own is by them, milliseconds */
	private readonly times: number[] = [];
	private period = 1000 / 60;
	/** how long there is for a picture, milliseconds */
	each = 1000 / 60;

	constructor( rate: number ) {

		this.rate = rate;

	}

	/** Whether this refresh gets one; `ms`: its time, as the browser tells it. */
	due( ms: number ): boolean {

		const time = ms - this.last;
		this.last = ms;
		if ( time > 2 && time < 40 ) this.times.push( time );
		if ( this.times.length === 24 ) {

			// ( refreshes that were missed are whole ones too long: the short ones tell it )
			this.period = this.times.sort( ( a, b ) => a - b )[ 6 ];
			this.times.length = 0;

		}
		// ( so many whole refreshes as come nearest to the rate; a half of one is left for times that are not told evenly )
		this.each = Math.max( 1, Math.round( 1000 / this.rate / this.period ) ) * this.period;
		if ( ms - this.drawn < this.each - this.period / 2 ) return false;
		this.drawn = ms;
		return true;

	}

}

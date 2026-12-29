// Which of the screen's refreshes get a picture: every one, every second, every third, always the same.
//
// A picture that takes 10 ms on a screen of 120 a second is ready now after one refresh and now after two, and what moves
// goes by fits and starts though there are enough pictures. So a rate is chosen that divides the screen's evenly, and
// held; between, nothing is drawn. Where the card cannot keep to it, for another program works on it too, each picture gets one
// refresh more: forty even ones look better than now sixty and now thirty.

/** no picture is held longer than this, milliseconds */
const LONGEST = 51;
/** after how many pictures too late it goes slower, and after how many that would have been in time it goes faster again */
const SLOWER = 45, FASTER = 150;

export class Beat {

	/** how many pictures a second are wanted */
	rate: number;
	/** the player's own choice in its place: a picture on every so many refreshes, and no slower where the card cannot; 0: none */
	every = 0;
	private last = 0;
	private drawn = - 1e9;
	/** the times between the last refreshes, and what the screen's own is by them, milliseconds */
	private readonly times: number[] = [];
	private period = 1000 / 60;
	/** by how many refreshes a picture is held longer than wanted, and what speaks for one more or one fewer */
	private more = 0;
	private late = 0;
	private early = 0;
	/** how long there is for a picture at the rate that is wanted, milliseconds, and how long it is held now */
	wanted = 1000 / 60;
	private each = 1000 / 60;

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
		this.wanted = ( this.every || Math.max( 1, Math.round( 1000 / this.rate / this.period ) ) ) * this.period;
		this.each = this.wanted + ( this.every ? 0 : this.more ) * this.period;
		if ( ms - this.drawn < this.each - this.period / 2 ) return false;
		this.drawn = ms;
		return true;

	}

	/** How long the card took for a picture, milliseconds. */
	hear( time: number ): void {

		if ( time <= 0 ) return;
		this.late = time > this.each * 0.95 ? this.late + 1 : Math.max( 0, this.late - 1 );
		this.early = this.more && time < ( this.each - this.period ) * 0.92 ? this.early + 1 : Math.max( 0, this.early - 4 );
		if ( this.late > SLOWER && this.each + this.period < LONGEST ) this.more ++;
		else if ( this.early > FASTER ) this.more --;
		else return;
		this.late = this.early = 0;

	}

}

// Which of the screen's refreshes get a picture: every one, every second, every third, always the same.
//
// A picture that takes 10 ms on a screen of 120 a second is ready now after one refresh and now after two, and what moves
// goes by fits and starts though there are enough pictures. So a rate is chosen that divides the screen's evenly, and
// held; between, nothing is drawn. Where the card cannot keep to it, for another program works on it too, each picture gets one
// refresh more: forty even ones look better than now sixty and now thirty.
//
// That it cannot is seen by the pictures it has still to do when the next one is due, not by how long it says that one took: it counts in what it waited for the
// script between two passes, the more the slower the page goes, so a page that was slowed by that is never fast again. Nor by a refresh that did not
// come: the browser leaves some out at every rate. Whether there is room for one refresh less only a try can tell. Each that fails is a
// stutter, so the next one comes after twice as many pictures.

/** no picture is held longer than this, milliseconds */
const LONGEST = 51;
/** after so many pictures that had to wait for the card it goes slower, right after a try after so many; and how much of one is forgotten with each that had not to */
const LATE = 6, FAILS = 3, FORGETS = 1 / 30;
/** after so many pictures in time one refresh less is tried, after tries that failed never later than after so many; and after so many a try has held */
const TRIES = 120, SELDOM = 7680, HOLDS = 240;
/** at least so much of the time that the card tells was work: what is too long even so is not tried */
const WORK = 0.55;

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
	/** by how many refreshes a picture is held longer than wanted, and what speaks for one more */
	private more = 0;
	private late = 0;
	private waited = false;
	/** how many pictures there were since that changed, how many there must be until a try, and whether this is one */
	private since = 0;
	private until = TRIES;
	private tries = false;
	/** how long there is for a picture at the rate that is wanted, milliseconds, and how long it is held now */
	wanted = 1000 / 60;
	private each = 1000 / 60;

	constructor( rate: number ) {

		this.rate = rate;

	}

	/** Whether a picture is due with this refresh, and so with each after it until one is drawn; `ms`: its time, as the browser tells it. */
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
		return ms - this.drawn >= this.each - this.period / 2;

	}

	/** The picture that is due has to wait: the card has too many before it still to do. */
	waits(): void { this.waited = true; }

	/** It is drawn, with the refresh at `ms`; `card`: how long the card says that it took for one of the last, milliseconds, 0 where it does not tell. */
	draws( ms: number, card: number ): void {

		this.drawn = ms;
		this.since ++;
		this.late = this.waited ? this.late + 1 : Math.max( 0, this.late - FORGETS );
		this.waited = false;
		if ( this.tries && this.since > HOLDS ) { this.tries = false; this.until = TRIES; }
		if ( this.late >= ( this.tries ? FAILS : LATE ) && this.each + this.period < LONGEST ) {

			if ( this.tries ) this.until = Math.min( SELDOM, this.until * 2 );
			this.goes( 1 );

		} else if ( this.more && this.since > this.until && this.late < 1 && card * WORK < this.each - this.period ) this.goes( - 1 );

	}

	private goes( refreshes: 1 | - 1 ): void {

		this.more += refreshes;
		this.tries = refreshes < 0;
		this.since = this.late = 0;

	}

}

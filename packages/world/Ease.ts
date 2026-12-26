// How finely the world is drawn, by how long the graphics card takes for it.
//
// Where there is time nothing is off by more than a pixel that is drawn, and where a wood fills the picture it may be a little
// more: a leaf that is off by a pixel and a half is seen by nobody, a picture that comes late by everybody. So as little is given
// up as brings the picture home in time, and it is taken back as slowly: first in how far things may be off, by steps too small
// to be seen; then in how many pixels each picture is drawn with, for the many that are gathered to the screen's own fill the
// rest; and only then in how far things may be off again.
// ( Karis, Nanite, 2021, sets the triangles' size by the time there is, and games have long set the picture's so. )

/** of the time between two pictures, how much the card may take, and what is little enough to draw finer again; what is left is for the browser, which puts the page together on the same card */
const MOST = 0.86, LITTLE = 0.8;
/** and so many pictures may be on their way to the screen: with each one more, what one does is seen later */
const WAITING = 3;
/** how far things may be off so that nobody sees it, and at most for time, and for room in the lists of what is drawn, in pixels */
const UNSEEN = 1.5, COARSEST = 2, AT_ALL = 6;
/** of the pixels along each side, what is drawn where time is short */
const SHARES = [ 1, 0.9, 0.8 ];
/** after how many pictures at the end of the one the other is changed, and how far things are off when more pixels are drawn again */
const PATIENCE = 20, SPARE = 1.05;
/** a list this full is made emptier at once, and one this full lets nothing be drawn finer */
const FULL = 0.92, NEARLY = 0.8;
/** how many pictures' times are looked at together: one alone may have waited for another program's */
const TIMES = 9;

export class Ease {

	/** how far what is drawn may lie from the finest, pixels */
	fine: number;
	private readonly finest: number;
	private readonly times: number[] = [];
	private at = 0;
	private short = 0;
	private long = 0;

	constructor( finest: number ) {

		this.fine = this.finest = finest;

	}

	/** of the pixels along each side of a picture, how many are drawn */
	get share(): number {

		return SHARES[ this.at ];

	}

	/** whether nothing more is given up for time */
	get coarsest(): boolean {

		return this.at === SHARES.length - 1 && this.fine >= COARSEST;

	}

	/** Another picture has been told of: how long the card took, how long there was, milliseconds, how full its lists were, and how many pictures the card has still before it. */
	hear( time: number, there: number, full: number, waiting: number ): void {

		if ( full > FULL ) { this.fine = Math.min( AT_ALL, this.fine * Math.min( 1.3, Math.sqrt( full / NEARLY ) ) ); return; }
		if ( time <= 0 ) return;
		this.times.push( time / there );
		if ( this.times.length > TIMES ) this.times.shift();
		const share = [ ...this.times ].sort( ( a, b ) => a - b )[ Math.floor( this.times.length * 0.6 ) ] + 0.05 * Math.max( 0, waiting - WAITING ), last = this.at === SHARES.length - 1, most = last ? COARSEST : UNSEEN;
		if ( share > MOST && this.fine < most ) this.fine = Math.min( most, this.fine * ( 1 + Math.min( 0.03, 0.12 * ( share - MOST ) ) ) );
		else if ( share < LITTLE && full < NEARLY ) this.fine = Math.max( this.finest, this.fine * ( 1 - Math.min( 0.01, 0.002 + 0.05 * ( LITTLE - share ) ) ) );
		this.short = share > MOST && ! last && this.fine >= UNSEEN ? this.short + 1 : 0;
		this.long = share < LITTLE && this.at > 0 && this.fine <= this.finest * SPARE ? this.long + 1 : 0;
		if ( this.short > PATIENCE ) this.at ++;
		else if ( this.long > PATIENCE ) this.at --;
		else return;
		this.short = this.long = this.times.length = 0;

	}

}

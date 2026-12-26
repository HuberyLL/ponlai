// How finely things are drawn, by how long the graphics card takes for them.
//
// Where there is time nothing is off by more than a pixel that is drawn, and where a wood fills the picture it may be a little
// more: a leaf that is off by a pixel and a half is seen by nobody, a picture that comes late by everybody. So as little is given
// up as brings the picture home in time, by steps too small to be seen, and it is taken back as slowly.
// ( Karis, Nanite, 2021, sets the triangles' size by the time there is in the same way. )

/** of the time between two pictures, how much the card may take, and what is little enough to draw finer again; what is left is for the browser, which puts the page together on the same card */
const MOST = 0.88, LITTLE = 0.8;
/** the most that is given up for time, and for room in the lists of what is drawn, in pixels */
const COARSEST = 2, AT_ALL = 6;
/** a list this full is made emptier at once, and one this full lets nothing be drawn finer */
const FULL = 0.92, NEARLY = 0.8;
/** how many pictures' times are looked at together: one alone may have waited for another program's */
const TIMES = 9;

export class Ease {

	/** how far what is drawn may lie from the finest, pixels */
	fine: number;
	private readonly finest: number;
	/** whether no more is given up for time */
	get coarsest(): boolean {

		return this.fine >= COARSEST;

	}

	private readonly times: number[] = [];

	constructor( finest: number ) {

		this.fine = this.finest = finest;

	}

	/** Another picture has been told of: how long the card took, how long there was, milliseconds, and how full its lists were. */
	hear( time: number, there: number, full: number ): void {

		if ( full > FULL ) { this.fine = Math.min( AT_ALL, this.fine * Math.min( 1.3, Math.sqrt( full / NEARLY ) ) ); return; }
		if ( time <= 0 ) return;
		this.times.push( time / there );
		if ( this.times.length > TIMES ) this.times.shift();
		const share = [ ...this.times ].sort( ( a, b ) => a - b )[ Math.floor( this.times.length * 0.6 ) ];
		if ( share > MOST ) { if ( this.fine < COARSEST ) this.fine = Math.min( COARSEST, this.fine * ( 1 + Math.min( 0.03, 0.12 * ( share - MOST ) ) ) ); }
		else if ( share < LITTLE && full < NEARLY ) this.fine = Math.max( this.finest, this.fine * ( 1 - Math.min( 0.01, 0.002 + 0.05 * ( LITTLE - share ) ) ) );

	}

}

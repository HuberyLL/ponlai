// The music. A piece is a few layers of one length that are played together, each heard only from so much excitement on: the same music grows as a
// fight does, and no one hears it change hands. Another piece begins with a bar of the one that plays, and that one goes under it.
//
// Which piece a time asks for, and when there is none, is the game's to say. Silence is the usual state of an open world.
import type { Hearing, Sounding } from './Hearing.ts';

export interface Tune {
	/** its layers: a sound of the list each, and from how much excitement on it is heard, 0 to 1 */
	layers: readonly { sound: string; from: number }[];
	/** how long a bar is, seconds: others come in with one */
	bar: number;
	/** how long it is, where it is played once and is over, seconds */
	long?: number;
	/** how long it takes to go under, seconds */
	leaves: number;
}

/** over how much excitement a layer comes in, and how softly one is played that is not heard yet, decibels */
const OVER = 0.15, UNDER = - 90;
/** how soon the first one comes: the speakers have to have it ready, seconds */
const SOON = 0.15;
/** how fast excitement is followed, seconds: music does not start */
const FOLLOWS = 1.2;

export class Score {

	/** the piece that plays, by its name */
	plays: string | null = null;
	private stir = 0;
	private from = 0;
	private layers: Sounding[] = [];
	private last = 0;

	private readonly hearing: Hearing;
	private readonly pieces: Readonly<Record<string, Tune>>;

	constructor( hearing: Hearing, pieces: Readonly<Record<string, Tune>> ) {

		this.hearing = hearing;
		this.pieces = pieces;

	}

	/** One step on, with the piece that the time asks for and how exciting it is, 0 to 1. What is played once stays over when it is over, until another one or none has been asked for. */
	step( wants: string | null, stir = 0 ): void {

		const { hearing, pieces } = this, { now } = hearing, step = now - this.last;
		this.last = now;
		this.stir += ( stir - this.stir ) * ( 1 - Math.exp( - Math.max( 0, step ) / FOLLOWS ) );
		if ( wants !== this.plays ) {

			const old = this.plays === null ? null : pieces[ this.plays ], over = old?.long !== undefined && now > this.from + old.long, next = ! old || over || now < this.from ? now + SOON : this.from + Math.ceil( ( now + SOON - this.from ) / old.bar ) * old.bar;
			for ( const one of this.layers ) one.stop( old!.leaves, next );
			this.plays = wants;
			this.from = next;
			this.stir = stir;
			this.layers = wants === null ? [] : pieces[ wants ].layers.map( ( { sound } ) => hearing.begin( sound, null, { from: next } ) );

		}
		if ( this.plays !== null ) pieces[ this.plays ].layers.forEach( ( { from }, k ) => { const much = Math.min( 1, Math.max( 0, ( this.stir - from ) / OVER + ( from === 0 ? 1 : 0 ) ) ); this.layers[ k ].lift = much > 0 ? 20 * Math.log10( much ) : UNDER; } );

	}

	/** Whether what was asked for is over. */
	get over(): boolean { const long = this.plays === null ? 0 : this.pieces[ this.plays ].long; return long !== undefined && this.hearing.now > this.from + long; }

}

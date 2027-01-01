import type { Command, Move, Spell } from './Command.ts';

// What was asked for and has not begun yet.
//
// Whoever plays asks for the next thing before the last one is over: a thumb is early by a tenth of a second or two, and what it asked for is not to be lost. So the last thing that was asked for is
// kept for a moment, and begins as soon as the body lets it. Only the last: who cuts and then sees that he has to get away gets away.

/** how long that is kept: a thing to do, and a way out, which is of no use any more when it comes late (s) */
const WAITS = 0.45, WAITS_OUT = 0.25;

export class Asked {

	move: Move | null = null;
	spell: Spell | null = null;
	/** a way out: to the right and ahead, as he looked when it was asked for (one long, or nothing: back) */
	slip: { readonly x: number; readonly z: number } | null = null;
	private left = 0;

	/** whether anything is waiting to begin */
	get waits(): boolean { return this.move !== null || this.spell !== null || this.slip !== null; }

	/** One step of what is asked now. `slips`: a way out is a matter of his feet; `keeps`: what waits is sure to begin, and is kept for that. */
	step( dt: number, { move, spell, dodge, go }: Command, slips: boolean, keeps: boolean ): void {

		if ( ! keeps ) this.left -= dt;
		if ( this.left <= 0 ) this.done();
		if ( dodge && slips ) {

			const long = Math.hypot( go.x, go.z );
			this.asks( WAITS_OUT ).slip = long ? { x: go.x / long, z: go.z / long } : { x: 0, z: 0 };

		} else if ( move ) this.asks( WAITS ).move = move;
		else if ( spell ) this.asks( WAITS ).spell = spell;

	}

	/** It has begun, or is of no use any more. */
	done(): void { this.move = this.spell = this.slip = null; }

	private asks( seconds: number ): this {

		this.done();
		this.left = seconds;
		return this;

	}

}

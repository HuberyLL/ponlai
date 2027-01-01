// Work that goes by the scene's seconds and not by its pictures. All of it is done once in a round; how much of a round one picture does goes
// by how long after the last one it comes, so that a picture has the less to do the faster they follow one another, and what is seen
// is as new as ever. A picture that comes as late as a round takes, or later, does all of it.

/** Rounds in a second of the scene. What takes many of them is told in seconds, times this. */
export const ROUNDS = 6;

/** How much of a round goes by in so many seconds; all of one where time stands still, for then a picture is only made better. */
export const roundsIn = ( seconds: number ): number => seconds > 0 ? Math.min( seconds * ROUNDS, 1 ) : 1;

export class Rota {

	/** which round this is, from 1 on */
	count = 0;
	/** how much of it is done, 0 to 1 */
	private at = 0;

	/** On by a share of a round, 1 at most. Tells of a piece of work, by its place in the round, 0 to 1, whether it falls to this picture. */
	next( share: number ): ( place: number ) => boolean {

		const from = share < 1 ? this.at : 0, to = from + Math.min( share, 1 ), due = ( place: number ): boolean => ( place >= from && place < to ) || place < to - 1;
		if ( due( 0 ) ) this.count ++;
		this.at = to >= 1 ? to - 1 : to;
		return due;

	}

}

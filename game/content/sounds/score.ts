// The game's music, and when there is any. An open world is silent most of the time, so that its wind and its water are heard: a piece is played when
// something has come about, one arrives, the day breaks or ends, and then for a good while none. A fight has music for as long as it lasts.
import type { Tune } from '../../../packages/sound/index.ts';

const BAR = 2.4;
export const PIECES = {
	calm: { layers: [ { sound: 'calmLow', from: 0 }, { sound: 'calmHigh', from: 0 } ], bar: 4, long: 48, leaves: 5 },
	fight: { layers: [ { sound: 'fightLow', from: 0 }, { sound: 'fightHigh', from: 0.35 }, { sound: 'fightMost', from: 0.7 } ], bar: BAR, leaves: 2.5 },
} as const satisfies Readonly<Record<string, Tune>>;
export type PieceName = keyof typeof PIECES;

/** the hours at which one is played, and for how long after one there is none, seconds; how long after one has arrived the first comes */
const HOURS = [ 5.6, 18.4 ], RESTS = 210, ARRIVES = 12;
/** it rains so hard that the storm is what is heard, 0 to 1 */
const STORMS = 0.3;

export class Occasions {

	private from = - Infinity;
	private until = - Infinity;
	private hour: number | null = null;
	private arrived: number | null = null;

	/** Which piece the time asks for, and null: none. `now`: a second that goes on as the player's does; `hard`: how hard it rains. */
	asks( now: number, { hour, hard, fights }: { hour: number; hard: number; fights: boolean } ): PieceName | null {

		const last = this.hour ?? hour, crossed = HOURS.some( ( h ) => last < h && hour >= h && hour - last < 2 );
		this.hour = hour;
		this.arrived ??= now;
		// ( after a fight the quiet is what is heard )
		if ( fights ) { this.until = now; return 'fight'; }
		if ( hard < STORMS && ( ( crossed && now > this.until + RESTS ) || ( this.from === - Infinity && now > this.arrived + ARRIVES ) ) ) { this.from = now; this.until = now + PIECES.calm.long; }
		return now < this.until ? 'calm' : null;

	}

}

// A sky told by numbers alone, so that a worker can make the very same one.
import type { Library } from '../clouds/Roster.ts';
import { sunAt } from './Day.ts';
import { Skies, type SkyName, type Turn } from './Weathers.ts';

export interface Told {
	seed: number;
	/** the clouds' own seconds: which one the scene's first second is, and how many go by in one of the scene's */
	own: number;
	pace: number;
	/** the hour at the scene's first second, and how many go by in one */
	hour: number;
	hours: number;
	/** the weathers, each from which of the scene's seconds on, the first since ever; a change takes so many */
	weathers: readonly ( readonly [ number, SkyName ] )[];
	takes: number;
	/** m/s of the clouds' own time: the wind, and how fast a new weather comes over the sea with it */
	wind: readonly [ number, number ];
	comes: number;
}

/** The weather over the island in one of the clouds' own seconds, past or to come. */
export function turnBy( { own, pace, weathers, takes }: Told, t: number ): Turn {

	const s = ( t - own ) / pace, k = Math.max( weathers.filter( ( [ from ] ) => from <= s ).length - 1, 0 ), [ from, to ] = weathers[ k ], f = Math.min( Math.max( ( s - from ) / takes, 0 ), 1 );
	return k === 0 ? { from: to, to, progress: 1 } : { from: weathers[ k - 1 ][ 1 ], to, progress: f * f * ( 3 - 2 * f ) };

}

export function skiesBy( told: Told, library: Library ): Skies {

	const { seed, own, pace, hour, hours, wind, comes } = told;
	return new Skies( { library, seed, turn: ( t ) => turnBy( told, t ), sun: ( t ) => sunAt( hour + ( t - own ) / pace * hours ).up, wind, comes, ahead: 0.5 } );

}

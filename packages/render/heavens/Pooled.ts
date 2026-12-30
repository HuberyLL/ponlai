// How much mist lies in the hollows of the land, by the sky alone: its weather, the hour, the rain that has fallen, and what a day has of its own.
//
// It comes down in the night, is at its fullest when the sun comes up, sinks and tears as that climbs, and rises again toward the
// evening; after rain the land steams. Of two days with the same weather one is fuller than the other. All of it goes on evenly, so the
// sea of clouds is always on its way from one state to another, and any second can be asked for by itself.
//
// And where the land is dry, how much of its dust the wind has raised: there a storm that rains elsewhere is one of sand.
import { hash } from '../clouds/Roster.ts';
import { along, step } from './Hours.ts';
import { rainsBy, turnBy, type Told } from './Told.ts';
import { SKIES, skyBetween } from './Weathers.ts';

/** `much`: how much of the hollows it fills, 0 to 1; `bands`: how much of it hangs at the sides of mountains, 0 to 1; `thick`: how thick it is, 1 as on a fair day. */
export interface Pooled { much: number; bands: number; thick: number }

/** by the hour, how much of what a weather has at the most is there */
const HOURS = [ [ 0, 0.86 ], [ 4, 0.95 ], [ 6, 1 ], [ 8, 0.95 ], [ 11, 0.72 ], [ 14, 0.6 ], [ 16.5, 0.74 ], [ 18.5, 0.9 ], [ 21, 0.84 ], [ 24, 0.86 ] ] as const;
/** how many hours it takes until a day is another one, and how much more or less it can have */
const TURNS = 7, OWN = 0.17;
/** what land that is still wet adds once the rain is over */
const STEAMS = 0.25;

/** `sooner`: by how many seconds a new weather is over the eye before it is in the middle of the world ( Told.ts `soonerAt` ). */
export function pooledBy( told: Told, s: number, sooner = 0 ): Pooled {

	const { from, to, progress } = turnBy( told, told.own + ( s + sooner ) * told.pace ), kind = skyBetween( SKIES[ from ], SKIES[ to ], progress ), hours = told.hour + s * told.hours, k = Math.floor( hours / TURNS ), f = step( 0, 1, hours / TURNS - k );
	const own = ( n: number ): number => hash( n, told.seed, 9300 )[ 0 ] * 2 - 1, day = own( k ) * ( 1 - f ) + own( k + 1 ) * f, { wet } = rainsBy( told, s + sooner ), steams = STEAMS * wet * ( 1 - Math.min( kind.drops, 1 ) );
	const much = Math.min( Math.max( kind.pools * along( HOURS, ( hours % 24 + 24 ) % 24 ) + OWN * day + steams, 0 ), 1 );
	return { much, bands: Math.min( kind.bands + steams, 1 ), thick: 1 + 0.4 * Math.min( kind.drops, 1 ) };

}

/** how many hours it takes until a quiet day's dust is another; how much that differs; and what a storm raises */
const SETTLES = 3, DIFFERS = 0.3, RAISES = 2.6;
/** How much dust hangs over dry land, 1 as on a quiet day. */
export function raisedBy( told: Told, s: number, sooner = 0 ): number {

	const { from, to, progress } = turnBy( told, told.own + ( s + sooner ) * told.pace ), { drops, rags } = skyBetween( SKIES[ from ], SKIES[ to ], progress ), hours = ( told.hour + s * told.hours ) / SETTLES, k = Math.floor( hours ), f = step( 0, 1, hours - k );
	const own = ( n: number ): number => hash( n, told.seed, 9400 )[ 0 ] * 2 - 1;
	return 1 + DIFFERS * ( own( k ) * ( 1 - f ) + own( k + 1 ) * f ) + RAISES * Math.min( 0.6 * Math.min( drops, 1 ) + 0.5 * rags, 1 );

}

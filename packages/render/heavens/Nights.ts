// The coloured light of a night, by the seed and the scene's clock alone: most nights have none, and it is another one each time.
import { hash } from '../clouds/Roster.ts';
import type { CurtainLook } from './Curtains.ts';
import { step } from './Hours.ts';

const DAY = 1440;
/** The share of the nights that have some; how strong it is then. */
const OFTEN = 0.35, STRONG = [ 0.2, 0.55 ] as const;
/** The share of those in which it hangs in bands; in the others it has gathered into one wide mass. */
const BANDS = 0.6;

/** `t`: s of the scene's clock since the first midnight; `least`: how strong it is at least, at every hour of every night. */
export function curtainsAt( seed: number, t: number, least = 0 ): Partial<CurtainLook> | null {

	const night = Math.floor( t / DAY - 0.5 ), [ often, begins, ends ] = hash( night, seed, 9200 ), [ strong, turned, kind ] = hash( night, seed, 9201 ), [ own, thin, tall ] = hash( night, seed, 9202 );
	// hours after noon
	const hour = ( t / DAY - night - 0.5 ) * 24, from = 7.5 + 2.5 * begins, to = from + 3 + 5 * ends, strength = Math.max( often > OFTEN ? 0 : ( STRONG[ 0 ] + ( STRONG[ 1 ] - STRONG[ 0 ] ) * strong ) * step( from, from + 0.8, hour ) * ( 1 - step( to - 0.8, to, hour ) ), least );
	if ( strength <= 0 ) return null;
	const shared = { time: t, seed: 1 + Math.floor( own * 997 ), heading: - 26 + 50 * ( turned - 0.5 ) };
	if ( kind < BANDS ) return { ...shared, strength, thin: 5 + 4 * thin, tall: 50 + 20 * tall, many: 3, apart: 120, threads: 0.28, fold: [ 150, 50, 9, 2 ], gaps: 0, loose: [ 0.03, 300, 1.5, 0 ] };
	return { ...shared, strength: 0.4 * strength, across: 2600, first: 430, apart: 210, many: 4, mass: [ - 80 + 300 * ( thin - 0.5 ), 640, 180, 20 ], thin: 12, tall: 60, threads: 0.25, fold: [ 150, 40, 6, 1.2 ], loose: [ 0.02, 340, 1.3, 1.2 ] };

}

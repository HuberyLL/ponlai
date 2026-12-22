import { PEAK, attributeNow } from './attributes.ts';
import type { StateDef } from './registry.ts';
import { SECONDS_PER_GAME_DAY } from './types.ts';
import type { Villager } from './types.ts';

// An islander's health: lost only to the states that harm it, slowly regained otherwise; at 0, death.
//
// Constitution (as it is now, with age) acts on nothing else: a hardy body loses health more slowly
// and gets it back sooner; it changes neither the top nor how fast the needs fall. Values are first
// values.

export const HEALTH_MAX = 100;
/** health regained a game day while nothing harms, at an ordinary constitution */
export const RECOVERY_PER_DAY = 10;
/** the cause of a death of old age (life.ts), which health has no part in */
export const OLD_AGE = 'old-age';

/** Below 1 for a hardy body. */
export function harmFactor( constitution: number ): number {

	return 1 - ( constitution - PEAK ) / 100;

}

/** Above 1 for a hardy body. */
export function recoveryFactor( constitution: number ): number {

	return 1 + ( constitution - PEAK ) / 100;

}

/** One game second of a body's health, in the states it is in. Returns the cause of death when that took
 * the last of it, else null: the harm that was largest that tick, the first registered among
 * equals. */
export function stepHealth( v: Villager, active: readonly StateDef[], tick: number ): string | null {

	let harm = 0, worst = 0, cause: string | null = null;
	for ( const s of active ) {

		if ( ! s.harm || ! s.harm.while( v ) ) continue;
		harm += s.harm.perDay;
		if ( s.harm.perDay > worst ) {

			worst = s.harm.perDay;
			cause = s.harm.cause;

		}

	}
	const constitution = attributeNow( v, 'constitution', tick );
	if ( harm === 0 ) {

		const perDay = v.health < HEALTH_MAX ? RECOVERY_PER_DAY * recoveryFactor( constitution ) : 0;
		v.health = Math.min( HEALTH_MAX, v.health + perDay / SECONDS_PER_GAME_DAY );
		return null;

	}
	v.health = Math.max( 0, v.health - harm * harmFactor( constitution ) / SECONDS_PER_GAME_DAY );
	return v.health === 0 ? cause : null;

}

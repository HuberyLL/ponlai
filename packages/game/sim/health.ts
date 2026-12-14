import { PEAK, attributeNow } from './attributes.ts';
import type { StateDef } from './registry.ts';
import { SECONDS_PER_GAME_DAY } from './types.ts';
import type { Villager } from './types.ts';

// An islander's health: lost only to the states that harm it, slowly regained otherwise; at 0, death.
//
// An islander's health (docs/design/game-design.md, The islanders), 0..HEALTH_MAX, like hit
// points: it never falls by itself. Each state the islander is in that harms (registry.ts StateDef
// `harm`, while its own condition holds: hunger at an empty stomach, cold below a body temperature)
// takes its rate a day; with nothing harming it, it comes back RECOVERY_PER_DAY a day, up to the
// top. Constitution (as it is now, with age: attributes.ts) is all it acts on: harm is scaled by
// 1 − ( constitution − PEAK ) / 100 and recovery by 1 + ( constitution − PEAK ) / 100, so a hardy body
// loses health more slowly and gets it back sooner, and a frail one the other way round; it changes
// neither the top nor how fast the needs fall.
//
// Health at 0 is death (Sim.ts), and its cause is the harm that took the last of it: the harm
// that was largest that tick, the first registered among equals. Death of old age (life.ts) stays
// apart, with its own cause, OLD_AGE. The health is a key of the body (body.ts): a new body and a
// body loaded from a save without it are at the top. Values are first values, each written once.

export const HEALTH_MAX = 100;
/** health regained a game day while nothing harms (at an ordinary constitution) */
export const RECOVERY_PER_DAY = 10;
/** the cause of a death of old age (life.ts) */
export const OLD_AGE = 'old-age';

/** Harm's factor at a constitution: below 1 for a hardy body. */
export function harmFactor( constitution: number ): number {

	return 1 - ( constitution - PEAK ) / 100;

}

/** Recovery's factor at a constitution: above 1 for a hardy body. */
export function recoveryFactor( constitution: number ): number {

	return 1 + ( constitution - PEAK ) / 100;

}

/** One game second of a body's health, in the states it is in: how fast it changed (health a game
 * day: below 0 harmed, above 0 recovering), and the cause of death when that took the last of it. */
export function stepHealth( v: Villager, active: readonly StateDef[], tick: number ): { perDay: number; cause: string | null } {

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
		return { perDay, cause: null };

	}
	const perDay = - harm * harmFactor( constitution );
	v.health = Math.max( 0, v.health + perDay / SECONDS_PER_GAME_DAY );
	return { perDay, cause: v.health === 0 ? cause : null };

}

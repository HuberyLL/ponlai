import { allWork } from '../abilities.ts';
import { bagOf, bring, fits } from '../items.ts';
import { CRITICAL_NEED, raiseNeeds } from '../needs.ts';
import { register } from '../registry.ts';

// Food: hunger (the need `satiety`), the fish that answers it, and fishing at the shore (shore.ts).
//
// - satiety: falls SATIETY_PER_DAY a game day from its start of 80 (fed, not full), SATIETY_COLD
//   faster for each degree of air below the comfort band (keeping warm: warmth.ts). It falls on
//   every world (not `fromLand`: every island has a shore, and the shore's fish answers it).
// - hungry, a state (states.ts): at or below the critical line (needs.ts CRITICAL_NEED) the
//   islander works at HUNGRY_WORK and walks at HUNGRY_WALK; at 0 it loses STARVING_HARM of health a
//   day (health.ts), recorded as starvation if that kills it.
// - fish: weighs FISH_WEIGHT (a reef fish caught from the shore); `eat` raises satiety by
//   FISH_SATIETY (its `answers`).
// - `fish` at the shore takes FISH_SECONDS of an ordinary adult's fine work (fishing leans on
//   dexterity: its time is FISH_SECONDS over the islander's ability, abilities.ts, as it begins)
//   and brings a fish by chance (the seeded generator, at its end); a bag a fish would carry past
//   the load limit (items.ts) refuses it, and one that came to it meanwhile ends it failed.
//
// The rates come from the game's day, so a day of play has a person's rhythm: someone eats about
// every 12 hours. Satiety falls 72 a day (3 an hour) and a fish gives 36: one every 12 game hours,
// two a day. It runs from full to empty in a day and a third, so a missed meal shows in the numbers
// within hours but nothing is lost to one mistake. A fish comes for about an hour of fishing (half
// the tries of 20 minutes catch) against the two an islander eats a day, so the shore keeps one
// islander and leaves a little to store.

export const SATIETY_PER_DAY = 72;
/** a fish's weight (kg) */
export const FISH_WEIGHT = 1;
/** satiety a fish gives: about one every 12 game hours */
export const FISH_SATIETY = 36;
export const FISH_SECONDS = 20 * 60;
export const FISH_CHANCE = 0.5;
const FISH = { satiety: FISH_SATIETY } as const;
/** what hunger leaves of work and of walking (first values) */
export const HUNGRY_WORK = 0.8, HUNGRY_WALK = 0.9;
/** how much faster satiety falls for each degree of air below the comfort band: keeping warm
 * (warmth.ts; first value) */
export const SATIETY_COLD = 0.03;
/** health lost a game day on an empty stomach (first value) */
export const STARVING_HARM = 20;

register( {
	needs: [ { id: 'satiety', start: 80, perDay: SATIETY_PER_DAY, coldCost: SATIETY_COLD } ],
	states: [ { id: 'hungry', holds: ( v ) => v.needs.satiety <= CRITICAL_NEED, effects: { walk: HUNGRY_WALK, ...allWork( HUNGRY_WORK ) },
		harm: { while: ( v ) => v.needs.satiety <= 0, perDay: STARVING_HARM, cause: 'starvation' } } ],
	items: [ { id: 'fish', weight: FISH_WEIGHT, answers: FISH, uses: { eat: ( body ) => {

		raiseNeeds( body.needs, FISH );
		return { ok: true, value: 'ate a fish' };

	} } } ],
	options: [ { id: 'fish', at: 'shore', make: () => ( {
		open: () => true,
		start: ( sim, body ) => fits( bagOf( sim, body ), 'fish', 1 ) ? { ok: true, seconds: Math.ceil( FISH_SECONDS / sim.ability( body, 'dexterity' ) ) } : { ok: false, reason: 'cannot carry another fish' },
		finish: ( sim, body ) => {

			if ( sim.random() >= FISH_CHANCE ) return { ok: true, value: 'caught nothing' };
			const bag = bagOf( sim, body );
			if ( ! fits( bag, 'fish', 1 ) ) return { ok: false, reason: 'cannot carry another fish' };
			bring( sim, bag, 'fish' );
			return { ok: true, value: 'caught a fish' };

		},
	} ) } ],
} );

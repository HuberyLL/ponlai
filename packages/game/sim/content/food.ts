import { allWork } from '../abilities.ts';
import { CRITICAL_NEED } from '../needs.ts';
import { register } from '../registry.ts';

// Food: hunger (the need `satiety`) and what it does to an islander.
//
// - satiety: falls SATIETY_PER_DAY a game day from its start of 80 (fed, not full), SATIETY_COLD
//   faster for each degree of air below the comfort band (keeping warm: warmth.ts). Only the land
//   gives food (`fromLand`): today its coconuts (water.ts), so on a world where nothing the
//   islanders can walk to gives one (a saved island with no palm), the need holds where it is and
//   harms nobody (needs.ts `answeredNeeds`).
// - hungry, a state (states.ts): at or below the critical line (needs.ts CRITICAL_NEED) the
//   islander works at HUNGRY_WORK and walks at HUNGRY_WALK; at 0 it loses STARVING_HARM of health a
//   day (health.ts), recorded as starvation if that kills it.
//
// The rate comes from the game's day, so a day of play has a person's rhythm: satiety falls 72 a
// day (3 an hour), from full to empty in a day and a third, so a missed meal shows in the numbers
// within hours but nothing is lost to one mistake. Three coconuts a day answer it (water.ts).

export const SATIETY_PER_DAY = 72;
/** what hunger leaves of work and of walking (first values) */
export const HUNGRY_WORK = 0.8, HUNGRY_WALK = 0.9;
/** how much faster satiety falls for each degree of air below the comfort band: keeping warm
 * (warmth.ts; first value) */
export const SATIETY_COLD = 0.03;
/** health lost a game day on an empty stomach (first value) */
export const STARVING_HARM = 20;

register( {
	needs: [ { id: 'satiety', start: 80, perDay: SATIETY_PER_DAY, felt: { fine: 70, slight: 45, strong: CRITICAL_NEED, very: 5 }, coldCost: SATIETY_COLD, fromLand: true } ],
	states: [ { id: 'hungry', holds: ( v ) => v.needs.satiety <= CRITICAL_NEED, effects: { walk: HUNGRY_WALK, ...allWork( HUNGRY_WORK ) },
		harm: { while: ( v ) => v.needs.satiety <= 0, perDay: STARVING_HARM, cause: 'starvation' } } ],
} );

import { allWork } from '../abilities.ts';
import { CRITICAL_NEED } from '../needs.ts';
import { register } from '../registry.ts';

// Food: hunger (the need `satiety`) and what it does to an islander.
//
// Only the land gives food (`fromLand`: needs.ts `answeredNeeds`), today its coconuts (water.ts).
// The rate comes from the game's day, so a day of play has a person's rhythm: satiety falls 3 an
// hour, from full to empty in a day and a third, so a missed meal shows in the numbers within hours
// but nothing is lost to one mistake. Three coconuts a day answer it.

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

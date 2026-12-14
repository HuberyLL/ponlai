import { allWork } from '../abilities.ts';
import { CRITICAL_NEED } from '../needs.ts';
import { register } from '../registry.ts';

// Water: the hydration need, held still until the island has a water source of its own.
//
// Water: thirst (the need `hydration`), with its whole chain as hunger's (food.ts): thirsty, a state
// (states.ts), at or below the critical line (needs.ts CRITICAL_NEED), the islander working at
// THIRSTY_WORK and walking at THIRSTY_WALK; at 0 it loses PARCHED_HARM of health a day (health.ts),
// recorded as dehydration if that kills it. It falls HYDRATION_HEAT faster for each degree of air
// above the comfort band (keeping cool: warmth.ts). The need holds where it starts (HYDRATION_PER_DAY is 0)
// and nothing raises it, because the island has no water source of its own yet; the interface
// still shows it. With a source it falls 96 a day (4 an hour, a drink of 32 every 8 game hours),
// faster than hunger, as for a person: then a drink is an item with a use and the source an option
// at a place, registered here beside the need. That day changes one number here.

/** 0: thirst is off (see the header); 96 with a water source */
export const HYDRATION_PER_DAY = 0;
/** what thirst leaves of work and of walking (first values) */
export const THIRSTY_WORK = 0.8, THIRSTY_WALK = 0.9;
/** how much faster hydration falls for each degree of air above the comfort band: keeping cool
 * (warmth.ts; first value). With HYDRATION_PER_DAY at 0 it has no effect yet. */
export const HYDRATION_HEAT = 0.05;
/** health lost a game day with no water in the body (first value) */
export const PARCHED_HARM = 50;

register( {
	needs: [ { id: 'hydration', start: 80, perDay: HYDRATION_PER_DAY, heatCost: HYDRATION_HEAT } ],
	states: [ { id: 'thirsty', holds: ( v ) => v.needs.hydration <= CRITICAL_NEED, effects: { walk: THIRSTY_WALK, ...allWork( THIRSTY_WORK ) },
		harm: { while: ( v ) => v.needs.hydration <= 0, perDay: PARCHED_HARM, cause: 'dehydration' } } ],
} );

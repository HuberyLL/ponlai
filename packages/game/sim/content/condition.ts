import { allWork } from '../abilities.ts';
import { register } from '../registry.ts';

// The body's own condition: cold and hot from its temperature, and ill from low health.
//
// The states that read the body's own condition rather than a need (states.ts), the cold and the
// heat mirrored:
//
// - cold, below COLD_BELOW of body temperature (warmth.ts): work at COLD_WORK, fine work
//   (dexterity's) at COLD_FINE; below FREEZING_BELOW it loses EXPOSURE_HARM of health a day
//   (health.ts), recorded as cold if that kills it.
// - hot, above HOT_ABOVE: work at HOT_WORK, walking at HOT_WALK; above HEATSTROKE_ABOVE it loses
//   EXPOSURE_HARM a day, recorded as heat.
// - ill, while health is below ILL_BELOW: every ability at ILL_ABILITY. It harms nothing itself: it
//   is how low health shows in what an islander can do.
//
// The lines are a person's (°C): mild hypothermia below 35, heat exhaustion above 39, a body past
// 32 or 40 in danger. Values are first values.

/** body temperature (°C) below which one is cold, and below which the cold harms */
export const COLD_BELOW = 35, FREEZING_BELOW = 32;
/** body temperature (°C) above which one is hot, and above which the heat harms */
export const HOT_ABOVE = 39, HEATSTROKE_ABOVE = 40;
/** what the cold leaves of work, and of fine work */
export const COLD_WORK = 0.8, COLD_FINE = 0.7;
/** what the heat leaves of work and of walking */
export const HOT_WORK = 0.8, HOT_WALK = 0.9;
/** health lost a game day past the harmful line, cold or hot */
export const EXPOSURE_HARM = 50;
/** health below this is ill */
export const ILL_BELOW = 50;
/** what being ill leaves of every ability */
export const ILL_ABILITY = 0.7;

register( { states: [
	{ id: 'cold', holds: ( v ) => v.temperature < COLD_BELOW, effects: { ...allWork( COLD_WORK ), dexterity: COLD_FINE },
		harm: { while: ( v ) => v.temperature < FREEZING_BELOW, perDay: EXPOSURE_HARM, cause: 'cold' } },
	{ id: 'hot', holds: ( v ) => v.temperature > HOT_ABOVE, effects: { walk: HOT_WALK, ...allWork( HOT_WORK ) },
		harm: { while: ( v ) => v.temperature > HEATSTROKE_ABOVE, perDay: EXPOSURE_HARM, cause: 'heat' } },
	{ id: 'ill', holds: ( v ) => v.health < ILL_BELOW, effects: { walk: ILL_ABILITY, ...allWork( ILL_ABILITY ) } },
] } );

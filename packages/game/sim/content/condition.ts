import { allWork } from '../abilities.ts';
import { register } from '../registry.ts';

// The body's own condition: chilled, cold, heated and hot from its temperature, and ill from low health.
//
// The states that read the body's own condition rather than a need (states.ts), the cold and the
// heat mirrored:
//
// - chilled, below CHILLED_BELOW of body temperature (warmth.ts): work at MILD_WORK, and sleep gives
//   back CHILLED_REST of what it would (abilities.ts `rest`: content/sleep.ts). A body settles there
//   a degree or more of air below the bearable range (warmth.ts `balanceOf`): it is the discomfort
//   of a little cold, which slows and never harms, and a night of it leaves one less rested.
// - heated, above HEATED_ABOVE: work at MILD_WORK, the same a degree or more above the range.
// - cold, below COLD_BELOW of body temperature (warmth.ts): work at COLD_WORK, fine work
//   (dexterity's) at COLD_FINE, sleep at COLD_REST; below FREEZING_BELOW it loses EXPOSURE_HARM of health a day
//   (health.ts), recorded as cold if that kills it.
// - hot, above HOT_ABOVE: work at HOT_WORK, walking at HOT_WALK; above HEATSTROKE_ABOVE it loses
//   EXPOSURE_HARM a day, recorded as heat.
// - ill, while health is below ILL_BELOW: every ability at ILL_ABILITY. It harms nothing itself: it
//   is how low health shows in what an islander can do.
//
// The lines are a person's (°C): mild hypothermia below 35, heat exhaustion above 39, a body past
// 32 or 40 in danger; chilled and heated a third of a degree off normal, where a body first feels it.
// A chilled or heated body is in that state alone, a cold or hot one in the colder or hotter state
// alone. Values are first values.

/** body temperature (°C) below which one is chilled, and above which one is heated */
export const CHILLED_BELOW = 36.7, HEATED_ABOVE = 37.3;
/** what being chilled or heated leaves of work */
export const MILD_WORK = 0.9;
/** what being chilled and being cold leave of what sleep gives back */
export const CHILLED_REST = 0.75, COLD_REST = 0.5;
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
	{ id: 'chilled', holds: ( v ) => v.temperature < CHILLED_BELOW && v.temperature >= COLD_BELOW, effects: { rest: CHILLED_REST, ...allWork( MILD_WORK ) } },
	{ id: 'heated', holds: ( v ) => v.temperature > HEATED_ABOVE && v.temperature <= HOT_ABOVE, effects: allWork( MILD_WORK ) },
	{ id: 'cold', holds: ( v ) => v.temperature < COLD_BELOW, effects: { rest: COLD_REST, ...allWork( COLD_WORK ), dexterity: COLD_FINE },
		harm: { while: ( v ) => v.temperature < FREEZING_BELOW, perDay: EXPOSURE_HARM, cause: 'cold' } },
	{ id: 'hot', holds: ( v ) => v.temperature > HOT_ABOVE, effects: { walk: HOT_WALK, ...allWork( HOT_WORK ) },
		harm: { while: ( v ) => v.temperature > HEATSTROKE_ABOVE, perDay: EXPOSURE_HARM, cause: 'heat' } },
	{ id: 'ill', holds: ( v ) => v.health < ILL_BELOW, effects: { walk: ILL_ABILITY, ...allWork( ILL_ABILITY ) } },
] } );

import { allWork } from '../abilities.ts';
import { register } from '../registry.ts';

// The body's own condition: chilled, cold, heated and hot from its temperature, and ill from low health.
//
// The states that read the body's own condition rather than a need (states.ts), the cold and the
// heat mirrored.
//
// - Chilled and heated are the discomfort of a little cold or heat, which slows and never harms; a
//   chilled night leaves one less rested. A body settles there a degree or more of air outside the
//   bearable range (warmth.ts `balanceOf`).
// - A body is in one of a side's two states at a time: the colder or hotter takes the place of the
//   milder.
// - Ill harms nothing itself: it is how low health shows in what an islander can do.
//
// The lines are a person's (°C): mild hypothermia below 35, heat exhaustion above 39, a body past
// 32 or 40 in danger; chilled and heated a third of a degree off normal, where a body first feels
// it. The values are first values.

/** body temperature (°C), as all the lines below */
export const CHILLED_BELOW = 36.7, HEATED_ABOVE = 37.3;
export const MILD_WORK = 0.9;
/** what is left of what sleep gives back (abilities.ts `rest`: sleep.ts) */
export const CHILLED_REST = 0.75, COLD_REST = 0.5;
/** below the second, the cold harms */
export const COLD_BELOW = 35, FREEZING_BELOW = 32;
/** above the second, the heat harms */
export const HOT_ABOVE = 39, HEATSTROKE_ABOVE = 40;
export const COLD_WORK = 0.8, COLD_FINE = 0.7;
export const HOT_WORK = 0.8, HOT_WALK = 0.9;
/** health lost a game day past the harmful line, cold or hot */
export const EXPOSURE_HARM = 50;
export const ILL_BELOW = 50;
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

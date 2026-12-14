import { allWork } from '../abilities.ts';
import { register } from '../registry.ts';

// The body's own condition: ill, a state of low health.
//
// The states that read the body's own condition rather than a need (states.ts): ill, while health is
// below ILL_BELOW (health.ts), every ability at ILL_ABILITY. It harms nothing itself: it is how low
// health shows in what an islander can do. Values are first values.

/** health below this is ill (first value) */
export const ILL_BELOW = 50;
/** what being ill leaves of every ability (first value) */
export const ILL_ABILITY = 0.7;

register( { states: [ { id: 'ill', holds: ( v ) => v.health < ILL_BELOW, effects: { walk: ILL_ABILITY, ...allWork( ILL_ABILITY ) } } ] } );

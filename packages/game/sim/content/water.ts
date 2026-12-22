import { allWork } from '../abilities.ts';
import { CRITICAL_NEED, raiseNeeds } from '../needs.ts';
import { register } from '../registry.ts';

// Water: thirst (the need `hydration`), the coconut that answers it and hunger, and picking it from the palms.
//
// The sea cannot be drunk: only the land gives water (`fromLand`: needs.ts `answeredNeeds`).
//
// The rates come from a person's day, as hunger's do (food.ts): hydration runs 4 an hour, faster
// than satiety's 3, so someone drinks about every 8 hours, and a missed drink shows within hours.
// Three coconuts give 96 of hydration and 72 of satiety, a day's fall of each, so the one item
// keeps both. A body asleep loses less water than one awake (no sweat, less urine), about half, but
// the need falls at one rate asleep or awake, as satiety does: the night of ten hours costs 40, so
// one who goes to bed above 60 wakes clear of the critical line.
//
// What the land gives: the four palms every world holds at least (island/world/IslandPlants.ts
// `assured`) bear 4 x 24 / 4 = 24 coconuts a day once picked bare, with 24 ripe on them at the
// start, against the 9 a day three islanders drink: more than twice what they need, so the coconuts
// stocked in a chest and the walks to a palm someone else picked bare still leave room.

export const HYDRATION_PER_DAY = 96;
/** what thirst leaves of work and of walking (first values) */
export const THIRSTY_WORK = 0.8, THIRSTY_WALK = 0.9;
/** how much faster hydration falls for each degree of air above the comfort band: keeping cool
 * (warmth.ts; first value) */
export const HYDRATION_HEAT = 0.05;
/** health lost a game day with no water in the body (first value) */
export const PARCHED_HARM = 50;
/** kg: a green drinking coconut in its husk */
export const COCONUT_WEIGHT = 1.5;
/** a third of a day's fall */
export const COCONUT_WATER = 32;
/** its flesh, a third of a day's fall */
export const COCONUT_FOOD = 24;
export const COCONUTS_PER_PALM = 6;
/** game seconds of an ordinary adult's athletic work a coconut: climbing for it and twisting it
 * off */
export const COCONUT_WORK = 5 * 60;
/** game seconds until a palm ripens another: one picked bare is whole in a day */
export const COCONUT_REGROW = 4 * 3600;

const COCONUT = { hydration: COCONUT_WATER, satiety: COCONUT_FOOD } as const;

register( {
	needs: [ { id: 'hydration', start: 80, perDay: HYDRATION_PER_DAY, felt: { fine: 70, slight: 45, strong: CRITICAL_NEED, very: 5 }, heatCost: HYDRATION_HEAT, fromLand: true } ],
	states: [ { id: 'thirsty', holds: ( v ) => v.needs.hydration <= CRITICAL_NEED, effects: { walk: THIRSTY_WALK, ...allWork( THIRSTY_WORK ) },
		harm: { while: ( v ) => v.needs.hydration <= 0, perDay: PARCHED_HARM, cause: 'dehydration' } } ],
	items: [ { id: 'coconut', weight: COCONUT_WEIGHT, answers: COCONUT, uses: { drink: ( body ) => {

		raiseNeeds( body.needs, COCONUT );
		return { ok: true, value: 'drank a coconut' };

	} } } ],
	yields: [ { id: 'gather', of: 'palm', motion: 'hands', item: 'coconut', each: 1, work: COCONUT_WORK, ability: 'athletics', own: true, from: 'bears', most: COCONUTS_PER_PALM, regrow: COCONUT_REGROW } ],
} );

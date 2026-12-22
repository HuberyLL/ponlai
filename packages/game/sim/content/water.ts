import { allWork } from '../abilities.ts';
import { CRITICAL_NEED, raiseNeeds } from '../needs.ts';
import { register } from '../registry.ts';

// Water: thirst (the need `hydration`), the coconut that answers it and hunger, and picking it from the palms.
//
// - hydration: falls HYDRATION_PER_DAY a game day from its start of 80, HYDRATION_HEAT faster for
//   each degree of air above the comfort band (keeping cool: warmth.ts). Its chain is hunger's
//   (food.ts): thirsty, a state (states.ts), at or below the critical line (needs.ts CRITICAL_NEED),
//   the islander working at THIRSTY_WORK and walking at THIRSTY_WALK; at 0 it loses PARCHED_HARM of
//   health a day (health.ts), recorded as dehydration if that kills it. The sea cannot be drunk:
//   only the land gives water (`fromLand`), so on a world where nothing the islanders can walk to
//   gives a coconut (a saved island with no palm), the need holds where it is and harms nobody
//   (needs.ts `answeredNeeds`).
// - coconut: COCONUT_WEIGHT, a green coconut in its husk, light (work.ts HEAVY), kept in a chest.
//   `drink` raises hydration by COCONUT_WATER and satiety by COCONUT_FOOD (its water, then the flesh
//   scooped out of the opened nut), and it is gone. It is the island's food as well as its water
//   (food.ts).
// - `gather` at a palm picks what it `bears` (registry.ts YieldDef; how taking works: resources.ts),
//   the islanders' own way (it harms nothing that stays), markable like any way: at most
//   COCONUTS_PER_PALM ripe on a palm, each climbed for and twisted off in COCONUT_WORK of athletic
//   work, and one more ripening every COCONUT_REGROW, so a palm picked bare is whole in a day.
//
// The rates come from a person's day, as hunger's do: hydration runs 4 an hour, faster than
// satiety's 3, so someone drinks about every 8 hours, three coconuts a day, and a missed drink shows
// within hours. Three coconuts give 96 of hydration and 72 of satiety, a day's fall of each
// (food.ts SATIETY_PER_DAY), so the one item keeps both. A body asleep loses less water than one
// awake (no sweat, less urine), about half, but the need falls at one rate asleep or awake, as
// satiety does: the night of ten hours costs 40, so one who goes to bed above 60 wakes clear of the
// critical line.
//
// What the land gives: the four palms every world holds at least (island/world/IslandPlants.ts
// `assured`) bear 4 x 24 / 4 = 24 coconuts a day once picked bare, with 24 ripe on them at the start,
// against the 9 a day three islanders drink at 96 a day (96 / 32 = 3 each): more than twice what they
// need, so the coconuts stocked in a chest and the walks to a palm someone else picked bare still
// leave room.

/** hydration lost a game day: 4 an hour, a coconut every 8 game hours */
export const HYDRATION_PER_DAY = 96;
/** what thirst leaves of work and of walking (first values) */
export const THIRSTY_WORK = 0.8, THIRSTY_WALK = 0.9;
/** how much faster hydration falls for each degree of air above the comfort band: keeping cool
 * (warmth.ts; first value) */
export const HYDRATION_HEAT = 0.05;
/** health lost a game day with no water in the body (first value) */
export const PARCHED_HARM = 50;
/** a coconut's weight (kg): a green drinking coconut in its husk */
export const COCONUT_WEIGHT = 1.5;
/** hydration a coconut gives: a third of a day's fall */
export const COCONUT_WATER = 32;
/** satiety a coconut gives: its flesh, a third of a day's fall */
export const COCONUT_FOOD = 24;
/** the ripe coconuts a whole palm bears */
export const COCONUTS_PER_PALM = 6;
/** the work of climbing for a coconut and twisting it off (game seconds of an ordinary adult's) */
export const COCONUT_WORK = 5 * 60;
/** the game seconds a palm takes to ripen another coconut */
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

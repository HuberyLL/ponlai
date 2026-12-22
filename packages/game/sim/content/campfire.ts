import { register } from '../registry.ts';

// The campfire: a ring of stones the player places, which burns fuel and, lit, warms and lights.
//
// A hearth is scraped out and the stones (gather.ts) heaved round it (heavy work, most of it), then
// bedded so they stay (fine work). It is built empty and stays out until someone feeds it (feed.ts;
// how a building runs on a supply: supply.ts). The values are first values.

/** m: its ring's outer edge */
export const CAMPFIRE_RADIUS = 0.5;
export const CAMPFIRE_STONES = 3;
/** game seconds of an ordinary adult's work: a quarter of a game hour */
export const CAMPFIRE_WORK = { heavy: 12 * 60, fine: 3 * 60 } as const;
/** a game hour while lit, and the most it holds: a dry branch (a unit) keeps it lit some forty
 * minutes, a log (sixteen) about an evening and a night; filled, it burns some twenty-one hours */
export const FUEL_PER_HOUR = 1.5, FUEL_MOST = 32;
/** game hours of fuel left below which it is running low, which those in sight notice: time to
 * fetch a load of branches from the nearest shrubs and back */
export const LOW_HOURS = 1;
/** The degrees it adds to the air at its middle while lit, less in a straight line to none at the
 * radius (m). One sitting beside it (a metre and a half from its middle) has some six degrees more:
 * the island's coldest dawn (15 °C) becomes 21 there, inside the range a body with nothing on bears
 * (warmth.ts BEARABLE). */
export const WARMTH = 10, WARMTH_RADIUS = 4;
/** m (drawn by the view) */
export const LIGHT_RADIUS = 8;

register( {
	buildings: [ {
		id: 'campfire', radius: CAMPFIRE_RADIUS, work: CAMPFIRE_WORK, materials: { stone: CAMPFIRE_STONES },
		runs: { supply: 'fuel', perHour: FUEL_PER_HOUR, most: FUEL_MOST, low: LOW_HOURS },
		warms: { degrees: WARMTH, radius: WARMTH_RADIUS },
		lights: { radius: LIGHT_RADIUS },
	} ],
} );

import { register } from '../registry.ts';

// The campfire: a ring of stones the player places, which burns fuel and, lit, warms and lights.
//
// A building (buildings.ts) of CAMPFIRE_STONES stones (gather.ts), brought to its site before work on
// it begins, and CAMPFIRE_WORK of building: a hearth scraped out and the stones heaved round it
// (heavy work, most of it), then bedded so they stay (fine work). It stands on a disc of CAMPFIRE_RADIUS, the ring's outer edge.
//
// Built, it runs on fuel (fuel.ts; how a building runs on a supply: supply.ts), FUEL_PER_HOUR a game
// hour while lit, holding at most FUEL_MOST: a dry branch (a unit) keeps it lit some forty minutes,
// a log (sixteen) about an evening and a night, ten hours and more; filled, it burns some twenty-one
// hours. It is built empty and stays out until someone feeds it (feed.ts). While lit it warms the
// air (warmth.ts) by WARMTH at its middle, less in a straight line to none at WARMTH_RADIUS, so one
// sitting beside it (within reach of its ring, a metre and a half from its middle) has some six
// degrees more: the island's coldest dawn (15 °C) becomes 21 there, inside the range a body with
// nothing on bears (warmth.ts BEARABLE). It lights the ground to LIGHT_RADIUS (drawn by the view).
// Out of fuel it is a ring of cold stones and does neither. With less than LOW_HOURS of fuel left it
// is running low, which those in sight notice (supply.ts): an hour, time to fetch a load of branches
// from the nearest shrubs and back. Values are first values.

/** the campfire blocks a disc this wide (m, radius): its ring of stones */
export const CAMPFIRE_RADIUS = 0.5;
/** what a campfire is made of */
export const CAMPFIRE_STONES = 3;
/** the campfire's work (game seconds of an ordinary adult's): a quarter of a game hour, mostly heavy */
export const CAMPFIRE_WORK = { heavy: 12 * 60, fine: 3 * 60 } as const;
/** the fuel it burns a game hour while lit, and the most it holds */
export const FUEL_PER_HOUR = 1.5, FUEL_MOST = 32;
/** the game hours of fuel left below which it is running low */
export const LOW_HOURS = 1;
/** the degrees it adds to the air at its middle while lit, and how far its warmth reaches (m) */
export const WARMTH = 10, WARMTH_RADIUS = 4;
/** how far it lights the ground while lit (m) */
export const LIGHT_RADIUS = 8;

register( {
	buildings: [ {
		id: 'campfire', radius: CAMPFIRE_RADIUS, work: CAMPFIRE_WORK, materials: { stone: CAMPFIRE_STONES },
		runs: { supply: 'fuel', perHour: FUEL_PER_HOUR, most: FUEL_MOST, low: LOW_HOURS },
		warms: { degrees: WARMTH, radius: WARMTH_RADIUS },
		lights: { radius: LIGHT_RADIUS },
	} ],
} );

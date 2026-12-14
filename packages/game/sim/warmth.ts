import { random } from './rng.ts';
import type { Sim } from './Sim.ts';
import { SECONDS_PER_GAME_DAY } from './types.ts';
import type { Vec2, Villager } from './types.ts';

// The air's temperature where one stands, the range an islander bears, and its body temperature.
//
// Three things, each one function every reader goes through:
//
// - `airAt`: the air's temperature (°C) at a place and a tick. Today it is the island's, the same
//   everywhere: from the game's seed and the time of day alone, coldest at sunrise (COLDEST_HOUR),
//   warmest after noon (WARMEST_HOUR), each day's mean drawn within DAY_SPREAD of AIR_MEAN and its
//   swing AIR_SWING, eased between the day's coldest and warmest points so it is continuous across
//   days. There are no seasons: a game day is a year of an islander's life. Fire, shade, shelter and
//   the weather will change it here.
// - `bearableRange`: the air temperatures an islander bears without its body temperature moving,
//   BEARABLE today for everyone. Clothes will widen it here.
// - the body temperature (°C; a key of the body: body.ts), a quantity with two ends, not a need:
//   within the bearable range it goes back toward NORMAL_BODY at RECOVERY_PER_HOUR; outside it, it
//   drifts toward the cold or the heat by DRIFT_PER_HOUR for each degree the air is outside the
//   range. Cold and heat are the same rule mirrored. It is held within BODY_LIMITS, past which a
//   body is long dead of it. What the body temperature does to an islander is its states' (cold and
//   hot: content/condition.ts).
//
// Keeping warm or cool costs: a need may fall faster for each degree of air below COMFORT_LOW (its
// definition's `coldCost`: satiety) or above COMFORT_HIGH (its `heatCost`: hydration),
// needs.ts. The rules read the air nowhere else. Values are first values, each written once.
// `Sim.airOverride` fixes the air for the play tool's stories (tools/game/play-game.mjs `--air`).

/** the island's mean air temperature (°C) over the days */
export const AIR_MEAN = 21.5;
/** each day's mean is drawn within this of AIR_MEAN */
export const DAY_SPREAD = 2;
/** a day's warmest less its coldest (°C) */
export const AIR_SWING = 9;
/** the hours of the day's coldest (sunrise) and warmest air */
export const COLDEST_HOUR = 6, WARMEST_HOUR = 14;
/** the air an islander bears with its body temperature unmoved (°C) */
export const BEARABLE = { low: 10, high: 35 } as const;
/** a body's normal temperature (°C) */
export const NORMAL_BODY = 37;
/** what a body temperature is held within (°C) */
export const BODY_LIMITS = { low: 20, high: 45 } as const;
/** body degrees an hour toward the air, per degree the air is outside the bearable range */
export const DRIFT_PER_HOUR = 0.1;
/** body degrees an hour back toward normal within the bearable range */
export const RECOVERY_PER_HOUR = 1;
/** the air (°C) below which keeping warm, and above which keeping cool, costs a need */
export const COMFORT_LOW = 22, COMFORT_HIGH = 28;

/** The air temperatures an islander bears. */
export interface Range { low: number; high: number }

// a day's mean air temperature, drawn from the game's seed and the day apart from the game's own
// generator
function dayMean( seed: number, day: number ): number {

	const stream = { state: ( Math.imul( day + 1, 0x9E3779B1 ) ^ seed ) >>> 0 };
	random( stream );
	return AIR_MEAN + DAY_SPREAD * ( 2 * random( stream ) - 1 );

}

/** The island's air temperature (°C) at a number of seconds from the midnight before the game began. */
export function islandAir( seed: number, seconds: number ): number {

	const day = Math.floor( seconds / SECONDS_PER_GAME_DAY ), into = seconds - day * SECONDS_PER_GAME_DAY;
	const cold = COLDEST_HOUR * 3600, warm = WARMEST_HOUR * 3600;
	const lowOf = ( d: number ) => dayMean( seed, d ) - AIR_SWING / 2, highOf = ( d: number ) => dayMean( seed, d ) + AIR_SWING / 2;
	// the key points either side: yesterday's warmest to today's coldest, today's coldest to its
	// warmest, today's warmest to tomorrow's coldest
	let from: number, to: number, t: number;
	if ( into < cold ) [ from, to, t ] = [ highOf( day - 1 ), lowOf( day ), ( into + SECONDS_PER_GAME_DAY - warm ) / ( SECONDS_PER_GAME_DAY - warm + cold ) ];
	else if ( into < warm ) [ from, to, t ] = [ lowOf( day ), highOf( day ), ( into - cold ) / ( warm - cold ) ];
	else [ from, to, t ] = [ highOf( day ), lowOf( day + 1 ), ( into - warm ) / ( SECONDS_PER_GAME_DAY - warm + cold ) ];
	return from + ( to - from ) * t * t * ( 3 - 2 * t );

}

/** The air's temperature (°C) at a place now: what every rule that reads the air reads. */
export function airAt( sim: Sim, _at: Vec2 ): number {

	if ( sim.airOverride !== null ) return sim.airOverride;
	const { clock, rng } = sim.state.systems;
	return islandAir( rng.seed, Math.round( clock.startHour * 3600 ) + clock.tick );

}

/** The air temperatures an islander bears with its body temperature unmoved. */
export function bearableRange( _sim: Sim, _v: Readonly<Villager> ): Range {

	return BEARABLE;

}

/** One game second of a body's temperature in the air it stands in. */
export function stepTemperature( v: Villager, air: number, range: Range ): void {

	let t = v.temperature;
	if ( air < range.low ) t -= DRIFT_PER_HOUR * ( range.low - air ) / 3600;
	else if ( air > range.high ) t += DRIFT_PER_HOUR * ( air - range.high ) / 3600;
	else {

		const back = RECOVERY_PER_HOUR / 3600;
		t = t < NORMAL_BODY ? Math.min( NORMAL_BODY, t + back ) : Math.max( NORMAL_BODY, t - back );

	}
	v.temperature = Math.min( BODY_LIMITS.high, Math.max( BODY_LIMITS.low, t ) );

}

/** How much faster a need falls in this air: its share a degree below the comfort band
 * (`coldCost`) or above it (`heatCost`). */
export function costFactor( air: number, need: { coldCost?: number; heatCost?: number } ): number {

	return 1 + ( need.coldCost ?? 0 ) * Math.max( 0, COMFORT_LOW - air ) + ( need.heatCost ?? 0 ) * Math.max( 0, air - COMFORT_HIGH );

}

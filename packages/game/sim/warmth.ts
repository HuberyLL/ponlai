import type { WeatherName } from '../../render/weather.ts';
import { exp } from './maths.ts';
import { random } from './rng.ts';
import { warmthAt } from './supply.ts';
import type { Sim } from './Sim.ts';
import { SECONDS_PER_GAME_DAY } from './types.ts';
import type { Vec2, Villager } from './types.ts';
import { frontsUntil, weatherIn } from './weather.ts';
import type { Front } from './weather.ts';

// The air's temperature where one stands, the range an islander bears, and its body temperature.
//
// The island's air is the same everywhere and comes from the game's seed, the time of day and the
// weather; each day's mean and swing are eased between the day's coldest and warmest points, so the
// air is continuous across days, and through a front, which eases between its two skies' swings.
// There are no seasons: a game day is a year of an islander's life. The buildings that warm add
// theirs near them (supply.ts `warmthAt`).
//
// The body temperature moves toward a balance (`balanceOf`), as a body losing heat to the air and
// making its own settles where the two are equal, exponentially and by the same rule going and
// coming back. So an islander a little outside the bearable range settles a little off normal and
// stays there; only an air far outside it brings a body to the lines where it harms. What the body
// temperature does to an islander is its states' (content/condition.ts).
//
// The rules read the air nowhere else but here: a need's `coldCost` and `heatCost` too
// (`costFactor`). `Sim.airOverride` fixes the island's air for the play tool
// (tools/game/play-game.mjs `--air`); what the buildings add is added to it. The forecast is the
// same function on the weather read ahead (weather.ts `frontsUntil`), so it is what the air then
// is, before a save and after its load.
//
// The constants are first values.

/** the island's mean air temperature (°C) over the days */
export const AIR_MEAN = 21.5;
/** each day's mean is drawn within this of AIR_MEAN */
export const DAY_SPREAD = 2;
/** a day's warmest less its coldest (°C) */
export const AIR_SWING = 9;
/** the hours of the day's coldest (sunrise) and warmest air */
export const COLDEST_HOUR = 6, WARMEST_HOUR = 14;
/** the air an islander bears with its body temperature unmoved (°C): with nothing on. Its low end
 * sits above the island's nights (15 to 19 °C at dawn, measured over sixty days), so a night in the
 * open is a little cold: chilled, on the coldest clear dawns cold, never harmed */
export const BEARABLE = { low: 20, high: 35 } as const;
/** a body's normal temperature (°C) */
export const NORMAL_BODY = 37;
/** what a body temperature is held within (°C) */
export const BODY_LIMITS = { low: 20, high: 45 } as const;
/** how far a body's balance stands from normal (°C) per degree the air is outside the bearable range */
export const BALANCE_PER_DEGREE = 0.5;
/** the time constant (game hours) a body temperature moves toward its balance with */
export const SETTLE_HOURS = 2;
/** the share of the day's swing each sky keeps: cloud keeps the sun off by day and the warmth in by
 * night. A sky not listed (a parked one a debug build loads) keeps fair's */
export const SKY_SWING: Readonly<Partial<Record<WeatherName, number>>> = { clear: 1, fair: 0.85 };
/** how far ahead the forecast reads (game hours): today and tomorrow, from any time of today */
export const FORECAST_HOURS = 48;
/** game seconds between `dayAir`'s samples */
export const DAY_SAMPLE = 300;
/** the air (°C) below which keeping warm, and above which keeping cool, costs a need */
export const COMFORT_LOW = 22, COMFORT_HIGH = 28;

export interface Range { low: number; high: number }

// drawn from the game's seed and the day, apart from the game's own generator
function dayMean( seed: number, day: number ): number {

	const stream = { state: ( Math.imul( day + 1, 0x9E3779B1 ) ^ seed ) >>> 0 };
	random( stream );
	return AIR_MEAN + DAY_SPREAD * ( 2 * random( stream ) - 1 );

}

/** The island's air temperature (°C) at a number of seconds from the midnight before the game
 * began, with the day's swing about its mean scaled by `swing` (`skySwing`). */
export function islandAir( seed: number, seconds: number, swing = 1 ): number {

	const day = Math.floor( seconds / SECONDS_PER_GAME_DAY ), into = seconds - day * SECONDS_PER_GAME_DAY;
	const cold = COLDEST_HOUR * 3600, warm = WARMEST_HOUR * 3600;
	// the key points either side, each a day's mean and the side of its swing (-1 the coldest, +1 the
	// warmest): yesterday's warmest to today's coldest, today's coldest to its warmest, today's
	// warmest to tomorrow's coldest
	let from: number, to: number, fromSide: number, t: number;
	if ( into < cold ) [ from, to, fromSide, t ] = [ day - 1, day, 1, ( into + SECONDS_PER_GAME_DAY - warm ) / ( SECONDS_PER_GAME_DAY - warm + cold ) ];
	else if ( into < warm ) [ from, to, fromSide, t ] = [ day, day, - 1, ( into - cold ) / ( warm - cold ) ];
	else [ from, to, fromSide, t ] = [ day, day + 1, 1, ( into - warm ) / ( SECONDS_PER_GAME_DAY - warm + cold ) ];
	const s = t * t * ( 3 - 2 * t );
	const mean = dayMean( seed, from ) + ( dayMean( seed, to ) - dayMean( seed, from ) ) * s;
	const side = fromSide * ( 1 - 2 * s );
	return mean + swing * side * AIR_SWING / 2;

}

/** The share of the day's swing the weather keeps at tick `t` among `fronts`, eased through a front
 * from the sky it left to the one it moves to. */
export function skySwing( fronts: readonly Front[], t: number ): number {

	const now = weatherIn( fronts, t );
	const of = ( sky: WeatherName ) => SKY_SWING[ sky ] ?? SKY_SWING.fair!;
	const p = now.progress, s = p * p * ( 3 - 2 * p );
	return of( now.from ) + ( of( now.to ) - of( now.from ) ) * s;

}

const secondsAt = ( sim: Sim, t: number ) => Math.round( sim.state.systems.clock.startHour * 3600 ) + t;

const airIn = ( sim: Sim, fronts: readonly Front[], t: number ) => islandAir( sim.state.systems.rng.seed, secondsAt( sim, t ), skySwing( fronts, t ) );

/** The air's temperature (°C) at a place now, the warmth of buildings included. */
export function airAt( sim: Sim, at: Vec2 ): number {

	const { clock, weather } = sim.state.systems;
	return ( sim.airOverride ?? airIn( sim, weather.fronts, clock.tick ) ) + warmthAt( sim, at );

}

/** The island's air (°C) over the next `hours` game hours (at most FORECAST_HOURS), a sample every
 * `every` game hours; `at` in game hours from now. */
export function airForecast( sim: Sim, hours: number, every: number ): { at: number; air: number }[] {

	const now = sim.state.systems.clock.tick, span = Math.min( hours, FORECAST_HOURS );
	const fronts = frontsUntil( sim.state.systems.weather, now + span * 3600 );
	const samples: { at: number; air: number }[] = [];
	for ( let h = 0; h <= span + 1e-9; h += every ) samples.push( { at: h, air: airIn( sim, fronts, now + Math.round( h * 3600 ) ) } );
	return samples;

}

/** A day's coldest and warmest air (°C) and their hours of the day, by the weather it has had and
 * the forecast's for the rest: for the game day `day` (counted from 0, as Sim.day) from today to
 * the last the forecast reaches; null for another. */
export function dayAir( sim: Sim, day: number ): { low: number; lowAt: number; high: number; highAt: number } | null {

	const { clock, weather } = sim.state.systems, start = day * SECONDS_PER_GAME_DAY - Math.round( clock.startHour * 3600 );
	if ( day < sim.day() || start + SECONDS_PER_GAME_DAY > clock.tick + FORECAST_HOURS * 3600 ) return null;
	const fronts = frontsUntil( weather, start + SECONDS_PER_GAME_DAY );
	const out = { low: Infinity, lowAt: 0, high: - Infinity, highAt: 0 };
	for ( let s = 0; s < SECONDS_PER_GAME_DAY; s += DAY_SAMPLE ) {

		const air = airIn( sim, fronts, start + s );
		if ( air < out.low ) [ out.low, out.lowAt ] = [ air, s / 3600 ];
		if ( air > out.high ) [ out.high, out.highAt ] = [ air, s / 3600 ];

	}
	return out;

}

/** A game day's air (°C) every `every` game hours, midnight to midnight; null for a day `dayAir`
 * does not read. */
export function dayCurve( sim: Sim, day: number, every: number ): { hour: number; air: number }[] | null {

	const { clock, weather } = sim.state.systems, start = day * SECONDS_PER_GAME_DAY - Math.round( clock.startHour * 3600 );
	if ( day < sim.day() || start + SECONDS_PER_GAME_DAY > clock.tick + FORECAST_HOURS * 3600 ) return null;
	const fronts = frontsUntil( weather, start + SECONDS_PER_GAME_DAY ), samples: { hour: number; air: number }[] = [];
	for ( let hour = 0; hour <= 24 + 1e-9; hour += every ) samples.push( { hour, air: airIn( sim, fronts, start + Math.round( hour * 3600 ) ) } );
	return samples;

}

/** The same for everyone today; clothes, a wet body or the wind would change it here. */
export function bearableRange( _sim: Sim, _v: Readonly<Villager> ): Range {

	return BEARABLE;

}

/** The body temperature (°C) a body settles at in the air `air` (°C), for a bearable `range`. */
export function balanceOf( air: number, range: Range ): number {

	if ( air < range.low ) return NORMAL_BODY - BALANCE_PER_DEGREE * ( range.low - air );
	if ( air > range.high ) return NORMAL_BODY + BALANCE_PER_DEGREE * ( air - range.high );
	return NORMAL_BODY;

}

// the share of the way to the balance a body goes in a game second
const SETTLE_STEP = 1 - exp( - 1 / ( SETTLE_HOURS * 3600 ) );

/** One game second of a body's temperature in the air it stands in. */
export function stepTemperature( v: Villager, air: number, range: Range ): void {

	const t = v.temperature + ( balanceOf( air, range ) - v.temperature ) * SETTLE_STEP;
	v.temperature = Math.min( BODY_LIMITS.high, Math.max( BODY_LIMITS.low, t ) );

}

/** How much faster a need falls in this air, by its share a degree outside the comfort band. */
export function costFactor( air: number, need: { coldCost?: number; heatCost?: number } ): number {

	return 1 + ( need.coldCost ?? 0 ) * Math.max( 0, COMFORT_LOW - air ) + ( need.heatCost ?? 0 ) * Math.max( 0, air - COMFORT_HIGH );

}

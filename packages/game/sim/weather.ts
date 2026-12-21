import { RESTING_WIND, drawHold, drawTurn, seededStreams } from '../../render/weather.ts';
import type { ChainStreams, WeatherName, SkyWind, WindLevel } from '../../render/weather.ts';
import { dayOf } from './clock.ts';
import type { ClockState } from './clock.ts';
import { SECONDS_PER_GAME_DAY } from './types.ts';

// The weather as a rule of the game: the sky and the wind, run on the game's clock and saved.
//
// The weather runs the auto weather's chain (packages/render/sky/WeatherChain.ts: how long a sky
// holds, the next sky and wind, how long the front takes, from two seeded streams) on the game's
// clock, a chain unit to a game minute (TICKS_PER_UNIT), with its state in the save
// (SimSystems.weather, `WeatherState`). The app shows what it says (Game.ts: the render pipeline's
// Weather `follow`), the forecast reads it ahead, and the air's temperature follows its sky
// (warmth.ts). The render pipeline's own pages (the art-review scene, the test scenes) run the same
// chain on their own clock instead.
//
// - The state is a list of fronts (`Front`: from one sky and wind to another between two ticks)
//   and the tick of the next turn, with the chain's streams. A turn is drawn when the clock reaches
//   it, and the next turn's tick is drawn with it, at the end of its front (`stepWeather`): the
//   chain draws a hold, then each turn's sky and front, then the next hold, in the chain's own
//   order. So the state moves only at a turn's tick, a game run a tick at a time and one run many
//   ticks at once are the same, and the future is a function of the state: the forecast
//   (`frontsUntil`) draws from a copy of the streams with the same function a turn draws with.
// - A game starts on a fair sky at rest with a gentle wind from the prevailing heading, the
//   render pipeline's start, its streams seeded from the game's seed (WeatherChain.ts
//   `seededStreams`), so each seed has its own weather.
// - The list keeps the fronts that reach into the current game day, so today's sky is known at
//   every tick of it (warmth.ts `dayAir`); older ones are dropped as a turn adds one. The last
//   front is the one under way, or the last one, at rest on its sky.
// - The sky shown is the nearer of a front's two (its first half the sky it left), as the record
//   tallies the skies of each day (../Session.ts `look`), and so is the wind (`shownAt`): what the
//   islanders perceive, and halfway through a front that it changed (Sim.ts, events.ts `sky`, `wind`).
//
// Rules: nothing else draws from the weather's streams, and nothing but `stepWeather` writes its
// state.

/** game seconds (ticks) to a unit of the chain: a game minute */
export const TICKS_PER_UNIT = 60;
/** the sky and wind a game starts with, at rest */
export const START_SKY: WeatherName = 'fair';
export const START_WIND: Readonly<SkyWind> = RESTING_WIND;

/** A front: the sky and wind moving from one to the other between two ticks (at rest from `end`). */
export interface Front {
	start: number;
	end: number;
	from: WeatherName;
	to: WeatherName;
	fromWind: SkyWind;
	toWind: SkyWind;
}

/** The weather's state (SimSystems.weather). */
export interface WeatherState {
	/** the fronts that reach into the current game day, oldest first; the last is the one under way
	 * or the last one */
	fronts: Front[];
	/** the tick the next turn starts at */
	next: number;
	/** the chain's streams (WeatherChain.ts) */
	streams: ChainStreams;
}

/** The weather at a moment: the front it is in and how far along (0 to 1; 1 at rest). */
export interface WeatherNow {
	from: WeatherName;
	to: WeatherName;
	fromWind: SkyWind;
	toWind: SkyWind;
	progress: number;
	/** the nearer of the two skies */
	shown: WeatherName;
}

const ticks = ( units: number ) => Math.round( units * TICKS_PER_UNIT );

/** A game's weather at its start, at tick `tick`: a fair sky at rest, its first hold drawn. */
export function startWeather( seed: number, tick: number ): WeatherState {

	const streams = seededStreams( seed );
	const front: Front = { start: tick, end: tick, from: START_SKY, to: START_SKY, fromWind: { ...START_WIND }, toWind: { ...START_WIND } };
	return { fronts: [ front ], next: tick + ticks( drawHold( streams ) ), streams };

}

// the turn that starts at `next` after the front `last`, drawn from `streams`, and the tick of the
// turn after it
function turn( streams: ChainStreams, last: Front, next: number ): { front: Front; next: number } {

	const drawn = drawTurn( streams, last.to, last.toWind.level );
	const end = next + ticks( drawn.duration );
	return { front: { start: next, end, from: last.to, to: drawn.to, fromWind: { ...last.toWind }, toWind: drawn.wind }, next: end + ticks( drawHold( streams ) ) };

}

// the first tick of the game day `clock` is in
const dayStart = ( clock: ClockState ) => dayOf( clock ) * SECONDS_PER_GAME_DAY - Math.round( clock.startHour * 3600 );

// keeps the fronts that reach into the current day: the last one that started by its start, and those after
function trim( w: WeatherState, clock: ClockState ): void {

	const start = dayStart( clock );
	while ( w.fronts.length > 1 && w.fronts[ 1 ].start <= start ) w.fronts.shift();

}

/** The weather at the clock's tick: a turn whose tick has come starts its front. Returns that front, else null. */
export function stepWeather( w: WeatherState, clock: ClockState ): Front | null {

	if ( clock.tick < w.next ) return null;
	const { front, next } = turn( w.streams, w.fronts[ w.fronts.length - 1 ], w.next );
	w.fronts.push( front );
	w.next = next;
	trim( w, clock );
	return front;

}

/** The fronts from the state's first to the last that starts before tick `until`: those it holds,
 * then those the chain will take, read ahead from a copy of its streams. */
export function frontsUntil( w: Readonly<WeatherState>, until: number ): Front[] {

	const fronts = [ ...w.fronts ], streams = { ...w.streams };
	let next = w.next;
	while ( next < until ) {

		const drawn = turn( streams, fronts[ fronts.length - 1 ], next );
		fronts.push( drawn.front );
		next = drawn.next;

	}
	return fronts;

}

/** The weather at tick `t` (a fraction between ticks too) among `fronts` (`frontsUntil` past `t`). */
export function weatherIn( fronts: readonly Front[], t: number ): WeatherNow {

	let i = fronts.length - 1;
	while ( i > 0 && fronts[ i ].start > t ) i --;
	const f = fronts[ i ];
	// before the first front's start, the sky it left
	const progress = t < f.start ? 0 : f.end > f.start ? Math.min( 1, ( t - f.start ) / ( f.end - f.start ) ) : 1;
	return { from: f.from, to: f.to, fromWind: f.fromWind, toWind: f.toWind, progress, shown: progress < 0.5 ? f.from : f.to };

}

/** The weather now, at tick `t` (the clock's tick, or between ticks). */
export function weatherAt( w: Readonly<WeatherState>, t: number ): WeatherNow {

	return weatherIn( w.fronts, t );

}

/** The sky and the wind as they show at tick `t`: of a front under way, the nearer of the two. */
export function shownAt( w: Readonly<WeatherState>, t: number ): { sky: WeatherName; wind: WindLevel } {

	const { shown, progress, fromWind, toWind } = weatherAt( w, t );
	return { sky: shown, wind: ( progress < 0.5 ? fromWind : toWind ).level };

}

/** A turn of the forecast: when its front starts and how long it takes (game hours from now; the
 * front under way first, its start negative), and the skies and winds it moves between. */
export interface ForecastTurn {
	at: number;
	duration: number;
	from: WeatherName;
	to: WeatherName;
	wind: SkyWind;
}

/** The weather's turns over the next `hours` game hours from tick `now`: the front under way, then
 * each turn the chain will take. */
export function forecastTurns( w: Readonly<WeatherState>, now: number, hours: number ): ForecastTurn[] {

	const until = now + hours * 3600;
	return frontsUntil( w, until ).filter( ( f ) => f.end > now && f.start < until && f.end > f.start )
		.map( ( f ) => ( { at: ( f.start - now ) / 3600, duration: ( f.end - f.start ) / 3600, from: f.from, to: f.to, wind: f.toWind } ) );

}

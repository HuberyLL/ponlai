import { RESTING_WIND, drawHold, drawTurn, seededStreams } from '../../render/weather.ts';
import type { ChainStreams, WeatherName, SkyWind, WindLevel } from '../../render/weather.ts';
import { dayOf } from './clock.ts';
import type { ClockState } from './clock.ts';
import { SECONDS_PER_GAME_DAY } from './types.ts';

// The weather as a rule of the game: the sky and the wind, run on the game's clock and saved.
//
// It runs the auto weather's chain (packages/render/sky/WeatherChain.ts: how long a sky holds, the
// next sky and wind, how long the front takes, from two seeded streams), its state in the save
// (SimSystems.weather). The app shows what it says (Game.ts: the render pipeline's Weather
// `follow`), and the air's temperature follows its sky (warmth.ts). The render pipeline's own pages
// (the art-review scene, the test scenes) run the same chain on their own clock instead.
//
// - A turn is drawn when the clock reaches it, and the next turn's tick is drawn with it, at the
//   end of its front (`stepWeather`): a hold, then each turn's sky and front, then the next hold,
//   in the chain's own order. So the state moves only at a turn's tick, a game run a tick at a time
//   and one run many ticks at once are the same, and the future is a function of the state: the
//   forecast (`frontsUntil`) draws from a copy of the streams with the same function a turn draws
//   with.
// - Nothing else draws from the weather's streams, and nothing but `stepWeather` writes its state.
// - The sky shown is the nearer of a front's two, as the record tallies the skies of each day
//   (../Session.ts `look`), and so is the wind (`shownAt`): what the islanders perceive, and
//   halfway through a front that it changed (events.ts `sky`, `wind`).

/** game seconds (ticks) to a unit of the chain: a game minute */
export const TICKS_PER_UNIT = 60;
/** at rest, as the render pipeline starts */
export const START_SKY: WeatherName = 'fair';
export const START_WIND: Readonly<SkyWind> = RESTING_WIND;

/** The sky and wind moving from one to the other between two ticks (at rest from `end`). */
export interface Front {
	start: number;
	end: number;
	from: WeatherName;
	to: WeatherName;
	fromWind: SkyWind;
	toWind: SkyWind;
}

export interface WeatherState {
	/** those that reach into the current game day, so today's sky is known at every tick of it
	 * (warmth.ts `dayAir`), oldest first; the last is the one under way or the last one */
	fronts: Front[];
	/** the tick the next turn starts at */
	next: number;
	/** the chain's streams (WeatherChain.ts) */
	streams: ChainStreams;
}

/** The front it is in and how far along (0 to 1; 1 at rest). */
export interface WeatherNow {
	from: WeatherName;
	to: WeatherName;
	fromWind: SkyWind;
	toWind: SkyWind;
	progress: number;
	shown: WeatherName;
}

const ticks = ( units: number ) => Math.round( units * TICKS_PER_UNIT );

/** A fair sky at rest, its first hold drawn; the game's seed seeds the streams, so each seed has
 * its own weather. */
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

const dayStart = ( clock: ClockState ) => dayOf( clock ) * SECONDS_PER_GAME_DAY - Math.round( clock.startHour * 3600 );

// keeps the fronts that reach into the current day: the last one that started by its start, and those after
function trim( w: WeatherState, clock: ClockState ): void {

	const start = dayStart( clock );
	while ( w.fronts.length > 1 && w.fronts[ 1 ].start <= start ) w.fronts.shift();

}

/** Returns the front a turn started at the clock's tick, else null. */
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

/** The weather at tick `t` (a fraction between ticks too) among `fronts` (`frontsUntil` past
 * `t`). */
export function weatherIn( fronts: readonly Front[], t: number ): WeatherNow {

	let i = fronts.length - 1;
	while ( i > 0 && fronts[ i ].start > t ) i --;
	const f = fronts[ i ];
	// before the first front's start, the sky it left
	const progress = t < f.start ? 0 : f.end > f.start ? Math.min( 1, ( t - f.start ) / ( f.end - f.start ) ) : 1;
	return { from: f.from, to: f.to, fromWind: f.fromWind, toWind: f.toWind, progress, shown: progress < 0.5 ? f.from : f.to };

}

export function weatherAt( w: Readonly<WeatherState>, t: number ): WeatherNow {

	return weatherIn( w.fronts, t );

}

/** Of a front under way, the nearer of the two. */
export function shownAt( w: Readonly<WeatherState>, t: number ): { sky: WeatherName; wind: WindLevel } {

	const { shown, progress, fromWind, toWind } = weatherAt( w, t );
	return { sky: shown, wind: ( progress < 0.5 ? fromWind : toWind ).level };

}

/** `at` and `duration` in game hours, `at` from now (of the front under way, negative). */
export interface ForecastTurn {
	at: number;
	duration: number;
	from: WeatherName;
	to: WeatherName;
	wind: SkyWind;
}

/** The front under way, then each turn the chain will take over the next `hours` game hours. */
export function forecastTurns( w: Readonly<WeatherState>, now: number, hours: number ): ForecastTurn[] {

	const until = now + hours * 3600;
	return frontsUntil( w, until ).filter( ( f ) => f.end > now && f.start < until && f.end > f.start )
		.map( ( f ) => ( { at: ( f.start - now ) / 3600, duration: ( f.end - f.start ) / 3600, from: f.from, to: f.to, wind: f.toWind } ) );

}

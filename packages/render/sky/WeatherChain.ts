// The auto weather's chain: how long a sky holds, which sky and wind come next, and how long the front takes.
//
// The chain moves between the kept skies (clear and fair: PARKED_WEATHER never appears) and turns
// the wind with each change of sky. It is plain code over plain data, free of three.js, so two hosts
// run the same chain: the render pipeline's own Weather (Weather.ts `auto`, the art-review scene and
// the test scenes) and the game's rules, which keep its state in the save
// (packages/game/sim/weather.ts). Its future is known from its state: a host reads it ahead by
// drawing from a copy of the streams.
//
// - A sky holds for DWELL chain units, then moves to the next sky (`NEXT`) over FRONT units. The
//   unit is the host's: a second of the render pipeline's day clock, a game minute in the rules (a
//   game day is 1440 of them), so both hold a sky for 1.5 to 4 hours of a 24-minute day and take
//   half an hour to an hour to change it.
// - Each change of sky also moves the wind one level at most (`NEXT_WIND`, its stronger levels'
//   weights scaled by the coming sky's `WINDIER`: fair raises the wind less often, a clear sky as
//   often as the base chain, a cold surge's clear day) and turns it to a new heading: the prevailing
//   heading plus an offset, nine times in ten a triangular one within +-40 degrees (most often near
//   0), one time in ten from the opposite quadrant (180 +- 45). Over hundreds of hours the wind is
//   gentle 70 % of the time, fresh 13 %, light 14 % and strong 3 %
//   (tools/render/verify-weather-state.mjs measures it).
// - The draws come from two mulberry32 streams (`ChainStreams`): the sky's (a hold, then a turn's
//   sky and its front's length, in that order) and the wind's own, so the sky's sequence does not
//   depend on the wind's draws. The render pipeline starts both from fixed seeds (RENDER_STREAMS);
//   the game seeds them from its own seed (`seededStreams`), so each game has its own weather.
//
// Rules: a draw is taken only through `drawHold` and `drawTurn`, in the order above, so a host that
// reads the chain ahead (a forecast) draws from a copy of the streams and meets the same turns the
// chain then takes.

export type WeatherName = 'clear' | 'fair' | 'cloudy' | 'overcast' | 'rain' | 'storm' | 'fog';

export const PARKED_WEATHER: ReadonlyArray<WeatherName> = [ 'cloudy', 'overcast', 'rain', 'storm', 'fog' ];
export const isParkedWeather = ( name: string ): boolean => ( PARKED_WEATHER as readonly string[] ).includes( name );

export type WindLevel = 'light' | 'gentle' | 'fresh' | 'strong';
/** A wind: its level and the heading it comes from (degrees, Weather.ts `windDirection`'s convention). */
export interface SkyWind { level: WindLevel; heading: number }

/** The prevailing wind's heading (degrees, Weather.ts `windDirection`'s convention): the
 * weather's wind turns about it, the landscape and the sea's swell keep it. */
export const PREVAILING_HEADING = 40;
/** The wind a sky loads with, at rest: gentle, from the prevailing heading. */
export const RESTING_WIND: Readonly<SkyWind> = { level: 'gentle', heading: PREVAILING_HEADING };

/** The chain's two random streams: mulberry32 states, the sky's and the wind's. */
export interface ChainStreams { sky: number; wind: number }

/** The render pipeline's streams at the start (Weather.ts: a load, a scene jump). */
export const RENDER_STREAMS: Readonly<ChainStreams> = { sky: 0x5eed, wind: 0x3b1d };

/** The streams of a game with seed `seed`: one per game, apart from the game's own generator. */
export function seededStreams( seed: number ): ChainStreams {

	return { sky: ( Math.imul( seed ^ 0x5eed, 0x9E3779B1 ) ^ 0x2545F491 ) | 0, wind: ( Math.imul( seed ^ 0x3b1d, 0x85EBCA6B ) ^ 0x68E31DA4 ) | 0 };

}

/** How long a sky holds (chain units: a draw in [ 0, 1 ) spans it). */
export const DWELL = { min: 90, span: 150 } as const;
/** How long a front takes (chain units). */
export const FRONT = { min: 30, span: 30 } as const;

// From each sky, the next one and its weight. The chain moves between the kept skies only: a clear
// sky gathers fair's cloud and clears again. The parked skies keep a way back, for a page that
// loaded one in a debug build.
const NEXT: Readonly<Record<WeatherName, ReadonlyArray<readonly [ WeatherName, number ]>>> = {
	clear: [ [ 'fair', 1 ] ],
	fair: [ [ 'clear', 1 ] ],
	cloudy: [ [ 'fair', 1 ] ],
	overcast: [ [ 'fair', 1 ] ],
	rain: [ [ 'fair', 1 ] ],
	storm: [ [ 'fair', 1 ] ],
	fog: [ [ 'clear', 0.4 ], [ 'fair', 0.6 ] ],
};

// From each wind level, the next one and its weight, before the coming sky's bias (`WINDIER` scales
// the weights of the levels above the current one). The wind moves one level at most per change of
// sky.
const NEXT_WIND: Readonly<Record<WindLevel, ReadonlyArray<readonly [ WindLevel, number ]>>> = {
	light: [ [ 'light', 0.2 ], [ 'gentle', 0.8 ] ],
	gentle: [ [ 'light', 0.15 ], [ 'gentle', 0.71 ], [ 'fresh', 0.14 ] ],
	fresh: [ [ 'gentle', 0.6 ], [ 'fresh', 0.2 ], [ 'strong', 0.2 ] ],
	strong: [ [ 'fresh', 0.7 ], [ 'strong', 0.3 ] ],
};
const WIND_ORDER: ReadonlyArray<WindLevel> = [ 'light', 'gentle', 'fresh', 'strong' ];
const WINDIER: Readonly<Record<WeatherName, number>> = { clear: 1, fair: 0.7, cloudy: 1.3, overcast: 1.6, rain: 1.6, storm: 2, fog: 0.3 };

// mulberry32: one draw from a state, and the state after it
function mulberry32( seed: number ): { seed: number; value: number } {

	const s = ( seed + 0x6D2B79F5 ) | 0;
	let t = Math.imul( s ^ ( s >>> 15 ), s | 1 );
	t ^= t + Math.imul( t ^ ( t >>> 7 ), t | 61 );
	return { seed: s, value: ( ( t ^ ( t >>> 14 ) ) >>> 0 ) / 4294967296 };

}

function draw( streams: ChainStreams, stream: keyof ChainStreams ): number {

	const next = mulberry32( streams[ stream ] );
	streams[ stream ] = next.seed;
	return next.value;

}

// one of weighted options, for a draw in [ 0, total )
function pick<T>( options: ReadonlyArray<readonly [ T, number ]>, at: number ): T {

	for ( const [ value, weight ] of options ) {

		if ( at < weight ) return value;
		at -= weight;

	}
	return options[ options.length - 1 ][ 0 ];

}

/** How long the sky holds before its next turn (chain units), drawn from the sky's stream. */
export function drawHold( streams: ChainStreams ): number {

	return DWELL.min + draw( streams, 'sky' ) * DWELL.span;

}

/** A turn of the chain: the sky it moves to, the front's length (chain units) and the wind it brings. */
export interface ChainTurn { to: WeatherName; duration: number; wind: SkyWind }

/** The chain's next turn from the sky `from` and the wind level `level`: the sky and the front's
 * length from the sky's stream, the wind from the wind's. */
export function drawTurn( streams: ChainStreams, from: WeatherName, level: WindLevel ): ChainTurn {

	const to = pick( NEXT[ from ], draw( streams, 'sky' ) );
	const duration = FRONT.min + draw( streams, 'sky' ) * FRONT.span;
	const rank = WIND_ORDER.indexOf( level );
	const options = NEXT_WIND[ level ].map( ( [ next, weight ] ) => [ next, WIND_ORDER.indexOf( next ) > rank ? weight * WINDIER[ to ] : weight ] as const );
	const windLevel = pick( options, draw( streams, 'wind' ) * options.reduce( ( sum, [ , weight ] ) => sum + weight, 0 ) );
	const offset = draw( streams, 'wind' ) < 0.1 ? 180 + ( draw( streams, 'wind' ) * 2 - 1 ) * 45 : ( draw( streams, 'wind' ) + draw( streams, 'wind' ) - 1 ) * 40;
	const heading = ( ( ( PREVAILING_HEADING + offset ) % 360 ) + 360 ) % 360;
	return { to, duration, wind: { level: windLevel, heading } };

}

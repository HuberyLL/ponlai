import { DAY_PRESETS } from '../../../render/index.ts';
import type { WeatherName } from '../../../render/weather.ts';
import { localized, t } from '../i18n/i18n.ts';
import type { Catalogue } from '../i18n/i18n.ts';

// The kinds of weather the player is shown, and how the live icon draws each.
//
// The kinds: 晴 (clear), 少云 (fair: a third of the sky in small cloud), 多云 (the parked cloudy) and 阴
// (the parked overcast). The parked wet ones (雨, 风暴, 雾) join as rows when their weathers return
// (packages/render/sky/Weather.ts PARKED_WEATHER).
//
// Forecast.ts blends the kinds of a front by the numbers of `live`, so a new kind needs no new code
// there: `light` whether the sun (or moon) shows, `cover` how far its cloud has taken the sky (the
// light shrinks toward the upper left behind it), `cloud` where its cloud sits and its size (the
// offset in the icon's units; null: none) and `back` whether a second cloud stands behind.

type KindId = keyof Catalogue[ 'weather' ][ 'kind' ];

export interface WeatherKind {
	id: KindId;
	name: string;
	/** the engine's skies this kind shows */
	engine: readonly WeatherName[];
	/** by day, and by night when it has a night face */
	icon: string;
	night?: string;
	live: { light: number; cover: number; cloud: readonly [ x: number, y: number, size: number ] | null; back: number };
}

const kind = ( k: Omit<WeatherKind, 'name'> ): WeatherKind => {

	const name = localized( () => t( `weather.kind.${ k.id }` ) );
	return { ...k, get name() { return name(); } };

};

export const WEATHER_KINDS: readonly WeatherKind[] = [
	kind( { id: 'clear', engine: [ 'clear' ], icon: 'sun', night: 'moon', live: { light: 1, cover: 0, cloud: null, back: 0 } } ),
	kind( { id: 'fair', engine: [ 'fair' ], icon: 'fair', night: 'fairNight', live: { light: 1, cover: 0.45, cloud: [ 10.5, 15, 0.66 ], back: 0 } } ),
	kind( { id: 'cloudy', engine: [ 'cloudy' ], icon: 'cloud', night: 'cloudNight', live: { light: 1, cover: 1, cloud: [ 2, 7, 1 ], back: 0 } } ),
	kind( { id: 'overcast', engine: [ 'overcast' ], icon: 'overcast', live: { light: 0, cover: 1, cloud: [ - 1, 7, 1 ], back: 1 } } ),
];

/** A wet sky, loaded in a debug build, shows as the nearest kind, 阴. */
export function weatherKind( sky: WeatherName ): WeatherKind {

	return WEATHER_KINDS.find( ( k ) => k.engine.includes( sky ) ) ?? WEATHER_KINDS[ WEATHER_KINDS.length - 1 ];

}

/** At an hour of the day. */
export function weatherIcon( kind: WeatherKind, hour: number ): string {

	return kind.night && isNight( hour ) ? kind.night : kind.icon;

}

const SUNRISE = DAY_PRESETS.sunrise, SUNSET = DAY_PRESETS.sunset;
const smooth = ( a: number, b: number, x: number ) => {

	const k = Math.min( Math.max( ( x - a ) / ( b - a ), 0 ), 1 );
	return k * k * ( 3 - 2 * k );

};
const wrap = ( hour: number ) => ( ( hour % 24 ) + 24 ) % 24;

export function isNight( hour: number ): boolean {

	const h = wrap( hour );
	return h < SUNRISE || h >= SUNSET;

}

/** 0 by day, 1 by night, turning over within 0.35 h of sunrise and sunset. */
export function nightness( hour: number ): number {

	const h = wrap( hour );
	return 1 - smooth( SUNRISE - 0.35, SUNRISE + 0.35, h ) + smooth( SUNSET - 0.35, SUNSET + 0.35, h );

}

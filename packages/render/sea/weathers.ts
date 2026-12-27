// The tiles that carry the open sea's waves, and the weathers: which wind and which swell each kind of sea has.

/** The sides of the tiles, metres, the longest waves first; how each is turned; and where the wave lengths they carry meet. */
export const TILE_SIZES = [ 1531, 331, 77, 18, 4.2 ] as const;
export const TILE_TURNS = [ 0.31, 1.17, 2.03, 2.71, 0.77 ] as const;
export const TILE_CUTS = [ 1e5, 28, 6.5, 1.5, 0.36, 0.05 ] as const;

/** Angles are radians from the east, turning to the north. */
export interface SeaWeather {
	/** at 10 m, metres a second */
	wind: number;
	/** the inverse wave age: 0.84 a full-grown sea, 1 to 3 a young one */
	age: number;
	/** where the wind blows to */
	way: number;
	/** waves shorter than this have been smoothed away, metres */
	ripple: number;
	/** how narrow the wind's waves spread round its way */
	narrow: number;
	/** how much of the wind's sea there is */
	gain: number;
	/** how uneven the wind is from patch to patch, and the size of a patch, metres */
	gust: number;
	patch: number;
	/** significant height, period, way, spread */
	swell: readonly [ height: number, period: number, way: number, spread: number ];
}

const D = Math.PI / 180;

export const WEATHERS = {
	/** what the shores take their short waves from */
	trade: { wind: 7, age: 2, way: - 50 * D, ripple: 0.5, narrow: 1.2, gain: 0.9, gust: 0.25, patch: 60, swell: [ 1.1, 6.2, - 52 * D, 14 ] },
	ocean: { wind: 6, age: 2, way: - 45 * D, ripple: 0.3, narrow: 0.9, gain: 1, gust: 0.25, patch: 60, swell: [ 0.9, 4.6, - 18 * D, 5 ] },
	bright: { wind: 6, age: 1.8, way: - 30 * D, ripple: 0.75, narrow: 0.7, gain: 2.8, gust: 0.15, patch: 60, swell: [ 0.8, 4.1, - 37 * D, 12 ] },
	lagoon: { wind: 3, age: 3, way: 62 * D, ripple: 0.2, narrow: 3, gain: 1.3, gust: 0, patch: 20, swell: [ 0.01, 0.75, 0, 3 ] },
	inside: { wind: 5, age: 2.8, way: - 113 * D, ripple: 0.6, narrow: 0.8, gain: 2, gust: 0.1, patch: 25, swell: [ 0.1, 2, - 113 * D, 10 ] },
	bay: { wind: 4.4, age: 1.75, way: - 53 * D, ripple: 0.5, narrow: 1.2, gain: 0.42, gust: 0.25, patch: 12, swell: [ 0.088, 2.1, - 33 * D, 13 ] },
	calm: { wind: 3.2, age: 2.1, way: 91 * D, ripple: 0.32, narrow: 3, gain: 1.6, gust: 0.5, patch: 14, swell: [ 0.42, 2.7, 88 * D, 10 ] },
	/** a grey day with little wind */
	grey: { wind: 6.5, age: 1.9, way: 128 * D, ripple: 0.22, narrow: 0.7, gain: 2, gust: 0.3, patch: 50, swell: [ 0.8, 5.5, 110 * D, 6 ] },
	gale: { wind: 19, age: 1.9, way: 154 * D, ripple: 0.4, narrow: 1.1, gain: 2.2, gust: 0.25, patch: 90, swell: [ 5, 11, 160 * D, 8 ] },
	/** a lagoon in the evening, once the wind has dropped */
	evening: { wind: 2.8, age: 2.4, way: 74 * D, ripple: 0.25, narrow: 1.5, gain: 0.9, gust: 0.6, patch: 18, swell: [ 0.1, 2.3, 80 * D, 6 ] },
	night: { wind: 5, age: 1.9, way: 60 * D, ripple: 0.3, narrow: 0.8, gain: 1, gust: 0.35, patch: 40, swell: [ 0.7, 5, 84 * D, 6 ] },
	fresh: { wind: 11.5, age: 1.8, way: 128 * D, ripple: 0.08, narrow: 0.8, gain: 2, gust: 0.25, patch: 70, swell: [ 1.8, 7.5, 140 * D, 8 ] },
	/** next to no wind, a swell from far away */
	rolling: { wind: 5, age: 2, way: 84 * D, ripple: 0.3, narrow: 1.4, gain: 1.5, gust: 0.5, patch: 30, swell: [ 1, 5, 96 * D, 10 ] },
} as const satisfies Record<string, SeaWeather>;

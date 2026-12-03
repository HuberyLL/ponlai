import type { ExposureKey, ExposureLook, SharingKey } from '../../render/setup.ts';

// The island's exposure look: the exposure's keys by the sun's elevation, cloud and night.
//
// The island's exposure look (packages/island/look/: the island's numbers for the render pipeline's
// look tables, look/Look.ts; look/ExposureLook.ts reads these): the exposure's keys by the sun's
// elevation, the rising sun, the clouded day and the night, and overcast's keys on top of them.
// post/Exposure.ts's header says what each key does.

// The exposure's keys (DayKeys.ts): the evening's dusk (held from -0.4 degrees down) and sunset
// (0.4), the golden hour (a sun at 3 degrees), a low sun (12), a high one (40), the rising sun's
// dawn (held from -2 degrees down) and its golden hour (3), a clouded day's (-1, 0, 3, 6 and 12)
// and the night. The key κ is where the incident meter's white card lands (post/Exposure.ts), so
// it holds both how bright an hour reads and how much darker than the noon a low sun, the dusk and
// the night read: the card under a low sun takes less light, and the key lower than the noon's
// keeps a low sun reading as a low sun.
//
// How the keys were set: the look was first set under a frame meter, which metered what the
// island view framed, through the day under every sky (the sea metered as a share of the white
// card's light, the land's light setting most of a view's exposure, the sky's enough that a view
// follows the sky's light). The incident meter took over its exposure: at each hour of a day under
// each of the four skies, the frame meter's exposure was read at eight headings of the island view
// (its default distance and tilt, every 45 degrees), and the keys were fitted by least squares so
// that the incident meter gives the median of the eight. The median, not the default heading's
// own: toward a high sun the default heading frames the sea's glitter, which held the frame meter
// down by up to 0.7 stops against the other headings. Under the kept skies (clear, fair) the fit
// lies within a quarter of a stop of that median at every hour, mostly within a tenth; at one hour
// the eight headings had spread over up to 1.2 stops. Under overcast it lies within a quarter of
// a stop by day and up to one stop off for the half hour about sunrise and sunset, where the
// deck's light on the card falls faster than the frame meter's reading did (a parked sky).
//
// The sky's share β is 0.4 under a clear day's keys, the dawn's and the night's, 0.2 under the
// golden hours' and the clouded ones. The highlight key κ_H is the frame meter's alone (the
// island's frame-meter values, which `post.exposure.incident` = 0 reads on debug pages, beside keys
// set for the card); the incident meter does not read it. The
// rising sun's keys share the golden hour's highlight (shared, so tuning `@golden` moves them all).
// The adaptation's time constants are the same in every key (post/Exposure.ts, Adaptation); under
// the incident meter the exposure moves only with the clock and the weather. Tunable on debug pages
// (debug/Tune.ts): `post.exposure.<value>@<key>`. A value another key shares is written with that
// key's number and named in `shares`: the reader makes the two one number and one tunable.
const GOLDEN: ExposureKey = { key: 0.47, highlight: 0.45, sky: 0.2, adaptUp: 0.05, adaptDown: 0.05 };
const FROM_LOW: readonly SharingKey<ExposureKey>[] = [
	{ at: 12, name: 'low', values: { key: 0.89, highlight: - 0.97, sky: 0.4, adaptUp: 0.05, adaptDown: 0.05 } },
	{ at: 40, name: 'high', values: { key: 1.07, highlight: 0.11, sky: 0.4, adaptUp: 0.05, adaptDown: 0.05 } },
];

export const EXPOSURE: ExposureLook = {
	// the incident meter: one exposure in every view under one sky (post/Exposure.ts)
	meter: 'incident',
	keys: {
		day: [
			{ at: - 0.4, name: 'dusk', values: { key: - 0.09, highlight: GOLDEN.highlight, sky: 0.2, adaptUp: 0.05, adaptDown: 0.05 }, shares: { highlight: 'golden' } },
			{ at: 0.4, name: 'sunset', values: { key: GOLDEN.key, highlight: GOLDEN.highlight, sky: 0.2, adaptUp: 0.05, adaptDown: 0.05 }, shares: { key: 'golden', highlight: 'golden' } },
			{ at: 3, name: 'golden', values: GOLDEN },
			...FROM_LOW,
		],
		rising: [
			{ at: - 2, name: 'dawn', values: { key: - 0.68, highlight: GOLDEN.highlight, sky: 0.4, adaptUp: 0.05, adaptDown: 0.05 }, shares: { highlight: 'golden' } },
			{ at: 3, name: 'morningGolden', values: { key: 0.05, highlight: GOLDEN.highlight, sky: 0.2, adaptUp: 0.05, adaptDown: 0.05 }, shares: { highlight: 'golden' } },
			...FROM_LOW,
		],
		cloudy: [
			{ at: - 1, name: 'cloudyDusk', values: { key: - 2.43, highlight: 3.05, sky: 0.2, adaptUp: 0.05, adaptDown: 0.05 } },
			{ at: 0, name: 'cloudySunset', values: { key: - 1.01, highlight: 3.05, sky: 0.2, adaptUp: 0.05, adaptDown: 0.05 } },
			{ at: 3, name: 'cloudyGolden', values: { key: - 0.36, highlight: 3.05, sky: 0.2, adaptUp: 0.05, adaptDown: 0.05 } },
			{ at: 6, name: 'cloudyLow', values: { key: - 0.13, highlight: 3.05, sky: 0.2, adaptUp: 0.05, adaptDown: 0.05 } },
			{ at: 12, name: 'cloudy', values: { key: 1.21, highlight: 3.05, sky: 0.2, adaptUp: 0.05, adaptDown: 0.05 } },
		],
		night: { key: - 1.15, highlight: - 1.32, sky: 0.4, adaptUp: 0.05, adaptDown: 0.05 },
	},
	// Overcast's key on top of the clouded one toward a high sun, stops, by overcast's share of the
	// sky (Weather.ts `skyMix`, a parked sky counting as overcast), whole by day and handing over to the
	// night by the exposure's own night weight, as the keys do. It enters here alone, never in the
	// keys' own blend. It stands with overcast's own day sky (sky/Weather.ts, overcast's `daySky`): the
	// sky dome meters at its bake's geometric-mean luminance, so a darker sky drags the meter and the
	// exposure brightens. Fitted with the keys (above). The parked rain, storm and fog count as
	// overcast in the sky's blend and take this key but keep a day sky of 1, so they read darker than
	// overcast; they are parked and left so.
	// Toward a low sun it passes to OVERCAST_KEY_LOW (OVERCAST_KEY_SPAN). Tunable:
	// `post.exposure.overcastKey`.
	overcastKey: - 0.47,
	// Overcast's key toward a low sun, stops, in place of OVERCAST_KEY. Fitted with the keys (above).
	// Tunable: `post.exposure.overcastKeyLow`.
	overcastKeyLow: - 0.25,
	// Where overcast's key passes from its low sun's value (OVERCAST_KEY_LOW, at and under the first)
	// to its high sun's (OVERCAST_KEY, at and over the second), degrees: a smoothstep.
	overcastKeySpan: [ 6, 18 ],
	// The share of a clear sky's light the overcast deck lets through onto the land by night: the
	// open land's illuminance under overcast against a clear sky's with a key at the moon's height,
	// measured on our island with the deck in its night form (sky/CloudModel.ts MOON_DECK_GLOW, the whole
	// deck seen) and the moon's fixed land gain (look/Ambient.ts `overcastMoonLand`), the
	// form the night draws. So in scene units an overcast night lies log2( 1 / 0.72 ), about 0.47
	// stops, under a clear one. The day's deck form reads about 0.79 by the same measure; the night
	// never takes it.
	deckLandThrough: 0.72,
	// Overcast night's share f of that darkness the display keeps: the night key goes down by f times
	// it, so the meter takes back only 1 - f of it and an overcast night reads darker than a clear one
	// on screen, not only in scene units. f is a choice of the look (0: the meter takes it all back,
	// 1: none). It comes in by overcast's share and the exposure's night weight, a function of the
	// clock and the weather alone. Tunable: `post.exposure.overcastNight`.
	overcastNight: 0.5,
	// Where overcast holds the clouded keys from, degrees (`cloudy`): its closed deck does not break
	// up at a low sun (sky/Weather.ts `overcastDeckLight`), so below it overcast keeps that key, its own
	// key toward a low sun (OVERCAST_KEY_LOW) taking the low sun's light, and hands over only to the
	// night's, while a cloudy sky's keys go on to the low sun's and the evening's under 12 degrees.
	overcastHeld: 12,
};

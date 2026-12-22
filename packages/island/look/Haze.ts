import type { FullKey, HazeLook } from '../../render/setup.ts';

// The island's haze look: the haze's keyframes by the hour and the weather.
//
// look/HazeLook.ts `createHazeTables` makes the haze's tables from these, and its header says what each
// field is; weather/HazeKeys.ts `hazeKeyAt` eases them by the hour and the weather. Why the fields hold
// what they do:
//
// - amount: by day and at sunrise a surface layer whose green optical depth reaches 1 within about 1.6
//   km at the sea (where the atmosphere aloft is clean, Atmosphere.ts `aerosol`, the dawn's density
//   lies in it); after sunset a thin air that leaves the glow over the horizon no dark band.
// - the medium's shape (VolumetricHaze's header): a thin layer on the sea, each key keeping its ratio
//   of width to top, so the density at the sea does not depend on the top's height; the golden hour's
//   and the sunrise's aerosol (more over a low sun's air) is thin enough to leave no dark band over the
//   horizon. These shapes are the haze's without the fog layer (below), which takes the ground layer's
//   place by day under a clear or fair sky. Without it, on a clear day green's extinction is about 1e-3
//   /m at the sea (Koschmieder's visibility 4 km), half that at the top, a tenth of it at 30 m and
//   under 4e-5 /m from 68 m, the game camera's height, up: about eleven times a clean maritime air at
//   the sea (OPAC's maritime clean at 80 % relative humidity, 0.090 /km at 550 nm) and thinner than it
//   above the layer, so the island seen from above stays clear and the far sea and the horizon, whose
//   rays run long through the layer, are hazed. `skyDepth` is 0 in every key until tuned. Over the
//   island's distances, a few kilometres at most, its share is negligible, while the sky's rays (about
//   100 km straight up, 280 km at 20 degrees, 480 km at 10) are long enough for it to close the dome:
//   the moon's disc fades behind it and the low sky turns to the haze's own light, a fog night's look.
//   The weather's scales leave it as it is.
// - sigma: the day's and the golden hour's were set with the sky's light (look/SkyLook.ts `skyLight`),
//   the haze losing its blue first. The hours between take these by the sun's elevation (`twilight`):
//   the mist at sunrise the golden hour's (it stands within a degree of the golden key's elevations),
//   the morning the day's (from where the day key starts on the evening side), and the twilight before
//   dawn and after sunset the night's and the golden hour's blended linearly in elevation, at -3.5
//   degrees before dawn (the middle of its key's rows) and at -2.5 after sunset. The overcast's are
//   still to be set toward grey.
// - desaturate: all of it by day (the day's haze shows its sky's colour through the haze's sigma, not
//   its own), a third at the golden hour, whose haze takes most of the sun's orange. After sunset it
//   sets the colour of the glow over the horizon toward the sun, whose chroma (Oklab) at -3.4 and -5.3
//   degrees rises about 0.0025 for each tenth less: one value over the whole afterglow (0.4) gave 0.128
//   at -3.4 and 0.105 at -5.3, the deeper glow the greyer, and the keyframe's other parameters moved
//   both the same way. So it falls with the sun, from 0.75 at -1 degrees to none at -7
//   (`AFTER_SUNSET_DEEP`, where the night's key comes in), which gives 0.125 at -3.4 and 0.112 at -5.3
//   (from 0.75 to 0.85 at -1 degrees the two read the same). Under the sunrise's cold light it decides
//   where the haze's own warmth shows: the haze's own rows are red toward a low sun, so what it leaves
//   of them lands in the band over the horizon, the high air staying blue; a fast swing, the band from
//   blue to orange within a tenth or two of it. At 0.64 the haze's warmth it leaves offsets the blue of
//   the sky light's cool dawn key (Sky.ts SKY_LIGHT `dawn`) in the band, which stays a pale blue grey;
//   0.72 left the band too blue.
// - mist: soft and low over the whole island, not a sheet on the sea. The clear morning has none
//   (`haze.key.mist@mist` brings one back), so the sea stays blue out to the horizon. It needs calm air
//   and no rain.
// - the fog layer (VolumetricHaze's header, The fog layer): by day under a clear or fair sky the ground
//   layer is a fog layer over the whole island, the clear day's density the same at every hour of it.
//   Its top lies below the bamboo's crowns, the island view well above it; the golden hour's is about a
//   fifth thinner by the sea's mean opacity. `scatter` brings the sunlit fog's level up against its
//   shade. The island view at noon sees the sea through about a quarter of the fog's opacity (mean
//   0.26) and the crowns through 0.02; a top above the crowns, or a wider edge, fogs the crowns too,
//   the camera then near or inside the layer. An edge of 2 m shows as a hard line where the layer meets
//   the sky at the horizon; one of 5 m or more does not. The clouded share turns it back into the key's
//   own thin haze (`clouded` below), its droplets' share of the ground layer's light (`droplet`) with
//   it: cloudy keeps its shape, and the haze under a deck scatters as haze does, not as fog (the
//   droplets' share left at the keyframe's under cloud lifted the low haze over overcast's horizon,
//   away from the sun, about a stop and a third over the haze's own, measured with the sun's Rayleigh
//   beam already gone). The parked rain and storm count as clouded and lose their droplets with it; the
//   parked fog weather counts as clouded too but keeps its droplets by its share (`hazeKeyAt`'s
//   `fogWeather`: exact at rest and on a front between the fog and the cloudy or overcast sky). The
//   layer is a switch (`hazeKeyAt`'s `dayFog`: `?dayFog`, the GUI's `day fog`), off by default: off,
//   every key holds no fog (NO_FOG), so a clear or fair day keeps the thin haze alone.
// - a deep sea fog (`seaFog`) is a switch beside the weather (`?seaFog`, the GUI's `sea fog`), by its
//   share at every hour and under any sky: its density falls off through the island view's height
//   rather than ending at a line, and its banks break up higher than the day layer's (`coverHigh`, the
//   threshold at its top: FogNoise.ts). The distance it fades over is what layers the frame: the island
//   view looks down through its upper part and sees the land below it through about 0.4 of optical
//   depth (0.7 at its far side), while the sea a few hundred metres out is gone (3 at 400 m along the
//   water); by the boat, 25 m stays clear (0.2) and 200 m is a silhouette (1.5). Its fields blend with
//   the open sky's layer by the two shares.
// - sunRayleigh: 0 by day under a clear or fair sky, where the haze's blue is sky light only and the
//   sun reaches the haze through its aerosol share; 1 at a low sun, by night and under a cloudy sky's
//   broken deck. Under overcast's closed deck no beam reaches the haze, which takes only the light the
//   deck lets down: the key's value, the hour's and the sky's together, goes by overcast's share of the
//   deck (`overcastDeck` below), so at every hour of the day, morning and a low sun included, and fully
//   once the deck is whole (with the beam the low air 0.5 - 4 degrees up away from the sun stood about
//   1.03 times the background sky, without it about 0.8). The deck's shading of the Rayleigh share
//   follows the split after Patry, "Real-Time Samurai Cinema" (SIGGRAPH 2021 Advances in Real-Time
//   Rendering, p. 83): the Rayleigh in-scattering takes the sky's occlusion, the Mie the sun's shadow;
//   the Mie share keeps its light and weight here. The parked rain and storm count as overcast and
//   follow it; the parked fog, which counts as overcast too, is left out by its share (`hazeKeyAt`'s
//   `fogWeather`: exact at rest and on a front between the fog and the overcast sky; not on one between
//   the fog and a clear, fair or cloudy sky) and keeps the beam. The moon's share takes the same value,
//   so it goes under the deck as well (from a sun 6 degrees under the horizon, where `overcastDeck` is
//   0, the night keeps it whole).
// - rayleighWeight, mieWeight: tuned by least squares on the clear views. From a sun of 12 degrees up
//   they set the haze's level over the sky it covers: the hazed low sky (1 - 4 degrees up) on the sun's
//   half at about 0.75 of the bare one, the haze darker than the sky behind it there. Under 12 degrees
//   they set what the haze shows on screen, free of the exposure's level: the lowest band over the
//   horizon level with the sky 10 degrees up or a little over it, the bands' ratio and the low sky over
//   the high air, tuned together with the seen sky's rows by azimuth (Atmosphere.ts, its phases and the
//   aerosol aloft), which the low keys move as well. Before dawn there are two keys, the band taking
//   more haze toward the sunrise than in the deep twilight: at -1 degrees the band about 0.02 - 0.04 L
//   over the sky 10 degrees up at -2; at -6 the band at -6.5 0.02 - 0.05 L over that sky (the Mie does
//   not show there, the sun being under the horizon). The dawn's weights are set with the dawn key's
//   colour (Sky.ts) against the rows of the dawn's horizon views from -8 to 3 degrees (the band, the
//   sky, the sea, the shadowed land), over the atmosphere with its multiple scattering whole
//   (Atmosphere.ts), and the afterglow's Rayleigh with the dusk key's colour (Sky.ts) against the
//   twilight's sky rows toward the glow at -3.3 and -5.3 degrees. It leaves the haze about a quarter of
//   the sky 4 degrees up toward the glow (0.23 - 0.26 at sun -3.3, its share the sky's with the haze
//   less the sky without it, over the sky with it), the glow's orange showing through a thin haze: 4.7
//   laid 0.9 of it, a pale veil over the glow. Its rows hold it from -1 down to -7 degrees and give way
//   to the night's from -7 to -11, the window in which the sky's night comes in, and as it does, by
//   stops (DayCycle.ts `skyNight`, `duskIn`: from `duskDepth.haze`, 6.75 stops under the night's key at
//   -7, where the light it adds to the sky is 1.8 stops over the twilight's; evenly, it raised the
//   meter's sky a seventh of a stop in the first half degree). The night's key taken from -4 already
//   had a few percent of its Rayleigh at -5.3, which kept the veil, and taken from -11 to -14 it came
//   in after the sky's night: the land in the island view swelled from L 0.243 at -10 to 0.266 at -11
//   and fell back to 0.236 by -14. In the sky's window the land holds 0.230 - 0.236 from -10 down, the
//   exposure is the night's from -11, and the upper sky falls into the night without a turn.
// - under cloud after sunset there is no glow to show through, and at a Rayleigh of 0.13 the low air
//   over a clouded evening's horizon went dark under the deck (overcast, sun -3: the sky in the horizon
//   view L 0.28, a deep blue, against 0.38 and a lilac grey at 4.7), so a clouded sky takes rows of its
//   own (`settingClouded`) by its clouded share. Their Rayleigh is the golden hour's, which the night's
//   equals within a hundredth, so it holds from the golden hour into the night: at 4.7 it lifted the
//   haze's Rayleigh light under cloud from -1 to -4 degrees and let it fall again toward the night's, a
//   rise as the sun went down. Its Mie does not show with the sun under the horizon.
// - the night's amount and Rayleigh are the day's: the night's haze is the day's medium, lit by the
//   moon above the atmosphere as the day's is by the sun (VolumetricHaze's moon beam), with no
//   brightness of its own. A night key of its own (two and a half times the haze, a Rayleigh of 8, a
//   visible layer) gave the haze about three quarters of a clear night's sky light: the land's ambient
//   over the moon's key rose to about three and a half times the day's over the sun's, the grass in the
//   moon a stop and four fifths under the day's against the sky band and the rock's shadowed side two
//   stops over its own against the lit rock. The night's Mie is not yet tuned.
// - groundLight: 0 in the night's key, leaving at dawn over the evening's night rows mirrored
//   (HazeKeys.ts `keyAlong`). The night haze lays none of its own light on the land: the dark land's
//   lift and its blue come from the rods' shift alone (post/Purkinje.ts), which lifts the near and the
//   far land alike, and the haze's light stays on the sea and the sky. Its transmittance is kept, so
//   the far land still dims through the haze.
//
// The weather adds its own: under the cloudy and the overcast sky the haze keeps about half the clear
// day's colour and shows twice as bright (the key's `gain`, which the keys themselves leave at 1). The
// overcast's is taken as the cloudy's, without a direct check. Under a deck the haze is dense near the
// sea and clear aloft, and its aerosol ends at the deck's base (`aerosolTop`, look/SkyLook.ts
// `cloudBase`, blended by the clouded skies' shares as its inverse; clear and fair have none): the haze
// between the eye and the base is what veils the deck's structure, and the aerosol that went on over
// the base laid a second veil over the deck's gaps. Each clouded sky keeps a haze of its own, read as
// the visibility under such a deck (green, 3.912 over the extinction) and the slant transmittance from
// 100 m up to the base: overcast sees about 1.25 km at the surface, 2 km at the layer's top and 38 km
// at 100 m, 0.79 / 0.89 / 0.92 to the base at 10 / 20 / 30 degrees; cloudy is lighter, about 5 km at
// the surface and 40 km at 100 m. Both keep the aerosol's scale height, which under a top of 600 to
// 1500 m matters little. The weather's amount is its own field (Weather.ts `haze`): the key's amount
// takes the tuned value (`sky.weather.haze@<cloudy|overcast>`) over the preset's, blended by the sky's
// shares, so a value set shows on the next frame (the weather's state copies its preset only as it is
// established). Under a clouded sky the key also carries the deck's share (`deck`, Weather.ts
// `deckLight`: a cloudy deck's from a sun of 3 degrees, whole by 6, overcast's at every sun until the
// twilight), under which the haze is lit level by the deck, and overcast's part of it (`overcastDeck`,
// Weather.ts `overcastDeckLight`), whose sky is darker away from the sun (VolumetricHaze's header) and
// whose closed deck takes the sun's beam out of the haze's Rayleigh light (`sunRayleigh` above). By
// night, once the moon's key has come in (DayCycle.ts `moonKeyShare`), the share is the whole clouded
// one: the deck's column then passes the island's moonlight down to its base (Clouds.ts `columnKey`),
// as by day the sun's, so the haze under it takes the deck's light by night as by day, not the open
// moonlit sky's.

// the medium's shape every key starts from
const SHAPE = { top: 10, width: 50, aerosolShare: 0.035, aerosolHeight: 1400, aerosolTop: Infinity, skyDepth: 0 };
// none by default: the hours without a fog of their own (the night and the twilights) hold this
const NO_FOG = { fogLayer: 0, neutral: 0, scatter: 0, fogTop: 12, fogWidth: 2, visibility: 2 };
type Sigma = readonly [ number, number, number ];
const key = ( amount: number, [ sigmaRed, sigmaGreen, sigmaBlue ]: Sigma, desaturate: number, mist: number, sunRayleigh: number ): FullKey =>
	( { deck: 0, overcastDeck: 0, amount, sigmaRed, sigmaGreen, sigmaBlue, desaturate, gain: 1, mist, sunRayleigh, rayleighWeight: 1, mieWeight: 1, groundLight: 1, ...SHAPE, ...NO_FOG, droplet: 0, fogCoverHigh: 0 } );
// the three keys' spectral extinction, and the hours between's from them by the sun's elevation: the
// night's at -12 degrees, the golden hour's at 2
const NIGHT_SIGMA: Sigma = [ 0.463, 0.53, 0.694 ];
const GOLDEN_SIGMA: Sigma = [ 0.412, 0.53, 0.826 ];
const DAY_SIGMA: Sigma = [ 0.361, 0.53, 1.02 ];
const twilight = ( elevation: number ): Sigma => {

	const t = ( elevation + 12 ) / 14;
	const at = ( i: number ) => NIGHT_SIGMA[ i ] + ( GOLDEN_SIGMA[ i ] - NIGHT_SIGMA[ i ] ) * t;
	return [ at( 0 ), at( 1 ), at( 2 ) ] as const;

};
const BEFORE_DAWN = { ...key( 0.6, twilight( - 3.5 ), 0.33, 0, 1 ), rayleighWeight: 1.9, mieWeight: 4.1 };
// the deep twilight before dawn: the same haze with less of the haze's light
const EARLY_DAWN = { ...BEFORE_DAWN, rayleighWeight: 0.965, mieWeight: 4.1 };
const MIST = { ...key( 0.6, GOLDEN_SIGMA, 0.64, 0, 1 ), rayleighWeight: 0.72, mieWeight: 0.83, top: 14, width: 11.242, aerosolShare: 0.127, aerosolHeight: 1010,
	fogLayer: 1, neutral: 1, scatter: 0.2, fogTop: 12, fogWidth: 2, visibility: 0.22 };
const MORNING = { ...key( 0.96, DAY_SIGMA, 0.5, 0, 1 ), rayleighWeight: 0.33, mieWeight: 0.83 };
const DAY = { ...key( 0.659, DAY_SIGMA, 1, 0, 0 ), rayleighWeight: 0.575, mieWeight: 0.79, top: 14, width: 9.431, aerosolShare: 0.06, aerosolHeight: 761,
	fogLayer: 1, neutral: 1, scatter: 0.3, fogTop: 12, fogWidth: 2, visibility: 0.22 };
const NIGHT = { ...key( DAY.amount, NIGHT_SIGMA, 0.55, 0, 1 ), rayleighWeight: DAY.rayleighWeight, mieWeight: 2, top: 14, width: 10.162, aerosolShare: 0.003, skyDepth: 0,
	groundLight: 0 };
const GOLDEN = { ...key( 0.606, GOLDEN_SIGMA, 0.331, 0, 1 ), rayleighWeight: 0.58, mieWeight: 3.8, top: 14, width: 11.242, aerosolShare: 0.127, aerosolHeight: 1010,
	fogLayer: 1, neutral: 1, scatter: 0.2, fogTop: 12, fogWidth: 2, visibility: 0.29 };
const AFTER_SUNSET = { ...key( 0.45, twilight( - 2.5 ), 0.75, 0, 1 ), rayleighWeight: 0.32, mieWeight: 4.7 };
const AFTER_SUNSET_DEEP = { ...AFTER_SUNSET, desaturate: 0 };
// the afterglow's haze under cloud, its light as the clear afterglow's was set
const AFTER_SUNSET_CLOUDED = { ...AFTER_SUNSET, desaturate: 0.4, rayleighWeight: GOLDEN.rayleighWeight };

// per sky of the blend (Weather.ts MIX_SKIES: clear, fair, cloudy, overcast): the share of the light's
// colour kept over a clear day's and the gain over a clear day's
const KEEP = [ 1, 1, 0.53, 0.53 ];
const GAIN = [ 1, 1, 2, 2 ];
// per sky of the blend, the scale of each band's sigma, of the aerosol layer's share and of its scale
// height, of the ground layer's top and width, and the weather's haze (its preset's until tuned)
const CLOUD_SIGMA = { sigmaRed: 1.42, sigmaGreen: 1, sigmaBlue: 0.555 };
const CLEAR_SCALE = { sigmaRed: 1, sigmaGreen: 1, sigmaBlue: 1, aerosolScale: 1, aerosolHeight: 1, topScale: 1, widthScale: 1 };
const SCALES = [ CLEAR_SCALE, CLEAR_SCALE,
	{ ...CLOUD_SIGMA, aerosolScale: 4.6, aerosolHeight: 3.09, topScale: 0.79, widthScale: 0.62 },
	{ ...CLOUD_SIGMA, aerosolScale: 0.82, aerosolHeight: 3.09, topScale: 0.66, widthScale: 1.21 } ];

export const HAZE: HazeLook = {
	// the keys with a shape of their own are the day's, the golden hour's, the night's and the mist's;
	// the others take the day's (look/HazeLook.ts `shaped`)
	keys: {
		day: DAY, golden: GOLDEN, night: NIGHT, mist: MIST, morning: MORNING, earlyDawn: EARLY_DAWN, beforeDawn: BEFORE_DAWN,
		afterSunset: AFTER_SUNSET, afterSunsetDeep: AFTER_SUNSET_DEEP, afterSunsetClouded: AFTER_SUNSET_CLOUDED,
	},
	rising: [ [ - 12, 'night' ], [ - 6, 'earlyDawn' ], [ - 1, 'beforeDawn' ], [ 1, 'mist' ], [ 3, 'mist' ], [ 7, 'morning' ], [ 14, 'morning' ], [ 22, 'day' ] ],
	setting: [ [ - 11, 'night' ], [ - 7, 'afterSunsetDeep' ], [ - 1, 'afterSunset' ], [ 2, 'golden' ], [ 4, 'golden' ], [ 8, 'day' ] ],
	settingClouded: [ [ - 12, 'night' ], [ - 4, 'afterSunsetClouded' ], [ - 1, 'afterSunsetClouded' ], [ 2, 'golden' ], [ 4, 'golden' ], [ 8, 'day' ] ],
	noFog: NO_FOG,
	seaFog: { neutral: 1, scatter: 0.5, fogTop: 35, fogWidth: 25, visibility: 0.5, coverHigh: 1.2 },
	keep: KEEP,
	gain: GAIN,
	scales: SCALES,
	// per sky of the blend, whether a deck ends the aerosol layer at its base (look/SkyLook.ts `cloudBase`)
	decked: [ false, false, true, true ],
	sunRayleigh: [ 0, 0, 1, 1 ],
};

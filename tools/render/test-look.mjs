// A look made up for the checks: every table of the look with keys that differ, in round numbers.
//
// No picture is drawn with it. The render pipeline's neutral look holds one key all day and every gain at 1,
// so a system that dropped a table, read another's or passed over a key would read the same from it. Here
// each table has keys on both sides of the day, a clouded side and a night where its type has one, and
// no two of its numbers agree by chance. The checks that need such a set take it
// (tools/render/verify-look-params.mjs, verify-day-cycle.mjs, verify-weather-state.mjs, verify-wind.mjs).
//
// Usage: a module, imported by the checks above; it prints nothing.
import { NEUTRAL_LOOK } from '../../packages/render/look/NeutralLook.ts';
import { HAZE_KEY_NAMES } from '../../packages/render/look/Look.ts';

const window = ( from, to ) => ( { evening: [ from, to ], morning: [ from - 1, to + 1 ], clouded: [ from + 2, to + 3 ] } );
const rgb = ( r, g, b ) => ( { r, g, b } );
const key = ( at, name, values ) => ( { at, name, values } );
const exposed = ( k, highlight, sky ) => ( { key: k, highlight, sky, adaptUp: 0.1, adaptDown: 0.2 } );
const HIGH = key( 40, 'high', exposed( 1, 0.5, 0.4 ) );
const bloom = ( n ) => ( {
	threshold: n, knee: n / 2, share: n / 10, cap: n * 2, skyThreshold: n * 5, skyKnee: n * 3, skyShare: n / 8, skyCap: n * 1000,
	...Object.fromEntries( [ 0, 1, 2, 3, 4, 5, 6, 7 ].map( ( i ) => [ `w${ i }`, n * ( i + 1 ) / 20 ] ) ),
} );
// (each key of the haze a step off the one before it, from clean air's)
const haze = ( n ) => ( {
	...NEUTRAL_LOOK.haze.keys.day, amount: 0.3 + n / 20, sigmaRed: 0.4 + n / 50, sigmaGreen: 0.5 + n / 50, sigmaBlue: 0.7 + n / 50, desaturate: n / 20,
	sunRayleigh: n / 10, rayleighWeight: 0.5 + n / 10, mieWeight: 1 + n / 5, top: 10 + n, width: 20 + n, aerosolShare: 0.01 * ( n + 1 ), aerosolHeight: 1000 + 50 * n,
	skyDepth: n / 40, groundLight: 1 - n / 20, fogLayer: n % 2, neutral: 1 - n / 20, scatter: 0.1 + n / 50, fogTop: 12 + n, fogWidth: 2 + n / 5, visibility: 0.2 + n / 50,
} );
const scale = ( n ) => ( { sigmaRed: 1 + n / 5, sigmaGreen: 1 + n / 10, sigmaBlue: 1 - n / 10, aerosolScale: 1 + n, aerosolHeight: 1 + n / 2, topScale: 1 - n / 10, widthScale: 1 + n / 5 } );
const range = ( n ) => [ 0, 1, 2, 3 ].map( ( s ) => [ s - n, - 8 - s - n ] );
const streaks = ( r, g, b ) => Object.fromEntries( Object.keys( NEUTRAL_LOOK.sky.streakDirect ).map( ( name, i ) => [ name, rgb( r + i / 50, g + i / 50, b + i / 50 ) ] ) );

export const TEST_LOOK = {
	sea: {
		detail: { gust: 1, slick: 0.8, streak: 0.4 },
		swell: { scale: 0.5, windSpeed: 6, fetch: 1e6, directionOffset: - 20, spread: 0.9, swell: 0.8, peakEnhancement: 3, shortWavesFade: 0.1 },
		subPixelSlope: 0,
	},
	day: {
		handoffTop: - 0.5,
		moonKeyTop: - 2.5,
		// (every share is 0 from 2.5 degrees up, and the night's ambient light is in before the stars)
		duskWindows: {
			display: window( - 11, - 7 ), exposure: window( - 11, - 7 ), stars: { evening: [ - 11, - 7 ] }, sky: window( - 11, - 6 ),
			ambient: window( - 10, - 5 ), nightGlow: window( - 10, - 4 ), cloudMoon: window( - 11, - 5 ),
		},
		cloudedDaylight: [ 0.2, 0.5 ],
		duskDepth: { sky: 6, ambient: 8, stars: 7, haze: 5, cloudMoon: 9 },
		duskEase: 2,
		exposure: [ [ - 12, 64 ], [ - 7, 16 ], [ 0, 8 ], [ 8, 4 ], [ 25, 2 ], [ 50, 1 ] ],
		nightMeterLift: 2,
		nightExposureGain: 1.25,
		nightSkyExposure: 4,
	},
	ambient: {
		grade: [
			{ at: 30, clear: { sunBounce: 2, skyBounce: 1.1 }, cloudy: { sunBounce: 0.5 } },
			{ at: 5, clear: { skySpecular: 0.5, sunBounce: 1.5 }, fair: { directionality: 0.8 }, overcast: { sunBounce: 0.3, aoStrength: 0.9 } },
			{ at: - 12, cloudy: { sunBounce: 0.6 }, overcast: { sunBounce: 0.4 } },
		],
		gradeRising: [
			{ at: 30, clear: { sunBounce: 2.2 }, cloudy: { sunBounce: 0.4 } },
			{ at: - 3, clear: { skySpecular: 0.2 }, fair: { skySpecular: 0.3 } },
			{ at: - 12, overcast: { sunBounce: 0.5 } },
		],
		sunBounceGain: 1.1,
		overcastLand: 1.4,
		overcastMoonLand: 1.8,
		keyLift: { rows: [ { at: 0, shading: 18 }, { at: 5, shading: 18 }, { at: 6, shading: 14 } ], join: 1 },
	},
	exposure: {
		meter: 'incident',
		keys: {
			day: [ { ...key( 0, 'sunset', exposed( 0.5, 0.3, 0.2 ) ), shares: { highlight: 'golden' } }, key( 4, 'golden', exposed( 0.6, 0.3, 0.3 ) ), HIGH ],
			rising: [ key( - 2, 'dawn', exposed( - 0.5, 0.2, 0.1 ) ), HIGH ],
			cloudy: [ key( 0, 'cloudyLow', exposed( - 1, 3, 0.2 ) ), key( 12, 'cloudy', exposed( 1.2, 2, 0.3 ) ) ],
			night: exposed( - 1.2, - 1.3, 0.5 ),
		},
		overcastKey: - 0.5,
		overcastKeyLow: - 0.2,
		overcastKeySpan: [ 6, 18 ],
		deckLandThrough: 0.7,
		overcastNight: 0.5,
		overcastHeld: 12,
	},
	display: {
		shadowContrast: { day: [ key( 4, 'golden', { pivot: - 1, slope: 0.4 } ), key( 9, 'day', { pivot: 2, slope: 0.1 } ) ], cloudy: { pivot: 1, slope: 0.2 }, night: { pivot: - 2, slope: - 0.3 } },
		desaturation: { day: [ key( 4, 'golden', { amount: - 0.2, cool: 0 } ), key( 9, 'day', { amount: 0.1, cool: 0.1 } ) ], rising: [ key( - 1, 'dawn', { amount: 0.6, cool: 1 } ), key( 9, 'day', { amount: 0.3, cool: 0.2 } ) ], night: { amount: 0.5, cool: 0.9 } },
		coolShare: { from: 0.1, to: 0.6 },
		highlightGrey: { amount: 0.6, from: 0.1, to: 0.4 },
		strengths: { bloom: 1.4, vignette: 0.9 },
		vignette: { inner: 0.5, outer: 0.9, depth: 0.7 },
		whiteBalance: { day: [ key( 4, 'golden', rgb( 1.1, 1, 0.9 ) ), key( 40, 'high', rgb( 0.7, 1, 1.2 ) ) ], rising: [ key( 4, 'dawn', rgb( 0.4, 1, 2 ) ), key( 40, 'high', rgb( 0.8, 1, 1.3 ) ) ], cloudy: rgb( 0.8, 1, 1.1 ), night: rgb( 0.5, 1, 1.4 ) },
		whiteOvercast: rgb( 0.6, 1, 1.15 ),
		toneCurve: { toe: 2.5, mid: 0.17, white: 15 },
		baseGrade: { highlights: { tint: [ 0.9, 1, 1.1 ] }, bands: { grass: { saturation: 0.9, shift: - 3 }, sea: { saturation: 1.1, shift: 7 } } },
		bloom: { day: [ key( 4, 'low', bloom( 1 ) ), key( 9, 'high', bloom( 2 ) ) ], cloudy: bloom( 3 ), night: bloom( 0.5 ) },
		bloomStart: bloom( 1.5 ),
		purkinje: { retina: 200, strength: 0.1 },
	},
	haze: {
		keys: Object.fromEntries( HAZE_KEY_NAMES.map( ( name, i ) => [ name, haze( i ) ] ) ),
		rising: [ [ - 12, 'night' ], [ - 6, 'earlyDawn' ], [ - 1, 'beforeDawn' ], [ 2, 'mist' ], [ 7, 'morning' ], [ 22, 'day' ] ],
		setting: [ [ - 11, 'night' ], [ - 7, 'afterSunsetDeep' ], [ - 1, 'afterSunset' ], [ 3, 'golden' ], [ 8, 'day' ] ],
		settingClouded: [ [ - 12, 'night' ], [ - 4, 'afterSunsetClouded' ], [ 3, 'golden' ], [ 8, 'day' ] ],
		noFog: { fogLayer: 0, neutral: 0.1, scatter: 0.2, fogTop: 9, fogWidth: 3, visibility: 2 },
		seaFog: { neutral: 0.9, scatter: 0.5, fogTop: 35, fogWidth: 25, visibility: 0.5, coverHigh: 1.2 },
		keep: [ 1, 0.9, 0.6, 0.5 ],
		gain: [ 1, 1.2, 1.8, 2 ],
		scales: [ 0, 1, 2, 3 ].map( scale ),
		decked: [ false, false, true, true ],
		sunRayleigh: [ 0, 0.2, 0.8, 1 ],
	},
	sky: {
		cloudLightTint: [ 1.2, 1, 0.5, 0.6 ],
		landSky: {
			setting: [ { at: 2 }, { at: 0, tint: [ 1.2, 1, 0.7 ], amount: 0.3, gain: 1.2 }, { at: - 6, gain: 0.8 }, { at: - 13 } ],
			clouded: [ { at: 2 }, { at: - 3, tint: [ 1, 0.8, 0.5 ], amount: 0.5, gain: 0.9 }, { at: - 13 } ],
			rising: [ { at: 2 }, { at: - 2, gain: 2 }, { at: - 8, gain: 0.6 }, { at: - 13 } ],
		},
		keyDeckWhite: 0.3,
		skyLight: {
			day: [ key( 0, 'dusk', rgb( 0.3, 0.2, 0.1 ) ), key( 40, 'high', rgb( 0.2, 0.25, 0.35 ) ) ], rising: [ key( 3, 'dawn', rgb( 0.25, 0.15, 0.2 ) ), key( 40, 'high', rgb( 0.22, 0.26, 0.36 ) ) ],
			cloudy: [ key( 3, 'cloudyLow', rgb( 0.28, 0.22, 0.12 ) ), key( 40, 'cloudyHigh', rgb( 0.24, 0.23, 0.28 ) ) ], night: rgb( 0.05, 0.02, 0.03 ),
		},
		clearSky: { day: [ key( 0, 'horizon', { gain: 1.1 } ), key( 40, 'high', { gain: 2.5 } ) ], rising: [ key( 3, 'dawn', { gain: 1.8 } ), key( 40, 'high', { gain: 2.6 } ) ], night: { gain: 0.9 } },
		cloudSkies: [ { type: 1, spread: 0, farFade: 1 }, { type: 0.95, spread: 0.05, farFade: 0.9 }, { base: 1500, top: 4500, type: 0.9, spread: 0.3, farFade: 0.1 }, { base: 600, top: 3000, type: 0.1, spread: 0.1, farFade: 0 } ],
		storeRange: { dome: range( 0 ), layer: range( 0.5 ), panorama: range( 1 ) },
		lowKey: [ { at: 6, gain: 1 }, { at: 4, gain: 0.8 }, { at: 2, gain: 0.5 } ],
		seaKnee: 0.25,
		keyHue: { depth: 1.6, dawnDepth: 0.8, white: [ 1.1, 0.9 ], reddens: 0.5, yellows: 0.6 },
		streakDirect: streaks( 0.6, 0.3, 0.2 ),
		streakAmbient: streaks( 0.5, 0.6, 0.8 ),
		moonKey: { colour: [ 0.01, 0.014, 0.02 ], red: 0.8, blue: 1.4 },
		moonSkyHue: [ 1.3, 0.9, 1.4 ],
		nightAmbientHue: [ 0.6, 1, 2 ],
		nightAmbientShare: 0.02,
		moonHue: { red: 0.9, blue: 1.2 },
		keyThroughCloud: 3,
	},
	occlusion: { floor: 0.25 },
	localLights: { gain: 2 },
	wind: { gustGain: 1, gustContrast: 3, gustJitter: 0.5, plantWind: [ [ 0, 0 ], [ 2, 4 ], [ 6, 10 ], [ 11, 15 ] ], plantSpeed: 30, plantRateSpread: 0.15 },
};

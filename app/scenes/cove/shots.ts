// The places and the light in which the new sea is judged: the same waves, sky and camera as in the pictures that Blender takes of it.
import type { Vec } from '../../../packages/render/light/index.ts';
import { ALL, WEATHERS, type AirKind, type Breaking, type Camera, type FanOptions, type FlyingLook, type Shares, type SurfLook, type WaterKind, type WavesOptions } from '../../../packages/render/sea/index.ts';
import { GOING } from './coasts.ts';
import type { Vines } from './Ground.ts';
import type { Copy } from './Stones.ts';

export interface Shot {
	size: readonly [ number, number ];
	camera: Camera;
	/** the open sea and its moment, seconds; or a shore that the lab has kept, with its own */
	sea: { waves: WavesOptions; time: number } | { shore: string; look: SurfLook; flying?: FlyingLook };
	/** the water's points: a fan before the eye, or for a steep look down a plain grid of so many metres. The open sea's tell only of its shape, about one to a pixel; near a shore they carry the ripples too */
	grid: FanOptions | { step: number };
	/** how much of each tile the grid carries; one below nothing is read for each pixel */
	shares: Shares;
	/** a photograph by its name; which way the sun stands, degrees from the east to the north; how high, if not as in the photograph; how much of its light the cloud lets through */
	sky: { name: string; way: number; height?: number; gain?: number };
	air: AirKind;
	water: WaterKind;
	/** what breaks on the open sea */
	whitecaps?: Breaking;
	/** the ground under it (a file of the lab's), the cells of the light's net on it in the ground's own, and how a line of the net blurs with depth (NetKind) */
	bed?: { name: string; size?: number; split?: boolean; blur?: number; clouds?: number };
	/** what shines on that ground by itself at night */
	vines?: Vines;
	/** within which box the stones shade it ( west, south, east, north ) */
	shaded?: readonly [ number, number, number, number ];
	stones?: Readonly<Record<string, readonly Copy[]>>;
}

const FILM = [ 1920, 806 ] as const, SCREEN = [ 1920, 1080 ] as const, D = Math.PI / 180;
/** From so high over the still water, looking north and down by so many degrees. */
const north = ( high: number, down: number, fov: number, roll?: number ): Camera => ( { at: [ 0, 0, high ], to: [ 0, 100, high - 100 * Math.tan( down * D ) ], fov, roll } );
/** How far down a camera looks that has the horizon in a row of a film's still. */
const tip = ( fov: number, row: number ) => Math.atan( ( FILM[ 1 ] / 2 - row ) * Math.tan( fov * D / 2 ) / ( FILM[ 0 ] / 2 ) ) / D;

/** The open sea's water; how much light it sends back is another number under every sky. */
const SEA = { absorb: [ 0.3, 0.062, 0.022 ], fill: [ 0.6, 0.12, 0.045 ] } as const;
/** The clear water inside a reef: one water gives the colours of three stills at depths from 0.8 to 20 m. */
const REEF = { absorb: [ 0.16, 0.083, 0.039 ], fill: [ 0.49, 0.23, 0.37 ], deep: [ 0.018, 0.091, 0.090 ] } as const;
const OVER_REEF = { colour: [ 0.8, 1.25, 1.7 ], height: 0.05, hides: 0.6 } as const;
/** No air to speak of: so near that it counts for nothing. */
const BARE: AirKind = { far: 1e12, colour: [ 0, 0, 0 ], height: 0.05, hides: 0 };
/** Where the bay's rocks stand: east, north, foot, width, height, turn. */
const BAY_STONES = [ [ - 33, 76, - 1.4, 5.5, 4.4, 95 ], [ - 27, 73, - 1.4, 4.4, 4.2, 60 ], [ - 21, 71, - 1.6, 5, 3.9, 150 ], [ - 30, 68, - 1.5, 3.8, 3.2, 10 ], [ - 23, 65, - 1.7, 4.2, 3.5, 200 ], [ - 17, 67, - 1.6, 3, 2.8, 280 ], [ - 13, 70, - 1.5, 3.2, 2.7, 330 ], [ - 31, 58, - 1.6, 4, 3.2, 40 ], [ - 25, 56, - 1.8, 3.4, 2.8, 120 ], [ - 20, 58, - 1.6, 2.4, 2.3, 230 ], [ - 35, 62, - 1.4, 3.6, 3, 300 ], [ 22, 43, - 0.8, 1.5, 1.6, 20 ], [ 23.4, 42.4, - 0.7, 1.1, 1.3, 140 ], [ 21, 44, - 0.8, 0.9, 1.2, 250 ], [ - 50, 110, - 1, 5, 3.4, 80 ], [ - 43, 113, - 0.9, 4, 3, 190 ], [ 40, 112, - 0.8, 6, 4.2, 30 ], [ 48, 114, - 0.8, 5, 3.6, 160 ] ] as const;
/** Between a reef's water and the open sea's, among the stacks. */
const SOUND: WaterKind = { absorb: [ 0.25, 0.08, 0.034 ], fill: [ 0.5, 0.25, 0.3 ], deep: [ 0.0015, 0.0145, 0.031 ] };

/** Off a beach of sand, which the waves stir up in it. */
const SURF: WaterKind = { absorb: [ 3.02, 2.46, 2.55 ], fill: [ 4.2, 3, 3 ], deep: [ 0.034, 0.071, 0.069 ], milk: [ 0.2, 0.48, 0.52 ], thin: [ 0.33, 0.60, 0.70 ], silt: [ 0.1, 0.127, 0.093 ] };
/** Cold water over dark rock, a little cloudy. */
const KELP: WaterKind = { absorb: [ 0.36, 0.115, 0.06 ], fill: [ 1.1, 0.5, 0.36 ], deep: [ 0.016, 0.042, 0.1 ], milk: [ 0.05, 0.17, 0.2 ], thin: [ 0.66, 0.68, 0.64 ], white: [ 0.7, 0.7, 0.69 ] };
/** The sea off a reef: blue, turquoise where it is full of bubbles. */
const OUTER: WaterKind = { absorb: [ 0.26, 0.0615, 0.03 ], fill: [ 0.9, 0.4, 0.3 ], deep: [ 0.01, 0.06, 0.11 ], milk: [ 0.12, 0.52, 0.62 ], thin: [ 0.6, 0.78, 0.84 ] };
/** What the air over the far sea gives, so that it meets the foot of each sky ( the lab's airfit.py ). */
const CLOUDY: AirKind = { far: 15000, colour: [ 0.1665, 0.166, 0.1785 ], glow: [ 0.445, 0.322, 0.191 ], tight: 3, height: 0.03, hides: 1 }, LOW: AirKind = { far: 12000, colour: [ 0.266, 0.259, 0.2505 ], glow: [ 1.638, 1.735, 1.431 ], tight: 3, height: 0.04, hides: 1 };
/** A gale's water: grey-green and deep, milky with air where it breaks. */
const GALE: WaterKind = { absorb: [ 0.5, 0.16, 0.09 ], fill: [ 0.9, 0.4, 0.3 ], deep: [ 0.008, 0.034, 0.032 ], milk: [ 0.16, 0.33, 0.38 ], thin: [ 0.5, 0.62, 0.67 ], over: [ 0.5, 0.56, 0.6 ], white: [ 0.8, 0.83, 0.85 ] };
/** Our own cove: between a lagoon's water and the sea's off a reef. */
const COVE: WaterKind = { absorb: [ 0.18, 0.0738, 0.038 ], fill: [ 0.6, 0.3, 0.35 ], deep: [ 0.012, 0.068, 0.092 ], milk: [ 0.13, 0.46, 0.52 ], thin: [ 0.64, 0.77, 0.8 ], over: [ 0.6, 0.62, 0.64 ] };
/** The cove as the game sees it: from so high, down by so many degrees, at a place, looking that way (degrees from the east). */
const above = ( high: number, pitch: number, [ x, y ]: readonly [ number, number ], way: number, shares: Shares, crumbs?: SurfLook[ 'crumbs' ] ): Shot => {

	const back = high / Math.tan( pitch * D );
	return {
		size: SCREEN, camera: { at: [ x - back * Math.cos( way * D ), y - back * Math.sin( way * D ), high ], to: [ x, y, 0 ], fov: 46 }, grid: { along: 1.3, across: 0.85, finest: 0.012 }, shares, bed: { name: `cove${ high }`, split: false, clouds: 0.35 },
		sea: { shore: `cv22${ { 23: 'l', 56: '', 150: 'h' }[ high ] }`, look: { cover: { white: 0.3, one: 0.85, heaped: 22, whole: 0.55, air: 0.15 }, thick: 0.006, lumps: 0.12, heads: 1.25, rim: 14, crumbs, carries: 0.008, creeps: 0.3 }, flying: { least: 0.002 } },
		sky: { name: 'clear', way: 35, height: 45 }, air: { far: 7000, colour: [ 1.1, 1.55, 1.8 ], height: 0.1, hides: 0.6 }, water: COVE,
	};

};

const rock = ( at: Vec, scale: Vec, turn: number, moss: number, light: number, wood?: number, lit?: Vec ): Copy => ( { at, scale, turn, moss, light, wood, lit } );
/** Where torches stand in the water: east, north, how high. */
const TORCHES = [ [ - 9.5, 31, 1.7 ], [ - 6.2, 27, 1.9 ], [ - 4.4, 33, 1.6 ], [ - 3.7, 32, 2 ], [ - 0.6, 24, 1.8 ], [ 1.4, 29, 1.7 ], [ 4.4, 35, 1.9 ], [ 6.1, 22, 1.7 ], [ 9.4, 30, 2 ], [ 13, 34, 1.8 ] ] as const;

export const SHOTS: Readonly<Record<string, Shot>> = {
	/** a sound that lies almost still, with the stacks that stand round it */
	mirror: {
		size: FILM, camera: north( 4.3, 1.94, 35 ), sea: { waves: { weather: WEATHERS.calm, seed: 5 }, time: 40 }, grid: { along: 1.25, across: 0.75, finest: 0.02 }, shares: ALL,
		sky: { name: 'clear', way: 30 }, air: { far: 30000, colour: [ 0.23, 0.51, 0.72 ], height: 0.39, edge: 0.02, hides: 1, veil: [ 1, [ 0.035, 0.16, 0.44 ] ] }, water: SOUND,
		stones: { stack: [
			rock( [ - 68, 300, 0 ], [ 1.6, 2, 3.57 ], 20, 1, 0.22, 27 ), rock( [ - 94, 316, 0 ], [ 2, 1.5, 3.91 ], 200, 1, 0.22, 27 ), rock( [ - 4, 312, - 2 ], [ 1.8, 2, 3.23 ], 90, 1, 0.22, 27 ), rock( [ 48, 305, 0 ], [ 2.3, 2.2, 3.74 ], 250, 1, 0.22, 27 ),
			rock( [ 82, 305, 0 ], [ 1, 1, 0.36 ], 40, 1.4, 0.22 ), rock( [ - 34, 312, 0 ], [ 2, 0.7, 0.11 ], 0, 0, 0.22 ), rock( [ 44, 283, 0 ], [ 3, 0.8, 0.09 ], 8, 0, 0.22 ), rock( [ - 78, 270, 0 ], [ 1.8, 0.8, 0.12 ], 60, 0, 0.22 ),
		] },
	},
	/** the open sea from a cliff's height */
	open: {
		size: FILM, camera: north( 50, tip( 60, 184 ), 60 ), sea: { waves: { weather: WEATHERS.ocean, seed: 5 }, time: 40 }, grid: { along: 1.25, across: 0.75, finest: 0.01875 }, shares: ALL, whitecaps: { limit: 0.82, shares: [ 1, 1, 0.3, 0, 0 ] },
		sky: { name: 'clear', way: 48, height: 33, gain: 0.3 }, air: { far: 9000, colour: [ 0.182, 0.307, 0.502 ], height: 0.13, edge: 0.035, hides: 1, glow: [ 0.815, 1.286, 2.108 ], tight: 8, veil: [ 1, [ 0.153, 0.261, 0.437 ] ] }, water: { ...SEA, deep: [ 0.017, 0.042, 0.062 ] },
	},
	/** higher still, against the sun */
	sunward: {
		size: FILM, camera: north( 85, tip( 62, 125 ), 62, 7 ), sea: { waves: { weather: { ...WEATHERS.bright, ripple: 0.12, gain: 2 }, seed: 5 }, time: 40 }, grid: { along: 1.25, across: 0.75, finest: 0.03 }, shares: [ 1, 1, 1, - 1, - 1 ], whitecaps: { limit: 0.67, shares: [ 1, 1, 0.5, 0, 0 ] },
		sky: { name: 'clear', way: 86, height: 37, gain: 0.15 }, air: { far: 25000, colour: [ 0.3, 0.45, 0.75 ], height: 0.04, hides: 0.9, glow: [ 0.3, 0.25, 0.25 ], tight: 8, veil: [ 1, [ 0.09, 0.21, 0.5 ] ] }, water: { ...SEA, deep: [ 0.016, 0.03, 0.052 ] },
	},
	/** the open sea on a grey day: no glint anywhere, so that one looks into it */
	overcast: {
		size: FILM, camera: north( 17, 27, 55 ), sea: { waves: { weather: WEATHERS.grey, seed: 5 }, time: 40 }, grid: { along: 1.25, across: 0.75, finest: 0.012 }, shares: ALL,
		sky: { name: 'w-overcast', way: 100, gain: 0 }, air: { far: 9000, colour: [ 0.0436, 0.0425, 0.0471 ], glow: [ 0.0105, 0.008, 0.0041 ], tight: 2, height: 0.03, hides: 1 }, water: { ...SEA, deep: [ 0.009, 0.036, 0.04 ] },
	},
	/** a gale's sea from a low cliff's height, under rain */
	gale: {
		size: FILM, camera: north( 16, tip( 55, 250 ), 55 ), sea: { waves: { weather: WEATHERS.gale, seed: 5 }, time: 40 }, grid: { along: 1.25, across: 0.75, finest: 0.03 }, shares: ALL, whitecaps: { limit: 0.6, shares: [ 1, 1, 0.5, 0, 0 ] },
		sky: { name: 'w-rain', way: 100, gain: 0 }, air: { far: 2500, colour: [ 0.0916, 0.0866, 0.091 ], height: 0.05, hides: 1 }, water: GALE,
	},
	/** a lagoon as the sun goes down before one, stacks against the light */
	sunset: {
		size: FILM, camera: north( 3.2, tip( 45, 330 ), 45 ), sea: { waves: { weather: WEATHERS.evening, seed: 5 }, time: 40 }, grid: { along: 1.25, across: 0.75, finest: 0.015 }, shares: ALL,
		sky: { name: 'w-sunset', way: 93, height: 5 }, air: { far: 9000, colour: [ 0.0475, 0.0395, 0.0329 ], glow: [ 1.289, 0.708, 0.209 ], tight: 18, height: 0.03, hides: 1 }, water: SOUND,
		stones: { stack: [
			rock( [ - 98, 330, 0 ], [ 1.8, 1.7, 2.6 ], 20, 0.3, 0.3, 27 ), rock( [ - 58, 420, 0 ], [ 1.6, 1.5, 1.5 ], 200, 0.3, 0.3, 27 ), rock( [ 66, 350, - 2 ], [ 1.9, 2, 2.9 ], 90, 0.3, 0.3, 27 ), rock( [ 118, 330, 0 ], [ 2.3, 2.2, 3.4 ], 250, 0.3, 0.3, 27 ), rock( [ 40, 240, 0 ], [ 1, 0.8, 0.3 ], 40, 0.3, 0.3 ),
		] },
	},
	/** the open sea under a great moon */
	moonlit: {
		size: SCREEN, camera: north( 14, - 4.6, 75 ), sea: { waves: { weather: WEATHERS.night, seed: 5 }, time: 40 }, grid: { along: 1.25, across: 0.75, finest: 0.012 }, shares: ALL,
		sky: { name: 'w-great-moon', way: 90 }, air: { far: 20000, colour: [ 0.0025, 0.0027, 0.0037 ], glow: [ 0.0239, 0.0199, 0.0185 ], tight: 2, height: 0.02, hides: 1 }, water: { ...SEA, deep: [ 0.012, 0.036, 0.058 ] },
	},
	/** a fresh wind on the open sea: its foam in streaks and old nets, small waves all over the backs of the large ones */
	whitecaps: {
		size: FILM, camera: north( 26, 27, 52, 8 ), sea: { waves: { weather: WEATHERS.fresh, seed: 5 }, time: 40 }, grid: { along: 1.25, across: 0.75, finest: 0.015 }, shares: [ 1, 1, 1, - 1, - 1 ], whitecaps: { limit: 0.66, shares: [ 1, 1, 0.5, 0, 0 ] },
		sky: { name: 'clear', way: 124, height: 42, gain: 0.25 }, air: { far: 9000, colour: [ 0.182, 0.307, 0.502 ], height: 0.13, edge: 0.035, hides: 1 }, water: { ...SEA, deep: [ 0.014, 0.05, 0.095 ] },
	},
	/** a swell seen from the water, long and round, without foam */
	swell: {
		size: FILM, camera: north( 2.5, tip( 45, 150 ), 45 ), sea: { waves: { weather: WEATHERS.rolling, seed: 5 }, time: 40 }, grid: { along: 1.25, across: 0.75, finest: 0.006 }, shares: ALL,
		sky: { name: 'w-cloudy-day', way: 230 }, air: CLOUDY, water: { ...SEA, deep: [ 0.014, 0.04, 0.062 ] },
	},
	/** the low sun ahead, from as near as a swimmer: white where it stands, the near waves black-green */
	sunnear: {
		size: FILM, camera: north( 1.3, tip( 50, 190 ), 50 ), sea: { waves: { weather: WEATHERS.night, seed: 8 }, time: 40 }, grid: { along: 1.25, across: 0.75, finest: 0.006 }, shares: ALL,
		sky: { name: 'low', way: 84, height: 17 }, air: LOW, water: { ...SEA, deep: [ 0.009, 0.03, 0.034 ] },
	},
	/** two boats and a whale's back on the open sea, and what they leave in it */
	wake: {
		size: FILM, camera: { at: [ 0, - 10, 50 ], to: [ 0, 34, 0 ], fov: 50 }, sea: { shore: 'wake', look: { cover: { white: 0.3, one: 0.9, heaped: 8, whole: 0.9, edge: 1, air: 0.15, grainy: 0.7, holed: 2, ragged: 0.03, grains: 0.1 }, thick: 0.02, lumps: 0.08, heads: 0.6, rim: 8, carries: 0.02 } },
		grid: { step: 0.04 }, shares: ALL, sky: { name: 'clear', way: 150, height: 58 }, air: BARE, water: { ...SEA, deep: [ 0.003, 0.016, 0.026 ] },
		stones: { boulder0: [
			...GOING.map( ( one ) => one( 54 ) ).map( ( { at: [ x, y ], way, long, wide }, i ) => i < 2 ? rock( [ x, y, - 0.35 ], [ 2.5 * long, 2.4 * wide, 2 ], Math.atan2( way[ 1 ], way[ 0 ] ) / D, 0, 1.4 ) : rock( [ x, y, - 1.8 ], [ 16, 8, 4.9 ], Math.atan2( way[ 1 ], way[ 0 ] ) / D, 0, 1.8 ) ),
			// (and its calf, all of it under water)
			rock( [ 4, 35, - 1.5 ], [ 7.5, 2.6, 2 ], 40, 0, 2.6 ),
		] },
	},
	/** the open sea from straight above, the sun behind: single points of light in strings along the waves */
	glints: {
		size: FILM, camera: { at: [ 0, 0, 42 ], to: [ 0, 14, 0 ], fov: 50 }, sea: { waves: { weather: { ...WEATHERS.grey, ripple: 0.06, swell: [ 1.1, 5, 60 * D, 8 ] }, seed: 5 }, time: 40 }, grid: { step: 0.03 }, shares: [ 1, 1, 1, 1, - 1 ],
		sky: { name: 'clear', way: 160, height: 66, gain: 0.3 }, air: BARE, water: { ...SEA, deep: [ 0.003, 0.014, 0.024 ] },
	},
	/** clear water over pale sand, from a few metres up */
	shallow: {
		size: FILM, camera: north( 6.4, 50, 45 ), sea: { waves: { weather: WEATHERS.lagoon, seed: 5 }, time: 40 }, grid: { along: 1.25, across: 0.75, finest: 0.0075 }, shares: ALL, bed: { name: 'shallow', size: 1.6, blur: 0.007 },
		sky: { name: 'noon', way: 320 }, air: BARE, water: REEF,
	},
	/** shallows at night whose ground shines: the light comes up through the ripples, the water itself is black */
	glowing: {
		size: FILM, camera: { at: [ 0, 20, 3.4 ], to: [ 0, 120, - 23.4 ], fov: 52 }, sea: { waves: { weather: { ...WEATHERS.evening, ripple: 0.09, gain: 1.4 }, seed: 5 }, time: 40 }, grid: { along: 1.25, across: 0.75, finest: 0.008 }, shares: ALL, bed: { name: 'bay', size: 2, blur: 0.1 }, vines: [ 0.27, 0.46, 4.5, 0.17 ],
		sky: { name: 'w-great-moon', way: 250 }, air: { far: 20000, colour: [ 0.0025, 0.0027, 0.0037 ], height: 0.02, hides: 1 }, water: { ...REEF, deep: [ 0.006, 0.03, 0.04 ] },
		stones: { stack: [ rock( [ - 7, 44, - 1.5 ], [ 0.12, 0.12, 0.42 ], 20, 1, 0.3 ), rock( [ 6.5, 37, - 1.5 ], [ 0.13, 0.12, 0.42 ], 140, 1, 0.3 ), rock( [ 15, 53, - 1.5 ], [ 0.2, 0.2, 0.5 ], 60, 1, 0.3 ), rock( [ - 19, 60, - 1.5 ], [ 0.24, 0.2, 0.6 ], 250, 1, 0.3 ), rock( [ 1, 72, - 1.5 ], [ 0.25, 0.3, 0.6 ], 300, 1, 0.3 ) ], crag: [ rock( [ 0, 105, - 3 ], [ 6, 1, 0.7 ], 0, 1, 0.3 ) ] },
	},
	/** torches on a dark shore, and each one's broken line in the water */
	fires: {
		size: FILM, camera: north( 1.6, 4.6, 40 ), sea: { waves: { weather: { ...WEATHERS.evening, ripple: 0.07, gain: 1.2 }, seed: 5 }, time: 40 }, grid: { along: 1.25, across: 0.75, finest: 0.006 }, shares: ALL,
		sky: { name: 'w-great-moon', way: 250 }, air: { far: 20000, colour: [ 0.0025, 0.0027, 0.0037 ], height: 0.02, hides: 1 }, water: { ...REEF, deep: [ 0.006, 0.03, 0.04 ] },
		stones: {
			crag: [ rock( [ 6, 95, - 1 ], [ 4, 1, 0.16 ], 0, 1, 0.5 ) ],
			boulder0: TORCHES.flatMap( ( [ x, y, high ], i ) => [ rock( [ x, y, high ], [ 0.13, 0.13, 0.32 + 0.1 * ( i % 3 ) ], 77 * i, 0, 1, undefined, [ 6, 2.3, 0.6 ] ), rock( [ x, y, - 0.5 ], [ 0.1, 0.1, high + 0.5 ], 31 * i, 0, 0.3 ) ] ),
		},
	},
	/** coral through the water, from no height: the ripples cut it into pieces and leave it its colours; farther off the sky lies over it */
	coral: {
		size: FILM, camera: north( 8, 34, 58 ), sea: { waves: { weather: { ...WEATHERS.inside, wind: 4, ripple: 0.14, gain: 1.1, patch: 12, gust: 0.5 }, seed: 5 }, time: 40 }, grid: { along: 1.25, across: 0.75, finest: 0.01 }, shares: ALL, bed: { name: 'coral', size: 2, blur: 0.02 },
		sky: { name: 'clear', way: 215, height: 58 }, air: BARE, water: { ...REEF, absorb: [ 0.18, 0.075, 0.045 ], deep: [ 0.008, 0.055, 0.066 ] },
	},
	/** a lagoon from high up, the sun ahead: a shelf of sand, a deep basin, reef between */
	lagoon: {
		size: FILM, camera: north( 72, 22, 55 ), sea: { waves: { weather: { ...WEATHERS.inside, ripple: 0.06, gain: 1.2 }, seed: 5 }, time: 40 }, grid: { along: 1.25, across: 0.75, finest: 0.03 }, shares: [ 1, 1, 1, - 1, - 1 ], bed: { name: 'lagoon', size: 2, blur: 0.04 }, shaded: [ - 230, 40, 230, 460 ],
		sky: { name: 'noon', way: 80, height: 50 }, air: { far: 12000, ...OVER_REEF }, water: { ...REEF, deep: [ 0.03, 0.105, 0.125 ] },
		stones: { stack: [
			rock( [ - 43, 212, - 4 ], [ 0.75, 0.75, 1.15 ], 20, 1, 0.7, 27 ), rock( [ - 4, 252, - 4 ], [ 1.6, 1.4, 1.9 ], 200, 1, 0.7, 27 ), rock( [ 40, 246, - 8 ], [ 2, 1.8, 2.1 ], 90, 1, 0.7, 27 ), rock( [ 96, 240, - 9 ], [ 1.2, 0.9, 0.4 ], 250, 1.2, 0.7 ), rock( [ 122, 252, - 9 ], [ 1.6, 0.9, 0.36 ], 30, 1.2, 0.7 ),
			rock( [ - 112, 262, - 3 ], [ 1.6, 1.3, 0.8 ], 310, 1.2, 0.7, 20 ), rock( [ 16, 196, - 4 ], [ 0.75, 0.5, 0.17 ], 10, 0.3, 0.7 ), rock( [ 34, 214, - 5 ], [ 1.9, 0.5, 0.19 ], 70, 0.3, 0.7 ), rock( [ 38, 122, - 12 ], [ 0.9, 0.8, 0.62 ], 130, 1.8, 0.7, 9 ), rock( [ - 190, 380, - 4 ], [ 5, 2.6, 3.1 ], 40, 1, 0.7, 40 ),
			rock( [ - 96, 400, - 4 ], [ 5, 2.4, 3 ], 170, 1, 0.7, 40 ), rock( [ 6, 410, - 4 ], [ 5.5, 2.6, 3.2 ], 290, 1, 0.7, 40 ), rock( [ 108, 402, - 6 ], [ 5, 2.8, 3 ], 10, 1, 0.7, 40 ), rock( [ 200, 380, - 6 ], [ 5, 2.6, 3.2 ], 220, 1, 0.7, 40 ), rock( [ 176, 262, - 9 ], [ 3.4, 3, 2.8 ], 120, 1, 0.7, 40 ),
		] },
	},
	/** a calm lagoon from a swimmer's height above it, over three metres of water: the ripples dark, the water between them lit from below */
	calm: {
		size: FILM, camera: { at: [ - 90, 90, 2.4 ], to: [ - 90, 190, 2.4 - 100 * Math.tan( tip( 40, 190 ) * D ) ], fov: 40 }, sea: { waves: { weather: { ...WEATHERS.lagoon, ripple: 0.16, narrow: 0.8, gain: 1.1, gust: 0.6, patch: 9 }, seed: 5 }, time: 40 }, grid: { along: 1.25, across: 0.75, finest: 0.006 }, shares: ALL, bed: { name: 'lagoon', size: 2, blur: 0.04 },
		sky: { name: 'clear', way: 210 }, air: { far: 9000, colour: [ 0.5465, 0.7093, 0.8266 ], glow: [ 1.4732, 1.5308, 1.4402 ], tight: 3, height: 0.04, hides: 1 }, water: { ...REEF, deep: [ 0.016, 0.082, 0.118 ] },
	},
	/** the same from a flier's height, against the sun: points of light over sand and reef */
	glitter: {
		size: FILM, camera: { at: [ 74, 200, 17 ], to: [ 74, 234, - 3 ], fov: 45 }, sea: { waves: { weather: { ...WEATHERS.inside, ripple: 0.3, gain: 2 }, seed: 5 }, time: 40 }, grid: { along: 1.25, across: 0.75, finest: 0.012 }, shares: ALL, bed: { name: 'lagoon', size: 2, blur: 0.04 },
		sky: { name: 'noon', way: 86, height: 52 }, air: { far: 12000, ...OVER_REEF }, water: { ...REEF, deep: [ 0.03, 0.105, 0.125 ] },
	},
	/** the edge of a reef flat from straight above, from white sand to the deep */
	flat: {
		size: FILM, camera: { at: [ - 18, 176, 78 ], to: [ - 18, 184, 0 ], fov: 52 }, sea: { waves: { weather: { ...WEATHERS.inside, ripple: 0.2, gain: 1.2 }, seed: 5 }, time: 40 }, grid: { step: 0.0525 }, shares: [ 1, 1, 1, 1, - 1 ], bed: { name: 'lagoon', size: 2, blur: 0.04 },
		sky: { name: 'noon', way: 60, height: 62 }, air: BARE, water: { ...REEF, deep: [ 0.03, 0.105, 0.125 ] },
	},
	/** from a sand bank under a foot of water out to a turquoise bowl with rocks in it */
	bay: {
		size: FILM, camera: north( 25, 21, 50 ), sea: { waves: { weather: { ...WEATHERS.bay, ripple: 0.06, gain: 0.8 }, seed: 5 }, time: 40 }, grid: { along: 1.25, across: 0.75, finest: 0.03 }, shares: [ 1, 1, 1, 1, - 1 ], bed: { name: 'bay', size: 2, blur: 0.1 }, shaded: [ - 80, 0, 80, 150 ],
		sky: { name: 'noon', way: 160 }, air: { far: 6000, ...OVER_REEF }, water: REEF,
		stones: Object.fromEntries( [ 0, 1, 2 ].map( ( i ) => [ `boulder${ i }`, BAY_STONES.filter( ( _, k ) => k % 3 === i ).map( ( [ x, y, z, width, tall, turn ] ) => rock( [ x, y, z ], [ width, width * 0.8, tall ], turn, 0, 1.5 ) ) ] ) ),
	},
	/** a beach from straight above: rows of surf, the last wash, wet sand */
	beach: {
		size: SCREEN, camera: { at: [ 0, - 9, 43 ], to: [ 0, - 9.01, 0 ], fov: 69.8 }, grid: { step: 0.02 }, shares: ALL, bed: { name: 'beach', split: false, clouds: 0.3 },
		sea: { shore: 'be16', look: { cover: { white: 0.3, one: 0.85, heaped: 6, whole: 0.55, air: 0.15 }, thick: 0.02, lumps: 0.12, heads: 1.25, rim: 20, crumbs: { cell: 0.0125, share: 0.97 }, carries: 0.004, creeps: 0.3, damp: 0.85 } },
		sky: { name: 'overcast', way: 60 }, air: BARE, water: SURF,
	},
	/** the cove as the game sees it, from near by, from the middle and from high up */
	cove: above( 23, 38, [ 31, 37 ], 62, [ 1, 1, 1, 1, - 1 ], { cell: 0.0125, share: 0.9 } ),
	cove_middle: above( 56, 42, [ 5, 20 ], 80, [ 1, 1, 1, - 1, - 1 ] ),
	cove_high: above( 150, 50, [ 2, 8 ], 94, [ 1, 1, 1, - 1, - 1 ] ),
	/** a swell that breaks on a reef's ribs of rock */
	reef: {
		size: FILM, camera: { at: [ 9, - 9, 17 ], to: [ - 1, 32, 0 ], fov: 45 }, grid: { along: 2, across: 1.4, finest: 0.03 }, shares: [ 1, 1, 1, 1, - 1 ], bed: { name: 'reef', split: false },
		sea: { shore: 'sr21', look: { cover: { white: 0.25, one: 0.85, heaped: 10, air: 0.2, whole: 1, edge: 1, grainy: 0.7, holed: 2, ragged: 0.03, grains: 0.08 }, thick: 0.03, lumps: 0.12, heads: 1.25, rim: 14, crumbs: { cell: 0.015, share: 0.95 }, carries: 0.02 }, flying: { least: 0.002, mist: { from: [ - 40, - 8, - 2 ], to: [ 24, 90, 16 ], cell: 0.12, veil: 0.005, spreads: 0.35, grows: 0.35, fades: 0.9 } } },
		sky: { name: 'clear', way: 215, height: 45 }, air: { far: 3000, colour: [ 2.6, 3.2, 3.5 ], height: 0.25, edge: 0.1, hides: 0.8, veil: [ 0.8, [ 0.6, 0.95, 1.35 ] ] }, water: OUTER,
	},
	/** waves that climb a low shelf of rock and drain off it, the sun low */
	ledge: {
		size: FILM, camera: { at: [ 4, - 15, 15 ], to: [ - 0.8, 0.4, 0 ], fov: 40 }, grid: { step: 0.0125 }, shares: ALL, bed: { name: 'ledge', split: false, clouds: 0.3 },
		sea: { shore: 'le31', look: { cover: { white: 0.3, one: 0.9, heaped: 22, whole: 1, edge: 1, air: 0.12, grainy: 0.6, holed: 2, ragged: 0.005, grains: 0.03 }, thick: 0.004, lumps: 0.04, heads: 0.35, rim: 8, crumbs: { cell: 0.004, share: 0.3 }, carries: 0.004 }, flying: { least: 0.0015, mist: { from: [ - 12.2, - 6.8, - 0.6 ], to: [ 8, 9.6, 3.4 ], cell: 0.06, veil: 0.0007, spreads: 0.15, grows: 0.2, fades: 0.7 } } },
		sky: { name: 'low', way: 166, height: 27, gain: 1.6 }, air: { far: 60000, colour: [ 7, 8.4, 9.4 ], height: 0.45, edge: 0.08, hides: 1, veil: [ 1, [ 0.3, 0.6, 1.1 ] ] }, water: KELP,
	},
};

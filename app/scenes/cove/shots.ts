// The places and the light in which the new sea is judged: the same waves, sky and camera as in the pictures that Blender takes of it.
import { ALL, WEATHERS, type AirKind, type Breaking, type Camera, type FanOptions, type Shares, type Vec, type WaterKind, type WavesOptions } from '../../../packages/render/sea/index.ts';
import type { Copy } from './Stones.ts';

export interface Shot {
	size: readonly [ number, number ];
	camera: Camera;
	waves: WavesOptions;
	/** the moment, seconds */
	time: number;
	grid: FanOptions;
	/** how much of each tile the grid carries; one below nothing is read for each pixel */
	shares: Shares;
	/** a photograph by its name; which way the sun stands, degrees from the east to the north; how high, if not as in the photograph; how much of its light the cloud lets through */
	sky: { name: string; way: number; height?: number; gain?: number };
	air: AirKind;
	water: WaterKind;
	/** what breaks on the open sea */
	whitecaps?: Breaking;
	/** the ground under it (a file of the lab's), the cells of the light's net on it in the ground's own, and how a line of the net blurs with depth */
	bed?: { name: string; size?: number; blur: number };
	/** within which box the stones shade it ( west, south, east, north ) */
	shaded?: readonly [ number, number, number, number ];
	stones?: Readonly<Record<string, readonly Copy[]>>;
}

const FILM = [ 1920, 806 ] as const, D = Math.PI / 180;
/** From so high over the still water, looking north and down by so many degrees. */
const north = ( high: number, down: number, fov: number, roll?: number ): Camera => ( { at: [ 0, 0, high ], to: [ 0, 100, high - 100 * Math.tan( down * D ) ], fov, roll } );
/** How far down a camera looks that has the horizon in a row of a film's still. */
const tip = ( fov: number, row: number ) => Math.atan( ( FILM[ 1 ] / 2 - row ) * Math.tan( fov * D / 2 ) / ( FILM[ 0 ] / 2 ) ) / D;

/** The open sea's water; how much light it sends back is another number under every sky. */
const SEA = { absorb: [ 0.3, 0.062, 0.022 ], fill: [ 0.6, 0.12, 0.045 ] } as const;
/** The clear water inside a reef: one water gives the colours of three stills at depths from 0.8 to 20 m. */
const REEF = { absorb: [ 0.174, 0.083, 0.039 ], fill: [ 0.49, 0.23, 0.37 ], deep: [ 0.018, 0.091, 0.090 ] } as const;
const OVER_REEF = { colour: [ 0.8, 1.25, 1.7 ], height: 0.05, hides: 0.6 } as const;
/** No air to speak of: so near that it counts for nothing. */
const BARE: AirKind = { far: 1e12, colour: [ 0, 0, 0 ], height: 0.05, hides: 0 };
/** Where the bay's rocks stand: east, north, foot, width, height, turn. */
const BAY_STONES = [ [ - 33, 76, - 1.4, 5.5, 4.4, 95 ], [ - 27, 73, - 1.4, 4.4, 4.2, 60 ], [ - 21, 71, - 1.6, 5, 3.9, 150 ], [ - 30, 68, - 1.5, 3.8, 3.2, 10 ], [ - 23, 65, - 1.7, 4.2, 3.5, 200 ], [ - 17, 67, - 1.6, 3, 2.8, 280 ], [ - 13, 70, - 1.5, 3.2, 2.7, 330 ], [ - 31, 58, - 1.6, 4, 3.2, 40 ], [ - 25, 56, - 1.8, 3.4, 2.8, 120 ], [ - 20, 58, - 1.6, 2.4, 2.3, 230 ], [ - 35, 62, - 1.4, 3.6, 3, 300 ], [ 22, 43, - 0.8, 1.5, 1.6, 20 ], [ 23.4, 42.4, - 0.7, 1.1, 1.3, 140 ], [ 21, 44, - 0.8, 0.9, 1.2, 250 ], [ - 50, 110, - 1, 5, 3.4, 80 ], [ - 43, 113, - 0.9, 4, 3, 190 ], [ 40, 112, - 0.8, 6, 4.2, 30 ], [ 48, 114, - 0.8, 5, 3.6, 160 ] ] as const;
/** Between a reef's water and the open sea's, among the stacks. */
const SOUND: WaterKind = { absorb: [ 0.25, 0.08, 0.034 ], fill: [ 0.5, 0.25, 0.3 ], deep: [ 0.0015, 0.0145, 0.031 ] };

const rock = ( at: Vec, scale: Vec, turn: number, moss: number, light: number, wood?: number ): Copy => ( { at, scale, turn, moss, light, wood } );

export const SHOTS: Readonly<Record<string, Shot>> = {
	/** a sound that lies almost still, with the stacks that stand round it */
	mirror: {
		size: FILM, camera: north( 4.3, 1.94, 35 ), waves: { weather: WEATHERS.calm, seed: 5 }, time: 40, grid: { along: 3.5, across: 1.5, finest: 0.02, longest: 0.15, reach: 340 }, shares: ALL,
		sky: { name: 'clear', way: 30 }, air: { far: 30000, colour: [ 0.23, 0.51, 0.72 ], height: 0.39, edge: 0.02, hides: 1, veil: [ 1, [ 0.035, 0.16, 0.44 ] ] }, water: SOUND,
		stones: { stack: [
			rock( [ - 68, 300, 0 ], [ 1.6, 2, 3.57 ], 20, 1, 0.22, 27 ), rock( [ - 94, 316, 0 ], [ 2, 1.5, 3.91 ], 200, 1, 0.22, 27 ), rock( [ - 4, 312, - 2 ], [ 1.8, 2, 3.23 ], 90, 1, 0.22, 27 ), rock( [ 48, 305, 0 ], [ 2.3, 2.2, 3.74 ], 250, 1, 0.22, 27 ),
			rock( [ 82, 305, 0 ], [ 1, 1, 0.36 ], 40, 1.4, 0.22 ), rock( [ - 34, 312, 0 ], [ 2, 0.7, 0.11 ], 0, 0, 0.22 ), rock( [ 44, 283, 0 ], [ 3, 0.8, 0.09 ], 8, 0, 0.22 ), rock( [ - 78, 270, 0 ], [ 1.8, 0.8, 0.12 ], 60, 0, 0.22 ),
		] },
	},
	/** the open sea from a cliff's height */
	open: {
		size: FILM, camera: north( 50, tip( 60, 184 ), 60 ), waves: { weather: WEATHERS.ocean, seed: 5 }, time: 40, grid: { along: 2.5, across: 1.4, finest: 0.01875 }, shares: ALL, whitecaps: { limit: 0.82, shares: [ 1, 1, 0.3, 0, 0 ] },
		sky: { name: 'clear', way: 48, height: 33, gain: 0.3 }, air: { far: 9000, colour: [ 0.182, 0.307, 0.502 ], height: 0.13, edge: 0.035, hides: 1, glow: [ 0.815, 1.286, 2.108 ], tight: 8, veil: [ 1, [ 0.153, 0.261, 0.437 ] ] }, water: { ...SEA, deep: [ 0.017, 0.042, 0.062 ] },
	},
	/** higher still, against the sun */
	sunward: {
		size: FILM, camera: north( 85, tip( 62, 125 ), 62, 7 ), waves: { weather: { ...WEATHERS.bright, ripple: 0.12, gain: 2 }, seed: 5 }, time: 40, grid: { along: 2.5, across: 1.5, finest: 0.03 }, shares: [ 1, 1, 1, - 1, - 1 ], whitecaps: { limit: 0.67, shares: [ 1, 1, 0.5, 0, 0 ] },
		sky: { name: 'clear', way: 86, height: 37, gain: 0.15 }, air: { far: 25000, colour: [ 0.3, 0.45, 0.75 ], height: 0.04, hides: 0.9, glow: [ 0.3, 0.25, 0.25 ], tight: 8, veil: [ 1, [ 0.09, 0.21, 0.5 ] ] }, water: { ...SEA, deep: [ 0.016, 0.03, 0.052 ] },
	},
	/** clear water over pale sand, from a few metres up */
	shallow: {
		size: FILM, camera: north( 6.4, 50, 45 ), waves: { weather: WEATHERS.lagoon, seed: 5 }, time: 40, grid: { along: 2, across: 1.5, finest: 0.0075 }, shares: ALL, bed: { name: 'shallow', size: 1.6, blur: 0.007 },
		sky: { name: 'noon', way: 320 }, air: BARE, water: REEF,
	},
	/** a lagoon from high up, the sun ahead: a shelf of sand, a deep basin, reef between */
	lagoon: {
		size: FILM, camera: north( 72, 22, 55 ), waves: { weather: { ...WEATHERS.inside, ripple: 0.06, gain: 1.2 }, seed: 5 }, time: 40, grid: { along: 2, across: 1.4, finest: 0.03 }, shares: [ 1, 1, 1, - 1, - 1 ], bed: { name: 'lagoon', size: 2, blur: 0.04 }, shaded: [ - 230, 40, 230, 460 ],
		sky: { name: 'noon', way: 80, height: 50 }, air: { far: 12000, ...OVER_REEF }, water: { ...REEF, deep: [ 0.03, 0.105, 0.125 ] },
		stones: { stack: [
			rock( [ - 43, 212, - 4 ], [ 0.75, 0.75, 1.15 ], 20, 1, 0.7, 27 ), rock( [ - 4, 252, - 4 ], [ 1.6, 1.4, 1.9 ], 200, 1, 0.7, 27 ), rock( [ 40, 246, - 8 ], [ 2, 1.8, 2.1 ], 90, 1, 0.7, 27 ), rock( [ 96, 240, - 9 ], [ 1.2, 0.9, 0.4 ], 250, 1.2, 0.7 ), rock( [ 122, 252, - 9 ], [ 1.6, 0.9, 0.36 ], 30, 1.2, 0.7 ),
			rock( [ - 112, 262, - 3 ], [ 1.6, 1.3, 0.8 ], 310, 1.2, 0.7, 20 ), rock( [ 16, 196, - 4 ], [ 0.75, 0.5, 0.17 ], 10, 0.3, 0.7 ), rock( [ 34, 214, - 5 ], [ 1.9, 0.5, 0.19 ], 70, 0.3, 0.7 ), rock( [ 38, 122, - 12 ], [ 0.9, 0.8, 0.62 ], 130, 1.8, 0.7, 9 ), rock( [ - 190, 380, - 4 ], [ 5, 2.6, 3.1 ], 40, 1, 0.7, 40 ),
			rock( [ - 96, 400, - 4 ], [ 5, 2.4, 3 ], 170, 1, 0.7, 40 ), rock( [ 6, 410, - 4 ], [ 5.5, 2.6, 3.2 ], 290, 1, 0.7, 40 ), rock( [ 108, 402, - 6 ], [ 5, 2.8, 3 ], 10, 1, 0.7, 40 ), rock( [ 200, 380, - 6 ], [ 5, 2.6, 3.2 ], 220, 1, 0.7, 40 ), rock( [ 176, 262, - 9 ], [ 3.4, 3, 2.8 ], 120, 1, 0.7, 40 ),
		] },
	},
	/** from a sand bank under a foot of water out to a turquoise bowl with rocks in it */
	bay: {
		size: FILM, camera: north( 25, 21, 50 ), waves: { weather: { ...WEATHERS.bay, ripple: 0.06, gain: 0.8 }, seed: 5 }, time: 40, grid: { along: 2.5, across: 1.5, finest: 0.03 }, shares: [ 1, 1, 1, 1, - 1 ], bed: { name: 'bay', size: 2, blur: 0.1 }, shaded: [ - 80, 0, 80, 150 ],
		sky: { name: 'noon', way: 160 }, air: { far: 6000, ...OVER_REEF }, water: REEF,
		stones: Object.fromEntries( [ 0, 1, 2 ].map( ( i ) => [ `boulder${ i }`, BAY_STONES.filter( ( _, k ) => k % 3 === i ).map( ( [ x, y, z, width, tall, turn ] ) => rock( [ x, y, z ], [ width, width * 0.8, tall ], turn, 0, 1.5 ) ) ] ) ),
	},
};

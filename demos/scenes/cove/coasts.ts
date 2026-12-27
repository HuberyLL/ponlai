// The cove's shores as they are run from rest here, not taken as the lab has kept them (Saved.ts): their waves, their water, their foam.
// Only the ground is a file, heights under the water's cells and under the foam's (the lab's recipes.py).
import { Breakers, Waves, WEATHERS, type WaterBody, type BreakersOptions, type FoamOptions, type Kernels, type ShoreOptions, type SeaWeather } from '../../../packages/render/sea/index.ts';

interface Begun extends Omit<BreakersOptions, 'shore' | 'ground' | 'ride'> {
	/** the waves that come in, all one way: how deep the sea is outside, and the wind and the swell there */
	waves: { way: number; depth: number; weather: Partial<SeaWeather>; swell: readonly [ height: number, period: number, spread: number ] };
	shore: Omit<ShoreOptions, 'bed'>;
	/** how fast a front runs, m/s */
	pace: number;
	/** the seconds of the water alone, until its waves have come in; and of all of it until the picture */
	before: number;
	till: number;
	/** no ground is in reach: it lies as deep everywhere as the sea outside, and there is no file of it */
	open?: boolean;
}

const D = Math.PI / 180;
/** The shortest wave that one layer of water carries at its own pace, within a few parts in a hundred, is about twice as long as the water is deep. */
const carried = ( depth: number ) => Math.max( 6.5, 1.9 * depth );

/** Foam that a gentle swell leaves on sand: long lines, a net that opens, a film. */
const GENTLE = { yields: 0.026, rise: 4.5, largest: 3, lean: 0.1, long: 1.2, streak: 4, pace: 0.9, subs: 4, weak: 1.5, burst: 0.2, thin: 5, spread: 0.35, sharp: 1, keep: 1, swept: 2, calm: 1, press: 0.0008, broad: 5, filmy: 0.3, slip: 0.4, drags: 2.2 } as const;

const COVE = {
	waves: { way: 97, depth: 11, weather: { wind: 6, gain: 1, ripple: 0.035, narrow: 1.5 }, swell: [ 1, 6.5, 8 ] },
	shore: { corner: [ - 120, - 70 ], cells: [ 960, 640 ], cell: 0.25, sides: [ 0, 0, 1, 0 ], rim: 12, rough: 0.022, soak: 0.001, shallow: 0.1 },
	pace: 3.132, carry: { lip: 0.5, film: 6, ragged: 0.5, uneven: 0.08, torn: 0.08, beats: 0.0003, rubs: 0.01 },
	spray: { count: 6e5, least: 1.2, throws: 2000, jet: 2, strand: 0.6, large: 0.012, small: 0.001 },
	before: 60, till: 44,
} as const;
const coveFoam = ( corner: readonly [ number, number ], cells: readonly [ number, number ], cell: number ): FoamOptions => ( { ...GENTLE, corner, cells, cell, smallest: Math.max( 0.05, 2.5 * cell ) } );

/** Foam on the open sea: broad whirls, streaks and old nets. */
const OPEN = { yields: 0.05, burst: 0.7, rise: 1.5, smallest: 0.22, largest: 5, lean: 0.1, long: 2, weak: 1.5, grain: 0.25, spread: 0.35, sharp: 1, pace: 0.9, swept: 2, calm: 0.5, subs: 2, rides: 4 } as const;
/** Something that goes straight on, or round in a ring so many metres wide ( to its left; below nothing to its right ), and at a moment is at a place, heading some way ( degrees from the east ). */
const going = ( when: number, at: readonly [ number, number ], degrees: number, speed: number, kind: Omit<WaterBody, 'at' | 'way'>, ring = 1e6 ) => ( time: number ): WaterBody => {

	const a = degrees * D, b = a + speed * ( time - when ) / ring;
	return { ...kind, at: [ at[ 0 ] + ring * ( Math.sin( b ) - Math.sin( a ) ), at[ 1 ] - ring * ( Math.cos( b ) - Math.cos( a ) ) ], way: [ Math.cos( b ), Math.sin( b ) ] };

};
const BOAT = { long: 3.4, wide: 1.1, draft: 0.45, jet: 3, air: 0.45, stir: 3, bow: 0.3 }, WHALE = { long: 2.8, wide: 1.5, draft: 0.3, jet: 0.6, air: 0.07, stir: 0.5, bow: 0.6 };
export const GOING = [ going( 54, [ 13, 42 ], 100, 8.5, { ...BOAT, seed: 1 } ), going( 54, [ - 15, 29 ], 62, 7.5, { ...BOAT, seed: 5 }, 46 ), going( 54, [ - 1, 45 ], 24, 2.2, { ...WHALE, seed: 9 } ) ];

const COASTS: Record<string, Begun> = {
	wake: {
		waves: { way: 128, depth: 15, weather: { wind: 6.5, age: 1.9, gain: 2, ripple: 0.09, narrow: 0.7, gust: 0.3, patch: 40 }, swell: [ 0.6, 5, 6 ] },
		shore: { corner: [ - 72, - 24 ], cells: [ 576, 512 ], cell: 0.25, sides: [ 1, 1, 1, 1 ], rim: 8, soak: 0 },
		foam: { ...OPEN, corner: [ - 68, - 20 ], cells: [ 2720, 2400 ], cell: 0.05 },
		ripples: { hits: 0, pushes: 0, thick: 1e-4, wears: 3e-4, heaves: 1, fine: 2, most: 0.8, hushed: 12 }, bodies: ( time ) => GOING.map( ( one ) => one( time ) ),
		pace: 5, before: 40, till: 14, open: true,
	},
	be16: {
		waves: { way: 88, depth: 4.408869960398453, weather: { wind: 4, gain: 1, ripple: 0.3 }, swell: [ 0.75, 5, 100 ] },
		shore: { corner: [ - 56, - 140 ], cells: [ 896, 1224 ], cell: 0.125, sides: [ 0, 0, 1, 0 ], rim: 18 },
		foam: { ...GENTLE, corner: [ - 31.232, - 29.4056 ], cells: [ 4880, 3352 ], cell: 0.0128, smallest: 0.05 },
		pace: 3, carry: { lip: 0.5, torn: 0.08, rubs: 0.01 }, crumbs: { count: 3e6, crowd: 60, life: 6, small: 0.01, large: 0.035, wander: 0.008 }, silt: { lifts: 1, scours: 14, sinks: 0.014 },
		before: 40, till: 26,
	},
	cv22l: { ...COVE, foam: coveFoam( [ 8, 14 ], [ 4216, 3432 ], 0.0128 ), crumbs: { count: 2e6, crowd: 60, life: 8, small: 0.01, large: 0.035, wander: 0.006 } },
	cv22: { ...COVE, foam: coveFoam( [ - 57, - 10 ], [ 5744, 3496 ], 0.02 ) },
	cv22h: { ...COVE, foam: coveFoam( [ - 118, - 48 ], [ 6736, 3136 ], 0.035 ) },
	sr21: {
		waves: { way: 166, depth: 8.5, weather: { wind: 11, gain: 1.6, ripple: 0.04, narrow: 1.5 }, swell: [ 2.8, 9, 14 ] },
		shore: { corner: [ - 28, - 14 ], cells: [ 296, 448 ], cell: 0.25, sides: [ 0, 1, 1, 1 ], rim: 12, rough: 0.03, soak: 0, shallow: 0.15 },
		foam: { corner: [ - 17, - 2 ], cells: [ 2992, 4784 ], cell: 0.0167, yields: 0.06, rise: 0.25, smallest: 0.06, largest: 4, lean: 0.1, long: 1.6, streak: 5, pace: 0.9, subs: 3, weak: 1.6, burst: 0.03, grain: 0.12, spread: 0.35, sharp: 1, keep: 0, swept: 2.6, calm: 0.3, rides: 3, slip: 0.2 },
		pace: 4.952, carry: { lip: 0.55, film: 8, air: 0.9, dry: 0.002, ragged: 0.03, beats: 0.0003 },
		spray: { count: 3.2e6, least: 1.8, throws: 9000, jet: 1.9, strand: 0.9, large: 0.012, small: 0.0015, wind: [ - 2, 0.6 ] }, crumbs: { count: 3e6, crowd: 60, life: 9, small: 0.012, large: 0.04, wander: 0.015 },
		before: 45, till: 72,
	},
	le31: {
		waves: { way: 132, depth: 4, weather: { wind: 7, age: 1.5, gain: 2, ripple: 0.06, narrow: 1 }, swell: [ 0.8, 7.5, 14 ] },
		shore: { corner: [ - 16, - 19 ], cells: [ 340, 320 ], cell: 0.1, sides: [ 0, 1, 1, 0 ], rim: 5, rough: 0.02, soak: 0 },
		foam: { corner: [ - 12.2, - 6.8 ], cells: [ 4040, 3272 ], cell: 0.005, yields: 0.04, rise: 3, smallest: 0.02, largest: 2, lean: 0.1, long: 1.5, streak: 4, pace: 0.45, subs: 4, weak: 1.5, burst: 0.12, thin: 5, grain: 0.02, spread: 0.35, sharp: 1, keep: 0, swept: 2, calm: 1.8, boil: 0.7, press: 0.0001, skin: 2e-6, rides: 3, slip: 0.2 },
		pace: 3.132, carry: { lip: 0.5, film: 6, air: 0.35, dry: 0.0008, ragged: 0.005, beats: 5e-5 },
		spray: { count: 2e6, least: 0.9, throws: 9000, jet: 2.2, strand: 0.35, large: 0.008, small: 0.0006 }, crumbs: { count: 2e6, crowd: 300, life: 12, small: 0.004, large: 0.016, wander: 0.004 },
		before: 30, till: 60.5,
	},
};

/** Whether a shore can only be run: the lab has kept none of it. */
export const runs = ( name: string ): boolean => COASTS[ name ]?.open ?? false;

/** A shore, run from rest until it is as in its picture, or until its foam has moved for so many seconds. */
export async function grow( kernels: Kernels, address: string, name: string, till?: number ): Promise<Breakers> {

	const begun = COASTS[ name ];
	if ( ! begun ) throw new Error( `cove: there is no shore ${ name }; there are ${ Object.keys( COASTS ).join( ', ' ) }` );
	const heights = async ( part: string ): Promise<Float32Array> => {

		const data: ArrayBuffer = await fetch( `${ address }shores/${ name }/${ part }` ).then( ( r ) => r.arrayBuffer() );
		return new Float32Array( data );

	};
	const { waves: { way: degrees, depth, weather, swell: [ height, period, spread ] }, shore, foam, pace, before, till: seconds, open, ...parts } = begun, way = degrees * D;
	const flat = ( [ w, h ]: readonly [ number, number ] ) => new Float32Array( w * h ).fill( - depth );
	const waves = await Waves.draw( kernels, { weather: { ...WEATHERS.trade, ...weather, way, swell: [ height, period, way, spread ] }, seed: 5, depth, cut: carried( depth ) } );
	const coast = new Breakers( kernels, waves, { ...parts, shore: { ...shore, bed: open ? flat( shore.cells ) : await heights( 'bed' ) }, foam: { ...foam, way, fades: 1 }, ground: open ? flat( foam.cells ) : await heights( 'ground' ), ride: [ pace * Math.cos( way ), pace * Math.sin( way ) ] } );
	return coast.start( before, till ?? seconds );

}

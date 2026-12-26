// The waters of the glade in numbers: how the brook runs, what fresh water is made of, how its foam and its ripples look.
import { WEATHERS, type Shares, type SurfLook, type Vec, type WaterKind } from '../../../packages/render/sea/index.ts';
import type { BrookKind } from './Basin.ts';

/** Clear water that has come through a wood: red dies first, as in the sea; and what the leaves have stained it with takes some of the blue. So it goes from clear to a pale green with depth. Hardly anything hangs in it. */
export const FRESH: WaterKind = { absorb: [ 0.325, 0.085, 0.11 ], fill: [ 0.8, 0.3, 0.3 ], deep: [ 0.006, 0.019, 0.011 ], milk: [ 0.36, 0.5, 0.48 ], thin: [ 0.62, 0.68, 0.68 ], over: [ 0.6, 0.63, 0.62 ], white: [ 0.84, 0.86, 0.86 ], shine: 1 };

/** The water of a pool that lies still among trees: the leaves have made it a weak tea. What they give it takes 1.2 of a ray's blue at 440 nm in a metre and less the longer the wave, by exp( -0.017 / nm ), over what water takes by itself; so what shines through is amber. */
export const TEA: WaterKind = { ...FRESH, absorb: [ 0.34, 0.3, 0.77 ], deep: [ 0.0055, 0.0055, 0.0018 ], milk: [ 0.45, 0.46, 0.32 ] };

/** The water of a river that has come through chalk, in its lagoon: fine white dust hangs in it and gives back what the water leaves of the light, a blue green. */
export const CHALK: WaterKind = { ...FRESH, absorb: [ 0.28, 0.06, 0.035 ], fill: [ 0.7, 0.28, 0.27 ], deep: [ 0.016, 0.105, 0.115 ], milk: [ 0.2, 0.55, 0.6 ], thin: [ 0.62, 0.78, 0.82 ], over: [ 0.62, 0.65, 0.65 ], white: [ 0.86, 0.88, 0.89 ] };

/** The sea's own water, left behind in shallow pools on the sand. */
export const SALT: WaterKind = { ...FRESH, absorb: [ 0.31, 0.065, 0.045 ], fill: [ 0.5, 0.2, 0.2 ], deep: [ 0.01, 0.045, 0.055 ], milk: [ 0.3, 0.5, 0.52 ] };

/** A water as it looks in a model so many times smaller than what it shows: a metre of it does what so many metres do. */
export const inModel = ( { absorb, fill, ...water }: WaterKind, size: number ): WaterKind => ( { ...water, absorb: scaled( absorb, size ), fill: scaled( fill, size ) } );
const scaled = ( [ r, g, b ]: Vec, by: number ): Vec => [ r * by, g * by, b * by ];

export const BROOK: BrookKind = {
	pools: [ [ - 0.6, 2.2 ] ],
	// (most of its water comes up in the pool itself, as it does where the ground is limestone)
	springs: [ { at: [ 2.5, 5.25 ], wide: 0.4, flow: 0.0045 }, { at: [ - 0.7, 6.1 ], wide: 0.4, flow: 0.0045 }, { at: [ - 1.4, 1.6 ], wide: 0.7, flow: 0.036 }, { at: [ 9.6, - 6 ], wide: 0.9, flow: - 0.6 } ],
	waves: { weather: { ...WEATHERS.trade, wind: 1.6, age: 3, way: 0.6, ripple: 0.05, narrow: 0.6, gain: 0.35, gust: 0.6, patch: 3, swell: [ 1e-4, 0.6, 0, 3 ] }, seed: 5 },
	cell: 0.035, small: 0.0175,
	// (its own short waves are the ripples: here the water moves by its weight alone, for by an upright stone a single layer's pressure makes currents out of nothing)
	shore: { dt: 1 / 240, rough: 0.035, shallow: 1e9, sweeps: 0, steepest: 1.5, squeezed: 1, calms: 0.004, falls: {} },
	foam: { yields: 0.05, rise: 1.2, smallest: 0.02, largest: 1.1, lean: 0.1, long: 1.4, streak: 4, pace: 0.5, subs: 3, weak: 1.5, burst: 2.2, thin: 5, grain: 0.03, spread: 0.35, full: 0.006, sharp: 1, keep: 0, swept: 2, calm: 1.6, boil: 0.7, press: 0.0002, skin: 2e-6, rides: 3, slip: 0.2 },
	carry: { lip: 0.5, film: 20, damp: 600, air: 0.4, dry: 0.0008, ragged: 0.01, beats: 3e-6, spats: 0.08, holds: 0.5, gouts: 1, spills: 4 },
	ripples: { drips: 0.3 },
	breath: { veil: 8e-5 },
};

/** The air over a pool that nothing runs into: next to none comes down between the trees. So little raises no short waves, and what comes from elsewhere has lost its own on the way: the pool only sways, about twice a second. */
export const CALM: BrookKind[ 'waves' ] = { ...BROOK.waves, weather: { ...WEATHERS.trade, wind: 2.4, age: 3, way: 0.6, ripple: 0.2, narrow: 0.3, gain: 0.003, gust: 0.6, patch: 3, swell: [ 1e-4, 0.6, 0, 3 ] } };

/** The two long tiles lie still: a pool has no swell. */
export const RIPPLES: Shares = [ 0, 0, 0, 1, - 1 ];

/** Water that tumbles stands higher by all the air that it holds (`bulk` × `thick` = 1), in lumps that go with it. */
export const LOOK: SurfLook = { cover: { white: 0.07, one: 0.9, heaped: 22, whole: 0.8, edge: 1, air: 0.03, grainy: 0.6, holed: 2, ragged: 0.004, grains: 0.02, strands: 0.7, bulk: 333, heads: 0.07 }, thick: 0.003, most: 40, lumps: 0, heads: 0.1, rim: 0.5, carries: 0.004 };

// The waters of the glade in numbers: how the brook runs, what fresh water is made of, how its foam and its ripples look.
import type { Vec } from '../../../packages/render/light/index.ts';
import { WEATHERS, type Shares, type SurfLook, type WaterKind, type SeaWeather } from '../../../packages/render/sea/index.ts';
import type { BrookKind } from './Basin.ts';

/** Clear water that has come through a wood: red dies first, as in the sea; and what the leaves have stained it with takes some of the blue. So it goes from clear to a pale green with depth. Hardly anything hangs in it. */
const FRESH: WaterKind = { absorb: [ 0.325, 0.085, 0.11 ], fill: [ 0.8, 0.3, 0.3 ], deep: [ 0.006, 0.019, 0.011 ], milk: [ 0.36, 0.5, 0.48 ], thin: [ 0.62, 0.68, 0.68 ], over: [ 0.6, 0.63, 0.62 ], white: [ 0.84, 0.86, 0.86 ], shine: 1 };

/** The water of a broad river: far fewer leaves have lain in so much of it, so it takes less of the blue, and what shines through is a blue green. */
const RIVER: WaterKind = { ...FRESH, absorb: [ 0.32, 0.075, 0.07 ], deep: [ 0.006, 0.024, 0.021 ] };

/** The water of a pool that lies still among trees: the leaves have made it a weak tea. What they give it takes 1.2 of a ray's blue at 440 nm in a metre and less the longer the wave, by exp( -0.017 / nm ), over what water takes by itself; so what shines through is amber. */
const TEA: WaterKind = { ...FRESH, absorb: [ 0.34, 0.3, 0.77 ], deep: [ 0.0055, 0.0055, 0.0018 ], milk: [ 0.45, 0.46, 0.32 ] };

/** The clear water of a lagoon, and in it what a river brings that has come through chalk: fine white dust, which gives back what the water leaves of the light, a pale blue green (`silt`; how much of it hangs where, silt.wgsl tells). */
const CHALK: WaterKind = { ...FRESH, absorb: [ 0.26, 0.05, 0.042 ], fill: [ 0.5, 0.2, 0.2 ], deep: [ 0.008, 0.055, 0.074 ], silt: [ 0.25, 0.5, 0.52 ], milk: [ 0.2, 0.55, 0.6 ], thin: [ 0.62, 0.78, 0.82 ], over: [ 0.62, 0.65, 0.65 ], white: [ 0.86, 0.88, 0.89 ] };

/** The sea's own water, left behind in shallow pools on the sand. */
const SALT: WaterKind = { ...FRESH, absorb: [ 0.31, 0.065, 0.045 ], fill: [ 0.5, 0.2, 0.2 ], deep: [ 0.01, 0.045, 0.055 ], milk: [ 0.3, 0.5, 0.52 ] };

export type WaterName = 'fresh' | 'river' | 'tea' | 'chalk' | 'salt';
export const WATERS: Record<WaterName, WaterKind> = { fresh: FRESH, river: RIVER, tea: TEA, chalk: CHALK, salt: SALT };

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
	foam: { yields: 0.05, rise: 1.2, smallest: 0.02, largest: 1.1, lean: 0.1, long: 1.4, streak: 4, pace: 0.5, subs: 3, weak: 1.5, burst: 2.2, thin: 5, grain: 0.03, spread: 0.35, full: 0.006, sharp: 1, keep: 0, swept: 2, calm: 1.6, boil: 0.7, press: 0.0002, skin: 2e-6, rides: 3, slip: 0.2, sheds: 1 },
	carry: { lip: 0.5, film: 20, damp: 600, air: 0.4, dry: 0.0008, ragged: 0.01, beats: 3e-6, spats: 0.08, holds: 0.5, gouts: 1, spills: 4 },
	// (what comes down sends out waves; left alone they stood in rings all over the stream and cut its bed to strips. The whirls of a stream wear them out within a few lengths, and stir its surface themselves,
	// without any order)
	ripples: { drips: 0.3, rubs: 1, heaves: 2 },
	breath: { veil: 8e-5 },
};

/** The air over a pool that nothing runs into: next to none comes down between the trees. So little raises no short waves, and what comes from elsewhere has lost its own on the way: the pool only sways, about twice a second. */
export const CALM: BrookKind[ 'waves' ] = { ...BROOK.waves, weather: { ...WEATHERS.trade, wind: 2.4, age: 3, way: 0.6, ripple: 0.2, narrow: 0.3, gain: 0.003, gust: 0.6, patch: 3, swell: [ 1e-4, 0.6, 0, 3 ] } };

/** A light breeze over a great water in the open, in patches: here it is ruffled, a few steps on it lies smooth. */
export const BREEZE: BrookKind[ 'waves' ] = { weather: { ...WEATHERS.bay, wind: 4.2, age: 2, way: 0.6, ripple: 0.22, narrow: 0.9, gain: 0.6, gust: 0.5, patch: 16, swell: [ 1e-4, 0.6, 0, 3 ] }, seed: 5 };

/** The two long tiles lie still: a pool has no swell. On a great water a breeze raises waves some metres long. */
export const RIPPLES: Shares = [ 0, 0, 0, 1, - 1 ], RUFFLED: Shares = [ 0, 0, 1, 1, - 1 ];

/** The mist of falls many times as high: there is more of it, it is sooner gone from sight, and whirls finer than the cells it goes in tear it to rags. */
export const SPRAY: BrookKind[ 'breath' ] = { veil: 2.2e-4, lasts: 2, torn: 1, lump: 1.1 };

/** Water that tumbles stands higher by all the air that it holds (`bulk` × `thick` = 1), in lumps that go with it. */
export const LOOK: SurfLook = { cover: { white: 0.07, one: 0.9, heaped: 22, whole: 0.8, edge: 1, air: 0.03, grainy: 0.6, holed: 2, ragged: 0.004, grains: 0.02, strands: 0.7, bulk: 333, heads: 0.07 }, thick: 0.003, most: 40, lumps: 0, heads: 0.1, rim: 0.5, carries: 0.004 };

/** One way of a water, and what is told of it otherwise. */
export const merged = <T extends Partial<BrookKind>>( kind: T, { shore, foam, carry, ...other }: Partial<BrookKind> ): T => ( { ...kind, ...other, shore: { ...kind.shore, ...shore }, foam: { ...kind.foam, ...foam }, carry: { ...kind.carry, ...carry } } );

/** What a great water does in its own way: how it runs, foams and breathes, the breeze over it, how its foam lies. */
export interface Great { kind: Partial<BrookKind>; breeze: Partial<SeaWeather>; look?: SurfLook }

/** No drop from a leaf shows on a great water, and its own whirls soon wear out waves so short. */
const LAPS: BrookKind[ 'ripples' ] = { drips: 0, thick: 3e-5, wears: 5e-4 };

export const GREAT: Partial<Record<WaterName, Great>> = {
	// Great falls into a lagoon: its water is salt, so foam lasts longer there; the bubbles go deep and keep coming up long after, far and wide, so that the foam lies on the water and is no heap of all
	// the air that went down; and of drops, air and mist there is more. (These numbers hold for falls that have run for long: in their first seconds everything looks too little.)
	chalk: {
		kind: { shore: { falls: { parcel: 8e-7, size: 0.0057, far: 35 } }, foam: { rise: 0.6, burst: 1.2, slip: 0 }, carry: { beats: 9e-6 }, ripples: LAPS },
		breeze: { wind: 4, age: 3, ripple: 0.1, gain: 0.45, gust: 0.35, patch: 30 },
		look: { ...LOOK, cover: { ...LOOK.cover, bulk: 110 } },
	},
	// A broad river, whose own whirls let no ripple get far: when they lived longer, rings from the banks stood across a whole bend and hid the net of light under them. From bank to bank the breeze has room
	// for waves of a metre and less; with those of a bay, metres long, the surface looked empty.
	river: { kind: { ripples: { ...LAPS, pushes: 0.005, rubs: 1 } }, breeze: { wind: 5, age: 3.5, ripple: 0.15, gain: 1.1, gust: 0.6, patch: 14 } },
	// Shallow pools on the sand, behind the trees: now and then a breath of air.
	salt: { kind: { ripples: LAPS }, breeze: { wind: 3, age: 4.5, ripple: 0.1, gain: 0.55, gust: 0.8, patch: 9 } },
};

/** How that dust goes about in a model so many times smaller than what it shows: nothing stirs it up, what falls brings it down; it spreads and sinks. */
export const dusty = ( size: number ): NonNullable<BrookKind[ 'silt' ]> => ( { lifts: 0, scours: 0, sinks: 0.006 / Math.sqrt( size ), spreads: 0.12 / size ** 1.5, puff: 8 / size, brings: 1.2, above: 2.5 / size } );

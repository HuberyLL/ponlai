// Jade, and the other stones that light goes into: what is thought to hold the breath of heaven and earth. Light goes a
// finger deep into jade and comes out beside where it went in, so its edges are bright and its shadows are not black.
// One sees into a crystal and seldom through it: clouds and veils that grew in with it hang inside. Their colours stand,
// as every stone's do, in the numbers of what is made of them.
import { type Materials, type Mineral, NONE } from './Weather.ts';
import { stone } from './Stone.ts';

/** Ground on wet sand and rubbed with leather for days: no grain is felt, and under the polish lie clouds. */
const jade: Mineral = {
	...stone, shine: 0.5, finish: { shine: 0.55, grain: 0.06 }, into: { colour: [ 0.72, 1, 0.8 ], far: 0.011, share: 0.55 },
	grain: { ...stone.grain, side: 0.16, rough: { length: 0.02, high: 0.00006, fall: 0.7 }, grains: [ { size: 0.0016, high: 0.00003, differ: 0.1, share: 0.7 }, { size: 0.0042, high: 0.00002, differ: 0.12, share: 0.4 } ], pits: [], cracks: undefined, shade: 0.12, stain: 0.05 },
	weathering: { grime: { colour: [ 0.1, 0.085, 0.055 ], open: 0.04, low: 0.6 }, lichen: NONE, soaked: [ 0.8, 0.82, 0.8 ], slick: 0.15, moss: 0.2 },
};
const crystal: Mineral = {
	...jade, shine: 0.6, finish: { shine: 0.65, grain: 0.02 }, into: undefined, clear: { share: 0.86, bends: 1.54, veil: 0.5, long: 0.014 },
	grain: { ...jade.grain, rough: { length: 0.006, high: 0.000012, fall: 0.7 }, grains: [ { size: 0.0009, high: 0.000006, differ: 0.03, share: 0.4 } ], shade: 0.03, stain: 0 },
	weathering: { ...jade.weathering, grime: { colour: [ 0.2, 0.17, 0.12 ], open: 0.03, low: 0.3 }, moss: 0 },
};

/** What light goes into. */
export const JADES = {
	jade, crystal,
	/** white, as mutton fat: light goes further into it and comes out warm */
	whiteJade: { ...jade, shine: 0.4, finish: { shine: 0.42, grain: 0.12 }, into: { colour: [ 1, 0.9, 0.72 ], far: 0.018, share: 0.8 } },
	/** jade that has stood in the rain on a terrace: its polish is gone where it is not touched */
	outdoorJade: { ...jade, finish: { shine: 0.45, grain: 0.3 }, into: { colour: [ 0.8, 1, 0.86 ], far: 0.02, share: 0.4 }, weathering: { grime: { colour: [ 0.1, 0.095, 0.075 ], open: 0.12, low: 0.65 }, lichen: { ...stone.weathering.lichen, share: 0.06 }, soaked: [ 0.7, 0.72, 0.7 ], slick: 0.25, moss: 0.45 } },
	/** a crystal that has light of its own: its veils shine, and what is clear between them does not */
	litCrystal: { ...crystal, clear: { share: 0.7, bends: 1.54, veil: 0.62, long: 0.02 }, glows: 0.9 },
	/** the same as thick as an arm, as it grew in a cave: clear for a hand's breadth between one veil and the next */
	veinCrystal: { ...crystal, clear: { share: 0.92, bends: 1.54, veil: 0.3, long: 0.13 }, glows: 0.4 },
	/** what is written in light, in a groove of stone or metal: dim by day */
	litScript: { ...jade, into: undefined, finish: { shine: 0.5, grain: 0 }, glows: 5 },
	/** the skin of a gourd that was dried, scraped and then held in the hands for years */
	gourd: { ...jade, into: { colour: [ 1, 0.7, 0.38 ], far: 0.002, share: 0.2 }, finish: { shine: 0.5, grain: 0.15 }, weathering: { grime: { colour: [ 0.07, 0.035, 0.018 ], open: 0.12, low: 0.6 }, lichen: NONE, soaked: [ 0.6, 0.55, 0.5 ], slick: 0.2, moss: 0 } },
} as const satisfies Materials;

// Cloth, felt, paper and skins, which light comes through or not; and bone and shell.
import { type Leaf, type Materials, type Mineral, NONE, dry } from './Weather.ts';
import { clay, earth } from './Earth.ts';
import { lime } from './Lime.ts';

const thin = { ...lime, shine: 0.25, grain: { ...lime.grain, rough: { length: 0.004, high: 0.00004, fall: 0.8 }, grains: [ { size: 0.0007, high: 0.00003, differ: 0.12, share: 0.5 } ], pits: [], shade: 0.12, stain: 0.05 } } as const satisfies Mineral, wool = dry( lime, 0.16 );
/** acrylic canvas: light comes through its colour */
const canvas: Mineral = { ...lime, shine: 0.18, grain: { side: 0.05, texels: 1024, rough: { length: 0.003, high: 0.00003, fall: 0.8 }, grains: [ { size: 0.0006, high: 0.00005, differ: 0.16, share: 0.8 } ], pits: [], shade: 0.14, stain: 0.03 }, through: { colour: [ 0.96, 0.93, 0.8 ], share: 0.4 }, weathering: { grime: { colour: [ 0.2, 0.18, 0.135 ], open: 0.12, low: 0.4 }, lichen: NONE, soaked: [ 0.6, 0.58, 0.55 ], slick: 0.1, moss: 0 } };
/** mulberry paper */
const paper = { ...thin, through: { colour: [ 0.93, 0.82, 0.62 ], share: 0.5 }, weathering: { grime: { colour: [ 0.36, 0.26, 0.14 ], open: 0.18, low: 0.4 }, lichen: NONE, soaked: [ 0.6, 0.55, 0.46 ], slick: 0.2, moss: 0 } } as const satisfies Mineral;
/** linen spun and woven by hand, washed often */
const linen: Leaf = {
	kind: 'sheet', gloss: 0.88, matt: 0.88, shine: 0.16, pale: 1, relief: 0.00022, mottle: 0.14, through: [ 1.02, 0.94, 0.8 ], share: 0.26, vein: [ 0.42, 0.37, 0.3 ],
	ages: [ [ 0.77, 0.695, 0.575 ], [ 0.66, 0.57, 0.44 ], [ 0.5, 0.415, 0.3 ], [ 0.36, 0.285, 0.2 ], [ 0.2, 0.155, 0.11 ], [ 0.07, 0.055, 0.042 ] ],
	paint: { kind: 'weave', warp: 120, weft: 112, full: 0.88, uneven: 0.5, slubs: 0.22, size: 2048 },
	weathering: { ages: 0.35, bleached: [ 0.56, 0.52, 0.45 ], bleach: 0.5, mould: { colour: [ 0.2, 0.16, 0.115 ], share: 0.12, long: 0.12, wide: 0.12 }, soaked: [ 0.5, 0.46, 0.42 ], slick: 0.2, moss: 0.1 },
};

/** Cloth. */
export const CLOTHS = {
	linen,
	/** what hangs in a window: linen oiled so that it lets the light in, and a curtain */
	oiledLinen: { ...thin, shine: 0.3, through: { colour: [ 0.93, 0.76, 0.48 ], share: 0.42 }, weathering: { grime: { colour: [ 0.33, 0.24, 0.12 ], open: 0.2, low: 0.45 }, lichen: NONE, soaked: [ 0.6, 0.55, 0.46 ], slick: 0.2, moss: 0 } },
	curtain: { ...lime, shine: 0.15, grain: { ...lime.grain, rough: { length: 0.004, high: 0.00004, fall: 0.8 }, grains: [ { size: 0.0007, high: 0.00004, differ: 0.12, share: 0.6 } ], pits: [], cracks: undefined, shade: 0.12, stain: 0.04 }, through: { colour: [ 0.92, 0.88, 0.78 ], share: 0.35 }, weathering: { grime: { colour: [ 0.3, 0.26, 0.2 ], open: 0.1, low: 0.3 }, lichen: NONE, soaked: [ 0.7, 0.68, 0.64 ], slick: 0.1, moss: 0 } },
	/** woven stuff in a dry land: light comes through it; of a goat's hair hardly any */
	wovenCloth: { ...dry( lime, 0.12 ), shine: 0.08, through: { colour: [ 1.04, 0.9, 0.7 ], share: 0.2 } },
	haircloth: { ...dry( earth, 0.1 ), shine: 0.12, through: { colour: [ 1, 0.8, 0.55 ], share: 0.03 } },
	silk: { ...thin, shine: 0.35, through: { colour: [ 0.9, 0.05, 0.018 ], share: 0.5 }, weathering: { grime: { colour: [ 0.14, 0.05, 0.03 ], open: 0.25, low: 0.6 }, lichen: NONE, soaked: [ 0.5, 0.4, 0.4 ], slick: 0.2, moss: 0 } },
	/** silk in any colour, which stands in the numbers of what is made of it: a close weave with a soft shine; and the floss it is embroidered with, hardly twisted, which shines more */
	dyedSilk: { ...thin, shine: 0.42, through: { colour: [ 1.02, 0.97, 0.9 ], share: 0.16 }, grain: { ...thin.grain, side: 0.05, texels: 1024, grains: [ { size: 0.0005, high: 0.00003, differ: 0.1, share: 0.9 } ], shade: 0.14, stain: 0.02 } },
	floss: { ...thin, shine: 0.6, grain: { ...thin.grain, grains: [ { size: 0.0004, high: 0.00001, differ: 0.06, share: 0.5 } ], shade: 0.05, stain: 0 } },
	canvas,
	/** cotton duck, what tents, sails and bags are sewn of: thick yarn beaten so close that no light comes through */
	duck: { ...canvas, shine: 0.14, through: undefined, grain: { ...canvas.grain, grains: [ { size: 0.0007, high: 0.00012, differ: 0.26, share: 0.95 } ], shade: 0.3, stain: 0.05 } },
	tarpaulin: { ...canvas, shine: 0.3 },
	/** wool beaten to felt; what a gardener lays under his earth */
	woolFelt: { ...wool, shine: 0.05 },
	fleece: { ...canvas, shine: 0.32 },
} as const satisfies Materials;

/** Paper. */
export const PAPERS = {
	paper,
	/** with little of a year on it */
	whitePaper: { ...paper, through: { colour: [ 0.96, 0.88, 0.74 ], share: 0.22 }, weathering: { ...paper.weathering, grime: { colour: [ 0.36, 0.26, 0.14 ], open: 0.05, low: 0.25 } } },
	cardboard: { ...clay, shine: 0.12 },
} as const satisfies Materials;

/** Skins, bones and shells. */
export const HIDES = {
	hide: { ...dry( lime, 0.2 ), shine: 0.2, through: { colour: [ 1.1, 0.78, 0.42 ], share: 0.14 } },
	parchment: { ...thin, shine: 0.4, through: { colour: [ 0.95, 0.72, 0.4 ], share: 0.5 }, weathering: { grime: { colour: [ 0.33, 0.21, 0.09 ], open: 0.2, low: 0.45 }, lichen: NONE, soaked: [ 0.6, 0.55, 0.46 ], slick: 0.2, moss: 0 } },
	/** tanned, its grain side out, oiled and rubbed: pores, and between them the fine creases of a skin that has been bent */
	leather: { ...lime, shine: 0.36, grain: { side: 0.06, texels: 1024, rough: { length: 0.003, high: 0.00005, fall: 0.8 }, grains: [ { size: 0.0011, high: 0.00004, differ: 0.07, share: 0.9 } ], pits: [ { every: 0.0024, radius: [ 0.00008, 0.00022 ], deep: 0.5, share: 0.5 } ], cracks: { size: 0.0045, width: 0.00014, deep: 0.00005, share: 0.55 }, shade: 0.18, stain: 0.05 }, weathering: { ...lime.weathering, lichen: NONE, moss: 0 } },
	/** pressed under a hot plate until it stands in small pebbles, so that a wet hand holds it: a ball, a grip */
	pebbled: { ...lime, shine: 0.36, grain: { side: 0.06, texels: 1024, rough: { length: 0.003, high: 0.00003, fall: 0.8 }, grains: [ { size: 0.0019, high: 0.00016, differ: 0.12, share: 1 } ], pits: [], cracks: { size: 0.0021, width: 0.0006, deep: 0.00022, share: 1 }, shade: 0.42, stain: 0.05 }, weathering: { ...lime.weathering, lichen: NONE, moss: 0 } },
	bone: { ...wool, shine: 0.24 },
	shell: { ...wool, shine: 0.34 },
	// the flat valve of the window-pane oyster: it shimmers, and a grey light comes through it
	pearl: { ...thin, shine: 0.9, through: { colour: [ 0.86, 0.8, 0.64 ], share: 0.46 }, weathering: { grime: { colour: [ 0.3, 0.25, 0.17 ], open: 0.2, low: 0.55 }, lichen: NONE, soaked: [ 0.7, 0.66, 0.6 ], slick: 0.12, moss: 0 } },
	// what the sea and two hundred years of rain have left of an oyster
	oyster: { ...lime, shine: 0.32, grain: { ...lime.grain, rough: { length: 0.006, high: 0.0003, fall: 0.7 }, shade: 0.4, stain: 0.16 }, weathering: { ...lime.weathering, grime: { colour: [ 0.055, 0.052, 0.046 ], open: 0.42, low: 0.9 }, moss: 0.35 } },
} as const satisfies Materials;

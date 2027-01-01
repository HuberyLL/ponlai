// Stones as they are quarried, dressed, polished or trodden. The colours of a stone stand in the numbers of what is made
// of it; what it is here is its grain, its shine and what the weather does to it.
import { type Materials, type Mineral, LICHEN, NONE, dry } from './Weather.ts';

/** a sandstone, or any stone of middling grain */
export const stone: Mineral = {
	kind: 'mineral', shine: 0.4,
	grain: { side: 0.2, texels: 1024, rough: { length: 0.012, high: 0.0006, fall: 0.7 }, grains: [ { size: 0.0013, high: 0.00026, differ: 0.24, share: 0.8 }, { size: 0.005, high: 0.0003, differ: 0.14, share: 0.35 } ], pits: [ { every: 0.008, radius: [ 0.0004, 0.002 ], deep: 0.7, share: 0.3 } ], shade: 0.38, stain: 0.14 },
	weathering: { grime: { colour: [ 0.06, 0.055, 0.042 ], open: 0.3, low: 0.8 }, lichen: LICHEN, soaked: [ 0.52, 0.5, 0.48 ], slick: 0.35, moss: 0.8 },
};
/** what cement and polished stone take from the air of a city */
export const GREYING = { grime: { colour: [ 0.13, 0.12, 0.1 ], open: 0.1, low: 0.5 }, lichen: NONE, soaked: [ 0.52, 0.51, 0.5 ], slick: 0.25, moss: 0.4 } as const;
const FEW = { colours: [ [ 0.42, 0.41, 0.34 ], [ 0.5, 0.42, 0.2 ] ], share: 0.12 } as const, AIR = { colour: [ 0.1, 0.09, 0.072 ], open: 0.12, low: 0.6 } as const;

export const STONES = {
	stone,
	/** the same on a roof: lichen on what faces the sky */
	roofStone: { ...stone, weathering: { ...stone.weathering, lichen: { colours: [ [ 0.46, 0.46, 0.4 ], [ 0.4, 0.33, 0.15 ] ], share: 0.36 }, moss: 1 } },
	/** where it hardly rains; as a wall laid dry; the same polished; a reef's, white and full of holes */
	desertStone: dry( stone, 0.08 ),
	drystone: dry( stone, 0.16 ),
	dryMarble: { ...dry( stone, 0.08 ), finish: { shine: 0.45, grain: 0.14 } },
	coralStone: { ...dry( stone, 0.16 ), shine: 0.14 },
	// a limestone of fine round grains, with holes where a shell has fallen out; the same trodden smooth
	limestone: { ...stone, shine: 0.3, grain: { ...stone.grain, side: 0.18, rough: { length: 0.008, high: 0.0003, fall: 0.75 }, grains: [ { size: 0.0009, high: 0.00016, differ: 0.13, share: 0.85 }, { size: 0.003, high: 0.0002, differ: 0.09, share: 0.25 } ], pits: [ { every: 0.009, radius: [ 0.0003, 0.0016 ], deep: 0.7, share: 0.25 } ], shade: 0.26, stain: 0.08 }, weathering: { grime: { colour: [ 0.1, 0.09, 0.072 ], open: 0.12, low: 0.7 }, lichen: FEW, soaked: [ 0.6, 0.57, 0.53 ], slick: 0.3, moss: 0.6 } },
	troddenStone: { ...stone, shine: 0.45, grain: { ...stone.grain, side: 0.18, rough: { length: 0.008, high: 0.00016, fall: 0.7 }, grains: [ { size: 0.0009, high: 0.00007, differ: 0.11, share: 0.8 } ], pits: [ { every: 0.009, radius: [ 0.0003, 0.0014 ], deep: 0.7, share: 0.2 } ], shade: 0.24, stain: 0.1 }, finish: { shine: 0.35, grain: 0.5 }, weathering: { grime: { colour: [ 0.075, 0.065, 0.05 ], open: 0.12, low: 0.7 }, lichen: { ...FEW, share: 0 }, soaked: [ 0.6, 0.57, 0.53 ], slick: 0.35, moss: 0.3 } },
	// a coarse one full of shells; one laid down by warm springs, layers with holes between them
	shellstone: { ...stone, shine: 0.22, grain: { ...stone.grain, side: 0.2, rough: { length: 0.012, high: 0.0006, fall: 0.7 }, grains: [ { size: 0.0017, high: 0.0003, differ: 0.16, share: 0.8 }, { size: 0.005, high: 0.0004, differ: 0.12, share: 0.3 } ], pits: [ { every: 0.008, radius: [ 0.0005, 0.003 ], deep: 0.8, share: 0.4 } ], shade: 0.34, stain: 0.1 }, weathering: { grime: AIR, lichen: { ...FEW, share: 0.14 }, soaked: [ 0.55, 0.52, 0.47 ], slick: 0.3, moss: 0.7 } },
	travertine: { ...stone, shine: 0.32, grain: { ...stone.grain, side: 0.2, rough: { length: 0.01, high: 0.0003, fall: 0.75 }, grains: [ { size: 0.0009, high: 0.0001, differ: 0.08, share: 0.7 } ], pits: [ { every: 0.007, radius: [ 0.0004, 0.0024 ], deep: 0.85, share: 0.42 } ], shade: 0.26, stain: 0.12 }, weathering: { grime: AIR, lichen: { ...FEW, share: 0.05 }, soaked: [ 0.6, 0.57, 0.53 ], slick: 0.3, moss: 0.5 } },
	// a dense blue-grey one, rubbed on the heights by hands and sleeves
	bluestone: { ...stone, shine: 0.5, weathering: { ...stone.weathering, lichen: { ...stone.weathering.lichen, share: 0.22 * stone.weathering.lichen.share } }, grain: { ...stone.grain, rough: { length: 0.006, high: 0.00014, fall: 0.7 }, grains: [ { size: 0.0008, high: 0.00008, differ: 0.12, share: 0.7 } ], pits: [ { every: 0.009, radius: [ 0.0002, 0.0009 ], deep: 0.7, share: 0.2 } ], shade: 0.3, stain: 0.12 }, finish: { shine: 0.3, grain: 0.5 } },
	// flint: glass where it was split, chalk where it was not
	flint: { ...stone, shine: 0.3, grain: { ...stone.grain, side: 0.12, rough: { length: 0.01, high: 0.00005, fall: 0.6 }, grains: [ { size: 0.0016, high: 0.00002, differ: 0.1, share: 0.4 } ], pits: [ { every: 0.012, radius: [ 0.0002, 0.0007 ], deep: 0.4, share: 0.1 } ], shade: 0.12, stain: 0.04 }, finish: { shine: 0.62, grain: 0.12 }, weathering: { grime: { colour: [ 0.14, 0.125, 0.1 ], open: 0.03, low: 0.4 }, lichen: { ...FEW, share: 0.03 }, soaked: [ 0.7, 0.7, 0.7 ], slick: 0.1, moss: 0.3 } },
	// marble, dull and a little like sugar where the rain has been at it; one of crystals that glitter where it broke, polished long ago
	marble: { ...stone, shine: 0.45, grain: { ...stone.grain, rough: { length: 0.006, high: 0.00012, fall: 0.75 }, grains: [ { size: 0.0008, high: 0.00007, differ: 0.07, share: 0.9 }, { size: 0.0021, high: 0.00006, differ: 0.045, share: 0.3 } ], pits: [ { every: 0.009, radius: [ 0.0003, 0.0011 ], deep: 0.7, share: 0.16 } ], shade: 0.16, stain: 0.08 }, weathering: { grime: { colour: [ 0.17, 0.155, 0.125 ], open: 0.12, low: 0.7 }, lichen: { colours: [ [ 0.3, 0.32, 0.25 ], [ 0.42, 0.4, 0.3 ] ], share: 0.12 }, soaked: [ 0.62, 0.6, 0.57 ], slick: 0.3, moss: 0.6 } },
	antiqueMarble: { ...stone, shine: 0.45, grain: { ...stone.grain, side: 0.18, rough: { length: 0.009, high: 0.00016, fall: 0.75 }, grains: [ { size: 0.0011, high: 0.00008, differ: 0.07, share: 0.85 } ], pits: [ { every: 0.012, radius: [ 0.0003, 0.0012 ], deep: 0.6, share: 0.12 } ], shade: 0.14, stain: 0.09 }, finish: { shine: 0.4, grain: 0.5 }, weathering: { grime: AIR, lichen: { ...FEW, share: 0.03 }, soaked: [ 0.72, 0.7, 0.66 ], slick: 0.4, moss: 0.3 } },
	// black and white and rust grains side by side
	granite: { ...stone, shine: 0.45, grain: { ...stone.grain, side: 0.16, rough: { length: 0.008, high: 0.0004, fall: 0.8 }, grains: [ { size: 0.0024, high: 0.0003, differ: 0.62, share: 0.85 }, { size: 0.0042, high: 0.0003, differ: 0.4, share: 0.4 }, { size: 0.0012, high: 0.00015, differ: 0.5, share: 0.5 } ], pits: [ { every: 0.007, radius: [ 0.0003, 0.0015 ], deep: 0.7, share: 0.25 } ] } },
	// what volcanoes poured out, trodden smooth
	lava: { ...stone, shine: 0.5, grain: { ...stone.grain, side: 0.16, rough: { length: 0.01, high: 0.00018, fall: 0.7 }, grains: [ { size: 0.0009, high: 0.00008, differ: 0.16, share: 0.6 } ], pits: [ { every: 0.009, radius: [ 0.0003, 0.0018 ], deep: 0.7, share: 0.3 } ], shade: 0.22, stain: 0.06 }, finish: { shine: 0.4, grain: 0.45 }, weathering: { grime: { colour: [ 0.12, 0.1, 0.075 ], open: 0.1, low: 0.75 }, lichen: { ...FEW, share: 0 }, soaked: [ 0.55, 0.54, 0.53 ], slick: 0.4, moss: 0.3 } },
	// the same, close in its grain, where hands and feet keep it clean: hardly anything grows on it, and what does is grey
	blackStone: { ...stone, shine: 0.5, weathering: { ...stone.weathering, grime: { colour: [ 0.1, 0.095, 0.085 ], open: 0.12, low: 0.5 }, lichen: { colours: [ [ 0.13, 0.14, 0.125 ], [ 0.17, 0.17, 0.14 ] ], share: 0.05 }, moss: 0.5 }, grain: { ...stone.grain, side: 0.16, rough: { length: 0.01, high: 0.00018, fall: 0.7 }, grains: [ { size: 0.0009, high: 0.00008, differ: 0.16, share: 0.6 } ], pits: [ { every: 0.02, radius: [ 0.0003, 0.001 ], deep: 0.6, share: 0.3 } ] } },
	// a mirror with hardly any grain; where the finish has gone, the stone as it was sawn
	polishedStone: { ...stone, shine: 0.45, finish: { shine: 0.5, grain: 0.015 }, grain: { ...stone.grain, rough: { length: 0.006, high: 0.00016, fall: 0.8 }, grains: [ { size: 0.0016, high: 0.00016, differ: 0.12, share: 0.8 } ], pits: [ { every: 0.008, radius: [ 0.0003, 0.0009 ], deep: 0.6, share: 0.2 } ], shade: 0.2, stain: 0.05 }, weathering: { ...GREYING, grime: { colour: [ 0.2, 0.185, 0.16 ], open: 0.02, low: 0.1 }, moss: 0 } },
	// stones washed or worn clean
	gravel: { ...stone, shine: 0.4, grain: { ...stone.grain, rough: { length: 0.006, high: 0.00005, fall: 0.8 }, grains: [ { size: 0.0009, high: 0.00002, differ: 0.1, share: 0.7 } ], pits: [ { every: 0.007, radius: [ 0.0002, 0.0007 ], deep: 0.6, share: 0.2 } ], shade: 0.24, stain: 0.08 }, weathering: { ...GREYING, moss: 0.3 } },
} as const satisfies Materials;

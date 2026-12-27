// Earth and what is burnt from it: mud and loam, soil, brick and tile, and the glazes on them.
import { type Materials, type Mineral, LICHEN, NONE, dry } from './Weather.ts';

/** fired clay: grains of sand in it, holes where something burnt out */
export const clay: Mineral = {
	kind: 'mineral', shine: 0.25,
	grain: { side: 0.12, texels: 1024, rough: { length: 0.0045, high: 0.00026, fall: 0.72 }, grains: [ { size: 0.0008, high: 0.0002, differ: 0.22, share: 0.7 }, { size: 0.0021, high: 0.0003, differ: 0.3, share: 0.14 } ], pits: [ { every: 0.0045, radius: [ 0.0002, 0.0011 ], deep: 0.8, share: 0.35 } ], shade: 0.3, stain: 0.06 },
	weathering: { grime: { colour: [ 0.055, 0.05, 0.043 ], open: 0.18, low: 0.8 }, lichen: LICHEN, soaked: [ 0.5, 0.46, 0.44 ], slick: 0.3, moss: 0.8 },
};
export const earth: Mineral = {
	kind: 'mineral', shine: 0.15,
	grain: { side: 0.16, texels: 1024, rough: { length: 0.012, high: 0.0007, fall: 0.6 }, grains: [ { size: 0.0012, high: 0.0003, differ: 0.2, share: 0.7 }, { size: 0.0038, high: 0.0007, differ: 0.24, share: 0.2 } ], pits: [ { every: 0.006, radius: [ 0.0003, 0.0016 ], deep: 0.8, share: 0.35 } ], cracks: { size: 0.02, width: 0.00025, deep: 0.0005, share: 0.35 }, shade: 0.35, stain: 0.1 },
	weathering: { grime: { colour: [ 0.09, 0.075, 0.055 ], open: 0.2, low: 0.6 }, lichen: { ...LICHEN, share: 0.1 }, soaked: [ 0.42, 0.38, 0.35 ], slick: 0.4, moss: 0.7 },
};
/** a lead glaze on a tile */
export const glaze: Mineral = { ...clay, finish: { shine: 0.8, grain: 0.03 }, weathering: { grime: { colour: [ 0.13, 0.105, 0.075 ], open: 0.14, low: 0.6 }, lichen: { colours: [ [ 0.3, 0.32, 0.25 ], [ 0.42, 0.4, 0.3 ] ], share: 0.05 }, soaked: [ 0.7, 0.68, 0.66 ], slick: 0.05, moss: 0.4 } };
const mud = dry( earth, 0.08 ), plaster = dry( earth, 0.06 );

/** Raw earth. */
export const EARTHS = {
	earth,
	/** with chopped straw in it, on a wall where it hardly rains; the same as a plaster */
	mud: { ...mud, weathering: { ...mud.weathering, grime: { colour: [ 0.2, 0.14, 0.09 ], open: 0.05, low: 0.3 } } },
	clayPlaster: { ...plaster, shine: 0.12, weathering: { ...plaster.weathering, grime: { colour: [ 0.2, 0.13, 0.08 ], open: 0.05, low: 0.3 } } },
	/** what a gardener digs; and the cushions of moss on a roof */
	soil: { ...earth, shine: 0.14, weathering: { ...earth.weathering, moss: 0.3 } },
	moss: { ...earth, shine: 0.05, weathering: { ...earth.weathering, grime: { colour: [ 0.03, 0.035, 0.012 ], open: 0.05, low: 0.6 }, lichen: { ...earth.weathering.lichen, share: 0 }, moss: 0 } },
} as const satisfies Materials;

/** Fired clay. */
export const CLAYS = {
	clay,
	/** high on a wall little grows on it; where it hardly rains nothing does; on a roof lichen on what faces the sky, moss where it stays wet; a flower pot */
	cleanClay: { ...clay, weathering: { ...clay.weathering, lichen: { ...clay.weathering.lichen, share: 0.02 } } },
	dryClay: dry( clay, 0.08 ),
	roofClay: { ...clay, weathering: { ...clay.weathering, lichen: { colours: [ [ 0.36, 0.37, 0.3 ], [ 0.46, 0.4, 0.2 ] ], share: 0.13 }, moss: 1 } },
	potClay: { ...clay, shine: 0.16, weathering: { ...clay.weathering, moss: 0.35 } },
	// brick rubbed smooth on stone, its holes filled with its own dust
	rubbedBrick: { ...clay, shine: 0.3, weathering: { ...clay.weathering, lichen: { ...clay.weathering.lichen, share: 0.25 * clay.weathering.lichen.share } }, grain: { ...clay.grain, rough: { length: 0.004, high: 0.00009, fall: 0.7 }, grains: [ { size: 0.0007, high: 0.00008, differ: 0.14, share: 0.7 }, { size: 0.0019, high: 0.0001, differ: 0.2, share: 0.1 } ], pits: [ { every: 0.007, radius: [ 0.0002, 0.0008 ], deep: 0.7, share: 0.2 } ] } },
	// soaked in tung oil until it takes no more, and polished by feet
	oiledBrick: { ...clay, shine: 0.5, grain: { ...clay.grain, rough: { length: 0.01, high: 0.00004, fall: 0.6 }, grains: [ { size: 0.0007, high: 0.00002, differ: 0.1, share: 0.6 } ], pits: [ { every: 0.012, radius: [ 0.0002, 0.0007 ], deep: 0.6, share: 0.12 } ] }, finish: { shine: 0.65, grain: 0.25 }, weathering: { ...clay.weathering, grime: { colour: [ 0.1, 0.085, 0.065 ], open: 0.1, low: 0.6 }, lichen: { ...clay.weathering.lichen, share: 0 } } },
	// pressed by a machine
	pressedBrick: { ...clay, grain: { ...clay.grain, rough: { length: 0.004, high: 0.00009, fall: 0.7 }, grains: [ { size: 0.0007, high: 0.00006, differ: 0.16, share: 0.7 }, { size: 0.0016, high: 0.00008, differ: 0.22, share: 0.12 } ], pits: [ { every: 0.006, radius: [ 0.0002, 0.0007 ], deep: 0.7, share: 0.25 } ], shade: 0.2, stain: 0.05 }, weathering: { ...clay.weathering, grime: { colour: [ 0.07, 0.055, 0.045 ], open: 0.1, low: 0.5 }, lichen: NONE, moss: 0.2 } },
	/** colours ground in size and laid on chalk: they are as dull as dust */
	distemper: { ...clay, shine: 0.14, grain: { ...clay.grain, rough: { length: 0.006, high: 0.00006, fall: 0.7 }, grains: [ { size: 0.0006, high: 0.00004, differ: 0.1, share: 0.6 } ], pits: [ { every: 0.008, radius: [ 0.0002, 0.0007 ], deep: 0.6, share: 0.12 } ], shade: 0.2, stain: 0.05 }, weathering: { ...clay.weathering, grime: { colour: [ 0.075, 0.056, 0.04 ], open: 0.2, low: 0.5 }, lichen: { ...clay.weathering.lichen, share: 0 }, moss: 0 } },
} as const satisfies Materials;

/** Glazes. */
export const GLAZES = {
	glaze,
	/** in the sun of a dry land; dulled by feet; nearly dull, as on the tiles of a front; white, on a bathroom's; on the small cubes of a mosaic */
	dryGlaze: { ...glaze, finish: { shine: 0.75, grain: 0.05 }, weathering: { ...glaze.weathering, grime: { colour: [ 0.3, 0.23, 0.15 ], open: 0.05, low: 0.35 }, lichen: { ...glaze.weathering.lichen, share: 0 }, moss: 0.05 } },
	troddenGlaze: { ...glaze, finish: { shine: 0.42, grain: 0.2 }, weathering: { ...glaze.weathering, grime: { colour: [ 0.1, 0.08, 0.055 ], open: 0.1, low: 0.6 }, lichen: { ...glaze.weathering.lichen, share: 0 } } },
	/** clay fired until it closed, so that it holds water by itself: even, with a faint sheen of the salt thrown into the fire; and what was dipped of it has a glaze */
	stoneware: { ...glaze, shine: 0.46, finish: { shine: 0.8, grain: 0.05 }, grain: { side: 0.08, texels: 1024, rough: { length: 0.004, high: 0.000015, fall: 0.7 }, grains: [ { size: 0.0008, high: 0.000006, differ: 0.08, share: 0.5 } ], pits: [ { every: 0.007, radius: [ 0.0001, 0.0004 ], deep: 0.6, share: 0.3 } ], shade: 0.14, stain: 0.05 } },
	satinGlaze: { ...glaze, finish: { shine: 0.5, grain: 0.2 }, weathering: { ...glaze.weathering, grime: { colour: [ 0.1, 0.09, 0.075 ], open: 0.12, low: 0.5 }, lichen: NONE, moss: 0.1 } },
	whiteGlaze: { ...glaze, finish: { shine: 0.8, grain: 0 }, weathering: { ...glaze.weathering, grime: { colour: [ 0.2, 0.17, 0.12 ], open: 0.03, low: 0.4 }, lichen: NONE, moss: 0 } },
	tessera: { ...glaze, finish: { shine: 0.75, grain: 0.05 }, weathering: { ...glaze.weathering, grime: { colour: [ 0.12, 0.11, 0.09 ], open: 0.07, low: 0.5 }, lichen: NONE, moss: 0 } },
} as const satisfies Materials;

// What builders of every age use, as numbers: fired and dried clay, stone broken and dressed, sawn and
// split wood, lime and iron. An age adds its own to these and lays them its own way.
//
// Lengths are metres, colours linear reflectances measured against photographs of the real thing.
import type { MasonryBlock as Block, Cane, Cloth, PlasterCoat as Coat, Nail, Pane, PartMaterial, Strap, Timber } from '../../../packages/render/building.ts';

const LICHEN = { colours: [ [ 0.3, 0.32, 0.25 ], [ 0.42, 0.4, 0.3 ] ], share: 0.35 } as const;

const MATERIALS = {
	// fired clay: grains of sand in it, holes where something burnt out
	clay: {
		kind: 'mineral', shine: 0.25,
		grain: { side: 0.12, texels: 1024, rough: { length: 0.0045, high: 0.00026, fall: 0.72 }, grains: [ { size: 0.0008, high: 0.0002, differ: 0.22, share: 0.7 }, { size: 0.0021, high: 0.0003, differ: 0.3, share: 0.14 } ], pits: [ { every: 0.0045, radius: [ 0.0002, 0.0011 ], deep: 0.8, share: 0.35 } ], shade: 0.3, stain: 0.06 },
		weathering: { grime: { colour: [ 0.055, 0.05, 0.043 ], open: 0.18, low: 0.8 }, lichen: LICHEN, soaked: [ 0.5, 0.46, 0.44 ], slick: 0.3, moss: 0.8 },
	},
	stone: {
		kind: 'mineral', shine: 0.4,
		grain: { side: 0.2, texels: 1024, rough: { length: 0.012, high: 0.0006, fall: 0.7 }, grains: [ { size: 0.0013, high: 0.00026, differ: 0.24, share: 0.8 }, { size: 0.005, high: 0.0003, differ: 0.14, share: 0.35 } ], pits: [ { every: 0.008, radius: [ 0.0004, 0.002 ], deep: 0.7, share: 0.3 } ], shade: 0.38, stain: 0.14 },
		weathering: { grime: { colour: [ 0.06, 0.055, 0.042 ], open: 0.3, low: 0.8 }, lichen: LICHEN, soaked: [ 0.52, 0.5, 0.48 ], slick: 0.35, moss: 0.8 },
	},
	earth: {
		kind: 'mineral', shine: 0.15,
		grain: { side: 0.16, texels: 1024, rough: { length: 0.012, high: 0.0007, fall: 0.6 }, grains: [ { size: 0.0012, high: 0.0003, differ: 0.2, share: 0.7 }, { size: 0.0038, high: 0.0007, differ: 0.24, share: 0.2 } ], pits: [ { every: 0.006, radius: [ 0.0003, 0.0016 ], deep: 0.8, share: 0.35 } ], cracks: { size: 0.02, width: 0.00025, deep: 0.0005, share: 0.35 }, shade: 0.35, stain: 0.1 },
		weathering: { grime: { colour: [ 0.09, 0.075, 0.055 ], open: 0.2, low: 0.6 }, lichen: { ...LICHEN, share: 0.1 }, soaked: [ 0.42, 0.38, 0.35 ], slick: 0.4, moss: 0.7 },
	},
	// slaked lime with sharp sand in it, brushed over with lime again every few years
	lime: {
		kind: 'mineral', shine: 0.2,
		grain: { side: 0.14, texels: 1024, rough: { length: 0.006, high: 0.0003, fall: 0.7 }, grains: [ { size: 0.0009, high: 0.0002, differ: 0.1, share: 0.6 }, { size: 0.0022, high: 0.0003, differ: 0.12, share: 0.12 } ], pits: [ { every: 0.006, radius: [ 0.0002, 0.0012 ], deep: 0.7, share: 0.25 } ], cracks: { size: 0.03, width: 0.0002, deep: 0.0004, share: 0.3 }, shade: 0.22, stain: 0.05 },
		weathering: { grime: { colour: [ 0.24, 0.205, 0.15 ], open: 0.1, low: 0.6 }, lichen: { ...LICHEN, share: 0.05 }, soaked: [ 0.5, 0.47, 0.44 ], slick: 0.3, moss: 0.9 },
	},
	// forged iron: the black scale of the fire, and the rust that comes through it
	iron: {
		kind: 'mineral', shine: 0.5,
		grain: { side: 0.05, texels: 1024, rough: { length: 0.003, high: 0.00009, fall: 0.75 }, grains: [ { size: 0.0005, high: 0.00005, differ: 0.35, share: 0.6 }, { size: 0.0013, high: 0.00008, differ: 0.35, share: 0.2 } ], pits: [ { every: 0.0022, radius: [ 0.0001, 0.0006 ], deep: 0.6, share: 0.4 } ], shade: 0.35, stain: 0.2 },
		weathering: { grime: { colour: [ 0.15, 0.062, 0.03 ], open: 0.6, low: 0.75 }, lichen: { ...LICHEN, share: 0 }, soaked: [ 0.5, 0.45, 0.42 ], slick: 0.35, moss: 0 },
	},
	// the wood of a pine: pale outside, tawny at the heart
	timber: {
		kind: 'wood', gloss: 0.62, shine: 0.32, relief: { years: [ 0.00012, 0.0011 ], fibres: 0.00022 },
		paint: { kind: 'years', years: 32, late: 0.36, proud: 1, fibres: 0, long: 1, cracks: 0.35, streaks: 0.5, rays: 0, clear: 0, size: 2048 },
		fibre: { kind: 'grain', fibres: 110, long: 11, cracks: 30, dark: 0.9, streaks: 0.6, holes: 0, size: 1024 },
		colours: { sap: [ 0.62, 0.49, 0.33 ], heart: [ 0.5, 0.33, 0.185 ], knot: [ 0.19, 0.085, 0.038 ], dark: [ 0.035, 0.024, 0.017 ], hard: [ 0.66, 0.48, 0.34 ], streaks: 0.45 },
		weathering: { browned: { soft: [ 0.2, 0.1, 0.045 ], hard: [ 0.43, 0.26, 0.125 ] }, greyed: { soft: [ 0.088, 0.077, 0.067 ], hard: [ 0.3, 0.27, 0.228 ] }, strips: 0.8, soaked: [ 0.42, 0.38, 0.35 ], slick: 0.35, moss: 0.7 },
	},
	timberEnd: {
		kind: 'wood', gloss: 0.8, shine: 0.16, relief: { years: [ 0.0002, 0.0008 ], fibres: 0.0003 },
		paint: { kind: 'years', years: 32, late: 0.36, proud: 0.8, fibres: 5, long: 1.5, cracks: 0.2, streaks: 0.5, rays: 110, clear: 0.7, size: 2048 },
		fibre: { kind: 'grain', fibres: 60, long: 1, cracks: 8, dark: 0.3, streaks: 0.5, holes: 0, size: 512 },
		colours: { sap: [ 0.47, 0.33, 0.195 ], heart: [ 0.36, 0.205, 0.105 ], knot: [ 0.15, 0.07, 0.034 ], dark: [ 0.03, 0.021, 0.015 ], hard: [ 0.6, 0.44, 0.32 ], streaks: 0.5 },
		weathering: { browned: { soft: [ 0.2, 0.115, 0.06 ], hard: [ 0.12, 0.066, 0.036 ] }, greyed: { soft: [ 0.16, 0.145, 0.125 ], hard: [ 0.085, 0.077, 0.068 ] }, strips: 0, soaked: [ 0.4, 0.36, 0.33 ], slick: 0.3, moss: 0.8 },
	},
	// a climbing cane: tan where its skin has flaked off, red-brown to violet where it has stayed
	cane: {
		kind: 'rind', gloss: 0.52, shine: 0.42, relief: 0.00016, mottle: 0.26,
		ages: [ [ 0.54, 0.39, 0.22 ], [ 0.44, 0.265, 0.13 ], [ 0.29, 0.14, 0.075 ], [ 0.155, 0.074, 0.05 ], [ 0.075, 0.042, 0.036 ], [ 0.025, 0.017, 0.015 ] ],
		paint: { kind: 'grain', fibres: 46, long: 16, cracks: 14, dark: 0.7, streaks: 0.5, holes: 0, size: 1024 },
		weathering: { ages: 0.3, bleached: [ 0.33, 0.29, 0.235 ], bleach: 0.55, mould: { colour: [ 0.2, 0.19, 0.115 ], share: 0.35, long: 0.1, wide: 0.018 }, soaked: [ 0.44, 0.4, 0.37 ], slick: 0.3, moss: 0.4 },
	},
	// linen spun and woven by hand, washed often
	linen: {
		kind: 'sheet', gloss: 0.88, matt: 0.88, shine: 0.16, pale: 1, relief: 0.00022, mottle: 0.14, through: [ 1.02, 0.94, 0.8 ], share: 0.26, vein: [ 0.42, 0.37, 0.3 ],
		ages: [ [ 0.77, 0.695, 0.575 ], [ 0.66, 0.57, 0.44 ], [ 0.5, 0.415, 0.3 ], [ 0.36, 0.285, 0.2 ], [ 0.2, 0.155, 0.11 ], [ 0.07, 0.055, 0.042 ] ],
		paint: { kind: 'weave', warp: 120, weft: 112, full: 0.88, uneven: 0.5, slubs: 0.22, size: 2048 },
		weathering: { ages: 0.35, bleached: [ 0.56, 0.52, 0.45 ], bleach: 0.5, mould: { colour: [ 0.2, 0.16, 0.115 ], share: 0.12, long: 0.12, wide: 0.12 }, soaked: [ 0.5, 0.46, 0.42 ], slick: 0.2, moss: 0.1 },
	},
	glass: { kind: 'glass', clear: [ 0.32, 0.62, 0.5 ], bends: 1.52, weathering: { dust: { colour: [ 0.36, 0.33, 0.28 ], open: 0.1, rim: 0.55 } } },
} satisfies Record<string, PartMaterial>;

/** Brick thrown into a mould by hand and fired in a clamp: no two of one colour. */
const BRICK: Block = {
	surface: 'clay', size: [ 0.24, 0.056, 0.115 ], differ: 0.014, askew: 0.01, bowed: 0.0022, twisted: 0.014, edge: [ 0.0006, 0.0028 ], wears: 0.03, ragged: { size: 0.0036, high: 0.0007 },
	chips: { per: 24, deep: [ 0.0006, 0.0075 ], long: [ 4, 11 ], corners: 0.3, corner: [ 0.002, 0.014 ], broken: 0.08 },
	face: { grain: { length: 0.05, high: 0.0006, fall: 0.5, least: 0.0012 }, pits: [ { every: 0.012, radius: [ 0.0006, 0.0022 ], deep: 0.7, share: 0.2, crowd: 0.05 } ] },
	torn: { dishes: [ { size: 0.008, deep: 0.0016, worn: 1 }, { size: 0.0036, deep: 0.0007, worn: 1 } ], grain: { length: 0.008, high: 0.0009, fall: 0.5, least: 0.001 } },
	marks: [ { kind: 'folds', on: [ 'sides', 'ends' ], apart: 0.017, long: 0.07, deep: 0.0008, share: 0.32 }, { kind: 'drawn', on: [ 'top' ], apart: 0.0026, long: 0.05, high: 0.0005, grit: { per: 70, long: 0.05, deep: 0.0009 } } ],
	cracks: { size: 0.05, wide: 0.0022, deep: 0.0042, share: 0.55 }, grit: { every: 0.0014, size: 0.0008, colour: [ 0.52, 0.42, 0.33 ], share: 0.5 },
	skin: {
		beds: [ [ 0.45, 0.215, 0.165 ], [ 0.42, 0.17, 0.118 ], [ 0.5, 0.29, 0.235 ], [ 0.5, 0.26, 0.165 ], [ 0.36, 0.14, 0.11 ], [ 0.5, 0.345, 0.28 ] ], band: 40, differ: 0.12, drift: [ 0.06, 0.12 ], mottle: [ [ 0.012, 0.08 ], [ 0.004, 0.1 ] ],
		grime: { colour: [ 0.07, 0.04, 0.03 ], most: 0.8, from: 0.2 }, edge: 0.2, top: 0,
		coats: [ { colour: [ [ 0.5, 0.45, 0.38 ], [ 0.62, 0.58, 0.5 ] ], share: 0.05, cover: 0.6, length: 0.05, sharp: 3, roughness: 0.95 } ], roughness: [ 0.88, 0.3 ],
	},
	burnt: { colour: [ 0.12, 0.062, 0.062 ], share: 0.3, shaded: 0.5 }, fresh: { colour: [ 0.38, 0.115, 0.055 ], share: 0.6 }, fine: 0.0008,
};

/** The same brick, the kiln shut and drenched while it cooled: grey right through. */
const GREY_BRICK: Block = {
	...BRICK, size: [ 0.28, 0.055, 0.135 ], differ: 0.01, chips: { ...BRICK.chips, per: 30, corners: 0.5, corner: [ 0.002, 0.016 ], broken: 0.05 }, cracks: { size: 0.06, wide: 0.0012, deep: 0.0026, share: 0.32 }, grit: { every: 0.0021, size: 0.001, colour: [ 0.36, 0.36, 0.34 ], share: 0.2 },
	skin: {
		...BRICK.skin, beds: [ [ 0.183, 0.196, 0.211 ], [ 0.11, 0.118, 0.13 ], [ 0.243, 0.255, 0.265 ], [ 0.153, 0.165, 0.181 ], [ 0.225, 0.22, 0.207 ] ], differ: 0.2, grime: { colour: [ 0.045, 0.046, 0.044 ], most: 0.8, from: 0.2 },
		coats: [ { colour: [ [ 0.46, 0.455, 0.43 ], [ 0.6, 0.595, 0.565 ] ], share: 0.24, cover: 0.8, length: 0.045, sharp: 2.8, gather: [ 0.3, 0.9 ], roughness: 0.95 }, { colour: [ [ 0.25, 0.225, 0.18 ], [ 0.2, 0.17, 0.125 ] ], share: 0.2, cover: 0.5, length: 0.06, roughness: 0.93 } ],
	},
	burnt: { colour: [ 0.075, 0.078, 0.08 ], share: 0.3, shaded: 0.4 }, fresh: { colour: [ 0.2, 0.205, 0.205 ], share: 0.8 },
};

/** A hollow tile of red clay, drawn over a tapering form with wet hands: the lines of that run along it. */
const HOLLOW_TILE: Block = {
	...BRICK, size: [ 0.41, 0.0135, 0.24 ], differ: 0.018, askew: 0.012, bowed: 0.003, twisted: 0.05, edge: [ 0.0014, 0.0042 ], ragged: { size: 0.007, high: 0.0009 }, bent: { radius: 0.086, narrows: 0.2 },
	chips: { per: 16, deep: [ 0.0008, 0.012 ], long: [ 3, 9 ], corners: 0.45, corner: [ 0.004, 0.03 ], broken: 0.16 },
	face: { grain: { length: 0.09, high: 0.0011, fall: 0.8, least: 0.0014 }, pits: [ { every: 0.018, radius: [ 0.0007, 0.0024 ], deep: 0.7, share: 0.2, crowd: 0.08 } ] },
	marks: [ { kind: 'drawn', on: [ 'top', 'under' ], apart: 0.0034, long: 0.16, high: 0.00042, grit: { per: 26, long: 0.11, deep: 0.0008 } } ],
	cracks: { size: 0.09, wide: 0.0011, deep: 0.0024, share: 0.24 }, grit: undefined,
	skin: {
		...BRICK.skin, beds: [ [ 0.56, 0.28, 0.135 ], [ 0.52, 0.23, 0.105 ], [ 0.6, 0.35, 0.19 ], [ 0.46, 0.18, 0.085 ], [ 0.58, 0.32, 0.16 ] ], drift: [ 0.11, 0.18 ], mottle: [ [ 0.03, 0.08 ], [ 0.008, 0.07 ], [ 0.0035, 0.06 ] ],
		grime: { colour: [ 0.1, 0.062, 0.042 ], most: 0.7, from: 0.16 },
		coats: [
			{ colour: [ [ 0.2, 0.15, 0.115 ], [ 0.085, 0.07, 0.06 ] ], share: 0.3, cover: 0.72, length: 0.055, gather: [ 0.16, 0.8 ], roughness: 0.92 },
			{ colour: [ [ 0.42, 0.37, 0.27 ], [ 0.32, 0.29, 0.21 ] ], share: 0.12, cover: 0.75, length: 0.012, sharp: 2.4, gather: [ 0.13, 0.9 ], roughness: 0.95 },
			{ colour: [ [ 0.55, 0.5, 0.43 ], [ 0.7, 0.67, 0.6 ] ], share: 0.1, cover: 0.7, length: 0.035, sharp: 3, gather: [ 0.2, 0.7 ], roughness: 0.95 },
		],
	},
	burnt: { colour: [ 0.14, 0.09, 0.075 ], share: 0.2, shaded: 0.2 }, fresh: { colour: [ 0.5, 0.18, 0.075 ], share: 0.8 }, fine: 0.0013,
};

/** The small grey tile, a quarter or so of a drum of clay thrown over a cloth: the cloth shows on its hollow side. */
const GREY_TILE: Block = {
	...HOLLOW_TILE, size: [ 0.185, 0.011, 0.2 ], bowed: 0.0016, twisted: 0.03, edge: [ 0.001, 0.0032 ], bent: { radius: 0.115, narrows: 0.1 },
	chips: { per: 26, deep: [ 0.0006, 0.008 ], long: [ 3, 9 ], corners: 0.4, corner: [ 0.002, 0.018 ], broken: 0.08 },
	marks: [ { kind: 'drawn', on: [ 'top' ], apart: 0.003, long: 0.09, high: 0.0004, grit: { per: 30, long: 0.08, deep: 0.0007 } }, { kind: 'cloth', on: [ 'under' ], apart: 0.0022, high: 0.0005 } ],
	skin: {
		...GREY_BRICK.skin, beds: [ [ 0.175, 0.172, 0.162 ], [ 0.14, 0.139, 0.134 ], [ 0.215, 0.208, 0.192 ], [ 0.158, 0.153, 0.142 ] ],
		coats: [ { colour: [ [ 0.34, 0.34, 0.31 ], [ 0.46, 0.455, 0.41 ] ], share: 0.22, cover: 0.75, length: 0.018, sharp: 3, gather: [ 0.08, 0.8 ], roughness: 0.95 }, { colour: [ [ 0.21, 0.185, 0.14 ], [ 0.15, 0.125, 0.09 ] ], share: 0.25, cover: 0.55, length: 0.05, roughness: 0.93 } ],
	},
	burnt: { colour: [ 0.06, 0.06, 0.06 ], share: 0.3, shaded: 0.3 }, fresh: { colour: [ 0.21, 0.207, 0.198 ], share: 0.75 }, fine: 0.0009,
};

/** A flat tile, its lower end cut round, two holes for the pegs it hangs by. */
const FLAT_TILE: Block = {
	...BRICK, size: [ 0.36, 0.015, 0.165 ], differ: 0.015, askew: 0.012, bowed: 0.004, twisted: 0.04, edge: [ 0.0012, 0.004 ], round: 0.092, holes: { at: [ [ - 0.15, 0.032 ], [ - 0.15, - 0.032 ] ], radius: 0.006 },
	chips: { per: 26, deep: [ 0.0006, 0.01 ], long: [ 3, 9 ], corners: 0.4, corner: [ 0.003, 0.03 ], broken: 0.16 },
	marks: [ { kind: 'drawn', on: [ 'top' ], apart: 0.0034, long: 0.12, high: 0.0005, grit: { per: 34, long: 0.09, deep: 0.0009 } } ], cracks: { size: 0.07, wide: 0.0012, deep: 0.0026, share: 0.3 }, grit: { every: 0.0019, size: 0.0011, colour: [ 0.5, 0.42, 0.33 ], share: 0.25 },
	skin: {
		...BRICK.skin, beds: [ [ 0.43, 0.16, 0.078 ], [ 0.38, 0.135, 0.07 ], [ 0.47, 0.2, 0.1 ], [ 0.32, 0.12, 0.075 ] ], drift: [ 0.09, 0.2 ],
		coats: [
			{ colour: [ [ 0.2, 0.155, 0.13 ], [ 0.1, 0.085, 0.08 ] ], share: 0.45, cover: 0.8, length: 0.05, gather: [ 0.16, 0.6 ], roughness: 0.92 },
			{ colour: [ [ 0.33, 0.26, 0.19 ], [ 0.42, 0.35, 0.27 ] ], share: 0.4, cover: 0.6, length: 0.05, sharp: 1.6, gather: [ 0.15, 0.7 ], roughness: 0.95 },
		],
	},
	burnt: { colour: [ 0.15, 0.085, 0.055 ], share: 0.25, shaded: 0.4 }, fine: 0.0011,
};

/** a warm grey limestone, some years after a hammer has been at it */
const LIMESTONE = {
	beds: [ [ 0.36, 0.305, 0.225 ], [ 0.29, 0.255, 0.2 ], [ 0.43, 0.37, 0.28 ], [ 0.34, 0.25, 0.15 ], [ 0.26, 0.235, 0.195 ] ], band: 0.25, differ: 0.16, drift: [ 0.16, 0.18 ], mottle: [ [ 0.03, 0.12 ], [ 0.01, 0.1 ], [ 0.004, 0.08 ] ],
	iron: { colour: [ 0.33, 0.19, 0.09 ], share: 0.32, length: 0.12 }, grime: { colour: [ 0.08, 0.068, 0.046 ], most: 0.75, from: 0.1 }, edge: 0.22, top: 0.06,
	coats: [ { colour: [ [ 0.23, 0.18, 0.12 ], [ 0.17, 0.13, 0.085 ] ], share: 0.24, cover: 0.6, length: 0.07, hollow: 0.6, roughness: 0.92 }, { colour: [ [ 0.24, 0.225, 0.16 ], [ 0.13, 0.13, 0.085 ] ], share: 0.22, cover: 0.55, length: 0.09, gather: [ 0.3, 0.7 ], roughness: 0.9 } ],
	roughness: [ 0.86, 0.4 ],
} as const;

/** A stone as it was broken for a wall: struck faces, sharp ridges, a corner gone here and there. */
const RUBBLE: Block = {
	surface: 'stone', size: [ 0.27, 0.13, 0.19 ], differ: 0.22, askew: 0.12, bowed: 0, twisted: 0, edge: [ 0.001, 0.009 ], wears: 0.07, ragged: { size: 0.011, high: 0.0014 }, faces: { count: 7, uneven: 0.34 },
	chips: { per: 9, deep: [ 0.003, 0.02 ], long: [ 3, 7 ], corners: 0, corner: [ 0, 0 ] },
	face: { sheets: [ { length: 0.12, piece: 0.05, high: 0.0036, share: 0.45, worn: 0.8, lean: 0.16, ragged: 0.7 } ], dishes: [ { size: 0.06, deep: 0.0024, worn: 0.8 }, { size: 0.013, deep: 0.0004, worn: 0.5, patch: 0.08 } ], grain: { length: 0.05, high: 0.0012, fall: 0.8, least: 0.002 } },
	torn: { dishes: [ { size: 0.022, deep: 0.0011, worn: 1 }, { size: 0.007, deep: 0.0004, worn: 1 } ], grain: { length: 0.02, high: 0.0008, fall: 0.6, least: 0.002 } },
	marks: [], cracks: { size: 0.09, wide: 0.0014, deep: 0.004, share: 0.3 }, skin: LIMESTONE, fresh: { colour: [ 0.47, 0.41, 0.31 ], share: 0.5 }, fine: 0.0018,
};

/** a buff sandstone that has stood in smoke and rain: its skin has gone dark, and every stroke cut through it is pale */
const SANDSTONE = {
	...LIMESTONE, beds: [ [ 0.47, 0.365, 0.225 ], [ 0.43, 0.315, 0.18 ], [ 0.5, 0.4, 0.265 ], [ 0.44, 0.285, 0.135 ] ], band: 0.4, differ: 0.12, iron: { colour: [ 0.42, 0.23, 0.09 ], share: 0.3, length: 0.14 }, grime: { colour: [ 0.16, 0.115, 0.07 ], most: 0.5, from: 0.25 }, edge: 0.3,
	coats: [ { colour: [ [ 0.15, 0.125, 0.12 ], [ 0.095, 0.083, 0.085 ] ], share: 0.42, cover: 0.8, length: 0.075, sharp: 1.5, gather: [ 0.24, 0.6 ], hollow: - 0.9, roughness: 0.9 }, { colour: [ [ 0.33, 0.25, 0.15 ], [ 0.27, 0.2, 0.115 ] ], share: 0.3, cover: 0.5, length: 0.06, roughness: 0.92 } ],
} as const;

/** A block dressed with the chisel: a flat border round each face, rows of strokes within. */
const DRESSED: Block = {
	...RUBBLE, skin: SANDSTONE, fresh: { colour: [ 0.52, 0.4, 0.24 ], share: 0.7 }, size: [ 0.46, 0.24, 0.26 ], differ: 0.02, askew: 0.006, faces: undefined, edge: [ 0.0016, 0.006 ], ragged: { size: 0.007, high: 0.0011 },
	chips: { per: 14, deep: [ 0.0012, 0.013 ], long: [ 3, 8 ], corners: 0.5, corner: [ 0.004, 0.03 ] },
	face: { grain: { length: 0.09, high: 0.0012, fall: 0.8, least: 0.002 }, pits: [ { every: 0.02, radius: [ 0.001, 0.005 ], deep: 0.7, share: 0.2, crowd: 0.09 } ] },
	marks: [ { kind: 'strokes', on: [ 'top', 'under', 'sides', 'ends' ], way: 0.95, apart: 0.0085, long: 0.05, deep: 0.0021, sure: 0.3, share: 0.62, margin: { wide: 0.024, apart: 0.0058, proud: 0.0016 } } ],
	cracks: { size: 0.2, wide: 0.001, deep: 0.003, share: 0.16 }, fine: 0.0017,
};

/** A slab split along its bed: two level sides that end in thin steps, the rim broken with the hammer. */
const SLAB: Block = {
	...RUBBLE, size: [ 0.56, 0.042, 0.42 ], differ: 0.12, askew: 0.03, faces: undefined, sides: { count: 6, uneven: 0.7 }, edge: [ 0.0012, 0.006 ], ragged: { size: 0.014, high: 0.0018 },
	chips: { per: 16, deep: [ 0.002, 0.022 ], long: [ 3, 8 ], corners: 0, corner: [ 0, 0 ] },
	face: { sheets: [ { length: 0.3, piece: 0.12, high: 0.0026, share: 0.5, worn: 0.8, ragged: 1 }, { length: 0.12, piece: 0.04, high: 0.0011, share: 0.45, worn: 0.7, ragged: 1.2 } ], grain: { length: 0.12, high: 0.0016, fall: 0.95, least: 0.002 } },
	cracks: { size: 0.25, wide: 0.0014, deep: 0.004, share: 0.06 }, fine: 0.0018,
	skin: { ...LIMESTONE, beds: [ [ 0.31, 0.29, 0.25 ], [ 0.235, 0.225, 0.2 ], [ 0.37, 0.345, 0.295 ], [ 0.27, 0.245, 0.215 ], [ 0.31, 0.255, 0.185 ] ], band: 0.012 },
};

/** Earth trodden with straw, pressed into a wooden frame and dried in the sun. */
const MUD_BRICK: Block = {
	surface: 'earth', size: [ 0.36, 0.1, 0.18 ], differ: 0.025, askew: 0.02, bowed: 0.004, twisted: 0.03, edge: [ 0.004, 0.014 ], wears: 0.07, ragged: { size: 0.012, high: 0.0022 },
	chips: { per: 10, deep: [ 0.002, 0.022 ], long: [ 2.6, 6 ], corners: 0.6, corner: [ 0.006, 0.04 ], broken: 0.06 },
	face: { grain: { length: 0.09, high: 0.0032, fall: 0.62, least: 0.002 }, pits: [ { every: 0.022, radius: [ 0.001, 0.005 ], deep: 0.7, share: 0.3, crowd: 0.09 } ] },
	torn: { dishes: [ { size: 0.016, deep: 0.003, worn: 1 }, { size: 0.007, deep: 0.0012, worn: 1 } ], grain: { length: 0.014, high: 0.0016, fall: 0.5, least: 0.002 } },
	marks: [ { kind: 'swept', on: [ 'top' ], wide: 0.075, long: 0.16, high: 0.0032, lines: { apart: 0.007, deep: 0.0011 } }, { kind: 'drawn', on: [ 'sides', 'ends' ], apart: 0.006, long: 0.08, high: 0.0009, grit: { per: 22, long: 0.08, deep: 0.0018 } } ],
	cracks: { size: 0.075, wide: 0.0026, deep: 0.006, share: 0.6 }, straw: { per: 9000, long: [ 0.012, 0.09 ], wide: [ 0.0012, 0.0042 ], colours: [ [ 0.52, 0.37, 0.16 ], [ 0.42, 0.285, 0.12 ], [ 0.6, 0.46, 0.235 ], [ 0.35, 0.26, 0.14 ] ] },
	skin: {
		beds: [ [ 0.35, 0.235, 0.155 ], [ 0.31, 0.2, 0.13 ], [ 0.385, 0.27, 0.185 ] ], band: 40, differ: 0.08, drift: [ 0.12, 0.14 ], mottle: [ [ 0.02, 0.1 ], [ 0.006, 0.12 ] ], grime: { colour: [ 0.12, 0.08, 0.05 ], most: 0.7, from: 0.12 }, edge: 0.16, top: 0.04,
		coats: [ { colour: [ [ 0.42, 0.335, 0.24 ], [ 0.46, 0.38, 0.28 ] ], share: 0.25, cover: 0.5, length: 0.09, roughness: 0.95 } ], roughness: [ 0.94, 0.4 ],
	},
	fresh: { colour: [ 0.25, 0.165, 0.1 ], share: 0.4 }, fine: 0.0016,
};

/** What lies between the bricks of a wall, scraped back a little from their face. */
const MORTAR: Block = {
	surface: 'lime', size: [ 1, 1, 0.09 ], differ: 0, askew: 0, bowed: 0, twisted: 0, edge: [ 0.001, 0.004 ], wears: 0.05, chips: { per: 0, deep: [ 0, 0 ], long: [ 0, 0 ], corners: 0, corner: [ 0, 0 ] },
	face: { grain: { length: 0.05, high: 0.002, fall: 0.7, least: 0.002 }, pits: [ { every: 0.014, radius: [ 0.0008, 0.0035 ], deep: 0.8, share: 0.35, crowd: 0.05 } ] }, torn: { grain: { length: 0.01, high: 0.0008, fall: 0.6, least: 0.002 } }, marks: [],
	skin: {
		beds: [ [ 0.47, 0.39, 0.275 ], [ 0.41, 0.33, 0.225 ], [ 0.52, 0.44, 0.32 ] ], band: 40, differ: 0.05, drift: [ 0.1, 0.12 ], mottle: [ [ 0.02, 0.1 ], [ 0.005, 0.1 ] ], grime: { colour: [ 0.1, 0.08, 0.055 ], most: 0.8, from: 0.1 }, edge: 0.15, top: 0,
		coats: [ { colour: [ [ 0.2, 0.165, 0.115 ], [ 0.14, 0.12, 0.085 ] ], share: 0.3, cover: 0.6, length: 0.08, roughness: 0.94 } ], roughness: [ 0.93, 0.3 ],
	},
	fresh: { colour: [ 0.45, 0.4, 0.32 ], share: 0 }, fine: 0.002,
};

/** Lime laid on a wall as thick as a finger, smoothed by hand and brushed over with whitewash; here and there it has come off. */
const LIME: Coat = {
	surface: 'lime', thick: 0.014, waves: { length: 0.2, high: 0.0065 }, off: { piece: 0.05, share: 0.26, length: 0.3, ragged: 0.0032 }, skim: { thick: 0.0018, back: 0.034, share: 0.4 }, edge: 0.0016,
	face: { sheets: [ { length: 0.16, piece: 0.06, high: 0.0008, share: 0.42, worn: 1, ragged: 1.3 } ], grain: { length: 0.05, high: 0.0011, fall: 0.8, least: 0.002 }, pits: [ { every: 0.02, radius: [ 0.0008, 0.0026 ], deep: 0.5, share: 0.3, crowd: 0.09 } ] },
	torn: { grain: { length: 0.03, high: 0.0012, fall: 0.5, least: 0.0015 }, pits: [ { every: 0.009, radius: [ 0.0008, 0.0024 ], deep: 0.7, share: 0.4, crowd: 0.03 } ] },
	marks: [ { kind: 'swept', on: [ 'top' ], wide: 0.09, long: 0.34, high: 0.0002, lines: { apart: 0.0028, deep: 0.0006 } } ], cracks: { size: 0.17, wide: 0.0011, deep: 0.0024, share: 0.3 },
	skin: {
		beds: [ [ 0.82, 0.79, 0.72 ], [ 0.79, 0.755, 0.675 ], [ 0.84, 0.815, 0.755 ] ], band: 40, differ: 0.02, drift: [ 0.03, 0.25 ], mottle: [ [ 0.05, 0.03 ], [ 0.012, 0.03 ] ], grime: { colour: [ 0.36, 0.3, 0.21 ], most: 0.5, from: 0.16 }, edge: 0.04, top: 0,
		coats: [ { colour: [ [ 0.62, 0.55, 0.42 ], [ 0.54, 0.47, 0.35 ] ], share: 0.22, cover: 0.5, length: 0.2, roughness: 0.94 }, { colour: [ [ 0.42, 0.4, 0.33 ], [ 0.33, 0.32, 0.26 ] ], share: 0.12, cover: 0.4, length: 0.1, sharp: 1.6, gather: [ 0.3, 0.7 ], roughness: 0.94 } ], roughness: [ 0.9, 0.3 ],
	},
	fresh: { colour: [ 0.46, 0.37, 0.255 ], share: 1 }, fine: 0.0012,
};

/** What everything out of the forge has in common: the marks of the hammer, the scale, the rust. */
const FORGED = {
	surface: 'iron', marks: [], face: { dishes: [ { size: 0.015, deep: 0.00028, worn: 1 } ], grain: { length: 0.014, high: 0.0003, fall: 0.8, least: 0.0006 }, pits: [ { every: 0.005, radius: [ 0.0004, 0.0017 ], deep: 0.45, share: 0.4, crowd: 0.02 } ] }, torn: {},
	skin: {
		beds: [ [ 0.052, 0.046, 0.044 ], [ 0.07, 0.057, 0.05 ], [ 0.042, 0.04, 0.041 ] ], band: 40, differ: 0.1, drift: [ 0.15, 0.03 ], mottle: [ [ 0.006, 0.2 ], [ 0.002, 0.2 ] ], grime: { colour: [ 0.03, 0.018, 0.012 ], most: 0.7, from: 0.15 }, edge: 0.3, top: 0,
		coats: [ { colour: [ [ 0.2, 0.082, 0.034 ], [ 0.12, 0.05, 0.026 ] ], share: 0.55, cover: 0.85, length: 0.018, roughness: 0.93 }, { colour: [ [ 0.33, 0.15, 0.055 ], [ 0.25, 0.1, 0.036 ] ], share: 0.24, cover: 0.75, length: 0.007, sharp: 2, roughness: 0.96 } ], roughness: [ 0.62, 0.5 ],
	},
	fresh: { colour: [ 0.1, 0.09, 0.08 ], share: 0 },
} as const;

const NAIL: Nail = { ...FORGED, long: 0.085, thick: [ 0.0062, 0.0014 ], bent: 0.002, head: { wide: 0.0145, high: 0.0042, blows: 4 }, fine: 0.0004 };

const STRAP: Strap = { ...FORGED, long: 0.43, wide: [ 0.052, 0.03 ], thick: 0.0045, lobe: { radius: 0.021, tip: 0.012 }, pin: 0.0075, holes: { at: [ 0.05, 0.17, 0.3, 0.43 ], radius: 0.0036 }, fine: 0.0007 };

/** What every piece of timber has in common: the tree it came from and how its painted years lie on it. */
const FROM_PINE = {
	wood: 'timber', end: 'timberEnd', stem: { radius: 0.16, year: 0.0024, rises: 0.4, strays: 0.014, bends: 0.9, uneven: 0.28, sap: 20, knots: { per: 4, radius: [ 0.007, 0.022 ], slope: [ 0.15, 0.5 ] } },
	years: 32, along: 0.6, across: 0.15, round: 3,
} as const;

/** A beam squared with the axe, the tree's middle in it. */
const BEAM: Timber = {
	...FROM_PINE, size: [ 1.7, 0.2, 0.19 ], differ: [ 0, 0.04, 0.04 ], heart: { up: [ - 0.02, 0.02 ], across: [ - 0.02, 0.02 ] },
	broad: { kind: 'hewn', long: 0.085, wide: 0.1, deep: 0.0026, torn: 0.32 }, narrow: { kind: 'hewn', long: 0.09, wide: 0.11, deep: 0.0028, torn: 0.32 }, ends: { kind: 'sawn', every: 0.0042, deep: 0.0005, lean: 0.1 },
	askew: 0.004, bowed: 0.006, cupped: 0, wound: 0.02, edge: [ 0.0012, 0.007 ], wears: 0.1, checks: { per: 4, long: [ 0.1, 1 ], wide: [ 0.0007, 0.005 ], deep: [ 0.25, 0.95 ] }, fine: [ 0.003, 0.0013 ],
};

/** A board sawn from beside the heart: its years open into flames down its middle. */
const PLANK: Timber = {
	...FROM_PINE, stem: { ...FROM_PINE.stem, radius: 0.21, knots: { per: 4, radius: [ 0.02, 0.06 ], slope: [ 0.15, 0.5 ] } }, size: [ 1.4, 0.025, 0.19 ], differ: [ 0, 0.05, 0.07 ], heart: { up: [ - 0.1, - 0.03 ], across: [ - 0.05, 0.05 ] }, broad: { kind: 'sawn', every: 0.0085, deep: 0.00002, lean: 0.14 }, narrow: { kind: 'sawn', every: 0.0085, deep: 0.00005, lean: 0.2 }, ends: { kind: 'sawn', every: 0.004, deep: 0.0005, lean: 0.1 },
	askew: 0.0015, bowed: 0.004, cupped: 0.0025, wound: 0.02, edge: [ 0.0009, 0.004 ], wears: 0.1, checks: { per: 3, long: [ 0.06, 0.6 ], wide: [ 0.0006, 0.003 ], deep: [ 0.1, 0.4 ] }, fine: [ 0.0026, 0.0011 ],
};

/** A shingle split off a short block toward the pith, thin at its upper end. */
const SHINGLE: Timber = {
	...FROM_PINE, stem: { ...FROM_PINE.stem, radius: 0.24, year: 0.0018, knots: { ...FROM_PINE.stem.knots, per: 0 } }, size: [ 0.5, 0.015, 0.115 ], differ: [ 0.012, 0.12, 0.2 ], tapers: [ 0.55, 0 ], heart: { up: [ - 0.012, 0.012 ], across: [ 0.09, 0.16 ] },
	broad: { kind: 'split', long: 0.22, wide: 0.013, high: 0.0012 }, narrow: { kind: 'split', long: 0.2, wide: 0.01, high: 0.0008 }, ends: { kind: 'sawn', every: 0.0035, deep: 0.0004, lean: 0.1 },
	askew: 0.006, bowed: 0.004, cupped: 0.0012, wound: 0.05, edge: [ 0.0007, 0.0028 ], wears: 0.05, checks: { per: 2.5, long: [ 0.05, 0.25 ], wide: [ 0.0006, 0.0022 ], deep: [ 0.05, 0.3 ] }, fine: [ 0.0022, 0.0009 ],
};

/** A long pole of climbing cane, its sheaths torn off, some of its skin still on. */
const CANE: Cane = { surface: 'cane', radius: [ 0.0065, 0.013 ], oval: 0.03, joints: { every: [ 0.17, 0.38 ], high: 0.00042 }, skin: { share: 0.68, long: 0.34, wide: 0.0075, thick: 0.0003 }, wood: [ 0.1, 0.32 ], bark: [ 0.38, 0.82 ], fine: 0.0022, columns: 28 };

/** A piece of linen as broad as the loom, hemmed all round. */
const LINEN: Cloth = { surface: 'linen', size: [ 0.78, 1.5 ], stiff: 0.05, hem: { wide: 0.014, thick: 0.0009 }, creases: { size: 0.075, high: 0.0023 }, pressed: { across: 4, along: 8, high: 0.0017 }, tile: 0.108, fine: 0.0045 };

/** A small pane cut from a blown cylinder. */
const PANE: Pane = { surface: 'glass', thick: 0.0024, waves: [ { apart: 0.12, long: 2.4, high: 0.0003 }, { apart: 0.045, long: 3.5, high: 0.00005 }, { apart: 0.016, long: 5, high: 0.000004 } ], bubbles: { per: 90, long: [ 0.0009, 0.007 ], slim: 3 }, rim: 0.035, fine: 0.003 };

/** What holds the glass in its frame: chalk and oil, gone hard and brittle. */
const PUTTY: Block = {
	...MORTAR, size: [ 1, 0.0085, 0.0085 ], edge: [ 0.0006, 0.002 ], wears: 0.02, ragged: { size: 0.004, high: 0.0004 }, chips: { per: 9, deep: [ 0.0004, 0.003 ], long: [ 3, 8 ], corners: 0, corner: [ 0, 0 ] },
	face: { grain: { length: 0.03, high: 0.0005, fall: 0.8, least: 0.001 } }, torn: { grain: { length: 0.006, high: 0.0005, fall: 0.6, least: 0.001 } }, cracks: { size: 0.03, wide: 0.0007, deep: 0.0016, share: 0.5 },
	skin: { ...MORTAR.skin, beds: [ [ 0.52, 0.48, 0.41 ], [ 0.46, 0.42, 0.35 ], [ 0.57, 0.54, 0.47 ] ] }, fresh: { colour: [ 0.6, 0.57, 0.5 ], share: 0.6 }, fine: 0.0009,
};

export const COMMON = { materials: MATERIALS as Record<string, PartMaterial>, brick: BRICK, greyBrick: GREY_BRICK, hollowTile: HOLLOW_TILE, greyTile: GREY_TILE, flatTile: FLAT_TILE, rubble: RUBBLE, dressed: DRESSED, slab: SLAB, mudBrick: MUD_BRICK, mortar: MORTAR, lime: LIME, nail: NAIL, strap: STRAP, beam: BEAM, plank: PLANK, shingle: SHINGLE, cane: CANE, linen: LINEN, pane: PANE, putty: PUTTY };

// What grows thin and is bound, laid or twisted: straw and reeds, palm and grass, rods and canes with their skin on,
// bark, bamboo, and the cords made of them; and logs as they grew.
import { type Leaf, type Materials, type Mineral, type Rind, dry } from './Weather.ts';
import { lime } from './Lime.ts';
import { stone } from './Stone.ts';

const grassStalk: Rind = {
	kind: 'rind', gloss: 0.45, shine: 0.5, relief: 0.0002, mottle: 0.28,
	ages: [ [ 0.54, 0.44, 0.27 ], [ 0.51, 0.395, 0.24 ], [ 0.41, 0.305, 0.186 ], [ 0.275, 0.2, 0.124 ], [ 0.138, 0.098, 0.063 ], [ 0.045, 0.032, 0.023 ] ],
	paint: { kind: 'straw', lines: 9, ribbed: 0.4, streaks: 0.4, spots: 0.4, cracks: 0, dark: 0, rib: 0, tiles: 1, size: 512 },
	weathering: { ages: 0.36, bleached: [ 0.36, 0.335, 0.295 ], bleach: 0.7, mould: { colour: [ 0.1, 0.09, 0.075 ], share: 0.25, long: 0.12, wide: 0.05 }, soaked: [ 0.45, 0.4, 0.36 ], slick: 0.25, moss: 0.4 },
};
const grassLeaf: Leaf = {
	kind: 'sheet', gloss: 0.5, matt: 0.62, shine: 0.42, pale: 1.08, relief: 0.00022, mottle: 0.26, through: [ 1.05, 0.86, 0.55 ], share: 0.34, vein: [ 0.72, 0.66, 0.58 ],
	ages: [ [ 0.52, 0.435, 0.275 ], [ 0.49, 0.388, 0.248 ], [ 0.395, 0.302, 0.194 ], [ 0.275, 0.204, 0.132 ], [ 0.148, 0.106, 0.07 ], [ 0.05, 0.036, 0.025 ] ],
	paint: { kind: 'straw', lines: 15, ribbed: 0.7, streaks: 0.5, spots: 0.4, cracks: 0, dark: 0, rib: 0.13, tiles: 6, size: 1024 },
	weathering: { ages: 0.36, bleached: [ 0.36, 0.335, 0.295 ], bleach: 0.7, mould: { colour: [ 0.1, 0.09, 0.075 ], share: 0.25, long: 0.12, wide: 0.05 }, soaked: [ 0.45, 0.4, 0.36 ], slick: 0.25, moss: 0.6 },
};
const yarn: Rind = {
	kind: 'rind', gloss: 0.85, shine: 0.2, relief: 0.00016, mottle: 0.5,
	ages: [ [ 0.42, 0.31, 0.185 ], [ 0.35, 0.25, 0.145 ], [ 0.265, 0.185, 0.108 ], [ 0.18, 0.13, 0.081 ], [ 0.09, 0.066, 0.045 ], [ 0.022, 0.017, 0.013 ] ],
	paint: { kind: 'fibre', fibres: 130, long: 11, loose: 0.8, size: 1024 },
	weathering: { ages: 0.35, bleached: [ 0.28, 0.26, 0.225 ], bleach: 0.7, mould: { colour: [ 0.09, 0.08, 0.068 ], share: 0.3, long: 0.06, wide: 0.05 }, soaked: [ 0.42, 0.38, 0.34 ], slick: 0.2, moss: 0.4 },
};
const fibre: Rind = {
	kind: 'rind', gloss: 0.6, shine: 0.35, relief: 0, mottle: 0,
	ages: [ [ 0.56, 0.44, 0.285 ], [ 0.48, 0.365, 0.23 ], [ 0.38, 0.28, 0.175 ], [ 0.26, 0.195, 0.125 ], [ 0.14, 0.105, 0.072 ], [ 0.04, 0.03, 0.022 ] ],
	paint: { kind: 'straw', lines: 1, ribbed: 0, streaks: 0, spots: 0, cracks: 0, dark: 0, rib: 0, tiles: 1, size: 16 },
	weathering: { ages: 0.35, bleached: [ 0.34, 0.32, 0.28 ], bleach: 0.7, mould: { colour: [ 0.1, 0.09, 0.075 ], share: 0, long: 0.1, wide: 0.1 }, soaked: [ 0.42, 0.38, 0.34 ], slick: 0.2, moss: 0 },
};
/** a climbing cane: tan where its skin has flaked off, red-brown to violet where it has stayed */
const cane: Rind = {
	kind: 'rind', gloss: 0.52, shine: 0.42, relief: 0.00016, mottle: 0.26,
	ages: [ [ 0.54, 0.39, 0.22 ], [ 0.44, 0.265, 0.13 ], [ 0.29, 0.14, 0.075 ], [ 0.155, 0.074, 0.05 ], [ 0.075, 0.042, 0.036 ], [ 0.025, 0.017, 0.015 ] ],
	paint: { kind: 'grain', fibres: 46, long: 16, cracks: 14, dark: 0.7, streaks: 0.5, holes: 0, size: 1024 },
	weathering: { ages: 0.3, bleached: [ 0.33, 0.29, 0.235 ], bleach: 0.55, mould: { colour: [ 0.2, 0.19, 0.115 ], share: 0.35, long: 0.1, wide: 0.018 }, soaked: [ 0.44, 0.4, 0.37 ], slick: 0.3, moss: 0.4 },
};
/** Straw a few years on the roof: grey-brown where rain and sun get at it, gold where they do not; changed every autumn; by the sea, brown where it stays wet and silver on the ridge; after ten winters. */
const OLD = { ages: 0.34, bleached: [ 0.225, 0.194, 0.155 ], bleach: 0.8, mould: { colour: [ 0.1, 0.082, 0.058 ], share: 0.34, long: 0.14, wide: 0.05 }, soaked: [ 0.45, 0.4, 0.36 ], slick: 0.25, moss: 0.35 } as const, NEW = { ages: 0.12, bleached: [ 0.46, 0.38, 0.245 ], bleach: 0.6, mould: { colour: [ 0.2, 0.15, 0.09 ], share: 0.12, long: 0.14, wide: 0.05 }, soaked: [ 0.6, 0.55, 0.48 ], slick: 0.25, moss: 0 } as const;
const GREYED = { ages: 0.5, bleached: [ 0.33, 0.3, 0.26 ], bleach: 0.8, mould: { colour: [ 0.085, 0.07, 0.055 ], share: 0.42, long: 0.25, wide: 0.05 }, soaked: [ 0.42, 0.37, 0.33 ], slick: 0.25, moss: 0.35 } as const;
const GREY = { bleached: [ 0.3, 0.275, 0.232 ], bleach: 1.2, ages: 0.12 } as const, GREY_AGES: Rind[ 'ages' ] = [ [ 0.55, 0.47, 0.34 ], [ 0.5, 0.42, 0.3 ], [ 0.43, 0.352, 0.25 ], [ 0.35, 0.284, 0.205 ], [ 0.25, 0.202, 0.15 ], [ 0.12, 0.096, 0.074 ] ];
const PURPLE: Leaf[ 'ages' ] = [ [ 0.4, 0.395, 0.385 ], [ 0.3, 0.288, 0.275 ], [ 0.182, 0.162, 0.15 ], [ 0.112, 0.088, 0.08 ], [ 0.058, 0.043, 0.04 ], [ 0.024, 0.018, 0.017 ] ], WEEDY: Leaf[ 'ages' ] = [ [ 0.13, 0.15, 0.04 ], [ 0.09, 0.105, 0.03 ], [ 0.055, 0.066, 0.02 ], [ 0.033, 0.04, 0.014 ], [ 0.018, 0.02, 0.009 ], [ 0.008, 0.009, 0.005 ] ];
/** The fibre of a palm's trunk: nearly black, and it does not rot. */
const palmHair: Rind = { ...yarn, ages: [ [ 0.075, 0.05, 0.036 ], [ 0.05, 0.034, 0.026 ], [ 0.034, 0.024, 0.02 ], [ 0.024, 0.018, 0.015 ], [ 0.015, 0.012, 0.01 ], [ 0.008, 0.007, 0.006 ] ], weathering: { ...yarn.weathering, bleached: [ 0.12, 0.1, 0.085 ], bleach: 0.4 } };
/** Its skin mirrors like varnish where it is whole; split, sawn or weathered it is as dull as any wood. */
const bamboo: Mineral = { ...lime, shine: 0.28, finish: { shine: 0.5, grain: 0.12 }, grain: { side: 0.05, texels: 1024, rough: { length: 0.003, high: 0.00004, fall: 0.8 }, grains: [ { size: 0.0006, high: 0.00003, differ: 0.12, share: 0.5 } ], pits: [], shade: 0.12, stain: 0.05 }, weathering: { grime: { colour: [ 0.07, 0.052, 0.034 ], open: 0.12, low: 0.6 }, lichen: { colours: [ [ 0.3, 0.32, 0.25 ], [ 0.42, 0.4, 0.3 ] ], share: 0 }, soaked: [ 0.52, 0.46, 0.4 ], slick: 0.3, moss: 0.6 } };

/** Straw and leaves. */
export const STRAWS = {
	grassStalk, grassLeaf,
	straw: { ...grassStalk, weathering: OLD },
	strawLeaf: { ...grassLeaf, weathering: OLD },
	newStraw: { ...grassStalk, weathering: NEW },
	newStrawLeaf: { ...grassLeaf, weathering: NEW },
	greyStraw: { ...grassStalk, weathering: { ...OLD, ...GREY }, ages: GREY_AGES },
	greyStrawLeaf: { ...grassLeaf, weathering: { ...OLD, ...GREY }, ages: GREY_AGES },
	thatchStalk: { ...grassStalk, weathering: GREYED },
	thatchLeaf: { ...grassLeaf, weathering: GREYED },
	// green at its foot, straw at its tips and after a dry summer
	grass: { ...grassLeaf, gloss: 0.6, through: [ 0.75, 1, 0.3 ], share: 0.4, vein: [ 0.6, 0.72, 0.4 ], ages: [ [ 0.105, 0.17, 0.035 ], [ 0.15, 0.205, 0.05 ], [ 0.235, 0.235, 0.085 ], [ 0.345, 0.29, 0.14 ], [ 0.3, 0.235, 0.13 ], [ 0.11, 0.085, 0.055 ] ], weathering: { ...grassLeaf.weathering, bleach: 0.12, moss: 0 } },
	palmLeaf: { ...grassLeaf, ages: [ [ 0.42, 0.37, 0.29 ], [ 0.35, 0.305, 0.24 ], [ 0.27, 0.228, 0.178 ], [ 0.19, 0.157, 0.122 ], [ 0.105, 0.084, 0.065 ], [ 0.04, 0.031, 0.024 ] ], weathering: { ...GREYED, bleached: [ 0.36, 0.345, 0.315 ] } },
	/** eelgrass and tangle, dried on a roof and wet from the sea */
	seaweed: { ...grassLeaf, gloss: 0.6, share: 0.12, through: [ 0.8, 0.62, 0.42 ], ages: PURPLE, weathering: { ...GREYED, ages: 0.3, bleached: [ 0.36, 0.35, 0.33 ], mould: { ...GREYED.mould, colour: [ 0.07, 0.056, 0.05 ] } } },
	wetWeed: { ...grassLeaf, gloss: 0.25, shine: 0.6, share: 0.3, through: [ 0.6, 0.8, 0.2 ], ages: WEEDY, weathering: { ...GREYED, ages: 0.1, bleach: 0.05 } },
	/** the hair of a sugar palm in a mat, black on the oldest roofs */
	palmHairMat: { ...grassLeaf, ages: [ [ 0.05, 0.044, 0.038 ], [ 0.04, 0.035, 0.03 ], [ 0.032, 0.028, 0.025 ], [ 0.06, 0.048, 0.036 ], [ 0.026, 0.023, 0.021 ], [ 0.015, 0.013, 0.012 ] ], weathering: { ages: 0.2, bleached: [ 0.13, 0.12, 0.105 ], bleach: 0.35, mould: { colour: [ 0.06, 0.07, 0.04 ], share: 0.2, long: 0.12, wide: 0.05 }, soaked: [ 0.45, 0.42, 0.4 ], slick: 0.25, moss: 0.6 } },
} as const satisfies Materials;

/** Rods, canes and bark. */
export const RODS = {
	cane,
	/** split from a leaf; split from a stout cane: one side its smooth skin, the other all fibres */
	leafStrip: {
		kind: 'sheet', gloss: 0.38, matt: 0.6, shine: 0.45, pale: 1.05, relief: 0.00026, mottle: 0.34, through: [ 1.1, 0.72, 0.36 ], share: 0.12, vein: [ 0.7, 0.62, 0.54 ],
		ages: [ [ 0.48, 0.385, 0.215 ], [ 0.44, 0.315, 0.162 ], [ 0.335, 0.21, 0.102 ], [ 0.21, 0.125, 0.063 ], [ 0.11, 0.076, 0.05 ], [ 0.035, 0.027, 0.022 ] ],
		paint: { kind: 'straw', lines: 26, ribbed: 0.6, streaks: 0.55, spots: 0.5, cracks: 0, dark: 0, rib: 0, tiles: 5, size: 1024 },
		weathering: { ages: 0.38, bleached: [ 0.29, 0.27, 0.235 ], bleach: 0.6, mould: { colour: [ 0.1, 0.092, 0.082 ], share: 0.35, long: 0.09, wide: 0.07 }, soaked: [ 0.45, 0.4, 0.36 ], slick: 0.2, moss: 0.5 },
	},
	splint: {
		kind: 'sheet', gloss: 0.42, matt: 0.66, shine: 0.5, pale: 0.92, relief: 0.0006, mottle: 0.36, through: [ 1.1, 0.7, 0.34 ], share: 0.1, vein: [ 0.3, 0.235, 0.18 ],
		ages: [ [ 0.54, 0.42, 0.205 ], [ 0.49, 0.335, 0.138 ], [ 0.38, 0.226, 0.08 ], [ 0.255, 0.146, 0.056 ], [ 0.13, 0.083, 0.046 ], [ 0.04, 0.029, 0.022 ] ],
		paint: { kind: 'straw', lines: 34, ribbed: 0.8, streaks: 0.8, spots: 0.5, cracks: 6, dark: 0.9, rib: 0, tiles: 5, size: 1024 },
		weathering: { ages: 0.36, bleached: [ 0.33, 0.285, 0.22 ], bleach: 0.35, mould: { colour: [ 0.11, 0.088, 0.066 ], share: 0.2, long: 0.09, wide: 0.07 }, soaked: [ 0.45, 0.4, 0.36 ], slick: 0.2, moss: 0.5 },
	},
	// hazel with its bark on, cut in winter; the same split, on a roof; rods from a hedge
	hazel: { ...cane, gloss: 0.7, shine: 0.3, ages: [ [ 0.46, 0.33, 0.2 ], [ 0.34, 0.235, 0.14 ], [ 0.235, 0.16, 0.105 ], [ 0.165, 0.118, 0.082 ], [ 0.105, 0.078, 0.057 ], [ 0.035, 0.026, 0.02 ] ] },
	roofHazel: { ...cane, ages: [ [ 0.5, 0.37, 0.22 ], [ 0.42, 0.29, 0.165 ], [ 0.3, 0.19, 0.11 ], [ 0.19, 0.115, 0.07 ], [ 0.1, 0.065, 0.045 ], [ 0.03, 0.022, 0.018 ] ], weathering: { ...cane.weathering, bleached: [ 0.3, 0.27, 0.225 ], bleach: 0.45 } },
	hedgeRod: { ...cane, gloss: 0.72, shine: 0.3, ages: [ [ 0.42, 0.31, 0.19 ], [ 0.31, 0.215, 0.13 ], [ 0.215, 0.15, 0.1 ], [ 0.15, 0.108, 0.076 ], [ 0.095, 0.07, 0.052 ], [ 0.03, 0.022, 0.018 ] ] },
	bamboo,
	bark: {
		kind: 'rind', gloss: 0.92, shine: 0.12, relief: 0.0012, mottle: 0.4,
		ages: [ [ 0.24, 0.145, 0.08 ], [ 0.2, 0.12, 0.066 ], [ 0.145, 0.088, 0.05 ], [ 0.095, 0.061, 0.038 ], [ 0.05, 0.034, 0.023 ], [ 0.014, 0.01, 0.008 ] ],
		paint: { kind: 'grain', fibres: 60, long: 7, cracks: 30, dark: 0.95, streaks: 0.6, holes: 0, size: 1024 },
		weathering: { ages: 0.3, bleached: [ 0.2, 0.19, 0.17 ], bleach: 0.5, mould: { colour: [ 0.07, 0.062, 0.055 ], share: 0.3, long: 0.1, wide: 0.05 }, soaked: [ 0.4, 0.36, 0.33 ], slick: 0.3, moss: 0.9 },
	},
	/** half grey, half brown: outside a tree's, inside pale */
	barkSheet: { ...dry( lime, 0.16 ), shine: 0.14 },
	/** bark that is still alive: smooth on a fig's roots, with fine cracks and no grain of sand in it, and a green skin of algae where it is damp */
	livingBark: { ...stone, shine: 0.2, grain: { ...stone.grain, rough: { length: 0.03, high: 0.0011, fall: 0.62 }, grains: [ { size: 0.004, high: 0.0002, differ: 0.07, share: 0.5 } ], pits: [ { every: 0.02, radius: [ 0.0006, 0.002 ], deep: 0.5, share: 0.2 } ], cracks: { size: 0.035, width: 0.0006, deep: 0.0012, share: 0.5 }, stain: 0.08 }, weathering: { ...stone.weathering, moss: 0.7, lichen: { ...stone.weathering.lichen, share: 0.06 } } },
	/** a log with its bark off, and its end */
	roundwood: {
		kind: 'rind', gloss: 0.74, shine: 0.3, relief: 0.0009, mottle: 0.34,
		ages: [ [ 0.52, 0.39, 0.25 ], [ 0.45, 0.33, 0.205 ], [ 0.33, 0.24, 0.15 ], [ 0.2, 0.15, 0.1 ], [ 0.09, 0.068, 0.048 ], [ 0.018, 0.0135, 0.01 ] ],
		paint: { kind: 'grain', fibres: 96, long: 12, cracks: 26, dark: 0.8, streaks: 0.5, holes: 3, size: 1024 },
		weathering: { ages: 0.36, bleached: [ 0.33, 0.31, 0.275 ], bleach: 0.75, mould: { colour: [ 0.115, 0.1, 0.09 ], share: 0.55, long: 0.2, wide: 0.034 }, soaked: [ 0.42, 0.38, 0.35 ], slick: 0.35, moss: 0.7 },
	},
	roundwoodEnd: {
		kind: 'rind', gloss: 0.88, shine: 0.16, relief: 0.0011, mottle: 0.42,
		ages: [ [ 0.42, 0.3, 0.18 ], [ 0.35, 0.245, 0.145 ], [ 0.25, 0.175, 0.108 ], [ 0.15, 0.108, 0.073 ], [ 0.07, 0.051, 0.037 ], [ 0.015, 0.011, 0.0085 ] ],
		paint: { kind: 'rings', rings: 21, rim: 0.86, heart: 0.5, depth: 0.7, rays: 260, cracks: 7, tiles: 2, size: 2048 },
		weathering: { ages: 0.4, bleached: [ 0.26, 0.245, 0.22 ], bleach: 0.7, mould: { colour: [ 0.1, 0.088, 0.08 ], share: 0.6, long: 0.05, wide: 0.05 }, soaked: [ 0.4, 0.36, 0.33 ], slick: 0.3, moss: 0.8 },
	},
} as const satisfies Materials;

/** Cords, and the loose fibres on them. */
export const CORDS = {
	yarn, fibre, palmHair,
	palmFibre: { ...fibre, ages: palmHair.ages, weathering: { ...fibre.weathering, bleached: [ 0.14, 0.12, 0.1 ], bleach: 0.4 } },
	thread: { ...lime, shine: 0.3, grain: { ...bamboo.grain }, weathering: bamboo.weathering },
} as const satisfies Materials;

// The first builders' materials and parts, as numbers: logs hewn with stone, dry grass, bast rope,
// woven strips. What the island has none of is not here: no nail, no plank, no bamboo.
//
// Lengths are metres, colours linear reflectances measured against the photographs of real houses
// of the kind.
import type { Bundle, LaidRope, Lashing, Log, Mat, PartMaterial } from '../../../packages/render/making.ts';
import type { MatWall, Thatch } from '../../../packages/render/building.ts';

const MATERIALS = {
	wood: {
		kind: 'rind', gloss: 0.74, shine: 0.3, relief: 0.0009, mottle: 0.34,
		ages: [ [ 0.52, 0.39, 0.25 ], [ 0.45, 0.33, 0.205 ], [ 0.33, 0.24, 0.15 ], [ 0.2, 0.15, 0.1 ], [ 0.09, 0.068, 0.048 ], [ 0.018, 0.0135, 0.01 ] ],
		paint: { kind: 'grain', fibres: 96, long: 12, cracks: 26, dark: 0.8, streaks: 0.5, holes: 3, size: 1024 },
		weathering: { ages: 0.36, bleached: [ 0.33, 0.31, 0.275 ], bleach: 0.75, mould: { colour: [ 0.115, 0.1, 0.09 ], share: 0.55, long: 0.2, wide: 0.034 }, soaked: [ 0.42, 0.38, 0.35 ], slick: 0.35, moss: 0.7 },
	},
	end: {
		kind: 'rind', gloss: 0.88, shine: 0.16, relief: 0.0011, mottle: 0.42,
		ages: [ [ 0.42, 0.3, 0.18 ], [ 0.35, 0.245, 0.145 ], [ 0.25, 0.175, 0.108 ], [ 0.15, 0.108, 0.073 ], [ 0.07, 0.051, 0.037 ], [ 0.015, 0.011, 0.0085 ] ],
		paint: { kind: 'rings', rings: 21, rim: 0.86, heart: 0.5, depth: 0.7, rays: 260, cracks: 7, tiles: 2, size: 2048 },
		weathering: { ages: 0.4, bleached: [ 0.26, 0.245, 0.22 ], bleach: 0.7, mould: { colour: [ 0.1, 0.088, 0.08 ], share: 0.6, long: 0.05, wide: 0.05 }, soaked: [ 0.4, 0.36, 0.33 ], slick: 0.3, moss: 0.8 },
	},
	bark: {
		kind: 'rind', gloss: 0.92, shine: 0.12, relief: 0.0012, mottle: 0.4,
		ages: [ [ 0.24, 0.145, 0.08 ], [ 0.2, 0.12, 0.066 ], [ 0.145, 0.088, 0.05 ], [ 0.095, 0.061, 0.038 ], [ 0.05, 0.034, 0.023 ], [ 0.014, 0.01, 0.008 ] ],
		paint: { kind: 'grain', fibres: 60, long: 7, cracks: 30, dark: 0.95, streaks: 0.6, holes: 0, size: 1024 },
		weathering: { ages: 0.3, bleached: [ 0.2, 0.19, 0.17 ], bleach: 0.5, mould: { colour: [ 0.07, 0.062, 0.055 ], share: 0.3, long: 0.1, wide: 0.05 }, soaked: [ 0.4, 0.36, 0.33 ], slick: 0.3, moss: 0.9 },
	},
	blade: {
		kind: 'sheet', gloss: 0.5, matt: 0.62, shine: 0.42, pale: 1.08, relief: 0.00022, mottle: 0.26, through: [ 1.05, 0.86, 0.55 ], share: 0.34, vein: [ 0.72, 0.66, 0.58 ],
		ages: [ [ 0.52, 0.435, 0.275 ], [ 0.49, 0.388, 0.248 ], [ 0.395, 0.302, 0.194 ], [ 0.275, 0.204, 0.132 ], [ 0.148, 0.106, 0.07 ], [ 0.05, 0.036, 0.025 ] ],
		paint: { kind: 'straw', lines: 15, ribbed: 0.7, streaks: 0.5, spots: 0.4, cracks: 0, dark: 0, rib: 0.13, tiles: 6, size: 1024 },
		weathering: { ages: 0.36, bleached: [ 0.36, 0.335, 0.295 ], bleach: 0.7, mould: { colour: [ 0.1, 0.09, 0.075 ], share: 0.25, long: 0.12, wide: 0.05 }, soaked: [ 0.45, 0.4, 0.36 ], slick: 0.25, moss: 0.6 },
	},
	stalk: {
		kind: 'rind', gloss: 0.45, shine: 0.5, relief: 0.0002, mottle: 0.28,
		ages: [ [ 0.54, 0.44, 0.27 ], [ 0.51, 0.395, 0.24 ], [ 0.41, 0.305, 0.186 ], [ 0.275, 0.2, 0.124 ], [ 0.138, 0.098, 0.063 ], [ 0.045, 0.032, 0.023 ] ],
		paint: { kind: 'straw', lines: 9, ribbed: 0.4, streaks: 0.4, spots: 0.4, cracks: 0, dark: 0, rib: 0, tiles: 1, size: 512 },
		weathering: { ages: 0.36, bleached: [ 0.36, 0.335, 0.295 ], bleach: 0.7, mould: { colour: [ 0.1, 0.09, 0.075 ], share: 0.25, long: 0.12, wide: 0.05 }, soaked: [ 0.45, 0.4, 0.36 ], slick: 0.25, moss: 0.4 },
	},
	yarn: {
		kind: 'rind', gloss: 0.85, shine: 0.2, relief: 0.00016, mottle: 0.5,
		ages: [ [ 0.42, 0.31, 0.185 ], [ 0.35, 0.25, 0.145 ], [ 0.265, 0.185, 0.108 ], [ 0.18, 0.13, 0.081 ], [ 0.09, 0.066, 0.045 ], [ 0.022, 0.017, 0.013 ] ],
		paint: { kind: 'fibre', fibres: 130, long: 11, loose: 0.8, size: 1024 },
		weathering: { ages: 0.35, bleached: [ 0.28, 0.26, 0.225 ], bleach: 0.7, mould: { colour: [ 0.09, 0.08, 0.068 ], share: 0.3, long: 0.06, wide: 0.05 }, soaked: [ 0.42, 0.38, 0.34 ], slick: 0.2, moss: 0.4 },
	},
	fibre: {
		kind: 'rind', gloss: 0.6, shine: 0.35, relief: 0, mottle: 0,
		ages: [ [ 0.56, 0.44, 0.285 ], [ 0.48, 0.365, 0.23 ], [ 0.38, 0.28, 0.175 ], [ 0.26, 0.195, 0.125 ], [ 0.14, 0.105, 0.072 ], [ 0.04, 0.03, 0.022 ] ],
		paint: { kind: 'straw', lines: 1, ribbed: 0, streaks: 0, spots: 0, cracks: 0, dark: 0, rib: 0, tiles: 1, size: 16 },
		weathering: { ages: 0.35, bleached: [ 0.34, 0.32, 0.28 ], bleach: 0.7, mould: { colour: [ 0.1, 0.09, 0.075 ], share: 0, long: 0.1, wide: 0.1 }, soaked: [ 0.42, 0.38, 0.34 ], slick: 0.2, moss: 0 },
	},
	strip: {
		kind: 'sheet', gloss: 0.38, matt: 0.6, shine: 0.45, pale: 1.05, relief: 0.00026, mottle: 0.34, through: [ 1.1, 0.72, 0.36 ], share: 0.12, vein: [ 0.7, 0.62, 0.54 ],
		ages: [ [ 0.48, 0.385, 0.215 ], [ 0.44, 0.315, 0.162 ], [ 0.335, 0.21, 0.102 ], [ 0.21, 0.125, 0.063 ], [ 0.11, 0.076, 0.05 ], [ 0.035, 0.027, 0.022 ] ],
		paint: { kind: 'straw', lines: 26, ribbed: 0.6, streaks: 0.55, spots: 0.5, cracks: 0, dark: 0, rib: 0, tiles: 5, size: 1024 },
		weathering: { ages: 0.38, bleached: [ 0.29, 0.27, 0.235 ], bleach: 0.6, mould: { colour: [ 0.1, 0.092, 0.082 ], share: 0.35, long: 0.09, wide: 0.07 }, soaked: [ 0.45, 0.4, 0.36 ], slick: 0.2, moss: 0.5 },
	},
	// split from a stout cane: one side its smooth skin, the other all fibres
	splint: {
		kind: 'sheet', gloss: 0.42, matt: 0.66, shine: 0.5, pale: 0.92, relief: 0.0006, mottle: 0.36, through: [ 1.1, 0.7, 0.34 ], share: 0.1, vein: [ 0.3, 0.235, 0.18 ],
		ages: [ [ 0.54, 0.42, 0.205 ], [ 0.49, 0.335, 0.138 ], [ 0.38, 0.226, 0.08 ], [ 0.255, 0.146, 0.056 ], [ 0.13, 0.083, 0.046 ], [ 0.04, 0.029, 0.022 ] ],
		paint: { kind: 'straw', lines: 34, ribbed: 0.8, streaks: 0.8, spots: 0.5, cracks: 6, dark: 0.9, rib: 0, tiles: 5, size: 1024 },
		weathering: { ages: 0.36, bleached: [ 0.33, 0.285, 0.22 ], bleach: 0.35, mould: { colour: [ 0.11, 0.088, 0.066 ], share: 0.2, long: 0.09, wide: 0.07 }, soaked: [ 0.45, 0.4, 0.36 ], slick: 0.2, moss: 0.5 },
	},
} satisfies Record<string, PartMaterial>;

/** Bast rope as thick as a finger, laid by hand from three strands. */
const ROPE: LaidRope = {
	yarn: 'yarn', fibre: 'fibre', thick: 0.012, strands: 3, pitch: 2.9, yarns: 24, lay: 0.55, spun: 0.3, uneven: 0.7,
	fuzz: { per: 3200, length: [ 0.002, 0.012 ], thick: 0.00013 }, frayed: 0.03, age: 0.34, motley: 0.5, fine: 0.0013, columns: 3,
};

const LOG: Log = {
	wood: 'wood', end: 'end', bark: 'bark', length: 1.7, radius: [ 0.082, 0.068 ], crooked: 0.022, bends: 1.6, uneven: 0.05, winds: 0.28,
	grain: { apart: 0.0046, high: 0.0008 }, knots: { per: 2.1, radius: [ 0.009, 0.026 ], swell: 0.009, stub: 0.012 },
	cracks: { count: 13, run: [ 0.08, 0.95 ], wide: [ 0.0004, 0.0054 ], deep: 0.018 }, flats: { per: 16, run: [ 0.07, 0.32 ], deep: 0.0046 },
	skin: { share: 0.16, wide: 0.02, long: 0.4, thick: 0.0018 }, ends: [ { reach: 0.03, bites: 15, broken: 0.14 }, { reach: 0.024, bites: 13, broken: 0.16 } ],
	age: 0.36, tile: 0.15, section: 0.2, painted: 2, fine: [ 0.0011, 0.0024 ],
};

/** A bundle as it is carried to the house: a double handful of cut grass, tied near the butts. */
const BUNDLE: Bundle = {
	blade: 'blade', stalk: 'stalk', blades: 760, stalks: 80, length: [ 0.72, 1.08 ], width: [ 0.003, 0.0105 ], stalkRadius: [ 0.001, 0.0021 ],
	butts: 0.075, tie: 0.24, held: [ 0.052, 0.046 ], foot: [ 0.07, 0.062 ], tips: [ 0.165, 0.125 ], hangs: 0.06, loose: 0.24, stray: 0.1, bent: 0.17, broken: 0.13, worn: 0.6,
	age: [ 0.12, 0.7 ], tipAge: 0.2, motley: 0.8, cord: { rope: { ...ROPE, thick: 0.007, yarns: 15, fuzz: { per: 2200, length: [ 0.002, 0.009 ], thick: 0.00011 } }, turns: 3 }, rows: 26, columns: 2, tiles: 6,
};

const MAT: Mat = {
	strip: 'strip', width: 0.84, height: 0.64, wide: 0.0165, uneven: 0.22, thick: 0.0009, gap: 0.07, over: 2, slant: Math.PI / 4, crown: 0.075, arched: 0.85, ends: [ 0.003, 0.028 ], split: 0.18, torn: 0.05, slipped: 0.4,
	billow: 0.012, billows: 0.55, age: 0.34, aged: 0.15, motley: 0.8, faced: 0, rows: 5, columns: 8, tiles: 5, tile: 0.35,
};

/** A thin rope, for laths and matting. */
const CORD: LaidRope = { ...ROPE, thick: 0.0055, yarns: 13, fine: 0.001, frayed: 0.018, fuzz: { per: 1800, length: [ 0.002, 0.009 ], thick: 0.00011 } };

/** A thin pole as it was cut in the wood: its bark mostly off, its ends left as they broke. */
const POLE: Log = {
	...LOG, length: 2.5, radius: [ 0.038, 0.03 ], crooked: 0.02, bends: 2.2, lies: 0.25, uneven: 0.06, winds: 0.5, grain: { apart: 0.0042, high: 0.0005 },
	knots: { per: 3.4, radius: [ 0.005, 0.012 ], swell: 0.004, stub: 0.01 }, cracks: { count: 5, run: [ 0.06, 0.6 ], wide: [ 0.0004, 0.0026 ], deep: 0.009 }, flats: { per: 7, run: [ 0.05, 0.2 ], deep: 0.002 },
	skin: { share: 0.3, wide: 0.014, long: 0.35, thick: 0.0011 }, ends: [ { reach: 0.016, bites: 6, broken: 0.24 }, { reach: 0.02, bites: 5, broken: 0.3 } ], age: 0.42, fine: [ 0.0015, 0.0036 ],
};
const LATH: Log = { ...POLE, radius: [ 0.0155, 0.0115 ], crooked: 0.02, bends: 3, lies: 0.15, knots: { per: 5, radius: [ 0.003, 0.006 ], swell: 0.002, stub: 0.006 }, cracks: { count: 3, run: [ 0.05, 0.4 ], wide: [ 0.0003, 0.0012 ], deep: 0.004 }, skin: { share: 0.4, wide: 0.01, long: 0.3, thick: 0.0008 }, fine: [ 0.0013, 0.0045 ] };

/** The ties of a roof's laths and of a wall's: a few turns each way and no more. */
const TIE: Lashing = { rope: { ...CORD, thick: 0.005, yarns: 8, fine: 0.003, fuzz: { ...CORD.fuzz, per: 900 } }, turns: 2, round: 0, ends: 0.03, spread: 0.008 };

const THATCH: Thatch = {
	pole: { ...POLE, fine: [ 0.0019, 0.0046 ] }, poles: 0.52, lath: LATH, laths: 0.14, tie: TIE, rod: { ...LATH, radius: [ 0.008, 0.0055 ], crooked: 0.014, cracks: { ...LATH.cracks, count: 1 }, fine: [ 0.0012, 0.005 ] }, pressed: 0.13,
	// a tuft as broad as a hand and two fingers thick, its butts bent over the lath
	tuft: {
		...BUNDLE, blades: 150, stalks: 130, length: [ 1.0, 1.12 ], width: [ 0.004, 0.0115 ], stalkRadius: [ 0.0013, 0.0025 ], butts: 0.03, tie: 0.03, held: [ 0.05, 0.012 ], foot: [ 0.05, 0.013 ], tips: [ 0.06, 0.019 ], hangs: 0.012, loose: 0.3, stray: 0.012, bent: 0.05, broken: 0.03, worn: undefined, seen: 0.65,
		bevel: 0.1, locks: { count: 4, drawn: 0.22 }, lies: true, age: [ 0.14, 0.58 ], tipAge: 0.12, motley: 0.55, over: { lath: 0.014, back: 0.12 }, cord: undefined, rows: 16,
	},
	apart: 0.08, thick: 0.18, reach: 0.15, sag: 0.03, uneven: 0.026, strays: 0.016, askew: 0.032, aged: 0.17, variants: 5,
};

const MAT_WALL: MatWall = {
	pole: { ...POLE, radius: [ 0.021, 0.017 ], crooked: 0.014 }, poles: 0.46, lath: { ...LATH, radius: [ 0.0125, 0.0095 ] }, laths: 0.72, tie: { ...TIE, rope: { ...TIE.rope, thick: 0.0045 } },
	// woven square to the wall, of strips as broad as two fingers, skin outward one way and inward the other
	mat: { ...MAT, strip: 'splint', slant: 0, wide: 0.031, uneven: 0.3, thick: 0.0014, gap: 0.035, crown: 0.034, faced: 0.85, arched: 0.25, ends: [ 0, 0.015 ], columns: 6, slipped: 0.8, split: 0.42, torn: 0.05, motley: 0.5, aged: 0.1 }, fold: 0.075, slack: 0.024, variants: 3,
};

export const TRIBE = { materials: MATERIALS as Record<string, PartMaterial>, log: LOG, rope: ROPE, bundle: BUNDLE, mat: MAT, lashing: { rope: { ...ROPE, thick: 0.0085, yarns: 18, fine: 0.0017 }, turns: 6, round: 3, ends: 0.1, spread: 0.018 } as Lashing, thatch: THATCH, matWall: MAT_WALL };
export type Era = typeof TRIBE;

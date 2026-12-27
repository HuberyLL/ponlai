// The first builders' materials and parts, as numbers: logs hewn with stone, dry grass, bast rope,
// woven strips. What the island has none of is not here: no nail, no plank, no bamboo.
//
// Lengths are metres, colours linear reflectances measured against the photographs of real houses
// of the kind.
import type { Bundle, LaidRope, Lashing, Log, Mat } from '../../../packages/render/making.ts';
import type { MatWall, Thatch } from '../../../packages/render/building.ts';

/** Bast rope as thick as a finger, laid by hand from three strands. */
const ROPE: LaidRope = {
	yarn: 'yarn', fibre: 'fibre', thick: 0.012, strands: 3, pitch: 2.9, yarns: 24, lay: 0.55, spun: 0.3, uneven: 0.7,
	fuzz: { per: 3200, length: [ 0.002, 0.012 ], thick: 0.00013 }, frayed: 0.03, age: 0.34, motley: 0.5, fine: 0.0013, columns: 3,
};

const LOG: Log = {
	wood: 'roundwood', end: 'roundwoodEnd', bark: 'bark', length: 1.7, radius: [ 0.082, 0.068 ], crooked: 0.022, bends: 1.6, uneven: 0.05, winds: 0.28,
	grain: { apart: 0.0046, high: 0.0008 }, knots: { per: 2.1, radius: [ 0.009, 0.026 ], swell: 0.009, stub: 0.012 },
	cracks: { count: 13, run: [ 0.08, 0.95 ], wide: [ 0.0004, 0.0054 ], deep: 0.018 }, flats: { per: 16, run: [ 0.07, 0.32 ], deep: 0.0046 },
	skin: { share: 0.16, wide: 0.02, long: 0.4, thick: 0.0018 }, ends: [ { reach: 0.03, bites: 15, broken: 0.14 }, { reach: 0.024, bites: 13, broken: 0.16 } ],
	age: 0.36, tile: 0.15, section: 0.2, painted: 2, fine: [ 0.0011, 0.0024 ],
};

/** A bundle as it is carried to the house: a double handful of cut grass, tied near the butts. */
const BUNDLE: Bundle = {
	blade: 'grassLeaf', stalk: 'grassStalk', blades: 760, stalks: 80, length: [ 0.72, 1.08 ], width: [ 0.003, 0.0105 ], stalkRadius: [ 0.001, 0.0021 ],
	butts: 0.075, tie: 0.24, held: [ 0.052, 0.046 ], foot: [ 0.07, 0.062 ], tips: [ 0.165, 0.125 ], hangs: 0.06, loose: 0.24, stray: 0.1, bent: 0.17, broken: 0.13, worn: 0.6,
	age: [ 0.12, 0.7 ], tipAge: 0.2, motley: 0.8, cord: { rope: { ...ROPE, thick: 0.007, yarns: 15, fuzz: { per: 2200, length: [ 0.002, 0.009 ], thick: 0.00011 } }, turns: 3 }, rows: 26, columns: 2, tiles: 6,
};

const MAT: Mat = {
	strip: 'leafStrip', width: 0.84, height: 0.64, wide: 0.0165, uneven: 0.22, thick: 0.0009, gap: 0.07, over: 2, slant: Math.PI / 4, crown: 0.075, arched: 0.85, ends: [ 0.003, 0.028 ], split: 0.18, torn: 0.05, slipped: 0.4,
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

export const TRIBE = { log: LOG, rope: ROPE, bundle: BUNDLE, mat: MAT, lashing: { rope: { ...ROPE, thick: 0.0085, yarns: 18, fine: 0.0017 }, turns: 6, round: 3, ends: 0.1, spread: 0.018 } as Lashing, thatch: THATCH, matWall: MAT_WALL };
export type Era = typeof TRIBE;

// The lingzhi, the fungi of long life. The old herbals (Shennong bencao jing) count six, by colour; four
// of them stand here, each on what the real ones show: the varnished red one (Ganoderma lucidum), the
// violet one that branches like an antler (G. sinense), the gold one in many tiers, and the jade one,
// whose flesh light goes through. The older, the more caps one foot bears.
//
// A cap grows to one side of its stem, ring on ring, each year's ring pale at its rim and dark within.
import type { Cluster, PlantNumbers, Rind, Ring, Shoot, Turned } from '../../../packages/render/plants.ts';
import { stalk } from './Stalk.ts';

// ---- a cap: a kidney of 5 to 20 cm, a finger thick, its back in low rings and furrows, its rim round and pale, flat and full of pores under it
const CAP: Turned = {
	kind: 'turned', surface: 'pores', inside: 'varnish', rim: 5, length: 0.016, radius: 0.046, aside: { notch: 0.3, hold: 0.94 },
	section: [ [ 0, 0 ], [ 0.02, 0.3 ], [ 0.06, 0.62 ], [ 0.1, 0.88 ], [ 0.24, 0.97 ], [ 0.5, 1 ], [ 0.78, 0.97 ], [ 0.95, 0.88 ], [ 0.93, 0.79 ], [ 1.05, 0.68 ], [ 1.02, 0.57 ], [ 1.13, 0.44 ], [ 1.1, 0.32 ], [ 1.18, 0.16 ], [ 1.2, 0 ] ], rows: 4, sides: 150,
	furrows: [ { count: 17, depth: 0.012, from: 6.6, to: 13 }, { count: 41, depth: 0.005, from: 6, to: 12.6 } ],
	wave: { count: 2, height: 0.07 }, lobes: { count: 4, depth: 0.09 }, lumps: { across: 2.6, height: 0.03 }, ages: { rim: - 0.32 }, tiles: [ 5, 1 ], vary: 0.26,
};
/** a stem with its cap at the end, bent and knobbed; it turns up to the sky, so that the cap lies level */
const STEM: Shoot = stalk( {
	length: 0.13, radius: [ 0.0115, 0.0085 ], surface: 'stem', tile: 0.06, sides: 18, steps: 18, joints: { every: 0.019, depth: 0.09 }, bend: { weight: - 1.7, limp: 0.5, wander: 0.22, waves: 1.3 }, vary: 0.3, terminal: CAP,
} );
const BUTTON: Turned = {
	kind: 'turned', surface: 'stem', length: 0.03, radius: 0.0105, section: [ [ 0, 0.75 ], [ 0.3, 0.8 ], [ 0.62, 0.98 ], [ 0.82, 0.9 ], [ 0.95, 0.55 ], [ 1, 0 ] ], rows: 4, sides: 20, lumps: { across: 1.6, height: 0.1 }, ages: { end: - 0.7 }, vary: 0.4,
};
const VARNISH: Rind = {
	kind: 'rind', ages: [ [ 0.5, 0.3, 0.08 ], [ 0.2, 0.034, 0.0095 ], [ 0.072, 0.0095, 0.007 ], [ 0.04, 0.0085, 0.007 ], [ 0.025, 0.0085, 0.007 ], [ 0.016, 0.009, 0.0075 ] ], gloss: 0.34, shine: 0.3,
	paint: { fibres: 34, long: 3, rough: 0.35, pits: 0.3, zones: { count: 7, strength: 0.45 }, size: 1024 }, relief: 0.00045, mottle: 0.26, flesh: { share: 0.12, deep: 0.002, tint: [ 1, 0.4, 0.14 ] },
};
const PORES: Rind = {
	kind: 'rind', ages: [ [ 0.72, 0.64, 0.42 ], [ 0.68, 0.57, 0.34 ], [ 0.58, 0.44, 0.24 ], [ 0.42, 0.29, 0.15 ], [ 0.25, 0.16, 0.085 ], [ 0.1, 0.066, 0.04 ] ], gloss: 0.9, shine: 0.08,
	paint: { fibres: 26, long: 1.6, rough: 0.4, pits: 0.9, size: 512 }, relief: 0.0003, mottle: 0.2, flesh: { share: 0.5, deep: 0.005 },
};
const STEMS: Rind = { ...VARNISH, ages: [ [ 0.62, 0.42, 0.17 ], [ 0.2, 0.045, 0.014 ], [ 0.085, 0.017, 0.0095 ], [ 0.045, 0.012, 0.009 ], [ 0.028, 0.011, 0.009 ], [ 0.018, 0.011, 0.009 ] ], paint: { fibres: 20, long: 3, rough: 0.5, pits: 0.3, size: 512 }, relief: 0.0005 };

/** so many stems from one foot, the tall ones in the middle, and buttons that have not opened yet */
const foot = ( stem: Shoot, count: Ring[ 'count' ], buttons: Ring[ 'count' ] ): Ring[] => [
	{ kind: 'ring', count, member: stem, rise: [ 1.48, 0.75 ], radius: [ 0, 0.034 ], drop: [ 0.004, 0.01 ], size: [ 1.2, 0.42 ], age: [ 0.56, 0.44 ], vary: 0.26 },
	{ kind: 'ring', count: buttons, member: BUTTON, rise: [ 1.4, 1 ], radius: [ 0.03, 0.06 ], drop: [ 0.004, 0.006 ], size: [ 0.95, 0.45 ], age: [ 0.5, 0.36 ], vary: 0.4 },
];
export const RED_LINGZHI: PlantNumbers = {
	name: 'red-lingzhi', habit: 'clump', crowns: [ 1, 2 ], spread: 0.07, vary: 0.2, rings: foot( STEM, [ 3, 6 ], [ 1, 4 ] ), surfaces: { varnish: VARNISH, pores: PORES, stem: STEMS },
};

// ---- the violet one: its stem forks again and again like an antler, dark as lacquer, and each point opens to a small cap with a pale rim
const SMALL_CAP: Turned = { ...CAP, radius: 0.026, length: 0.0095, sides: 84, rows: 3, lobes: { count: 3, depth: 0.16 }, wave: { count: 3, height: 0.12 }, ages: { rim: - 0.3 } };
const TINE: Shoot = stalk( { length: 0.085, radius: [ 0.0075, 0.0052 ], surface: 'stem', tile: 0.06, sides: 14, steps: 12, joints: { every: 0.016, depth: 0.08 }, bend: { arc: - 0.75, wander: 0.2 }, vary: 0.34, terminal: SMALL_CAP } );
const ANTLER: Shoot = {
	kind: 'shoot', length: 0.27, radius: [ 0.0135, 0.0065 ], surface: 'stem', tile: 0.06, sides: 18, steps: 28, joints: { every: 0.022, depth: 0.08 }, bend: { arc: - 0.2, wander: 0.3, waves: 1.5 }, bare: 0.24, rank: 'spiral', count: 6, crowd: 1.1,
	outline: { widest: 0.35, base: 0.4, tip: 0.5, foot: 0.8, end: 0.6 }, angle: [ 1.05, 0.7 ], member: { ...TINE, bare: 0.4, rank: 'alternate', count: 2, angle: [ 0.9, 0.7 ], outline: { widest: 0.4, base: 0.4, tip: 0.4, foot: 0.7, end: 0.6 }, member: { ...TINE, length: 0.05, radius: [ 0.0055, 0.0045 ] } }, terminal: TINE, vary: 0.3,
};
export const VIOLET_LINGZHI: PlantNumbers = {
	name: 'violet-lingzhi', habit: 'clump', crowns: [ 1, 1 ], spread: 0, vary: 0.15,
	rings: [ { kind: 'ring', count: [ 2, 4 ], member: ANTLER, rise: [ 1.5, 1.05 ], radius: [ 0, 0.024 ], drop: [ 0.004, 0.01 ], size: [ 1.1, 0.62 ], age: [ 0.5, 0.42 ], vary: 0.3 }, foot( STEM, [ 0, 0 ], [ 2, 5 ] )[ 1 ] ],
	surfaces: {
		varnish: { ...VARNISH, ages: [ [ 0.62, 0.52, 0.5 ], [ 0.2, 0.075, 0.15 ], [ 0.062, 0.018, 0.048 ], [ 0.03, 0.0115, 0.025 ], [ 0.018, 0.0095, 0.016 ], [ 0.012, 0.0085, 0.011 ] ], flesh: { share: 0.2, deep: 0.003, tint: [ 1, 0.4, 0.7 ] } },
		stem: { ...STEMS, ages: [ [ 0.56, 0.46, 0.44 ], [ 0.13, 0.045, 0.095 ], [ 0.042, 0.0135, 0.032 ], [ 0.024, 0.0105, 0.02 ], [ 0.016, 0.009, 0.014 ], [ 0.012, 0.0085, 0.011 ] ] }, pores: { ...PORES, ages: [ [ 0.7, 0.62, 0.56 ], [ 0.6, 0.5, 0.45 ], [ 0.46, 0.35, 0.32 ], [ 0.3, 0.21, 0.19 ], [ 0.17, 0.115, 0.1 ], [ 0.08, 0.055, 0.05 ] ] },
	},
};

// ---- the gold one: a great age has laid cap over cap, a dozen tiers one over the next round a thick foot, amber and gold
const TIER: Turned = { ...CAP, radius: 0.088, length: 0.02, sides: 200, aside: { notch: 0.24, hold: 0.9 }, lobes: { count: 5, depth: 0.12 }, wave: { count: 3, height: 0.09 } };
export const GOLD_LINGZHI: PlantNumbers = {
	name: 'gold-lingzhi', habit: 'clump', crowns: [ 1, 1 ], spread: 0, vary: 0.12,
	rings: [
		{ kind: 'ring', count: [ 1, 1 ], member: stalk( { length: 0.3, radius: [ 0.034, 0.014 ], surface: 'stem', tile: 0.09, sides: 30, steps: 30, joints: { every: 0.027, depth: 0.1 }, bend: { wander: 0.16, waves: 1.3 }, vary: 0.2, terminal: { ...TIER, radius: 0.05 } } ), rise: [ 1.5, 1.5 ], radius: [ 0, 0 ], drop: [ 0.01, 0.01 ], size: [ 1, 1 ], age: [ 0.5, 0.5 ], vary: 0.2 },
		// (each tier's stem is so short that its cap lies against the foot)
		{ kind: 'ring', count: [ 13, 17 ], member: stalk( { length: 0.035, radius: [ 0.013, 0.011 ], surface: 'stem', sides: 14, steps: 6, bend: { arc: - 1.15 }, vary: 0.2, terminal: TIER } ), rise: [ 0.45, 0.3 ], radius: [ 0.008, 0.02 ], drop: [ - 0.285, - 0.035 ], size: [ 0.6, 1.18 ], age: [ 0.44, 0.6 ], vary: 0.24 },
	],
	surfaces: {
		varnish: { ...VARNISH, ages: [ [ 0.7, 0.52, 0.2 ], [ 0.6, 0.3, 0.035 ], [ 0.4, 0.14, 0.014 ], [ 0.2, 0.055, 0.0115 ], [ 0.09, 0.027, 0.011 ], [ 0.04, 0.017, 0.0105 ] ], flesh: { share: 0.2, deep: 0.004, tint: [ 1, 0.6, 0.16 ] } },
		stem: { ...STEMS, ages: [ [ 0.7, 0.5, 0.18 ], [ 0.42, 0.19, 0.028 ], [ 0.2, 0.072, 0.014 ], [ 0.1, 0.034, 0.012 ], [ 0.05, 0.02, 0.011 ], [ 0.024, 0.014, 0.01 ] ] }, pores: PORES,
	},
};

// ---- the jade one: caps like a cloud's scrolls, frilled and a few millimetres thick, white in the middle and jade green to the rim; light goes deep into them, and by night they keep some of it
const SCROLL: Turned = {
	...CAP, radius: 0.036, length: 0.0085, sides: 190, rows: 4, aside: { notch: 0.42, hold: 0.95 }, lobes: { count: 6, depth: 0.16 }, wave: { count: 5, height: 0.15 }, lumps: { across: 2.2, height: 0.05 },
	furrows: [ { count: 23, depth: 0.02, from: 6, to: 13 } ], ages: { rim: - 0.36 },
};
const CLOUD: Cluster = { kind: 'cluster', rings: [
	{ kind: 'ring', count: [ 1, 1 ], member: SCROLL, rise: [ 1.5, 1.5 ], radius: [ 0, 0 ], size: [ 1.05, 1.05 ], age: [ 0.44, 0.44 ], vary: 0.2 },
	{ kind: 'ring', count: [ 2, 4 ], member: stalk( { length: 0.026, radius: [ 0.005, 0.0045 ], surface: 'stem', sides: 12, steps: 6, bend: { arc: - 0.9 }, vary: 0.3, terminal: { ...SCROLL, sides: 130 } } ), rise: [ 0.5, 0.2 ], radius: [ 0.002, 0.004 ], drop: [ 0.006, 0.03 ], size: [ 0.85, 0.6 ], age: [ 0.4, 0.5 ], vary: 0.36 },
] };
export const JADE_LINGZHI: PlantNumbers = {
	name: 'jade-lingzhi', habit: 'clump', crowns: [ 1, 2 ], spread: 0.06, vary: 0.2,
	rings: [ { kind: 'ring', count: [ 3, 5 ], member: { ...STEM, length: 0.105, radius: [ 0.0095, 0.0068 ], terminal: CLOUD }, rise: [ 1.5, 0.8 ], radius: [ 0, 0.022 ], drop: [ 0.004, 0.01 ], size: [ 1.15, 0.6 ], age: [ 0.5, 0.42 ], vary: 0.32 }, foot( STEM, [ 0, 0 ], [ 2, 4 ] )[ 1 ] ],
	surfaces: {
		varnish: {
			...VARNISH, ages: [ [ 0.045, 0.19, 0.105 ], [ 0.075, 0.24, 0.15 ], [ 0.14, 0.26, 0.185 ], [ 0.19, 0.235, 0.17 ], [ 0.28, 0.25, 0.16 ], [ 0.12, 0.1, 0.066 ] ], gloss: 0.3, shine: 0.3, paint: { ...VARNISH.paint, zones: { count: 6, strength: 0.5 } }, mottle: 0.24,
			flesh: { share: 0.6, deep: 0.008, tint: [ 0.62, 1, 0.78 ] }, glow: { colour: [ [ 0.16, 1, 0.66 ], [ 0.12, 0.62, 0.42 ], [ 0.05, 0.2, 0.14 ], [ 0.02, 0.05, 0.03 ], [ 0, 0, 0 ], [ 0, 0, 0 ] ], strength: 0.0075, all: 1, inside: 0.35 },
		},
		stem: { ...STEMS, ages: [ [ 0.2, 0.44, 0.3 ], [ 0.32, 0.46, 0.34 ], [ 0.42, 0.46, 0.35 ], [ 0.44, 0.42, 0.29 ], [ 0.24, 0.2, 0.13 ], [ 0.1, 0.08, 0.055 ] ], gloss: 0.42, shine: 0.3, flesh: { share: 0.75, deep: 0.007, tint: [ 0.7, 1, 0.8 ] } },
		pores: { ...PORES, ages: [ [ 0.22, 0.44, 0.31 ], [ 0.36, 0.5, 0.39 ], [ 0.44, 0.5, 0.38 ], [ 0.38, 0.37, 0.26 ], [ 0.28, 0.24, 0.16 ], [ 0.12, 0.1, 0.07 ] ], flesh: { share: 0.85, deep: 0.008, tint: [ 0.65, 1, 0.8 ] } },
	},
};

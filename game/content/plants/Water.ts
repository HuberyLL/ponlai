// What stands in still water and at its edge: the lotus, one with a lamp in its heart, the water
// lily, the sweet flag that hermits eat to grow old, and the cat's-tail. The height 0 is the water's
// surface; what stands on the pond's floor goes down half a metre under it.
import type { Blade, Cluster, PlantNumbers, Rind, Ring, Shoot, Turned } from '../../../packages/render/plants.ts';
import { POLLEN, petal, threads } from './Blossom.ts';
import { berry, clump, herb, stem } from './Parts.ts';
import { stalk } from './Stalk.ts';

// ---- the lotus (Nelumbo nucifera): leaves half a metre wide held a metre over the water, each a shallow bowl with a pale eye in its middle; flowers of eighteen petals as wide as two hands; the shower heads of last month's
/** a leaf that grows round its stalk: its under side first, then over the rim to the eye in the middle */
const PAD: Turned = {
	kind: 'turned', surface: 'under', inside: 'pad', rim: 5, length: 0.052, radius: 0.235, section: [ [ 0, 0.012 ], [ 0.12, 0.1 ], [ 0.34, 0.34 ], [ 0.62, 0.66 ], [ 0.9, 0.95 ], [ 1, 1 ], [ 0.97, 0.955 ], [ 0.68, 0.66 ], [ 0.4, 0.34 ], [ 0.19, 0.1 ], [ 0.15, 0 ] ],
	rows: 5, sides: 126, flat: true, furrows: [ { count: 21, depth: 0.026, from: 0.75, to: 9.25 } ], lobes: { count: 2, depth: 0.05 }, wave: { count: 4, height: 0.15 }, lumps: { across: 1.7, height: 0.06 }, ages: { rim: 0.12 }, tiles: [ 6, 1 ], vary: 0.14,
};
const PETIOLE = ( length: number, terminal: Shoot[ 'terminal' ], radius = 0.0052 ): Shoot => stalk( { length, radius: [ radius, radius * 0.8 ], surface: 'reed', sides: 10, steps: 22, bend: { arc: 0.14, weight: 0.05, wander: 0.05 }, vary: 0.12, terminal } );
const LOTUS_OUTLINE = { widest: 0.55, base: 0.6, tip: 0.62, foot: 0.24 };
const LOTUS_PETAL: Blade = { kind: 'blade', surface: 'petal', length: 0.108, width: 0.058, outline: LOTUS_OUTLINE, rows: 26, columns: 14, bend: { arc: - 0.45, limp: 0.2, wander: 0.05, twist: 0.08 }, cup: 0.85, pucker: { count: 11, height: 0.016, climb: 3.4 }, ages: { foot: 0.42, edge: - 0.05 }, thick: 0.0012, vary: 0.1 };
const SEED_HEAD: Turned = {
	kind: 'turned', surface: 'head', inside: 'plate', rim: 5, length: 0.03, radius: 0.0165, section: [ [ 0, 0.3 ], [ 0.2, 0.42 ], [ 0.55, 0.7 ], [ 0.85, 0.93 ], [ 0.96, 1 ], [ 1.02, 0.94 ], [ 1.01, 0.5 ], [ 1.0, 0 ] ], rows: 3, sides: 40, furrows: [ { count: 14, depth: 0.05, from: 0.5, to: 4.6 } ], vary: 0.1,
	bears: [ { member: { kind: 'turned', surface: 'seed', length: 0.0042, radius: 0.0021, section: [ [ - 0.3, 0.8 ], [ 0.3, 1 ], [ 0.8, 0.6 ], [ 1, 0 ] ], rows: 2, sides: 8, vary: 0.1 }, count: 17, from: 5.05, to: 6.9, angle: [ 0, 0 ], vary: 0.1 } ],
};
const lotus = ( petals: Blade, layers: readonly [ number, number, number ], heart: Turned ): Cluster => ( { kind: 'cluster', rings: [
	{ kind: 'ring', count: [ 1, 1 ], member: heart, rise: [ 1.5, 1.5 ], radius: [ 0, 0 ], size: [ 1, 1 ], age: [ 0.3, 0.4 ], vary: 0.08 },
	{ kind: 'ring', count: [ layers[ 0 ], layers[ 0 ] ], even: true, member: { ...petals, length: petals.length * 0.82, width: petals.width * 0.8, bend: { arc: - 0.7, wander: 0.05 } }, rise: [ 1.05, 0.95 ], radius: [ 0.011, 0.011 ], size: [ 1, 1 ], age: [ 0.12, 0.2 ], vary: 0.1 },
	{ kind: 'ring', count: [ layers[ 1 ], layers[ 1 ] ], even: true, member: petals, rise: [ 0.78, 0.66 ], radius: [ 0.012, 0.012 ], size: [ 1, 1 ], age: [ 0.16, 0.26 ], vary: 0.1 },
	{ kind: 'ring', count: [ layers[ 2 ], layers[ 2 ] ], even: true, member: { ...petals, bend: { arc: - 0.2, limp: 0.4, wander: 0.07, twist: 0.12 } }, rise: [ 0.5, 0.12 ], radius: [ 0.012, 0.013 ], size: [ 1.02, 0.9 ], age: [ 0.2, 0.34 ], vary: 0.14 },
	{ ...threads( [ 70, 90 ], 0.026, [ 1.05, 0.5 ], 'thread' ), radius: [ 0.0095, 0.011 ] },
] } );
const LOTUS_FLOWER = lotus( LOTUS_PETAL, [ 5, 7, 6 ], SEED_HEAD );
const LOTUS_BUD: Cluster = { kind: 'cluster', rings: [ { kind: 'ring', count: [ 4, 4 ], even: true, member: { ...LOTUS_PETAL, length: 0.082, width: 0.062, bend: { arc: - 0.95 }, cup: 1.5 }, rise: [ 1.44, 1.4 ], radius: [ 0.007, 0.008 ], size: [ 1, 1 ], age: [ 0, 0.05 ], vary: 0.04 }, { kind: 'ring', count: [ 3, 3 ], even: true, member: { ...LOTUS_PETAL, length: 0.078, width: 0.058, bend: { arc: - 0.95 }, cup: 1.5 }, rise: [ 1.42, 1.4 ], radius: [ 0.005, 0.006 ], size: [ 1, 1 ], age: [ 0.02, 0.06 ], vary: 0.04 } ] };
const POD: Turned = { ...SEED_HEAD, length: 0.058, radius: 0.043, sides: 64, rows: 4, section: [ [ 0, 0.14 ], [ 0.22, 0.3 ], [ 0.55, 0.66 ], [ 0.85, 0.93 ], [ 0.96, 1 ], [ 1.01, 0.96 ], [ 0.99, 0.5 ], [ 0.98, 0 ] ], wave: { count: 3, height: 0.05 }, bend: { arc: 0.4 }, bears: [ { member: { kind: 'turned', surface: 'seed', length: 0.0095, radius: 0.0052, section: [ [ - 0.4, 0.9 ], [ 0.2, 1 ], [ 0.8, 0.55 ], [ 1, 0 ] ], rows: 2, sides: 12, vary: 0.1 }, count: 19, from: 5.1, to: 6.86, angle: [ 0, 0 ], vary: 0.08 } ] };
const DEEP: Pick<Ring, 'drop'> = { drop: [ 0.5, 0.5 ] };
const PRICKLY = stem( [ [ 0.2, 0.29, 0.1 ], [ 0.15, 0.22, 0.075 ], [ 0.12, 0.17, 0.06 ], [ 0.16, 0.13, 0.055 ], [ 0.13, 0.09, 0.048 ], [ 0.07, 0.05, 0.034 ] ], { paint: { fibres: 10, long: 3, rough: 0.4, pits: 1.2, size: 256 }, relief: 0.0006 } );
const PAD_FACE: Rind = {
	kind: 'rind', ages: [ [ 0.18, 0.3, 0.12 ], [ 0.09, 0.185, 0.072 ], [ 0.05, 0.12, 0.052 ], [ 0.15, 0.155, 0.05 ], [ 0.25, 0.165, 0.06 ], [ 0.13, 0.085, 0.045 ] ], gloss: 0.66, shine: 0.2, paint: { fibres: 26, long: 7, rough: 0.35, pits: 0.3, size: 512 }, relief: 0.0004, mottle: 0.24, flesh: { share: 0.24, deep: 0.003, tint: [ 0.8, 1, 0.3 ] },
};
const WATER_GREENS = { pad: PAD_FACE, under: { ...PAD_FACE, ages: [ [ 0.24, 0.33, 0.16 ], [ 0.17, 0.26, 0.115 ], [ 0.13, 0.205, 0.09 ], [ 0.19, 0.18, 0.08 ], [ 0.24, 0.165, 0.08 ], [ 0.13, 0.085, 0.05 ] ], flesh: { share: 0.4, deep: 0.003, tint: [ 0.8, 1, 0.3 ] } } satisfies Rind, reed: PRICKLY };
const LOTUS_HEART = {
	head: berry( [ [ 0.46, 0.5, 0.12 ], [ 0.42, 0.46, 0.1 ], [ 0.36, 0.42, 0.095 ], [ 0.2, 0.25, 0.075 ], [ 0.14, 0.095, 0.05 ], [ 0.07, 0.048, 0.032 ] ], [ 0.9, 1, 0.4 ], { gloss: 0.6, shine: 0.2 } ), plate: berry( [ [ 0.56, 0.55, 0.13 ], [ 0.54, 0.5, 0.1 ], [ 0.46, 0.46, 0.1 ], [ 0.24, 0.28, 0.08 ], [ 0.14, 0.1, 0.05 ], [ 0.07, 0.05, 0.032 ] ], [ 0.9, 1, 0.4 ], { gloss: 0.6, shine: 0.2 } ),
	seed: berry( [ [ 0.5, 0.52, 0.2 ], [ 0.42, 0.42, 0.14 ], [ 0.3, 0.32, 0.1 ], [ 0.14, 0.18, 0.06 ], [ 0.07, 0.05, 0.035 ], [ 0.035, 0.028, 0.022 ] ], [ 0.9, 1, 0.4 ] ), thread: petal( [ [ 0.8, 0.74, 0.42 ], [ 0.78, 0.66, 0.26 ], [ 0.74, 0.54, 0.12 ], [ 0.62, 0.4, 0.06 ], [ 0.36, 0.2, 0.05 ], [ 0.14, 0.09, 0.04 ] ], [ 1.1, 1, 0.6 ], { widest: 0.9, base: 2.4, tip: 0.35, foot: 0.24 }, 7.7, { share: 0.3 } ),
};
export const LOTUS: PlantNumbers = clump( 'lotus', [
	{ kind: 'ring', count: [ 7, 10 ], member: PETIOLE( 1.2, PAD ), rise: [ 1.5, 1.2 ], radius: [ 0.08, 0.75 ], ...DEEP, size: [ 1.12, 0.78 ], age: [ 0.34, 0.54 ], vary: 0.2 }, { kind: 'ring', count: [ 3, 5 ], member: { ...PAD, length: 0.016, wave: { count: 5, height: 0.05 } }, rise: [ 1.56, 1.54 ], radius: [ 0.3, 1 ], drop: [ 0.002, 0.004 ], size: [ 0.5, 0.95 ], age: [ 0.4, 0.68 ], vary: 0.2 },
	{ kind: 'ring', count: [ 2, 3 ], member: PETIOLE( 1.42, LOTUS_FLOWER, 0.0048 ), rise: [ 1.52, 1.32 ], radius: [ 0.05, 0.5 ], ...DEEP, size: [ 1.05, 0.9 ], age: [ 0.42, 0.42 ], vary: 0.1 }, { kind: 'ring', count: [ 1, 2 ], member: PETIOLE( 1.35, LOTUS_BUD, 0.0046 ), rise: [ 1.5, 1.34 ], radius: [ 0.1, 0.5 ], ...DEEP, size: [ 1.05, 0.85 ], age: [ 0.4, 0.4 ], vary: 0.12 }, { kind: 'ring', count: [ 1, 2 ], member: PETIOLE( 1.24, POD, 0.0046 ), rise: [ 1.5, 1.3 ], radius: [ 0.1, 0.6 ], ...DEEP, size: [ 1, 0.85 ], age: [ 0.6, 0.72 ], vary: 0.12 },
], { ...WATER_GREENS, ...LOTUS_HEART, petal: petal( [ [ 0.68, 0.17, 0.32 ], [ 0.76, 0.38, 0.48 ], [ 0.8, 0.66, 0.66 ], [ 0.8, 0.76, 0.62 ], [ 0.42, 0.3, 0.2 ], [ 0.16, 0.1, 0.07 ] ], [ 1.05, 0.85, 0.9 ], LOTUS_OUTLINE, 1.86, { share: 0.55, vein: [ 0.92, 0.72, 0.8 ], paint: { veins: 'parallel', outline: LOTUS_OUTLINE, aspect: 1.86, pairs: 13, spots: 1, size: 512 } } ) }, { spread: 0.1 } );

// ---- the lotus with a lamp in its heart: petals of ice, blue at their foot; the seed head shines like a lit window, by day too, and lights the petals from within at night
const ICE_PETAL: Blade = { ...LOTUS_PETAL, length: 0.118, width: 0.05, outline: { widest: 0.5, base: 0.6, tip: 0.8, foot: 0.26 }, ages: { foot: 0.5, edge: - 0.1 } };
export const LAMP_LOTUS: PlantNumbers = clump( 'lamp-lotus', [
	{ kind: 'ring', count: [ 4, 6 ], member: { ...PAD, length: 0.02, radius: 0.19, wave: { count: 5, height: 0.05 } }, rise: [ 1.56, 1.54 ], radius: [ 0.22, 0.48 ], drop: [ 0.002, 0.004 ], size: [ 0.62, 1 ], age: [ 0.3, 0.5 ], vary: 0.16 }, { kind: 'ring', count: [ 1, 1 ], member: PETIOLE( 0.78, lotus( ICE_PETAL, [ 8, 10, 12 ], { ...SEED_HEAD, surface: 'lamp', inside: 'lamp' } ), 0.0052 ), rise: [ 1.54, 1.5 ], radius: [ 0, 0 ], ...DEEP, size: [ 1.1, 1.1 ], age: [ 0.42, 0.42 ], vary: 0.06 }, { kind: 'ring', count: [ 0, 2 ], member: PETIOLE( 0.66, LOTUS_BUD, 0.0046 ), rise: [ 1.4, 1.2 ], radius: [ 0.04, 0.1 ], ...DEEP, size: [ 1, 0.86 ], age: [ 0.4, 0.4 ], vary: 0.12 },
], {
	pad: { ...PAD_FACE, ages: [ [ 0.2, 0.32, 0.2 ], [ 0.08, 0.17, 0.115 ], [ 0.034, 0.092, 0.07 ], [ 0.11, 0.13, 0.065 ], [ 0.22, 0.15, 0.06 ], [ 0.13, 0.085, 0.045 ] ], gloss: 0.4, shine: 0.4, glow: { colour: [ 0.3, 0.85, 1 ], strength: 0.004, points: { per: 60, share: 0.3 } } }, under: { ...WATER_GREENS.under, ages: [ [ 0.3, 0.2, 0.28 ], [ 0.22, 0.1, 0.17 ], [ 0.15, 0.06, 0.115 ], [ 0.16, 0.1, 0.09 ], [ 0.17, 0.11, 0.07 ], [ 0.1, 0.07, 0.045 ] ] }, reed: PRICKLY, ...LOTUS_HEART,
	petal: petal( [ [ 0.72, 0.8, 0.84 ], [ 0.68, 0.79, 0.85 ], [ 0.52, 0.7, 0.82 ], [ 0.24, 0.45, 0.68 ], [ 0.2, 0.25, 0.3 ], [ 0.1, 0.1, 0.1 ] ], [ 0.9, 1, 1.05 ], ICE_PETAL.outline, 2.36, { share: 0.6, shine: 0.6, gloss: 0.26, vein: [ 0.8, 0.94, 1.02 ], paint: { veins: 'parallel', outline: ICE_PETAL.outline, aspect: 2.36, pairs: 11, spots: 0, size: 512 }, glow: { colour: [ [ 0.16, 0.42, 0.7 ], [ 0.2, 0.55, 0.85 ], [ 0.26, 0.7, 1 ], [ 0.3, 0.8, 1 ], [ 0, 0, 0 ], [ 0, 0, 0 ] ], strength: 0.006, all: 0.5, veins: 0.9 } } ),
	lamp: berry( [ [ 0.85, 0.72, 0.3 ], [ 0.85, 0.68, 0.24 ], [ 0.82, 0.6, 0.18 ], [ 0.7, 0.46, 0.12 ], [ 0.3, 0.2, 0.08 ], [ 0.1, 0.07, 0.04 ] ], [ 1, 0.8, 0.3 ], { flesh: { share: 0.7, deep: 0.006, tint: [ 1, 0.8, 0.35 ] }, glow: { colour: [ 1, 0.74, 0.26 ], strength: 0.11, all: 1 } } ),
} );

// ---- the water lily (Nymphaea): leaves flat on the water, cut to the middle, green over wine red, and starry flowers just clear of it
const LILY_PAD: Turned = {
	...PAD, length: 0.0075, radius: 0.1, sides: 120, rows: 4, aside: { notch: 0.42, hold: 0.985 }, lobes: undefined, furrows: [ { count: 17, depth: 0.012, from: 0.75, to: 9.25 } ], lumps: { across: 2, height: 0.03 }, wave: { count: 6, height: 0.025 }, ages: { rim: 0.1 }, tiles: [ 5, 1 ],
	section: [ [ 0, 0.012 ], [ 0.1, 0.1 ], [ 0.2, 0.34 ], [ 0.3, 0.66 ], [ 0.5, 0.95 ], [ 0.7, 1 ], [ 0.8, 0.965 ], [ 0.6, 0.66 ], [ 0.5, 0.34 ], [ 0.46, 0.1 ], [ 0.46, 0 ] ],
};
const LILY_OUTLINE = { widest: 0.48, base: 0.6, tip: 0.78, foot: 0.36 };
const LILY_PETAL: Blade = { ...LOTUS_PETAL, length: 0.052, width: 0.0175, outline: LILY_OUTLINE, rows: 14, columns: 8, bend: { arc: - 0.4, wander: 0.05 }, cup: 0.7, pucker: undefined };
const LILY_FLOWER: Cluster = { kind: 'cluster', rings: [
	{ kind: 'ring', count: [ 8, 8 ], even: true, member: { ...LILY_PETAL, length: 0.041, width: 0.0125 }, rise: [ 1.2, 1.05 ], radius: [ 0.006, 0.006 ], size: [ 1, 1 ], age: [ 0.04, 0.12 ], vary: 0.1 }, { kind: 'ring', count: [ 10, 10 ], even: true, member: LILY_PETAL, rise: [ 0.9, 0.75 ], radius: [ 0.007, 0.007 ], size: [ 1, 1 ], age: [ 0.1, 0.2 ], vary: 0.1 }, { kind: 'ring', count: [ 9, 9 ], even: true, member: LILY_PETAL, rise: [ 0.5, 0.24 ], radius: [ 0.007, 0.008 ], size: [ 1.06, 1 ], age: [ 0.2, 0.36 ], vary: 0.1 },
	{ ...threads( [ 46, 60 ], 0.0155, [ 1.45, 0.75 ], 'thread' ), radius: [ 0.001, 0.0055 ] },
] };
export const WATER_LILY: PlantNumbers = clump( 'water-lily', [
	{ kind: 'ring', count: [ 13, 19 ], member: LILY_PAD, rise: [ 1.56, 1.54 ], radius: [ 0.06, 0.66 ], drop: [ 0.0005, 0.003 ], size: [ 0.7, 1.08 ], age: [ 0.3, 0.66 ], warmth: [ - 0.4, 0.6 ], vary: 0.24 }, { kind: 'ring', count: [ 2, 4 ], member: PETIOLE( 0.55, LILY_FLOWER, 0.0032 ), rise: [ 1.5, 1.3 ], radius: [ 0.05, 0.4 ], ...DEEP, size: [ 1.02, 0.96 ], age: [ 0.4, 0.4 ], vary: 0.05 },
], {
	...WATER_GREENS, pad: { ...PAD_FACE, ages: [ [ 0.25, 0.16, 0.08 ], [ 0.12, 0.15, 0.045 ], [ 0.05, 0.11, 0.03 ], [ 0.17, 0.15, 0.04 ], [ 0.26, 0.13, 0.05 ], [ 0.12, 0.075, 0.04 ] ], gloss: 0.24, shine: 0.6, mottle: 0.4 }, under: { ...WATER_GREENS.under, ages: [ [ 0.3, 0.12, 0.13 ], [ 0.24, 0.07, 0.09 ], [ 0.18, 0.05, 0.07 ], [ 0.17, 0.08, 0.06 ], [ 0.17, 0.11, 0.07 ], [ 0.1, 0.07, 0.045 ] ] }, thread: LOTUS_HEART.thread,
	petal: petal( [ [ 0.74, 0.4, 0.52 ], [ 0.79, 0.62, 0.69 ], [ 0.81, 0.77, 0.77 ], [ 0.7, 0.62, 0.5 ], [ 0.4, 0.28, 0.2 ], [ 0.15, 0.1, 0.07 ] ], [ 1, 0.92, 0.96 ], LILY_OUTLINE, 3, { share: 0.5, vein: [ 0.95, 0.85, 0.9 ] } ),
} );

// ---- the sweet flag (Acorus calamus): fans of sword leaves two fingers wide with a rib and one crimped edge, and from the side of a leaf a finger of green flowers
const FLAG_OUTLINE = { widest: 0.2, base: 0.3, tip: 0.95, foot: 0.72 };
const FLAG: Blade = { kind: 'blade', surface: 'flag', length: 0.72, width: 0.0165, outline: FLAG_OUTLINE, rows: 42, columns: 8, bend: { arc: 0.22, weight: 0.24, limp: 0.9, wander: 0.05, twist: 0.6 }, fold: 0.3, wave: { count: 26, height: 0.035 }, ages: { tip: 0.24, keen: 6 }, tiles: 4, vary: 0.18 };
const SPADIX: Turned = { kind: 'turned', surface: 'spadix', length: 0.068, radius: 0.0056, section: [ [ 0, 0.6 ], [ 0.1, 0.95 ], [ 0.5, 1 ], [ 0.85, 0.75 ], [ 1, 0 ] ], rows: 14, sides: 26, bend: { arc: 0.2 }, lumps: { across: 3, height: 0.13 }, vary: 0.14 };
export const SWEET_FLAG: PlantNumbers = clump( 'sweet-flag', [
	{ kind: 'ring', count: [ 5, 7 ], member: stalk( { length: 0.03, radius: [ 0.011, 0.007 ], surface: 'reed', sides: 10, steps: 5, vary: 0.2, terminal: { kind: 'ring', count: [ 6, 9 ], member: FLAG, rise: [ 1.52, 1 ], radius: [ 0.0005, 0.006 ], size: [ 1.1, 0.6 ], age: [ 0.3, 0.56 ], vary: 0.18 } } ), rise: [ 1.5, 1.1 ], radius: [ 0.01, 0.16 ], drop: [ 0.03, 0.05 ], size: [ 1.08, 0.75 ], age: [ 0.4, 0.4 ], vary: 0.2 },
	{ kind: 'ring', count: [ 2, 4 ], member: stalk( { length: 0.36, radius: [ 0.0036, 0.003 ], surface: 'reed', sides: 7, steps: 12, bend: { arc: 0.16, wander: 0.04 }, vary: 0.16, terminal: { kind: 'cluster', rings: [ { kind: 'ring', count: [ 1, 1 ], member: SPADIX, rise: [ 0.95, 0.9 ], radius: [ 0, 0 ], size: [ 1, 1 ], age: [ 0.3, 0.45 ], vary: 0.14 }, { kind: 'ring', count: [ 1, 1 ], member: { ...FLAG, length: 0.36 }, rise: [ 1.5, 1.45 ], radius: [ 0, 0 ], size: [ 1, 1 ], age: [ 0.4, 0.45 ], vary: 0.12 } ] } } ), rise: [ 1.45, 1.1 ], radius: [ 0.01, 0.12 ], drop: [ 0.02, 0.03 ], size: [ 1.05, 0.85 ], age: [ 0.4, 0.4 ], vary: 0.14 },
], {
	flag: herb( [ [ 0.24, 0.36, 0.07 ], [ 0.13, 0.23, 0.042 ], [ 0.065, 0.145, 0.03 ], [ 0.21, 0.2, 0.045 ], [ 0.36, 0.25, 0.09 ], [ 0.19, 0.13, 0.065 ] ], FLAG_OUTLINE, 44, { veins: 'parallel', pairs: 7, midrib: 0.12, quilt: 0.3, tiles: 4, size: 1024 }, { gloss: 0.32, shine: 0.4 } ), reed: stem( [ [ 0.32, 0.34, 0.16 ], [ 0.22, 0.26, 0.1 ], [ 0.15, 0.19, 0.065 ], [ 0.19, 0.15, 0.065 ], [ 0.14, 0.095, 0.05 ], [ 0.07, 0.05, 0.034 ] ] ),
	spadix: berry( [ [ 0.38, 0.42, 0.1 ], [ 0.33, 0.36, 0.08 ], [ 0.27, 0.27, 0.06 ], [ 0.22, 0.16, 0.05 ], [ 0.13, 0.08, 0.036 ], [ 0.06, 0.042, 0.026 ] ], [ 0.9, 1, 0.3 ], { gloss: 0.6, shine: 0.25, paint: { fibres: 18, long: 1, rough: 0.2, pits: 1.4, size: 256 }, relief: 0.0007 } ),
} );

// ---- the cat's-tail (Typha): 2 m, flat leaves that turn once on their way up, and brown velvet clubs with a bare spike over them
const TAIL_LEAF: Blade = { ...FLAG, length: 1.75, width: 0.0145, outline: { widest: 0.14, base: 0.3, tip: 0.8, foot: 0.85 }, rows: 60, columns: 6, wave: undefined, bend: { arc: 0.16, weight: 0.16, limp: 1.4, wander: 0.05, twist: 1.6 } };
const CLUB: Turned = { kind: 'turned', surface: 'velvet', length: 0.165, radius: 0.0125, section: [ [ 0, 0.3 ], [ 0.012, 0.86 ], [ 0.05, 1 ], [ 0.95, 0.98 ], [ 0.988, 0.8 ], [ 1, 0.2 ] ], rows: 6, sides: 26, vary: 0.12 };
export const CATS_TAIL: PlantNumbers = clump( 'cats-tail', [
	{ kind: 'ring', count: [ 6, 9 ], member: stalk( { length: 0.05, radius: [ 0.014, 0.01 ], surface: 'reed', sides: 10, steps: 5, vary: 0.2, terminal: { kind: 'ring', count: [ 6, 8 ], member: TAIL_LEAF, rise: [ 1.54, 1.3 ], radius: [ 0.001, 0.008 ], size: [ 1.08, 0.72 ], age: [ 0.34, 0.6 ], vary: 0.14 } } ), rise: [ 1.54, 1.35 ], radius: [ 0.02, 0.34 ], drop: [ 0.3, 0.3 ], size: [ 1.05, 0.8 ], age: [ 0.4, 0.4 ], vary: 0.16 },
	{ kind: 'ring', count: [ 4, 6 ], member: stalk( { length: 1.85, radius: [ 0.0052, 0.0036 ], surface: 'reed', sides: 8, steps: 30, bend: { arc: 0.08, wander: 0.03 }, vary: 0.12, terminal: { kind: 'cluster', rings: [ { kind: 'ring', count: [ 1, 1 ], member: CLUB, rise: [ 1.55, 1.55 ], radius: [ 0, 0 ], size: [ 1, 1 ], age: [ 0.3, 0.5 ], vary: 0.14 }, { kind: 'ring', count: [ 1, 1 ], member: stalk( { length: 0.27, radius: [ 0.0032, 0.0018 ], surface: 'reed', sides: 6, steps: 8, vary: 0.2 } ), rise: [ 1.55, 1.55 ], radius: [ 0, 0 ], size: [ 1, 1 ], age: [ 0.76, 0.86 ], vary: 0.1 } ] } } ), rise: [ 1.54, 1.4 ], radius: [ 0.02, 0.3 ], drop: [ 0.3, 0.3 ], size: [ 1.06, 0.84 ], age: [ 0.42, 0.5 ], vary: 0.12 },
], {
	flag: herb( [ [ 0.24, 0.34, 0.09 ], [ 0.14, 0.23, 0.06 ], [ 0.085, 0.155, 0.045 ], [ 0.25, 0.22, 0.06 ], [ 0.4, 0.29, 0.12 ], [ 0.22, 0.155, 0.08 ] ], TAIL_LEAF.outline, 120, { veins: 'parallel', pairs: 8, midrib: 0.03, quilt: 0.2, tiles: 4, size: 1024 }, { gloss: 0.45, shine: 0.3 } ), reed: stem( [ [ 0.3, 0.34, 0.15 ], [ 0.21, 0.27, 0.1 ], [ 0.17, 0.21, 0.075 ], [ 0.28, 0.23, 0.1 ], [ 0.36, 0.26, 0.13 ], [ 0.2, 0.145, 0.085 ] ] ),
	velvet: { ...POLLEN, ages: [ [ 0.17, 0.09, 0.04 ], [ 0.135, 0.064, 0.03 ], [ 0.095, 0.04, 0.021 ], [ 0.12, 0.062, 0.034 ], [ 0.2, 0.13, 0.08 ], [ 0.3, 0.23, 0.17 ] ], gloss: 0.95, shine: 0.04, paint: { fibres: 60, long: 1, rough: 0.7, pits: 1, size: 512 }, relief: 0.0006, mottle: 0.25 },
} );

// The trees of the mountains where people sit and cultivate, as the old painters chose them: none
// stands straight and full. They are old, small for their age, bent by snow and wind, their stems
// thick against their crowns, and they flower on bare black wood. Each is a real kind at its real
// size, its leaves, its bark and its flowers as they are: the peach, the plum, the pear, the yulan,
// the pine that leans out to greet, the maple, the ginkgo, the willow, the wrung cypress, the spruce,
// the paulownia, the osmanthus, the wisteria, and one that has died and still stands. What the painter
// adds is the line: a stem has one or two great bends and no small ones, a long bare foot, and a crown
// of few flat clouds with sky between them. What grows straight in nature, as the spruce and the
// ginkgo do, still does.
import type { Blade, Cluster, PlantNumbers, Rind, Sheet, Shoot, Turned } from '../../../packages/render/plants.ts';
import { blossom, petal, threads } from './Blossom.ts';
import { TIERED_PINE } from './Cliff.ts';
import { CUSHION_MOSS, MOSS_STEM } from './Ground.ts';
import { BERRY, berry, bunch, hand, herb, stem } from './Parts.ts';
import { stalk } from './Stalk.ts';
import { CANOPY_TREE, LAUREL_TREE } from './Trees.ts';

type Branched = Extract<PlantNumbers, { habit: 'branched' }>;
const LEAVES = LAUREL_TREE.surfaces.leaf as Sheet, TWIG = CANOPY_TREE.surfaces.twig as Rind, BARK = CANOPY_TREE.surfaces.bark as Rind, PINE = TIERED_PINE as Branched;
const MOSSES = { moss: CUSHION_MOSS.surfaces.moss, 'moss-stem': CUSHION_MOSS.surfaces[ 'moss-stem' ] };
const MOSSY = ( per: number, girth: number, share: number ): NonNullable<Branched[ 'dress' ]> => [ { member: MOSS_STEM, repeat: 24, per, girth, slant: [ - 0.4, 0.9 ], top: 0.8, size: [ 0.7, 1.7 ], age: [ 0.3, 0.7 ], stands: { over: 0.4, share } } ];
/** a leaf's sheet by its colours, and its outline: the common tree leaf's paint and depth */
const leaves = ( ages: Sheet[ 'ages' ], outline: Blade[ 'outline' ], aspect: number, paint: Partial<Sheet[ 'paint' ]> = {}, own: Partial<Sheet> = {} ): Sheet => ( { ...LEAVES, ages, gloss: 0.5, shine: 0.24, ...own, paint: { ...LEAVES.paint, outline, aspect, ...paint } } );
const twigs = ( ages: Rind[ 'ages' ], own: Partial<Rind> = {} ): Rind => ( { ...TWIG, ages, ...own } );
const bark = ( ages: Rind[ 'ages' ], paint: Partial<Rind[ 'paint' ]>, relief: number, own: Partial<Rind> = {} ): Rind => ( { ...BARK, ages, relief, ...own, paint: { ...BARK.paint, ...paint } } );

/** a small old tree of a garden or a crag: what they have in common, for a crown of 2.5 m */
const OLD = {
	habit: 'branched', height: 4.9, fork: 1.6, stems: 1, crook: { lean: 0.62, swing: 0.85, turns: 0.6 },
	limbs: { count: 4, angle: [ 0.7, 1.45 ], bare: 0.6, every: [ 0.62, 0.4 ], side: 0.5, fork: 0.9, turn: 0.5, orders: 2, rise: 0.12 },
	crown: { radius: 2.8, depth: 2.9, lobes: 13, lobe: [ 0.22, 0.36 ], flat: 0.42, uneven: 0.55 }, light: 150, step: 0.072, keep: 0.34, waver: 0.62, rise: 0.04, twig: 0.0056, pipe: 1.95,
	surface: 'bark', age: [ 0.75, 0.42 ], flare: { by: 0.9, over: 0.8, roots: 5 }, relief: { across: 17, depth: 0.014, run: 0.22, broken: 1, fine: 0.0075 }, shade: 26,
} satisfies Omit<Branched, 'spray' | 'name' | 'surfaces'>;

// ---- the peach (Prunus persica), forty years old: 4 m, wider than high; its long straight twigs carry a flower on every bud before the leaves are out
const PEACH_OUTLINE = { widest: 0.6, base: 0.75, tip: 0.42, foot: 0.14 };
const PEACH_PETAL: Blade = { kind: 'blade', surface: 'petal', length: 0.0185, width: 0.0158, outline: PEACH_OUTLINE, rows: 6, columns: 4, bend: { arc: 0.4, limp: 0.4, wander: 0.08, twist: 0.2 }, cup: 0.42, wave: { count: 2, height: 0.06 }, ages: { foot: 0.35 }, vary: 0.13 };
const SEPAL: Blade = { kind: 'blade', surface: 'calyx', length: 0.0062, width: 0.0036, outline: { widest: 0.3, base: 0.5, tip: 0.8, foot: 0.6 }, rows: 2, columns: 2, bend: { arc: 0.3 }, vary: 0.14 };
const PEACH_BLOSSOM = blossom( { kind: 'ring', count: [ 5, 5 ], even: true, member: PEACH_PETAL, rise: [ 0.85, 0.4 ], radius: [ 0.0014, 0.0015 ], size: [ 1.04, 0.95 ], age: [ 0.06, 0.34 ], vary: 0.12 }, threads( [ 11, 15 ], 0.0115, [ 1.5, 0.75 ], 'thread' ), SEPAL, { length: 0.006, radius: [ 0.001, 0.0016 ], surface: 'calyx' } );
const BUD: Turned = { ...BERRY, surface: 'bud', length: 0.0105, radius: 0.0042, section: [ [ 0, 0.3 ], [ 0.12, 0.7 ], [ 0.45, 1 ], [ 0.8, 0.62 ], [ 1, 0 ] ], rows: 1, sides: 9 };
const PEACH_LEAF_OUTLINE = { widest: 0.42, base: 0.6, tip: 0.95, foot: 0.06 };
const PEACH_LEAF: Blade = { kind: 'blade', surface: 'leaf', length: 0.12, width: 0.03, outline: PEACH_LEAF_OUTLINE, rows: 12, columns: 4, bend: { arc: 0.6, weight: 0.7, limp: 0.3, wander: 0.06, twist: 0.3 }, fold: 0.4, cup: - 0.2, wave: { count: 2.4, height: 0.08 }, ages: { tip: 0.05 }, stalk: { length: 0.01, radius: 0.0009, surface: 'twig' }, tiles: 4, vary: 0.24 };
const PEACH_TWIG: Shoot = {
	kind: 'shoot', length: 0.4, radius: [ 0.0031, 0.0012 ], surface: 'twig', tile: 0.05, sides: 6, steps: 12, bend: { arc: 0.12, wander: 0.14, waves: 1.6, weight: - 0.25 }, bare: 0.07, rank: 'spiral', count: 17, crowd: 1.1, outline: { widest: 0.5, base: 0.2, tip: 0.3, foot: 0.95, end: 0.6 }, angle: [ 1.2, 0.8 ],
	member: bunch( [ { kind: 'ring', count: [ 1, 2 ], member: PEACH_BLOSSOM, rise: [ 1.35, 0.8 ], radius: [ 0.0005, 0.001 ], size: [ 1.08, 0.86 ], age: [ 0.2, 0.42 ], vary: 0.14 }, { kind: 'ring', count: [ 0, 1 ], member: BUD, rise: [ 0.9, 0.5 ], radius: [ 0.001, 0.001 ], size: [ 1.05, 0.8 ], age: [ 0.2, 0.3 ], vary: 0.2 } ], 'twig' ),
	terminal: { kind: 'ring', count: [ 2, 4 ], member: { ...PEACH_LEAF, length: 0.034, width: 0.009, rows: 6, bend: { arc: 0.4 }, stalk: undefined }, rise: [ 1.3, 0.8 ], radius: [ 0.0006, 0.001 ], size: [ 0.7, 1.05 ], age: [ 0.04, 0.2 ], vary: 0.2 }, vary: 0.22, missing: 0.1, aged: - 0.05,
};
export const OLD_PEACH: Branched & PlantNumbers = {
	...OLD, name: 'old-peach', spray: { shoot: PEACH_TWIG, hue: 0.12, variants: 9, size: [ 0.7, 1.2 ], below: 0.013, share: 1, per: 2, out: 0.6, sky: 0.9, age: [ 0.28, 0.5 ] }, dress: MOSSY( 700, 0.09, 0.3 ),
	surfaces: {
		petal: petal( [ [ 0.74, 0.34, 0.44 ], [ 0.77, 0.42, 0.52 ], [ 0.72, 0.28, 0.4 ], [ 0.6, 0.14, 0.24 ], [ 0.4, 0.14, 0.14 ], [ 0.18, 0.09, 0.06 ] ], [ 1.05, 0.8, 0.9 ], PEACH_OUTLINE, 1.17, { share: 0.52 } ),
		thread: petal( [ [ 0.74, 0.4, 0.48 ], [ 0.72, 0.38, 0.4 ], [ 0.66, 0.36, 0.2 ], [ 0.52, 0.26, 0.05 ], [ 0.3, 0.13, 0.03 ], [ 0.12, 0.07, 0.03 ] ], [ 1, 0.8, 0.7 ], { widest: 0.9, base: 2.4, tip: 0.35, foot: 0.24 }, 7.7, { share: 0.3 } ),
		calyx: herb( [ [ 0.36, 0.09, 0.09 ], [ 0.3, 0.05, 0.06 ], [ 0.22, 0.035, 0.045 ], [ 0.16, 0.04, 0.04 ], [ 0.12, 0.05, 0.035 ], [ 0.06, 0.035, 0.025 ] ], SEPAL.outline, 1.7, { size: 64 } ), bud: berry( [ [ 0.5, 0.1, 0.16 ], [ 0.6, 0.14, 0.24 ], [ 0.62, 0.17, 0.28 ], [ 0.45, 0.12, 0.16 ], [ 0.2, 0.08, 0.06 ], [ 0.08, 0.05, 0.03 ] ], [ 1, 0.4, 0.5 ], { gloss: 0.5, shine: 0.25 } ),
		leaf: leaves( [ [ 0.27, 0.36, 0.06 ], [ 0.12, 0.2, 0.035 ], [ 0.055, 0.11, 0.024 ], [ 0.16, 0.15, 0.03 ], [ 0.24, 0.12, 0.04 ], [ 0.11, 0.06, 0.032 ] ], PEACH_LEAF_OUTLINE, 4 ), twig: twigs( [ [ 0.2, 0.17, 0.06 ], [ 0.19, 0.09, 0.055 ], [ 0.14, 0.062, 0.045 ], [ 0.1, 0.055, 0.04 ], [ 0.07, 0.045, 0.034 ], [ 0.045, 0.032, 0.026 ] ], { gloss: 0.45, shine: 0.3 } ),
		bark: bark( [ [ 0.14, 0.09, 0.07 ], [ 0.12, 0.078, 0.062 ], [ 0.095, 0.064, 0.052 ], [ 0.07, 0.05, 0.042 ], [ 0.042, 0.032, 0.027 ], [ 0.02, 0.016, 0.014 ] ], { fibres: 9, long: 0.6, rough: 0.6, cracks: 0.8, fissures: 7, pits: 0.9, plates: { across: 4, peel: 0.4 } }, 0.006, { weather: { damp: 0.5, algae: 0.4, lichen: 0.45 } } ), ...MOSSES,
	},
};

// ---- the plum (Prunus mume), older than any of them: a black crooked stem, limbs that turn at right angles, whip-like green or dark twigs shot straight up, and few flowers, round as a coin, straight on the wood
const PLUM_OUTLINE = { widest: 0.58, base: 0.95, tip: 0.24, foot: 0.12 };
const PLUM_PETAL: Blade = { ...PEACH_PETAL, length: 0.0132, width: 0.0138, outline: PLUM_OUTLINE, bend: { arc: - 0.5, wander: 0.05 }, cup: 0.75, wave: { count: 1.6, height: 0.05 }, ages: { foot: 0.1 } };
const PLUM_BLOSSOM = blossom( { kind: 'ring', count: [ 5, 5 ], even: true, member: PLUM_PETAL, rise: [ 0.72, 0.4 ], radius: [ 0.0013, 0.0014 ], size: [ 1.04, 0.95 ], age: [ 0.08, 0.32 ], vary: 0.1 }, threads( [ 18, 24 ], 0.0098, [ 1.5, 0.6 ], 'thread' ), { ...SEPAL, length: 0.0048, width: 0.0042, outline: { widest: 0.5, base: 0.7, tip: 0.35, foot: 0.4 } }, { length: 0.003, radius: [ 0.001, 0.0018 ], surface: 'calyx' } );
const PLUM_TWIG: Shoot = {
	...PEACH_TWIG, length: 0.36, radius: [ 0.0028, 0.0011 ], bend: { arc: - 0.3, wander: 0.2, waves: 1.4, weight: - 0.9 }, bare: 0.12, count: 11, missing: 0.34,
	member: bunch( [ { kind: 'ring', count: [ 1, 1 ], member: PLUM_BLOSSOM, rise: [ 1.4, 0.9 ], radius: [ 0.0004, 0.001 ], size: [ 1.08, 0.86 ], age: [ 0.2, 0.42 ], vary: 0.14 }, { kind: 'ring', count: [ 0, 2 ], member: { ...BUD, length: 0.0072, radius: 0.0036, section: [ [ 0, 0.4 ], [ 0.12, 0.8 ], [ 0.5, 1 ], [ 0.85, 0.7 ], [ 1, 0 ] ] }, rise: [ 1, 0.4 ], radius: [ 0.001, 0.001 ], size: [ 1.05, 0.7 ], age: [ 0.2, 0.3 ], vary: 0.2 } ], 'twig' ), terminal: false,
};
/** the short spurs that flower on the old wood itself */
const PLUM_SPUR: Shoot = { ...PLUM_TWIG, length: 0.07, radius: [ 0.0026, 0.0014 ], count: 5, missing: 0.1, steps: 6, bare: 0.2 };
const PLUM_WOOD = {
	twig: twigs( [ [ 0.13, 0.19, 0.06 ], [ 0.11, 0.13, 0.05 ], [ 0.075, 0.062, 0.036 ], [ 0.05, 0.04, 0.029 ], [ 0.036, 0.029, 0.023 ], [ 0.025, 0.02, 0.017 ] ], { gloss: 0.5, shine: 0.25 } ),
	bark: bark( [ [ 0.08, 0.066, 0.052 ], [ 0.068, 0.055, 0.044 ], [ 0.052, 0.042, 0.034 ], [ 0.036, 0.029, 0.024 ], [ 0.021, 0.017, 0.015 ], [ 0.01, 0.0085, 0.0075 ] ], { fibres: 16, long: 2, rough: 0.7, cracks: 1, fissures: 9, pits: 0.6, plates: { across: 5, peel: 0.5 } }, 0.009, { weather: { damp: 0.6, algae: 0.45, lichen: 0.75 } } ), ...MOSSES,
};
const PLUM: Omit<Branched, 'spray' | 'name' | 'surfaces'> = {
	...OLD, height: 3.9, fork: 1.6, crook: { lean: 0.8, swing: 1, turns: 0.65 }, limbs: { count: 3, angle: [ 0.55, 1.45 ], bare: 0.34, every: [ 0.42, 0.3 ], side: 0.5, fork: 1.15, turn: 0.75, orders: 2, rise: 0.16 },
	crown: { radius: 2.4, depth: 2.3, lobes: 9, lobe: [ 0.2, 0.34 ], flat: 0.5, uneven: 0.5 }, light: 80, step: 0.06, keep: 0.26, waver: 0.78, twig: 0.0068, pipe: 1.9, relief: { across: 16, depth: 0.018, run: 0.2, broken: 1.2, fine: 0.007 }, flare: { by: 1, over: 0.7, roots: 4 },
};
export const OLD_PLUM: PlantNumbers & Branched = {
	...PLUM, name: 'old-plum', spray: { shoot: PLUM_TWIG, hue: 0.1, variants: 9, size: [ 0.55, 1.25 ], below: 0.0135, share: 0.62, per: 1, out: 0.5, sky: 1.1, age: [ 0.3, 0.55 ] },
	dress: [ { member: PLUM_SPUR, repeat: 8, per: 5, girth: 0.05, slant: [ 0, 0.6 ], size: [ 0.6, 1.2 ], age: [ 0.35, 0.6 ], from: 0.2 }, ...MOSSY( 900, 0.08, 0.42 ) ],
	surfaces: {
		petal: petal( [ [ 0.8, 0.8, 0.76 ], [ 0.82, 0.81, 0.78 ], [ 0.8, 0.77, 0.73 ], [ 0.68, 0.6, 0.52 ], [ 0.42, 0.32, 0.22 ], [ 0.16, 0.11, 0.07 ] ], [ 1, 1, 0.95 ], PLUM_OUTLINE, 0.96, { share: 0.5 } ), thread: petal( [ [ 0.8, 0.8, 0.7 ], [ 0.78, 0.76, 0.6 ], [ 0.72, 0.6, 0.22 ], [ 0.6, 0.38, 0.05 ], [ 0.32, 0.18, 0.03 ], [ 0.12, 0.07, 0.03 ] ], [ 1, 1, 0.8 ], { widest: 0.9, base: 2.4, tip: 0.35, foot: 0.24 }, 7.7, { share: 0.3 } ),
		calyx: herb( [ [ 0.3, 0.12, 0.09 ], [ 0.26, 0.07, 0.06 ], [ 0.19, 0.045, 0.045 ], [ 0.14, 0.045, 0.038 ], [ 0.11, 0.05, 0.034 ], [ 0.06, 0.035, 0.025 ] ], SEPAL.outline, 1.2, { size: 64 } ), bud: berry( [ [ 0.6, 0.5, 0.42 ], [ 0.72, 0.62, 0.55 ], [ 0.74, 0.68, 0.62 ], [ 0.5, 0.4, 0.3 ], [ 0.2, 0.12, 0.08 ], [ 0.08, 0.05, 0.03 ] ], [ 1, 0.9, 0.7 ], { gloss: 0.5, shine: 0.25 } ), ...PLUM_WOOD,
	},
};
export const RED_PLUM: PlantNumbers = {
	...OLD_PLUM, name: 'red-plum', spray: { ...OLD_PLUM.spray, share: 0.8 },
	surfaces: {
		...OLD_PLUM.surfaces, petal: petal( [ [ 0.6, 0.05, 0.13 ], [ 0.62, 0.045, 0.12 ], [ 0.54, 0.028, 0.085 ], [ 0.38, 0.02, 0.055 ], [ 0.2, 0.03, 0.035 ], [ 0.09, 0.03, 0.025 ] ], [ 1.2, 0.7, 0.8 ], PLUM_OUTLINE, 0.96, { share: 0.5 } ), thread: petal( [ [ 0.7, 0.2, 0.28 ], [ 0.68, 0.24, 0.24 ], [ 0.66, 0.42, 0.12 ], [ 0.6, 0.38, 0.05 ], [ 0.32, 0.18, 0.03 ], [ 0.12, 0.07, 0.03 ] ], [ 1, 0.7, 0.6 ], { widest: 0.9, base: 2.4, tip: 0.35, foot: 0.24 }, 7.7, { share: 0.3 } ),
		bud: berry( [ [ 0.3, 0.02, 0.05 ], [ 0.42, 0.02, 0.06 ], [ 0.46, 0.024, 0.07 ], [ 0.3, 0.02, 0.05 ], [ 0.15, 0.03, 0.03 ], [ 0.07, 0.03, 0.02 ] ], [ 1, 0.2, 0.3 ], { gloss: 0.5, shine: 0.25 } ),
	},
};

// ---- the pear (Pyrus) in its week of snow: 7 m, a tall round crown, on every spur a posy of six white flowers with dark red anthers among leaves just out
const PEAR_OUTLINE = { widest: 0.58, base: 0.85, tip: 0.3, foot: 0.12 };
const PEAR_BLOSSOM = blossom( { kind: 'ring', count: [ 5, 5 ], even: true, member: { ...PLUM_PETAL, length: 0.0165, width: 0.0142, outline: PEAR_OUTLINE, bend: { arc: 0.1, wander: 0.08 }, cup: 0.5 }, rise: [ 0.5, 0.25 ], radius: [ 0.0014, 0.0015 ], size: [ 1.04, 0.95 ], age: [ 0.08, 0.32 ], vary: 0.1 }, threads( [ 12, 16 ], 0.0075, [ 1.5, 0.7 ], 'thread' ), { ...SEPAL, length: 0.0055, width: 0.0028 }, { length: 0.03, radius: [ 0.0007, 0.001 ], surface: 'calyx' } );
const PEAR_LEAF_OUTLINE = { widest: 0.4, base: 0.55, tip: 0.8 };
const PEAR_LEAF: Blade = { ...PEACH_LEAF, length: 0.05, width: 0.028, outline: PEAR_LEAF_OUTLINE, rows: 8, bend: { arc: 0.5, wander: 0.06, twist: 0.2 }, stalk: { length: 0.018, radius: 0.0006, surface: 'calyx' } };
const POSY: Cluster = { kind: 'cluster', rings: [ { kind: 'ring', count: [ 5, 8 ], member: PEAR_BLOSSOM, rise: [ 1.45, 0.45 ], radius: [ 0.0006, 0.0016 ], size: [ 0.9, 1.05 ], age: [ 0.24, 0.44 ], vary: 0.16 }, { kind: 'ring', count: [ 3, 5 ], member: PEAR_LEAF, rise: [ 0.7, 0.1 ], radius: [ 0.001, 0.0018 ], size: [ 0.7, 1.05 ], age: [ 0.06, 0.24 ], vary: 0.22 } ] };
const PEAR_TWIG: Shoot = {
	...PEACH_TWIG, length: 0.4, radius: [ 0.0042, 0.002 ], bend: { wander: 0.24, waves: 1.4, weight: - 0.35 }, bare: 0.14, count: 6, crowd: 1.1, angle: [ 1.15, 0.7 ], missing: 0.05,
	member: stalk( { length: 0.02, radius: [ 0.0022, 0.0019 ], surface: 'twig', sides: 5, steps: 3, bend: { arc: - 0.3, wander: 0.2 }, vary: 0.4, terminal: POSY } ), terminal: POSY,
};
export const PEAR_TREE: PlantNumbers = {
	...OLD, name: 'pear-tree', height: 7.2, fork: 2, crook: { lean: 0.3, swing: 0.4, turns: 0.55 },
	limbs: { count: 4, angle: [ 0.25, 0.95 ], bare: 0.7, every: [ 0.9, 0.55 ], side: 0.45, fork: 0.8, turn: 0.35, orders: 2, rise: 0.16 }, crown: { radius: 3, depth: 4.7, lobes: 32, lobe: [ 0.16, 0.27 ], flat: 0.8, uneven: 0.5 }, light: 105, step: 0.092, keep: 0.4, waver: 0.5, twig: 0.0062, pipe: 1.98,
	spray: { shoot: PEAR_TWIG, hue: 0.12, variants: 9, size: [ 0.75, 1.2 ], below: 0.017, share: 1, per: 2, out: 0.6, sky: 1.1, age: [ 0.3, 0.5 ] }, dress: MOSSY( 500, 0.1, 0.24 ),
	surfaces: {
		...OLD_PLUM.surfaces, petal: petal( [ [ 0.81, 0.82, 0.78 ], [ 0.83, 0.83, 0.81 ], [ 0.81, 0.8, 0.77 ], [ 0.68, 0.62, 0.54 ], [ 0.42, 0.32, 0.22 ], [ 0.16, 0.11, 0.07 ] ], [ 1, 1, 0.96 ], PEAR_OUTLINE, 1.16, { share: 0.5 } ), thread: petal( [ [ 0.78, 0.8, 0.7 ], [ 0.75, 0.74, 0.62 ], [ 0.5, 0.2, 0.2 ], [ 0.3, 0.05, 0.08 ], [ 0.16, 0.05, 0.05 ], [ 0.08, 0.04, 0.03 ] ], [ 1, 1, 0.8 ], { widest: 0.9, base: 2.4, tip: 0.35, foot: 0.24 }, 7.7, { share: 0.3 } ),
		calyx: stem( [ [ 0.3, 0.4, 0.13 ], [ 0.26, 0.35, 0.1 ], [ 0.22, 0.28, 0.085 ], [ 0.2, 0.19, 0.07 ], [ 0.14, 0.1, 0.05 ], [ 0.07, 0.05, 0.03 ] ] ), leaf: leaves( [ [ 0.32, 0.38, 0.085 ], [ 0.17, 0.27, 0.05 ], [ 0.07, 0.14, 0.03 ], [ 0.16, 0.15, 0.03 ], [ 0.24, 0.12, 0.04 ], [ 0.11, 0.06, 0.032 ] ], PEAR_LEAF_OUTLINE, 1.8, { pairs: 7 }, { share: 0.55 } ),
		bark: bark( [ [ 0.15, 0.13, 0.11 ], [ 0.13, 0.112, 0.094 ], [ 0.105, 0.09, 0.075 ], [ 0.075, 0.064, 0.054 ], [ 0.043, 0.037, 0.032 ], [ 0.02, 0.017, 0.015 ] ], { fibres: 8, long: 1, rough: 0.5, cracks: 1, fissures: 8, pits: 0.4, plates: { across: 6, peel: 0.2 } }, 0.007, { weather: { damp: 0.45, algae: 0.35, lichen: 0.5 } } ),
	},
};

// ---- the yulan (Magnolia denudata): 8 m, smooth grey limbs, and on the end of every bare twig one flower as large as a hand held up, white, a breath of rose at its foot
const YULAN_OUTLINE = { widest: 0.66, base: 0.7, tip: 0.4, foot: 0.3 };
const YULAN_PETAL: Blade = { kind: 'blade', surface: 'petal', length: 0.084, width: 0.042, outline: YULAN_OUTLINE, rows: 14, columns: 8, bend: { arc: - 0.35, wander: 0.06, twist: 0.12 }, cup: 0.7, wave: { count: 1.4, height: 0.04 }, ages: { foot: 0.5 }, thick: 0.0011, vary: 0.1 };
const YULAN_FLOWER: Cluster = { kind: 'cluster', rings: [
	{ kind: 'ring', count: [ 3, 3 ], even: true, member: YULAN_PETAL, rise: [ 1.3, 1.25 ], radius: [ 0.004, 0.004 ], size: [ 1, 1 ], age: [ 0.04, 0.12 ], vary: 0.08 }, { kind: 'ring', count: [ 6, 6 ], even: true, member: { ...YULAN_PETAL, bend: { arc: 0.15, limp: 0.4, wander: 0.08, twist: 0.2 } }, rise: [ 1.15, 0.85 ], radius: [ 0.005, 0.006 ], size: [ 1.08, 1 ], age: [ 0.08, 0.3 ], vary: 0.12 },
	{ kind: 'ring', count: [ 1, 1 ], member: { kind: 'turned', surface: 'cone', length: 0.026, radius: 0.0046, section: [ [ 0, 0.8 ], [ 0.3, 1 ], [ 0.7, 0.8 ], [ 1, 0.1 ], [ 1, 0 ] ], rows: 2, sides: 10, lumps: { across: 3, height: 0.2 }, vary: 0.1 }, rise: [ 1.5, 1.5 ], radius: [ 0, 0 ], size: [ 1, 1 ], age: [ 0.3, 0.4 ], vary: 0.1 },
] };
const YULAN_BUD: Turned = { ...BUD, surface: 'fur', length: 0.034, radius: 0.0085, section: [ [ 0, 0.5 ], [ 0.12, 0.8 ], [ 0.4, 1 ], [ 0.75, 0.62 ], [ 1, 0 ] ], rows: 2, sides: 12, bend: { weight: - 1 } };
const YULAN_SIDE: Shoot = stalk( { length: 0.11, radius: [ 0.0034, 0.0028 ], surface: 'twig', sides: 6, steps: 6, bend: { arc: - 0.4, weight: - 2.4, wander: 0.12 }, joints: { every: 0.03, depth: 0.12 }, vary: 0.35, terminal: YULAN_FLOWER } );
const YULAN_TWIG: Shoot = {
	kind: 'shoot', length: 0.38, radius: [ 0.0058, 0.0032 ], surface: 'twig', tile: 0.06, sides: 7, steps: 10, joints: { every: 0.05, depth: 0.1 }, bend: { arc: - 0.2, weight: - 1.4, wander: 0.18, waves: 1.3 }, bare: 0.24, rank: 'spiral', count: 5, crowd: 1, outline: { widest: 0.4, base: 0.4, tip: 0.4, foot: 0.8, end: 0.7 }, angle: [ 1, 0.6 ],
	member: YULAN_SIDE, terminal: { kind: 'ring', count: [ 1, 1 ], member: YULAN_BUD, rise: [ 1.5, 1.3 ], radius: [ 0, 0 ], size: [ 1, 1 ], age: [ 0.3, 0.4 ], vary: 0.2 }, vary: 0.25, missing: 0.22, aged: - 0.05,
};
export const YULAN: PlantNumbers = {
	...OLD, name: 'yulan', height: 7.6, fork: 1.5, crook: { lean: 0.16, swing: 0.28, turns: 0.9 }, limbs: { count: 5, angle: [ 0.2, 0.95 ], bare: 0.7, every: [ 0.9, 0.55 ], side: 0.45, fork: 0.75, turn: 0.32, orders: 2, rise: 0.3 },
	crown: { radius: 2.9, depth: 5.2, lobes: 26, lobe: [ 0.17, 0.28 ], flat: 0.9, uneven: 0.5 }, light: 64, step: 0.1, keep: 0.42, waver: 0.46, rise: 0.12, twig: 0.0072, pipe: 2.02, relief: { across: 9, depth: 0.004, run: 0.3, broken: 0.4, fine: 0.011 },
	spray: { shoot: YULAN_TWIG, hue: 0.1, variants: 9, size: [ 0.8, 1.15 ], below: 0.0135, share: 0.6, per: 1, out: 0.5, sky: 1.4, age: [ 0.35, 0.55 ] }, dress: MOSSY( 420, 0.1, 0.2 ),
	surfaces: {
		petal: petal( [ [ 0.82, 0.82, 0.78 ], [ 0.83, 0.82, 0.78 ], [ 0.8, 0.72, 0.68 ], [ 0.7, 0.42, 0.46 ], [ 0.4, 0.24, 0.16 ], [ 0.16, 0.1, 0.06 ] ], [ 1, 0.96, 0.9 ], YULAN_OUTLINE, 2, { share: 0.4, shine: 0.4, gloss: 0.42 } ), cone: berry( [ [ 0.3, 0.36, 0.12 ], [ 0.32, 0.36, 0.12 ], [ 0.36, 0.34, 0.12 ], [ 0.36, 0.22, 0.12 ], [ 0.2, 0.1, 0.06 ], [ 0.08, 0.05, 0.03 ] ], [ 1, 0.9, 0.4 ], { gloss: 0.6, shine: 0.2 } ),
		fur: { ...TWIG, ages: [ [ 0.38, 0.38, 0.27 ], [ 0.34, 0.33, 0.24 ], [ 0.29, 0.27, 0.2 ], [ 0.22, 0.19, 0.14 ], [ 0.14, 0.11, 0.085 ], [ 0.07, 0.055, 0.045 ] ], gloss: 0.95, shine: 0.05, paint: { fibres: 30, long: 9, rough: 0.8, size: 128 }, relief: 0.0004 },
		twig: twigs( [ [ 0.15, 0.13, 0.075 ], [ 0.13, 0.1, 0.066 ], [ 0.11, 0.08, 0.058 ], [ 0.092, 0.07, 0.054 ], [ 0.07, 0.056, 0.045 ], [ 0.045, 0.036, 0.03 ] ], { gloss: 0.6, shine: 0.2 } ), bark: bark( [ [ 0.23, 0.215, 0.19 ], [ 0.21, 0.195, 0.17 ], [ 0.18, 0.165, 0.145 ], [ 0.13, 0.12, 0.105 ], [ 0.075, 0.068, 0.06 ], [ 0.034, 0.03, 0.027 ] ], { fibres: 6, long: 0.4, rough: 0.4, cracks: 0.15, fissures: 2, pits: 1, plates: undefined }, 0.0022, { weather: { damp: 0.5, algae: 0.4, lichen: 0.65 } } ), ...MOSSES,
	},
};

// ---- the greeting pine (Pinus hwangshanensis) that leans out from a crag: 7 m, a stem in one great bend and half another, its long limbs level, their needles in a few flat clouds with sky between them
export const GREETING_PINE: PlantNumbers = {
	...PINE, name: 'greeting-pine', height: 7.2, fork: 3.8, crook: { lean: 0.7, swing: 0.95, turns: 0.52 },
	limbs: { count: 5, angle: [ 1.05, 1.62 ], bare: 0.6, every: [ 0.85, 0.6 ], side: 0.5, fork: 0.7, turn: 0.38, orders: 1, rise: 0.02 }, crown: { radius: 4.8, depth: 4, lobes: 9, lobe: [ 0.2, 0.32 ], flat: 0.16, uneven: 0.5 }, light: 150, step: 0.1, keep: 0.36, waver: 0.62, twig: 0.0085, pipe: 2, shade: 60,
	flare: { by: 1.1, over: 1.5, roots: 4 }, relief: { across: 9, depth: 0.026, run: 0.2, broken: 1.1, fine: 0.009 }, spray: { ...PINE.spray, size: [ 0.55, 0.95 ], below: 0.017 },
	roots: [ { count: [ 5, 7 ], from: [ 0.08, 0.5 ], out: [ 0.5, 1.1 ], run: [ 0.8, 2.4 ], radius: [ 0.085, 0.014 ], swing: 0.9, over: 0.6, forks: 1.3, part: 0.6, tall: 1.3, surface: 'bark', age: [ 0.5, 0.8 ], sides: 18, fine: 40, tile: 0.35, knots: 0.4 } ],
};

// ---- the maple (Acer palmatum) in the first frosts: 5 m, layers of hands of seven fingers, red on the sunny side and still purple under it
const MAPLE_OUTLINE = { widest: 0.42, base: 0.42, tip: 1.1, foot: 0.24 };
const MAPLE_FINGER: Blade = { kind: 'blade', surface: 'leaf', length: 0.046, width: 0.0165, outline: MAPLE_OUTLINE, rows: 14, columns: 4, margin: { kind: 'teeth', count: 7, depth: 0.16, uneven: 0.6, keen: 1.6, from: 0.3 }, bend: { arc: 0.35, weight: 0.3, wander: 0.08 }, fold: 0.3, cup: - 0.15, ages: { tip: 0.1 }, tiles: 4, vary: 0.12 };
const MAPLE_LEAF = hand( MAPLE_FINGER, 0.042, 3, { surface: 'twig', radius: [ 0.0007, 0.0005 ], sides: 3, steps: 5, bend: { arc: 0.5, weight: 1, wander: 0.1 } } );
const MAPLE_SIDE: Shoot = { kind: 'shoot', length: 0.17, radius: [ 0.0017, 0.0009 ], surface: 'twig', sides: 4, steps: 7, bend: { wander: 0.2, weight: 0.2 }, bare: 0.2, rank: 'pairs', count: 4, crowd: 1, outline: { widest: 0.4, base: 0.3, tip: 0.4, foot: 0.85, end: 0.75 }, angle: [ 1.1, 0.6 ], light: 0.75, member: MAPLE_LEAF, terminal: true, vary: 0.24, aged: 0.08 };
const MAPLE_SPRAY: Shoot = { ...MAPLE_SIDE, length: 0.4, radius: [ 0.0038, 0.0016 ], steps: 10, bare: 0.2, count: 5, member: MAPLE_SIDE, terminal: true, bend: { wander: 0.22, waves: 1.4, weight: 0.1 } };
const MAPLE_BARK = bark( [ [ 0.17, 0.155, 0.125 ], [ 0.155, 0.137, 0.112 ], [ 0.13, 0.112, 0.092 ], [ 0.095, 0.08, 0.066 ], [ 0.055, 0.046, 0.039 ], [ 0.026, 0.021, 0.018 ] ], { fibres: 18, long: 4, rough: 0.5, cracks: 0.5, fissures: 5, pits: 0.4, plates: undefined }, 0.0035, { weather: { damp: 0.55, algae: 0.5, lichen: 0.45 } } );
export const RED_MAPLE: PlantNumbers & Branched = {
	...OLD, name: 'red-maple', height: 6, fork: 1.7, crook: { lean: 0.4, swing: 0.6, turns: 0.45 }, limbs: { count: 5, angle: [ 0.75, 1.45 ], bare: 0.7, every: [ 0.8, 0.5 ], side: 0.5, fork: 0.85, turn: 0.42, orders: 2, rise: 0.08 },
	crown: { radius: 3.9, depth: 3.9, lobes: 13, lobe: [ 0.24, 0.38 ], flat: 0.24, uneven: 0.6 }, light: 170, step: 0.085, keep: 0.4, waver: 0.5, twig: 0.0052, pipe: 1.96, relief: { across: 15, depth: 0.007, run: 0.5, broken: 0.5, fine: 0.0085 },
	spray: { shoot: MAPLE_SPRAY, hue: 0.6, variants: 9, size: [ 0.75, 1.15 ], below: 0.011, share: 0.9, per: 1, out: 0.6, sky: 1.3, age: [ 0.24, 0.66 ] }, dress: MOSSY( 700, 0.09, 0.4 ),
	surfaces: {
		leaf: leaves( [ [ 0.2, 0.035, 0.05 ], [ 0.3, 0.03, 0.035 ], [ 0.46, 0.034, 0.022 ], [ 0.55, 0.085, 0.022 ], [ 0.42, 0.13, 0.04 ], [ 0.17, 0.075, 0.035 ] ], MAPLE_OUTLINE, 2.8, { pairs: 6 }, { through: [ 1.5, 1, 0.5 ], share: 0.6, vein: [ 1.1, 0.9, 0.9 ] } ), twig: twigs( [ [ 0.2, 0.06, 0.05 ], [ 0.16, 0.05, 0.042 ], [ 0.11, 0.05, 0.04 ], [ 0.085, 0.055, 0.042 ], [ 0.065, 0.048, 0.038 ], [ 0.045, 0.034, 0.028 ] ], { gloss: 0.5, shine: 0.25 } ), bark: MAPLE_BARK, ...MOSSES,
	},
};
/** the same in the week when it is all fire: gold at the heart, orange out to the tips */
export const FLAME_MAPLE: PlantNumbers = { ...RED_MAPLE, name: 'flame-maple', surfaces: { ...RED_MAPLE.surfaces, leaf: leaves( [ [ 0.42, 0.42, 0.05 ], [ 0.6, 0.42, 0.04 ], [ 0.66, 0.26, 0.026 ], [ 0.58, 0.12, 0.022 ], [ 0.42, 0.12, 0.04 ], [ 0.17, 0.075, 0.035 ] ], MAPLE_OUTLINE, 2.8, { pairs: 6 }, { through: [ 1.4, 1.1, 0.5 ], share: 0.6, vein: [ 1.1, 1, 0.9 ] } ) } };

// ---- the ginkgo (Ginkgo biloba) of a temple yard in November: 15 m, a straight grey corky stem, long limbs set with spurs, on each spur five gold fans
const FAN_OUTLINE = { widest: 0.84, base: 0.92, tip: 0.26, foot: 0.05 };
const FAN: Blade = { kind: 'blade', surface: 'leaf', length: 0.052, width: 0.078, outline: FAN_OUTLINE, rows: 8, columns: 8, margin: { kind: 'round', count: 7, depth: 0.07, uneven: 0.6, from: 0.5 }, bend: { arc: 0.4, weight: 0.5, wander: 0.1, twist: 0.3 }, fold: 0.18, cup: - 0.2, wave: { count: 2.4, height: 0.1 }, stalk: { length: 0.046, radius: 0.0007, surface: 'leafstalk' }, ages: { tip: 0.04 }, tiles: 2, vary: 0.22 };
const FANS: Shoot = stalk( { length: 0.018, radius: [ 0.0034, 0.0036 ], surface: 'twig', sides: 5, steps: 3, joints: { every: 0.004, depth: 0.16 }, bend: { weight: - 0.6 }, vary: 0.4, terminal: { kind: 'ring', count: [ 4, 7 ], member: FAN, rise: [ 1.1, 0 ], radius: [ 0.0012, 0.0024 ], size: [ 0.75, 1.1 ], age: [ 0.3, 0.55 ], vary: 0.24 } } );
const GINKGO_TWIG: Shoot = { kind: 'shoot', length: 0.55, radius: [ 0.0055, 0.0024 ], surface: 'twig', sides: 5, steps: 9, bend: { wander: 0.14, waves: 1.2, weight: 0.2 }, bare: 0.08, rank: 'spiral', count: 13, crowd: 1, outline: { widest: 0.5, base: 0.2, tip: 0.3, foot: 0.95, end: 0.75 }, angle: [ 1.3, 0.9 ], light: 0.4, member: FANS, terminal: FANS, vary: 0.24 };
export const GOLD_GINKGO: PlantNumbers = {
	...CANOPY_TREE, name: 'gold-ginkgo', height: 15, fork: 4.6, stems: 1, crook: { lean: 0.05, swing: 0.08, turns: 0.8 }, limbs: { count: 9, angle: [ 0.12, 1.15 ], bare: 1.4, every: [ 1.7, 1.1 ], side: 0.4, fork: 0.75, turn: 0.26, orders: 2, rise: 0.1 },
	crown: { radius: 5, depth: 10.4, lobes: 44, lobe: [ 0.16, 0.27 ], flat: 0.95, uneven: 0.8 }, light: 150, step: 0.16, keep: 0.44, waver: 0.4, rise: 0.05, twig: 0.0098, pipe: 2.02, age: [ 0.72, 0.42 ], flare: { by: 0.8, over: 0.5, roots: 6 }, relief: { across: 10, depth: 0.02, run: 0.5, broken: 0.9, fine: 0.012 },
	spray: { shoot: GINKGO_TWIG, hue: 0.4, variants: 9, size: [ 0.75, 1.25 ], below: 0.024, share: 1, per: 1, out: 0.6, sky: 0.9, age: [ 0.36, 0.6 ] }, shade: 40, dress: MOSSY( 380, 0.2, 0.25 ),
	surfaces: {
		leaf: leaves( [ [ 0.42, 0.46, 0.05 ], [ 0.62, 0.5, 0.035 ], [ 0.68, 0.44, 0.02 ], [ 0.62, 0.34, 0.022 ], [ 0.42, 0.22, 0.04 ], [ 0.19, 0.11, 0.04 ] ], FAN_OUTLINE, 0.67, { veins: 'fan', pairs: 16, tiles: 2 }, { through: [ 1.15, 1.05, 0.5 ], share: 0.62, gloss: 0.6, shine: 0.12, vein: [ 1.05, 1.05, 1 ] } ),
		leafstalk: stem( [ [ 0.42, 0.46, 0.07 ], [ 0.52, 0.42, 0.06 ], [ 0.55, 0.36, 0.05 ], [ 0.45, 0.24, 0.05 ], [ 0.25, 0.13, 0.045 ], [ 0.1, 0.06, 0.03 ] ] ), twig: twigs( [ [ 0.2, 0.17, 0.12 ], [ 0.19, 0.155, 0.11 ], [ 0.17, 0.135, 0.1 ], [ 0.13, 0.1, 0.078 ], [ 0.08, 0.064, 0.05 ], [ 0.045, 0.036, 0.03 ] ] ),
		bark: bark( [ [ 0.2, 0.172, 0.14 ], [ 0.18, 0.152, 0.122 ], [ 0.15, 0.125, 0.1 ], [ 0.11, 0.09, 0.072 ], [ 0.062, 0.05, 0.041 ], [ 0.028, 0.022, 0.019 ] ], { fibres: 16, long: 3, rough: 0.7, cracks: 0.9, fissures: 9, pits: 0.4, plates: { across: 5, peel: 0.1 } }, 0.012, { weather: { damp: 0.4, algae: 0.3, lichen: 0.4 } } ), ...MOSSES,
	},
};

// ---- the weeping willow (Salix babylonica) by the water: 9 m, a thick short stem that leans, and from every limb twigs of two metres that hang straight down and move with any air
const WILLOW_OUTLINE = { widest: 0.34, base: 0.55, tip: 1.05, foot: 0.05 };
const WILLOW_LEAF: Blade = { kind: 'blade', surface: 'leaf', length: 0.092, width: 0.0125, outline: WILLOW_OUTLINE, rows: 6, columns: 2, bend: { arc: 0.4, weight: 0.5, wander: 0.08, twist: 0.5 }, fold: 0.3, ages: { tip: 0.05 }, tiles: 4, vary: 0.24 };
const WITHY: Shoot = { kind: 'shoot', length: 1.25, radius: [ 0.0022, 0.0008 ], surface: 'withy', sides: 4, steps: 26, bend: { weight: 6, limp: - 0.6, wander: 0.1, waves: 2 }, bare: 0.06, rank: 'spiral', count: 42, crowd: 1, outline: { widest: 0.4, base: 0.2, tip: 0.6, foot: 0.8, end: 0.35 }, angle: [ 0.85, 0.5 ], member: WILLOW_LEAF, terminal: true, vary: 0.24, aged: - 0.18 };
const WILLOW_SPRAY: Shoot = { kind: 'shoot', length: 0.65, radius: [ 0.0056, 0.0026 ], surface: 'withy', sides: 5, steps: 16, bend: { arc: 0.4, weight: 3, limp: - 0.3, wander: 0.14 }, bare: 0.1, rank: 'spiral', count: 7, crowd: 0.9, outline: { widest: 0.5, base: 0.2, tip: 0.3, foot: 0.85, end: 0.85 }, angle: [ 0.7, 0.4 ], member: WITHY, terminal: WITHY, vary: 0.3, aged: - 0.05 };
export const WEEPING_WILLOW: PlantNumbers = {
	...CANOPY_TREE, name: 'weeping-willow', height: 9.6, fork: 3.1, stems: 1, crook: { lean: 0.42, swing: 0.45, turns: 0.5 }, limbs: { count: 5, angle: [ 0.3, 1 ], bare: 1.1, every: [ 1.2, 0.8 ], side: 0.42, fork: 0.75, turn: 0.32, orders: 2, rise: 0.12 },
	crown: { radius: 4.4, depth: 4.6, lobes: 15, lobe: [ 0.22, 0.36 ], flat: 0.5, uneven: 0.9 }, light: 80, step: 0.14, keep: 0.42, waver: 0.46, rise: 0.05, twig: 0.0135, pipe: 2.02, age: [ 0.75, 0.42 ], flare: { by: 1, over: 1.4, roots: 6 }, relief: { across: 9, depth: 0.03, run: 0.42, broken: 1, fine: 0.011 },
	spray: { shoot: WILLOW_SPRAY, variants: 9, size: [ 0.75, 1.3 ], below: 0.026, share: 0.6, per: 1, out: 0.7, sky: 0.9, age: [ 0.3, 0.52 ] }, shade: 60, dress: MOSSY( 420, 0.18, 0.4 ),
	surfaces: {
		leaf: leaves( [ [ 0.22, 0.3, 0.055 ], [ 0.12, 0.195, 0.04 ], [ 0.062, 0.122, 0.03 ], [ 0.18, 0.17, 0.036 ], [ 0.36, 0.22, 0.05 ], [ 0.16, 0.1, 0.045 ] ], WILLOW_OUTLINE, 7.4, { pairs: 14 }, { share: 0.55, pale: 1.35 } ), withy: twigs( [ [ 0.26, 0.28, 0.06 ], [ 0.23, 0.22, 0.055 ], [ 0.18, 0.15, 0.05 ], [ 0.13, 0.1, 0.045 ], [ 0.08, 0.06, 0.035 ], [ 0.045, 0.035, 0.025 ] ], { gloss: 0.45, shine: 0.3 } ), twig: TWIG,
		bark: bark( [ [ 0.15, 0.125, 0.09 ], [ 0.135, 0.11, 0.08 ], [ 0.11, 0.09, 0.066 ], [ 0.08, 0.064, 0.048 ], [ 0.046, 0.037, 0.029 ], [ 0.02, 0.016, 0.014 ] ], { fibres: 14, long: 3, rough: 0.7, cracks: 1, fissures: 11, pits: 0.4, plates: { across: 4, peel: 0.3 } }, 0.014, { weather: { damp: 0.6, algae: 0.55, lichen: 0.35 } } ), ...MOSSES,
	},
};

// ---- the wrung cypress (Platycladus, Juniperus chinensis) of a thousand years: 9 m high on a stem a metre through, its grain wound round it like a rope, half its limbs dead and white, and dark flames of leaves on the living half
const SCALES_OUTLINE = { widest: 0.4, base: 0.4, tip: 0.75, foot: 0.12 };
const SCALES: Blade = { kind: 'blade', surface: 'leaf', length: 0.04, width: 0.0135, outline: SCALES_OUTLINE, rows: 28, columns: 2, margin: { kind: 'teeth', count: 9, depth: 0.86, uneven: 0.4, keen: 1.1, from: 0.05 }, bend: { arc: - 0.3, wander: 0.14 }, fold: 0.12, tiles: 4, vary: 0.24 };
const SCALY: Shoot = { kind: 'shoot', length: 0.13, radius: [ 0.0021, 0.0008 ], surface: 'twig', sides: 4, steps: 7, bend: { arc: - 0.4, weight: - 0.6, wander: 0.2 }, bare: 0.08, rank: 'spiral', count: 30, crowd: 1.1, outline: { widest: 0.4, base: 0.3, tip: 0.5, foot: 0.8, end: 0.6 }, angle: [ 0.85, 0.35 ], member: SCALES, terminal: true, vary: 0.24, aged: - 0.12 };
const CYPRESS_SPRAY: Shoot = { ...SCALY, length: 0.4, radius: [ 0.0072, 0.0024 ], steps: 10, bare: 0.1, count: 13, angle: [ 0.9, 0.4 ], member: SCALY, terminal: true, bend: { arc: - 0.3, weight: - 1.2, wander: 0.24, waves: 1.4 }, aged: - 0.05 };
const DEAD_LIMB: Shoot = {
	kind: 'shoot', length: 1.15, radius: [ 0.038, 0.004 ], surface: 'silver', tile: 0.2, sides: 11, steps: 26, groove: undefined, joints: { every: 0.17, depth: 0.08 }, bend: { arc: - 0.3, weight: - 0.5, wander: 0.8, waves: 2.2 }, bare: 0.34, rank: 'spiral', count: 6, crowd: 1.1, outline: { widest: 0.5, base: 0.3, tip: 0.4, foot: 0.7, end: 0.4 }, angle: [ 1, 0.7 ], vary: 0.4, missing: 0.2, woody: 0.3,
	member: { kind: 'shoot', length: 0.42, radius: [ 0.011, 0.0014 ], surface: 'silver', tile: 0.1, sides: 6, steps: 14, bend: { arc: - 0.3, wander: 0.8, waves: 2 }, bare: 0.4, rank: 'spiral', count: 4, crowd: 1.1, outline: { widest: 0.5, base: 0.3, tip: 0.4, foot: 0.7, end: 0.4 }, angle: [ 1, 0.7 ], vary: 0.4, missing: 0.3, member: stalk( { length: 0.14, radius: [ 0.0034, 0.0006 ], surface: 'silver', sides: 4, steps: 8, bend: { wander: 0.7, waves: 1.8 }, vary: 0.4 } ) },
};
const SILVER: Rind = { ...BARK, ages: [ [ 0.36, 0.33, 0.29 ], [ 0.31, 0.28, 0.245 ], [ 0.25, 0.222, 0.19 ], [ 0.18, 0.156, 0.132 ], [ 0.1, 0.086, 0.072 ], [ 0.042, 0.036, 0.03 ] ], gloss: 0.85, relief: 0.003, weather: { damp: 0.3, algae: 0.12, lichen: 0.35 }, paint: { fibres: 44, long: 12, rough: 0.8, cracks: 0.7, fissures: 3, pits: 0.2, plates: undefined, size: 1024 } };
export const WRUNG_CYPRESS: PlantNumbers = {
	...CANOPY_TREE, name: 'wrung-cypress', height: 10.8, fork: 4.4, stems: 1, crook: { lean: 0.34, swing: 0.8, turns: 0.6 }, limbs: { count: 5, angle: [ 0.25, 1.35 ], bare: 0.8, every: [ 1, 0.7 ], side: 0.4, fork: 0.95, turn: 0.6, orders: 2, rise: 0.22 },
	crown: { radius: 3.8, depth: 6.4, lobes: 11, lobe: [ 0.24, 0.38 ], flat: 0.55, uneven: 0.95 }, light: 190, step: 0.12, keep: 0.3, waver: 0.66, rise: 0.12, twig: 0.0118, pipe: 1.86, age: [ 0.62, 0.42 ], flare: { by: 1.2, over: 1.8, roots: 6 }, relief: { across: 4.2, depth: 0.1, run: 2.4, broken: 0.35, fine: 0.0125, wrung: 1.7 },
	spray: { shoot: CYPRESS_SPRAY, variants: 9, size: [ 0.75, 1.25 ], below: 0.02, share: 0.8, per: 1, out: 0.5, sky: 1.6, age: [ 0.34, 0.58 ] }, shade: 34, dress: [ { member: DEAD_LIMB, repeat: 5, per: 0.8, girth: 0.3, from: 0.3, slant: [ 0, 0.9 ], size: [ 0.5, 1.35 ], age: [ 0.3, 0.6 ] }, ...MOSSY( 260, 0.3, 0.16 ) ],
	surfaces: {
		leaf: leaves( [ [ 0.13, 0.19, 0.055 ], [ 0.055, 0.098, 0.034 ], [ 0.026, 0.052, 0.022 ], [ 0.08, 0.075, 0.026 ], [ 0.15, 0.085, 0.036 ], [ 0.08, 0.05, 0.03 ] ], SCALES_OUTLINE, 3.5, { veins: 'parallel', pairs: 6, quilt: 1 }, { share: 0.2, gloss: 0.6 } ), silver: SILVER, twig: twigs( [ [ 0.1, 0.1, 0.045 ], [ 0.11, 0.075, 0.045 ], [ 0.1, 0.06, 0.04 ], [ 0.08, 0.05, 0.036 ], [ 0.06, 0.042, 0.032 ], [ 0.04, 0.03, 0.024 ] ] ),
		bark: bark( [ [ 0.31, 0.25, 0.19 ], [ 0.27, 0.205, 0.15 ], [ 0.215, 0.15, 0.108 ], [ 0.15, 0.1, 0.073 ], [ 0.08, 0.055, 0.042 ], [ 0.032, 0.024, 0.019 ] ], { fibres: 38, long: 14, rough: 0.8, cracks: 0.9, fissures: 4, pits: 0.1, plates: undefined }, 0.006, { weather: { damp: 0.35, algae: 0.2, lichen: 0.35 } } ), ...MOSSES,
	},
};

// ---- the spruce (Picea) of the high valleys: 17 m, a mast that goes to its very tip, short limbs all the way down it that hang and turn up, blue-green
const SPRUCE_NEEDLE: Blade = { kind: 'blade', surface: 'needle', length: 0.024, width: 0.0027, outline: { widest: 0.4, base: 0.2, tip: 0.35, foot: 0.7 }, rows: 1, columns: 2, bend: { arc: - 0.2 }, fold: 0.4, vary: 0.18 };
const SPRUCE_TWIG: Shoot = { kind: 'shoot', length: 0.17, radius: [ 0.0022, 0.0013 ], surface: 'twig', sides: 4, steps: 5, bend: { arc: - 0.1, weight: 0.5, limp: - 0.2, wander: 0.14 }, bare: 0.04, rank: 'spiral', count: 120, crowd: 1, outline: { widest: 0.5, base: 0.2, tip: 0.3, foot: 0.9, end: 0.75 }, angle: [ 1.05, 0.6 ], light: 0.4, member: SPRUCE_NEEDLE, vary: 0.2, aged: - 0.2 };
const SPRUCE_SPRAY: Shoot = { kind: 'shoot', length: 0.52, radius: [ 0.0072, 0.0026 ], surface: 'twig', sides: 5, steps: 9, bend: { arc: 0.2, weight: 0.8, limp: - 0.4, wander: 0.12 }, bare: 0.06, rank: 'pairs', count: 10, crowd: 1, outline: { widest: 0.3, base: 0.3, tip: 0.7, foot: 0.8, end: 0.5 }, angle: [ 1.05, 0.7 ], member: SPRUCE_TWIG, terminal: SPRUCE_TWIG, vary: 0.24, aged: - 0.06 };
export const SPRUCE: PlantNumbers = {
	...PINE, name: 'spruce', height: 17, fork: 15.4, stems: 1, crook: { lean: 0.02, swing: 0.03, turns: 1 }, limbs: undefined, clear: 1.7,
	crown: { radius: 3.6, depth: 21, lobes: 110, lobe: [ 0.2, 0.36 ], flat: 0.3, uneven: 0.5 }, light: 70, step: 0.17, keep: 0.5, waver: 0.36, rise: - 0.03, twig: 0.0098, pipe: 2.12, flare: { by: 0.7, over: 0.5, roots: 6 }, relief: { across: 9, depth: 0.012, run: 0.16, broken: 1, fine: 0.013 }, dress: MOSSY( 300, 0.2, 0.3 ),
	spray: { shoot: SPRUCE_SPRAY, variants: 8, size: [ 0.85, 1.35 ], below: 0.026, share: 1, per: 2, out: 0.25, sky: 1.3, age: [ 0.3, 0.55 ] }, shade: 140,
	surfaces: { ...PINE.surfaces, needle: { ...PINE.surfaces.needle as Sheet, ages: [ [ 0.13, 0.2, 0.07 ], [ 0.05, 0.095, 0.05 ], [ 0.022, 0.05, 0.034 ], [ 0.07, 0.07, 0.03 ], [ 0.17, 0.09, 0.04 ], [ 0.1, 0.055, 0.032 ] ] } },
};

// ---- the paulownia (Paulownia tomentosa) in April: 10 m, stout limbs, and at every end a candlestick of violet bells as long as a finger, over the first leaves, hearts as large as a plate
const HEART_OUTLINE = { widest: 0.28, base: 0.42, tip: 0.85, foot: 0.5 };
const PAULOWNIA_LEAF: Blade = { kind: 'blade', surface: 'leaf', length: 0.19, width: 0.165, outline: HEART_OUTLINE, rows: 12, columns: 10, ear: 0.2, bend: { arc: 0.5, weight: 0.6, wander: 0.06 }, fold: 0.14, cup: - 0.3, wave: { count: 2.4, height: 0.07 }, pucker: { count: 5, height: 0.04, climb: 1 }, stalk: { length: 0.1, radius: 0.0028, surface: 'twig' }, tiles: 2, vary: 0.26 };
const BELL: Turned = {
	kind: 'turned', surface: 'bell', inside: 'throat', rim: 6, length: 0.056, radius: 0.0125, section: [ [ 0, 0.34 ], [ 0.12, 0.42 ], [ 0.35, 0.72 ], [ 0.7, 1 ], [ 0.88, 1.3 ], [ 1, 1.9 ], [ 0.98, 1.72 ], [ 0.84, 1.1 ], [ 0.6, 0.82 ], [ 0.3, 0 ] ], rows: 3, sides: 25, bend: { arc: 0.5 }, lobes: { count: 5, depth: 0.32 }, wave: { count: 5, height: 0.05 }, vary: 0.14,
};
const BELLS: Shoot = stalk( { length: 0.016, radius: [ 0.0016, 0.0024 ], surface: 'felt', sides: 4, steps: 4, bend: { weight: 0.8, limp: - 0.3 }, vary: 0.24, terminal: { kind: 'cluster', rings: [ { kind: 'ring', count: [ 1, 1 ], member: BELL, rise: [ 1.5, 1.5 ], radius: [ 0, 0 ], size: [ 1, 1 ], age: [ 0.3, 0.4 ], vary: 0.12 }, { kind: 'ring', count: [ 5, 5 ], even: true, member: { ...SEPAL, surface: 'felt', length: 0.014, width: 0.0085 }, rise: [ 1.1, 1 ], radius: [ 0.002, 0.002 ], size: [ 1, 1 ], age: [ 0.3, 0.4 ], vary: 0.1 } ] } } );
const CANDLESTICK: Shoot = { kind: 'shoot', length: 0.36, radius: [ 0.0052, 0.0022 ], surface: 'felt', sides: 6, steps: 10, bend: { weight: - 1.6, wander: 0.1 }, bare: 0.16, rank: 'crossed', count: 17, crowd: 1.2, outline: { widest: 0.2, base: 0.4, tip: 0.8, foot: 0.95, end: 0.4 }, angle: [ 1.25, 0.6 ], member: BELLS, terminal: { kind: 'ring', count: [ 3, 5 ], member: { ...BUD, surface: 'felt' }, rise: [ 1.4, 0.6 ], radius: [ 0.001, 0.003 ], size: [ 1, 0.8 ], age: [ 0.3, 0.4 ], vary: 0.2 }, vary: 0.18, aged: - 0.12 };
const PAULOWNIA_SPRAY: Shoot = { kind: 'shoot', length: 0.34, radius: [ 0.0105, 0.0075 ], surface: 'twig', tile: 0.08, sides: 7, steps: 8, bend: { arc: - 0.3, weight: - 0.8, wander: 0.2 }, bare: 0.4, rank: 'crossed', count: 4, crowd: 1, outline: { widest: 0.5, base: 0.3, tip: 0.4, foot: 0.8, end: 0.9 }, angle: [ 1.15, 0.8 ], light: 0.5, member: PAULOWNIA_LEAF, terminal: { kind: 'ring', count: [ 1, 2 ], member: CANDLESTICK, rise: [ 1.5, 1 ], radius: [ 0, 0.004 ], size: [ 1.05, 0.8 ], age: [ 0.4, 0.44 ], vary: 0.2 }, vary: 0.24, missing: 0.1, aged: - 0.12 };
export const PAULOWNIA: PlantNumbers = {
	...CANOPY_TREE, name: 'paulownia', height: 10.5, fork: 2.9, stems: 1, crook: { lean: 0.12, swing: 0.2, turns: 0.8 }, limbs: { count: 5, angle: [ 0.3, 1.1 ], bare: 1.2, every: [ 1.3, 0.8 ], side: 0.42, fork: 0.8, turn: 0.35, orders: 2, rise: 0.14 },
	crown: { radius: 4.6, depth: 6.4, lobes: 32, lobe: [ 0.17, 0.27 ], flat: 0.7, uneven: 0.7 }, light: 50, step: 0.16, keep: 0.42, waver: 0.46, rise: 0.08, twig: 0.0165, pipe: 2.1, relief: { across: 9, depth: 0.008, run: 0.4, broken: 0.6, fine: 0.012 }, age: [ 0.7, 0.42 ],
	spray: { shoot: PAULOWNIA_SPRAY, hue: 0.25, variants: 9, size: [ 0.85, 1.15 ], below: 0.03, share: 0.45, per: 1, out: 0.5, sky: 1.3, age: [ 0.3, 0.5 ] }, shade: 34, dress: MOSSY( 360, 0.18, 0.25 ),
	surfaces: {
		leaf: leaves( [ [ 0.24, 0.32, 0.08 ], [ 0.13, 0.215, 0.05 ], [ 0.07, 0.13, 0.032 ], [ 0.17, 0.16, 0.04 ], [ 0.24, 0.13, 0.045 ], [ 0.11, 0.065, 0.034 ] ], HEART_OUTLINE, 1.15, { pairs: 6, climb: 0.9, size: 512, tiles: 2 }, { gloss: 0.72, shine: 0.1, pale: 1.4 } ),
		bell: { ...berry( [ [ 0.42, 0.24, 0.5 ], [ 0.46, 0.3, 0.56 ], [ 0.42, 0.25, 0.53 ], [ 0.34, 0.2, 0.38 ], [ 0.22, 0.14, 0.13 ], [ 0.1, 0.07, 0.05 ] ], [ 0.9, 0.6, 1 ] ), gloss: 0.6, shine: 0.18, paint: { fibres: 18, long: 6, rough: 0.3, size: 256 }, flesh: { share: 0.65, deep: 0.004, tint: [ 0.9, 0.6, 1 ] } }, throat: { ...berry( [ [ 0.66, 0.58, 0.42 ], [ 0.68, 0.58, 0.44 ], [ 0.62, 0.5, 0.42 ], [ 0.45, 0.32, 0.26 ], [ 0.24, 0.16, 0.12 ], [ 0.1, 0.07, 0.05 ] ], [ 1, 0.8, 0.8 ] ), gloss: 0.6, shine: 0.15 },
		felt: twigs( [ [ 0.3, 0.26, 0.13 ], [ 0.28, 0.22, 0.115 ], [ 0.24, 0.17, 0.095 ], [ 0.18, 0.12, 0.072 ], [ 0.11, 0.075, 0.048 ], [ 0.05, 0.037, 0.027 ] ] ), twig: twigs( [ [ 0.19, 0.17, 0.09 ], [ 0.17, 0.14, 0.085 ], [ 0.145, 0.115, 0.075 ], [ 0.11, 0.087, 0.06 ], [ 0.075, 0.06, 0.044 ], [ 0.042, 0.034, 0.027 ] ] ),
		bark: bark( [ [ 0.21, 0.185, 0.155 ], [ 0.19, 0.165, 0.137 ], [ 0.155, 0.132, 0.11 ], [ 0.112, 0.094, 0.079 ], [ 0.063, 0.053, 0.045 ], [ 0.028, 0.024, 0.02 ] ], { fibres: 14, long: 3, rough: 0.5, cracks: 0.6, fissures: 5, pits: 0.7, plates: undefined }, 0.005, { weather: { damp: 0.5, algae: 0.35, lichen: 0.5 } } ), ...MOSSES,
	},
};

// ---- the osmanthus (Osmanthus fragrans) that is said to stand in the moon: 5 m, round and close, dark leather leaves, and where each leaf comes off its twig a knot of gold crumbs
const OLIVE_OUTLINE = { widest: 0.48, base: 0.62, tip: 0.9, foot: 0.04 };
const OSMANTHUS_LEAF: Blade = { kind: 'blade', surface: 'leaf', length: 0.1, width: 0.033, outline: OLIVE_OUTLINE, rows: 8, columns: 4, bend: { arc: 0.35, weight: 0.2, wander: 0.05, twist: 0.2 }, fold: 0.4, cup: - 0.2, wave: { count: 2, height: 0.05 }, stalk: { length: 0.01, radius: 0.001, surface: 'twig' }, tiles: 4, vary: 0.22 };
const CRUMB: Shoot = stalk( { length: 0.009, radius: [ 0.0004, 0.0004 ], surface: 'crumb', sides: 3, steps: 2, bend: { arc: 0.4 }, vary: 0.3, terminal: { kind: 'ring', count: [ 4, 4 ], even: true, member: { kind: 'blade', surface: 'crumb', length: 0.0046, width: 0.0032, outline: { widest: 0.6, base: 0.6, tip: 0.35, foot: 0.4 }, rows: 2, columns: 2, bend: { arc: 0.3 }, cup: 0.5, vary: 0.12 }, rise: [ 0.7, 0.4 ], radius: [ 0.0003, 0.0003 ], size: [ 1, 0.95 ], age: [ 0.2, 0.4 ], vary: 0.12 } } );
const OSMANTHUS_JOINT = bunch( [ { kind: 'ring', count: [ 1, 1 ], member: OSMANTHUS_LEAF, rise: [ 1.4, 1.2 ], radius: [ 0.0006, 0.0006 ], size: [ 1.05, 0.85 ], age: [ 0.35, 0.5 ], vary: 0.2 }, { kind: 'ring', count: [ 0, 13 ], member: CRUMB, rise: [ 1.4, - 0.6 ], radius: [ 0.0008, 0.002 ], size: [ 1.08, 0.8 ], age: [ 0.3, 0.45 ], vary: 0.2 } ], 'twig' );
const OSMANTHUS_SIDE: Shoot = { kind: 'shoot', length: 0.16, radius: [ 0.0024, 0.0014 ], surface: 'twig', sides: 5, steps: 6, bend: { wander: 0.2, weight: - 0.3 }, bare: 0.16, rank: 'crossed', count: 8, crowd: 1.1, outline: { widest: 0.4, base: 0.4, tip: 0.4, foot: 0.8, end: 0.6 }, angle: [ 1.15, 0.55 ], light: 0.5, member: OSMANTHUS_JOINT, terminal: OSMANTHUS_LEAF, vary: 0.24, aged: - 0.16 };
export const OSMANTHUS: PlantNumbers = {
	...OLD, name: 'osmanthus', height: 5, fork: 0.9, crook: { lean: 0.18, swing: 0.3, turns: 0.9 }, limbs: { count: 5, angle: [ 0.25, 1.1 ], bare: 0.6, every: [ 0.7, 0.45 ], side: 0.45, fork: 0.8, turn: 0.36, orders: 2, rise: 0.14 },
	crown: { radius: 2.5, depth: 4, lobes: 40, lobe: [ 0.18, 0.28 ], flat: 0.8, uneven: 0.4 }, light: 110, step: 0.08, keep: 0.4, waver: 0.5, twig: 0.0052, pipe: 1.98, relief: { across: 14, depth: 0.004, run: 0.2, broken: 0.6, fine: 0.0085 },
	spray: { shoot: { ...OSMANTHUS_SIDE, length: 0.36, radius: [ 0.0044, 0.0022 ], steps: 9, count: 7, bare: 0.2, member: OSMANTHUS_SIDE, terminal: true, aged: - 0.05 }, variants: 9, size: [ 0.75, 1.15 ], below: 0.0125, share: 1, per: 1, out: 0.7, sky: 1, age: [ 0.36, 0.56 ] }, dress: MOSSY( 500, 0.09, 0.24 ),
	surfaces: {
		leaf: leaves( [ [ 0.26, 0.22, 0.05 ], [ 0.085, 0.13, 0.028 ], [ 0.03, 0.064, 0.02 ], [ 0.12, 0.11, 0.026 ], [ 0.21, 0.11, 0.04 ], [ 0.1, 0.06, 0.033 ] ], OLIVE_OUTLINE, 3, { pairs: 9, climb: 0.9 }, { gloss: 0.32, shine: 0.55, share: 0.36, vein: [ 1.5, 1.35, 1.2 ] } ), crumb: petal( [ [ 0.72, 0.5, 0.1 ], [ 0.74, 0.46, 0.055 ], [ 0.72, 0.36, 0.03 ], [ 0.6, 0.25, 0.026 ], [ 0.36, 0.16, 0.03 ], [ 0.14, 0.08, 0.03 ] ], [ 1.1, 0.9, 0.5 ], { widest: 0.6, base: 0.6, tip: 0.35, foot: 0.4 }, 1.4, { share: 0.5 } ),
		twig: twigs( [ [ 0.2, 0.19, 0.11 ], [ 0.19, 0.165, 0.11 ], [ 0.17, 0.145, 0.105 ], [ 0.14, 0.12, 0.092 ], [ 0.1, 0.085, 0.067 ], [ 0.055, 0.047, 0.038 ] ] ), bark: bark( [ [ 0.24, 0.22, 0.19 ], [ 0.22, 0.2, 0.17 ], [ 0.185, 0.165, 0.142 ], [ 0.135, 0.12, 0.103 ], [ 0.078, 0.068, 0.06 ], [ 0.034, 0.03, 0.026 ] ], { fibres: 6, long: 1, rough: 0.5, cracks: 0.3, fissures: 3, pits: 1.2, plates: undefined }, 0.003, { weather: { damp: 0.45, algae: 0.4, lichen: 0.6 } } ), ...MOSSES,
	},
};

// ---- the wisteria (Wisteria sinensis) grown old by itself: a stem like two snakes, 3.5 m, a flat wide roof, and under it hundreds of violet tassels that open from their feet down
const WISTERIA_OUTLINE = { widest: 0.4, base: 0.6, tip: 0.9 };
const WISTERIA_LEAFLET: Blade = { ...PEACH_LEAF, length: 0.058, width: 0.024, outline: WISTERIA_OUTLINE, rows: 7, bend: { arc: 0.4, weight: 0.9, limp: 0.2 }, stalk: undefined };
const WISTERIA_LEAF: Shoot = { kind: 'shoot', length: 0.21, radius: [ 0.0014, 0.0007 ], surface: 'green', sides: 3, steps: 8, bend: { arc: 0.4, weight: 0.8, wander: 0.1 }, bare: 0.24, rank: 'pairs', count: 5, crowd: 1, outline: { widest: 0.6, base: 0.3, tip: 0.3, foot: 0.8, end: 0.9 }, angle: [ 1.25, 0.85 ], member: WISTERIA_LEAFLET, terminal: true, vary: 0.2 };
const WING_OUTLINE = { widest: 0.55, base: 0.8, tip: 0.3, foot: 0.2 };
const PEA_FLOWER: Shoot = stalk( { length: 0.017, radius: [ 0.0006, 0.0006 ], surface: 'violet', sides: 3, steps: 4, bend: { weight: 0.6, wander: 0.1 }, vary: 0.2, terminal: { kind: 'cluster', rings: [
	{ kind: 'ring', count: [ 1, 1 ], member: { kind: 'blade', surface: 'banner', length: 0.017, width: 0.0175, outline: WING_OUTLINE, rows: 4, columns: 4, bend: { arc: 1.4 }, cup: - 0.4, ages: { foot: 0.4 }, vary: 0.1 }, rise: [ 1.1, 1 ], radius: [ 0.0006, 0.0006 ], size: [ 1, 1 ], age: [ 0.2, 0.3 ], vary: 0.1 },
	{ kind: 'ring', count: [ 2, 2 ], even: true, member: { kind: 'blade', surface: 'violet', length: 0.0145, width: 0.0085, outline: WING_OUTLINE, rows: 3, columns: 2, bend: { arc: - 0.4 }, cup: 0.6, vary: 0.1 }, rise: [ 1.25, 1.15 ], radius: [ 0.001, 0.001 ], size: [ 1, 1 ], age: [ 0.24, 0.32 ], vary: 0.1 },
] } } );
const TASSEL: Shoot = { kind: 'shoot', length: 0.4, radius: [ 0.0019, 0.0006 ], surface: 'green', sides: 4, steps: 16, bend: { weight: 8, limp: - 0.6, wander: 0.08 }, bare: 0.14, rank: 'spiral', count: 66, crowd: 1.1, outline: { widest: 0.2, base: 0.4, tip: 0.8, foot: 0.8, end: 0.18 }, angle: [ 1.3, 0.6 ], member: PEA_FLOWER, terminal: false, vary: 0.14, aged: - 0.3 };
const WISTERIA_SPRAY: Shoot = { kind: 'shoot', length: 0.42, radius: [ 0.0048, 0.0022 ], surface: 'twig', sides: 5, steps: 9, bend: { wander: 0.3, waves: 1.5, weight: 0.4 }, bare: 0.12, rank: 'spiral', count: 6, crowd: 1, outline: { widest: 0.5, base: 0.2, tip: 0.3, foot: 0.9, end: 0.8 }, angle: [ 1.2, 0.8 ], light: 0.4, vary: 0.26, missing: 0.08,
	member: bunch( [ { kind: 'ring', count: [ 0, 1 ], member: TASSEL, rise: [ 0.4, - 0.3 ], radius: [ 0.001, 0.001 ], size: [ 1.1, 0.7 ], age: [ 0.44, 0.4 ], vary: 0.2 }, { kind: 'ring', count: [ 0, 2 ], member: WISTERIA_LEAF, rise: [ 1.3, 0.5 ], radius: [ 0.001, 0.001 ], size: [ 0.6, 1.05 ], age: [ 0.14, 0.34 ], vary: 0.22 } ], 'twig' ), terminal: TASSEL };
export const WISTERIA: PlantNumbers = {
	...OLD, name: 'wisteria', height: 3.6, fork: 1.75, crook: { lean: 0.35, swing: 0.95, turns: 1.4 }, limbs: { count: 5, angle: [ 1, 1.5 ], bare: 0.5, every: [ 0.7, 0.5 ], side: 0.5, fork: 0.85, turn: 0.45, orders: 2, rise: 0.05 },
	crown: { radius: 3.1, depth: 1.5, lobes: 26, lobe: [ 0.18, 0.28 ], flat: 0.3, uneven: 0.2 }, light: 70, step: 0.08, keep: 0.34, waver: 0.66, rise: 0.02, twig: 0.0078, pipe: 1.95, relief: { across: 7, depth: 0.03, run: 0.7, broken: 0.6, fine: 0.0085, wrung: 3.4 },
	spray: { shoot: WISTERIA_SPRAY, hue: 0.2, variants: 9, size: [ 0.8, 1.2 ], below: 0.0155, share: 0.6, per: 1, out: 0.5, sky: 1.2, age: [ 0.34, 0.5 ] }, shade: 60, dress: MOSSY( 600, 0.1, 0.3 ),
	surfaces: {
		leaf: leaves( [ [ 0.32, 0.3, 0.07 ], [ 0.18, 0.27, 0.05 ], [ 0.08, 0.15, 0.032 ], [ 0.18, 0.17, 0.034 ], [ 0.26, 0.14, 0.044 ], [ 0.11, 0.065, 0.034 ] ], WISTERIA_OUTLINE, 2.4, { pairs: 7 }, { share: 0.55 } ), green: stem( [ [ 0.26, 0.28, 0.1 ], [ 0.22, 0.26, 0.085 ], [ 0.18, 0.2, 0.07 ], [ 0.17, 0.14, 0.06 ], [ 0.12, 0.08, 0.045 ], [ 0.06, 0.045, 0.03 ] ] ),
		banner: petal( [ [ 0.42, 0.28, 0.58 ], [ 0.52, 0.42, 0.7 ], [ 0.6, 0.55, 0.66 ], [ 0.62, 0.58, 0.42 ], [ 0.34, 0.26, 0.2 ], [ 0.14, 0.1, 0.08 ] ], [ 0.9, 0.8, 1.05 ], WING_OUTLINE, 0.97 ), violet: petal( [ [ 0.24, 0.12, 0.42 ], [ 0.32, 0.18, 0.55 ], [ 0.36, 0.22, 0.58 ], [ 0.36, 0.26, 0.46 ], [ 0.26, 0.19, 0.2 ], [ 0.12, 0.09, 0.08 ] ], [ 0.9, 0.7, 1.05 ], WING_OUTLINE, 1.7 ),
		twig: twigs( [ [ 0.2, 0.18, 0.09 ], [ 0.18, 0.14, 0.085 ], [ 0.15, 0.115, 0.08 ], [ 0.12, 0.092, 0.068 ], [ 0.08, 0.063, 0.049 ], [ 0.045, 0.036, 0.03 ] ] ), bark: bark( [ [ 0.23, 0.2, 0.16 ], [ 0.205, 0.175, 0.14 ], [ 0.165, 0.14, 0.112 ], [ 0.115, 0.096, 0.078 ], [ 0.062, 0.052, 0.043 ], [ 0.027, 0.022, 0.019 ] ], { fibres: 30, long: 10, rough: 0.7, cracks: 0.6, fissures: 4, pits: 0.5, plates: undefined }, 0.005, { weather: { damp: 0.5, algae: 0.4, lichen: 0.45 } } ), ...MOSSES,
	},
};

// ---- the one that has died and stands: 7 m, without bark, silver, its twigs broken to stubs; nothing nests in it
const BONE: Shoot = {
	kind: 'shoot', length: 0.5, radius: [ 0.0095, 0.0016 ], surface: 'silver', tile: 0.1, sides: 6, steps: 14, bend: { wander: 0.75, waves: 2, weight: - 0.2 }, bare: 0.3, rank: 'spiral', count: 5, crowd: 1.1, outline: { widest: 0.5, base: 0.3, tip: 0.4, foot: 0.8, end: 0.45 }, angle: [ 1.05, 0.7 ], vary: 0.4, missing: 0.24,
	member: stalk( { length: 0.2, radius: [ 0.0036, 0.0007 ], surface: 'silver', sides: 4, steps: 9, bend: { wander: 0.8, waves: 2 }, vary: 0.5 } ),
};
export const DEAD_TREE: PlantNumbers = {
	...CANOPY_TREE, name: 'dead-tree', height: 7.8, fork: 3, stems: 1, crook: { lean: 0.55, swing: 0.9, turns: 0.6 }, limbs: { count: 4, angle: [ 0.25, 1.35 ], bare: 0.8, every: [ 0.95, 0.65 ], side: 0.5, fork: 1, turn: 0.6, orders: 2, rise: 0.16 }, surface: 'silver',
	crown: { radius: 3.4, depth: 5, lobes: 14, lobe: [ 0.14, 0.24 ], flat: 0.75, uneven: 0.7 }, light: 26, step: 0.11, keep: 0.3, waver: 0.74, rise: 0.08, twig: 0.0115, pipe: 1.86, age: [ 0.55, 0.36 ], flare: { by: 1.2, over: 1.3, roots: 5 }, relief: { across: 7, depth: 0.045, run: 1.4, broken: 0.6, fine: 0.0105, wrung: 1 },
	spray: { shoot: BONE, variants: 7, size: [ 0.6, 1.3 ], below: 0.021, share: 0.45, per: 1, out: 0.4, sky: 0.8, age: [ 0.35, 0.6 ] }, shade: 90, dress: MOSSY( 240, 0.2, 0.12 ), surfaces: { silver: SILVER, ...MOSSES },
};

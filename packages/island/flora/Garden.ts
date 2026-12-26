// What people plant on their houses and the forest has none of: a slim tree for a balcony, a climber's
// kin that hangs its shoots over a trough's edge, and heads of lettuce.
import type { Blade, PlantNumbers, Ring, Sheet, Shoot } from '../../render/plants.ts';
import { HEART, WALL_CREEPER } from './Climbers.ts';
import { ROUND_LEAF } from './Ground.ts';
import { LITTLE_FIG } from './Shrubs.ts';
import { CANOPY_TREE, LAUREL_TREE } from './Trees.ts';
import { VINE } from './Vines.ts';

// ---- the slender tree (Carpinus, Alnus, a young Zelkova): 5 to 8 m on one stem, limbs that go up at a sharp angle, soft light leaves of 5 to 7 cm in two ranks
const OVAL_OUTLINE = { widest: 0.42, base: 0.5, tip: 1.1 };
const OVAL_LEAF: Blade = {
	kind: 'blade', surface: 'leaf', length: 0.062, width: 0.034, outline: OVAL_OUTLINE, rows: 8, columns: 4, bend: { arc: 0.4, weight: 0.8, limp: 0.3 }, fold: 0.22, cup: - 0.3, wave: { count: 2, height: 0.08 }, ages: { tip: 0.04 }, stalk: { length: 0.01, radius: 0.0006, surface: 'twig' }, tiles: 4, vary: 0.28,
};
const OVAL_SIDE: Shoot = {
	kind: 'shoot', length: 0.2, radius: [ 0.0018, 0.0009 ], surface: 'twig', sides: 4, steps: 6, bend: { wander: 0.2, weight: 0.5 }, bare: 0.12, rank: 'alternate', count: 9, crowd: 1.15,
	outline: { widest: 0.5, base: 0.6, tip: 0.5, foot: 0.7, end: 0.5 }, angle: [ 1.1, 0.7 ], light: 0.5, member: OVAL_LEAF, terminal: true, vary: 0.25, aged: - 0.2,
};
const OVAL_SPRAY: Shoot = { ...OVAL_SIDE, length: 0.36, radius: [ 0.0042, 0.0016 ], steps: 8, bend: { wander: 0.24, waves: 1.2, weight: 0.1 }, bare: 0.18, count: 6, angle: [ 0.95, 0.5 ], member: OVAL_SIDE, aged: - 0.05 };
const LEAVES = LAUREL_TREE.surfaces.leaf as Sheet;
export const SLENDER_TREE: PlantNumbers = {
	...LITTLE_FIG as Extract<PlantNumbers, { habit: 'branched' }>, name: 'slender-tree', height: 6.2, fork: 1.7, stems: 1, apart: 0,
	limbs: { count: 4, angle: [ 0.12, 0.5 ], bare: 0.35, every: [ 0.55, 0.4 ], side: 0.5, fork: 0.6, turn: 0.22, orders: 2, rise: 0.35 },
	crown: { radius: 1.45, depth: 4.4, lobes: 16, lobe: [ 0.24, 0.4 ], flat: 0.95, uneven: 0.4 }, light: 110, step: 0.09, keep: 0.4, waver: 0.3, rise: 0.12, twig: 0.0044, pipe: 2.1,
	flare: { by: 0.45, over: 0.2, roots: 4 }, relief: { across: 14, depth: 0.0015, run: 0.3, broken: 0.5, fine: 0.006 }, dress: undefined,
	spray: { shoot: OVAL_SPRAY, variants: 8, size: [ 0.6, 1.1 ], below: 0.013, share: 0.62, per: 1, out: 0.7, sky: 0.7, age: [ 0.26, 0.56 ] }, shade: 18,
	surfaces: {
		leaf: { ...LEAVES, ages: [ [ 0.2, 0.25, 0.045 ], [ 0.125, 0.185, 0.034 ], [ 0.07, 0.125, 0.026 ], [ 0.18, 0.16, 0.03 ], [ 0.26, 0.15, 0.045 ], [ 0.12, 0.072, 0.036 ] ], through: [ 1.6, 1.6, 0.35 ], gloss: 0.6, shine: 0.14, paint: { ...LEAVES.paint, outline: OVAL_OUTLINE, aspect: 1.82, pairs: 11 } },
		twig: CANOPY_TREE.surfaces.twig, bark: { ...CANOPY_TREE.surfaces.bark, ages: [ [ 0.16, 0.15, 0.125 ], [ 0.155, 0.143, 0.118 ], [ 0.145, 0.13, 0.108 ], [ 0.12, 0.105, 0.086 ], [ 0.08, 0.07, 0.056 ], [ 0.045, 0.038, 0.03 ] ], paint: { fibres: 20, long: 2, rough: 0.35, cracks: 0.3, fissures: 6, pits: 0.6, size: 1024 }, relief: 0.003, weather: { damp: 0.4, algae: 0.35, lichen: 0.5 } },
	},
};

// ---- the trailing vine (Hedera, Vinca, Epipremnum in a trough): from one foot, all to one side ( its x ), a dozen or two shoots that lean out over the edge and hang 40 cm to 1.2 m, heart-shaped leaves in two ranks that turn out to the light
const HANGER: Shoot = {
	kind: 'shoot', length: 0.95, radius: [ 0.0021, 0.0008 ], surface: 'vine', sides: 5, steps: 34, bend: { arc: 0.25, weight: 3.4, limp: - 0.45, wander: 0.22, waves: 2.4 },
	bare: 0.05, rank: 'alternate', count: 24, crowd: 1.05, outline: { widest: 0.35, base: 0.5, tip: 0.6, foot: 0.65, end: 0.3 }, angle: [ 1.2, 0.8 ], lift: 0.5, hang: 0.8,
	member: { ...HEART, length: 0.052, rows: 10, columns: 6 }, terminal: true, vary: 0.3, missing: 0.1, harm: 0.4, aged: - 0.3,
};
export const TRAILING_VINE: PlantNumbers = {
	name: 'trailing-vine', habit: 'clump', perched: true, crowns: [ 1, 1 ], spread: 0, vary: 0.1,
	rings: [ { kind: 'ring', count: [ 13, 20 ], member: HANGER, rise: [ 1, - 0.15 ], open: 0.8, radius: [ 0.01, 0.12 ], drop: [ 0, 0.02 ], size: [ 0.35, 1.25 ], age: [ 0.22, 0.66 ], weight: [ 0.8, 1.2 ], lightness: [ 1.1, 0.85 ], vary: 0.4, gap: { share: 0.52, toward: Math.PI } } ],
	surfaces: { heart: WALL_CREEPER.surfaces.heart, stalk: WALL_CREEPER.surfaces.stalk, vine: VINE },
};

// ---- a head of lettuce: broad soft leaves of 10 to 18 cm, puckered, their edges in waves, the inner ones shut over the heart
const LETTUCE_OUTLINE = { widest: 0.62, base: 0.42, tip: 0.35, foot: 0.4 };
const LETTUCE: Blade = {
	kind: 'blade', surface: 'lettuce', length: 0.17, width: 0.14, outline: LETTUCE_OUTLINE, rows: 26, columns: 16, bend: { arc: 0.9, weight: 0.3, limp: 0.4, twist: 0.15 }, fold: 0.12, cup: 0.75, wave: { count: 4.5, height: 0.17 }, pucker: { count: 6, height: 0.12, climb: 0.6 }, torn: { count: 0.2, depth: 0.3 }, tiles: 4, vary: 0.2,
};
const HEAD: Ring = { kind: 'ring', count: [ 17, 24 ], member: LETTUCE, rise: [ 1.5, 0.25 ], open: 0.9, radius: [ 0.004, 0.03 ], size: [ 0.45, 1.1 ], age: [ 0.04, 0.44 ], weight: [ 0.3, 1 ], lightness: [ 1.2, 0.92 ], vary: 0.2 };
export const SALAD_HEAD: PlantNumbers = {
	name: 'salad-head', habit: 'clump', crowns: [ 1, 1 ], spread: 0, vary: 0.1, rings: [ HEAD ],
	surfaces: {
		lettuce: { ...ROUND_LEAF.surfaces.herb as Sheet, ages: [ [ 0.42, 0.52, 0.13 ], [ 0.28, 0.42, 0.07 ], [ 0.16, 0.3, 0.045 ], [ 0.26, 0.26, 0.06 ], [ 0.3, 0.2, 0.08 ], [ 0.14, 0.09, 0.05 ] ], through: [ 1.4, 1.4, 0.45 ], share: 0.5, gloss: 0.45, shine: 0.3, paint: { veins: 'pinnate', outline: LETTUCE_OUTLINE, aspect: 1.2, pairs: 6, climb: 0.8, swing: 1, net: 26, midrib: 0.1, quilt: 0.9, spots: 1, tiles: 4, size: 512 }, relief: 0.0014, mottle: 0.14, vein: [ 1.5, 1.35, 1.4 ] },
	},
};

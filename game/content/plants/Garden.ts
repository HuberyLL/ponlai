// What grows on and round people's houses and the forest has none of: a slim tree for a balcony, a climber's
// kin that hangs its shoots over a trough's edge, heads of lettuce; and for cooler lands ivy, a mown field
// gone tall with buttercups in it, and the elder that comes up wherever nobody weeds.
import type { Blade, PlantNumbers, Rind, Ring, Sheet, Shoot } from '../../../packages/render/plants.ts';
import { HEART, WALL_CREEPER } from './Climbers.ts';
import { BLADE_SHEET, TUFT } from './Grass.ts';
import { ROUND_LEAF } from './Ground.ts';
import { LITTLE_FIG } from './Shrubs.ts';
import { CANOPY_TREE, LAUREL_TREE } from './Trees.ts';
import { VINE } from './Vines.ts';
import { WEEDS } from './Weeds.ts';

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

// ---- ivy (Hedera helix): runners flat on the wall, leathery leaves of 4 to 8 cm with three to five points, nearly black where they are old, their veins pale
const IVY_OUTLINE = { widest: 0.3, base: 0.3, tip: 0.95, foot: 0.5 };
const IVY_LEAF: Blade = {
	kind: 'blade', surface: 'ivy', length: 0.062, width: 0.064, outline: IVY_OUTLINE, rows: 18, columns: 10, margin: { kind: 'teeth', count: 2, depth: 0.5, uneven: 0.25, keen: 1.15 },
	bend: { arc: 0.5, weight: 0.3, limp: 0.2, twist: 0.18 }, fold: 0.2, cup: - 0.3, wave: { count: 1.2, height: 0.09 }, ages: { edge: 0.05 }, stalk: { length: 0.034, radius: 0.0008, surface: 'stalk' }, tiles: 4, vary: 0.4,
};
const IVY_RUNNER: Shoot = {
	kind: 'shoot', length: 0.34, radius: [ 0.0024, 0.0011 ], surface: 'vine', sides: 6, steps: 20, bend: { sweep: 0.3, wander: 0.4, waves: 2 },
	bare: 0.03, rank: 'alternate', count: 12, crowd: 1.1, outline: { widest: 0.4, base: 0.5, tip: 0.6, foot: 0.6, end: 0.3 }, angle: [ 1.25, 0.8 ], lift: 1, hang: 0.7, member: IVY_LEAF, terminal: true, vary: 0.36, missing: 0.1, harm: 0.3, aged: - 0.35,
};
export const IVY: PlantNumbers = {
	...WALL_CREEPER, name: 'ivy',
	kinds: [
		{ density: 190, member: IVY_RUNNER, lies: true, turned: 0, sinks: 0.55, slant: 0.12, size: [ 0.55, 1.3 ], age: [ 0.22, 0.66 ], aging: 1.2, lightness: [ 0.7, 1.2 ], warmth: [ - 0.5, 0.7 ] },
		{ density: 14, member: IVY_RUNNER, lies: true, turned: 0, sinks: 0.8, slant: 0.1, size: [ 0.5, 1 ], age: [ 0.76, 1 ], lightness: [ 0.7, 1.1 ], warmth: [ 0, 0.8 ] },
		WALL_CREEPER.kinds[ 2 ],
	],
	surfaces: {
		ivy: {
			...WALL_CREEPER.surfaces.heart, ages: [ [ 0.24, 0.31, 0.07 ], [ 0.095, 0.155, 0.04 ], [ 0.036, 0.075, 0.024 ], [ 0.085, 0.095, 0.03 ], [ 0.2, 0.125, 0.045 ], [ 0.085, 0.052, 0.032 ] ], through: [ 1.5, 1.6, 0.3 ], share: 0.32, gloss: 0.34, shine: 0.4, vein: [ 2.1, 1.75, 1.7 ],
			paint: { veins: 'fan', outline: IVY_OUTLINE, aspect: 0.97, pairs: 5, net: 18, midrib: 0.05, quilt: 0.4, spots: 3, holes: 0.15, tiles: 4, size: 512 },
		}, stalk: WALL_CREEPER.surfaces.stalk, vine: VINE,
	},
};

// ---- a meadow that nobody mows: grasses of every height, their thin culms under loose straw-coloured heads, plantain between them, buttercups over them all
const HAY: Blade = { ...TUFT.member as Blade, length: 0.34, width: 0.0058, rows: 22, columns: 4, outline: { widest: 0.3, base: 0.5, tip: 1.05, foot: 0.6 }, bend: { arc: 0.3, weight: 0.7, limp: 1.1, wander: 0.1, waves: 1.2, twist: 0.6 }, fold: 0.42, wave: undefined, ages: { tip: 0.7, from: 0.78 }, crumple: undefined, vary: 0.42 };
const TALL: Ring = { ...TUFT, count: [ 5, 11 ], member: HAY, rise: [ 1.54, 0.95 ], radius: [ 0.001, 0.012 ], size: [ 0.5, 1.2 ], age: [ 0.2, 0.72 ], vary: 0.3 };
const SEED: Blade = { kind: 'blade', surface: 'husk', length: 0.0085, width: 0.0028, outline: { widest: 0.4, base: 0.5, tip: 0.8 }, rows: 3, columns: 2, bend: { arc: 0.3 }, fold: 0.5, vary: 0.3 };
const HEAD_SIDE: Shoot = { kind: 'shoot', length: 0.042, radius: [ 0.0004, 0.0002 ], surface: 'straw', sides: 3, steps: 4, bend: { arc: 0.3, weight: 0.4, wander: 0.2 }, bare: 0.25, rank: 'alternate', count: 7, crowd: 1, outline: { widest: 0.5, base: 0.4, tip: 0.4, foot: 0.8, end: 0.6 }, angle: [ 0.5, 0.3 ], member: SEED, terminal: true, vary: 0.3 };
const HAY_CULM: Shoot = {
	kind: 'shoot', length: 0.56, radius: [ 0.0014, 0.0005 ], surface: 'straw', sides: 4, steps: 18, joints: { every: 0.14, depth: 0.12 }, bend: { arc: 0.16, weight: 0.3, limp: 1.4, wander: 0.05 }, bare: 0.76, rank: 'spiral', count: 13, crowd: 1, outline: { widest: 0.25, base: 0.4, tip: 0.6, foot: 0.6, end: 0.35 }, angle: [ 0.75, 0.4 ], member: HEAD_SIDE, terminal: true, vary: 0.26,
};
const CUP_OUTLINE = { widest: 0.68, base: 0.75, tip: 0.38, foot: 0.25 };
const CUP: Blade = { kind: 'blade', surface: 'butter', length: 0.0125, width: 0.0115, outline: CUP_OUTLINE, rows: 5, columns: 4, bend: { arc: - 0.9 }, cup: 0.4, vary: 0.15 };
const BUTTERCUP: Shoot = { kind: 'shoot', length: 0.008, radius: [ 0.0011, 0.0016 ], surface: 'stalk', sides: 5, steps: 3, bare: 0.8, rank: 'spiral', count: 5, crowd: 1, outline: { widest: 0.5, base: 0.2, tip: 0.2, foot: 0.95, end: 0.95 }, angle: [ 1.15, 0.95 ], member: CUP, vary: 0.14 };
const CUP_STALK: Shoot = { kind: 'shoot', length: 0.15, radius: [ 0.0009, 0.0006 ], surface: 'stalk', sides: 4, steps: 8, bend: { arc: - 0.35, wander: 0.2 }, bare: 1, rank: 'spiral', count: 0, outline: { widest: 0.5, base: 0.2, tip: 0.2 }, angle: [ 0.5, 0.5 ], member: BUTTERCUP, terminal: true, vary: 0.3 };
const CUP_STEM: Shoot = { ...CUP_STALK, length: 0.34, radius: [ 0.0015, 0.0009 ], steps: 14, bend: { arc: 0.15, wander: 0.12 }, bare: 0.4, rank: 'spiral', count: 4, crowd: 1, outline: { widest: 0.3, base: 0.5, tip: 0.6, foot: 0.8, end: 0.6 }, angle: [ 0.6, 0.35 ], member: CUP_STALK, vary: 0.26 };
const WILD = WEEDS as Extract<PlantNumbers, { habit: 'patch' }>, STRAWS: Sheet = { ...BLADE_SHEET, ages: [ [ 0.2, 0.27, 0.07 ], [ 0.27, 0.28, 0.1 ], [ 0.36, 0.29, 0.15 ], [ 0.4, 0.3, 0.17 ], [ 0.33, 0.23, 0.13 ], [ 0.2, 0.14, 0.085 ] ], paint: { veins: 'parallel', outline: SEED.outline, aspect: 3, pairs: 4, size: 64 }, relief: 0.00004 };
export const MEADOW_GRASS: PlantNumbers = {
	name: 'meadow-grass', habit: 'patch', radius: 0.34, edge: 0.5, lean: { over: 0.14, angle: 0.35 },
	kinds: [
		{ density: 120, member: TALL, slant: 0.12, size: [ 0.5, 1.25 ], age: [ 0, 1 ], lightness: [ 0.7, 1.25 ], warmth: [ - 0.4, 0.8 ], stands: { over: 0.24, share: 0.7 } },
		{ density: 170, member: TUFT, slant: 0.2, size: [ 0.5, 1.1 ], age: [ 0, 1 ], lightness: [ 0.8, 1.2 ], warmth: [ - 0.3, 0.6 ], stands: { over: 0.2, share: 0.75 } },
		{ density: 46, member: HAY_CULM, slant: 0.12, size: [ 0.6, 1.25 ], age: [ 0.3, 0.9 ], lightness: [ 0.85, 1.2 ], warmth: [ - 0.3, 0.5 ], stands: { over: 0.3, share: 0.6 } },
		{ density: 13, member: CUP_STEM, slant: 0.1, size: [ 0.7, 1.3 ], age: [ 0.25, 0.6 ], stands: { over: 0.3, share: 0.4 } },
		{ ...WILD.kinds[ 1 ], density: 16 },
		{ density: 420, member: { ...HAY, vary: 0.5 }, lies: true, slant: 0.12, size: [ 0.3, 0.7 ], age: [ 0.62, 0.95 ] },
	],
	surfaces: {
		...WILD.surfaces, blade: { ...BLADE_SHEET, ages: [ [ 0.16, 0.27, 0.035 ], [ 0.1, 0.195, 0.026 ], [ 0.062, 0.13, 0.02 ], [ 0.15, 0.145, 0.038 ], [ 0.27, 0.2, 0.09 ], [ 0.18, 0.125, 0.07 ] ] }, husk: STRAWS, straw: { ...WILD.surfaces.stalk, ages: [ [ 0.17, 0.24, 0.07 ], [ 0.2, 0.24, 0.085 ], [ 0.27, 0.23, 0.1 ], [ 0.32, 0.24, 0.13 ], [ 0.27, 0.19, 0.11 ], [ 0.15, 0.1, 0.06 ] ] } as Rind,
		butter: { ...BLADE_SHEET, ages: [ [ 0.6, 0.5, 0.05 ], [ 0.78, 0.56, 0.02 ], [ 0.8, 0.55, 0.02 ], [ 0.7, 0.46, 0.04 ], [ 0.4, 0.26, 0.07 ], [ 0.2, 0.13, 0.06 ] ], through: [ 1.1, 1, 0.3 ], share: 0.4, gloss: 0.3, shine: 0.6, paint: { veins: 'parallel', outline: CUP_OUTLINE, aspect: 1.1, pairs: 5, size: 64 }, relief: 0.00003 },
	},
};

// ---- the elder (Sambucus, a young ash): several arching stems from one foot, 2.5 to 3.5 m, leaves of five or seven soft leaflets that stand opposite each other
const LEAFLET_OUTLINE = { widest: 0.4, base: 0.55, tip: 1.05 };
const LEAFLET: Blade = {
	kind: 'blade', surface: 'elder', length: 0.088, width: 0.04, outline: LEAFLET_OUTLINE, rows: 7, columns: 4, bend: { arc: 0.4, weight: 0.7, limp: 0.4, twist: 0.12 }, fold: 0.24, cup: - 0.28, wave: { count: 1.6, height: 0.09 }, ages: { tip: 0.06, edge: 0.04 }, tiles: 4, vary: 0.24,
};
const ELDER_LEAF: Shoot = { kind: 'shoot', length: 0.17, radius: [ 0.0014, 0.0008 ], surface: 'stalk', sides: 4, steps: 7, bend: { arc: 0.35, weight: 0.7, limp: 0.3, wander: 0.08 }, bare: 0.34, rank: 'pairs', count: 3, crowd: 1, outline: { widest: 0.6, base: 0.5, tip: 0.5, foot: 0.8, end: 0.8 }, angle: [ 1.15, 0.95 ], member: LEAFLET, terminal: true, vary: 0.2, missing: 0.03 };
const ELDER_SIDE: Shoot = {
	kind: 'shoot', length: 0.78, radius: [ 0.0062, 0.0024 ], surface: 'bough', sides: 5, steps: 14, bend: { arc: - 0.35, wander: 0.24, waves: 1.4 }, bare: 0.24, rank: 'crossed', count: 4, crowd: 1.1, outline: { widest: 0.55, base: 0.5, tip: 0.4, foot: 0.7, end: 0.6 }, angle: [ 1.05, 0.65 ], light: 0.5, member: ELDER_LEAF, terminal: true, vary: 0.26, missing: 0.05, aged: - 0.2,
};
const ELDER_STEM: Shoot = {
	kind: 'shoot', length: 2.9, radius: [ 0.03, 0.007 ], surface: 'bough', sides: 10, steps: 36, bend: { arc: 0.55, weight: 0.1, wander: 0.22, waves: 1.8 }, bare: 0.2, rank: 'crossed', count: 7, crowd: 1, outline: { widest: 0.45, base: 0.5, tip: 0.6, foot: 0.6, end: 0.5 }, angle: [ 0.95, 0.5 ], light: 0.4, member: ELDER_SIDE, terminal: true, vary: 0.24, missing: 0.06, aged: - 0.1, woody: 0.6,
};
const TREE = SLENDER_TREE.surfaces as Readonly<Record<string, Sheet | Rind>>;
export const ELDER: PlantNumbers = {
	name: 'elder', habit: 'clump', crowns: [ 1, 1 ], spread: 0, vary: 0.12, rings: [ { kind: 'ring', count: [ 7, 11 ], member: ELDER_STEM, rise: [ 1.5, 0.95 ], open: 0.85, radius: [ 0.02, 0.16 ], size: [ 0.55, 1.12 ], age: [ 0.4, 0.58 ], vary: 0.28 } ],
	surfaces: {
		elder: { ...TREE.leaf as Sheet, ages: [ [ 0.2, 0.27, 0.05 ], [ 0.115, 0.195, 0.038 ], [ 0.058, 0.12, 0.028 ], [ 0.15, 0.15, 0.035 ], [ 0.27, 0.19, 0.05 ], [ 0.12, 0.075, 0.038 ] ], through: [ 1.55, 1.6, 0.35 ], gloss: 0.58, shine: 0.16, paint: { ...LEAVES.paint, outline: LEAFLET_OUTLINE, aspect: 2.2, pairs: 8 } },
		stalk: WALL_CREEPER.surfaces.stalk, bough: TREE.bark as Rind,
	},
};

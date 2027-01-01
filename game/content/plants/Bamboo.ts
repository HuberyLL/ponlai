// Bamboos: the timber bamboo whose groves the hermits live in, the slender black one of the
// scholars' courtyards, the one with light in its joints, and shoots that come up after rain.
import type { Blade, PlantNumbers, Rind, Sheet, Shoot, Turned } from '../../../packages/render/plants.ts';
import { ROUND_LEAF } from './Ground.ts';
import { clump, stem } from './Parts.ts';
import { stalk } from './Stalk.ts';
import { LAUREL_TREE } from './Trees.ts';

const LEAF_OUTLINE = { widest: 0.24, base: 0.5, tip: 1, foot: 0.12 };
const LEAF: Blade = { kind: 'blade', surface: 'leaf', length: 0.105, width: 0.0145, outline: LEAF_OUTLINE, rows: 5, columns: 2, bend: { arc: 0.35, weight: 0.7, limp: 0.3, wander: 0.06, twist: 0.4 }, fold: 0.2, ages: { tip: 0.12, keen: 6 }, tiles: 4, vary: 0.24 };
/** the end of a branch: leaves in two ranks, the last one straight on */
const TWIG: Shoot = { kind: 'shoot', length: 0.13, radius: [ 0.0009, 0.0006 ], surface: 'branch', sides: 3, steps: 6, bend: { arc: 0.2, weight: 1.2, wander: 0.16 }, bare: 0.3, rank: 'alternate', count: 5, crowd: 1.2, outline: { widest: 0.6, base: 0.3, tip: 0.3, foot: 0.75, end: 0.9 }, angle: [ 0.9, 0.5 ], light: 0.5, member: LEAF, terminal: true, vary: 0.26 };
/** a branch: jointed as its cane is, bare to a third, then twigs from every joint */
const branch = ( length: number, count: number ): Shoot => ( { kind: 'shoot', length, radius: [ length * 0.0052, length * 0.0016 ], surface: 'branch', sides: 5, steps: 16, joints: { every: length / 11, depth: 0.24 }, bend: { arc: - 0.12, weight: 1.1, limp: 0.5, wander: 0.12, waves: 2 }, bare: 0.24, rank: 'alternate', count, crowd: 1, outline: { widest: 0.4, base: 0.4, tip: 0.5, foot: 0.7, end: 0.75 }, angle: [ 0.85, 0.5 ], light: 0.4, vary: 0.24, member: { ...TWIG, length: 0.3, radius: [ 0.0014, 0.0008 ], steps: 9, bare: 0.24, count: 5, member: TWIG, terminal: TWIG, outline: { widest: 0.5, base: 0.3, tip: 0.3, foot: 0.75, end: 0.85 } }, terminal: TWIG } );
/** the two or three that come off one joint, one of them the weaker */
const branches = ( length: number, count: number ): Shoot => stalk( { length: 0.004, radius: [ 0.004, 0.004 ], surface: 'branch', sides: 5, steps: 1, vary: 0.1, terminal: { kind: 'ring', count: [ 2, 3 ], member: branch( length, count ), rise: [ 1.25, 0.85 ], radius: [ 0.001, 0.003 ], size: [ 1.06, 0.62 ], age: [ 0.36, 0.44 ], vary: 0.2 } } );

const LEAVES: Sheet = { ...LAUREL_TREE.surfaces.leaf as Sheet, ages: [ [ 0.26, 0.33, 0.055 ], [ 0.13, 0.215, 0.036 ], [ 0.062, 0.125, 0.026 ], [ 0.23, 0.2, 0.04 ], [ 0.42, 0.31, 0.12 ], [ 0.25, 0.18, 0.09 ] ], through: [ 1.4, 1.6, 0.4 ], share: 0.52, gloss: 0.5, shine: 0.22, pale: 1.25, paint: { veins: 'parallel', outline: LEAF_OUTLINE, aspect: 7.2, pairs: 8, midrib: 0.06, tiles: 4, size: 256 }, relief: 0.0002 };
const STALK = ROUND_LEAF.surfaces.stalk as Rind;
/** a cane's skin: hard, and as smooth as lacquer; its youngest colour is the bloom under a joint */
const cane = ( ages: Rind[ 'ages' ], own: Partial<Rind> = {} ): Rind => ( { ...STALK, ages, gloss: 0.26, shine: 0.6, paint: { fibres: 30, long: 26, rough: 0.35, pits: 0.12, size: 512 }, relief: 0.00012, mottle: 0.34, weather: { damp: 0.2, algae: 0.18, lichen: 0.12 }, ...own } );
const BRANCH = stem( [ [ 0.2, 0.25, 0.08 ], [ 0.17, 0.22, 0.065 ], [ 0.17, 0.19, 0.06 ], [ 0.24, 0.19, 0.075 ], [ 0.28, 0.2, 0.1 ], [ 0.17, 0.125, 0.075 ] ] );

const CANE: Shoot = {
	kind: 'shoot', length: 9.8, radius: [ 0.05, 0.005 ], surface: 'cane', tile: 0.34, sides: 26, steps: 60, cane: { joint: 0.36, short: [ 0.3, 0.42 ], ridge: 0.075, bloom: 0.85 }, bend: { arc: 0.12, weight: 0.62, limp: 2, wander: 0.05, waves: 1.4 }, bare: 0.42, rank: 'alternate', count: 1, crowd: 1,
	outline: { widest: 0.24, base: 0.5, tip: 0.8, foot: 0.62, end: 0.26 }, angle: [ 0.95, 0.6 ], member: branches( 1.55, 9 ), few: { count: 5, age: [ 0.3, 0.5 ] }, terminal: branch( 0.7, 7 ), vary: 0.1, aged: - 0.06,
};

// ---- the timber bamboo (Phyllostachys edulis): 11 m, canes as thick as an arm, bare to near the middle, their heads bowed over in plumes; the young ones white under every joint, the old ones yellow
export const TIMBER_BAMBOO: PlantNumbers = clump( 'timber-bamboo', [ { kind: 'ring', count: [ 5, 7 ], member: CANE, rise: [ 1.56, 1.47 ], radius: [ 0.1, 1.35 ], drop: [ 0.04, 0.08 ], size: [ 1.08, 0.78 ], age: [ 0.28, 0.66 ], vary: 0.16 } ], {
	leaf: LEAVES, branch: BRANCH, cane: cane( [ [ 0.42, 0.5, 0.36 ], [ 0.13, 0.235, 0.05 ], [ 0.13, 0.2, 0.042 ], [ 0.23, 0.215, 0.055 ], [ 0.36, 0.27, 0.1 ], [ 0.26, 0.2, 0.12 ] ] ),
}, { spread: 0.1 } );

// ---- the black bamboo (Phyllostachys nigra): 4 m, two dozen canes no thicker than a finger, green the first year, then freckled, then black as lacquer
const BLACK: Shoot = {
	...CANE, length: 4.3, radius: [ 0.0135, 0.0024 ], tile: 0.09, sides: 14, steps: 36, cane: { joint: 0.24, short: [ 0.34, 0.45 ], ridge: 0.13, bloom: 0.55 }, bend: { arc: 0.16, weight: 0.5, limp: 1.4, wander: 0.07, waves: 1.6 }, bare: 0.3, member: branches( 0.62, 6 ), few: { count: 6, age: [ 0.32, 0.5 ] }, terminal: branch( 0.36, 5 ), outline: { widest: 0.3, base: 0.5, tip: 0.7, foot: 0.7, end: 0.4 }, aged: - 0.2,
};
export const BLACK_BAMBOO: PlantNumbers = clump( 'black-bamboo', [ { kind: 'ring', count: [ 17, 24 ], member: BLACK, rise: [ 1.56, 1.2 ], radius: [ 0.03, 0.55 ], drop: [ 0.02, 0.05 ], size: [ 1.1, 0.62 ], age: [ 0.5, 0.74 ], lightness: [ 1.1, 0.9 ], vary: 0.2 } ], {
	leaf: LEAVES, branch: stem( [ [ 0.15, 0.17, 0.07 ], [ 0.1, 0.1, 0.055 ], [ 0.07, 0.055, 0.045 ], [ 0.05, 0.035, 0.034 ], [ 0.05, 0.035, 0.03 ], [ 0.04, 0.03, 0.025 ] ] ),
	cane: cane( [ [ 0.3, 0.33, 0.27 ], [ 0.1, 0.13, 0.045 ], [ 0.05, 0.036, 0.034 ], [ 0.022, 0.0145, 0.0185 ], [ 0.018, 0.0125, 0.0145 ], [ 0.05, 0.036, 0.03 ] ], { gloss: 0.18, shine: 0.85, mottle: 0.5, weather: undefined } ),
} );

// ---- the bamboo with light in its joints (the swollen joints are Bambusa ventricosa's): 3 m, jade-dark canes that bulge like gourds at the foot, a seam of gold at every joint by day; at night the seams are lamps, and the light runs a hand's breadth up the grain
const LAMP_CANE: Shoot = {
	...CANE, length: 3.1, radius: [ 0.027, 0.0036 ], tile: 0.16, sides: 26, steps: 34, cane: { joint: 0.2, short: [ 0.36, 0.5 ], ridge: 0.15, bloom: 1, swell: [ 0.42, 0.42 ] }, bend: { arc: 0.2, weight: 0.24, limp: 1.4, wander: 0.13, waves: 1.6 }, bare: 0.42, member: branches( 0.5, 4 ), few: { count: 6, age: [ 0.32, 0.5 ] }, terminal: branch( 0.34, 5 ), outline: { widest: 0.4, base: 0.5, tip: 0.6, foot: 0.6, end: 0.5 }, vary: 0.14, aged: 0,
};
export const LAMP_BAMBOO: PlantNumbers = clump( 'lamp-bamboo', [ { kind: 'ring', count: [ 4, 6 ], member: LAMP_CANE, rise: [ 1.54, 1.25 ], radius: [ 0.02, 0.26 ], drop: [ 0.02, 0.04 ], size: [ 1.1, 0.5 ], age: [ 0.5, 0.62 ], vary: 0.2 } ], {
	leaf: { ...LEAVES, ages: [ [ 0.28, 0.33, 0.08 ], [ 0.12, 0.2, 0.06 ], [ 0.05, 0.11, 0.04 ], [ 0.23, 0.2, 0.045 ], [ 0.42, 0.31, 0.12 ], [ 0.25, 0.18, 0.09 ] ], vein: [ 2.2, 1.8, 1 ], glow: { colour: [ 1, 0.72, 0.2 ], strength: 0.003, veins: 1 } }, branch: BRANCH,
	cane: cane( [ [ 0.72, 0.47, 0.09 ], [ 0.2, 0.22, 0.05 ], [ 0.034, 0.088, 0.045 ], [ 0.045, 0.075, 0.034 ], [ 0.15, 0.11, 0.045 ], [ 0.1, 0.075, 0.05 ] ], { gloss: 0.18, shine: 0.8, mottle: 0.24, flesh: { share: 0.3, deep: 0.004, tint: [ 0.6, 1, 0.5 ] }, weather: undefined, glow: { colour: [ [ 1, 0.68, 0.18 ], [ 0.75, 0.42, 0.08 ], [ 0.02, 0.018, 0.004 ], [ 0, 0, 0 ], [ 0, 0, 0 ], [ 0, 0, 0 ] ], strength: 0.034, all: 1 } } ),
} );

// ---- bamboo shoots: brown spears a hand to a knee high, wrapped in sheath over sheath, dark hairs and freckles on them, each sheath ending in a small green tongue
const SHEATH_OUTLINE = { widest: 0.1, base: 0.3, tip: 0.6, foot: 0.97, end: 0.12 };
const TONGUE: Blade = { kind: 'blade', surface: 'tongue', length: 0.05, width: 0.0085, outline: { widest: 0.2, base: 0.4, tip: 0.95, foot: 0.7 }, rows: 14, columns: 4, bend: { arc: 0.9, limp: 0.3, wander: 0.14, twist: 0.6 }, fold: 0.4, tiles: 4, vary: 0.36 };
const SPEAR: Turned = {
	kind: 'turned', surface: 'core', length: 0.36, radius: 0.047, section: [ [ - 0.03, 0.86 ], [ 0.06, 0.97 ], [ 0.16, 1 ], [ 0.34, 0.95 ], [ 0.52, 0.82 ], [ 0.7, 0.6 ], [ 0.84, 0.37 ], [ 0.94, 0.17 ], [ 1, 0 ] ], rows: 4, sides: 44, bend: { arc: 0.14, wander: 0.05 }, vary: 0.2,
	sheaths: { surface: 'sheath', count: 12, tip: [ 7.8, 1.5 ], wide: 2.8, outline: SHEATH_OUTLINE, turn: Math.PI, skew: 0.14, thick: 0.0012, off: 0.004, rows: 40, columns: 40, age: [ - 0.24, 0.1 ], ages: { edge: 0.3, keen: 7 }, tiles: 4, vary: 0.17, leaf: { member: TONGUE, lean: 0.4 } },
};
export const BAMBOO_SHOOTS: PlantNumbers = clump( 'bamboo-shoots', [ { kind: 'ring', count: [ 4, 6 ], member: SPEAR, rise: [ 1.56, 1.35 ], radius: [ 0.02, 0.34 ], drop: [ 0.01, 0.02 ], size: [ 1.25, 0.36 ], age: [ 0.62, 0.5 ], vary: 0.24 } ], {
	core: stem( [ [ 0.4, 0.42, 0.2 ], [ 0.36, 0.36, 0.16 ], [ 0.3, 0.26, 0.12 ], [ 0.2, 0.15, 0.08 ], [ 0.12, 0.085, 0.05 ], [ 0.06, 0.044, 0.03 ] ] ), tongue: { ...LEAVES, ages: [ [ 0.26, 0.32, 0.07 ], [ 0.2, 0.27, 0.06 ], [ 0.15, 0.2, 0.05 ], [ 0.19, 0.17, 0.055 ], [ 0.18, 0.11, 0.05 ], [ 0.09, 0.06, 0.035 ] ] },
	sheath: { ...LEAVES, ages: [ [ 0.24, 0.24, 0.075 ], [ 0.235, 0.165, 0.065 ], [ 0.19, 0.105, 0.05 ], [ 0.125, 0.064, 0.038 ], [ 0.075, 0.042, 0.03 ], [ 0.042, 0.028, 0.022 ] ], through: [ 1.2, 0.9, 0.5 ], share: 0.12, gloss: 0.62, shine: 0.16, mottle: 0.75, vein: [ 0.75, 0.7, 0.7 ], paint: { veins: 'parallel', outline: SHEATH_OUTLINE, aspect: 1.36, pairs: 26, streaks: 0.45, spots: 40, tiles: 4, size: 512 }, relief: 0.0005 },
} );

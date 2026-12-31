// The plants of the Shanhaijing that have a story: what grew from a god's staff, from a god's
// shackles and from a god's body, where a god's daughters lived, where a god had his bamboos, and the
// tree that is a thousand li long. Three of them are trees that grow here already, changed only
// where the book says so.
//
// The rest of the book's plants: Classics.ts, Kunlun.ts. Its words stand over each.
import type { Blade, Dress, PlantNumbers, Rind, Roots, Sheet, Shoot, Turned } from '../../../packages/render/plants.ts';
import { TIMBER_BAMBOO } from './Bamboo.ts';
import { POLLEN, blossom, petal, stamens, threads } from './Blossom.ts';
import { GIANT_TREE } from './GreatTrees.ts';
import { OLD_PEACH, RED_MAPLE } from './OldTrees.ts';
import { berry, bunch, clump, hand, herb, one, stem } from './Parts.ts';
import { stalk } from './Stalk.ts';
import { LAUREL_TREE } from './Trees.ts';
import { GREAT_PEACH_TREE } from './Wonders.ts';

type Branched = Extract<PlantNumbers, { habit: 'branched' }>;
const [ LAUREL, GIANT, PEACH, MAPLE, PEACHES ] = [ LAUREL_TREE, GIANT_TREE, OLD_PEACH, RED_MAPLE, GREAT_PEACH_TREE ] as Branched[];
const LEAVES = LAUREL.surfaces.leaf as Sheet, TWIG = LAUREL.surfaces.twig as Rind, BARK = LAUREL.surfaces.bark as Rind;
/** the side twig of a spray, and its leaf */
const SIDE = LAUREL.spray.shoot.member as Shoot, LEAF = SIDE.member as Blade;

// ---- xunmu: "the xunmu is a thousand li long; it stands northwest of the River". The highest of them all, three hundred metres: a mountain with a tree's shape, cloud over cloud of leaves on limbs that are woods of their own, vines hanging out of them like falling water
const XUN_LEAF: Blade = { ...LEAF, length: 0.4, width: 0.15, rows: 5, columns: 2, stalk: undefined };
const XUN_TWIG: Shoot = { ...SIDE, length: 0.8, radius: [ 0.013, 0.007 ], steps: 4, count: 7, member: XUN_LEAF };
const XUN_SIDE: Shoot = { ...SIDE, length: 2, radius: [ 0.034, 0.015 ], sides: 5, steps: 6, count: 7, member: XUN_TWIG, terminal: XUN_TWIG };
const XUN_BOUGH: Shoot = {
	kind: 'shoot', length: 5.6, radius: [ 0.12, 0.036 ], surface: 'twig', tile: 0.4, sides: 7, steps: 12, bend: { wander: 0.3, waves: 1.4, weight: - 0.2 }, bare: 0.12, rank: 'spiral', count: 10, crowd: 1.15, light: 0.6,
	outline: { widest: 0.4, base: 0.4, tip: 0.5, foot: 0.8, end: 0.7 }, angle: [ 1.15, 0.6 ], member: XUN_SIDE, terminal: XUN_SIDE, vary: 0.25, aged: - 0.08,
};
const VINES = GIANT.dress![ 0 ], VINE = VINES.member as Shoot, VINE_SIDE = VINE.member as Shoot;
export const XUNMU: PlantNumbers = {
	...GIANT, name: 'xunmu', height: 320, fork: 235, stems: 1, crook: { lean: 0.03, swing: 0.07, turns: 0.9 }, limbs: undefined, clear: 62,
	crown: { radius: 140, depth: 240, lobes: 140, lobe: [ 0.1, 0.18 ], flat: 0.33, uneven: 12 }, light: 210, step: 2.3, keep: 0.5, waver: 0.42, rise: 0.02, twig: 0.15, pipe: 1.92, ease: 6, tile: 4, swells: 20,
	flare: { by: 0.9, over: 30, roots: 8 }, relief: { across: 0.42, depth: 1.1, run: 34, broken: 0.5, fine: 0.5 },
	dress: [ { ...VINES, member: { ...VINE, length: 24, radius: [ 0.13, 0.03 ], count: 40, member: { ...VINE_SIDE, length: 4.2, radius: [ 0.035, 0.012 ], member: { ...VINE_SIDE.member as Blade, length: 0.34, width: 0.14 } } }, per: 0.34, girth: 2.4, stands: { over: 18, share: 0.4 } } as Dress ],
	spray: { shoot: XUN_BOUGH, variants: 9, size: [ 0.75, 1.25 ], below: 0.5, share: 0.95, per: 2, out: 0.6, sky: 0.9, age: [ 0.32, 0.6 ] }, shade: 20,
	roots: GIANT.roots!.map( ( q ): Roots => ( { ...q, from: [ 4, 24 ], out: [ 16, 34 ], run: [ 30, 80 ], radius: [ 3.4, 0.3 ], over: 22, sway: 24, runs: 18, sides: 64, fine: 2, tile: 2, cords: { count: 7, depth: 0.2, run: 14, broken: 0.5 } } ) ),
	surfaces: {
		...GIANT.surfaces, leaf: { ...LEAVES, ages: [ [ 0.155, 0.165, 0.036 ], [ 0.08, 0.122, 0.024 ], [ 0.038, 0.076, 0.018 ], [ 0.13, 0.13, 0.026 ], [ 0.2, 0.1, 0.04 ], [ 0.1, 0.06, 0.035 ] ] },
		bark: { ...BARK, ages: [ [ 0.15, 0.108, 0.07 ], [ 0.15, 0.106, 0.069 ], [ 0.14, 0.096, 0.063 ], [ 0.108, 0.073, 0.048 ], [ 0.06, 0.042, 0.029 ], [ 0.026, 0.019, 0.014 ] ], relief: 0.03, weather: { damp: 0.5, algae: 0.5, lichen: 0.3 } },
	},
};

// ---- dinu, the mulberry of the god's daughters: "on it stands a mulberry, fifty feet round; its branches go four ways as roads do, its leaves are larger than a foot, red veins, yellow flowers and green cups". A mulberry (Morus alba) with the leaf made a foot long, on a stem that eight people span, and just four limbs, to the four quarters
const MULBERRY_OUTLINE = { widest: 0.32, base: 0.36, tip: 1, foot: 0.34 };
const MULBERRY_LEAF: Blade = {
	kind: 'blade', surface: 'leaf', length: 0.34, width: 0.25, outline: MULBERRY_OUTLINE, rows: 26, columns: 8, lean: - 0.4, bend: { arc: 0.35, weight: 1.2, limp: 0.1, wander: 0.06 }, fold: 0.18, cup: - 0.3, pucker: { count: 5, height: 0.05, climb: 0.9 }, margin: { kind: 'teeth', count: 13, depth: 0.075, uneven: 0.4 }, stalk: { length: 0.075, radius: 0.0022, surface: 'vein' }, tiles: 4, vary: 0.24,
};
const CUP_OUTLINE = { widest: 0.5, base: 0.7, tip: 0.6, foot: 0.4 }, SILK_OUTLINE = { widest: 0.62, base: 0.8, tip: 0.36, foot: 0.2 };
const SILK_FLOWER = blossom(
	{ kind: 'ring', count: [ 4, 4 ], even: true, member: { kind: 'blade', surface: 'yellow', length: 0.05, width: 0.042, outline: SILK_OUTLINE, rows: 7, columns: 4, bend: { arc: 0.5, wander: 0.08, twist: 0.2 }, cup: 0.4, wave: { count: 1.8, height: 0.07 }, vary: 0.14 }, rise: [ 0.85, 0.5 ], radius: [ 0.004, 0.004 ], size: [ 1.04, 0.95 ], age: [ 0.04, 0.34 ], vary: 0.12 },
	threads( [ 10, 14 ], 0.028, [ 1.5, 0.7 ], 'yellow' ), { kind: 'blade', surface: 'cup', length: 0.03, width: 0.017, outline: CUP_OUTLINE, rows: 4, columns: 2, bend: { arc: - 0.3 }, cup: 0.4, vary: 0.14 }, { length: 0.05, radius: [ 0.0022, 0.0028 ], surface: 'cup' },
);
const MULBERRY_SIDE: Shoot = {
	...SIDE, length: 0.44, radius: [ 0.0075, 0.0042 ], sides: 5, steps: 7, bare: 0.14, rank: 'alternate', count: 6, crowd: 1.1, angle: [ 1.1, 0.6 ], light: 0.7,
	member: bunch( [ one( MULBERRY_LEAF, { age: [ 0.22, 0.5 ], rise: [ 1.4, 1.1 ] } ), { kind: 'ring', count: [ 0, 1 ], member: SILK_FLOWER, rise: [ 1.1, 0.4 ], radius: [ 0.002, 0.002 ], size: [ 1.1, 0.8 ], age: [ 0.15, 0.4 ], vary: 0.2 } ], 'twig' ), terminal: { ...MULBERRY_LEAF, length: 0.2, width: 0.13 },
};
export const DINU: PlantNumbers = {
	...LAUREL, name: 'dinu', height: 20, fork: 5, stems: 1, clear: 7, limbs: { count: 4, even: true, angle: [ 0.98, 1.08 ], bare: 4.2, every: [ 2.5, 1.7 ], side: 0.6, fork: 0.85, turn: 0.26, orders: 3, rise: 0.06 },
	crown: { radius: 13.5, depth: 11.5, lobes: 60, lobe: [ 0.14, 0.22 ], flat: 0.58, uneven: 1.4 }, light: 300, step: 0.27, keep: 0.42, waver: 0.46, twig: 0.022, pipe: 1.84, ease: 1.2, tile: 0.8, swells: 1.6, flare: { by: 0.8, over: 1.2, roots: 6 }, relief: { across: 2.6, depth: 0.085, run: 2.6, broken: 1.1, fine: 0.034, wrung: 0.1 },
	dress: LAUREL.dress!.map( ( d ): Dress => ( { ...d, per: 300, girth: 0.5 } ) ),
	spray: { shoot: { ...LAUREL.spray.shoot, length: 0.9, radius: [ 0.0165, 0.0075 ], steps: 9, count: 5, member: MULBERRY_SIDE, terminal: MULBERRY_SIDE }, variants: 10, size: [ 0.75, 1.15 ], below: 0.062, share: 0.9, per: 1, out: 0.6, sky: 0.9, age: [ 0.3, 0.55 ] }, shade: 22,
	surfaces: {
		...LAUREL.surfaces,
		// (its red veins: what shows from the ground against the light)
		leaf: { ...LEAVES, ages: [ [ 0.19, 0.24, 0.045 ], [ 0.1, 0.165, 0.032 ], [ 0.05, 0.1, 0.024 ], [ 0.15, 0.14, 0.03 ], [ 0.26, 0.13, 0.04 ], [ 0.11, 0.06, 0.035 ] ], gloss: 0.5, shine: 0.25, share: 0.52, paint: { ...LEAVES.paint, outline: MULBERRY_OUTLINE, aspect: 1.36, pairs: 6, climb: 0.7, net: 34, quilt: 1, midrib: 0.045, size: 512 }, relief: 0.001, vein: [ 3.6, 0.42, 0.7 ] },
		vein: { ...TWIG, ages: [ [ 0.36, 0.06, 0.04 ], [ 0.33, 0.045, 0.034 ], [ 0.27, 0.036, 0.029 ], [ 0.19, 0.034, 0.025 ], [ 0.11, 0.028, 0.02 ], [ 0.05, 0.02, 0.015 ] ], gloss: 0.5, shine: 0.3 },
		twig: { ...TWIG, ages: [ [ 0.22, 0.16, 0.07 ], [ 0.2, 0.12, 0.062 ], [ 0.165, 0.092, 0.052 ], [ 0.13, 0.074, 0.045 ], [ 0.09, 0.054, 0.035 ], [ 0.05, 0.034, 0.024 ] ] },
		// its grain is red: old bark that has split along long lines, and the wood shows in them
		bark: { ...BARK, ages: [ [ 0.25, 0.185, 0.12 ], [ 0.235, 0.17, 0.11 ], [ 0.2, 0.14, 0.092 ], [ 0.16, 0.092, 0.06 ], [ 0.155, 0.03, 0.02 ], [ 0.1, 0.0115, 0.009 ] ], paint: { fibres: 20, long: 7, rough: 0.6, cracks: 0.7, fissures: 8, pits: 0.4, lines: { count: 5, strength: 0.4 }, size: 1024 }, relief: 0.01, mottle: 0.6, weather: { damp: 0.25, algae: 0.25, lichen: 0.3 } },
		yellow: petal( [ [ 0.72, 0.56, 0.07 ], [ 0.7, 0.48, 0.04 ], [ 0.64, 0.39, 0.03 ], [ 0.5, 0.26, 0.03 ], [ 0.28, 0.14, 0.03 ], [ 0.12, 0.07, 0.028 ] ], [ 1.05, 1, 0.5 ], SILK_OUTLINE, 1.2 ), cup: herb( [ [ 0.2, 0.32, 0.08 ], [ 0.14, 0.26, 0.07 ], [ 0.09, 0.19, 0.055 ], [ 0.13, 0.15, 0.045 ], [ 0.12, 0.08, 0.035 ], [ 0.06, 0.04, 0.025 ] ], CUP_OUTLINE, 1.76, { size: 64 } ),
	},
};

// ---- yaocao, the herb the god's daughter became: "on Guyao mountain the god's daughter died; her name was Nüshi, and she turned into the yao herb. Its leaves lie one on another, its flowers are yellow, its fruit is like the dodder's; who takes it is loved". The yellow poppy of the high snows (Meconopsis integrifolia): a seat of leaves laid one over another, and out of it flowers like bowls of silk that hang their heads
const LAID_OUTLINE = { widest: 0.62, base: 0.75, tip: 0.6, foot: 0.24 }, BOWL_OUTLINE = { widest: 0.62, base: 0.7, tip: 0.32, foot: 0.22 };
const LAID: Blade = { kind: 'blade', surface: 'leaf', length: 0.25, width: 0.066, outline: LAID_OUTLINE, rows: 22, columns: 8, bend: { arc: 0.6, weight: 0.35, limp: 0.35, wander: 0.04, twist: 0.16 }, fold: 0.24, cup: 0.4, wave: { count: 2.4, height: 0.06 }, tiles: 4, vary: 0.13 };
const BOWL_PETAL: Blade = { kind: 'blade', surface: 'silk', length: 0.07, width: 0.068, outline: BOWL_OUTLINE, rows: 18, columns: 14, bend: { arc: - 0.85, limp: 0.1, wander: 0.05, twist: 0.12 }, cup: 0.42, wave: { count: 2.4, height: 0.07 }, pucker: { count: 6, height: 0.03, climb: 2.4 }, crumple: { height: 0.028, size: 0.3, from: 0.45 }, vary: 0.1 };
const BOWL_HEART: Turned = { kind: 'turned', surface: 'heart', length: 0.02, radius: 0.0062, section: [ [ 0, 0.5 ], [ 0.3, 1 ], [ 0.62, 0.8 ], [ 0.76, 0.42 ], [ 0.86, 0.62 ], [ 1, 0 ] ], rows: 2, sides: 12, vary: 0.1 };
/** a stem that bows its head: the flower looks at the ground before it, as she would */
const BOWED = ( length: number, radius: number ): Pick<Shoot, 'length' | 'radius' | 'surface' | 'sides' | 'steps' | 'bend' | 'vary'> => ( { length, radius: [ radius, radius * 0.72 ], surface: 'stalk', sides: 9, steps: 34, bend: { arc: 1.75, limp: 2.6, wander: 0.06 }, vary: 0.12 } );
const SILK_BOWL: Shoot = stalk( { ...BOWED( 0.5, 0.0042 ), terminal: { kind: 'cluster', rings: [
	{ kind: 'ring', count: [ 4, 4 ], even: true, member: BOWL_PETAL, rise: [ 0.72, 0.68 ], radius: [ 0.005, 0.005 ], size: [ 1, 1 ], age: [ 0.04, 0.16 ], vary: 0.08 }, { kind: 'ring', count: [ 4, 5 ], even: true, member: BOWL_PETAL, rise: [ 0.5, 0.44 ], radius: [ 0.006, 0.006 ], drop: [ 0.002, 0.003 ], size: [ 1.06, 1.02 ], age: [ 0.1, 0.26 ], vary: 0.1 },
	one( BOWL_HEART ), stamens( [ 46, 60 ], 0.024, [ 1.35, 0.55 ], 'thread' ),
] } } );
/** one that has flowered: its fruit in a round knot, like the dodder's */
const PAST: Shoot = stalk( { ...BOWED( 0.36, 0.0036 ), bend: { arc: 0.7, limp: 2, wander: 0.08 }, terminal: { kind: 'ring', count: [ 14, 22 ], member: stalk( { length: 0.008, radius: [ 0.0007, 0.0009 ], surface: 'stalk', sides: 4, steps: 2, vary: 0.2, terminal: { kind: 'turned', surface: 'fruit', length: 0.0115, radius: 0.0064, section: [ [ 0, 0.2 ], [ 0.12, 0.68 ], [ 0.45, 1 ], [ 0.8, 0.8 ], [ 0.96, 0.32 ], [ 1, 0 ] ], rows: 2, sides: 12, vary: 0.2 } } ), rise: [ 1.5, - 0.5 ], radius: [ 0.001, 0.003 ], size: [ 1.05, 0.8 ], age: [ 0.15, 0.6 ], vary: 0.16 } } );
export const YAOCAO: PlantNumbers = clump( 'yaocao', [
	{ kind: 'ring', count: [ 26, 34 ], member: LAID, rise: [ 1.36, 0.08 ], open: 0.75, radius: [ 0.004, 0.028 ], drop: [ - 0.012, 0.012 ], size: [ 0.46, 1.08 ], age: [ 0.1, 0.5 ], vary: 0.14 },
	{ kind: 'ring', count: [ 3, 5 ], member: SILK_BOWL, rise: [ 1.5, 1.28 ], radius: [ 0.002, 0.012 ], size: [ 1.08, 0.74 ], age: [ 0.2, 0.34 ], vary: 0.16 },
	{ kind: 'ring', count: [ 1, 2 ], member: PAST, rise: [ 1.36, 1.16 ], radius: [ 0.008, 0.014 ], size: [ 1, 0.8 ], age: [ 0.3, 0.5 ], vary: 0.2 },
], {
	leaf: herb( [ [ 0.32, 0.38, 0.15 ], [ 0.2, 0.29, 0.11 ], [ 0.105, 0.2, 0.08 ], [ 0.16, 0.19, 0.06 ], [ 0.26, 0.2, 0.07 ], [ 0.12, 0.08, 0.04 ] ], LAID_OUTLINE, 3.8, { veins: 'parallel', pairs: 7, midrib: 0.05, tiles: 4 }, { gloss: 0.62, shine: 0.2, pale: 1.2, vein: [ 1.4, 1.3, 1.3 ] } ), stalk: stem( [ [ 0.32, 0.36, 0.13 ], [ 0.26, 0.31, 0.105 ], [ 0.2, 0.25, 0.085 ], [ 0.2, 0.17, 0.065 ], [ 0.14, 0.095, 0.045 ], [ 0.07, 0.05, 0.03 ] ] ),
	silk: petal( [ [ 0.82, 0.74, 0.26 ], [ 0.82, 0.68, 0.17 ], [ 0.79, 0.58, 0.1 ], [ 0.62, 0.38, 0.06 ], [ 0.36, 0.19, 0.045 ], [ 0.15, 0.085, 0.03 ] ], [ 1.05, 1, 0.62 ], BOWL_OUTLINE, 1.03, { share: 0.62, gloss: 0.4, shine: 0.4, relief: 0.0003, vein: [ 0.92, 0.85, 0.8 ], glow: { colour: [ 1, 0.78, 0.28 ], strength: 0.00175, all: 1, veins: - 0.4, inside: 0.4 } } ),
	heart: berry( [ [ 0.24, 0.34, 0.1 ], [ 0.2, 0.3, 0.09 ], [ 0.17, 0.25, 0.075 ], [ 0.16, 0.17, 0.06 ], [ 0.12, 0.09, 0.045 ], [ 0.06, 0.045, 0.03 ] ], [ 0.6, 1, 0.3 ], { gloss: 0.5, shine: 0.3 } ), thread: { ...POLLEN, gloss: 0.5, shine: 0.3 }, pollen: POLLEN,
	fruit: berry( [ [ 0.6, 0.5, 0.2 ], [ 0.58, 0.4, 0.12 ], [ 0.48, 0.26, 0.07 ], [ 0.33, 0.15, 0.045 ], [ 0.17, 0.08, 0.03 ], [ 0.08, 0.04, 0.02 ] ], [ 1, 0.65, 0.25 ] ),
}, { crowns: [ 1, 1 ] } );

// ---- denglin, the wood of Kuafu's staff: he ran after the sun and died of thirst; "he let go of his staff, and it turned into the wood of Deng". Old readers take it for a wood of peaches. The old peach, grown up: its stem still the staff, straight, bare and leaning as it was let go, over twice as high, in flower and in fruit at once, for whoever is thirsty
const STAFF_PEACH = PEACHES.dress![ 0 ];
export const DENGLIN: PlantNumbers = {
	...PEACH, name: 'denglin', height: 9.8, fork: 3.9, crook: { lean: 0.3, swing: 0.1, turns: 0.6 }, limbs: { ...PEACH.limbs!, count: 5, angle: [ 0.35, 1.25 ], bare: 1.1, every: [ 1.25, 0.8 ], orders: 3 },
	crown: { radius: 5.4, depth: 5.2, lobes: 48, lobe: [ 0.15, 0.25 ], flat: 0.52, uneven: 0.8 }, light: 170, step: 0.115, keep: 0.38, waver: 0.56, twig: 0.0064, pipe: 1.97, flare: { by: 0.8, over: 0.45, roots: 5 }, relief: { across: 11, depth: 0.022, run: 0.36, broken: 1.2, fine: 0.012 },
	spray: { ...PEACH.spray, below: 0.0145, per: 2 }, dress: [ { ...STAFF_PEACH, per: 1.8, size: [ 0.85, 1.3 ], age: [ 0.5, 0.8 ] }, ...PEACH.dress! ],
	surfaces: { ...PEACH.surfaces, peach: { ...PEACHES.surfaces.peach as Rind, ages: [ [ 0.4, 0.42, 0.14 ], [ 0.56, 0.42, 0.14 ], [ 0.6, 0.31, 0.13 ], [ 0.56, 0.13, 0.085 ], [ 0.42, 0.045, 0.05 ], [ 0.24, 0.028, 0.035 ] ] } },
};

// ---- fengmu, the maple of Chiyou's shackles: "on Song mountain there is a red snake; there is a tree, its name the feng. The feng is what Chiyou threw off, his fetters". What the old texts call feng is the sweet gum (Liquidambar formosana), whose leaf has three fingers. The maple, three times as high: its stem two iron-dark strands wrung round one another like a chain drawn tight, rust in its cracks, its leaves the red of what was on them
const MAPLE_SPRAY = MAPLE.spray.shoot, MAPLE_SIDE = MAPLE_SPRAY.member as Shoot, FINGER = ( MAPLE_SIDE.member as Shoot ).member as Blade;
const GUM_FINGER: Blade = { ...FINGER, length: 0.092, width: 0.04 };
const GUM_LEAF = hand( GUM_FINGER, 0.07, 1, { surface: 'twig', radius: [ 0.0011, 0.0008 ], sides: 3, steps: 5, bend: { arc: 0.5, weight: 1, wander: 0.1 }, angle: [ 1.1, 0.95 ] } );
const GUM_SIDE: Shoot = { ...MAPLE_SIDE, length: 0.26, radius: [ 0.0026, 0.0014 ], count: 5, member: GUM_LEAF };
export const FENGMU: PlantNumbers = {
	...MAPLE, name: 'fengmu', height: 15.5, fork: 4.6, crook: { lean: 0.12, swing: 0.3, turns: 1.1 }, limbs: { count: 5, angle: [ 0.3, 1.2 ], bare: 1.9, every: [ 2, 1.3 ], side: 0.46, fork: 0.85, turn: 0.42, orders: 3, rise: 0.06 },
	crown: { radius: 7.6, depth: 9.6, lobes: 48, lobe: [ 0.16, 0.26 ], flat: 0.5, uneven: 1.1 }, light: 190, step: 0.17, keep: 0.4, waver: 0.55, twig: 0.0105, pipe: 1.93, tile: 0.5, swells: 1.1, flare: { by: 0.9, over: 0.8, roots: 5 }, relief: { across: 1.5, depth: 0.2, run: 3.4, broken: 0.35, fine: 0.017, wrung: 1.25 }, age: [ 0.55, 0.42 ],
	spray: { ...MAPLE.spray, hue: 0.35, shoot: { ...MAPLE_SPRAY, length: 0.62, radius: [ 0.0062, 0.0028 ], member: GUM_SIDE }, below: 0.026, size: [ 0.8, 1.2 ], age: [ 0.26, 0.52 ] }, shade: 24, dress: undefined,
	surfaces: {
		leaf: { ...MAPLE.surfaces.leaf as Sheet, ages: [ [ 0.24, 0.02, 0.03 ], [ 0.3, 0.0145, 0.022 ], [ 0.38, 0.0135, 0.016 ], [ 0.42, 0.03, 0.016 ], [ 0.24, 0.035, 0.022 ], [ 0.09, 0.026, 0.02 ] ], through: [ 1.55, 0.7, 0.5 ] },
		twig: { ...MAPLE.surfaces.twig as Rind, ages: [ [ 0.14, 0.03, 0.028 ], [ 0.11, 0.028, 0.026 ], [ 0.075, 0.028, 0.025 ], [ 0.055, 0.028, 0.024 ], [ 0.04, 0.026, 0.022 ], [ 0.026, 0.019, 0.017 ] ] },
		bark: { ...BARK, ages: [ [ 0.088, 0.08, 0.078 ], [ 0.07, 0.063, 0.062 ], [ 0.05, 0.045, 0.045 ], [ 0.04, 0.032, 0.031 ], [ 0.09, 0.032, 0.014 ], [ 0.13, 0.034, 0.01 ] ], gloss: 0.5, shine: 0.45, paint: { fibres: 26, long: 7, rough: 0.55, cracks: 0.9, fissures: 7, pits: 0.5, size: 1024 }, relief: 0.009, mottle: 0.4, weather: undefined },
	},
};

// ---- dijun's bamboo: "south of the hill the bamboos of the god Jun grow; one is large enough to make a boat". The timber bamboo, seventy metres high, its canes as wide as a boat is, each length between two joints one hull
const BAMBOO = TIMBER_BAMBOO as Extract<PlantNumbers, { habit: 'clump' }>, CANES = BAMBOO.rings[ 0 ], SLIM = CANES.member as Shoot;
/** all of a bamboo's branch so many times as large, its small parts less than its length: what bears four times as much has more leaves too */
const larger = ( q: Shoot, by: number, leaf: number, more: number ): Shoot => ( {
	...q, length: q.length * by, radius: [ q.radius[ 0 ] * by, q.radius[ 1 ] * by ], count: Math.round( q.count * more ), joints: q.joints && { ...q.joints, every: q.joints.every * by },
	member: q.member?.kind === 'shoot' ? larger( q.member, Math.sqrt( by * leaf ), leaf, Math.sqrt( more ) ) : q.member?.kind === 'blade' ? { ...q.member, length: q.member.length * leaf, width: q.member.width * leaf } : q.member,
	terminal: typeof q.terminal === 'object' && q.terminal.kind === 'shoot' ? larger( q.terminal, Math.sqrt( by * leaf ), leaf, 1 ) : q.terminal,
} );
const FEW_BRANCHES = SLIM.member as Shoot, AT_JOINT = FEW_BRANCHES.terminal as Extract<Shoot[ 'terminal' ], { kind: 'ring' }>;
export const DIJUN: PlantNumbers = {
	...BAMBOO, name: 'dijun', spread: 0.4,
	rings: [ { ...CANES, count: [ 5, 7 ], radius: [ 0.9, 7.4 ], drop: [ 0.2, 0.4 ], member: {
		...SLIM, length: 47, radius: [ 0.62, 0.05 ], tile: 1.6, sides: 56, steps: 120, cane: { ...SLIM.cane!, joint: 3.4, ridge: 0.06 }, bend: { arc: 0.1, weight: 0.42, limp: 2, wander: 0.04, waves: 1.4 },
		member: { ...FEW_BRANCHES, length: 0.05, radius: [ 0.05, 0.05 ], terminal: { ...AT_JOINT, count: [ 4, 6 ], rise: [ 1.3, 0.5 ], radius: [ 0.01, 0.03 ], member: larger( AT_JOINT.member as Shoot, 5, 3.2, 2.8 ) } }, terminal: larger( SLIM.terminal as Shoot, 6, 3.2, 2.8 ), bare: 0.36,
	} } ],
	surfaces: { ...BAMBOO.surfaces, cane: { ...BAMBOO.surfaces.cane as Rind, ages: [ [ 0.5, 0.58, 0.46 ], [ 0.17, 0.29, 0.1 ], [ 0.085, 0.18, 0.07 ], [ 0.14, 0.19, 0.06 ], [ 0.33, 0.26, 0.09 ], [ 0.26, 0.2, 0.12 ] ], relief: 0.0006 } },
};

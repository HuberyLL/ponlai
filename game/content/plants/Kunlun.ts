// What the Shanhaijing has growing on Kunlun, the mountain the gods come down by: the tree that
// bears jade, the tree that does not die, and the tree of grain. Of the first two the book gives
// little more than the name; what is added comes from real plants, named over each.
//
// The rest of the book's plants: Classics.ts, Legends.ts.
import type { Blade, PlantNumbers, Rind, Sheet, Shoot, Turned } from '../../../packages/render/plants.ts';
import { UMBRELLA_TREE } from './GreatTrees.ts';
import { WISTERIA } from './OldTrees.ts';
import { bunch, clump, herb, one, stem } from './Parts.ts';
import { stalk } from './Stalk.ts';
import { LAUREL_TREE } from './Trees.ts';

type Branched = Extract<PlantNumbers, { habit: 'branched' }>;
const LAUREL = LAUREL_TREE as Branched, ROOFED = UMBRELLA_TREE as Branched, HUNG = WISTERIA as Branched;
const LEAVES = LAUREL.surfaces.leaf as Sheet, TWIG = LAUREL.surfaces.twig as Rind, BARK = LAUREL.surfaces.bark as Rind;

// ---- langgan: "north of the Opening Light are the tree of pearls, the tree of veined jade, the tree of red jade and the tree that does not die"; "on the clothes-tree sits one with three heads and watches the langgan". Old readers say its fruit is like beads of blue-green jade. A small tree with a wisteria's fall, its wood as smooth as a carved thing, and for flowers strings of beads, milk-white where they hang on, deep blue-green at the end
const SLIP_OUTLINE = { widest: 0.38, base: 0.55, tip: 1.05, foot: 0.05 };
const SLIP: Blade = { kind: 'blade', surface: 'leaf', length: 0.092, width: 0.023, outline: SLIP_OUTLINE, rows: 9, columns: 4, bend: { arc: 0.5, weight: 0.8, limp: 0.2, wander: 0.05, twist: 0.3 }, fold: 0.3, cup: - 0.2, stalk: { length: 0.009, radius: 0.0008, surface: 'twig' }, tiles: 4, vary: 0.24 };
const BEAD: Turned = { kind: 'turned', surface: 'jade', length: 0.058, radius: 0.0295, section: [ [ 0, 0.06 ], [ 0.03, 0.34 ], [ 0.12, 0.65 ], [ 0.28, 0.9 ], [ 0.5, 1 ], [ 0.72, 0.9 ], [ 0.88, 0.65 ], [ 0.97, 0.34 ], [ 1, 0.06 ] ], rows: 1, sides: 14, vary: 0.24 };
/** a string of beads, the largest near its end */
const BEADS: Shoot = { kind: 'shoot', length: 0.78, radius: [ 0.0024, 0.0016 ], surface: 'twig', sides: 4, steps: 20, bend: { weight: 9, limp: - 0.75, wander: 0.04 }, bare: 0.2, rank: 'alternate', count: 10, crowd: 1, outline: { widest: 0.76, base: 0.5, tip: 0.35, foot: 0.26, end: 0.55 }, angle: [ 0.02, 0.02 ], member: BEAD, vary: 0.05, aged: 0.68 };
const DROPS = ( long: number ): Shoot => ( { ...BEADS, length: BEADS.length * long, count: Math.round( BEADS.count * long ), steps: Math.max( 8, Math.round( BEADS.steps * long ) ) } );
const JADE_SPRAY: Shoot = {
	...HUNG.spray.shoot, length: 0.46, radius: [ 0.0058, 0.0024 ], bend: { wander: 0.24, waves: 1.4, weight: 0.7 }, bare: 0.1, count: 7, angle: [ 1.1, 0.7 ], light: 0.4, missing: 0.04, vary: 0.24,
	member: bunch( [ { kind: 'ring', count: [ 0, 1 ], member: DROPS( 0.9 ), rise: [ 0.3, - 0.3 ], radius: [ 0.001, 0.001 ], size: [ 1.15, 0.5 ], age: [ 0.1, 0.16 ], vary: 0.24 }, { kind: 'ring', count: [ 7, 10 ], member: SLIP, rise: [ 1.3, 0.3 ], radius: [ 0.001, 0.0016 ], size: [ 1.1, 0.7 ], age: [ 0.1, 0.45 ], vary: 0.22 } ], 'twig' ), terminal: DROPS( 1.25 ),
};
export const LANGGAN: PlantNumbers = {
	...LAUREL, name: 'langgan', height: 6.4, fork: 1.5, stems: 2, apart: 0.5, crook: { lean: 0.22, swing: 0.34, turns: 0.8 }, limbs: { count: 4, angle: [ 0.25, 1.05 ], bare: 0.9, every: [ 0.95, 0.6 ], side: 0.45, fork: 0.8, turn: 0.4, orders: 2, rise: 0.03 },
	crown: { radius: 3.3, depth: 3.8, lobes: 24, lobe: [ 0.18, 0.3 ], flat: 0.5, uneven: 0.6 }, light: 90, step: 0.1, keep: 0.42, waver: 0.5, rise: 0, twig: 0.0062, pipe: 1.98, ease: 0.45, tile: 0.6, flare: { by: 0.6, over: 0.3, roots: 5 }, relief: { across: 7, depth: 0.012, run: 0.9, broken: 0.1, fine: 0.012, wrung: 0.7 }, dress: undefined,
	spray: { shoot: JADE_SPRAY, plumb: true, variants: 6, size: [ 0.8, 1.15 ], below: 0.0105, share: 0.085, per: 1, out: 0.6, sky: 1, age: [ 0.24, 0.4 ] }, shade: 40,
	surfaces: {
		jade: { kind: 'rind', ages: [ [ 0.6, 0.66, 0.55 ], [ 0.27, 0.47, 0.34 ], [ 0.075, 0.27, 0.19 ], [ 0.024, 0.15, 0.135 ], [ 0.012, 0.075, 0.1 ], [ 0.008, 0.032, 0.052 ] ], gloss: 0.1, shine: 0.7, paint: { fibres: 6, long: 1.6, rough: 0.2, size: 128 }, relief: 0.00004, mottle: 0.4, flesh: { share: 0.6, deep: 0.01, tint: [ 0.3, 1, 0.68 ] }, glow: { colour: [ [ 0.5, 0.9, 0.7 ], [ 0.3, 0.9, 0.62 ], [ 0.12, 0.8, 0.56 ], [ 0.05, 0.55, 0.5 ], [ 0.02, 0.3, 0.36 ], [ 0, 0.1, 0.14 ] ], strength: 0.002, all: 1, inside: 0.6 } },
		leaf: { ...LEAVES, ages: [ [ 0.4, 0.5, 0.27 ], [ 0.23, 0.36, 0.17 ], [ 0.12, 0.235, 0.105 ], [ 0.2, 0.26, 0.11 ], [ 0.4, 0.38, 0.22 ], [ 0.24, 0.2, 0.13 ] ], through: [ 0.9, 1.15, 0.8 ], share: 0.62, gloss: 0.24, shine: 0.55, pale: 1.1, paint: { ...LEAVES.paint, outline: SLIP_OUTLINE, aspect: 4, pairs: 8, spots: 0 }, vein: [ 1.3, 1.2, 1.25 ] },
		twig: { ...TWIG, ages: [ [ 0.36, 0.46, 0.32 ], [ 0.3, 0.41, 0.29 ], [ 0.24, 0.34, 0.25 ], [ 0.18, 0.27, 0.205 ], [ 0.12, 0.185, 0.15 ], [ 0.07, 0.11, 0.09 ] ], gloss: 0.3, shine: 0.5 },
		// (what has grown for a thousand years under everybody's hands: worn as smooth as a carving, with the clouds in it that jade has)
		bark: { kind: 'rind', ages: [ [ 0.46, 0.52, 0.41 ], [ 0.38, 0.46, 0.35 ], [ 0.28, 0.37, 0.28 ], [ 0.19, 0.285, 0.215 ], [ 0.12, 0.2, 0.155 ], [ 0.065, 0.12, 0.1 ] ], gloss: 0.2, shine: 0.55, paint: { fibres: 10, long: 5, rough: 0.4, cracks: 0.15, fissures: 3, lines: { count: 4, strength: 0.5 }, size: 1024 }, relief: 0.0008, mottle: 0.75, flesh: { share: 0.5, deep: 0.02, tint: [ 0.45, 1, 0.7 ] } },
	},
};

// ---- busi, the tree that does not die: the book gives its name and its place, no more, and elsewhere a people whom its sweet wood keeps from dying. The dragon tree of Socotra (Dracaena cinnabari), which looks as old as anything alive: a stem wound like wrung cloth, limbs that fork and fork again and hold up one round roof, and not one dead leaf in it. Where the stem has split it weeps, and the drops are what the immortals come for
const EVERGREEN_OUTLINE = { widest: 0.16, base: 0.5, tip: 1, foot: 0.72 };
const EVERGREEN: Blade = { kind: 'blade', surface: 'sword', length: 0.5, width: 0.034, outline: EVERGREEN_OUTLINE, rows: 9, columns: 4, bend: { arc: 0.24, weight: 0.24, limp: 0.4, wander: 0.05, twist: 0.2 }, fold: 0.5, ages: { tip: 0.06 }, tiles: 4, vary: 0.16 };
const TUFT: Shoot = stalk( { length: 0.15, radius: [ 0.03, 0.026 ], surface: 'twig', tile: 0.12, sides: 9, steps: 4, joints: { every: 0.024, depth: 0.08 }, bend: { arc: - 0.2, weight: - 0.6 }, vary: 0.2, terminal: { kind: 'ring', count: [ 40, 50 ], member: EVERGREEN, rise: [ 1.5, - 0.1 ], open: 0.9, radius: [ 0.002, 0.026 ], drop: [ - 0.01, 0.09 ], size: [ 0.62, 1.05 ], age: [ 0.1, 0.52 ], vary: 0.16 } } );
/** a drop of its sap, as large as a hand's hollow, run together under the split it came from */
const TEAR: Turned = { kind: 'turned', surface: 'sap', length: 0.075, radius: 0.017, section: [ [ 0, 0.05 ], [ 0.12, 0.2 ], [ 0.42, 0.42 ], [ 0.7, 0.9 ], [ 0.83, 1 ], [ 0.94, 0.72 ], [ 1, 0 ] ], rows: 3, sides: 18, bend: { weight: 1.6, limp: - 0.6 }, vary: 0.4 };
export const BUSI: PlantNumbers = {
	...ROOFED, name: 'busi', height: 11.5, fork: 4.4, stems: 1, crook: { lean: 0.08, swing: 0.16, turns: 0.7 }, limbs: { count: 3, angle: [ 0.5, 0.85 ], bare: 0.75, every: [ 0.95, 0.62 ], side: 0.8, fork: 0.6, turn: 0.5, orders: 4, rise: 0.07 },
	crown: { radius: 6.2, depth: 4.6, lobes: 40, lobe: [ 0.14, 0.18 ], flat: 0.7, uneven: 0.05 }, light: 60, step: 0.17, keep: 0.8, waver: 0.26, rise: 0.12, twig: 0.034, pipe: 2.12, ease: 0.8, tile: 0.95, swells: 1.8, flare: { by: 0.7, over: 0.9, roots: 6 }, relief: { across: 2.6, depth: 0.11, run: 2.6, broken: 0.3, fine: 0.032, wrung: 0.62 }, age: [ 0.6, 0.3 ],
	dress: [ { member: bunch( [ { kind: 'ring', count: [ 1, 4 ], member: TEAR, rise: [ 0.1, - 0.5 ], radius: [ 0, 0.03 ], size: [ 1.3, 0.4 ], age: [ 0.15, 0.6 ], vary: 0.4 } ], 'twig' ), repeat: 10, per: 9, girth: 0.6, to: 0.9, slant: [ - 0.3, 0.1 ], size: [ 0.6, 1.5 ], age: [ 0.2, 0.5 ], stands: { over: 0.55, share: 0.3 } } ],
	spray: { shoot: TUFT, hue: 0.12, variants: 8, size: [ 0.85, 1.2 ], below: 0.036, share: 0.1, per: 1, out: 0.5, sky: 0.6, age: [ 0.24, 0.36 ] }, shade: 60,
	surfaces: {
		sword: herb( [ [ 0.26, 0.36, 0.17 ], [ 0.13, 0.225, 0.115 ], [ 0.055, 0.125, 0.075 ], [ 0.045, 0.095, 0.062 ], [ 0.06, 0.085, 0.05 ], [ 0.07, 0.07, 0.045 ] ], EVERGREEN_OUTLINE, 14.7, { veins: 'parallel', pairs: 12, quilt: 0, size: 512, tiles: 4 }, { gloss: 0.36, shine: 0.5, relief: 0.0002 } ),
		twig: { ...TWIG, ages: [ [ 0.32, 0.31, 0.26 ], [ 0.29, 0.275, 0.23 ], [ 0.25, 0.23, 0.19 ], [ 0.19, 0.17, 0.142 ], [ 0.12, 0.105, 0.088 ], [ 0.06, 0.05, 0.043 ] ], gloss: 0.7, shine: 0.2 },
		bark: { ...BARK, ages: [ [ 0.4, 0.375, 0.32 ], [ 0.35, 0.32, 0.27 ], [ 0.28, 0.25, 0.208 ], [ 0.2, 0.17, 0.138 ], [ 0.12, 0.09, 0.07 ], [ 0.055, 0.032, 0.024 ] ], gloss: 0.62, shine: 0.25, paint: { fibres: 30, long: 12, rough: 0.5, cracks: 0.6, fissures: 6, pits: 0.3, size: 1024 }, relief: 0.005, mottle: 0.4, weather: { damp: 0.2, algae: 0.1, lichen: 0.35 } },
		sap: { kind: 'rind', ages: [ [ 0.9, 0.46, 0.08 ], [ 0.85, 0.26, 0.035 ], [ 0.7, 0.1, 0.02 ], [ 0.46, 0.035, 0.015 ], [ 0.2, 0.016, 0.012 ], [ 0.07, 0.01, 0.008 ] ], gloss: 0.06, shine: 0.75, paint: { fibres: 6, long: 1, rough: 0.1, size: 64 }, relief: 0, mottle: 0.2, flesh: { share: 0.9, deep: 0.03, tint: [ 1, 0.3, 0.08 ] }, glow: { colour: [ [ 1, 0.5, 0.1 ], [ 1, 0.34, 0.05 ], [ 1, 0.16, 0.025 ], [ 0.6, 0.05, 0.01 ], [ 0.2, 0.01, 0 ], [ 0, 0, 0 ] ], strength: 0.05, all: 1, inside: 0.5 } },
	},
};

// ---- muhe, the tree of grain: "on Kunlun is the tree of grain, five fathoms long and five spans round". The oldest grain of the north is the foxtail millet (Setaria italica), and its sign, 禾, is a stalk with its ear bowed over: one such stalk, ten metres high, as thick as a man, its ear as long as a boat, gold, every grain with its bristles in the light
const STRAP_OUTLINE = { widest: 0.2, base: 0.42, tip: 1.05, foot: 0.72 };
const STRAP: Blade = { kind: 'blade', surface: 'strap', length: 4.3, width: 0.36, outline: STRAP_OUTLINE, rows: 60, columns: 12, bend: { arc: 0.5, weight: 1.1, limp: 0.7, wander: 0.07, waves: 1.3, twist: 0.5 }, fold: 0.34, cup: - 0.24, wave: { count: 7, height: 0.1 }, ages: { tip: 0.34, edge: 0.06, from: 0.55 }, torn: { count: 0.8, depth: 0.5 }, rib: { radius: 0.014, surface: 'culm' }, tiles: 4, vary: 0.18 };
const GRAIN: Turned = { kind: 'turned', surface: 'grain', length: 0.046, radius: 0.0175, section: [ [ 0, 0.3 ], [ 0.12, 0.72 ], [ 0.45, 1 ], [ 0.8, 0.72 ], [ 1, 0 ] ], rows: 2, sides: 10, lobes: { count: 2, depth: 0.08 }, vary: 0.14 };
const BRISTLE: Shoot = stalk( { length: 0.26, radius: [ 0.0014, 0.0005 ], surface: 'bristle', sides: 3, steps: 6, bend: { arc: 0.3, wander: 0.16 }, vary: 0.3 } );
/** one of the ear's knots: grains close round a short stem, long bristles out between them */
const KNOT: Shoot = {
	kind: 'shoot', length: 0.36, radius: [ 0.01, 0.003 ], surface: 'culm', sides: 5, steps: 5, bend: { arc: 0.2, wander: 0.1 }, bare: 0.12, rank: 'spiral', count: 34, crowd: 1, outline: { widest: 0.4, base: 0.3, tip: 0.3, foot: 0.85, end: 0.75 }, angle: [ 1.15, 0.5 ], vary: 0.16, terminal: GRAIN,
	member: bunch( [ one( GRAIN, { age: [ 0.3, 0.5 ], vary: 0.2 } ), { kind: 'ring', count: [ 1, 2 ], member: BRISTLE, rise: [ 1.3, 0.8 ], radius: [ 0.001, 0.002 ], size: [ 1.1, 0.8 ], age: [ 0.3, 0.6 ], vary: 0.3 } ], 'culm' ),
};
const EAR: Shoot = {
	kind: 'shoot', length: 4.8, radius: [ 0.085, 0.02 ], surface: 'culm', tile: 0.3, sides: 12, steps: 70, bend: { arc: 0.5, weight: 2.7, limp: - 0.15, wander: 0.1, waves: 1.2 }, bare: 0.12, rank: 'spiral', count: 370, crowd: 1, outline: { widest: 0.36, base: 0.35, tip: 0.55, foot: 0.6, end: 0.4 }, angle: [ 1.35, 0.7 ], light: 0,
	member: KNOT, few: { count: 9, age: [ 0.28, 0.62 ] }, terminal: true, vary: 0.14,
};
const CULM: Shoot = {
	kind: 'shoot', length: 9.6, radius: [ 0.4, 0.11 ], surface: 'culm', tile: 0.7, sides: 60, steps: 110, joints: { every: 1.25, depth: 0.09 }, bend: { arc: 0.16, weight: 0.22, limp: 1.4, wander: 0.05, waves: 1.3 }, bare: 0.1, rank: 'alternate', count: 9, crowd: 1, outline: { widest: 0.45, base: 0.4, tip: 0.5, foot: 0.72, end: 0.6 }, angle: [ 0.62, 0.42 ],
	member: STRAP, terminal: EAR, vary: 0.12, aged: 0.06,
};
export const MUHE: PlantNumbers = clump( 'muhe', [
	{ kind: 'ring', count: [ 1, 1 ], member: CULM, rise: [ 1.54, 1.5 ], radius: [ 0, 0 ], drop: [ 0.06, 0.06 ], size: [ 1, 1 ], age: [ 0.46, 0.52 ], vary: 0.06 },
	// (younger stalks from the same foot, as any grain has)
	{ kind: 'ring', count: [ 2, 3 ], member: { ...CULM, radius: [ 0.32, 0.09 ] }, rise: [ 1.42, 1.3 ], radius: [ 0.62, 0.72 ], drop: [ 0.05, 0.05 ], size: [ 0.74, 0.5 ], age: [ 0.4, 0.5 ], vary: 0.1 },
	{ kind: 'ring', count: [ 5, 8 ], member: { ...STRAP, rib: undefined }, rise: [ 1.2, 0.5 ], radius: [ 0.4, 0.7 ], size: [ 0.55, 0.85 ], age: [ 0.5, 0.88 ], vary: 0.26 },
], {
	strap: herb( [ [ 0.21, 0.31, 0.06 ], [ 0.13, 0.22, 0.042 ], [ 0.085, 0.155, 0.034 ], [ 0.24, 0.23, 0.055 ], [ 0.44, 0.31, 0.11 ], [ 0.24, 0.165, 0.075 ] ], STRAP_OUTLINE, 11.3, { veins: 'parallel', pairs: 26, quilt: 0, midrib: 0.05, size: 1024, tiles: 4 }, { gloss: 0.5, relief: 0.0012 } ),
	culm: stem( [ [ 0.27, 0.36, 0.1 ], [ 0.22, 0.29, 0.075 ], [ 0.21, 0.235, 0.065 ], [ 0.33, 0.27, 0.085 ], [ 0.37, 0.27, 0.12 ], [ 0.2, 0.15, 0.08 ] ], { gloss: 0.4, shine: 0.4, paint: { fibres: 34, long: 22, rough: 0.35, pits: 0.1, size: 512 }, relief: 0.0008, mottle: 0.3 } ),
	grain: { kind: 'rind', ages: [ [ 0.42, 0.42, 0.08 ], [ 0.6, 0.38, 0.045 ], [ 0.62, 0.29, 0.024 ], [ 0.48, 0.19, 0.018 ], [ 0.4, 0.2, 0.06 ], [ 0.2, 0.12, 0.06 ] ], gloss: 0.3, shine: 0.5, paint: { fibres: 7, long: 4, rough: 0.3, size: 64 }, relief: 0.0001, mottle: 0.2, flesh: { share: 0.4, deep: 0.004, tint: [ 1, 0.7, 0.25 ] } },
	bristle: stem( [ [ 0.52, 0.46, 0.13 ], [ 0.62, 0.42, 0.085 ], [ 0.62, 0.34, 0.055 ], [ 0.5, 0.25, 0.05 ], [ 0.4, 0.24, 0.1 ], [ 0.2, 0.13, 0.07 ] ], { gloss: 0.35, shine: 0.5, flesh: { share: 0.6, deep: 0.003, tint: [ 1, 0.75, 0.3 ] } } ),
} );

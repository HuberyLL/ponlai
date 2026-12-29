// What a garden of those who cultivate grows for their pills, and no other garden has. Each is a real herb in
// all but one thing, and that one thing is what it is grown for: a point of light on every leaflet, down like
// frost, veins that carry fire. The light is little and lies in lines, points and tips; by day most of
// it is not seen, and the herb is told by its colour and its shape.
//
// First the two that fill the beds, then those of which there is one.
import type { Blade, Cluster, Glow, PlantNumbers, Rind, Shoot, Turned } from '../../../packages/render/plants.ts';
import { POLLEN, petal, stamens } from './Blossom.ts';
import { BERRY, GREEN_STEM, berry, bunch, clump, hand, herb, one, stem } from './Parts.ts';
import { stalk } from './Stalk.ts';
import { ROOTLET, VINE } from './Vines.ts';

/** a leafy stem: so long, its leaves all round it, the largest in its middle */
const leafy = ( length: number, radius: Shoot[ 'radius' ], count: number, member: Shoot[ 'member' ], own: Partial<Shoot> = {} ): Shoot => ( {
	kind: 'shoot', length, radius, surface: 'stalk', sides: 8, steps: 24, bend: { arc: 0.18, wander: 0.08, waves: 1.3 }, bare: 0.12, rank: 'spiral', count, crowd: 1.1, outline: { widest: 0.5, base: 0.4, tip: 0.5, foot: 0.65, end: 0.5 }, angle: [ 1.25, 0.6 ], light: 0.4, member, terminal: true, vary: 0.16, aged: - 0.18, missing: 0.04, ...own,
} );
/** a body that shines from within, and hardly has a colour by day */
const lamp = ( ages: Rind[ 'ages' ], glow: Glow, own: Partial<Rind> = {} ): Rind => ( { kind: 'rind', ages, gloss: 0.2, shine: 0.5, paint: { fibres: 8, long: 2, rough: 0.1, size: 64 }, relief: 0.00004, mottle: 0.1, flesh: { share: 0.8, deep: 0.004 }, glow, ...own } );
const BEAD: Turned = { kind: 'turned', surface: 'bead', length: 0.0046, radius: 0.0023, section: [ [ 0, 0.3 ], [ 0.2, 0.85 ], [ 0.5, 1 ], [ 0.82, 0.75 ], [ 1, 0 ] ], rows: 2, sides: 12, vary: 0.2 };

// ---- the herb of the beds: knee-high, broad pointed leaves of 14 to 18 cm that hang from the tops of its stems in tiers, dark, with veins as pale as straw
const BED_OUTLINE = { widest: 0.46, base: 0.65, tip: 0.95, foot: 0.03 };
const BED_LEAF: Blade = {
	kind: 'blade', surface: 'leaf', length: 0.17, width: 0.064, outline: BED_OUTLINE, rows: 72, columns: 14, bend: { arc: 0.95, weight: 0.4, limp: 0.3, wander: 0.05, twist: 0.14 }, fold: 0.3, cup: - 0.35, wave: { count: 2.4, height: 0.06 }, pucker: { count: 9, height: 0.07, climb: 1.1 }, ages: { tip: 0.08, edge: 0.05 }, torn: { count: 0.14, depth: 0.4 },
	stalk: { length: 0.03, radius: 0.0017, surface: 'stalk' }, rib: { radius: 0.0014, surface: 'stalk' }, tiles: 2, vary: 0.18,
};
export const BED_HERB: PlantNumbers = clump( 'bed-herb', [ { kind: 'ring', count: [ 4, 6 ], member: leafy( 0.52, [ 0.0062, 0.0034 ], 15, BED_LEAF, { bare: 0.3, crowd: 1.3, outline: { widest: 0.55, base: 0.4, tip: 0.5, foot: 0.7, end: 0.55 }, angle: [ 1.35, 0.4 ], bend: { arc: 0.2, weight: - 0.25, wander: 0.08 } } ), rise: [ 1.5, 0.95 ], radius: [ 0, 0.06 ], size: [ 1.1, 0.72 ], age: [ 0.46, 0.4 ], vary: 0.16 } ], {
	leaf: herb( [ [ 0.2, 0.3, 0.055 ], [ 0.1, 0.18, 0.036 ], [ 0.042, 0.095, 0.026 ], [ 0.14, 0.14, 0.036 ], [ 0.24, 0.15, 0.045 ], [ 0.1, 0.06, 0.032 ] ], BED_OUTLINE, 2.65, { pairs: 9, climb: 1.2, swing: 0.9, net: 14, midrib: 0.075, quilt: 0.9, threads: 0.7, tiles: 2 }, { gloss: 0.4, shine: 0.3, vein: [ 3.4, 2.9, 3 ], relief: 0.0012 } ), stalk: stem( GREEN_STEM ),
} );

// ---- the red one between them: leaves like hands of seven toothed fingers, 20 cm across, the red of old lacquer above and brighter where the light comes through
const RED_FINGER_OUTLINE = { widest: 0.5, base: 0.9, tip: 0.95 };
const RED_FINGER: Blade = {
	kind: 'blade', surface: 'leaf', length: 0.115, width: 0.041, outline: RED_FINGER_OUTLINE, rows: 76, columns: 10, margin: { kind: 'teeth', count: 13, depth: 0.2, uneven: 0.4, keen: 1.7, from: 0.12 }, bend: { arc: 0.75, weight: 0.2, wander: 0.05, twist: 0.12 }, fold: 0.28, cup: - 0.25, wave: { count: 1.6, height: 0.05 }, pucker: { count: 9, height: 0.05, climb: 1 },
	ages: { tip: 0.08, edge: 0.06 }, rib: { radius: 0.0011, surface: 'red' }, tiles: 2, vary: 0.16,
};
const RED_HAND = hand( RED_FINGER, 0.13, 3, { surface: 'red', angle: [ 2, 0.62 ], bare: 0.975 } );
export const RED_HANDS: PlantNumbers = clump( 'red-hands', [ { kind: 'ring', count: [ 2, 4 ], member: leafy( 0.42, [ 0.0068, 0.004 ], 10, RED_HAND, { surface: 'red', bare: 0.18, angle: [ 1.25, 0.35 ], outline: { widest: 0.5, base: 0.4, tip: 0.5, foot: 0.75, end: 0.6 } } ), rise: [ 1.5, 1.05 ], radius: [ 0, 0.05 ], size: [ 1.1, 0.75 ], age: [ 0.42, 0.36 ], vary: 0.16 } ], {
	leaf: herb( [ [ 0.3, 0.075, 0.05 ], [ 0.17, 0.028, 0.026 ], [ 0.085, 0.017, 0.02 ], [ 0.14, 0.05, 0.028 ], [ 0.2, 0.1, 0.045 ], [ 0.09, 0.05, 0.03 ] ], RED_FINGER_OUTLINE, 2.8, { pairs: 11, climb: 1, net: 20, tiles: 2 }, { through: [ 2.6, 0.7, 0.6 ], share: 0.34, gloss: 0.4, shine: 0.3, vein: [ 1.7, 1.2, 1.2 ] } ),
	red: stem( [ [ 0.3, 0.12, 0.07 ], [ 0.24, 0.06, 0.05 ], [ 0.16, 0.032, 0.036 ], [ 0.12, 0.03, 0.03 ], [ 0.09, 0.04, 0.03 ], [ 0.05, 0.032, 0.025 ] ] ),
} );

// ---- white stars along a wall's top (Narcissus tazetta): straps of 30 cm, and on every stalk a few white flowers of 4 cm round an orange cup
const STAR_OUTLINE = { widest: 0.48, base: 0.55, tip: 0.55, foot: 0.4 };
const STAR: Cluster = { kind: 'cluster', rings: [
	{ kind: 'ring', count: [ 6, 6 ], even: true, member: { kind: 'blade', surface: 'white', length: 0.021, width: 0.0145, outline: STAR_OUTLINE, rows: 12, columns: 8, bend: { arc: 0.25, twist: 0.1 }, fold: 0.08, cup: - 0.25, wave: { count: 1.3, height: 0.07 }, crumple: { height: 0.02, size: 0.4 }, tiles: 4, vary: 0.1 }, rise: [ 0.2, 0.05 ], radius: [ 0.0028, 0.003 ], size: [ 1, 0.96 ], age: [ 0.28, 0.4 ], vary: 0.08 },
	one( { kind: 'turned', surface: 'cup', inside: 'cup', rim: 4, length: 0.0075, radius: 0.0062, section: [ [ 0, 0.3 ], [ 0.2, 0.62 ], [ 0.7, 0.84 ], [ 0.98, 1 ], [ 1, 1.04 ], [ 0.9, 0.9 ], [ 0.4, 0.66 ], [ 0.2, 0 ] ], rows: 3, sides: 36, lobes: { count: 6, depth: 0.08 }, wave: { count: 6, height: 0.06 }, vary: 0.1 } ),
	{ ...stamens( [ 5, 6 ], 0.004, [ 1.4, 1.2 ], 'cup' ) },
] };
const STARS = stalk( { length: 0.29, radius: [ 0.0026, 0.002 ], surface: 'stalk', sides: 7, steps: 14, bend: { arc: 0.14, wander: 0.07 }, vary: 0.18, terminal: { kind: 'cluster', rings: [ { kind: 'ring', count: [ 3, 6 ], member: stalk( { length: 0.032, radius: [ 0.0009, 0.0012 ], surface: 'stalk', sides: 5, steps: 7, bend: { arc: 0.6, wander: 0.12 }, vary: 0.2, terminal: STAR } ), rise: [ 1.2, 0.5 ], radius: [ 0, 0.0012 ], size: [ 1.05, 0.88 ], age: [ 0.36, 0.42 ], vary: 0.16 } ] } } );
const STRAP: Blade = { kind: 'blade', surface: 'strap', length: 0.32, width: 0.0125, outline: { widest: 0.4, base: 0.3, tip: 0.45, foot: 0.8 }, rows: 22, columns: 6, bend: { arc: 0.35, weight: 0.5, limp: 0.8, wander: 0.07, twist: 0.5 }, fold: 0.2, cup: 0.3, ages: { tip: 0.24, keen: 7 }, tiles: 4, vary: 0.2 };
export const WHITE_STARS: PlantNumbers = clump( 'white-stars', [
	{ kind: 'ring', count: [ 5, 8 ], member: STRAP, rise: [ 1.5, 1.1 ], radius: [ 0.002, 0.014 ], size: [ 1.05, 0.7 ], age: [ 0.32, 0.5 ], vary: 0.2 }, { kind: 'ring', count: [ 1, 2 ], member: STARS, rise: [ 1.5, 1.3 ], radius: [ 0, 0.008 ], size: [ 1.05, 0.88 ], age: [ 0.36, 0.42 ], vary: 0.14 },
], {
	white: petal( [ [ 0.74, 0.78, 0.6 ], [ 0.82, 0.83, 0.74 ], [ 0.84, 0.82, 0.74 ], [ 0.7, 0.62, 0.46 ], [ 0.4, 0.29, 0.17 ], [ 0.15, 0.1, 0.06 ] ], [ 1, 1, 0.92 ], STAR_OUTLINE, 1.45, { vein: [ 0.9, 0.92, 0.84 ] } ), pollen: POLLEN, cup: { ...POLLEN, ages: [ [ 0.66, 0.44, 0.03 ], [ 0.64, 0.3, 0.02 ], [ 0.6, 0.21, 0.016 ], [ 0.42, 0.14, 0.02 ], [ 0.22, 0.09, 0.025 ], [ 0.09, 0.05, 0.022 ] ], gloss: 0.5, shine: 0.2, flesh: { share: 0.6, deep: 0.002 } },
	strap: herb( [ [ 0.17, 0.27, 0.09 ], [ 0.1, 0.18, 0.066 ], [ 0.056, 0.115, 0.05 ], [ 0.17, 0.16, 0.055 ], [ 0.27, 0.18, 0.07 ], [ 0.14, 0.09, 0.048 ] ], STRAP.outline, 25, { veins: 'parallel', pairs: 9, quilt: 0, size: 512 }, { gloss: 0.45, relief: 0.0002 } ), stalk: stem( GREEN_STEM ),
}, { crowns: [ 5, 8 ], spread: 0.14, vary: 0.2 } );

// ---- seven stars: every leaf a hand of seven narrow fingers, and in the middle of each finger a drop that shines as a star does
const STAR_FINGER_OUTLINE = { widest: 0.58, base: 0.95, tip: 0.8 };
const DROP: Shoot = stalk( { length: 0.0004, radius: [ 0.0008, 0.0008 ], surface: 'bead', sides: 6, steps: 1, vary: 0.05, terminal: { ...BEAD, length: 0.0042, radius: 0.0032 } } );
const STAR_FINGER: Blade = {
	kind: 'blade', surface: 'leaf', length: 0.084, width: 0.0215, outline: STAR_FINGER_OUTLINE, rows: 40, columns: 8, margin: { kind: 'teeth', count: 11, depth: 0.08, uneven: 0.3, keen: 1.4, from: 0.3 }, bend: { arc: 0.45, wander: 0.05, twist: 0.1 }, fold: 0.24, cup: - 0.25, ages: { tip: 0.05, edge: 0.05 }, rib: { radius: 0.0008, surface: 'stalk' }, tiles: 4, vary: 0.12,
	bears: [ { member: DROP, count: 1, from: 0.56, to: 0.62, lean: [ 1.5, 1.5 ], size: [ 1, 1 ] } ],
};
export const SEVEN_STARS: PlantNumbers = clump( 'seven-stars', [ { kind: 'ring', count: [ 9, 13 ], member: hand( STAR_FINGER, 0.21, 3, { radius: [ 0.0024, 0.0016 ], bare: 0.985, angle: [ 2.1, 0.62 ], outline: { widest: 0.95, base: 0.7, tip: 0.3, foot: 0.6, end: 0.95 }, bend: { arc: 0.5, wander: 0.08 } } ), rise: [ 1.45, 0.6 ], radius: [ 0.002, 0.016 ], size: [ 1.1, 0.62 ], age: [ 0.36, 0.5 ], vary: 0.18 } ], {
	leaf: herb( [ [ 0.13, 0.24, 0.11 ], [ 0.06, 0.145, 0.078 ], [ 0.026, 0.078, 0.052 ], [ 0.1, 0.12, 0.05 ], [ 0.2, 0.13, 0.05 ], [ 0.09, 0.058, 0.034 ] ], STAR_FINGER_OUTLINE, 3.9, { pairs: 9, climb: 1.1, tiles: 4 }, { gloss: 0.34, shine: 0.34, vein: [ 1.7, 1.6, 1.6 ] } ), stalk: stem( [ [ 0.2, 0.22, 0.13 ], [ 0.15, 0.13, 0.1 ], [ 0.12, 0.075, 0.085 ], [ 0.1, 0.06, 0.06 ], [ 0.08, 0.05, 0.042 ], [ 0.05, 0.034, 0.027 ] ] ),
	bead: lamp( [ [ 0.8, 0.86, 0.9 ], [ 0.78, 0.85, 0.9 ], [ 0.74, 0.82, 0.88 ], [ 0.6, 0.64, 0.66 ], [ 0.3, 0.3, 0.3 ], [ 0.1, 0.1, 0.1 ] ], { colour: [ 0.62, 0.86, 1 ], strength: 0.05, all: 1 } ),
} );

// ---- frost down (Leontopodium, Stachys byzantina): thick leaves under a felt as white as rime, and stars of white felt with a cold blue eye; the ground about it is said to freeze in summer
const FELT_OUTLINE = { widest: 0.5, base: 0.6, tip: 0.6, foot: 0.12 };
/** the felt's own hairs, seen where it turns away: along every margin and all over a stem */
const DOWN: Blade = { kind: 'blade', surface: 'down', length: 0.0034, width: 0.0002, outline: { widest: 0.2, base: 0.4, tip: 0.6, foot: 0.8 }, rows: 2, columns: 2, bend: { arc: 0.7, wander: 0.5 }, vary: 0.4 };
const FELT: Blade = { kind: 'blade', surface: 'felt', length: 0.078, width: 0.021, outline: FELT_OUTLINE, rows: 26, columns: 10, bend: { arc: 0.6, wander: 0.07, twist: 0.2 }, fold: 0.22, cup: - 0.35, wave: { count: 1.8, height: 0.07 }, pucker: { count: 7, height: 0.05, climb: 1 }, thick: 0.0012, tiles: 4, vary: 0.2, bears: [ { member: DOWN, count: 130, from: 0.02, to: 0.99, lean: [ 0.5, 1.5 ], size: [ 0.7, 1.2 ], rim: 0.72, vary: 0.3 } ] };
const FELT_STAR: Cluster = { kind: 'cluster', rings: [
	{ kind: 'ring', count: [ 7, 11 ], member: { ...FELT, length: 0.031, width: 0.0088, outline: { widest: 0.42, base: 0.6, tip: 0.8 }, bend: { arc: 0.35, wander: 0.06 } }, rise: [ 0.45, 0.05 ], radius: [ 0.002, 0.004 ], size: [ 0.7, 1.08 ], age: [ 0.14, 0.3 ], vary: 0.16 },
	{ kind: 'ring', count: [ 6, 8 ], member: stalk( { length: 0.004, radius: [ 0.0012, 0.0014 ], surface: 'felted', sides: 5, steps: 1, vary: 0.2, terminal: { ...BEAD, surface: 'eye', length: 0.0055, radius: 0.0033 } } ), rise: [ 1.5, 0.9 ], radius: [ 0, 0.004 ], size: [ 1.1, 0.85 ], age: [ 0.3, 0.4 ], vary: 0.16 },
] };
export const FROST_DOWN: PlantNumbers = clump( 'frost-down', [
	{ kind: 'ring', count: [ 6, 10 ], member: leafy( 0.17, [ 0.0026, 0.0018 ], 9, { ...FELT, length: 0.042, width: 0.011 }, { surface: 'felted', fur: { member: DOWN, count: 420, over: 0.98, angle: [ 1.4, 1.1 ] }, terminal: FELT_STAR, angle: [ 0.9, 0.7 ], outline: { widest: 0.3, base: 0.4, tip: 0.5, foot: 0.8, end: 0.6 }, light: 0 } ), rise: [ 1.45, 0.9 ], radius: [ 0, 0.04 ], size: [ 1.15, 0.7 ], age: [ 0.4, 0.34 ], vary: 0.2 },
	{ kind: 'ring', count: [ 26, 36 ], member: FELT, rise: [ 1.1, 0.1 ], radius: [ 0.004, 0.055 ], size: [ 0.9, 1.05 ], age: [ 0.2, 0.6 ], vary: 0.26 },
], {
	down: petal( [ [ 0.66, 0.72, 0.75 ], [ 0.6, 0.66, 0.69 ], [ 0.54, 0.6, 0.61 ], [ 0.46, 0.46, 0.42 ], [ 0.32, 0.26, 0.2 ], [ 0.16, 0.12, 0.09 ] ], [ 1, 1, 1 ], DOWN.outline, 17, { share: 0.5 } ),
	felt: herb( [ [ 0.48, 0.54, 0.57 ], [ 0.33, 0.41, 0.42 ], [ 0.21, 0.29, 0.28 ], [ 0.42, 0.44, 0.38 ], [ 0.36, 0.28, 0.2 ], [ 0.18, 0.13, 0.09 ] ], FELT_OUTLINE, 3.7, { pairs: 8, climb: 1.2, quilt: 0.7, threads: 0.9, tiles: 4 }, { through: [ 0.95, 1.05, 1 ], share: 0.24, gloss: 0.9, shine: 0.06, matt: 0.95, pale: 1.15, mottle: 0.2, vein: [ 0.86, 0.9, 0.92 ], relief: 0.0008 } ),
	felted: stem( [ [ 0.48, 0.54, 0.55 ], [ 0.4, 0.46, 0.46 ], [ 0.33, 0.37, 0.35 ], [ 0.36, 0.34, 0.28 ], [ 0.22, 0.17, 0.12 ], [ 0.1, 0.075, 0.055 ] ], { gloss: 0.95, shine: 0.05 } ),
	eye: lamp( [ [ 0.5, 0.7, 0.9 ], [ 0.42, 0.64, 0.86 ], [ 0.36, 0.56, 0.8 ], [ 0.3, 0.42, 0.55 ], [ 0.18, 0.2, 0.22 ], [ 0.08, 0.08, 0.08 ] ], { colour: [ 0.36, 0.72, 1 ], strength: 0.012, all: 1 }, { paint: { fibres: 12, long: 2, rough: 0.6, pits: 1, size: 128 }, relief: 0.0003 } ),
} );

// ---- the blood cup: leaves so dark a red that they look black till the sun is behind them, their veins like veins, and one waxen scarlet cup on every stalk
const CUP_LEAF_OUTLINE = { widest: 0.36, base: 0.48, tip: 0.85, foot: 0.06 };
const CUP_LEAF: Blade = {
	kind: 'blade', surface: 'leaf', length: 0.125, width: 0.082, outline: CUP_LEAF_OUTLINE, rows: 40, columns: 18, bend: { arc: 0.7, weight: 0.2, wander: 0.05, twist: 0.14 }, fold: 0.26, cup: - 0.35, wave: { count: 2.2, height: 0.07 }, pucker: { count: 6, height: 0.05, climb: 1.2 }, ages: { tip: 0.06, edge: 0.05 }, stalk: { length: 0.1, radius: 0.0021, surface: 'stalk' }, rib: { radius: 0.0015, surface: 'stalk' }, tiles: 2, vary: 0.18,
};
const CUP_PETAL_OUTLINE = { widest: 0.56, base: 0.62, tip: 0.4, foot: 0.36 };
const BLOOD_CUP: Cluster = { kind: 'cluster', rings: [
	{ kind: 'ring', count: [ 3, 3 ], even: true, member: { kind: 'blade', surface: 'wax', length: 0.058, width: 0.048, outline: CUP_PETAL_OUTLINE, rows: 22, columns: 14, bend: { arc: - 0.3, limp: 0.5, twist: 0.08 }, fold: 0.05, cup: 1, wave: { count: 1.4, height: 0.05 }, thick: 0.0011, ages: { tip: 0.1 }, tiles: 4, vary: 0.08 }, rise: [ 0.72, 0.68 ], radius: [ 0.004, 0.0045 ], size: [ 1, 0.97 ], age: [ 0.3, 0.36 ], vary: 0.07 },
	{ kind: 'ring', count: [ 3, 3 ], even: true, member: { kind: 'blade', surface: 'wax', length: 0.052, width: 0.044, outline: CUP_PETAL_OUTLINE, rows: 20, columns: 12, bend: { arc: - 0.4, limp: 0.5 }, cup: 1.05, thick: 0.0011, tiles: 4, vary: 0.08 }, rise: [ 0.98, 0.94 ], radius: [ 0.003, 0.0035 ], size: [ 1, 0.97 ], age: [ 0.24, 0.32 ], vary: 0.07 },
	stamens( [ 24, 34 ], 0.017, [ 1.5, 0.9 ], 'thread' ),
] };
export const BLOOD_CUPS: PlantNumbers = clump( 'blood-cup', [
	{ kind: 'ring', count: [ 7, 11 ], member: CUP_LEAF, rise: [ 1.3, 0.35 ], radius: [ 0.004, 0.018 ], size: [ 0.8, 1.1 ], age: [ 0.3, 0.5 ], vary: 0.2 },
	{ kind: 'ring', count: [ 1, 3 ], member: stalk( { length: 0.29, radius: [ 0.0036, 0.003 ], surface: 'stalk', sides: 8, steps: 14, bend: { arc: 0.14, wander: 0.08 }, vary: 0.18, terminal: BLOOD_CUP } ), rise: [ 1.5, 1.2 ], radius: [ 0, 0.01 ], size: [ 1.1, 0.75 ], age: [ 0.4, 0.4 ], vary: 0.14 },
], {
	leaf: herb( [ [ 0.24, 0.045, 0.04 ], [ 0.085, 0.017, 0.021 ], [ 0.032, 0.0125, 0.016 ], [ 0.07, 0.024, 0.02 ], [ 0.12, 0.055, 0.03 ], [ 0.07, 0.042, 0.028 ] ], CUP_LEAF_OUTLINE, 1.52, { pairs: 6, climb: 0.9, swing: 1, net: 14, threads: 0.8, tiles: 2 }, { through: [ 3.4, 0.4, 0.45 ], share: 0.36, gloss: 0.3, shine: 0.45, vein: [ 4.2, 1.1, 1.2 ], glow: { colour: [ 1, 0.05, 0.03 ], strength: 0.005, veins: 1 } } ),
	stalk: stem( [ [ 0.24, 0.06, 0.05 ], [ 0.17, 0.03, 0.034 ], [ 0.1, 0.02, 0.026 ], [ 0.08, 0.022, 0.024 ], [ 0.065, 0.03, 0.025 ], [ 0.04, 0.026, 0.021 ] ] ), pollen: POLLEN, thread: { ...POLLEN, ages: [ [ 0.66, 0.5, 0.2 ], [ 0.62, 0.42, 0.14 ], [ 0.54, 0.32, 0.09 ], [ 0.38, 0.2, 0.06 ], [ 0.2, 0.11, 0.04 ], [ 0.09, 0.055, 0.03 ] ] },
	wax: petal( [ [ 0.62, 0.06, 0.03 ], [ 0.55, 0.026, 0.018 ], [ 0.44, 0.015, 0.015 ], [ 0.27, 0.014, 0.016 ], [ 0.13, 0.02, 0.018 ], [ 0.06, 0.022, 0.018 ] ], [ 1.5, 0.35, 0.35 ], CUP_PETAL_OUTLINE, 1.2, { gloss: 0.16, shine: 0.85, matt: 0.2, relief: 0.0001, vein: [ 0.8, 0.5, 0.55 ] } ),
} );

// ---- the flame herb: no stem, a fan of upright leaves that taper and waver like fire, yellow at the foot, orange, and red at the tips; along their veins embers go on glowing after dark
const FLAME_OUTLINE = { widest: 0.34, base: 0.42, tip: 1.25, foot: 0.24 };
const FLAME: Blade = {
	kind: 'blade', surface: 'flame', length: 0.36, width: 0.062, outline: FLAME_OUTLINE, rows: 64, columns: 14, bend: { arc: 0.16, weight: 0.05, wander: 0.24, waves: 2.2, twist: 0.8 }, fold: 0.34, cup: - 0.2, wave: { count: 4.4, height: 0.15 }, margin: { kind: 'teeth', count: 5, depth: 0.32, uneven: 0.5, keen: 2.2, from: 0.24 }, ages: { tip: 0.42, edge: 0.14, keen: 2 }, tiles: 2, vary: 0.24,
};
export const FLAME_HERB: PlantNumbers = clump( 'flame-herb', [ { kind: 'ring', count: [ 13, 19 ], member: FLAME, rise: [ 1.55, 0.95 ], radius: [ 0.002, 0.034 ], size: [ 1.12, 0.5 ], age: [ 0.1, 0.24 ], vary: 0.26 }, { kind: 'ring', count: [ 2, 4 ], member: { ...FLAME, width: 0.035, bend: { arc: 0.5, weight: 1.6, twist: 1 }, crumple: { height: 0.16, size: 0.9 } }, rise: [ 0.4, 0 ], radius: [ 0.03, 0.04 ], size: [ 0.6, 0.8 ], age: [ 0.86, 1 ], vary: 0.3 } ], {
	flame: herb( [ [ 0.5, 0.3, 0.035 ], [ 0.42, 0.13, 0.02 ], [ 0.28, 0.04, 0.015 ], [ 0.14, 0.017, 0.013 ], [ 0.09, 0.03, 0.02 ], [ 0.06, 0.036, 0.026 ] ], FLAME_OUTLINE, 5.8, { veins: 'parallel', pairs: 11, streaks: 0.75, midrib: 0.07, quilt: 0.5, spots: 6, tiles: 2 }, { through: [ 1.9, 0.9, 0.35 ], share: 0.55, gloss: 0.3, shine: 0.45, mottle: 0.5, relief: 0.0008, vein: [ 1.5, 2.3, 1.5 ], glow: { colour: [ [ 1, 0.62, 0.1 ], [ 1, 0.4, 0.05 ], [ 1, 0.18, 0.025 ], [ 0.7, 0.06, 0.015 ], [ 0, 0, 0 ], [ 0, 0, 0 ] ], strength: 0.012, veins: 1, all: 0.08 } } ),
} );

// ---- the golden frond: a sprig cut like a locust's leaf, two dozen small round leaflets on arched stalks, all of it gold; its light runs along the stalks and out into the leaflets
const COIN_OUTLINE = { widest: 0.55, base: 0.55, tip: 0.36, foot: 0.05 };
const COIN: Blade = { kind: 'blade', surface: 'leaf', length: 0.0235, width: 0.0125, outline: COIN_OUTLINE, rows: 14, columns: 8, bend: { arc: 0.3, twist: 0.12 }, fold: 0.18, cup: - 0.3, wave: { count: 1.3, height: 0.06 }, ages: { edge: - 0.06 }, stalk: { length: 0.002, radius: 0.0004, surface: 'stalk' }, tiles: 4, vary: 0.14 };
const COINS: Shoot = { kind: 'shoot', length: 0.2, radius: [ 0.0014, 0.0007 ], surface: 'stalk', sides: 6, steps: 20, bend: { arc: 0.75, weight: 0.15, wander: 0.08 }, bare: 0.24, rank: 'pairs', count: 10, crowd: 1, outline: { widest: 0.45, base: 0.4, tip: 0.45, foot: 0.8, end: 0.6 }, angle: [ 1.35, 1.05 ], lift: 0.1, member: COIN, terminal: true, vary: 0.1 };
export const GOLDEN_FROND: PlantNumbers = clump( 'golden-frond', [ { kind: 'ring', count: [ 2, 4 ], member: leafy( 0.23, [ 0.0032, 0.0017 ], 8, COINS, { bare: 0.22, angle: [ 1, 0.45 ], outline: { widest: 0.5, base: 0.5, tip: 0.5, foot: 0.75, end: 0.75 } } ), rise: [ 1.5, 1.1 ], radius: [ 0, 0.02 ], size: [ 1.1, 0.72 ], age: [ 0.4, 0.34 ], vary: 0.18 } ], {
	leaf: herb( [ [ 0.52, 0.4, 0.06 ], [ 0.42, 0.25, 0.026 ], [ 0.31, 0.155, 0.014 ], [ 0.24, 0.1, 0.014 ], [ 0.17, 0.08, 0.022 ], [ 0.08, 0.05, 0.026 ] ], COIN_OUTLINE, 1.9, { pairs: 6, climb: 0.9, quilt: 0.9, net: 12, tiles: 4, size: 512 }, { through: [ 1.3, 1, 0.35 ], share: 0.4, gloss: 0.2, shine: 1, matt: 0.4, mottle: 0.3, relief: 0.0005, vein: [ 1.5, 1.7, 2.2 ], glow: { colour: [ 1, 0.62, 0.13 ], strength: 0.0075, veins: 0.9, all: 0.14 } } ),
	stalk: { ...stem( [ [ 0.46, 0.33, 0.06 ], [ 0.36, 0.22, 0.034 ], [ 0.27, 0.14, 0.024 ], [ 0.2, 0.095, 0.022 ], [ 0.17, 0.09, 0.034 ], [ 0.08, 0.05, 0.03 ] ] ), glow: { colour: [ 1, 0.6, 0.12 ], strength: 0.006, all: 1 } },
} );

// ---- the blue spike: a tuft of teal leaves, and out of it close spikes of bells that open from below; the lowest are as blue as the sea by day, and at night the whole spike is a candle of cold fire
const SPIKE_LEAF: Blade = { kind: 'blade', surface: 'leaf', length: 0.24, width: 0.026, outline: { widest: 0.5, base: 0.4, tip: 0.9, foot: 0.4 }, rows: 30, columns: 8, bend: { arc: 0.6, weight: 0.4, limp: 0.4, wander: 0.07, twist: 0.35 }, fold: 0.42, cup: - 0.2, wave: { count: 2.4, height: 0.05 }, ages: { tip: 0.14, edge: 0.05 }, tiles: 4, vary: 0.2 };
const SEA_BELL: Turned = {
	kind: 'turned', surface: 'blue', inside: 'blue', rim: 5, length: 0.0125, radius: 0.0052, section: [ [ 0, 0.34 ], [ 0.14, 0.76 ], [ 0.45, 0.9 ], [ 0.75, 0.86 ], [ 0.92, 1.15 ], [ 1, 1.6 ], [ 0.97, 1.4 ], [ 0.8, 0.76 ], [ 0.4, 0.66 ], [ 0.2, 0 ] ], rows: 3, sides: 30, lobes: { count: 6, depth: 0.34 }, ages: { rim: - 0.22 }, vary: 0.16,
};
export const BLUE_SPIKE: PlantNumbers = clump( 'blue-spike', [
	{ kind: 'ring', count: [ 9, 14 ], member: SPIKE_LEAF, rise: [ 1.45, 0.5 ], radius: [ 0.004, 0.026 ], size: [ 1.05, 0.72 ], age: [ 0.34, 0.54 ], vary: 0.22 },
	{ kind: 'ring', count: [ 2, 4 ], member: {
		kind: 'shoot', length: 0.36, radius: [ 0.0046, 0.0022 ], surface: 'stalk', sides: 9, steps: 24, bend: { arc: 0.1, wander: 0.07 }, bare: 0.36, rank: 'spiral', count: 64, crowd: 1.25, outline: { widest: 0.25, base: 0.4, tip: 0.6, foot: 0.95, end: 0.36 }, angle: [ 1.45, 0.4 ],
		member: stalk( { length: 0.006, radius: [ 0.0007, 0.0008 ], surface: 'stalk', sides: 4, steps: 3, bend: { weight: 0.6 }, vary: 0.2, terminal: SEA_BELL } ), terminal: SEA_BELL, vary: 0.12, aged: - 0.34,
	}, rise: [ 1.5, 1.2 ], radius: [ 0, 0.016 ], size: [ 1.1, 0.7 ], age: [ 0.46, 0.4 ], vary: 0.14 },
], {
	leaf: herb( [ [ 0.1, 0.25, 0.17 ], [ 0.045, 0.15, 0.115 ], [ 0.02, 0.085, 0.076 ], [ 0.07, 0.115, 0.07 ], [ 0.18, 0.13, 0.06 ], [ 0.09, 0.06, 0.036 ] ], SPIKE_LEAF.outline, 9, { veins: 'parallel', pairs: 9, quilt: 0.2, tiles: 4 }, { gloss: 0.32, shine: 0.4, relief: 0.0004 } ), stalk: stem( [ [ 0.12, 0.24, 0.17 ], [ 0.08, 0.17, 0.13 ], [ 0.06, 0.12, 0.1 ], [ 0.08, 0.1, 0.075 ], [ 0.09, 0.075, 0.05 ], [ 0.055, 0.042, 0.03 ] ] ),
	blue: { kind: 'rind', ages: [ [ 0.24, 0.5, 0.5 ], [ 0.07, 0.3, 0.46 ], [ 0.03, 0.14, 0.4 ], [ 0.05, 0.1, 0.26 ], [ 0.12, 0.1, 0.12 ], [ 0.08, 0.06, 0.05 ] ], gloss: 0.4, shine: 0.3, paint: { fibres: 20, long: 5, rough: 0.2, size: 128 }, relief: 0.00006, mottle: 0.12, flesh: { share: 0.6, deep: 0.002, tint: [ 0.5, 0.9, 1 ] }, glow: { colour: [ [ 0.3, 1, 0.9 ], [ 0.12, 0.72, 1 ], [ 0.05, 0.36, 1 ], [ 0.03, 0.14, 0.5 ], [ 0, 0, 0 ], [ 0, 0, 0 ] ], strength: 0.008, all: 1, inside: 0.5 } },
} );

// ---- the thunder herb: it stands where lightning has struck; stiff leaves the violet of a storm cloud with ragged teeth, and in each a forked vein, white by day and at night a flash that stays
const BOLT_OUTLINE = { widest: 0.4, base: 0.42, tip: 1.05, foot: 0.1 };
const BOLT: Blade = {
	kind: 'blade', surface: 'leaf', length: 0.2, width: 0.058, outline: BOLT_OUTLINE, rows: 72, columns: 14, margin: { kind: 'teeth', count: 9, depth: 0.3, uneven: 0.7, keen: 2.4, curl: 0.2, from: 0.14 }, bend: { arc: 0.42, weight: 0.06, wander: 0.14, waves: 2, twist: 0.3 }, fold: 0.36, cup: - 0.2, pucker: { count: 7, height: 0.04, climb: 1.3 },
	ages: { tip: 0.14, edge: 0.1 }, tiles: 2, vary: 0.2,
};
export const THUNDER_HERB: PlantNumbers = clump( 'thunder-herb', [
	{ kind: 'ring', count: [ 2, 3 ], member: leafy( 0.36, [ 0.0062, 0.0036 ], 13, BOLT, { angle: [ 1.1, 0.35 ], outline: { widest: 0.4, base: 0.4, tip: 0.5, foot: 0.75, end: 0.6 }, bend: { wander: 0.2, waves: 2.6 } } ), rise: [ 1.5, 1.1 ], radius: [ 0, 0.03 ], size: [ 1.1, 0.68 ], age: [ 0.42, 0.38 ], vary: 0.18 },
	{ kind: 'ring', count: [ 5, 8 ], member: BOLT, rise: [ 0.8, 0.2 ], radius: [ 0.01, 0.03 ], size: [ 0.95, 0.7 ], age: [ 0.46, 0.62 ], vary: 0.22 },
], {
	leaf: herb( [ [ 0.16, 0.11, 0.27 ], [ 0.07, 0.044, 0.15 ], [ 0.03, 0.021, 0.075 ], [ 0.05, 0.03, 0.055 ], [ 0.1, 0.06, 0.05 ], [ 0.06, 0.042, 0.034 ] ], BOLT_OUTLINE, 3.45, { veins: 'pinnate', pairs: 6, climb: 1.7, swing: 1.6, net: 7, midrib: 0.05, quilt: 0.7, threads: 0.3, tiles: 2 }, { through: [ 1.4, 0.8, 1.6 ], share: 0.28, gloss: 0.26, shine: 0.55, vein: [ 7, 7, 5 ], film: [ 260, 420, 1.55 ], glow: { colour: [ 0.68, 0.56, 1 ], strength: 0.014, veins: 1 } } ),
	stalk: stem( [ [ 0.16, 0.12, 0.24 ], [ 0.09, 0.06, 0.15 ], [ 0.05, 0.034, 0.08 ], [ 0.05, 0.034, 0.055 ], [ 0.06, 0.042, 0.042 ], [ 0.045, 0.034, 0.03 ] ], { shine: 0.35 } ),
} );

// ---- the stone herb (Lithops, enlarged): pairs of fat lobes that no one tells from pebbles, their flat tops marked like a turtle's back in rust on grey; from the cleft of the oldest comes one yellow star
const LOBE: Turned = {
	kind: 'turned', surface: 'flank', inside: 'back', rim: 4, length: 0.032, radius: 0.0185, aside: { notch: 0.16, hold: 0.93 }, section: [ [ 0, 0.62 ], [ 0.2, 0.8 ], [ 0.55, 0.96 ], [ 0.84, 1 ], [ 0.95, 0.93 ], [ 1.01, 0.76 ], [ 1.04, 0.45 ], [ 1.05, 0 ] ], rows: 6, sides: 64, lumps: { across: 2.2, height: 0.03 }, vary: 0.05,
};
const RAY_FLOWER: Cluster = { kind: 'cluster', rings: [
	{ kind: 'ring', count: [ 34, 46 ], member: { kind: 'blade', surface: 'ray', length: 0.019, width: 0.0024, outline: { widest: 0.7, base: 0.4, tip: 0.35, foot: 0.4 }, rows: 8, columns: 2, bend: { arc: 0.3, wander: 0.1 }, cup: 0.3, tiles: 4, vary: 0.14 }, rise: [ 0.7, 0.05 ], radius: [ 0.002, 0.0034 ], size: [ 0.8, 1.05 ], age: [ 0.26, 0.4 ], vary: 0.12 }, stamens( [ 24, 34 ], 0.005, [ 1.5, 1 ], 'ray-thread' ),
] };
const STONE_PAIR = ( flower: boolean ): Cluster => ( { kind: 'cluster', rings: [
	{ kind: 'ring', count: [ 2, 2 ], even: true, member: LOBE, rise: [ 1.5, 1.5 ], radius: [ 0.0008, 0.0008 ], size: [ 1, 1 ], age: [ 0.42, 0.42 ], vary: 0.03 },
	...( flower ? [ one( stalk( { length: 0.036, radius: [ 0.003, 0.0034 ], surface: 'flank', sides: 8, steps: 5, vary: 0.1, terminal: RAY_FLOWER } ) ) ] : [] ),
] } );
const STONES = ( flower: boolean ): Shoot => stalk( { length: 0.003, radius: [ 0.004, 0.004 ], surface: 'flank', sides: 6, steps: 1, vary: 0.1, terminal: STONE_PAIR( flower ) } );
export const STONE_HERB: PlantNumbers = clump( 'stone-herb', [
	{ kind: 'ring', count: [ 1, 1 ], member: STONES( true ), rise: [ 1.5, 1.5 ], radius: [ 0, 0 ], drop: [ 0.014, 0.014 ], size: [ 1.1, 1.1 ], age: [ 0.4, 0.4 ], vary: 0.1 },
	{ kind: 'ring', count: [ 5, 7 ], member: STONES( false ), rise: [ 1.4, 1.3 ], radius: [ 0.038, 0.048 ], drop: [ 0.014, 0.02 ], size: [ 1, 0.75 ], age: [ 0.36, 0.5 ], lightness: [ 1.1, 0.85 ], warmth: [ - 0.5, 0.6 ], vary: 0.16 },
	{ kind: 'ring', count: [ 3, 6 ], member: STONES( false ), rise: [ 1.35, 1.2 ], radius: [ 0.074, 0.088 ], drop: [ 0.016, 0.024 ], size: [ 0.95, 0.6 ], age: [ 0.36, 0.5 ], lightness: [ 1.1, 0.85 ], warmth: [ - 0.5, 0.6 ], vary: 0.2 },
], {
	flank: { kind: 'rind', ages: [ [ 0.4, 0.42, 0.32 ], [ 0.34, 0.34, 0.26 ], [ 0.27, 0.255, 0.2 ], [ 0.22, 0.19, 0.145 ], [ 0.16, 0.13, 0.095 ], [ 0.09, 0.075, 0.056 ] ], gloss: 0.6, shine: 0.16, paint: { fibres: 10, long: 1.4, rough: 0.35, pits: 0.6, size: 256 }, relief: 0.0002, mottle: 0.3, flesh: { share: 0.4, deep: 0.004 } },
	back: { kind: 'rind', ages: [ [ 0.42, 0.36, 0.26 ], [ 0.36, 0.27, 0.18 ], [ 0.28, 0.18, 0.11 ], [ 0.2, 0.11, 0.065 ], [ 0.12, 0.065, 0.042 ], [ 0.06, 0.036, 0.026 ] ], gloss: 0.45, shine: 0.26, paint: { fibres: 6, long: 1, rough: 0.5, cracks: 0.9, fissures: 5, pits: 0.8, plates: { across: 4, peel: 0.1 }, size: 512 }, relief: 0.0009, mottle: 0.5, flesh: { share: 0.4, deep: 0.004 }, glow: { colour: [ 1, 0.56, 0.18 ], strength: 0.0012, all: 0.4, inside: 0.6 } },
	ray: petal( [ [ 0.7, 0.62, 0.1 ], [ 0.68, 0.54, 0.05 ], [ 0.64, 0.46, 0.035 ], [ 0.46, 0.28, 0.03 ], [ 0.24, 0.13, 0.03 ], [ 0.1, 0.06, 0.03 ] ], [ 1.05, 1, 0.5 ], { widest: 0.7, base: 0.4, tip: 0.35, foot: 0.4 }, 8, { paint: { veins: 'parallel', outline: { widest: 0.7, base: 0.4, tip: 0.35, foot: 0.4 }, aspect: 8, pairs: 3, size: 64 } } ), pollen: POLLEN, 'ray-thread': POLLEN,
}, { vary: 0.16 } );

// ---- the dew herb (Drosera): a rosette of round red-haired leaves, on every hair a drop that no sun dries; each drop has the moon in it
const HAIR: Shoot = stalk( { length: 0.0062, radius: [ 0.00016, 0.0001 ], surface: 'hair', sides: 3, steps: 4, bend: { arc: 0.4 }, vary: 0.24, terminal: { ...BEAD, surface: 'dew', length: 0.0019, radius: 0.00095, rows: 1, sides: 8 } } );
const DEW_OUTLINE = { widest: 0.62, base: 0.62, tip: 0.36, foot: 0.12 };
const DEW_LEAF: Blade = { kind: 'blade', surface: 'leaf', length: 0.026, width: 0.021, outline: DEW_OUTLINE, rows: 12, columns: 10, bend: { arc: 0.2, limp: 0.3, wander: 0.05 }, cup: 0.5, stalk: { length: 0.052, radius: 0.0011, surface: 'stalk' }, thick: 0.0009, tiles: 4, vary: 0.18, bears: [ { member: HAIR, count: 62, from: 0.1, to: 0.97, lean: [ 0.3, 1.25 ], size: [ 0.75, 1.25 ], rim: 0.42, vary: 0.2 } ] };
export const DEW_HERB: PlantNumbers = clump( 'dew-herb', [
	{ kind: 'ring', count: [ 13, 19 ], member: DEW_LEAF, rise: [ 1.2, 0.12 ], radius: [ 0.002, 0.009 ], size: [ 0.65, 1.12 ], age: [ 0.2, 0.52 ], vary: 0.2 },
	{ kind: 'ring', count: [ 1, 2 ], member: { kind: 'shoot', length: 0.18, radius: [ 0.0011, 0.0007 ], surface: 'stalk', sides: 5, steps: 14, bend: { wander: 0.08, coil: { turns: 0.4, from: 0.7 } }, bare: 0.6, rank: 'alternate', count: 6, crowd: 1, outline: { widest: 0.3, base: 0.4, tip: 0.6, foot: 0.95, end: 0.4 }, angle: [ 0.7, 0.4 ], member: stalk( { length: 0.007, radius: [ 0.0005, 0.0006 ], surface: 'stalk', sides: 4, steps: 3, vary: 0.2, terminal: { kind: 'cluster', rings: [ { kind: 'ring', count: [ 5, 5 ], even: true, member: { kind: 'blade', surface: 'white', length: 0.0072, width: 0.0052, outline: STAR_OUTLINE, rows: 5, columns: 4, bend: { arc: 0.2 }, cup: 0.3, vary: 0.12 }, rise: [ 0.6, 0.5 ], radius: [ 0.0006, 0.0007 ], size: [ 1, 0.95 ], age: [ 0.3, 0.4 ], vary: 0.1 } ] } } ), terminal: false, vary: 0.14, aged: - 0.2 }, rise: [ 1.5, 1.3 ], radius: [ 0, 0.003 ], size: [ 1.05, 0.85 ], age: [ 0.4, 0.4 ], vary: 0.14 },
], {
	leaf: herb( [ [ 0.24, 0.32, 0.06 ], [ 0.18, 0.2, 0.045 ], [ 0.16, 0.1, 0.034 ], [ 0.17, 0.05, 0.034 ], [ 0.14, 0.06, 0.034 ], [ 0.07, 0.042, 0.028 ] ], DEW_OUTLINE, 1.24, { veins: 'fan', pairs: 7, tiles: 4, size: 512 }, { through: [ 1.6, 1.2, 0.4 ], share: 0.45 } ), hair: stem( [ [ 0.5, 0.08, 0.06 ], [ 0.46, 0.035, 0.04 ], [ 0.4, 0.022, 0.03 ], [ 0.27, 0.022, 0.028 ], [ 0.13, 0.03, 0.026 ], [ 0.06, 0.03, 0.024 ] ] ), stalk: stem( [ [ 0.24, 0.24, 0.07 ], [ 0.22, 0.14, 0.055 ], [ 0.2, 0.07, 0.045 ], [ 0.15, 0.05, 0.04 ], [ 0.1, 0.05, 0.034 ], [ 0.055, 0.036, 0.027 ] ] ),
	dew: lamp( [ [ 0.7, 0.78, 0.8 ], [ 0.68, 0.76, 0.78 ], [ 0.64, 0.72, 0.75 ], [ 0.52, 0.56, 0.58 ], [ 0.3, 0.3, 0.3 ], [ 0.1, 0.1, 0.1 ] ], { colour: [ 0.5, 0.82, 1 ], strength: 0.012, all: 1 }, { gloss: 0.04, shine: 1 } ), white: petal( [ [ 0.74, 0.78, 0.72 ], [ 0.8, 0.8, 0.78 ], [ 0.8, 0.78, 0.76 ], [ 0.66, 0.58, 0.48 ], [ 0.38, 0.28, 0.18 ], [ 0.14, 0.1, 0.06 ] ], [ 1, 1, 0.95 ], STAR_OUTLINE, 1.4 ),
} );

// ---- the sword herb: a sheaf of upright blades as straight as swords, the grey of steel, their edges ground bright; it draws metal out of the ground and hums in the wind
const SWORD_OUTLINE = { widest: 0.24, base: 0.3, tip: 0.75, foot: 0.66 };
const SWORD: Blade = { kind: 'blade', surface: 'sword', length: 0.62, width: 0.038, outline: SWORD_OUTLINE, rows: 30, columns: 10, bend: { arc: 0.08, weight: 0.02, wander: 0.025, twist: 0.25 }, fold: 0.5, cup: - 0.1, ages: { edge: - 0.3, tip: - 0.16, keen: 10 }, thick: 0.0012, tiles: 4, vary: 0.16 };
export const SWORD_HERB: PlantNumbers = clump( 'sword-herb', [
	{ kind: 'ring', count: [ 9, 14 ], member: SWORD, rise: [ 1.56, 1.05 ], radius: [ 0.002, 0.04 ], size: [ 1.15, 0.5 ], age: [ 0.42, 0.52 ], vary: 0.18 },
	{ kind: 'ring', count: [ 1, 3 ], member: { ...SWORD, width: 0.028, bend: { arc: 0.5, weight: 0.8, twist: 0.6 }, torn: { count: 1.4, depth: 0.7 } }, rise: [ 0.6, 0.2 ], radius: [ 0.036, 0.044 ], size: [ 0.7, 0.9 ], age: [ 0.84, 0.94 ], vary: 0.24 },
], {
	sword: herb( [ [ 0.56, 0.6, 0.62 ], [ 0.34, 0.38, 0.4 ], [ 0.125, 0.15, 0.165 ], [ 0.12, 0.12, 0.12 ], [ 0.17, 0.125, 0.085 ], [ 0.09, 0.066, 0.048 ] ], SWORD_OUTLINE, 16, { veins: 'parallel', pairs: 15, quilt: 0, midrib: 0.06, streaks: 0.24, tiles: 4 }, { through: [ 1, 1.05, 1 ], share: 0.06, gloss: 0.22, shine: 1, matt: 0.4, pale: 1.15, vein: [ 1.25, 1.25, 1.25 ], relief: 0.0003, glow: { colour: [ [ 0.8, 0.94, 1 ], [ 0.3, 0.38, 0.42 ], [ 0, 0, 0 ], [ 0, 0, 0 ], [ 0, 0, 0 ], [ 0, 0, 0 ] ], strength: 0.006, all: 1 } } ),
} );

// ---- the poison berry (Atropa, Actaea): a low bush of puckered leaves blotched with black, and in every fork black berries that shine like beetles, freckled with a green light: whoever sees the light at dusk leaves them alone
const BANE_OUTLINE = { widest: 0.42, base: 0.55, tip: 0.9, foot: 0.08 };
const BANE_LEAF: Blade = { kind: 'blade', surface: 'leaf', length: 0.115, width: 0.066, outline: BANE_OUTLINE, rows: 44, columns: 16, bend: { arc: 0.6, weight: 0.15, wander: 0.07, twist: 0.2 }, fold: 0.24, cup: - 0.35, wave: { count: 3, height: 0.09 }, pucker: { count: 7, height: 0.11, climb: 1 }, torn: { count: 0.5, depth: 0.5 }, crumple: { height: 0.03, size: 0.4 }, ages: { tip: 0.1, edge: 0.08 }, stalk: { length: 0.018, radius: 0.0014, surface: 'stalk' }, tiles: 2, vary: 0.24 };
const BANE_FRUIT: Turned = { ...BERRY, surface: 'bane', length: 0.0165, radius: 0.0092, sides: 26, rows: 3, lumps: { across: 1.4, height: 0.05 } };
const BANE_JOINT = bunch( [
	{ kind: 'ring', count: [ 1, 2 ], member: BANE_LEAF, rise: [ 1.2, 0.7 ], radius: [ 0.0006, 0.001 ], size: [ 1.05, 0.7 ], age: [ 0.36, 0.52 ], vary: 0.2 },
	{ kind: 'ring', count: [ 0, 3 ], member: stalk( { length: 0.022, radius: [ 0.0008, 0.001 ], surface: 'stalk', sides: 4, steps: 6, bend: { weight: 1.4, limp: - 0.2 }, vary: 0.24, terminal: { kind: 'cluster', rings: [ one( BANE_FRUIT ), { kind: 'ring', count: [ 5, 5 ], even: true, member: { kind: 'blade', surface: 'leaf', length: 0.013, width: 0.0072, outline: BANE_OUTLINE, rows: 5, columns: 4, bend: { arc: 0.3 }, tiles: 2, vary: 0.14 }, rise: [ 0.3, 0.1 ], radius: [ 0.001, 0.0014 ], size: [ 1, 0.9 ], age: [ 0.4, 0.5 ], vary: 0.14 } ] } } ), rise: [ 0.9, 0.2 ], radius: [ 0.0006, 0.001 ], size: [ 1.1, 0.7 ], age: [ 0.44, 0.24 ], vary: 0.24 },
] );
export const POISON_BERRY: PlantNumbers = clump( 'poison-berry', [ { kind: 'ring', count: [ 3, 5 ], member: leafy( 0.42, [ 0.0062, 0.003 ], 6, leafy( 0.24, [ 0.0032, 0.0016 ], 7, BANE_JOINT, { steps: 12, bend: { arc: 0.2, weight: 0.2, wander: 0.16 }, bare: 0.1, terminal: BANE_LEAF } ), { bare: 0.24, angle: [ 0.95, 0.6 ] } ), rise: [ 1.45, 0.85 ], radius: [ 0, 0.04 ], size: [ 1.1, 0.72 ], age: [ 0.46, 0.4 ], vary: 0.2 } ], {
	leaf: herb( [ [ 0.13, 0.19, 0.06 ], [ 0.07, 0.11, 0.042 ], [ 0.036, 0.062, 0.03 ], [ 0.055, 0.04, 0.036 ], [ 0.05, 0.028, 0.034 ], [ 0.04, 0.028, 0.026 ] ], BANE_OUTLINE, 1.74, { pairs: 7, climb: 1, net: 20, spots: 30, holes: 0.6, quilt: 1, tiles: 2 }, { gloss: 0.34, shine: 0.34, mottle: 0.55, vein: [ 1.3, 0.75, 1.2 ], relief: 0.0016 } ), stalk: stem( [ [ 0.16, 0.14, 0.09 ], [ 0.11, 0.07, 0.066 ], [ 0.075, 0.038, 0.05 ], [ 0.06, 0.032, 0.04 ], [ 0.055, 0.034, 0.034 ], [ 0.04, 0.028, 0.025 ] ] ),
	bane: berry( [ [ 0.1, 0.16, 0.05 ], [ 0.05, 0.03, 0.05 ], [ 0.014, 0.0095, 0.018 ], [ 0.012, 0.009, 0.014 ], [ 0.014, 0.0105, 0.013 ], [ 0.018, 0.014, 0.014 ] ], [ 0.8, 0.3, 1 ], { gloss: 0.1, shine: 1, flesh: { share: 0.1, deep: 0.002 }, glow: { colour: [ 0.42, 1, 0.16 ], strength: 0.012, points: { per: 260, share: 0.5 } } } ),
} );

// ---- the bright tip: a herb a hand high whose stem ends in a bud of light; the light runs down the stem and grows fainter, and the lowest leaves have none
const SPRIG_OUTLINE = { widest: 0.5, base: 0.55, tip: 0.7, foot: 0.05 };
const SPRIG_LEAF: Blade = { kind: 'blade', surface: 'leaf', length: 0.062, width: 0.0225, outline: SPRIG_OUTLINE, rows: 26, columns: 10, bend: { arc: 0.5, weight: 0.1, wander: 0.05, twist: 0.14 }, fold: 0.26, cup: - 0.3, wave: { count: 1.7, height: 0.06 }, pucker: { count: 6, height: 0.05, climb: 1 }, ages: { edge: 0.06 }, stalk: { length: 0.006, radius: 0.0008, surface: 'stalk' }, tiles: 4, vary: 0.18 };
const LIGHT_BUD: Cluster = { kind: 'cluster', rings: [
	{ kind: 'ring', count: [ 5, 7 ], member: { ...SPRIG_LEAF, surface: 'shell', length: 0.026, width: 0.013, bend: { arc: - 0.7 }, cup: 0.9, stalk: undefined }, rise: [ 1.25, 0.8 ], radius: [ 0.001, 0.002 ], size: [ 1, 0.85 ], age: [ 0.06, 0.16 ], vary: 0.14 },
	one( { kind: 'turned', surface: 'bead', length: 0.017, radius: 0.0058, section: [ [ 0, 0.3 ], [ 0.25, 0.9 ], [ 0.5, 1 ], [ 0.8, 0.6 ], [ 1, 0 ] ], rows: 3, sides: 18, vary: 0.12 } ),
] };
export const BRIGHT_TIP: PlantNumbers = clump( 'bright-tip', [ { kind: 'ring', count: [ 4, 7 ], member: leafy( 0.26, [ 0.0028, 0.0018 ], 7, SPRIG_LEAF, { rank: 'crossed', count: 6, terminal: LIGHT_BUD, aged: - 0.36, outline: { widest: 0.4, base: 0.5, tip: 0.5, foot: 0.8, end: 0.42 }, angle: [ 1.3, 0.75 ] } ), rise: [ 1.5, 0.95 ], radius: [ 0, 0.03 ], size: [ 1.12, 0.6 ], age: [ 0.48, 0.44 ], vary: 0.2 } ], {
	leaf: herb( [ [ 0.26, 0.42, 0.09 ], [ 0.13, 0.26, 0.055 ], [ 0.055, 0.13, 0.036 ], [ 0.14, 0.15, 0.04 ], [ 0.23, 0.14, 0.045 ], [ 0.1, 0.06, 0.032 ] ], SPRIG_OUTLINE, 2.75, { pairs: 7, climb: 1, tiles: 4 }, { gloss: 0.36, share: 0.46, vein: [ 1.6, 1.6, 1.4 ], glow: { colour: [ [ 0.4, 1, 0.24 ], [ 0.2, 0.62, 0.13 ], [ 0.03, 0.09, 0.02 ], [ 0, 0, 0 ], [ 0, 0, 0 ], [ 0, 0, 0 ] ], strength: 0.008, veins: 0.9, all: 0.1 } } ),
	shell: herb( [ [ 0.4, 0.56, 0.2 ], [ 0.3, 0.46, 0.13 ], [ 0.12, 0.22, 0.05 ], [ 0.16, 0.16, 0.045 ], [ 0.23, 0.14, 0.045 ], [ 0.1, 0.06, 0.032 ] ], SPRIG_OUTLINE, 2, { pairs: 6, size: 256 }, { share: 0.6, glow: { colour: [ 0.5, 1, 0.32 ], strength: 0.012, all: 1 } } ),
	stalk: { ...stem( [ [ 0.26, 0.4, 0.1 ], [ 0.18, 0.27, 0.07 ], [ 0.13, 0.17, 0.055 ], [ 0.15, 0.12, 0.05 ], [ 0.12, 0.08, 0.042 ], [ 0.06, 0.044, 0.03 ] ] ), glow: { colour: [ [ 0.4, 1, 0.24 ], [ 0.2, 0.6, 0.12 ], [ 0.02, 0.06, 0.012 ], [ 0, 0, 0 ], [ 0, 0, 0 ], [ 0, 0, 0 ] ], strength: 0.008, all: 1 } },
	bead: lamp( [ [ 0.74, 0.9, 0.6 ], [ 0.72, 0.88, 0.56 ], [ 0.68, 0.84, 0.5 ], [ 0.5, 0.58, 0.34 ], [ 0.28, 0.28, 0.18 ], [ 0.1, 0.1, 0.07 ] ], { colour: [ 0.6, 1, 0.42 ], strength: 0.045, all: 1 } ),
} );

// ---- the vermilion fruit: a bush of old crooked wood, waist high, with leathery leaves like a laurel's; it ripens three to a dozen fruit in many years, as large as a plum, clear red to the stone, warm in the dark
const FRUIT_LEAF_OUTLINE = { widest: 0.46, base: 0.55, tip: 0.8, foot: 0.04 };
const FRUIT_LEAF: Blade = { kind: 'blade', surface: 'leaf', length: 0.092, width: 0.036, outline: FRUIT_LEAF_OUTLINE, rows: 18, columns: 10, bend: { arc: 0.4, weight: 0.05, wander: 0.05, twist: 0.2 }, fold: 0.32, cup: - 0.3, wave: { count: 2, height: 0.06 }, ages: { tip: 0.05, edge: 0.04 }, stalk: { length: 0.012, radius: 0.0011, surface: 'twig' }, tiles: 4, vary: 0.2 };
const VERMILION: Turned = { kind: 'turned', surface: 'fruit', length: 0.04, radius: 0.021, section: [ [ 0.05, 0 ], [ 0.02, 0.2 ], [ 0.03, 0.46 ], [ 0.14, 0.8 ], [ 0.38, 1 ], [ 0.65, 0.94 ], [ 0.88, 0.58 ], [ 0.98, 0.22 ], [ 0.96, 0 ] ], rows: 5, sides: 40, lobes: { count: 1, depth: 0.03 }, lumps: { across: 1, height: 0.02 }, ages: { end: - 0.1 }, vary: 0.14 };
const FRUIT_END: Cluster = { kind: 'cluster', rings: [
	{ kind: 'ring', count: [ 4, 6 ], member: FRUIT_LEAF, rise: [ 1.1, 0.35 ], radius: [ 0.0008, 0.0014 ], size: [ 0.8, 1.05 ], age: [ 0.24, 0.5 ], vary: 0.2 },
	{ kind: 'ring', count: [ 0, 1 ], member: stalk( { length: 0.045, radius: [ 0.0016, 0.0019 ], surface: 'twig', sides: 6, steps: 8, bend: { weight: 3, limp: - 0.3, wander: 0.12 }, vary: 0.2, terminal: VERMILION } ), rise: [ 0.6, 0.2 ], radius: [ 0.001, 0.0016 ], size: [ 1.08, 0.85 ], age: [ 0.46, 0.4 ], vary: 0.12 },
] };
const FRUIT_TWIG: Shoot = { kind: 'shoot', length: 0.2, radius: [ 0.0036, 0.002 ], surface: 'twig', tile: 0.05, sides: 6, steps: 10, bend: { arc: 0.2, weight: 0.1, wander: 0.3, waves: 1.6 }, bare: 0.2, rank: 'spiral', count: 7, crowd: 1.2, outline: { widest: 0.6, base: 0.4, tip: 0.4, foot: 0.6, end: 0.8 }, angle: [ 1.15, 0.6 ], light: 0.6, member: FRUIT_LEAF, terminal: FRUIT_END, vary: 0.22, missing: 0.06, aged: - 0.12 };
const FRUIT_BOUGH: Shoot = { kind: 'shoot', length: 0.3, radius: [ 0.0085, 0.0036 ], surface: 'twig', tile: 0.07, sides: 9, steps: 18, joints: { every: 0.05, depth: 0.06 }, bend: { arc: 0.2, weight: - 0.2, wander: 0.5, waves: 1.8 }, bare: 0.26, rank: 'spiral', count: 5, crowd: 1.1, outline: { widest: 0.55, base: 0.4, tip: 0.4, foot: 0.7, end: 0.85 }, angle: [ 0.95, 0.6 ], light: 0.3, member: { ...FRUIT_TWIG, terminal: true }, terminal: FRUIT_TWIG, vary: 0.24, woody: 0.3 };
export const VERMILION_FRUIT: PlantNumbers = clump( 'vermilion-fruit', [ { kind: 'ring', count: [ 1, 2 ], member: { ...FRUIT_BOUGH, length: 0.42, radius: [ 0.019, 0.0085 ], sides: 16, steps: 30, joints: { every: 0.07, depth: 0.09 }, bend: { arc: 0.3, wander: 0.6, waves: 1.8 }, bare: 0.3, count: 4, angle: [ 1.05, 0.6 ], member: FRUIT_BOUGH, terminal: FRUIT_BOUGH }, rise: [ 1.4, 1.05 ], radius: [ 0, 0.03 ], drop: [ 0.02, 0.02 ], size: [ 1.1, 0.8 ], age: [ 0.46, 0.42 ], vary: 0.18 } ], {
	leaf: herb( [ [ 0.19, 0.27, 0.05 ], [ 0.08, 0.14, 0.032 ], [ 0.028, 0.068, 0.021 ], [ 0.1, 0.095, 0.028 ], [ 0.2, 0.1, 0.035 ], [ 0.09, 0.052, 0.03 ] ], FRUIT_LEAF_OUTLINE, 2.55, { pairs: 8, climb: 0.9, tiles: 4 }, { gloss: 0.24, shine: 0.6, vein: [ 1.7, 1.5, 1.3 ] } ),
	twig: { ...VINE, ages: [ [ 0.16, 0.17, 0.075 ], [ 0.15, 0.115, 0.075 ], [ 0.13, 0.095, 0.068 ], [ 0.105, 0.078, 0.058 ], [ 0.08, 0.06, 0.046 ], [ 0.05, 0.039, 0.031 ] ] },
	fruit: berry( [ [ 0.42, 0.44, 0.07 ], [ 0.66, 0.2, 0.03 ], [ 0.6, 0.03, 0.014 ], [ 0.42, 0.015, 0.013 ], [ 0.18, 0.014, 0.014 ], [ 0.07, 0.016, 0.014 ] ], [ 1, 0.2, 0.06 ], { gloss: 0.12, shine: 0.85, paint: { fibres: 20, long: 4, rough: 0.2, pits: 0.5, size: 256 }, flesh: { share: 0.75, deep: 0.012, tint: [ 1, 0.2, 0.06 ] }, glow: { colour: [ 1, 0.16, 0.035 ], strength: 0.007, all: 1, inside: 0.8 } } ),
} );

// ---- spirit rice (Oryza): a hill of a dozen culms, a metre high, narrow rough leaves, and ears that hang over with their own weight, every grain a grain of gold; a field of it lights the haze over it
const RICE_LEAF: Blade = { kind: 'blade', surface: 'strap', length: 0.42, width: 0.0125, outline: { widest: 0.24, base: 0.4, tip: 1.05, foot: 0.75 }, rows: 30, columns: 6, bend: { arc: 0.3, weight: 0.8, limp: 0.9, wander: 0.08, twist: 0.9 }, fold: 0.4, ages: { tip: 0.3, keen: 6 }, tiles: 4, vary: 0.22 };
const GRAIN: Turned = { kind: 'turned', surface: 'grain', length: 0.0085, radius: 0.0019, section: [ [ 0, 0.3 ], [ 0.15, 0.75 ], [ 0.5, 1 ], [ 0.85, 0.6 ], [ 1, 0 ] ], rows: 1, sides: 7, lobes: { count: 2, depth: 0.2 }, vary: 0.14 };
const GRAINS: Shoot = { kind: 'shoot', length: 0.085, radius: [ 0.0005, 0.0003 ], surface: 'culm', sides: 3, steps: 9, bend: { weight: 0.7, wander: 0.1 }, bare: 0.12, rank: 'alternate', count: 12, crowd: 1, outline: { widest: 0.4, base: 0.3, tip: 0.3, foot: 0.95, end: 0.95 }, angle: [ 0.42, 0.24 ], member: GRAIN, terminal: true, vary: 0.12 };
const EAR: Shoot = { kind: 'shoot', length: 0.2, radius: [ 0.0011, 0.0005 ], surface: 'culm', sides: 5, steps: 20, bend: { arc: 0.5, weight: 2.6, limp: 0.4, wander: 0.08 }, bare: 0.14, rank: 'spiral', count: 11, crowd: 1.1, outline: { widest: 0.35, base: 0.5, tip: 0.6, foot: 0.8, end: 0.5 }, angle: [ 0.4, 0.2 ], light: 0, member: GRAINS, terminal: GRAINS, vary: 0.14 };
export const SPIRIT_RICE: PlantNumbers = clump( 'spirit-rice', [
	{ kind: 'ring', count: [ 9, 13 ], member: { kind: 'shoot', length: 0.66, radius: [ 0.0026, 0.0015 ], surface: 'culm', sides: 6, steps: 24, joints: { every: 0.17, depth: 0.1 }, bend: { arc: 0.14, wander: 0.05 }, bare: 0.24, rank: 'alternate', count: 3, crowd: 1, outline: { widest: 0.5, base: 0.4, tip: 0.4, foot: 0.85, end: 0.85 }, angle: [ 0.45, 0.35 ], member: RICE_LEAF, terminal: EAR, vary: 0.1, aged: - 0.05 }, rise: [ 1.5, 1.15 ], radius: [ 0, 0.035 ], size: [ 1.06, 0.86 ], age: [ 0.5, 0.6 ], vary: 0.14 },
	{ kind: 'ring', count: [ 6, 10 ], member: RICE_LEAF, rise: [ 1.4, 0.7 ], radius: [ 0.01, 0.04 ], size: [ 0.8, 1 ], age: [ 0.5, 0.9 ], vary: 0.26 },
], {
	strap: herb( [ [ 0.2, 0.3, 0.05 ], [ 0.13, 0.21, 0.036 ], [ 0.11, 0.155, 0.03 ], [ 0.3, 0.26, 0.055 ], [ 0.44, 0.31, 0.11 ], [ 0.24, 0.165, 0.075 ] ], RICE_LEAF.outline, 33, { veins: 'parallel', pairs: 9, quilt: 0, size: 512, tiles: 4 }, { gloss: 0.5, relief: 0.0002 } ), culm: stem( [ [ 0.24, 0.32, 0.075 ], [ 0.21, 0.26, 0.06 ], [ 0.23, 0.22, 0.06 ], [ 0.34, 0.27, 0.085 ], [ 0.38, 0.28, 0.12 ], [ 0.2, 0.15, 0.08 ] ] ),
	grain: { kind: 'rind', ages: [ [ 0.4, 0.5, 0.12 ], [ 0.6, 0.5, 0.11 ], [ 0.7, 0.46, 0.075 ], [ 0.62, 0.35, 0.06 ], [ 0.42, 0.25, 0.08 ], [ 0.2, 0.13, 0.06 ] ], gloss: 0.42, shine: 0.36, paint: { fibres: 7, long: 4, rough: 0.3, size: 64 }, relief: 0.0001, mottle: 0.12, flesh: { share: 0.4, deep: 0.001 }, glow: { colour: [ 1, 0.7, 0.2 ], strength: 0.003, all: 1 } },
}, { crowns: [ 1, 1 ] } );

// ---- the root of a ginseng three hundred years old, as it lies when it is washed: a ringed neck, a body with arms and legs like a little man's, and a beard of fine roots as long as itself
const ROOT_HAIR: Shoot = { ...ROOTLET, surface: 'root', length: 0.075, radius: [ 0.0007, 0.0002 ], sides: 4, steps: 14, bend: { wander: 0.7, waves: 2.6, weight: 0.4 } };
const ROOT_LIMB = ( length: number, radius: Shoot[ 'radius' ], count: number, own: Partial<Shoot> = {} ): Shoot => ( { kind: 'shoot', length, radius, surface: 'root', tile: 0.04, sides: 16, steps: 30, joints: { every: 0.0065, depth: 0.045 }, bend: { arc: 0.35, weight: 1.6, limp: - 0.3, wander: 0.5, waves: 1.7 }, bare: 0.36, rank: 'spiral', count, crowd: 1.4, outline: { widest: 0.7, base: 0.4, tip: 0.4, foot: 0.4, end: 0.95 }, angle: [ 0.95, 0.5 ], light: 0, member: ROOT_HAIR, terminal: ROOT_HAIR, vary: 0.26, ...own } );
const ROOT_BODY: Cluster = { kind: 'cluster', rings: [
	{ kind: 'ring', count: [ 2, 2 ], even: true, member: ROOT_LIMB( 0.115, [ 0.0105, 0.0016 ], 14 ), rise: [ 1.2, 1.1 ], radius: [ 0.005, 0.006 ], drop: [ 0.006, 0.008 ], size: [ 1.05, 0.9 ], age: [ 0.42, 0.44 ], vary: 0.12 },
	{ kind: 'ring', count: [ 0, 1 ], member: ROOT_LIMB( 0.08, [ 0.0055, 0.001 ], 8 ), rise: [ 1.2, 1 ], radius: [ 0.002, 0.004 ], drop: [ 0.006, 0.006 ], size: [ 1, 0.8 ], age: [ 0.42, 0.44 ], vary: 0.2 },
	{ kind: 'ring', count: [ 2, 2 ], even: true, member: ROOT_LIMB( 0.078, [ 0.0062, 0.001 ], 8, { bend: { arc: - 0.7, wander: 0.5, waves: 1.6 } } ), rise: [ - 0.1, - 0.4 ], radius: [ 0.008, 0.009 ], drop: [ 0.044, 0.054 ], size: [ 1, 0.85 ], age: [ 0.42, 0.44 ], vary: 0.16 },
] };
export const GINSENG_ROOT: PlantNumbers = clump( 'ginseng-root', [ { kind: 'ring', count: [ 1, 1 ], member: stalk( {
	length: 0.055, radius: [ 0.0036, 0.005 ], surface: 'root', tile: 0.04, sides: 14, steps: 26, joints: { every: 0.0048, depth: 0.2 }, bend: { wander: 0.4, waves: 1.4 }, vary: 0.2,
	terminal: { kind: 'cluster', rings: [ one( stalk( { length: 0.078, radius: [ 0.0125, 0.0115 ], surface: 'root', tile: 0.05, sides: 28, steps: 30, joints: { every: 0.0056, depth: 0.05 }, bend: { wander: 0.2 }, vary: 0.14, terminal: ROOT_BODY } ) ) ] },
} ), rise: [ 0.04, 0.04 ], radius: [ 0, 0 ], drop: [ - 0.013, - 0.013 ], size: [ 1, 1 ], age: [ 0.42, 0.42 ], vary: 0.12 } ], {
	root: { kind: 'rind', ages: [ [ 0.6, 0.5, 0.33 ], [ 0.56, 0.44, 0.27 ], [ 0.5, 0.37, 0.21 ], [ 0.4, 0.27, 0.145 ], [ 0.27, 0.17, 0.09 ], [ 0.14, 0.09, 0.055 ] ], gloss: 0.6, shine: 0.18, paint: { fibres: 26, long: 1.4, rough: 0.5, cracks: 0.25, pits: 0.4, size: 512 }, relief: 0.0004, mottle: 0.3, flesh: { share: 0.4, deep: 0.004, tint: [ 1, 0.8, 0.5 ] }, glow: { colour: [ 1, 0.72, 0.3 ], strength: 0.0012, all: 1, inside: 0.6 } },
} );

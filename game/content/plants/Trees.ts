// The forest's round-crowned trees, 12 to 25 m high, of two kinds that stand mixed: one with long
// leaves of a dozen leaflets that hang in rows (Pometia, Dracontomelon), one with simple leaves of
// 12 to 18 cm that hang round its twigs (Syzygium, Mangifera). Their twigs are stout, as they are
// wherever leaves are large (Corner's rule), and so are the limbs under them. One or two stems, main limbs that fork
// out to the crown's edge, a dome of leaves on the end of each, leaves on the outer twigs only.
import type { Blade, PlantNumbers, Rind, Sheet, Shoot } from '../../../packages/render/plants.ts';
import { CUSHION_MOSS, MOSS_STEM } from './Ground.ts';

const LEAFLET_OUTLINE = { widest: 0.4, base: 0.6, tip: 1.2 };
const LEAFLET: Blade = {
	kind: 'blade', surface: 'leaf', length: 0.145, width: 0.037, outline: LEAFLET_OUTLINE, rows: 8, columns: 4,
	bend: { arc: 0.35, weight: 1.3, limp: 0.3, sweep: 0.12 }, fold: 0.24, cup: - 0.3, wave: { count: 1.8, height: 0.1 }, ages: { tip: 0.04 }, stalk: { length: 0.008, radius: 0.0008, surface: 'twig' }, tiles: 4, vary: 0.26,
};
/** one leaf: its leaflets by turns in two ranks, on a stalk that hangs */
const PINNATE: Shoot = {
	kind: 'shoot', length: 0.4, radius: [ 0.003, 0.0012 ], surface: 'twig', sides: 4, steps: 8, bend: { arc: 0.3, weight: 1.2, wander: 0.1 }, bare: 0.16, rank: 'alternate', count: 12, crowd: 1.1,
	outline: { widest: 0.4, base: 0.35, tip: 0.5, foot: 0.72, end: 0.6 }, angle: [ 1.15, 0.7 ], member: LEAFLET, terminal: true, vary: 0.25, aged: - 0.2,
};
const PINNATE_SPRAY: Shoot = {
	kind: 'shoot', length: 0.42, radius: [ 0.008, 0.0034 ], surface: 'twig', sides: 5, steps: 8, bend: { wander: 0.2, waves: 1.2, weight: - 0.3 }, bare: 0.2, rank: 'spiral', count: 8, crowd: 1.15, light: 0.6,
	outline: { widest: 0.35, base: 0.4, tip: 0.5, foot: 0.75, end: 0.55 }, angle: [ 1.05, 0.6 ], member: PINNATE, terminal: true, vary: 0.25, aged: - 0.06,
};

const OUTLINE = { widest: 0.48, base: 0.7, tip: 0.85 };
const LEAF: Blade = {
	...LEAFLET, length: 0.15, width: 0.05, outline: OUTLINE, bend: { arc: 0.45, weight: 1.2, limp: 0.35 }, stalk: { length: 0.018, radius: 0.0008, surface: 'twig' },
};
const SIDE: Shoot = {
	kind: 'shoot', length: 0.2, radius: [ 0.0034, 0.0018 ], surface: 'twig', sides: 4, steps: 6, bend: { wander: 0.2, weight: - 0.35 }, bare: 0.22, rank: 'spiral', count: 8, crowd: 1.3,
	outline: { widest: 0.4, base: 0.4, tip: 0.4, foot: 0.75, end: 0.55 }, angle: [ 1.3, 0.55 ], light: 0.7, member: LEAF, terminal: true, vary: 0.25, aged: - 0.2,
};
const SPRAY: Shoot = { ...PINNATE_SPRAY, length: 0.46, count: 5, member: SIDE };

const LEAVES: Sheet = {
	kind: 'sheet', ages: [ [ 0.145, 0.15, 0.036 ], [ 0.082, 0.122, 0.022 ], [ 0.044, 0.081, 0.017 ], [ 0.145, 0.138, 0.026 ], [ 0.22, 0.1, 0.04 ], [ 0.1, 0.06, 0.035 ] ],
	through: [ 1.4, 1.8, 0.4 ], share: 0.48, gloss: 0.58, shine: 0.16, matt: 0.75, pale: 1.08,
	paint: { veins: 'pinnate', outline: OUTLINE, aspect: 3.0, pairs: 9, climb: 0.75, swing: 1, net: 30, midrib: 0.05, quilt: 0.7, spots: 2, tiles: 4, size: 256 }, relief: 0.0006, mottle: 0.16, vein: [ 1.3, 1.2, 1.15 ],
};
const TWIG: Rind = {
	kind: 'rind', ages: [ [ 0.033, 0.036, 0.014 ], [ 0.03, 0.03, 0.014 ], [ 0.028, 0.024, 0.014 ], [ 0.025, 0.019, 0.013 ], [ 0.021, 0.016, 0.011 ], [ 0.017, 0.013, 0.009 ] ], gloss: 0.8, shine: 0.05, paint: { fibres: 18, long: 6, rough: 0.5, size: 256 }, relief: 0.0005, mottle: 0.2,
};
const BARK: Rind = {
	kind: 'rind', ages: [ [ 0.036, 0.036, 0.02 ], [ 0.039, 0.034, 0.022 ], [ 0.042, 0.034, 0.023 ], [ 0.042, 0.032, 0.022 ], [ 0.027, 0.021, 0.015 ], [ 0.015, 0.012, 0.009 ] ], gloss: 0.9, shine: 0.05,
	paint: { fibres: 26, long: 3, rough: 0.5, cracks: 0.8, fissures: 12, pits: 0.7, plates: { across: 5, peel: 0.35 }, size: 1024 }, relief: 0.008, mottle: 0.5, weather: { damp: 0.7, algae: 0.75, lichen: 0.28 },
};
const WOOD = { twig: TWIG, bark: BARK, moss: CUSHION_MOSS.surfaces.moss, 'moss-stem': CUSHION_MOSS.surfaces[ 'moss-stem' ] };

export const CANOPY_TREE = {
	name: 'canopy-tree', habit: 'branched', height: 15, fork: 2.2, stems: 2, apart: 0.5,
	limbs: { count: 4, angle: [ 0.35, 1.1 ], bare: 2, every: [ 2.2, 1.5 ], side: 0.4, fork: 0.85, turn: 0.32, orders: 3, rise: 0.05 },
	crown: { radius: 11, depth: 8, lobes: 62, lobe: [ 0.13, 0.21 ], flat: 0.56, uneven: 1.7 }, light: 420, step: 0.19, keep: 0.42, waver: 0.42, rise: 0.02, twig: 0.013, pipe: 1.92,
	surface: 'bark', age: [ 0.8, 0.45 ], flare: { by: 0.9, over: 0.55, roots: 5 }, relief: { across: 11, depth: 0.012, run: 0.4, broken: 0.8, fine: 0.012 },
	// (the moss keeps to the stems and the thick limbs: thin ones dry too fast)
	dress: [ { member: MOSS_STEM, repeat: 24, per: 420, girth: 0.2, slant: [ - 0.4, 0.9 ], top: 0.8, size: [ 0.8, 2 ], age: [ 0.3, 0.7 ], stands: { over: 0.5, share: 0.42 } } ],
	spray: { shoot: PINNATE_SPRAY, variants: 9, size: [ 0.45, 1.05 ], below: 0.04, share: 1, per: 1, out: 0.6, sky: 0.9, age: [ 0.36, 0.64 ] }, shade: 30,
	surfaces: { leaf: { ...LEAVES, gloss: 0.68, shine: 0.07, paint: { ...LEAVES.paint, outline: LEAFLET_OUTLINE, aspect: 3.85 } }, ...WOOD },
} satisfies PlantNumbers;
export const LAUREL_TREE: PlantNumbers = {
	...CANOPY_TREE, name: 'laurel-tree',
	limbs: { ...CANOPY_TREE.limbs, every: [ 1.4, 1 ], orders: 2 }, crown: { ...CANOPY_TREE.crown, depth: 6.5, lobe: [ 0.1, 0.17 ] },
	spray: { ...CANOPY_TREE.spray, shoot: SPRAY, size: [ 0.55, 1 ] }, surfaces: { leaf: LEAVES, ...WOOD },
};

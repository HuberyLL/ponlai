// The forest's round-crowned trees: broadleaves of 12 to 25 m (Ficus, Syzygium, Litsea), one or two
// stems, wide crowns of many domes, leaves of 7 to 10 cm on the outer twigs only.
import type { Blade } from '../../render/vegetation/grown/Blade.ts';
import type { PlantNumbers } from '../../render/vegetation/grown/Grown.ts';
import type { Shoot } from '../../render/vegetation/grown/Shoot.ts';
import type { Rind, Sheet } from '../../render/vegetation/grown/Surface.ts';

const OUTLINE = { widest: 0.48, base: 0.7, tip: 0.85 };
const LEAF: Blade = {
	kind: 'blade', surface: 'leaf', length: 0.092, width: 0.026, outline: OUTLINE, rows: 7, columns: 4,
	bend: { arc: 0.4, weight: 1.7, limp: 0.45 }, fold: 0.24, cup: - 0.3, wave: { count: 1.8, height: 0.1 }, ages: { tip: 0.04 }, stalk: { length: 0.012, radius: 0.0008, surface: 'twig' }, tiles: 4, vary: 0.26,
};
const SIDE: Shoot = {
	kind: 'shoot', length: 0.17, radius: [ 0.0022, 0.0011 ], surface: 'twig', sides: 4, steps: 6, bend: { wander: 0.2, weight: 0.5 }, bare: 0.25, rank: 'spiral', count: 6, crowd: 1.25, outline: { widest: 0.5, base: 0.4, tip: 0.4, foot: 0.6, end: 0.6 }, angle: [ 1.15, 0.55 ], light: 0.8, member: LEAF, terminal: true, vary: 0.25, aged: - 0.2,
};
const SPRAY: Shoot = {
	kind: 'shoot', length: 0.5, radius: [ 0.0052, 0.0022 ], surface: 'twig', sides: 5, steps: 8, bend: { wander: 0.2, waves: 1.2, weight: 0.5 }, bare: 0.15, rank: 'spiral', count: 7, crowd: 1.15, outline: { widest: 0.35, base: 0.4, tip: 0.5, foot: 0.75, end: 0.55 }, angle: [ 1.05, 0.65 ], lift: 0.3, member: SIDE, terminal: true, vary: 0.25, aged: - 0.06,
};
const LEAVES: Sheet = {
	kind: 'sheet', ages: [ [ 0.15, 0.115, 0.024 ], [ 0.112, 0.115, 0.016 ], [ 0.06, 0.082, 0.013 ], [ 0.18, 0.13, 0.024 ], [ 0.24, 0.1, 0.04 ], [ 0.1, 0.06, 0.035 ] ],
	through: [ 1.9, 1.85, 0.4 ], share: 0.48, gloss: 0.58, shine: 0.16, matt: 0.75, pale: 1.08,
	paint: { veins: 'pinnate', outline: OUTLINE, aspect: 3.0, pairs: 9, climb: 0.75, swing: 1, net: 30, midrib: 0.05, quilt: 0.7, spots: 2, tiles: 4, size: 256 }, relief: 0.0006, mottle: 0.16, vein: [ 1.3, 1.2, 1.15 ],
};
const TWIG: Rind = {
	kind: 'rind', ages: [ [ 0.06, 0.065, 0.025 ], [ 0.055, 0.055, 0.025 ], [ 0.05, 0.043, 0.026 ], [ 0.045, 0.035, 0.024 ], [ 0.038, 0.029, 0.02 ], [ 0.03, 0.023, 0.017 ] ], gloss: 0.8, paint: { fibres: 18, long: 6, rough: 0.5, size: 256 }, relief: 0.0005, mottle: 0.2,
};
const BARK: Rind = {
	kind: 'rind', ages: [ [ 0.026, 0.028, 0.015 ], [ 0.024, 0.023, 0.014 ], [ 0.021, 0.018, 0.013 ], [ 0.018, 0.015, 0.011 ], [ 0.014, 0.012, 0.009 ], [ 0.011, 0.009, 0.007 ] ], gloss: 0.85, paint: { fibres: 14, long: 3.5, rough: 1, cracks: 0.6, plates: { across: 6, peel: 0.5 }, size: 1024 }, relief: 0.014, mottle: 0.4,
};
export const CANOPY_TREE: PlantNumbers = {
	name: 'canopy-tree', habit: 'branched', height: 16, fork: 2.4, stems: 2, apart: 0.42,
	crown: { radius: 12, depth: 7, lobes: 62, lobe: [ 0.11, 0.21 ], flat: 0.6, uneven: 2.2 }, light: 560, step: 0.19, keep: 0.42, waver: 0.42, rise: 0.02, twig: 0.0074, pipe: 2,
	surface: 'bark', age: [ 0.8, 0.45 ], flare: { by: 0.9, over: 0.55, roots: 5 }, spray: { shoot: SPRAY, variants: 9, size: [ 0.7, 1.15 ], below: 0.028, share: 0.75, per: 2, out: 0.5, sky: 0.9, age: [ 0.2, 0.6 ] }, shade: 100,
	surfaces: { leaf: LEAVES, twig: TWIG, bark: BARK },
};

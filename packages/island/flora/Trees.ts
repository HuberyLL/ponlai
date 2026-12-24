// The forest's round-crowned trees: broadleaves of 12 to 25 m (Ficus, Syzygium, Litsea), one or two
// stems, wide crowns of many domes, leaves of 7 to 10 cm on the outer twigs only.
import type { Blade } from '../../render/vegetation/grown/Blade.ts';
import type { PlantNumbers } from '../../render/vegetation/grown/Grown.ts';
import type { Shoot } from '../../render/vegetation/grown/Shoot.ts';
import type { Rind, Sheet } from '../../render/vegetation/grown/Surface.ts';

const OUTLINE = { widest: 0.48, base: 0.7, tip: 0.85 };
const LEAF: Blade = {
	kind: 'blade', surface: 'leaf', length: 0.108, width: 0.037, outline: OUTLINE, rows: 7, columns: 4,
	bend: { arc: 0.5, weight: 0.75, limp: 0.2 }, fold: 0.24, cup: - 0.3, wave: { count: 1.8, height: 0.1 }, ages: { tip: 0.04 }, stalk: { length: 0.012, radius: 0.0008, surface: 'twig' }, tiles: 4, vary: 0.26,
};
const SIDE: Shoot = {
	kind: 'shoot', length: 0.24, radius: [ 0.0024, 0.0012 ], surface: 'twig', sides: 4, steps: 6, bend: { wander: 0.12, weight: 0.15 }, bare: 0.22, rank: 'spiral', count: 8, crowd: 1.5, outline: { widest: 0.5, base: 0.4, tip: 0.4, foot: 0.6, end: 0.6 }, angle: [ 1.15, 0.55 ], light: 0.8, member: LEAF, terminal: true, vary: 0.25, aged: - 0.2,
};
const SPRAY: Shoot = {
	kind: 'shoot', length: 0.5, radius: [ 0.0052, 0.0022 ], surface: 'twig', sides: 5, steps: 8, bend: { wander: 0.12, waves: 1.2, weight: 0.12 }, bare: 0.12, rank: 'alternate', count: 6, crowd: 1.15, outline: { widest: 0.35, base: 0.4, tip: 0.5, foot: 0.75, end: 0.55 }, angle: [ 1.0, 0.6 ], lift: 0.22, member: SIDE, terminal: true, vary: 0.25, aged: - 0.06,
};
const LEAVES: Sheet = {
	kind: 'sheet', ages: [ [ 0.16, 0.24, 0.05 ], [ 0.1, 0.185, 0.034 ], [ 0.05, 0.108, 0.026 ], [ 0.21, 0.16, 0.035 ], [ 0.24, 0.1, 0.04 ], [ 0.1, 0.06, 0.035 ] ],
	through: [ 1.35, 1.3, 0.38 ], share: 0.46, gloss: 0.5, shine: 0.3, matt: 0.7, pale: 1.3,
	paint: { veins: 'pinnate', outline: OUTLINE, aspect: 2.45, pairs: 9, climb: 0.75, swing: 1, net: 30, midrib: 0.05, quilt: 0.7, spots: 2, tiles: 4, size: 256 }, relief: 0.0006, mottle: 0.16, vein: [ 1.3, 1.2, 1.15 ],
};
const TWIG: Rind = {
	kind: 'rind', ages: [ [ 0.13, 0.13, 0.055 ], [ 0.13, 0.12, 0.055 ], [ 0.12, 0.1, 0.06 ], [ 0.11, 0.085, 0.055 ], [ 0.09, 0.066, 0.045 ], [ 0.07, 0.05, 0.036 ] ], gloss: 0.75, paint: { fibres: 18, long: 6, rough: 0.5, size: 256 }, relief: 0.0005, mottle: 0.2,
};
const BARK: Rind = {
	kind: 'rind', ages: [ [ 0.09, 0.08, 0.05 ], [ 0.085, 0.072, 0.048 ], [ 0.07, 0.057, 0.04 ], [ 0.056, 0.045, 0.032 ], [ 0.042, 0.034, 0.025 ], [ 0.03, 0.024, 0.018 ] ], gloss: 0.85, paint: { fibres: 14, long: 3.5, rough: 1, size: 1024 }, relief: 0.014, mottle: 0.4,
};
export const CANOPY_TREE: PlantNumbers = {
	name: 'canopy-tree', habit: 'branched', height: 16, fork: 3.4, stems: 2, apart: 0.42,
	crown: { radius: 9.5, depth: 10.5, lobes: 80, lobe: [ 0.12, 0.25 ], flat: 0.62, uneven: 1.2 }, light: 620, step: 0.19, keep: 0.6, waver: 0.22, rise: 0.05, twig: 0.0066, pipe: 2,
	surface: 'bark', age: [ 0.8, 0.45 ], flare: { by: 0.9, over: 0.55, roots: 5 }, spray: { shoot: SPRAY, variants: 9, size: [ 0.7, 1.15 ], below: 0.02, share: 0.8, per: 3, out: 0.5, sky: 0.9, age: [ 0.36, 0.62 ] }, shade: 60,
	surfaces: { leaf: LEAVES, twig: TWIG, bark: BARK },
};

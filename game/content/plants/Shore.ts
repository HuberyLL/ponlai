// What grows behind a beach: the leaning palm over its dead fronds, the palm on a brush of black
// roots, the one clad in long pale strips, the great tree on its stilts at the water, the sword-leaved
// tree, the feathered and the strap-leaved clumps on the sand, and what the wind and the sea have
// left lying there.
import type { Blade, Dress, PlantNumbers, Rind, Ring, Roots, Sheet, Shoot, Turned } from '../../../packages/render/plants.ts';
import { BROKEN, FALLEN, FALLEN_TWIG, LITTER } from './Ground.ts';
import { FAN_PALM, FIBRE, FROND, LEAFLET, LEAFLET_SHEET, RACHIS } from './Palms.ts';
import { EVEN, stalk } from './Stalk.ts';
import { CANOPY_TREE, LAUREL_TREE } from './Trees.ts';
import { ROOTLET, VINE } from './Vines.ts';

const FIBRES = FAN_PALM.surfaces.fibre as Sheet, TWIG = CANOPY_TREE.surfaces.twig as Rind;

// ---- the beach palm (Cocos nucifera): 8 to 13 m, a leaning stem of 30 cm with ring scars, two dozen fronds of 4 to 5 m, the dead ones hung round the stem, nuts under them
const COCO_OUTLINE = { widest: 0.24, base: 0.6, tip: 0.85, foot: 0.4 };
const COCO_LEAFLET: Blade = {
	...LEAFLET, length: 0.74, width: 0.044, outline: COCO_OUTLINE, rows: 20, columns: 4, bend: { arc: 0.2, weight: 1.7, limp: 0.8, wander: 0.03, waves: 1.2, twist: 0.5 }, fold: 0.5, cup: - 0.2, wave: undefined, ages: { tip: 0.5, edge: 0.05, from: 0.82 }, torn: { count: 0.2, depth: 0.95 }, vary: 0.16,
};
const COCO_FROND: Shoot = {
	...FROND, length: 4.8, radius: [ 0.046, 0.006 ], sides: 10, steps: 44, groove: 0.3, bend: { arc: 0.3, weight: 1, limp: 0.55, wander: 0.03, twist: 0.6 }, bare: 0.2, count: 86, crowd: 1.06, outline: { widest: 0.42, base: 0.4, tip: 0.5, foot: 0.4, end: 0.28 }, narrow: 0.4, angle: [ 1.2, 0.42 ],
	lift: 0.22, tilt: 0.25, member: COCO_LEAFLET, vary: 0.13, missing: 0.03, harm: 2.4, unrest: 0.14,
};
const DRY_COCO: Shoot = { ...COCO_FROND, length: 3.4, bend: { arc: 0.3, weight: 1.15, limp: 0.3, wander: 0.09 }, missing: 0.12, harm: 6, unrest: 0.4, member: { ...COCO_LEAFLET, length: 0.62, width: 0.034, fold: 0.8, bend: { arc: 0.4, weight: 2.4, limp: 0.2, wander: 0.09, twist: 1.6 }, crumple: { height: 0.34, size: 2.2 }, torn: { count: 1.2, depth: 1 } } };
const COCO_CROWN: Ring = { kind: 'ring', count: [ 26, 32 ], member: COCO_FROND, rise: [ 1.48, - 0.5 ], open: 0.9, radius: [ 0.03, 0.14 ], drop: [ 0, 0.32 ], size: [ 0.62, 1.05 ], age: [ 0.22, 0.62 ], weight: [ 0.5, 1.4 ], lightness: [ 1.1, 0.9 ], vary: 0.24 };
const BOOT: Shoot = stalk( { length: 0.4, radius: [ 0.056, 0.022 ], surface: 'rachis', sides: 14, steps: 12, groove: 0.75, bend: { arc: 0.45, weight: 0.1, wander: 0.08 }, vary: 0.45 } );
const NUT: Turned = { kind: 'turned', surface: 'nut', length: 0.23, radius: 0.092, section: [ [ 0, 0 ], [ 0.02, 0.4 ], [ 0.34, 1 ], [ 0.72, 0.84 ], [ 0.97, 0.28 ], [ 1, 0 ] ], rows: 5, sides: 20, lobes: { count: 3, depth: 0.14 }, lumps: { across: 1.6, height: 0.05 }, ages: { end: 0.1 }, vary: 0.18 };
const NUTS: Shoot = { kind: 'shoot', length: 0.62, radius: [ 0.017, 0.009 ], surface: 'rachis', sides: 7, steps: 14, bend: { weight: 2.4, limp: - 0.4 }, bare: 0.42, rank: 'spiral', count: 7, crowd: 1, outline: EVEN, angle: [ 1.3, 0.7 ], member: NUT, vary: 0.34, missing: 0.15 };
const SHEATH: Ring = { kind: 'ring', count: [ 150, 200 ], member: { ...FIBRE, length: 0.5, width: 0.008 }, rise: [ 1.3, - 1.1 ], radius: [ 0.1, 0.15 ], drop: [ - 0.1, 0.55 ], size: [ 0.4, 1.3 ], age: [ 0.7, 1 ], vary: 0.7 };
const PALM_BARK: Rind = {
	kind: 'rind', ages: [ [ 0.3, 0.265, 0.2 ], [ 0.28, 0.24, 0.18 ], [ 0.25, 0.205, 0.15 ], [ 0.19, 0.15, 0.108 ], [ 0.12, 0.092, 0.066 ], [ 0.05, 0.038, 0.029 ] ],
	gloss: 0.85, shine: 0.1, paint: { fibres: 26, long: 6, rough: 0.6, cracks: 0.7, fissures: 9, pits: 0.4, size: 1024 }, relief: 0.004, mottle: 0.5, weather: { damp: 0.4, algae: 0.2, lichen: 0.5 },
};
const SUNNY: Sheet = { ...LEAFLET_SHEET, ages: [ [ 0.21, 0.28, 0.05 ], [ 0.115, 0.185, 0.036 ], [ 0.055, 0.11, 0.028 ], [ 0.18, 0.155, 0.035 ], [ 0.32, 0.235, 0.12 ], [ 0.23, 0.165, 0.1 ] ], paint: { ...LEAFLET_SHEET.paint, outline: COCO_OUTLINE, aspect: 17, pairs: 8, streaks: 0.14 } };
export const BEACH_PALM: PlantNumbers = {
	name: 'beach-palm', habit: 'trunk', height: [ 8, 11.5 ], radius: [ 0.19, 0.13 ], surface: 'bark', sides: 56, bend: { weight: - 0.7, wander: 0.05, waves: 0.8 }, lean: 0.42,
	scars: { every: 0.085, depth: 0.075, stain: 0.4, uneven: 0.6 }, lumps: { height: 0.05, over: 0.6 }, flare: { by: 0.85, over: 0.45 }, age: [ 0.5, 0.25 ],
	rings: [
		COCO_CROWN,
		{ ...COCO_CROWN, count: [ 34, 44 ], member: DRY_COCO, rise: [ 0.2, - 1.15 ], open: 1, radius: [ 0.12, 0.15 ], drop: [ 0.2, 0.95 ], size: [ 0.32, 0.85 ], age: [ 0.84, 1 ], weight: [ 0.6, 1 ], lightness: [ 0.95, 0.6 ], vary: 0.4 },
		{ kind: 'ring', count: [ 16, 22 ], member: BOOT, rise: [ 1.1, 0.5 ], radius: [ 0.1, 0.13 ], drop: [ 0, 0.6 ], size: [ 0.6, 1.2 ], age: [ 0.6, 1 ], vary: 0.4 },
		{ kind: 'ring', count: [ 2, 5 ], member: NUTS, rise: [ 0.4, - 0.3 ], radius: [ 0.1, 0.14 ], drop: [ 0.15, 0.35 ], size: [ 0.8, 1.15 ], age: [ 0.2, 0.9 ], vary: 0.4 },
		SHEATH,
	],
	surfaces: {
		bark: PALM_BARK, leaflet: SUNNY, rachis: { ...RACHIS, ages: [ [ 0.27, 0.32, 0.08 ], [ 0.25, 0.27, 0.075 ], [ 0.22, 0.21, 0.07 ], [ 0.24, 0.17, 0.08 ], [ 0.24, 0.16, 0.09 ], [ 0.14, 0.095, 0.06 ] ] }, fibre: FIBRES,
		nut: { kind: 'rind', ages: [ [ 0.13, 0.2, 0.035 ], [ 0.15, 0.2, 0.035 ], [ 0.24, 0.21, 0.05 ], [ 0.25, 0.15, 0.06 ], [ 0.17, 0.1, 0.055 ], [ 0.09, 0.058, 0.036 ] ], gloss: 0.42, shine: 0.4, paint: { fibres: 22, long: 5, rough: 0.25, cracks: 0.2, pits: 0.3, size: 512 }, relief: 0.0008, mottle: 0.3 },
	},
};

// ---- the palm on its brush of roots (Phoenix's crown, a screw pine's foot): 5 to 8 m, at the foot thousands of thin black roots that fall to the ground all round
const PHOENIX_LEAFLET: Blade = { ...COCO_LEAFLET, length: 0.4, width: 0.024, rows: 14, bend: { arc: 0.2, weight: 0.45, limp: 0.8, wander: 0.03, twist: 0.3 }, fold: 0.6, ages: { tip: 0.4, edge: 0.05, from: 0.88 }, torn: undefined };
const PHOENIX: Shoot = { ...COCO_FROND, length: 2.9, radius: [ 0.026, 0.004 ], bend: { arc: 0.45, weight: 0.85, limp: 0.5, wander: 0.03, twist: 0.4 }, bare: 0.12, count: 84, crowd: 1, outline: { widest: 0.45, base: 0.35, tip: 0.5, foot: 0.3, end: 0.35 }, angle: [ 1.1, 0.5 ], lift: 0.38, tilt: 0.1, member: PHOENIX_LEAFLET, harm: 1, unrest: 0.3 };
const BRUSH_ROOT: Shoot = {
	kind: 'shoot', length: 0.98, radius: [ 0.0056, 0.0018 ], surface: 'root', sides: 5, steps: 30, bend: { weight: 2.1, limp: 0, wander: 0.24, waves: 4.6 }, bare: 0.3, rank: 'spiral', count: 3, outline: { widest: 0.3, base: 0.3, tip: 0.5, foot: 0.7, end: 0.4 }, angle: [ 0.8, 0.5 ], vary: 0.5,
	member: stalk( { length: 0.34, radius: [ 0.0026, 0.0011 ], surface: 'root', sides: 4, steps: 12, bend: { weight: 1.6, limp: 0, wander: 0.3, waves: 2.6 }, vary: 0.6 } ),
};
export const ROOT_BRUSH_PALM: PlantNumbers = {
	...BEACH_PALM as Extract<PlantNumbers, { habit: 'trunk' }>, name: 'root-brush-palm', height: [ 4.6, 6.6 ], radius: [ 0.17, 0.12 ], lean: 0.3, bend: { weight: - 0.5, wander: 0.06, waves: 0.9 }, scars: { every: 0.06, depth: 0.1, stain: 0.45, uneven: 0.7 }, flare: { by: 0.2, over: 0.5 }, age: [ 0.85, 0.4 ],
	dress: [ { member: BRUSH_ROOT, repeat: 48, per: 3900, from: 0.01, to: 0.185, slant: [ - 1.1, 0.15 ], size: [ 0.4, 1.2 ], age: [ 0.05, 0.95 ], lightness: [ 0.6, 1.6 ], warmth: [ - 0.4, 0.9 ] } ],
	rings: [
		{ ...COCO_CROWN, count: [ 30, 40 ], member: PHOENIX, rise: [ 1.5, - 0.3 ] },
		{ ...COCO_CROWN, count: [ 8, 13 ], member: { ...PHOENIX, bend: { arc: 0.2, weight: 1.6, limp: - 0.2 }, missing: 0.15, harm: 5, member: { ...PHOENIX_LEAFLET, width: 0.015, fold: 1.1, crumple: { height: 0.3, size: 2 }, bend: { weight: 1.8, twist: 1 } } }, rise: [ - 0.4, - 1.2 ], open: 1, radius: [ 0.12, 0.15 ], drop: [ 0.25, 0.7 ], size: [ 0.6, 0.95 ], age: [ 0.85, 1 ], vary: 0.4 },
		{ kind: 'ring', count: [ 24, 32 ], member: { ...BOOT, length: 0.32 }, rise: [ 1.1, 0.5 ], radius: [ 0.1, 0.13 ], drop: [ 0, 0.8 ], size: [ 0.6, 1.2 ], age: [ 0.6, 1 ], vary: 0.4 },
		SHEATH,
	],
	surfaces: {
		...BEACH_PALM.surfaces, leaflet: { ...SUNNY, ages: [ [ 0.19, 0.27, 0.06 ], [ 0.1, 0.17, 0.045 ], [ 0.045, 0.098, 0.034 ], [ 0.17, 0.155, 0.04 ], [ 0.31, 0.235, 0.13 ], [ 0.22, 0.16, 0.1 ] ] },
		root: { kind: 'rind', ages: [ [ 0.13, 0.095, 0.065 ], [ 0.085, 0.06, 0.042 ], [ 0.05, 0.036, 0.027 ], [ 0.03, 0.0225, 0.018 ], [ 0.018, 0.014, 0.012 ], [ 0.01, 0.008, 0.007 ] ], gloss: 0.62, shine: 0.3, paint: { fibres: 16, long: 9, rough: 0.6, cracks: 0.4, size: 256 }, relief: 0.0006, mottle: 0.4 },
	},
};

// ---- the shaggy palm (Yucca, Xanthorrhoea): 4 to 7 m, a head of stiff blue swords, and the whole stem hung with its old leaves, bleached to long pale strips
const SWORD_OUTLINE = { widest: 0.3, base: 0.4, tip: 1.1, foot: 0.7 };
const BLUE_SWORD: Blade = { kind: 'blade', surface: 'blue', length: 1.05, width: 0.046, outline: SWORD_OUTLINE, rows: 22, columns: 6, bend: { arc: 0.12, weight: 0.5, limp: 1.1, wander: 0.03, twist: 0.3 }, fold: 0.34, cup: 0.25, ages: { tip: 0.42, edge: 0.08, from: 0.86 }, tiles: 4, vary: 0.16 };
const STRIP: Blade = {
	...BLUE_SWORD, surface: 'strip', length: 0.98, width: 0.052, rows: 30, bend: { arc: 0.15, weight: 2.6, limp: - 0.45, wander: 0.05, waves: 1.4, twist: 0.8 }, fold: 0.3, cup: - 0.7, wave: { count: 2, height: 0.12 }, crumple: { height: 0.13, size: 1.8 }, torn: { count: 1.4, depth: 0.95 }, ages: { tip: 0.3, edge: 0.1, from: 0.3 }, vary: 0.4,
};
const STRIPS: Dress = { member: STRIP, repeat: 28, per: 120, from: 0.05, slant: [ - 0.9, 0.1 ], size: [ 0.5, 1.3 ], age: [ 0.1, 0.8 ], aging: 1.2, lightness: [ 0.65, 1.2 ], warmth: [ - 0.7, 0.7 ] };
const STRIP_SHEET: Sheet = {
	...LEAFLET_SHEET, ages: [ [ 0.34, 0.43, 0.46 ], [ 0.3, 0.385, 0.42 ], [ 0.27, 0.33, 0.35 ], [ 0.33, 0.3, 0.235 ], [ 0.29, 0.21, 0.13 ], [ 0.17, 0.115, 0.072 ] ],
	through: [ 1.5, 1.15, 0.6 ], share: 0.34, gloss: 0.62, shine: 0.22, matt: 0.75, pale: 1.05, paint: { veins: 'parallel', outline: SWORD_OUTLINE, aspect: 19, pairs: 11, midrib: 0.05, spots: 5, holes: 0.15, streaks: 0.4, tiles: 4, size: 1024 }, relief: 0.0008, mottle: 0.45, vein: [ 0.85, 0.85, 0.85 ],
};
export const SHAGGY_PALM: PlantNumbers = {
	name: 'shaggy-palm', habit: 'trunk', height: [ 3.6, 5.6 ], radius: [ 0.13, 0.1 ], surface: 'bark', sides: 32, bend: { wander: 0.05, waves: 0.8 }, lean: 0.12, lumps: { height: 0.08, over: 0.4 }, flare: { by: 0.5, over: 0.3 }, age: [ 0.7, 0.6 ],
	dress: [ STRIPS, { ...STRIPS, per: 60, from: 0.55, size: [ 0.8, 1.6 ], age: [ 0.05, 0.6 ] } ],
	rings: [
		{ kind: 'ring', count: [ 90, 120 ], member: BLUE_SWORD, rise: [ 1.52, - 0.35 ], open: 0.9, radius: [ 0.02, 0.11 ], drop: [ 0, 0.3 ], size: [ 0.55, 1.08 ], age: [ 0.24, 0.6 ], weight: [ 0.4, 1.4 ], lightness: [ 1.1, 0.9 ], vary: 0.26 },
		{ kind: 'ring', count: [ 60, 80 ], member: STRIP, rise: [ - 0.2, - 1.2 ], radius: [ 0.1, 0.13 ], drop: [ 0.15, 0.7 ], size: [ 0.8, 1.5 ], age: [ 0.1, 0.85 ], lightness: [ 1.1, 0.8 ], warmth: [ - 0.5, 0.5 ], vary: 0.4 },
	],
	surfaces: {
		bark: { ...PALM_BARK, weather: undefined }, strip: STRIP_SHEET,
		blue: { ...LEAFLET_SHEET, ages: [ [ 0.23, 0.33, 0.25 ], [ 0.15, 0.245, 0.2 ], [ 0.085, 0.165, 0.145 ], [ 0.2, 0.21, 0.14 ], [ 0.32, 0.27, 0.18 ], [ 0.25, 0.2, 0.14 ] ], through: [ 1.2, 1.5, 0.6 ], gloss: 0.42, shine: 0.45, paint: { ...LEAFLET_SHEET.paint, outline: SWORD_OUTLINE, aspect: 23, pairs: 10, midrib: 0.03 } },
	},
};

// ---- the tree on stilts (Rhizophora, Ficus): 10 to 16 m at the water's edge, dozens of pale roots arch out from its stem and stand in the shallows, more hang from its limbs
const STILT: Roots = {
	count: [ 44, 56 ], from: [ 0.9, 5 ], out: [ 2, 7.2 ], arch: 0.36, run: [ 0.8, 3.4 ], radius: [ 0.095, 0.034 ], swing: 0.7, over: 1.6, forks: 2.4, part: 0.6, surface: 'stilt', age: [ 0.05, 0.7 ], sides: 20, fine: 26, tile: 0.4, knots: 0.2, cords: { count: 4, depth: 0.045, run: 1.2, broken: 0.3 },
	dress: [ { member: ROOTLET, repeat: 8, per: 2, slant: [ - 0.6, 0.6 ], side: { toward: Math.PI, hold: 0.5 }, size: [ 0.5, 2.2 ], age: [ 0.7, 1 ] } ],
};
const AIR_ROOT: Shoot = { ...stalk( { length: 3.4, radius: [ 0.012, 0.004 ], surface: 'vine', sides: 6, steps: 40, bend: { weight: 6, limp: - 0.85, wander: 0.05, waves: 3 }, vary: 0.45 } ), bare: 0.25, rank: 'spiral', count: 9, angle: [ 0.35, 0.3 ], member: stalk( { length: 0.9, radius: [ 0.005, 0.0015 ], surface: 'vine', sides: 4, steps: 14, bend: { weight: 4, limp: - 0.6, wander: 0.12, waves: 2 }, vary: 0.6 } ) };
export const STILT_ROOT_TREE: PlantNumbers = {
	...LAUREL_TREE as Extract<PlantNumbers, { habit: 'branched' }>, name: 'stilt-root-tree', height: 12.5, fork: 5.2, stems: 2, apart: 0.32,
	limbs: { count: 4, angle: [ 0.4, 1.25 ], bare: 1.8, every: [ 1.9, 1.2 ], side: 0.42, fork: 0.85, turn: 0.32, orders: 3, rise: 0.04 }, crown: { radius: 8.5, depth: 6.6, lobes: 60, lobe: [ 0.14, 0.22 ], flat: 0.6, uneven: 1.2 }, flare: { by: 0.2, over: 0.5, roots: 5 },
	roots: [ STILT, { ...STILT, count: [ 34, 46 ], from: [ 0.6, 3.6 ], out: [ 1, 5.2 ], radius: [ 0.05, 0.018 ], forks: 1.8, sides: 14 } ],
	dress: [ { member: AIR_ROOT, repeat: 9, per: 1.6, girth: 0.12, slant: [ - 0.2, 0.2 ], side: { toward: Math.PI, hold: 0.5 }, size: [ 0.35, 1.3 ], age: [ 0.4, 0.8 ], stands: { over: 1.6, share: 0.6 } } ],
	surfaces: {
		...LAUREL_TREE.surfaces, vine: { ...VINE, ages: [ [ 0.24, 0.2, 0.13 ], [ 0.22, 0.175, 0.115 ], [ 0.19, 0.145, 0.095 ], [ 0.13, 0.095, 0.062 ], [ 0.08, 0.058, 0.04 ], [ 0.04, 0.03, 0.022 ] ] },
		bark: { ...LAUREL_TREE.surfaces.bark as Rind, ages: [ [ 0.24, 0.205, 0.15 ], [ 0.22, 0.185, 0.13 ], [ 0.19, 0.152, 0.106 ], [ 0.15, 0.115, 0.08 ], [ 0.09, 0.068, 0.048 ], [ 0.04, 0.03, 0.023 ] ], weather: { damp: 0.4, algae: 0.25, lichen: 0.45 } },
		stilt: { kind: 'rind', ages: [ [ 0.44, 0.37, 0.255 ], [ 0.41, 0.335, 0.225 ], [ 0.36, 0.28, 0.18 ], [ 0.27, 0.2, 0.125 ], [ 0.16, 0.115, 0.072 ], [ 0.07, 0.05, 0.034 ] ], gloss: 0.72, shine: 0.18, paint: { fibres: 22, long: 9, rough: 0.5, cracks: 0.5, pits: 0.4, size: 1024 }, relief: 0.003, mottle: 0.55, weather: { damp: 0.4, algae: 0.2, lichen: 0.35 } },
	},
};

// ---- the sword-leaved tree (Dracaena, Pandanus): a stem of 2 to 3.5 m under a head of three dozen broad swords of 1.2 m that the light comes through
const BROAD_OUTLINE = { widest: 0.38, base: 0.5, tip: 0.85, foot: 0.66 };
const BROAD: Blade = {
	kind: 'blade', surface: 'broad', length: 1.32, width: 0.15, outline: BROAD_OUTLINE, rows: 46, columns: 12, bend: { arc: 0.55, weight: 0.85, limp: 0.7, wander: 0.04, waves: 1.2, twist: 0.3 }, fold: 0.32, cup: - 0.3, wave: { count: 2.6, height: 0.09 }, ages: { tip: 0.4, edge: 0.06, from: 0.82 }, torn: { count: 0.5, depth: 0.7 }, rib: { radius: 0.006, surface: 'rib' }, tiles: 4, vary: 0.18,
};
const SWORDS: Ring = { kind: 'ring', count: [ 48, 60 ], member: BROAD, rise: [ 1.5, 0.05 ], open: 0.85, radius: [ 0.004, 0.08 ], drop: [ - 0.04, 0.3 ], size: [ 0.5, 1.08 ], age: [ 0.14, 0.6 ], weight: [ 0.4, 1.5 ], lightness: [ 1.12, 0.92 ], vary: 0.26 };
export const SWORD_LEAF_TREE: PlantNumbers = {
	name: 'sword-leaf-tree', habit: 'trunk', height: [ 1.9, 3.1 ], radius: [ 0.13, 0.085 ], surface: 'bark', sides: 48, bend: { weight: - 0.3, wander: 0.08, waves: 0.9 }, lean: 0.2, scars: { every: 0.034, depth: 0.09, stain: 0.35, uneven: 0.7 }, lumps: { height: 0.06, over: 0.3 }, flare: { by: 0.4, over: 0.25 }, age: [ 0.75, 0.4 ],
	rings: [
		SWORDS,
		{ ...SWORDS, count: [ 12, 18 ], member: { ...BROAD, width: 0.085, bend: { arc: 0.2, weight: 2.8, limp: - 0.3, wander: 0.07, twist: 0.9 }, fold: 0.7, cup: 0.9, crumple: { height: 0.16, size: 1.3 }, torn: { count: 2.4, depth: 1 }, rib: undefined }, rise: [ - 0.1, - 1.2 ], open: 1, radius: [ 0.08, 0.1 ], drop: [ 0.3, 0.75 ], size: [ 0.7, 1.05 ], age: [ 0.84, 1 ], lightness: [ 1, 0.7 ], vary: 0.45 },
	],
	surfaces: {
		bark: { ...PALM_BARK, ages: [ [ 0.2, 0.2, 0.12 ], [ 0.19, 0.175, 0.11 ], [ 0.17, 0.145, 0.095 ], [ 0.13, 0.105, 0.072 ], [ 0.085, 0.066, 0.047 ], [ 0.04, 0.031, 0.024 ] ], weather: { damp: 0.5, algae: 0.4, lichen: 0.5 } }, rib: { ...RACHIS, ages: [ [ 0.32, 0.4, 0.1 ], [ 0.3, 0.37, 0.1 ], [ 0.24, 0.29, 0.08 ], [ 0.24, 0.2, 0.07 ], [ 0.2, 0.13, 0.07 ], [ 0.12, 0.08, 0.05 ] ] },
		broad: { ...LEAFLET_SHEET, ages: [ [ 0.24, 0.33, 0.055 ], [ 0.13, 0.225, 0.036 ], [ 0.056, 0.13, 0.03 ], [ 0.2, 0.17, 0.04 ], [ 0.27, 0.18, 0.09 ], [ 0.16, 0.105, 0.065 ] ], through: [ 1.8, 1.75, 0.3 ], share: 0.5, gloss: 0.36, shine: 0.55, paint: { veins: 'parallel', outline: BROAD_OUTLINE, aspect: 8.8, pairs: 19, midrib: 0.07, spots: 6, holes: 0.2, streaks: 0.2, tiles: 4, size: 1024 }, relief: 0.0009, mottle: 0.22, vein: [ 1.3, 1.22, 1.15 ] },
	},
};

// ---- the feathered clump on the sand (Phoenix, Cycas): thirty fronds of 1.5 m from the ground, yellow-green, arching to all sides
const SAND_FROND: Shoot = { ...FROND, length: 2.05, radius: [ 0.012, 0.002 ], steps: 40, bend: { arc: 0.4, weight: 0.8, limp: 0.9, wander: 0.04, twist: 0.35 }, bare: 0.24, count: 42, crowd: 1.05, outline: { widest: 0.4, base: 0.4, tip: 0.5, foot: 0.4, end: 0.34 }, angle: [ 1.15, 0.45 ], lift: 0.42, member: { ...LEAFLET, length: 0.4, width: 0.029, bend: { arc: 0.3, weight: 0.9, limp: 0.9, wander: 0.04, waves: 1.2, twist: 0.35 } }, harm: 0.8, unrest: 0.16 };
const SAND_FRONDS: Ring = { kind: 'ring', count: [ 18, 25 ], member: SAND_FROND, rise: [ 1.55, 0.86 ], open: 0.9, radius: [ 0.01, 0.12 ], size: [ 0.5, 1.1 ], age: [ 0.06, 0.52 ], weight: [ 0.5, 1.4 ], lightness: [ 1.12, 0.92 ], vary: 0.3 };
export const BEACH_FEATHER: PlantNumbers = {
	name: 'beach-feather', habit: 'clump', crowns: [ 1, 2 ], spread: 0.25, vary: 0.16,
	rings: [
		SAND_FRONDS,
		{ ...SAND_FRONDS, count: [ 3, 6 ], member: { ...SAND_FROND, missing: 0.15, harm: 3, member: { ...LEAFLET, length: 0.38, width: 0.018, fold: 0.9, crumple: { height: 0.3, size: 2 }, bend: { arc: 0.3, weight: 1.8, twist: 1 } } }, rise: [ 0.3, 0 ], radius: [ 0.08, 0.14 ], size: [ 0.7, 1 ], age: [ 0.85, 1 ], weight: [ 1.6, 2.2 ], vary: 0.4 },
		{ kind: 'ring', count: [ 90, 130 ], member: FIBRE, rise: [ 1.5, 0.2 ], radius: [ 0.02, 0.12 ], size: [ 0.4, 1.3 ], age: [ 0.8, 1 ], vary: 0.7 },
	],
	surfaces: { leaflet: { ...LEAFLET_SHEET, ages: [ [ 0.33, 0.36, 0.05 ], [ 0.22, 0.28, 0.038 ], [ 0.105, 0.17, 0.03 ], [ 0.27, 0.21, 0.038 ], [ 0.33, 0.24, 0.12 ], [ 0.24, 0.17, 0.1 ] ] }, rachis: { ...RACHIS, ages: [ [ 0.3, 0.35, 0.08 ], [ 0.29, 0.31, 0.08 ], [ 0.25, 0.23, 0.07 ], [ 0.25, 0.18, 0.08 ], [ 0.24, 0.16, 0.09 ], [ 0.14, 0.095, 0.06 ] ] }, fibre: FIBRES },
};

// ---- the strap-leaved clump on the sand (Crinum asiaticum): two dozen straps of 80 cm by 10, light green, their margins yellowing, from a stout foot of leaf sheaths
const CRINUM_OUTLINE = { widest: 0.42, base: 0.5, tip: 0.85, foot: 0.6 };
const CRINUM: Blade = {
	kind: 'blade', surface: 'crinum', length: 0.88, width: 0.1, outline: CRINUM_OUTLINE, rows: 44, columns: 12, bend: { arc: 0.55, weight: 1.1, limp: 0.6, wander: 0.05, waves: 1.3, twist: 0.3 }, fold: 0.42, cup: - 0.4, wave: { count: 2.3, height: 0.13 }, ages: { tip: 0.42, edge: 0.24, from: 0.72 }, torn: { count: 0.7, depth: 0.6 }, tiles: 4, vary: 0.2,
};
const CRINUMS: Ring = { kind: 'ring', count: [ 17, 25 ], member: CRINUM, rise: [ 1.48, 0.1 ], open: 0.95, radius: [ 0.006, 0.045 ], drop: [ - 0.12, 0 ], size: [ 0.5, 1.1 ], age: [ 0.12, 0.52 ], weight: [ 0.4, 1.5 ], lightness: [ 1.1, 0.94 ], vary: 0.26 };
export const BEACH_STRAP: PlantNumbers = {
	name: 'beach-strap', habit: 'clump', crowns: [ 2, 4 ], spread: 0.36, vary: 0.24,
	rings: [
		CRINUMS,
		{ ...CRINUMS, count: [ 3, 6 ], member: { ...CRINUM, width: 0.06, fold: 0.6, cup: 1, crumple: { height: 0.2, size: 1 }, torn: { count: 2, depth: 1 } }, rise: [ 0.2, - 0.1 ], radius: [ 0.04, 0.05 ], drop: undefined, size: [ 0.6, 0.95 ], age: [ 0.82, 1 ], weight: [ 1.6, 2 ], vary: 0.4 },
		{ kind: 'ring', count: [ 10, 14 ], member: { kind: 'blade', surface: 'crinum', length: 0.2, width: 0.105, outline: { widest: 0.2, base: 0.25, tip: 0.85, foot: 0.95 }, rows: 14, columns: 12, bend: { arc: 0.22, limp: 1.5 }, fold: 0.6, cup: 1.5, ages: { tip: 0.5, edge: 0.18, from: 0.7 }, tiles: 4, vary: 0.2 }, rise: [ 1.56, 1.42 ], radius: [ 0.016, 0.042 ], size: [ 0.7, 1.2 ], age: [ 0, 0.36 ], lightness: [ 1.2, 1.05 ], vary: 0.15 },
	],
	surfaces: { crinum: { ...LEAFLET_SHEET, ages: [ [ 0.27, 0.36, 0.08 ], [ 0.17, 0.27, 0.055 ], [ 0.095, 0.185, 0.04 ], [ 0.42, 0.36, 0.075 ], [ 0.36, 0.25, 0.12 ], [ 0.22, 0.15, 0.09 ] ], through: [ 1.6, 1.6, 0.35 ], share: 0.42, gloss: 0.34, shine: 0.55, paint: { veins: 'parallel', outline: CRINUM_OUTLINE, aspect: 8.8, pairs: 15, midrib: 0.05, spots: 5, holes: 0.25, streaks: 0.16, tiles: 4, size: 1024 }, relief: 0.0008, mottle: 0.2, vein: [ 1.2, 1.15, 1.1 ] } },
};

// ---- what lies on a beach: fallen fronds, wood the sea has bleached, strips, husks, leaves
const DRIFT: Shoot = { ...stalk( { loose: true, length: 0.85, radius: [ 0.026, 0.009 ], surface: 'drift', tile: 0.18, sides: 14, steps: 22, joints: { every: 0.31, depth: 0.12 }, bend: { wander: 0.13, waves: 1.6 }, vary: 0.5 } ), bare: 0.3, rank: 'spiral', count: 3, angle: [ 0.9, 0.6 ], member: stalk( { length: 0.22, radius: [ 0.011, 0.005 ], surface: 'drift', sides: 9, steps: 8, bend: { wander: 0.18 }, vary: 0.6 } ), missing: 0.3 };
const FALLEN_FROND: Shoot = { ...COCO_FROND, loose: true, length: 1.9, radius: [ 0.024, 0.005 ], bend: { arc: 0.15, wander: 0.05, twist: 0.5 }, bare: 0.22, count: 42, lift: - 0.02, missing: 0.2, harm: 4, member: { ...COCO_LEAFLET, length: 0.44, width: 0.02, rows: 14, fold: 0.8, bend: { arc: 0.2, sweep: 0.3, wander: 0.09, twist: 1.2 }, crumple: { height: 0.3, size: 2.2 }, torn: { count: 0.8, depth: 1 }, vary: 0.35 }, vary: 0.24 };
export const BEACH_DEBRIS: PlantNumbers = {
	name: 'beach-debris', habit: 'patch', radius: 0.8, edge: 0.4,
	kinds: [
		{ density: 1.5, member: { ...DRIFT, length: 1.25, radius: [ 0.05, 0.024 ], tile: 0.32, sides: 22, steps: 34 }, lies: true, slant: 0.05, size: [ 0.6, 1.2 ], age: [ 0.1, 0.8 ], lightness: [ 0.8, 1.15 ] },
		{ density: 1.4, member: FALLEN_FROND, lies: true, slant: 0.05, size: [ 0.6, 1.1 ], age: [ 0.82, 1 ], lightness: [ 0.8, 1.15 ], warmth: [ - 0.5, 0.5 ] },
		{ density: 5, member: DRIFT, lies: true, slant: 0.06, size: [ 0.35, 0.9 ], age: [ 0, 0.8 ], lightness: [ 0.75, 1.2 ] },
		{ density: 11, member: { ...STRIP, bend: { arc: 0.5, sweep: 0.3, wander: 0.09, waves: 1.6, twist: 0.7 } }, lies: true, slant: 0.05, size: [ 0.3, 0.8 ], age: [ 0.4, 0.95 ], lightness: [ 0.7, 1.15 ], warmth: [ - 0.6, 0.6 ] },
		{ density: 1.6, member: { ...NUT, section: [ [ 0, 0 ], [ 0.02, 0.45 ], [ 0.34, 1 ], [ 0.72, 0.84 ], [ 0.97, 0.3 ], [ 1, 0 ] ], length: 0.19, radius: 0.075, lumps: { across: 2.4, height: 0.12 } }, lies: true, size: [ 0.7, 1.1 ], age: [ 0.72, 1 ] },
		{ density: 26, member: FALLEN_TWIG, lies: true, slant: 0.05, size: [ 0.4, 1.2 ], age: [ 0.5, 1 ], lightness: [ 0.8, 1.6 ] },
		{ density: 90, member: BROKEN, lies: true, slant: 0.05, size: [ 0.4, 1.3 ], age: [ 0.72, 1 ], aging: 0.75, lightness: [ 0.6, 1.4 ], warmth: [ - 1, 1.2 ], stands: { over: 0.4, share: 0.6 } },
		{ density: 34, member: FALLEN, lies: true, slant: 0.05, size: [ 0.4, 1.35 ], age: [ 0.74, 1 ], aging: 0.7, lightness: [ 0.6, 1.3 ], warmth: [ - 1, 1.2 ] },
	],
	surfaces: {
		drift: { kind: 'rind', ages: [ [ 0.46, 0.41, 0.33 ], [ 0.42, 0.365, 0.29 ], [ 0.37, 0.31, 0.24 ], [ 0.29, 0.235, 0.175 ], [ 0.18, 0.14, 0.1 ], [ 0.08, 0.06, 0.045 ] ], gloss: 0.85, shine: 0.08, paint: { fibres: 34, long: 30, rough: 0.55, cracks: 0.9, fissures: 9, size: 1024 }, relief: 0.004, mottle: 0.55 },
		leaflet: SUNNY, rachis: BEACH_PALM.surfaces.rachis, strip: STRIP_SHEET, nut: BEACH_PALM.surfaces.nut, fallen: LITTER.surfaces.fallen, twig: TWIG,
	},
};

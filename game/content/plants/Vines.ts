// What hangs in the forest: lianas wound of several stems, bare aerial roots, a mossy old vine, and
// the nest ferns that perch on them.
import type { Blade, Cluster, Dress, PlantNumbers, Rind, Ring, Rope, Sheet, Shoot } from '../../../packages/render/plants.ts';
import { PINNA } from './Fern.ts';
import { CUSHION_MOSS, MOSS_STEM, ROUND_LEAF } from './Ground.ts';

// ---- the nest fern: a funnel of straps of 45 to 65 cm by 7 to 10, swollen between their side veins and
// waved at the margin, over a skirt of its own dead leaves
const STRAP_OUTLINE = { widest: 0.58, base: 1.05, tip: 0.85, foot: 0.16 };
const STRAP: Blade = {
	kind: 'blade', surface: 'strap', length: 0.55, width: 0.084, outline: STRAP_OUTLINE, rows: 176, columns: 12,
	bend: { arc: 0.55, weight: 0.75, limp: 0.8, wander: 0.07, waves: 1.4, twist: 0.3 }, fold: 0.34, cup: - 0.4, wave: { count: 3.7, height: 0.2 }, margin: { kind: 'round', count: 21, depth: 0.15, uneven: 1 }, pucker: { count: 21, height: 0.2, climb: 0.5 }, torn: { count: 0.8, depth: 0.85 }, lean: 0.16,
	ages: { tip: 0.1, edge: 0.03 }, rib: { radius: 0.0032, surface: 'rib' }, tiles: 4, vary: 0.24,
};
// (dried, it shrinks and creases, and what was thin between its side veins has torn out)
const DEAD_STRAP: Blade = { ...STRAP, width: 0.082, bend: { arc: 0.3, weight: 2.9, limp: - 0.35, wander: 0.09, waves: 1.3, twist: 0.5 }, fold: 0.6, cup: 1.25, wave: { count: 2.6, height: 0.16 }, margin: { kind: 'teeth', count: 11, depth: 0.42, uneven: 1 }, pucker: undefined, crumple: { height: 0.2, size: 0.85 }, torn: { count: 5, depth: 1 }, lean: 0.4, vary: 0.5 };
const ROLLED_STRAP: Blade = { ...DEAD_STRAP, width: 0.05, crumple: { height: 0.3, size: 0.9 }, bend: { arc: 0.2, weight: 3.1, limp: - 0.4, wander: 0.13, waves: 1.6, twist: 0.9 }, fold: 0.8, cup: 2.1, torn: { count: 2.5, depth: 1 }, wave: { count: 3, height: 0.2 }, vary: 0.6 };
export const RIBBON: Blade = {
	kind: 'blade', surface: 'ribbon', length: 0.85, width: 0.021, outline: { widest: 0.4, base: 0.5, tip: 0.9, foot: 0.5 }, rows: 40, columns: 4,
	bend: { arc: 0.4, weight: 3.2, limp: - 0.2, wander: 0.08, waves: 1.5, twist: 0.8 }, fold: 0.3, ages: { tip: 0.12 }, vary: 0.35,
};
const LIVE: Ring = { kind: 'ring', count: [ 52, 64 ], member: STRAP, rise: [ 1.44, 0.08 ], open: 1.25, radius: [ 0.012, 0.06 ], drop: [ 0, 0.08 ], size: [ 0.46, 1 ], age: [ 0.12, 0.56 ], weight: [ 0.4, 1.3 ], lightness: [ 1.12, 0.92 ], warmth: [ 0.3, - 0.1 ], vary: 0.32 };
const SKIRT: Ring = { kind: 'ring', count: [ 38, 50 ], member: DEAD_STRAP, rise: [ 0.4, - 1.3 ], radius: [ 0.045, 0.06 ], drop: [ 0.04, 0.22 ], size: [ 0.8, 1.15 ], age: [ 0.84, 0.98 ], lightness: [ 1.05, 0.6 ], warmth: [ 0.4, 0 ], vary: 0.45 };
const ROLLED: Ring = { ...SKIRT, count: [ 22, 32 ], member: ROLLED_STRAP, rise: [ - 0.1, - 1.3 ], age: [ 0.88, 1 ] };
const RIBBONS: Ring = { kind: 'ring', count: [ 22, 34 ], member: RIBBON, rise: [ 0.1, - 1.1 ], radius: [ 0.04, 0.05 ], drop: [ 0.1, 0.4 ], size: [ 0.6, 1.2 ], age: [ 0.36, 0.62 ], vary: 0.4 };
export const NEST: Cluster = { kind: 'cluster', rings: [ LIVE, SKIRT, ROLLED, RIBBONS ] };
const STRAP_SHEET: Sheet = {
	kind: 'sheet', ages: [ [ 0.2, 0.33, 0.05 ], [ 0.12, 0.24, 0.036 ], [ 0.05, 0.125, 0.028 ], [ 0.2, 0.16, 0.04 ], [ 0.125, 0.078, 0.042 ], [ 0.062, 0.039, 0.025 ] ],
	through: [ 1.6, 1.35, 0.16 ], share: 0.46, gloss: 0.5, shine: 0.45, matt: 0.65, pale: 1.2,
	paint: { veins: 'pinnate', outline: STRAP_OUTLINE, aspect: 6.5, pairs: 23, climb: 0.35, swing: 0.5, midrib: 0.1, quilt: 1.3, spots: 9, holes: 0.5, tiles: 4, size: 1024 }, relief: 0.0026, mottle: 0.26, vein: [ 1.2, 1.15, 1.1 ],
};
const RIB: Rind = {
	kind: 'rind', ages: [ [ 0.2, 0.26, 0.07 ], [ 0.2, 0.25, 0.07 ], [ 0.17, 0.2, 0.06 ], [ 0.16, 0.11, 0.05 ], [ 0.09, 0.05, 0.03 ], [ 0.05, 0.03, 0.02 ] ],
	gloss: 0.45, paint: { fibres: 20, long: 16, rough: 0.2, size: 256 }, relief: 0.0002, mottle: 0.12,
};
export const PERCH_SURFACES = {
	strap: STRAP_SHEET, rib: RIB,
	ribbon: { ...STRAP_SHEET, paint: { veins: 'parallel', outline: { widest: 0.4, base: 0.5, tip: 0.9, foot: 0.5 }, aspect: 60, pairs: 7, midrib: 0.12, size: 512 }, relief: 0.0002 } as Sheet,
};
export const NEST_FERN: PlantNumbers = { name: 'nest-fern', habit: 'clump', perched: true, rings: NEST.rings, crowns: [ 1, 1 ], spread: 0, vary: 0.12, surfaces: PERCH_SURFACES };

// ---- the lianas
export const VINE: Rind = {
	kind: 'rind', ages: [ [ 0.07, 0.085, 0.032 ], [ 0.075, 0.07, 0.035 ], [ 0.072, 0.054, 0.034 ], [ 0.06, 0.04, 0.027 ], [ 0.042, 0.028, 0.02 ], [ 0.028, 0.02, 0.015 ] ],
	gloss: 0.78, paint: { fibres: 20, long: 5, rough: 1, cracks: 0.7, size: 1024 }, relief: 0.004, mottle: 0.45,
};
const LEAFLET: Blade = { ...( ROUND_LEAF.habit === 'patch' ? ( ROUND_LEAF.kinds[ 0 ].member as Shoot ).member as Blade : STRAP ), length: 0.05, width: 0.026 };
export const CREEPER: Shoot = {
	kind: 'shoot', length: 0.22, radius: [ 0.0013, 0.0007 ], surface: 'stalk', sides: 5, steps: 12, bend: { weight: 1.1, wander: 0.25, waves: 1.5 }, bare: 0.08, rank: 'alternate', count: 9, crowd: 1.1,
	outline: { widest: 0.4, base: 0.4, tip: 0.6, foot: 0.6, end: 0.4 }, angle: [ 1.2, 0.8 ], lift: 0.25, member: LEAFLET, terminal: true, vary: 0.3, aged: - 0.15,
};
export const TUFT: Ring = { ...LIVE, count: [ 10, 20 ], member: { ...RIBBON, length: 0.24, width: 0.009, rows: 14, bend: { arc: 0.8, weight: 1.1, limp: 0.4 } }, rise: [ 1.2, - 0.4 ], radius: [ 0.004, 0.012 ], drop: [ 0, 0.01 ] };
/** a tassel fern: stems that hang from their foot, narrow leaves all round them */
const TASSEL: Shoot = {
	kind: 'shoot', length: 1.25, radius: [ 0.0024, 0.0013 ], surface: 'stalk', sides: 6, steps: 48, bend: { weight: 3.8, limp: - 0.55, wander: 0.1, waves: 2.4 }, bare: 0.02, rank: 'spiral', count: 210, crowd: 1,
	outline: { widest: 0.3, base: 0.3, tip: 0.35, foot: 0.7, end: 0.45 }, angle: [ 0.75, 0.45 ], member: { ...RIBBON, length: 0.036, width: 0.0078, rows: 6, columns: 2, bend: { arc: 0.5, weight: 0.5, wander: 0.1 }, outline: { widest: 0.35, base: 0.6, tip: 1.1, foot: 0.4 } }, terminal: true, vary: 0.25, aged: - 0.14,
};
const TASSELS: Ring = { kind: 'ring', count: [ 24, 36 ], member: TASSEL, rise: [ 0.8, - 0.7 ], radius: [ 0.01, 0.05 ], drop: [ 0, 0.16 ], size: [ 0.45, 1.15 ], age: [ 0.42, 0.62 ], vary: 0.4 };
export const HANGING_MOSS: Shoot = { ...MOSS_STEM, length: 0.05, count: 34, bend: { weight: 2.2, wander: 0.35, waves: 1.5 } };
/** thin roots that came out into the air and dried */
export const ROOTLET: Shoot = { kind: 'shoot', length: 0.2, radius: [ 0.0013, 0.0006 ], surface: 'vine', sides: 5, steps: 14, bend: { weight: 1.6, limp: - 0.3, wander: 0.3, waves: 2 }, bare: 1, rank: 'alternate', count: 0, outline: STRAP_OUTLINE, angle: [ 1, 1 ], member: LEAFLET, vary: 0.5 };
const DRESS = [
	{ member: CREEPER, repeat: 10, per: 26, slant: [ - 0.3, 0.8 ], size: [ 0.45, 1.25 ], age: [ 0.3, 0.66 ], lightness: [ 0.8, 1.15 ], warmth: [ - 0.4, 0.4 ], stands: { over: 0.7, share: 0.6 } },
	{ member: { ...LEAFLET, length: 0.034, width: 0.02 }, repeat: 12, per: 90, slant: [ - 0.5, 0.8 ], size: [ 0.5, 1.3 ], age: [ 0.3, 0.7 ], lightness: [ 0.8, 1.15 ], warmth: [ - 0.4, 0.4 ], stands: { over: 0.5, share: 0.7 } },
	{ member: MOSS_STEM, repeat: 24, per: 750, slant: [ - 0.4, 0.9 ], size: [ 0.8, 1.9 ], age: [ 0.3, 0.7 ], stands: { over: 0.3, share: 0.62 } },
	{ member: HANGING_MOSS, repeat: 10, per: 70, slant: [ 0.2, 1.1 ], size: [ 0.6, 1.9 ], age: [ 0.35, 0.8 ], stands: { over: 0.35, share: 0.5 } },
	{ member: TUFT, repeat: 5, per: 1.1, slant: [ - 0.4, 0.2 ], size: [ 0.6, 1.4 ], age: [ 0, 1 ] },
	{ member: ROOTLET, repeat: 8, per: 9, slant: [ - 0.4, 1 ], size: [ 0.3, 1.6 ], age: [ 0.7, 1 ], stands: { over: 0.6, share: 0.5 } },
] satisfies Dress[];
export const TASSEL_FERN: PlantNumbers = { name: 'tassel-fern', habit: 'clump', perched: true, rings: [ TASSELS ], crowns: [ 1, 1 ], spread: 0, vary: 0.12, surfaces: { stalk: ROUND_LEAF.surfaces.stalk, ...PERCH_SURFACES } };
// what perches on a liana is another kind: a dozen or two of stiff leaves with a crisped margin, a
// short grey skirt under them, and out of it fronds of a metre that hang side by side (Nephrolepis
// pendula)
const CRISP_OUTLINE = { widest: 0.48, base: 0.8, tip: 0.85, foot: 0.2 };
const CRISP: Blade = {
	...STRAP, surface: 'crisp', length: 0.52, width: 0.098, outline: CRISP_OUTLINE, rows: 104, columns: 8,
	bend: { arc: 0.42, weight: 0.5, limp: 0.8, wander: 0.07, waves: 1.3, twist: 0.35 }, fold: 0.42, wave: { count: 3.4, height: 0.16 }, margin: { kind: 'round', count: 13, depth: 0.32, uneven: 0.9 }, pucker: { count: 13, height: 0.2, climb: 0.5 }, torn: { count: 0.5, depth: 0.8 }, vary: 0.36,
};
const DEAD_CRISP: Blade = { ...CRISP, length: 0.36, width: 0.054, bend: { arc: 0.4, weight: 2.2, limp: - 0.2, wander: 0.14, waves: 1.6, twist: 0.5 }, fold: 0.6, cup: 1.4, wave: { count: 2.2, height: 0.22 }, pucker: undefined, crumple: { height: 0.26, size: 1.7 }, margin: { kind: 'teeth', count: 7, depth: 0.55, uneven: 1 }, vary: 0.6 };
const PENDANT_OUTLINE = { widest: 0.28, base: 0.42, tip: 0.7, foot: 0.3 };
const PENDANT: Shoot = {
	kind: 'shoot', length: 1.15, radius: [ 0.0026, 0.0009 ], surface: 'rib', sides: 6, steps: 46, bend: { arc: 0.7, weight: 3.8, limp: - 0.55, wander: 0.05, waves: 1.6 },
	bare: 0.05, rank: 'alternate', count: 104, crowd: 1.1, outline: { widest: 0.45, base: 0.3, tip: 0.4, foot: 0.55, end: 0.35 }, angle: [ 1.35, 1 ], lift: 0.1, tilt: 0.16,
	member: { kind: 'blade', surface: 'pendant', length: 0.036, width: 0.0125, outline: PENDANT_OUTLINE, rows: 12, columns: 4, bend: { arc: 0.45, sweep: 0.16, weight: 0.5, wander: 0.06 }, fold: 0.14, cup: - 0.3, ages: { tip: 0.07, edge: 0.03 }, vary: 0.18 },
	terminal: true, vary: 0.22, missing: 0.03, harm: 0.7, unrest: 0.14, aged: - 0.1,
};
const PENDANTS: Ring = { kind: 'ring', gap: { share: 0.5, toward: 0 }, count: [ 30, 46 ], member: PENDANT, rise: [ 0.2, - 1.2 ], radius: [ 0.015, 0.05 ], drop: [ 0.04, 0.2 ], size: [ 0.55, 1.25 ], age: [ 0.42, 0.62 ], lightness: [ 1, 0.85 ], vary: 0.4 };
/** the long smooth straps that hang under them in a heavy bundle, as a shoestring fern's (Vittaria) and an adder's tongue's do */
const CURTAIN: Ring = { kind: 'ring', gap: { share: 0.4, toward: 0 }, count: [ 60, 95 ], member: { ...RIBBON, length: 0.78, width: 0.019, bend: { arc: 0.6, weight: 3.4, limp: - 0.3, wander: 0.05, waves: 1.3, twist: 0.5 } }, rise: [ 0.7, - 1.2 ], radius: [ 0.015, 0.06 ], drop: [ 0, 0.14 ], size: [ 0.45, 1.2 ], age: [ 0.3, 0.52 ], lightness: [ 1.05, 0.8 ], vary: 0.35 };
export const PERCHED: Cluster = { kind: 'cluster', rings: [
	{ kind: 'ring', count: [ 26, 42 ], member: CRISP, rise: [ 1.36, - 0.1 ], open: 1, radius: [ 0.012, 0.05 ], drop: [ 0, 0.08 ], size: [ 0.5, 1.05 ], age: [ 0.14, 0.54 ], weight: [ 0.3, 1.3 ], lightness: [ 1.1, 0.9 ], warmth: [ 0.3, - 0.1 ], vary: 0.55 },
	{ kind: 'ring', count: [ 26, 40 ], member: DEAD_CRISP, rise: [ 0.2, - 1.2 ], radius: [ 0.03, 0.05 ], drop: [ 0.04, 0.16 ], size: [ 0.7, 1.15 ], age: [ 0.82, 1 ], lightness: [ 1, 0.6 ], vary: 0.5 },
	{ ...CURTAIN, count: [ 0, 100 ] },
] };
export const CRISP_SHEET: Sheet = {
	...STRAP_SHEET, ages: [ [ 0.2, 0.33, 0.05 ], [ 0.12, 0.24, 0.036 ], [ 0.045, 0.115, 0.028 ], [ 0.19, 0.16, 0.045 ], [ 0.2, 0.115, 0.06 ], [ 0.11, 0.068, 0.045 ] ], share: 0.42,
	paint: { ...STRAP_SHEET.paint, outline: CRISP_OUTLINE, aspect: 5, pairs: 13 },
};
const PERCH = { member: PERCHED, around: true, repeat: 8, per: 1.5, slant: [ 0, 0.4 ], size: [ 0.4, 1.2 ], age: [ 0, 1 ], stands: { over: 1.5, share: 0.66 } } satisfies Dress;
const DROOP = { member: CURTAIN, around: true, repeat: 4, per: 0.6, slant: [ 0, 0 ], size: [ 0.6, 1.2 ], age: [ 0, 1 ], stands: { over: 1.5, share: 0.6 } } satisfies Dress;
const TAILS = { ...DROOP, member: PENDANTS, per: 0.4 } satisfies Dress;
const WOODY: Omit<Rope, 'strands' | 'radius' | 'dress'> = { turns: 0.35, loose: 1.4, surface: 'vine', age: [ 0.55, 0.95 ], knots: 0.5, sides: 26, fine: 60, cords: { count: 6, depth: 0.16, run: 0.3, broken: 0.3 } };
export const LIANAS: PlantNumbers = {
	name: 'lianas', habit: 'hanging', height: 9,
	ropes: [
		{ count: [ 3, 3 ], spread: 0.5, fall: [ 0.92, 1 ], swing: 0.85, aside: 0.35, rope: { ...WOODY, strands: [ 1, 3 ], radius: [ 0.008, 0.026 ], dress: [ { ...DRESS[ 0 ], per: 7 }, { ...DRESS[ 1 ], per: 24 }, { ...DRESS[ 2 ], per: 500, stands: { over: 0.6, share: 0.45 } }, { ...DRESS[ 3 ], per: 30 }, { ...DRESS[ 5 ], per: 5 }, PERCH, DROOP, TAILS ] } },
		// the old one: a single stem in its moss
		{ count: [ 1, 1 ], spread: 0.4, fall: [ 1, 1 ], swing: 0.8, aside: 0.4, rope: { ...WOODY, strands: [ 1, 1 ], radius: [ 0.032, 0.045 ], age: [ 0.8, 0.95 ], dress: [ { ...DRESS[ 2 ], per: 2200, stands: { over: 0.6, share: 0.6 } }, { ...DRESS[ 3 ], per: 120 }, { ...DRESS[ 4 ], per: 0.6 }, { ...PERCH, per: 1.7 }, DROOP, TAILS ] } },
		{ count: [ 4, 7 ], spread: 1.4, fall: [ 0.4, 1 ], swing: 0.5, aside: 0.7, rope: { strands: [ 1, 3 ], radius: [ 0.002, 0.012 ], turns: 0.6, loose: 2.4, surface: 'vine', age: [ 0.7, 1 ], knots: 0.5, sides: 9, dress: [ { ...DRESS[ 0 ], per: 4 }, { ...DRESS[ 1 ], per: 8 }, { ...DRESS[ 2 ], per: 160 }, { ...DRESS[ 5 ], per: 3 } ] } },
	],
	surfaces: { vine: VINE, herb: ROUND_LEAF.surfaces.herb, stalk: ROUND_LEAF.surfaces.stalk, moss: CUSHION_MOSS.surfaces.moss, 'moss-stem': CUSHION_MOSS.surfaces[ 'moss-stem' ], crisp: CRISP_SHEET, pendant: { ...PINNA, paint: { ...PINNA.paint, outline: PENDANT_OUTLINE, aspect: 3.4 } }, ...PERCH_SURFACES },
};

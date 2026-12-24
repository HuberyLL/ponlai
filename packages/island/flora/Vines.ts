// What hangs in the forest: lianas wound of several stems, bare aerial roots, a mossy old vine, and
// the nest ferns that perch on them.
import type { Blade } from '../../render/vegetation/grown/Blade.ts';
import type { PlantNumbers } from '../../render/vegetation/grown/Grown.ts';
import type { Cluster, Ring } from '../../render/vegetation/grown/Ring.ts';
import type { Shoot } from '../../render/vegetation/grown/Shoot.ts';
import type { Rind, Sheet } from '../../render/vegetation/grown/Surface.ts';
import { CUSHION_MOSS, ROUND_LEAF } from './Ground.ts';

// ---- the nest fern: a funnel of straps of 45 to 65 cm by 6 to 7, their margins waved and scalloped,
// over a skirt of its own dead leaves
const STRAP_OUTLINE = { widest: 0.58, base: 1.05, tip: 0.85, foot: 0.16 };
const STRAP: Blade = {
	kind: 'blade', surface: 'strap', length: 0.55, width: 0.102, outline: STRAP_OUTLINE, rows: 132, columns: 10,
	bend: { arc: 0.55, weight: 0.75, limp: 0.8, wander: 0.05, waves: 1.4 }, fold: 0.34, cup: - 0.45, wave: { count: 7, height: 0.12 }, margin: { kind: 'round', count: 19, depth: 0.12, uneven: 0.8 }, lean: 0.16,
	ages: { tip: 0.1, edge: 0.03 }, rib: { radius: 0.0032, surface: 'rib' }, tiles: 4, vary: 0.24,
};
// (dried, it curls in, and what was thin between its side veins has torn out)
const DEAD_STRAP: Blade = { ...STRAP, width: 0.092, bend: { arc: 0.3, weight: 1.9, limp: 0.15, wander: 0.12, waves: 2 }, fold: 0.25, cup: 0.4, wave: { count: 5, height: 0.42 }, margin: { kind: 'round', count: 11, depth: 0.42, uneven: 1 }, lean: 0.5, vary: 0.5 };
const ROLLED_STRAP: Blade = { ...DEAD_STRAP, width: 0.07, bend: { arc: 0.2, weight: 2.1, limp: 0, wander: 0.2, waves: 2.4, twist: 1.2 }, fold: 0.5, cup: 1.7, wave: { count: 4, height: 0.3 }, vary: 0.6 };
const RIBBON: Blade = {
	kind: 'blade', surface: 'ribbon', length: 0.85, width: 0.021, outline: { widest: 0.4, base: 0.5, tip: 0.9, foot: 0.5 }, rows: 40, columns: 4,
	bend: { arc: 0.4, weight: 3.2, limp: - 0.2, wander: 0.08, waves: 1.5, twist: 0.8 }, fold: 0.3, ages: { tip: 0.12 }, vary: 0.35,
};
const LIVE: Ring = { kind: 'ring', count: [ 44, 56 ], member: STRAP, rise: [ 1.36, - 0.02 ], open: 0.95, radius: [ 0.02, 0.06 ], drop: [ 0, 0.07 ], size: [ 0.6, 0.98 ], age: [ 0.14, 0.64 ], weight: [ 0.4, 1.45 ], lightness: [ 1.12, 0.92 ], warmth: [ 0.3, - 0.1 ], vary: 0.26 };
const SKIRT: Ring = { kind: 'ring', count: [ 30, 40 ], member: DEAD_STRAP, rise: [ 0.02, - 1.3 ], radius: [ 0.045, 0.06 ], drop: [ 0.04, 0.22 ], size: [ 0.8, 1.15 ], age: [ 0.84, 0.98 ], lightness: [ 1.25, 0.8 ], warmth: [ 0.4, 0 ], vary: 0.45 };
const ROLLED: Ring = { ...SKIRT, count: [ 26, 36 ], member: ROLLED_STRAP, rise: [ - 0.1, - 1.3 ], age: [ 0.88, 1 ] };
const RIBBONS: Ring = { kind: 'ring', count: [ 22, 34 ], member: RIBBON, rise: [ 0.1, - 1.1 ], radius: [ 0.04, 0.05 ], drop: [ 0.1, 0.4 ], size: [ 0.6, 1.2 ], age: [ 0.36, 0.62 ], vary: 0.4 };
/** straps of a hand's length to a metre that hang close together down the stem, as shoestring ferns do */
const CURTAIN: Ring = { ...RIBBONS, count: [ 60, 90 ], member: { ...RIBBON, length: 1, width: 0.0095, bend: { arc: 0.5, weight: 3, limp: - 0.45, wander: 0.12, waves: 2.2, twist: 0.8 } }, rise: [ 0.7, - 0.9 ], radius: [ 0.01, 0.06 ], drop: [ 0, 0.4 ], size: [ 0.4, 1.2 ], age: [ 0.4, 0.6 ], vary: 0.5 };
export const NEST: Cluster = { kind: 'cluster', rings: [ LIVE, SKIRT, ROLLED, RIBBONS ] };
/** a younger one, as most on a liana are: few of its leaves have died */
const YOUNG_NEST: Cluster = { kind: 'cluster', rings: [ LIVE, { ...SKIRT, count: [ 9, 17 ] }, { ...ROLLED, count: [ 6, 13 ] }, RIBBONS ] };

const STRAP_SHEET: Sheet = {
	kind: 'sheet', ages: [ [ 0.2, 0.33, 0.05 ], [ 0.12, 0.24, 0.036 ], [ 0.05, 0.125, 0.028 ], [ 0.21, 0.17, 0.035 ], [ 0.17, 0.062, 0.03 ], [ 0.115, 0.042, 0.022 ] ],
	through: [ 1.4, 1.35, 0.3 ], share: 0.46, gloss: 0.5, shine: 0.24, matt: 0.65, pale: 1.2,
	paint: { veins: 'pinnate', outline: STRAP_OUTLINE, aspect: 5.4, pairs: 30, climb: 0.35, swing: 0.5, midrib: 0.1, quilt: 1.3, spots: 9, holes: 0.5, tiles: 4, size: 1024 }, relief: 0.0026, mottle: 0.26, vein: [ 1.2, 1.15, 1.1 ],
};
const RIB: Rind = {
	kind: 'rind', ages: [ [ 0.2, 0.26, 0.07 ], [ 0.2, 0.25, 0.07 ], [ 0.17, 0.2, 0.06 ], [ 0.16, 0.11, 0.05 ], [ 0.09, 0.05, 0.03 ], [ 0.05, 0.03, 0.02 ] ],
	gloss: 0.45, paint: { fibres: 20, long: 16, rough: 0.2, size: 256 }, relief: 0.0002, mottle: 0.12,
};
const SURFACES = {
	strap: STRAP_SHEET, rib: RIB,
	ribbon: { ...STRAP_SHEET, paint: { veins: 'parallel', outline: { widest: 0.4, base: 0.5, tip: 0.9, foot: 0.5 }, aspect: 60, pairs: 7, midrib: 0.12, size: 512 }, relief: 0.0002 } as Sheet,
};
export const NEST_FERN: PlantNumbers = { name: 'nest-fern', habit: 'clump', rings: NEST.rings, crowns: [ 1, 1 ], spread: 0, vary: 0.12, surfaces: SURFACES };

// ---- the lianas
const VINE: Rind = {
	kind: 'rind', ages: [ [ 0.07, 0.085, 0.032 ], [ 0.075, 0.07, 0.035 ], [ 0.072, 0.054, 0.034 ], [ 0.06, 0.04, 0.027 ], [ 0.042, 0.028, 0.02 ], [ 0.028, 0.02, 0.015 ] ],
	gloss: 0.78, paint: { fibres: 20, long: 5, rough: 1, cracks: 0.7, size: 1024 }, relief: 0.004, mottle: 0.45,
};
const LEAFLET: Blade = { ...( ROUND_LEAF.habit === 'patch' ? ( ROUND_LEAF.kinds[ 0 ].member as Shoot ).member as Blade : STRAP ), length: 0.05, width: 0.026 };
const CREEPER: Shoot = {
	kind: 'shoot', length: 0.22, radius: [ 0.0013, 0.0007 ], surface: 'stalk', sides: 5, steps: 12, bend: { weight: 1.1, wander: 0.25, waves: 1.5 }, bare: 0.08, rank: 'alternate', count: 9, crowd: 1.1,
	outline: { widest: 0.4, base: 0.4, tip: 0.6, foot: 0.6, end: 0.4 }, angle: [ 1.2, 0.8 ], lift: 0.25, member: LEAFLET, terminal: true, vary: 0.3, aged: - 0.15,
};
const TUFT: Ring = { ...LIVE, count: [ 10, 20 ], member: { ...RIBBON, length: 0.24, width: 0.009, rows: 14, bend: { arc: 0.8, weight: 1.1, limp: 0.4 } }, rise: [ 1.2, - 0.4 ], radius: [ 0.004, 0.012 ], drop: [ 0, 0.01 ] };
/** a tassel fern: stems that hang from their foot, narrow leaves all round them */
const TASSEL: Shoot = {
	kind: 'shoot', length: 0.95, radius: [ 0.0022, 0.0012 ], surface: 'stalk', sides: 6, steps: 40, bend: { weight: 3.4, limp: - 0.5, wander: 0.12, waves: 2 }, bare: 0.03, rank: 'spiral', count: 88, crowd: 1,
	outline: { widest: 0.3, base: 0.3, tip: 0.35, foot: 0.7, end: 0.5 }, angle: [ 0.85, 0.5 ], member: { ...RIBBON, length: 0.062, width: 0.0075, rows: 7, columns: 2, bend: { arc: 0.4, weight: 0.9, wander: 0.1 }, outline: { widest: 0.35, base: 0.6, tip: 1.1, foot: 0.4 } }, terminal: true, vary: 0.25, aged: - 0.14,
};
const TASSELS: Ring = { kind: 'ring', count: [ 9, 15 ], member: TASSEL, rise: [ 0.6, - 0.8 ], radius: [ 0.01, 0.04 ], drop: [ 0, 0.12 ], size: [ 0.4, 1.15 ], age: [ 0.42, 0.62 ], vary: 0.4 };
const MOSS_TUFT = CUSHION_MOSS.habit === 'patch' ? CUSHION_MOSS.kinds[ 0 ].member as Shoot : CREEPER;
const HANGING_MOSS: Shoot = { ...MOSS_TUFT, length: 0.05, count: 34, bend: { weight: 2.2, wander: 0.35, waves: 1.5 } };
/** thin roots that came out into the air and dried */
const ROOTLET: Shoot = { kind: 'shoot', length: 0.2, radius: [ 0.0013, 0.0006 ], surface: 'vine', sides: 5, steps: 14, bend: { weight: 1.6, limp: - 0.3, wander: 0.3, waves: 2 }, bare: 1, rank: 'alternate', count: 0, outline: STRAP_OUTLINE, angle: [ 1, 1 ], member: LEAFLET, vary: 0.5 };
const DRESS = [
	{ member: CREEPER, repeat: 10, per: 26, slant: [ - 0.3, 0.8 ], size: [ 0.45, 1.25 ], age: [ 0.3, 0.66 ], lightness: [ 0.8, 1.15 ], warmth: [ - 0.4, 0.4 ], stands: { over: 0.7, share: 0.6 } },
	{ member: { ...LEAFLET, length: 0.034, width: 0.02 }, repeat: 12, per: 90, slant: [ - 0.5, 0.8 ], size: [ 0.5, 1.3 ], age: [ 0.3, 0.7 ], lightness: [ 0.8, 1.15 ], warmth: [ - 0.4, 0.4 ], stands: { over: 0.5, share: 0.7 } },
	{ member: MOSS_TUFT, repeat: 24, per: 750, slant: [ - 0.4, 0.9 ], size: [ 0.8, 1.9 ], age: [ 0.3, 0.7 ], stands: { over: 0.3, share: 0.62 } },
	{ member: HANGING_MOSS, repeat: 10, per: 70, slant: [ 0.2, 1.1 ], size: [ 0.6, 1.9 ], age: [ 0.35, 0.8 ], stands: { over: 0.35, share: 0.5 } },
	{ member: TUFT, repeat: 5, per: 1.1, slant: [ - 0.4, 0.2 ], size: [ 0.6, 1.4 ], age: [ 0, 1 ] },
	{ member: ROOTLET, repeat: 8, per: 9, slant: [ - 0.4, 1 ], size: [ 0.3, 1.6 ], age: [ 0.7, 1 ], stands: { over: 0.6, share: 0.5 } },
] satisfies NonNullable<import( '../../render/vegetation/grown/Vine.ts' ).Rope[ 'dress' ]>;
export const TASSEL_FERN: PlantNumbers = { name: 'tassel-fern', habit: 'clump', rings: [ TASSELS ], crowns: [ 1, 1 ], spread: 0, vary: 0.12, surfaces: { stalk: ROUND_LEAF.surfaces.stalk, ...SURFACES } };
export const LIANAS: PlantNumbers = {
	name: 'lianas', habit: 'hanging', height: 9,
	ropes: [
		{ count: [ 3, 3 ], spread: 0.62, fall: [ 0.96, 1 ], swing: 0.3, aside: 0.2, rope: { strands: [ 3, 5 ], radius: [ 0.006, 0.022 ], turns: 0.35, loose: 1.3, surface: 'vine', age: [ 0.55, 0.95 ], knots: 0.4, sides: 26, fine: 60, cords: { count: 6, depth: 0.16, run: 0.3, broken: 0.3 }, dress: [ ...DRESS, { member: YOUNG_NEST, around: true, repeat: 4, per: 0.8, slant: [ 0, 0 ], size: [ 0.6, 1.15 ], age: [ 0, 1 ], stands: { over: 1.4, share: 0.6 } }, { member: CURTAIN, around: true, repeat: 4, per: 0.55, slant: [ 0, 0 ], size: [ 0.7, 1.4 ], age: [ 0, 1 ], stands: { over: 1.4, share: 0.6 } }, { member: TASSELS, around: true, repeat: 4, per: 0.5, slant: [ 0, 0 ], size: [ 0.7, 1.3 ], age: [ 0, 1 ], stands: { over: 1.6, share: 0.55 } } ] } },
		{ count: [ 1, 1 ], spread: 0.5, fall: [ 1, 1 ], swing: 0.4, aside: 0.4, rope: { strands: [ 1, 1 ], radius: [ 0.045, 0.06 ], turns: 0, loose: 1, surface: 'vine', age: [ 0.8, 0.95 ], knots: 0.35, sides: 22, dress: [ { ...DRESS[ 2 ], per: 3600, stands: { over: 0.5, share: 0.85 } }, { ...DRESS[ 3 ], per: 200 }, { ...DRESS[ 4 ], per: 0.6 }, { member: YOUNG_NEST, around: true, repeat: 4, per: 1, slant: [ 0, 0 ], size: [ 0.7, 1.35 ], age: [ 0, 1 ], stands: { over: 1.2, share: 0.66 } }, { member: CURTAIN, around: true, repeat: 4, per: 0.7, slant: [ 0, 0 ], size: [ 0.8, 1.6 ], age: [ 0, 1 ] } ] } },
		{ count: [ 5, 8 ], spread: 1.6, fall: [ 0.45, 1 ], swing: 0.22, aside: 0.5, rope: { strands: [ 1, 2 ], radius: [ 0.0025, 0.0055 ], turns: 0.5, loose: 1.6, surface: 'vine', age: [ 0.7, 1 ], knots: 0.4, dress: [ { ...DRESS[ 1 ], per: 3 } ] } },
	],
	surfaces: { vine: VINE, herb: ROUND_LEAF.surfaces.herb, stalk: ROUND_LEAF.surfaces.stalk, moss: CUSHION_MOSS.surfaces.moss, 'moss-stem': CUSHION_MOSS.surfaces[ 'moss-stem' ], ...SURFACES },
};

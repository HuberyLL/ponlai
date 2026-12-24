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
	kind: 'blade', surface: 'strap', length: 0.56, width: 0.066, outline: STRAP_OUTLINE, rows: 72, columns: 10,
	bend: { arc: 0.55, weight: 0.75, limp: 0.8, wander: 0.05, waves: 1.4 }, fold: 0.28, cup: - 0.25, wave: { count: 8, height: 0.26 }, margin: { kind: 'round', count: 18, depth: 0.16 }, lean: 0.2,
	ages: { tip: 0.1, edge: 0.03 }, rib: { radius: 0.0032, surface: 'rib' }, tiles: 4, vary: 0.24,
};
const DEAD_STRAP: Blade = { ...STRAP, bend: { arc: 0.5, weight: 2.6, limp: - 0.2, wander: 0.14, waves: 2 }, fold: 0.5, cup: 1.3, wave: { count: 6, height: 0.6 }, vary: 0.5 };
const RIBBON: Blade = {
	kind: 'blade', surface: 'ribbon', length: 0.85, width: 0.013, outline: { widest: 0.4, base: 0.5, tip: 0.9, foot: 0.5 }, rows: 40, columns: 4,
	bend: { arc: 0.4, weight: 3.2, limp: - 0.2, wander: 0.08, waves: 1.5, twist: 0.8 }, fold: 0.3, ages: { tip: 0.12 }, vary: 0.35,
};
const LIVE: Ring = { kind: 'ring', count: [ 18, 26 ], member: STRAP, rise: [ 1.32, - 0.1 ], open: 0.9, radius: [ 0.02, 0.05 ], drop: [ 0, 0.05 ], size: [ 0.72, 1.05 ], age: [ 0.24, 0.62 ], weight: [ 0.5, 1.4 ], lightness: [ 1.12, 0.92 ], warmth: [ 0.3, - 0.1 ], vary: 0.26 };
const SKIRT: Ring = { kind: 'ring', count: [ 18, 28 ], member: DEAD_STRAP, rise: [ - 0.1, - 1.2 ], radius: [ 0.035, 0.06 ], drop: [ 0.04, 0.14 ], size: [ 0.75, 1.05 ], age: [ 0.88, 1 ], lightness: [ 1.1, 0.7 ], warmth: [ 0.3, 0 ], vary: 0.4 };
const RIBBONS: Ring = { kind: 'ring', count: [ 8, 18 ], member: RIBBON, rise: [ 0.1, - 1.1 ], radius: [ 0.04, 0.05 ], drop: [ 0.1, 0.18 ], size: [ 0.6, 1.2 ], age: [ 0.4, 0.62 ], vary: 0.4 };
export const NEST: Cluster = { kind: 'cluster', rings: [ LIVE, SKIRT, RIBBONS ] };

const STRAP_SHEET: Sheet = {
	kind: 'sheet', ages: [ [ 0.2, 0.33, 0.05 ], [ 0.12, 0.24, 0.036 ], [ 0.05, 0.125, 0.028 ], [ 0.2, 0.17, 0.035 ], [ 0.2, 0.1, 0.042 ], [ 0.092, 0.05, 0.028 ] ],
	through: [ 1.35, 1.35, 0.4 ], share: 0.44, gloss: 0.34, matt: 0.65, pale: 1.2,
	paint: { veins: 'pinnate', outline: STRAP_OUTLINE, aspect: 8.5, pairs: 60, climb: 0.25, swing: 0.4, midrib: 0.1, quilt: 0.5, spots: 6, holes: 0.3, tiles: 4, size: 1024 }, relief: 0.0008, mottle: 0.2, vein: [ 1.25, 1.2, 1.1 ],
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
	kind: 'rind', ages: [ [ 0.1, 0.14, 0.045 ], [ 0.12, 0.13, 0.055 ], [ 0.13, 0.11, 0.065 ], [ 0.12, 0.085, 0.055 ], [ 0.08, 0.056, 0.038 ], [ 0.05, 0.036, 0.026 ] ],
	gloss: 0.72, paint: { fibres: 24, long: 6, rough: 0.8, size: 1024 }, relief: 0.0022, mottle: 0.35,
};
const LEAFLET: Blade = { ...( ROUND_LEAF.habit === 'patch' ? ( ROUND_LEAF.kinds[ 0 ].member as Shoot ).member as Blade : STRAP ), length: 0.05, width: 0.026 };
const CREEPER: Shoot = {
	kind: 'shoot', length: 0.22, radius: [ 0.0013, 0.0007 ], surface: 'stalk', sides: 5, steps: 12, bend: { weight: 1.1, wander: 0.25, waves: 1.5 }, bare: 0.08, rank: 'alternate', count: 9, crowd: 1.1,
	outline: { widest: 0.4, base: 0.4, tip: 0.6, foot: 0.6, end: 0.4 }, angle: [ 1.2, 0.8 ], lift: 0.25, member: LEAFLET, terminal: true, vary: 0.3, aged: - 0.15,
};
const TUFT: Ring = { ...LIVE, count: [ 10, 20 ], member: { ...RIBBON, length: 0.24, width: 0.009, rows: 14, bend: { arc: 0.8, weight: 1.1, limp: 0.4 } }, rise: [ 1.2, - 0.4 ], radius: [ 0.004, 0.012 ], drop: [ 0, 0.01 ] };
const MOSS_TUFT = CUSHION_MOSS.habit === 'patch' ? CUSHION_MOSS.kinds[ 0 ].member as Shoot : CREEPER;
const HANGING_MOSS: Shoot = { ...MOSS_TUFT, length: 0.05, count: 34, bend: { weight: 2.2, wander: 0.35, waves: 1.5 } };
const DRESS = [
	{ member: CREEPER, per: 26, slant: [ - 0.3, 0.8 ], size: [ 0.45, 1.25 ], age: [ 0.3, 0.66 ], lightness: [ 0.8, 1.15 ], warmth: [ - 0.4, 0.4 ], stands: { over: 0.7, share: 0.6 } },
	{ member: { ...LEAFLET, length: 0.034, width: 0.02 }, per: 90, slant: [ - 0.5, 0.8 ], size: [ 0.5, 1.3 ], age: [ 0.3, 0.7 ], lightness: [ 0.8, 1.15 ], warmth: [ - 0.4, 0.4 ], stands: { over: 0.5, share: 0.7 } },
	{ member: MOSS_TUFT, per: 750, slant: [ - 0.4, 0.9 ], size: [ 0.8, 1.9 ], age: [ 0.3, 0.7 ], stands: { over: 0.3, share: 0.62 } },
	{ member: HANGING_MOSS, per: 70, slant: [ 0.2, 1.1 ], size: [ 0.6, 1.9 ], age: [ 0.35, 0.8 ], stands: { over: 0.35, share: 0.5 } },
	{ member: TUFT, per: 1.1, slant: [ - 0.4, 0.2 ], size: [ 0.6, 1.4 ], age: [ 0, 1 ] },
] satisfies NonNullable<import( '../../render/vegetation/grown/Vine.ts' ).Rope[ 'dress' ]>;
export const LIANAS: PlantNumbers = {
	name: 'lianas', habit: 'hanging', height: 9,
	ropes: [
		{ count: [ 2, 2 ], spread: 0.35, fall: [ 0.96, 1 ], swing: 0.12, aside: 0.25, rope: { strands: [ 3, 5 ], radius: [ 0.007, 0.019 ], turns: 0.75, loose: 1.15, surface: 'vine', age: [ 0.55, 0.95 ], knots: 0.3, dress: DRESS } },
		{ count: [ 1, 1 ], spread: 1.3, fall: [ 1, 1 ], swing: 0.5, aside: 0.8, rope: { strands: [ 1, 1 ], radius: [ 0.045, 0.06 ], turns: 0, loose: 1, surface: 'vine', age: [ 0.8, 0.95 ], knots: 0.35, sides: 22, dress: [ { ...DRESS[ 2 ], per: 3600, stands: { over: 0.5, share: 0.85 } }, { ...DRESS[ 3 ], per: 200 }, { ...DRESS[ 4 ], per: 0.6 } ] } },
		{ count: [ 5, 8 ], spread: 1.6, fall: [ 0.45, 1 ], swing: 0.22, aside: 0.5, rope: { strands: [ 1, 2 ], radius: [ 0.0025, 0.0055 ], turns: 0.5, loose: 1.6, surface: 'vine', age: [ 0.7, 1 ], knots: 0.4, dress: [ { ...DRESS[ 1 ], per: 3 } ] } },
	],
	surfaces: { vine: VINE, herb: ROUND_LEAF.surfaces.herb, stalk: ROUND_LEAF.surfaces.stalk, moss: CUSHION_MOSS.surfaces.moss, 'moss-stem': CUSHION_MOSS.surfaces[ 'moss-stem' ], ribbon: SURFACES.ribbon },
};

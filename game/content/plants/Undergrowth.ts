// The small things between the moss and the ferns: a dark little fern, a maidenhair, a spike moss's
// carpet, and a tree's seedlings among fine roots.
import type { Blade, PlantNumbers, Rind, Ring, Sheet, Shoot } from '../../../packages/render/plants.ts';
import { PINNA } from './Fern.ts';
import { ROUND_LEAF } from './Ground.ts';
import { VINE } from './Vines.ts';

const HERB = ROUND_LEAF.surfaces.herb as Sheet, STALK = ROUND_LEAF.surfaces.stalk as Rind;
const WIRE: Rind = { ...STALK, ages: [ [ 0.06, 0.05, 0.03 ], [ 0.045, 0.03, 0.02 ], [ 0.032, 0.02, 0.014 ], [ 0.03, 0.018, 0.012 ], [ 0.026, 0.016, 0.011 ], [ 0.022, 0.014, 0.01 ] ], gloss: 0.3 };

// ---- the dark little fern (Blechnum, Asplenium): a rosette of 15 to 30 cm, its fronds once cut into toothed leaflets
const COMB_OUTLINE = { widest: 0.3, base: 0.4, tip: 0.6, foot: 0.45 };
const COMB: Blade = {
	kind: 'blade', surface: 'comb', length: 0.024, width: 0.0066, outline: COMB_OUTLINE, rows: 14, columns: 4, margin: { kind: 'teeth', count: 6, depth: 0.16, uneven: 0.3 },
	bend: { arc: 0.3, sweep: 0.3, weight: 0.1 }, fold: 0.1, cup: - 0.35, ages: { tip: 0.06, edge: 0.03 }, vary: 0.2,
};
const COMB_FROND: Shoot = {
	kind: 'shoot', length: 0.36, radius: [ 0.0017, 0.0005 ], surface: 'wire', sides: 5, steps: 30, groove: 0.3, bend: { arc: 0.7, weight: 0.9, limp: 0.5, wander: 0.06 },
	bare: 0.1, rank: 'alternate', count: 92, crowd: 1.15, outline: { widest: 0.4, base: 0.5, tip: 0.5, foot: 0.25, end: 0.2 }, narrow: 0.5, angle: [ 1.45, 1.1 ], lift: 0.1, tilt: 0.12, member: COMB, terminal: true, vary: 0.18, missing: 0.02, harm: 0.6, unrest: 0.12, aged: - 0.12,
};
const ROSETTE: Ring = { kind: 'ring', count: [ 24, 34 ], member: COMB_FROND, rise: [ 1.36, 0.12 ], open: 0.9, radius: [ 0.003, 0.014 ], size: [ 0.55, 1.1 ], age: [ 0.22, 0.66 ], weight: [ 0.4, 1.6 ], lightness: [ 1.1, 0.9 ], vary: 0.32 };
export const FLOOR_FERN: PlantNumbers = {
	name: 'floor-fern', habit: 'clump', crowns: [ 1, 3 ], spread: 0.09, vary: 0.2,
	rings: [ ROSETTE, { ...ROSETTE, count: [ 1, 4 ], member: { ...COMB_FROND, missing: 0.3, harm: 2 }, rise: [ 0.1, - 0.3 ], age: [ 0.84, 1 ], weight: [ 1.6, 2.2 ] } ],
	surfaces: { comb: { ...PINNA, ages: [ [ 0.15, 0.225, 0.05 ], [ 0.066, 0.13, 0.036 ], [ 0.028, 0.07, 0.026 ], [ 0.12, 0.12, 0.032 ], [ 0.2, 0.12, 0.05 ], [ 0.1, 0.06, 0.035 ] ], gloss: 0.42, paint: { ...PINNA.paint, outline: COMB_OUTLINE, aspect: 3.6, pairs: 9 } }, wire: WIRE },
};

// ---- the maidenhair (Adiantum): black wire stalks, leaflets like small fans that hang edge on
const FAN_OUTLINE = { widest: 0.72, base: 0.95, tip: 0.33, foot: 0.02 };
const FAN: Blade = {
	kind: 'blade', surface: 'fan', length: 0.0135, width: 0.0165, outline: FAN_OUTLINE, rows: 12, columns: 8, margin: { kind: 'round', count: 7, depth: 0.14, uneven: 0.8 },
	bend: { arc: 0.25, weight: 0.5, twist: 0.2 }, fold: 0.06, cup: - 0.2, wave: { count: 1.2, height: 0.08 }, stalk: { length: 0.0035, radius: 0.00022, surface: 'wire' }, ages: { edge: 0.06 }, vary: 0.24,
};
const FAN_SIDE: Shoot = {
	kind: 'shoot', length: 0.085, radius: [ 0.0005, 0.00022 ], surface: 'wire', sides: 4, steps: 10, bend: { arc: 0.3, weight: 0.4, wander: 0.12 }, bare: 0.12, rank: 'alternate', count: 11, crowd: 1.05,
	outline: { widest: 0.3, base: 0.4, tip: 0.5, foot: 0.7, end: 0.5 }, angle: [ 1.2, 0.8 ], lift: 0.05, tilt: 0.2, member: FAN, terminal: true, vary: 0.24, missing: 0.04, aged: - 0.12,
};
const FAN_FROND: Shoot = {
	kind: 'shoot', length: 0.32, radius: [ 0.0011, 0.0004 ], surface: 'wire', sides: 5, steps: 22, bend: { arc: 0.5, weight: 0.75, limp: 0.7, wander: 0.09, waves: 1.4 }, bare: 0.42, rank: 'alternate', count: 10, crowd: 1.15,
	outline: { widest: 0.2, base: 0.5, tip: 0.7, foot: 0.75, end: 0.3 }, narrow: 0.35, angle: [ 1.15, 0.7 ], lift: 0.12, member: FAN_SIDE, terminal: true, vary: 0.24, unrest: 0.14, aged: - 0.1,
};
export const MAIDENHAIR: PlantNumbers = {
	name: 'maidenhair', habit: 'clump', crowns: [ 3, 5 ], spread: 0.045, vary: 0.15,
	rings: [ { kind: 'ring', count: [ 7, 11 ], member: FAN_FROND, rise: [ 1.4, 0.45 ], open: 0.9, radius: [ 0.004, 0.018 ], size: [ 0.55, 1.1 ], age: [ 0.24, 0.6 ], weight: [ 0.6, 1.5 ], vary: 0.4 } ],
	surfaces: { fan: { ...PINNA, ages: [ [ 0.24, 0.36, 0.09 ], [ 0.14, 0.26, 0.06 ], [ 0.075, 0.175, 0.045 ], [ 0.18, 0.17, 0.045 ], [ 0.23, 0.13, 0.05 ], [ 0.1, 0.06, 0.032 ] ], gloss: 0.6, shine: 0.3, share: 0.46, paint: { ...PINNA.paint, outline: FAN_OUTLINE, aspect: 0.82, pairs: 7, climb: 1.6, size: 256 }, relief: 0.0001 }, wire: WIRE },
};

// ---- the spike moss (Selaginella): flat branched sprays of 5 to 12 cm whose scale leaves lie in one plane, tier over tier
const SCALE_LEAF: Blade = { kind: 'blade', surface: 'spike', length: 0.0032, width: 0.0014, outline: { widest: 0.35, base: 0.4, tip: 0.6, foot: 0.4 }, rows: 3, columns: 2, bend: { arc: 0.3 }, fold: 0.2, vary: 0.2 };
const SPIKE_TWIG: Shoot = {
	kind: 'shoot', length: 0.026, radius: [ 0.0003, 0.0002 ], surface: 'stalk', sides: 3, steps: 5, bend: { arc: 0.3, sweep: 0.15, wander: 0.08 }, bare: 0, rank: 'pairs', count: 15, crowd: 1.1,
	outline: { widest: 0.4, base: 0.4, tip: 0.4, foot: 0.8, end: 0.5 }, angle: [ 1.25, 0.8 ], lift: 0.06, member: SCALE_LEAF, terminal: true, vary: 0.2, aged: - 0.2,
};
const SPIKE_SIDE: Shoot = { ...SPIKE_TWIG, length: 0.042, radius: [ 0.0004, 0.0002 ], steps: 6, bare: 0.1, rank: 'alternate', count: 7, crowd: 1.1, outline: { widest: 0.3, base: 0.4, tip: 0.6, foot: 0.6, end: 0.35 }, angle: [ 0.85, 0.6 ], member: SPIKE_TWIG };
const SPIKE_SPRAY: Shoot = {
	kind: 'shoot', length: 0.105, radius: [ 0.0009, 0.0003 ], surface: 'stalk', sides: 4, steps: 12, bend: { arc: 0.95, wander: 0.12, waves: 1.2 }, bare: 0.22, rank: 'alternate', count: 9, crowd: 1.15,
	outline: { widest: 0.25, base: 0.5, tip: 0.7, foot: 0.7, end: 0.3 }, angle: [ 0.95, 0.6 ], lift: 0.04, member: SPIKE_SIDE, terminal: true, vary: 0.24, unrest: 0.12, aged: - 0.12,
};
export const SPIKE_MOSS: PlantNumbers = {
	name: 'spike-moss', habit: 'patch', radius: 0.13, edge: 0.45, lean: { over: 0.12, angle: 0.3 }, differs: { age: 0.06, lightness: 0.1, warmth: 0.3 },
	kinds: [ { density: 1500, member: SPIKE_SPRAY, slant: 0.42, size: [ 0.5, 1.15 ], age: [ 0.25, 0.6 ], lightness: [ 0.75, 1.15 ], warmth: [ - 0.4, 0.4 ] } ],
	surfaces: { spike: { ...PINNA, ages: [ [ 0.24, 0.36, 0.08 ], [ 0.12, 0.225, 0.055 ], [ 0.055, 0.125, 0.04 ], [ 0.15, 0.14, 0.04 ], [ 0.2, 0.12, 0.05 ], [ 0.1, 0.06, 0.032 ] ], gloss: 0.62, shine: 0.25, paint: { veins: 'parallel', outline: { widest: 0.35, base: 0.4, tip: 0.6, foot: 0.4 }, aspect: 2.3, pairs: 3, size: 64 }, relief: 0.00002 }, stalk: STALK },
};

// ---- a tree's seedlings: a thin stem of 4 to 15 cm, a pair of thick seed leaves and the first true ones, out of litter threaded by fine roots
const COTYLEDON_OUTLINE = { widest: 0.55, base: 0.42, tip: 0.38 }, FIRST_OUTLINE = { widest: 0.42, base: 0.6, tip: 1 };
const FIRST: Blade = {
	kind: 'blade', surface: 'first', length: 0.042, width: 0.019, outline: FIRST_OUTLINE, rows: 20, columns: 8, bend: { arc: 0.5, weight: 0.35, twist: 0.12 }, fold: 0.26, cup: - 0.3, wave: { count: 1.6, height: 0.08 }, pucker: { count: 7, height: 0.08, climb: 0.8 }, ages: { tip: 0.05 }, stalk: { length: 0.006, radius: 0.0006, surface: 'stalk' }, tiles: 4, vary: 0.35,
};
const COTYLEDON: Blade = { ...FIRST, surface: 'seed-leaf', length: 0.026, width: 0.019, outline: COTYLEDON_OUTLINE, bend: { arc: 0.35, twist: 0.1 }, fold: 0.14, cup: - 0.4, wave: undefined, pucker: undefined, vary: 0.28 };
const stemOf = ( member: Blade, count: number, length: number ): Shoot => ( {
	kind: 'shoot', length, radius: [ 0.0014, 0.0008 ], surface: 'stalk', sides: 6, steps: 12, bend: { arc: 0.25, wander: 0.2, waves: 1.3 }, bare: count > 2 ? 0.5 : 0.94, rank: 'crossed', count, crowd: 1.3,
	outline: { widest: 0.4, base: 0.4, tip: 0.5, foot: 0.75, end: 0.45 }, angle: [ 1.42, 0.8 ], light: 0.75, member, vary: 0.28, aged: - 0.2, missing: 0.06,
} );
const FINE: Shoot = {
	kind: 'shoot', length: 0.09, radius: [ 0.0007, 0.0002 ], surface: 'root', sides: 4, steps: 14, bend: { sweep: 0.5, wander: 0.5, waves: 2 }, bare: 1, rank: 'alternate', count: 0, outline: FIRST_OUTLINE, angle: [ 1, 1 ], member: FIRST, vary: 0.6,
};
const FINE_ROOT: Shoot = {
	kind: 'shoot', length: 0.36, radius: [ 0.0022, 0.0005 ], surface: 'root', sides: 6, steps: 44, bend: { sweep: 0.5, wander: 0.42, waves: 2.4 }, bare: 0.05, rank: 'alternate', count: 14, crowd: 1, outline: { widest: 0.4, base: 0.4, tip: 0.6, foot: 0.4, end: 0.3 }, angle: [ 1.1, 0.8 ], lift: 0.05, member: FINE, vary: 0.5, missing: 0.1,
};
export const SEEDLINGS: PlantNumbers = {
	name: 'seedlings', habit: 'patch', radius: 0.24, edge: 0.4,
	kinds: [
		{ density: 170, member: FINE_ROOT, lies: true, slant: 0.06, sinks: 0.35, size: [ 0.4, 1.2 ], age: [ 0.4, 1 ], lightness: [ 0.7, 1.3 ] },
		{ density: 105, member: stemOf( FIRST, 3, 0.1 ), slant: 0.16, size: [ 0.55, 1.5 ], age: [ 0.25, 0.6 ], lightness: [ 0.8, 1.2 ], warmth: [ - 0.8, 0.8 ], stands: { over: 0.16, share: 0.65 } },
		{ density: 260, member: stemOf( COTYLEDON, 2, 0.055 ), slant: 0.2, size: [ 0.6, 1.3 ], age: [ 0.15, 0.45 ], lightness: [ 0.85, 1.2 ], warmth: [ - 0.6, 0.6 ], stands: { over: 0.13, share: 0.6 } },
	],
	surfaces: {
		first: { ...HERB, gloss: 0.34, shine: 0.55, paint: { ...HERB.paint, outline: FIRST_OUTLINE, aspect: 2.2 } }, stalk: { ...STALK, ages: [ [ 0.2, 0.24, 0.08 ], [ 0.18, 0.19, 0.07 ], [ 0.17, 0.13, 0.06 ], [ 0.13, 0.09, 0.045 ], [ 0.1, 0.06, 0.035 ], [ 0.06, 0.04, 0.025 ] ] },
		'seed-leaf': { ...HERB, ages: [ [ 0.24, 0.36, 0.07 ], [ 0.13, 0.25, 0.05 ], [ 0.07, 0.16, 0.04 ], [ 0.17, 0.16, 0.04 ], [ 0.22, 0.12, 0.045 ], [ 0.095, 0.055, 0.03 ] ], gloss: 0.32, shine: 0.5, paint: { ...HERB.paint, outline: COTYLEDON_OUTLINE, aspect: 1.37, pairs: 4, holes: 0.15 }, relief: 0.0003 },
		root: { ...VINE, ages: [ [ 0.24, 0.16, 0.09 ], [ 0.22, 0.14, 0.08 ], [ 0.19, 0.115, 0.066 ], [ 0.14, 0.082, 0.048 ], [ 0.09, 0.054, 0.034 ], [ 0.05, 0.032, 0.022 ] ], relief: 0.0004, paint: { ...VINE.paint, size: 512 } },
	},
};

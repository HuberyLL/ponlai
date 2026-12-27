// Flowers: the great passion flower with its crown of threads, the netted pitcher, the spire, the
// umbels, the great sundew, the one with the orange tendrils, the ball and the whip-headed tuft.
import type { Blade, Cluster, PlantNumbers, Rind, Ring, Sheet, Shoot, Turned } from '../../../packages/render/plants.ts';
import { HEAD, WALL_FLOWER } from './Cliff.ts';
import { ROUND_LEAF } from './Ground.ts';
import { LEAFLET_SHEET } from './Palms.ts';
import { EVEN, stalk } from './Stalk.ts';

const HERB = ROUND_LEAF.surfaces.herb as Sheet, STALK = ROUND_LEAF.surfaces.stalk as Rind, BALL = [ [ 0, 0 ], [ 0.03, 0.34 ], [ 0.17, 0.75 ], [ 0.5, 1 ], [ 0.83, 0.75 ], [ 0.97, 0.34 ], [ 1, 0 ] ] as const;

// ---- the great passion flower (Passiflora, enlarged): stems of 1 to 1.5 m that nod under a flower of 65 cm; five petals over five sepals, magenta with dark veins, two crowns of threads that turn from wine red to pale blue, and in the middle a column with five anthers; long straps striped with red
const PETAL_OUTLINE = { widest: 0.6, base: 0.55, tip: 0.5, foot: 0.26 };
const PETAL: Blade = {
	kind: 'blade', surface: 'petal', length: 0.37, width: 0.215, outline: PETAL_OUTLINE, rows: 54, columns: 26, bend: { arc: 1.15, limp: 0.6, wander: 0.06, twist: 0.25 }, fold: 0.18, cup: - 0.45, wave: { count: 2.8, height: 0.09 }, pucker: { count: 6, height: 0.022, climb: 2 }, crumple: { height: 0.045, size: 0.9, from: 0.45 },
	torn: { count: 0.25, depth: 0.35 }, ages: { tip: 0.16, edge: 0.16, foot: 0.3 }, tiles: 2, vary: 0.11,
};
const SEPAL: Blade = { ...PETAL, surface: 'sepal', length: 0.33, width: 0.1, outline: { widest: 0.4, base: 0.4, tip: 0.8, foot: 0.7 }, rows: 34, columns: 14, bend: { arc: 0.95, limp: 0.4, wander: 0.06 }, fold: 0.45, cup: - 0.5, crumple: undefined, ages: { tip: 0.45, from: 0.6 }, tiles: 1 };
const PLUME: Blade = { kind: 'blade', surface: 'plume', length: 0.0125, width: 0.0024, outline: { widest: 0.5, base: 0.6, tip: 0.45, foot: 0.4 }, rows: 3, columns: 2, bend: { arc: - 0.4 }, vary: 0.2 };
const THREAD: Shoot = {
	kind: 'shoot', length: 0.175, radius: [ 0.0023, 0.0011 ], surface: 'thread', sides: 6, steps: 20, bend: { arc: - 0.55, limp: 0.6, wander: 0.13, waves: 1.6 }, bare: 0.6, rank: 'pairs', count: 11, outline: { widest: 0.4, base: 0.5, tip: 0.35, foot: 0.45, end: 0.4 }, angle: [ 1, 0.6 ], lift: 0.15, member: PLUME, terminal: true, vary: 0.17, woody: 1,
};
const ANTHER: Shoot = stalk( { length: 0.056, radius: [ 0.0034, 0.0024 ], surface: 'pale', sides: 7, steps: 10, bend: { arc: 0.9 }, vary: 0.12, terminal: { kind: 'turned', surface: 'anther', length: 0.034, radius: 0.0072, section: [ [ 0, 0.3 ], [ 0.12, 0.9 ], [ 0.5, 1 ], [ 0.88, 0.9 ], [ 1, 0.3 ], [ 1, 0 ] ], rows: 3, sides: 12, bend: { arc: 0.7 }, furrows: [ { count: 2, depth: 0.4, from: 0.4, to: 4.6 } ], vary: 0.12 } } );
const STYLE: Shoot = stalk( { length: 0.056, radius: [ 0.0034, 0.0024 ], surface: 'style', sides: 7, steps: 10, bend: { arc: 0.8 }, vary: 0.12, terminal: { kind: 'turned', surface: 'anther', length: 0.0115, radius: 0.0068, section: BALL, rows: 2, sides: 12, lumps: { across: 3, height: 0.1 } } } );
const OVARY: Turned = { kind: 'turned', surface: 'pale', length: 0.032, radius: 0.0125, section: [ [ 0, 0.5 ], [ 0.25, 0.9 ], [ 0.6, 1 ], [ 0.9, 0.62 ], [ 1, 0 ] ], rows: 4, sides: 16, furrows: [ { count: 3, depth: 0.12, from: 0.3, to: 3.8 } ], vary: 0.08 };
const PASSION: Cluster = { kind: 'cluster', rings: [
	{ kind: 'ring', count: [ 5, 5 ], even: true, member: SEPAL, rise: [ 0.16, 0.16 ], radius: [ 0.014, 0.014 ], drop: [ 0.012, 0.012 ], size: [ 1, 1 ], age: [ 0.3, 0.4 ], vary: 0.13 },
	{ kind: 'ring', count: [ 5, 5 ], even: true, member: PETAL, rise: [ 0.36, 0.36 ], radius: [ 0.016, 0.016 ], size: [ 1, 1 ], age: [ 0.16, 0.24 ], vary: 0.13 },
	{ kind: 'ring', count: [ 62, 62 ], even: true, member: THREAD, rise: [ 0.5, 0.5 ], radius: [ 0.03, 0.03 ], drop: [ - 0.004, - 0.004 ], size: [ 0.92, 1.08 ], age: [ 0, 0.1 ], vary: 0.14 },
	{ kind: 'ring', count: [ 40, 40 ], even: true, member: { ...THREAD, length: 0.09, bare: 0.75, count: 6, radius: [ 0.002, 0.0011 ] }, rise: [ 1, 1 ], radius: [ 0.021, 0.021 ], drop: [ - 0.004, - 0.004 ], size: [ 0.9, 1.1 ], age: [ 0, 0.1 ], vary: 0.16 },
	{ kind: 'ring', count: [ 1, 1 ], member: stalk( { length: 0.082, radius: [ 0.0098, 0.0076 ], surface: 'pale', sides: 14, steps: 10, bend: {}, terminal: OVARY, woody: 0.2 } ), rise: [ 1.5708, 1.5708 ], radius: [ 0, 0 ], size: [ 1, 1 ], age: [ 0.2, 0.2 ], vary: 0 },
	{ kind: 'ring', count: [ 5, 5 ], even: true, member: ANTHER, rise: [ 0.5, 0.5 ], radius: [ 0.006, 0.006 ], drop: [ - 0.08, - 0.08 ], size: [ 1, 1 ], age: [ 0.2, 0.3 ], vary: 0.13 },
	{ kind: 'ring', count: [ 3, 3 ], even: true, member: STYLE, rise: [ 1.05, 1.05 ], radius: [ 0.004, 0.004 ], drop: [ - 0.107, - 0.107 ], size: [ 1, 1 ], age: [ 0.2, 0.3 ], vary: 0.13 },
] };
const STRIPED_OUTLINE = { widest: 0.32, base: 0.45, tip: 0.95, foot: 0.72 };
const STRIPED: Blade = {
	kind: 'blade', surface: 'striped', length: 0.92, width: 0.078, outline: STRIPED_OUTLINE, rows: 52, columns: 12, bend: { arc: 0.9, weight: 1, limp: 0.7, wander: 0.07, waves: 1.6, twist: 1 }, fold: 0.5, cup: - 0.25, wave: { count: 3, height: 0.08 }, ages: { tip: 0.34, edge: 0.05, from: 0.82 }, torn: { count: 0.4, depth: 0.6 }, rib: { radius: 0.0032, surface: 'stalk' }, tiles: 4, vary: 0.24,
};
const PASSION_STEM: Shoot = {
	kind: 'shoot', length: 1.32, radius: [ 0.028, 0.0165 ], surface: 'stalk', tile: 0.12, sides: 18, steps: 40, joints: { every: 0.16, depth: 0.14 }, bend: { arc: 1.25, limp: 2.2, wander: 0.06, waves: 1.3 }, bare: 0.2, rank: 'alternate', count: 6, outline: { widest: 0.3, base: 0.4, tip: 0.5, foot: 0.8, end: 0.6 }, angle: [ 0.7, 0.8 ], member: STRIPED, terminal: PASSION, vary: 0.14, woody: 0.35,
};
const PASSION_BUD: Turned = { kind: 'turned', surface: 'sepal', length: 0.17, radius: 0.04, section: [ [ 0, 0.2 ], [ 0.12, 0.72 ], [ 0.4, 1 ], [ 0.75, 0.66 ], [ 1, 0 ] ], rows: 7, sides: 30, furrows: [ { count: 5, depth: 0.16, from: 0.2, to: 3.9 } ], ages: { end: 0.5 }, vary: 0.12 };
const STRIPEDS: Ring = { kind: 'ring', count: [ 9, 14 ], member: STRIPED, rise: [ 1.45, 0.35 ], radius: [ 0.02, 0.09 ], size: [ 0.6, 1.2 ], age: [ 0.2, 0.62 ], weight: [ 0.5, 1.5 ], lightness: [ 1.1, 0.9 ], vary: 0.3 };
export const MAGENTA_FLOWER: PlantNumbers = {
	name: 'magenta-flower', habit: 'clump', crowns: [ 1, 1 ], spread: 0, vary: 0.08,
	rings: [
		{ kind: 'ring', count: [ 2, 3 ], member: PASSION_STEM, rise: [ 1.5, 1.2 ], radius: [ 0.02, 0.09 ], size: [ 1.05, 0.8 ], age: [ 0.24, 0.4 ], vary: 0.14 },
		{ kind: 'ring', count: [ 1, 2 ], member: { ...PASSION_STEM, length: 0.95, terminal: PASSION_BUD }, rise: [ 1.4, 1.1 ], radius: [ 0.04, 0.1 ], size: [ 0.9, 0.7 ], age: [ 0.2, 0.3 ], vary: 0.2 },
		STRIPEDS,
		{ ...STRIPEDS, count: [ 3, 6 ], member: { ...STRIPED, width: 0.045, fold: 0.7, cup: 0.9, crumple: { height: 0.2, size: 1.1 }, rib: undefined }, rise: [ 0.3, - 0.1 ], radius: [ 0.07, 0.1 ], size: [ 0.7, 1 ], age: [ 0.84, 1 ], weight: [ 1.6, 2.2 ], vary: 0.4 },
	],
	surfaces: {
		petal: {
			kind: 'sheet', ages: [ [ 0.56, 0.29, 0.5 ], [ 0.42, 0.18, 0.36 ], [ 0.28, 0.095, 0.235 ], [ 0.21, 0.065, 0.125 ], [ 0.22, 0.11, 0.09 ], [ 0.14, 0.085, 0.055 ] ], through: [ 1.15, 0.78, 1.05 ], share: 0.42, gloss: 0.78, shine: 0.16, matt: 0.74, pale: 1.25,
			paint: { veins: 'pinnate', outline: PETAL_OUTLINE, aspect: 1.72, pairs: 11, climb: 1.9, swing: 0.35, net: 26, threads: 0.5, midrib: 0.03, quilt: 0.5, spots: 3, tiles: 2, size: 2048 }, relief: 0.0016, mottle: 0.3, vein: [ 0.62, 0.32, 0.6 ],
		},
		sepal: {
			...HERB, ages: [ [ 0.36, 0.38, 0.14 ], [ 0.27, 0.31, 0.1 ], [ 0.17, 0.23, 0.065 ], [ 0.3, 0.13, 0.12 ], [ 0.28, 0.075, 0.12 ], [ 0.14, 0.07, 0.05 ] ], share: 0.36, gloss: 0.46, shine: 0.35, pale: 1.15,
			paint: { veins: 'pinnate', outline: { widest: 0.4, base: 0.4, tip: 0.8, foot: 0.7 }, aspect: 3.3, pairs: 9, climb: 2, swing: 0.3, net: 22, midrib: 0.06, quilt: 0.4, spots: 3, size: 1024 }, relief: 0.0008, mottle: 0.24, vein: [ 0.8, 0.5, 0.7 ],
		},
		thread: { ...STALK, ages: [ [ 0.62, 0.72, 0.9 ], [ 0.36, 0.42, 0.74 ], [ 0.4, 0.2, 0.44 ], [ 0.38, 0.06, 0.14 ], [ 0.3, 0.04, 0.08 ], [ 0.2, 0.03, 0.05 ] ], gloss: 0.42, shine: 0.4, mottle: 0.05 },
		plume: { ...LEAFLET_SHEET, ages: [ [ 0.74, 0.82, 0.9 ], [ 0.5, 0.62, 0.86 ], [ 0.3, 0.38, 0.74 ], [ 0.4, 0.4, 0.5 ], [ 0.3, 0.24, 0.2 ], [ 0.16, 0.12, 0.09 ] ], through: [ 1, 1, 1 ], share: 0.4, gloss: 0.6, shine: 0.2, paint: { ...LEAFLET_SHEET.paint, outline: { widest: 0.5, base: 0.6, tip: 0.45, foot: 0.4 }, aspect: 5, pairs: 3, size: 64 } },
		pale: { ...STALK, ages: [ [ 0.52, 0.56, 0.26 ], [ 0.46, 0.5, 0.22 ], [ 0.4, 0.4, 0.2 ], [ 0.34, 0.2, 0.18 ], [ 0.2, 0.1, 0.09 ], [ 0.09, 0.055, 0.04 ] ], gloss: 0.4, shine: 0.45, mottle: 0.3 },
		anther: { ...STALK, ages: [ [ 0.7, 0.6, 0.16 ], [ 0.62, 0.48, 0.12 ], [ 0.5, 0.35, 0.09 ], [ 0.36, 0.22, 0.07 ], [ 0.2, 0.12, 0.05 ], [ 0.09, 0.055, 0.034 ] ], gloss: 0.85, shine: 0.1, paint: { fibres: 12, long: 2, rough: 0.4, pits: 1, size: 256 }, relief: 0.0004 },
		style: { ...STALK, ages: [ [ 0.42, 0.16, 0.34 ], [ 0.34, 0.09, 0.24 ], [ 0.26, 0.06, 0.16 ], [ 0.2, 0.05, 0.1 ], [ 0.13, 0.05, 0.06 ], [ 0.07, 0.036, 0.034 ] ], gloss: 0.35, shine: 0.5 },
		striped: {
			...LEAFLET_SHEET, ages: [ [ 0.2, 0.29, 0.05 ], [ 0.1, 0.18, 0.034 ], [ 0.042, 0.1, 0.024 ], [ 0.17, 0.06, 0.03 ], [ 0.23, 0.075, 0.04 ], [ 0.14, 0.085, 0.05 ] ], share: 0.4, gloss: 0.36, shine: 0.55, pale: 1.2,
			paint: { veins: 'parallel', outline: STRIPED_OUTLINE, aspect: 11.8, pairs: 15, midrib: 0.05, spots: 6, holes: 0.15, streaks: 0.62, tiles: 4, size: 1024 }, relief: 0.0008, mottle: 0.62, vein: [ 1.2, 1.1, 1.05 ],
		},
		stalk: { ...STALK, ages: [ [ 0.2, 0.31, 0.07 ], [ 0.13, 0.23, 0.05 ], [ 0.085, 0.16, 0.04 ], [ 0.11, 0.1, 0.04 ], [ 0.12, 0.065, 0.04 ], [ 0.06, 0.04, 0.028 ] ], gloss: 0.34, shine: 0.5, paint: { fibres: 30, long: 12, rough: 0.15, cracks: 0.1, pits: 0.25, size: 512 }, relief: 0.0005, mottle: 0.26 },
	},
};

// ---- the netted pitcher (Sarracenia leucophylla, enlarged): trumpets of 50 cm to 1.3 m, green at the foot, white and violet with a net of dark veins to the rolled lip; over the mouth a hood with a waved margin
const HOOD_OUTLINE = { widest: 0.55, base: 0.42, tip: 0.42, foot: 0.3 };
const HOOD: Blade = {
	kind: 'blade', surface: 'hood', length: 0.27, width: 0.32, outline: HOOD_OUTLINE, rows: 46, columns: 34, bend: { arc: - 1.15, limp: 0.5, wander: 0.06 }, fold: 0.12, cup: - 0.75, lean: 0.22, wave: { count: 2.8, height: 0.11 }, pucker: { count: 4, height: 0.03, climb: 1.4 }, margin: { kind: 'round', count: 6, depth: 0.09, uneven: 0.8 }, ages: { edge: 0.34 }, tiles: 2, vary: 0.13,
};
const TRUMPET: Turned = {
	kind: 'turned', surface: 'pitcher', inside: 'throat', rim: 4.35, length: 1.08, radius: 0.086, rows: 9, sides: 46,
	section: [ [ 0, 0.17 ], [ 0.22, 0.25 ], [ 0.55, 0.52 ], [ 0.86, 0.88 ], [ 0.985, 1 ], [ 1.012, 1.13 ], [ 0.996, 1.2 ], [ 0.978, 1.1 ], [ 0.985, 0.965 ], [ 0.88, 0.85 ], [ 0.55, 0.49 ], [ 0.25, 0.2 ], [ 0.2, 0 ] ],
	bend: { arc: - 0.34, limp: 0.6, wander: 0.04 }, wave: { count: 2, height: 0.05 }, lobes: { count: 1, depth: 0.09 }, ages: { end: - 0.95 }, tiles: [ 1, 1 ], vary: 0.13,
	bears: [ { member: HOOD, count: 1, from: 3.9, to: 3.95, angle: [ 1.32, 1.32 ], side: { toward: Math.PI, hold: 1 }, age: [ 0.1, 0.1 ], vary: 0.06 } ],
};
const TRUMPETS: Ring = { kind: 'ring', count: [ 7, 11 ], member: TRUMPET, rise: [ 1.54, 1.16 ], radius: [ 0.02, 0.13 ], size: [ 0.55, 1.15 ], age: [ 0.52, 0.66 ], lightness: [ 1.05, 0.95 ], warmth: [ - 0.3, 0.4 ], vary: 0.2 };
export const VEINED_PITCHER: PlantNumbers = {
	name: 'veined-pitcher', habit: 'clump', crowns: [ 1, 2 ], spread: 0.24, vary: 0.12,
	rings: [
		TRUMPETS,
		{ ...TRUMPETS, count: [ 2, 3 ], member: { ...TRUMPET, radius: 0.05, bend: { arc: 0.3, weight: 1.9, limp: 0.4, wander: 0.14 }, lumps: { across: 1.4, height: 0.3 }, ages: { end: 0.3 }, bears: [ { ...TRUMPET.bears![ 0 ], member: { ...HOOD, width: 0.16, crumple: { height: 0.4, size: 0.7 } }, age: [ 0.95, 0.95 ] } ] }, rise: [ 0.9, 0.3 ], size: [ 0.6, 0.85 ], age: [ 0.8, 0.92 ], vary: 0.4 },
		{ kind: 'ring', count: [ 9, 15 ], member: { kind: 'blade', surface: 'flat', length: 0.6, width: 0.03, outline: { widest: 0.35, base: 0.3, tip: 0.9, foot: 0.7 }, rows: 26, columns: 6, bend: { arc: 0.5, weight: 0.6, limp: 0.8, wander: 0.06, twist: 0.5 }, fold: 0.4, ages: { tip: 0.4, from: 0.8 }, vary: 0.24 }, rise: [ 1.45, 0.4 ], radius: [ 0.02, 0.12 ], size: [ 0.5, 1.1 ], age: [ 0.2, 0.7 ], weight: [ 0.5, 1.6 ], vary: 0.3 },
	],
	surfaces: {
		pitcher: {
			...HERB, ages: [ [ 0.62, 0.42, 0.76 ], [ 0.46, 0.37, 0.74 ], [ 0.3, 0.31, 0.5 ], [ 0.15, 0.2, 0.08 ], [ 0.17, 0.11, 0.06 ], [ 0.09, 0.056, 0.038 ] ], through: [ 1.1, 0.95, 1.1 ], share: 0.36, gloss: 0.42, shine: 0.4, pale: 1.05,
			paint: { veins: 'pinnate', outline: { widest: 0.5, base: 0.2, tip: 0.2, foot: 1, end: 1 }, aspect: 3.3, pairs: 5, climb: 3.4, swing: 0.2, net: 62, threads: 0.8, midrib: 0.02, quilt: 0.3, spots: 4, tiles: 1, size: 2048 }, relief: 0.0014, mottle: 0.2, vein: [ 0.36, 0.17, 0.62 ],
		},
		throat: {
			...HERB, ages: [ [ 0.5, 0.2, 0.58 ], [ 0.4, 0.13, 0.5 ], [ 0.3, 0.085, 0.4 ], [ 0.24, 0.075, 0.24 ], [ 0.17, 0.08, 0.08 ], [ 0.09, 0.05, 0.038 ] ], through: [ 1.1, 0.8, 1.15 ], share: 0.34, gloss: 0.26, shine: 0.7,
			paint: { veins: 'pinnate', outline: { widest: 0.5, base: 0.2, tip: 0.2, foot: 1, end: 1 }, aspect: 3.3, pairs: 5, climb: 3.4, swing: 0.2, net: 34, threads: 0.6, midrib: 0.02, quilt: 0.3, tiles: 1, size: 1024 }, relief: 0.001, mottle: 0.14, vein: [ 0.4, 0.2, 0.55 ],
		},
		hood: {
			...HERB, ages: [ [ 0.74, 0.62, 0.86 ], [ 0.64, 0.46, 0.8 ], [ 0.5, 0.25, 0.68 ], [ 0.4, 0.2, 0.46 ], [ 0.22, 0.12, 0.1 ], [ 0.1, 0.06, 0.04 ] ], through: [ 1.05, 0.9, 1.1 ], share: 0.5, gloss: 0.46, shine: 0.35, pale: 1.05,
			paint: { veins: 'pinnate', outline: HOOD_OUTLINE, aspect: 0.85, pairs: 7, climb: 0.9, swing: 0.6, net: 19, threads: 0.6, midrib: 0.045, quilt: 0.45, spots: 2, tiles: 2, size: 1024 }, relief: 0.0014, mottle: 0.16, vein: [ 0.42, 0.16, 0.6 ],
		},
		flat: { ...LEAFLET_SHEET, ages: [ [ 0.24, 0.32, 0.08 ], [ 0.15, 0.23, 0.055 ], [ 0.08, 0.14, 0.04 ], [ 0.2, 0.15, 0.06 ], [ 0.24, 0.13, 0.06 ], [ 0.12, 0.076, 0.045 ] ] },
	},
};

// ---- the spire (Echium pininana, its cymes drawn out): 3 to 4 m, over a rosette of narrow grey leaves a broad cone of whorls one over the next, in each a skirt of long limp streamers, yellow-green in the light and violet at their ends, over a ring of pale cups that nod with threads out of their mouths
const BRACTLET: Blade = { kind: 'blade', surface: 'pale-bract', length: 0.15, width: 0.026, outline: { widest: 0.4, base: 0.5, tip: 0.9, foot: 0.6 }, rows: 14, columns: 6, bend: { arc: 0.6, weight: 0.4, limp: 0.6, wander: 0.08, twist: 0.4 }, fold: 0.3, cup: 0.3, wave: { count: 1.8, height: 0.08 }, ages: { tip: 0.1 }, tiles: 2, vary: 0.26 };
const STREAMER_OUTLINE = { widest: 0.78, base: 0.32, tip: 0.34, foot: 0.5 };
const STREAMER: Blade = { kind: 'blade', surface: 'streamer', length: 0.43, width: 0.017, outline: STREAMER_OUTLINE, rows: 30, columns: 6, bend: { arc: 0.1, weight: 0.9, limp: - 0.45, wander: 0.16, waves: 1.6, twist: 0.7 }, fold: 0.5, cup: 0.9, wave: { count: 2, height: 0.12 }, ages: { tip: - 0.55, from: 0.48 }, tiles: 2, vary: 0.32 };
const SPIRE_BUD: Turned = { kind: 'turned', surface: 'bell', length: 0.011, radius: 0.0026, section: [ [ 0, 0.36 ], [ 0.3, 0.74 ], [ 0.62, 1 ], [ 0.88, 0.7 ], [ 1, 0 ] ], rows: 2, sides: 6, vary: 0.3 };
const FRINGE: Shoot = stalk( { length: 0.125, radius: [ 0.0012, 0.0008 ], surface: 'fringe', sides: 4, steps: 12, bend: { arc: - 0.9, weight: - 0.3, limp: 0.8, wander: 0.2, waves: 1.5 }, terminal: SPIRE_BUD, aged: - 0.3, vary: 0.4 } );
/** a cup that hangs open, its rim cut into five and turned out */
const PALE_CUP: Shoot = stalk( {
	length: 0.05, radius: [ 0.0024, 0.0028 ], surface: 'leafy', sides: 6, steps: 7, bend: { arc: 0.3, weight: 1.8, limp: 0.3 }, vary: 0.3,
	terminal: {
		kind: 'turned', surface: 'cup', length: 0.095, radius: 0.026, section: [ [ 0, 0.16 ], [ 0.07, 0.46 ], [ 0.3, 0.72 ], [ 0.66, 0.88 ], [ 0.92, 1.08 ], [ 1, 1.42 ], [ 0.985, 1.36 ], [ 0.88, 0.98 ], [ 0.6, 0.76 ], [ 0.24, 0.5 ], [ 0.14, 0 ] ], rows: 3, sides: 20,
		bend: { arc: 0.25 }, lobes: { count: 5, depth: 0.16 }, furrows: [ { count: 5, depth: 0.09, from: 0.5, to: 5.6 } ], wave: { count: 5, height: 0.12 }, ages: { end: - 0.2 }, vary: 0.22,
		bears: [ { member: FRINGE, count: 6, from: 9.3, to: 9.95, angle: [ 0, 0 ], size: [ 0.8, 1.15 ], age: [ 0.2, 0.4 ], vary: 0.4 } ],
	},
} );
const GREY_LEAF: Blade = { kind: 'blade', surface: 'grey', length: 0.62, width: 0.075, outline: { widest: 0.34, base: 0.4, tip: 0.95, foot: 0.5 }, rows: 30, columns: 10, bend: { arc: 0.6, weight: 0.8, limp: 0.6, wander: 0.05, twist: 0.35 }, fold: 0.32, cup: - 0.2, wave: { count: 3, height: 0.08 }, ages: { tip: 0.3, from: 0.8 }, vary: 0.24 };
/** the whorls, from the foot to the tip: closer and smaller the higher, the topmost still in bud */
const WHORLS: Ring[] = Array.from( { length: 13 }, ( _, k ) => {

	const u = k / 12, up = - ( 0.5 + 2.98 * ( 1.3 * u - 0.3 * u * u ) ), size = 1.45 - 0.92 * u ** 2.4, cups = Math.round( 18 - 7 * u ), skirt = Math.round( 46 - 16 * u );
	return [
		{ kind: 'ring', count: [ 9, 13 ], member: BRACTLET, rise: [ 0.9, 0.15 ], radius: [ 0.012, 0.022 ], drop: [ up - 0.06, up - 0.03 ], size: [ size, size * 0.8 ], age: [ 0.3, 0.56 ], vary: 0.32 },
		{ kind: 'ring', count: [ skirt, skirt + 10 ], member: STREAMER, rise: [ 0.62, - 0.32 ], radius: [ 0.014, 0.03 ], drop: [ up - 0.02, up + 0.03 ], size: [ size * 0.85, size * 1.05 ], age: [ 0.42, 0.62 ], weight: [ 0.7, 1.2 ], lightness: [ 1.1, 0.9 ], vary: 0.32 },
		{ kind: 'ring', count: [ cups, cups + 5 ], member: PALE_CUP, rise: [ 0.7, - 0.2 ], radius: [ 0.012, 0.024 ], drop: [ up - 0.05, up + 0.03 ], size: [ size * 0.8, size * 1.08 ], age: [ 0.1, 0.46 ], vary: 0.34 },
	] satisfies Ring[];

} ).flat();
/** what is still to open at the top */
const SPIRE_TOP: Turned = { kind: 'turned', surface: 'cup', length: 0.17, radius: 0.042, section: [ [ 0, 0.3 ], [ 0.16, 0.86 ], [ 0.4, 1 ], [ 0.7, 0.76 ], [ 0.92, 0.36 ], [ 1, 0 ] ], rows: 5, sides: 40, furrows: [ { count: 9, depth: 0.12, from: 0.2, to: 4.8 } ], lumps: { across: 3, height: 0.08 }, tiles: [ 3, 1 ], vary: 0.2 };
export const FLOWER_SPIRE: PlantNumbers = {
	name: 'flower-spire', habit: 'clump', crowns: [ 1, 1 ], spread: 0, vary: 0.1,
	rings: [
		{ kind: 'ring', count: [ 1, 1 ], member: stalk( { length: 3.5, radius: [ 0.032, 0.009 ], surface: 'leafy', tile: 0.12, sides: 14, steps: 40, bend: {}, terminal: SPIRE_TOP } ), rise: [ 1.5708, 1.5708 ], radius: [ 0, 0 ], size: [ 1, 1 ], age: [ 0.34, 0.4 ], vary: 0 },
		...WHORLS,
		{ kind: 'ring', count: [ 38, 54 ], member: GREY_LEAF, rise: [ 1.1, 0 ], radius: [ 0.03, 0.06 ], drop: [ - 0.3, 0 ], size: [ 0.55, 1.1 ], age: [ 0.3, 0.6 ], lightness: [ 1.08, 0.92 ], vary: 0.24 },
		{ kind: 'ring', count: [ 14, 22 ], member: { ...GREY_LEAF, width: 0.045, fold: 0.8, crumple: { height: 0.24, size: 1 }, bend: { arc: 0.6, weight: 2, wander: 0.1, twist: 0.9 } }, rise: [ 0, - 0.7 ], radius: [ 0.05, 0.06 ], drop: [ - 0.08, 0 ], size: [ 0.6, 1 ], age: [ 0.84, 1 ], vary: 0.4 },
	],
	surfaces: {
		bell: { ...WALL_FLOWER.surfaces.floret as Sheet, ages: [ [ 0.62, 0.3, 0.68 ], [ 0.36, 0.22, 0.76 ], [ 0.2, 0.17, 0.7 ], [ 0.24, 0.2, 0.52 ], [ 0.3, 0.24, 0.26 ], [ 0.17, 0.12, 0.09 ] ], through: [ 1.05, 0.95, 1.15 ] },
		fringe: { ...STALK, ages: [ [ 0.3, 0.17, 0.62 ], [ 0.27, 0.17, 0.52 ], [ 0.36, 0.34, 0.42 ], [ 0.3, 0.34, 0.12 ], [ 0.2, 0.15, 0.06 ], [ 0.1, 0.07, 0.04 ] ], gloss: 0.45, shine: 0.4, mottle: 0.06, flesh: { share: 0.6, deep: 0.003 } },
		cup: { ...HERB, ages: [ [ 0.5, 0.56, 0.24 ], [ 0.4, 0.5, 0.17 ], [ 0.27, 0.4, 0.105 ], [ 0.2, 0.25, 0.075 ], [ 0.22, 0.15, 0.06 ], [ 0.12, 0.08, 0.045 ] ], through: [ 1.15, 1.2, 0.7 ], share: 0.52, gloss: 0.5, shine: 0.3, paint: { veins: 'parallel', outline: { widest: 0.5, base: 0.2, tip: 0.2, foot: 1, end: 1 }, aspect: 1, pairs: 15, midrib: 0.01, spots: 2, size: 256 }, relief: 0.0003, vein: [ 0.85, 0.9, 0.7 ] },
		streamer: { ...HERB, ages: [ [ 0.24, 0.13, 0.56 ], [ 0.33, 0.27, 0.5 ], [ 0.3, 0.42, 0.1 ], [ 0.17, 0.29, 0.055 ], [ 0.22, 0.19, 0.06 ], [ 0.12, 0.08, 0.045 ] ], through: [ 1.15, 1.25, 0.6 ], share: 0.5, gloss: 0.42, shine: 0.35, paint: { veins: 'parallel', outline: STREAMER_OUTLINE, aspect: 25, pairs: 5, midrib: 0.1, spots: 1, tiles: 2, size: 256 }, relief: 0.0004, mottle: 0.12, vein: [ 0.8, 0.85, 0.7 ] },
		'pale-bract': { ...HERB, ages: [ [ 0.3, 0.42, 0.12 ], [ 0.17, 0.3, 0.075 ], [ 0.085, 0.18, 0.045 ], [ 0.16, 0.17, 0.05 ], [ 0.24, 0.15, 0.06 ], [ 0.12, 0.08, 0.045 ] ], share: 0.5, gloss: 0.5, paint: { veins: 'pinnate', outline: { widest: 0.4, base: 0.5, tip: 0.9, foot: 0.6 }, aspect: 5.4, pairs: 8, climb: 1.6, swing: 0.4, net: 20, midrib: 0.05, quilt: 0.4, spots: 2, tiles: 2, size: 256 }, relief: 0.0004 },
		grey: { ...LEAFLET_SHEET, ages: [ [ 0.3, 0.37, 0.16 ], [ 0.2, 0.28, 0.115 ], [ 0.12, 0.19, 0.08 ], [ 0.22, 0.19, 0.08 ], [ 0.24, 0.16, 0.08 ], [ 0.13, 0.085, 0.05 ] ], share: 0.4, gloss: 0.62, shine: 0.2, pale: 1.25, paint: { ...LEAFLET_SHEET.paint, veins: 'pinnate', outline: { widest: 0.34, base: 0.4, tip: 0.95, foot: 0.5 }, aspect: 8.6, pairs: 13, climb: 1.4, swing: 0.6, net: 40, midrib: 0.1, quilt: 0.5, size: 1024 }, relief: 0.0006 },
		leafy: { ...STALK, ages: [ [ 0.3, 0.38, 0.16 ], [ 0.23, 0.31, 0.12 ], [ 0.17, 0.23, 0.09 ], [ 0.17, 0.16, 0.08 ], [ 0.14, 0.1, 0.06 ], [ 0.08, 0.055, 0.038 ] ], gloss: 0.6, shine: 0.25 },
	},
};

// ---- the violet umbels (Hydrangea): 60 cm to 1 m, leafy stems from one foot, each under a dome of blue-violet flowers
const UMBEL: Shoot = { kind: 'shoot', length: 0.135, radius: [ 0.0048, 0.003 ], surface: 'floret-stalk', sides: 7, steps: 6, bend: { wander: 0.06 }, bare: 0.3, rank: 'spiral', count: 19, crowd: 1.05, outline: { widest: 0.2, base: 0.3, tip: 0.45, foot: 1, end: 0.68 }, angle: [ 1.2, 0.2 ], member: { ...HEAD, length: 0.092 }, terminal: true, vary: 0.17 };
const TOOTHED_OUTLINE = { widest: 0.44, base: 0.55, tip: 0.95, foot: 0.1 };
const UMBEL_LEAF: Blade = {
	kind: 'blade', surface: 'herb', length: 0.17, width: 0.105, outline: TOOTHED_OUTLINE, rows: 48, columns: 14, bend: { arc: 0.6, weight: 0.8, limp: 0.4, wander: 0.05, twist: 0.2 }, fold: 0.26, cup: - 0.35, wave: { count: 1.8, height: 0.06 }, pucker: { count: 7, height: 0.055, climb: 0.85 }, margin: { kind: 'teeth', count: 20, depth: 0.09, uneven: 0.5 }, torn: { count: 0.15, depth: 0.5 },
	stalk: { length: 0.03, radius: 0.0019, surface: 'stalk' }, rib: { radius: 0.0015, surface: 'stalk' }, tiles: 1, vary: 0.22,
};
const UMBEL_STEM: Shoot = {
	kind: 'shoot', length: 0.78, radius: [ 0.0078, 0.0045 ], surface: 'stalk', sides: 9, steps: 24, bend: { arc: 0.3, weight: 0.1, wander: 0.07, waves: 1.3 }, bare: 0.28, rank: 'crossed', count: 5, crowd: 1.1, outline: { widest: 0.5, base: 0.4, tip: 0.4, foot: 0.7, end: 0.7 }, angle: [ 1.25, 0.95 ], light: 0.4, member: UMBEL_LEAF, terminal: UMBEL, vary: 0.2, missing: 0.05, woody: 0.5,
};
export const VIOLET_UMBEL: PlantNumbers = {
	name: 'violet-umbel', habit: 'clump', crowns: [ 1, 1 ], spread: 0, vary: 0.1,
	rings: [
		{ kind: 'ring', count: [ 10, 15 ], member: UMBEL_STEM, rise: [ 1.54, 0.8 ], open: 0.75, radius: [ 0.02, 0.14 ], size: [ 0.72, 1.1 ], age: [ 0.14, 0.44 ], lightness: [ 1.06, 0.95 ], warmth: [ - 0.3, 0.3 ], vary: 0.24 },
		{ kind: 'ring', count: [ 5, 9 ], member: { ...UMBEL_STEM, length: 0.5, terminal: UMBEL_LEAF }, rise: [ 1.3, 0.4 ], radius: [ 0.02, 0.14 ], size: [ 0.6, 1.1 ], age: [ 0.24, 0.5 ], vary: 0.3 },
	],
	surfaces: {
		floret: { ...WALL_FLOWER.surfaces.floret as Sheet, ages: [ [ 0.6, 0.62, 0.86 ], [ 0.42, 0.4, 0.84 ], [ 0.27, 0.23, 0.74 ], [ 0.3, 0.22, 0.6 ], [ 0.34, 0.28, 0.34 ], [ 0.2, 0.15, 0.1 ] ] }, 'floret-stalk': { ...WALL_FLOWER.surfaces[ 'floret-stalk' ] as Rind, ages: [ [ 0.32, 0.38, 0.3 ], [ 0.27, 0.3, 0.28 ], [ 0.22, 0.22, 0.2 ], [ 0.18, 0.13, 0.1 ], [ 0.12, 0.08, 0.06 ], [ 0.06, 0.045, 0.034 ] ] },
		herb: { ...HERB, ages: [ [ 0.24, 0.35, 0.07 ], [ 0.125, 0.225, 0.045 ], [ 0.052, 0.125, 0.032 ], [ 0.18, 0.165, 0.045 ], [ 0.25, 0.15, 0.06 ], [ 0.13, 0.08, 0.045 ] ], paint: { veins: 'pinnate', outline: TOOTHED_OUTLINE, aspect: 1.62, pairs: 7, climb: 0.85, swing: 0.8, net: 24, midrib: 0.045, quilt: 0.9, spots: 4, holes: 0.14, tiles: 1, size: 1024 }, relief: 0.0012 },
		stalk: { ...STALK, ages: [ [ 0.2, 0.28, 0.08 ], [ 0.17, 0.22, 0.08 ], [ 0.16, 0.16, 0.075 ], [ 0.15, 0.11, 0.065 ], [ 0.11, 0.075, 0.05 ], [ 0.06, 0.042, 0.032 ] ] },
	},
};

// ---- the great sundew (Drosera spatulata, enlarged): a rosette of 0.8 to 1.1 m that lies on the ground, some two dozen spoons of 30 to 45 cm; on each a hundred and seventy red tentacles, short in the middle and long at the margin, and on every tip a clear drop of glue; out of the middle two or three bare stalks whose row of buds is still rolled up at its end
const SPOON_OUTLINE = { widest: 0.62, base: 0.8, tip: 0.5, foot: 0.17 };
const GLAND: Turned = { kind: 'turned', surface: 'gland', length: 0.0046, radius: 0.00165, section: [ [ 0, 0.3 ], [ 0.25, 0.85 ], [ 0.6, 1 ], [ 0.88, 0.62 ], [ 1, 0 ] ], rows: 2, sides: 8, vary: 0.16 };
const DEW: Turned = { kind: 'turned', surface: 'dew', length: 0.0092, radius: 0.0041, section: [ [ 0, 0 ], [ 0.05, 0.42 ], [ 0.2, 0.8 ], [ 0.46, 1 ], [ 0.74, 0.84 ], [ 0.93, 0.47 ], [ 1, 0 ] ], rows: 3, sides: 14, vary: 0.3 };
/** a tentacle so long: its red gland stands in the middle of its drop */
const tentacle = ( length: number, arc: number ): Shoot => stalk( {
	length, radius: [ 0.0013, 0.0007 ], surface: 'tentacle', sides: 6, steps: 10, bend: { arc, limp: 0.6, wander: 0.13 }, vary: 0.2,
	terminal: { kind: 'cluster', rings: [
		{ kind: 'ring', count: [ 1, 1 ], member: GLAND, rise: [ 1.5708, 1.5708 ], radius: [ 0, 0 ], drop: [ 0.0005, 0.0005 ], size: [ 1, 1 ], age: [ 0.4, 0.4 ], vary: 0.1 },
		{ kind: 'ring', count: [ 1, 1 ], member: DEW, rise: [ 1.5708, 1.5708 ], radius: [ 0, 0 ], drop: [ 0.0026, 0.0026 ], size: [ 1, 1 ], age: [ 0, 0 ], vary: 0.1 },
	] },
} );
const SPOON: Blade = {
	kind: 'blade', surface: 'spoon', length: 0.21, width: 0.118, outline: SPOON_OUTLINE, rows: 44, columns: 18, bend: { arc: - 0.26, weight: 0.1, wander: 0.05, twist: 0.14 }, fold: 0.05, cup: 0.32, wave: { count: 1.4, height: 0.03 }, pucker: { count: 5, height: 0.02, climb: 1.4 }, thick: 0.0068,
	ages: { edge: 0.16, tip: 0.1, foot: 0.2, keen: 2.4 }, stalk: { length: 0.12, radius: 0.0062, surface: 'petiole' }, tiles: 2, vary: 0.17,
	bears: [
		{ member: tentacle( 0.013, - 0.3 ), count: 74, from: 0.3, to: 0.97, lean: [ 0.05, 0.4 ], size: [ 0.85, 1.05 ], vary: 0.26 },
		{ member: tentacle( 0.024, - 0.5 ), count: 38, from: 0.22, to: 0.985, lean: [ 0.7, 0.8 ], size: [ 1, 1 ], rim: 1, vary: 0.24 },
		{ member: tentacle( 0.038, - 0.75 ), count: 54, from: 0.16, to: 0.995, lean: [ 1.15, 1.35 ], size: [ 0.8, 1.12 ], rim: 1, vary: 0.22 },
	],
};
const SUNDEW_BUD: Shoot = stalk( {
	length: 0.012, radius: [ 0.0015, 0.0013 ], surface: 'scape', sides: 6, steps: 5, bend: { arc: 0.4 }, vary: 0.24,
	terminal: { kind: 'turned', surface: 'scape', length: 0.0165, radius: 0.0056, section: [ [ 0, 0.4 ], [ 0.16, 0.84 ], [ 0.45, 1 ], [ 0.76, 0.72 ], [ 1, 0 ] ], rows: 3, sides: 15, furrows: [ { count: 5, depth: 0.12, from: 0.3, to: 3.8 } ], ages: { end: 0.24 }, vary: 0.2 },
} );
/** the row of buds, along the back of the coil */
const CYME: Shoot = { kind: 'shoot', length: 0.26, radius: [ 0.0036, 0.0016 ], surface: 'scape', sides: 8, steps: 60, bend: { arc: 0.5, wander: 0.06, coil: { turns: 1.1, from: 0.42 } }, bare: 0.1, rank: 'alternate', count: 15, crowd: 1.1, outline: { widest: 0.3, base: 0.4, tip: 0.5, foot: 0.95, end: 0.4 }, angle: [ 1.1, 0.8 ], lift: - 1, member: SUNDEW_BUD, terminal: true, vary: 0.14, aged: - 0.2 };
const SMALL_PETAL: Blade = { kind: 'blade', surface: 'white', length: 0.0165, width: 0.0145, outline: { widest: 0.62, base: 0.6, tip: 0.36, foot: 0.2 }, rows: 12, columns: 8, bend: { arc: 0.5 }, cup: 0.3, wave: { count: 1.5, height: 0.07 }, vary: 0.14 };
const SUNDEW_FLOWER: Shoot = stalk( {
	length: 0.02, radius: [ 0.0015, 0.0018 ], surface: 'scape', sides: 6, steps: 5, bend: { arc: 0.5 }, vary: 0.24,
	terminal: { kind: 'cluster', rings: [
		{ kind: 'ring', count: [ 5, 5 ], even: true, member: SMALL_PETAL, rise: [ 0.5, 0.5 ], radius: [ 0.0018, 0.0018 ], size: [ 1, 1 ], age: [ 0.1, 0.2 ], vary: 0.14 },
		{ kind: 'ring', count: [ 6, 6 ], even: true, member: stalk( { length: 0.0065, radius: [ 0.0004, 0.0009 ], surface: 'white', sides: 5, steps: 3, bend: {}, vary: 0.2 } ), rise: [ 1.1, 1.1 ], radius: [ 0.0008, 0.0008 ], size: [ 1, 1 ], age: [ 0.6, 0.7 ], vary: 0.2 },
	] },
} );
const SCAPE: Shoot = stalk( {
	length: 0.44, radius: [ 0.0056, 0.0036 ], surface: 'scape', sides: 9, steps: 26, bend: { arc: 0.12, wander: 0.05, waves: 1.3 }, vary: 0.2,
	terminal: { kind: 'cluster', rings: [
		{ kind: 'ring', count: [ 1, 1 ], member: CYME, rise: [ 1.45, 1.45 ], radius: [ 0, 0 ], size: [ 1, 1 ], age: [ 0.4, 0.5 ], vary: 0.1 },
		{ kind: 'ring', count: [ 1, 3 ], member: SUNDEW_FLOWER, rise: [ 0.7, 0.4 ], radius: [ 0.0024, 0.003 ], drop: [ - 0.02, 0.03 ], size: [ 1, 1 ], age: [ 0.3, 0.5 ], vary: 0.3 },
	] },
} );
export const GREAT_SUNDEW: PlantNumbers = {
	name: 'great-sundew', habit: 'clump', crowns: [ 1, 1 ], spread: 0, vary: 0.1,
	rings: [
		{ kind: 'ring', count: [ 27, 33 ], member: SPOON, rise: [ 1.15, 0.17 ], open: 0.42, radius: [ 0.006, 0.045 ], drop: [ - 0.035, - 0.014 ], size: [ 0.45, 1.2 ], age: [ 0.04, 0.42 ], lightness: [ 1.08, 0.94 ], vary: 0.14 },
		{ kind: 'ring', count: [ 6, 10 ], member: { ...SPOON, bears: undefined, thick: undefined, fold: 0.4, cup: 0.9, bend: { arc: 0.3, weight: 0.6, twist: 0.7 }, crumple: { height: 0.3, size: 0.8 } }, rise: [ 0.02, - 0.1 ], radius: [ 0.03, 0.05 ], size: [ 0.8, 1.1 ], age: [ 0.84, 1 ], vary: 0.3 },
		{ kind: 'ring', count: [ 2, 3 ], member: SCAPE, rise: [ 1.5, 1.3 ], radius: [ 0.004, 0.012 ], size: [ 1.08, 0.72 ], age: [ 0.4, 0.5 ], vary: 0.24 },
	],
	surfaces: {
		spoon: {
			...HERB, ages: [ [ 0.15, 0.25, 0.035 ], [ 0.165, 0.205, 0.03 ], [ 0.25, 0.085, 0.024 ], [ 0.2, 0.027, 0.018 ], [ 0.085, 0.04, 0.026 ], [ 0.045, 0.028, 0.02 ] ], through: [ 1.6, 1.2, 0.5 ], share: 0.4, gloss: 0.3, shine: 0.5, pale: 1.15,
			paint: { veins: 'pinnate', outline: SPOON_OUTLINE, aspect: 1.78, pairs: 5, climb: 1.5, swing: 0.8, net: 15, threads: 0.3, midrib: 0.05, quilt: 0.6, spots: 5, tiles: 2, size: 512 }, relief: 0.0008, mottle: 0.2, vein: [ 1.1, 0.75, 0.8 ],
		},
		petiole: { ...STALK, ages: [ [ 0.3, 0.2, 0.05 ], [ 0.3, 0.12, 0.04 ], [ 0.27, 0.06, 0.03 ], [ 0.2, 0.04, 0.025 ], [ 0.1, 0.045, 0.03 ], [ 0.05, 0.03, 0.022 ] ], gloss: 0.35, shine: 0.5 },
		tentacle: { ...STALK, ages: [ [ 0.46, 0.16, 0.05 ], [ 0.5, 0.055, 0.03 ], [ 0.46, 0.022, 0.022 ], [ 0.34, 0.014, 0.016 ], [ 0.16, 0.03, 0.02 ], [ 0.07, 0.03, 0.02 ] ], gloss: 0.3, shine: 0.5, mottle: 0.05, flesh: { share: 0.8, deep: 0.002, tint: [ 1, 0.25, 0.2 ] } },
		gland: { ...STALK, ages: [ [ 0.5, 0.02, 0.03 ], [ 0.46, 0.014, 0.026 ], [ 0.38, 0.01, 0.02 ], [ 0.28, 0.01, 0.016 ], [ 0.14, 0.014, 0.014 ], [ 0.06, 0.02, 0.014 ] ], gloss: 0.2, shine: 0.6, mottle: 0.05 },
		dew: { ...STALK, ages: [ [ 0.97, 0.95, 0.93 ], [ 0.97, 0.95, 0.93 ], [ 0.97, 0.95, 0.93 ], [ 0.97, 0.95, 0.93 ], [ 0.97, 0.95, 0.93 ], [ 0.97, 0.95, 0.93 ] ], gloss: 0.01, relief: 0, mottle: 0, drop: 1.37 },
		scape: { ...STALK, ages: [ [ 0.3, 0.32, 0.09 ], [ 0.27, 0.25, 0.075 ], [ 0.26, 0.15, 0.06 ], [ 0.25, 0.09, 0.045 ], [ 0.14, 0.06, 0.036 ], [ 0.07, 0.04, 0.03 ] ], gloss: 0.4, shine: 0.45 },
		white: { ...WALL_FLOWER.surfaces.floret as Sheet, ages: [ [ 0.6, 0.6, 0.55 ], [ 0.58, 0.57, 0.5 ], [ 0.55, 0.48, 0.3 ], [ 0.5, 0.36, 0.08 ], [ 0.3, 0.2, 0.07 ], [ 0.14, 0.09, 0.05 ] ], through: [ 1.02, 1.02, 1 ] },
	},
};

// ---- the tendril flower (Tacca chantrieri, its whiskers grown thick): 60 cm to 1 m, broad dark leaves, and over them on bare scapes a knot of cup flowers between two dark bracts, from which orange tendrils fall and wind up at their ends
const TENDRIL: Shoot = stalk( { length: 0.62, radius: [ 0.0088, 0.0016 ], surface: 'tendril', sides: 9, steps: 90, groove: 0.25, bend: { arc: 0.7, weight: 1.35, limp: - 0.1, wander: 0.1, waves: 1.7, twist: 0.7, coil: { turns: 1.7, from: 0.62 } }, vary: 0.24, woody: 0.62, aged: - 0.3 } );
const WHISKER: Shoot = stalk( { length: 0.52, radius: [ 0.0017, 0.0007 ], surface: 'tendril', sides: 5, steps: 46, bend: { arc: 0.6, weight: 2.4, limp: - 0.3, wander: 0.12, waves: 2.2, coil: { turns: 0.8, from: 0.85 } }, vary: 0.3, woody: 0.3 } );
const CUP_PETAL: Blade = { kind: 'blade', surface: 'bract', length: 0.019, width: 0.0135, outline: { widest: 0.4, base: 0.4, tip: 0.6, foot: 0.7 }, rows: 6, columns: 4, bend: { arc: 1.2 }, fold: 0.1, cup: - 0.3, vary: 0.14 };
const CUP: Shoot = stalk( { length: 0.075, radius: [ 0.0026, 0.0032 ], surface: 'tendril', sides: 6, steps: 10, bend: { arc: 0.5, weight: 1.6, limp: 0.4 }, vary: 0.2, terminal: { kind: 'turned', surface: 'bract', inside: 'tendril', rim: 3, length: 0.026, radius: 0.0135, section: [ [ 0, 0.25 ], [ 0.12, 0.7 ], [ 0.6, 1 ], [ 1, 0.86 ], [ 0.94, 0.72 ], [ 0.4, 0.6 ], [ 0.34, 0 ] ], rows: 4, sides: 20, furrows: [ { count: 6, depth: 0.12, from: 0.2, to: 2.9 } ], vary: 0.12, bears: [ { member: CUP_PETAL, count: 6, from: 2.7, to: 2.95, angle: [ 0.9, 0.9 ], vary: 0.1 } ] } } );
const BRACT_OUTLINE = { widest: 0.42, base: 0.5, tip: 0.9, foot: 0.16 };
const BRACT: Blade = { kind: 'blade', surface: 'bract', length: 0.24, width: 0.17, outline: BRACT_OUTLINE, rows: 40, columns: 18, bend: { arc: 0.35, wander: 0.05, twist: 0.2 }, fold: 0.2, cup: - 0.35, wave: { count: 1.8, height: 0.1 }, pucker: { count: 6, height: 0.03, climb: 1.4 }, ages: { edge: 0.1 }, tiles: 1, vary: 0.13 };
const TENDRIL_HEAD: Cluster = { kind: 'cluster', rings: [
	{ kind: 'ring', count: [ 2, 2 ], even: true, member: BRACT, rise: [ 0.95, 0.75 ], radius: [ 0.01, 0.01 ], size: [ 1, 1.1 ], age: [ 0.2, 0.4 ], vary: 0.14 },
	{ kind: 'ring', count: [ 2, 2 ], even: true, member: { ...BRACT, length: 0.15, width: 0.075 }, rise: [ - 0.2, - 0.4 ], radius: [ 0.01, 0.01 ], size: [ 1, 1.1 ], age: [ 0.3, 0.5 ], vary: 0.14 },
	{ kind: 'ring', count: [ 12, 17 ], member: CUP, rise: [ 1.2, - 0.1 ], radius: [ 0.004, 0.014 ], size: [ 0.75, 1.15 ], age: [ 0.2, 0.6 ], vary: 0.3 },
	{ kind: 'ring', count: [ 9, 13 ], member: TENDRIL, rise: [ 1, - 0.1 ], radius: [ 0.004, 0.012 ], size: [ 0.55, 1.1 ], age: [ 0.1, 0.45 ], vary: 0.3 },
	{ kind: 'ring', count: [ 14, 20 ], member: WHISKER, rise: [ 1, - 0.2 ], radius: [ 0.004, 0.012 ], size: [ 0.6, 1.15 ], age: [ 0.1, 0.5 ], vary: 0.35 },
] };
const TACCA_OUTLINE = { widest: 0.42, base: 0.55, tip: 0.95, foot: 0.06 };
const TACCA_LEAF: Blade = {
	kind: 'blade', surface: 'broad', length: 0.5, width: 0.2, outline: TACCA_OUTLINE, rows: 60, columns: 18, bend: { arc: 0.7, weight: 0.6, limp: 0.6, wander: 0.05, twist: 0.25 }, fold: 0.26, cup: - 0.35, wave: { count: 2.4, height: 0.07 }, pucker: { count: 11, height: 0.055, climb: 0.9 }, ages: { tip: 0.3, edge: 0.05, from: 0.8 }, torn: { count: 0.4, depth: 0.5 }, stalk: { length: 0.24, radius: 0.0062, surface: 'stalk' }, rib: { radius: 0.0044, surface: 'stalk' }, tiles: 1, vary: 0.2,
};
const TACCA_LEAVES: Ring = { kind: 'ring', count: [ 8, 12 ], member: TACCA_LEAF, rise: [ 1.45, 0.5 ], open: 0.85, radius: [ 0.01, 0.045 ], size: [ 0.55, 1.1 ], age: [ 0.16, 0.58 ], weight: [ 0.5, 1.5 ], lightness: [ 1.1, 0.92 ], vary: 0.24 };
export const TENDRIL_FLOWER: PlantNumbers = {
	name: 'tendril-flower', habit: 'clump', crowns: [ 1, 1 ], spread: 0, vary: 0.1,
	rings: [
		TACCA_LEAVES,
		{ ...TACCA_LEAVES, count: [ 2, 3 ], member: { ...TACCA_LEAF, width: 0.13, fold: 0.6, cup: 0.9, crumple: { height: 0.24, size: 0.7 } }, rise: [ 0.2, 0 ], radius: [ 0.04, 0.05 ], size: [ 0.7, 0.95 ], age: [ 0.84, 1 ], weight: [ 1.6, 2.2 ], vary: 0.4 },
		{ kind: 'ring', count: [ 2, 4 ], member: stalk( { length: 0.74, radius: [ 0.0105, 0.0072 ], surface: 'scape', sides: 12, steps: 26, groove: 0.2, bend: { arc: 0.3, limp: 1, wander: 0.05 }, terminal: TENDRIL_HEAD, vary: 0.14, woody: 0.3 } ), rise: [ 1.52, 1.12 ], radius: [ 0.008, 0.03 ], size: [ 1.08, 0.78 ], age: [ 0.24, 0.4 ], vary: 0.2 },
	],
	surfaces: {
		tendril: { ...STALK, ages: [ [ 0.4, 0.19, 0.065 ], [ 0.3, 0.115, 0.04 ], [ 0.19, 0.066, 0.028 ], [ 0.12, 0.05, 0.024 ], [ 0.075, 0.042, 0.02 ], [ 0.045, 0.028, 0.016 ] ], gloss: 0.74, shine: 0.16, paint: { fibres: 18, long: 5, rough: 0.45, cracks: 0.35, pits: 0.6, size: 512 }, relief: 0.0006, mottle: 0.34, flesh: { share: 0.45, deep: 0.004 } },
		bract: {
			...HERB, ages: [ [ 0.075, 0.095, 0.036 ], [ 0.052, 0.046, 0.028 ], [ 0.038, 0.022, 0.022 ], [ 0.042, 0.022, 0.02 ], [ 0.05, 0.03, 0.022 ], [ 0.036, 0.025, 0.018 ] ], through: [ 1.7, 1, 0.7 ], share: 0.16, gloss: 0.62, shine: 0.2, pale: 1.2,
			paint: { veins: 'pinnate', outline: BRACT_OUTLINE, aspect: 1.4, pairs: 7, climb: 1.5, swing: 0.6, net: 18, midrib: 0.03, quilt: 0.5, spots: 2, tiles: 1, size: 1024 }, relief: 0.0009, mottle: 0.2, vein: [ 0.7, 0.55, 0.6 ],
		},
		broad: {
			...HERB, ages: [ [ 0.17, 0.27, 0.055 ], [ 0.08, 0.165, 0.036 ], [ 0.034, 0.09, 0.026 ], [ 0.16, 0.14, 0.04 ], [ 0.23, 0.14, 0.055 ], [ 0.12, 0.076, 0.042 ] ], gloss: 0.3, shine: 0.6, pale: 1.4,
			paint: { veins: 'pinnate', outline: TACCA_OUTLINE, aspect: 2.5, pairs: 11, climb: 0.9, swing: 0.9, net: 28, midrib: 0.05, quilt: 0.8, spots: 4, holes: 0.15, tiles: 1, size: 2048 }, relief: 0.002, mottle: 0.18, vein: [ 1.5, 1.3, 1.3 ],
		},
		stalk: { ...STALK, ages: [ [ 0.16, 0.24, 0.07 ], [ 0.12, 0.18, 0.06 ], [ 0.09, 0.13, 0.05 ], [ 0.13, 0.1, 0.05 ], [ 0.11, 0.07, 0.045 ], [ 0.06, 0.042, 0.03 ] ] },
		scape: { ...STALK, ages: [ [ 0.17, 0.2, 0.07 ], [ 0.15, 0.13, 0.06 ], [ 0.13, 0.09, 0.05 ], [ 0.11, 0.065, 0.042 ], [ 0.085, 0.05, 0.036 ], [ 0.05, 0.034, 0.026 ] ], gloss: 0.4, shine: 0.45 },
	},
};

// ---- the ball flower (Allium giganteum, enlarged): scapes of 50 cm to 1.2 m, each under a ball of 22 to 30 cm packed with a thousand mauve stars, dry papers and threads under it, broad straps at the foot
const STAR: Shoot = {
	kind: 'shoot', length: 0.021, radius: [ 0.0006, 0.0009 ], surface: 'green', sides: 3, steps: 2, bend: { wander: 0.15 }, bare: 0.92, rank: 'spiral', count: 6, outline: EVEN, angle: [ 1.15, 1 ], vary: 0.2,
	member: { kind: 'blade', surface: 'star', length: 0.0125, width: 0.0048, outline: { widest: 0.4, base: 0.4, tip: 0.8, foot: 0.4 }, rows: 3, columns: 2, bend: { arc: 0.35 }, fold: 0.3, vary: 0.2 },
	terminal: { kind: 'turned', surface: 'green', length: 0.0042, radius: 0.0021, section: [ [ 0, 0.6 ], [ 0.5, 1 ], [ 1, 0 ] ], rows: 2, sides: 5 },
};
const PAPER: Blade = { kind: 'blade', surface: 'paper', length: 0.085, width: 0.032, outline: { widest: 0.35, base: 0.4, tip: 0.9, foot: 0.6 }, rows: 14, columns: 6, bend: { arc: 0.5, weight: 1.6, wander: 0.1, twist: 0.6 }, fold: 0.3, cup: 0.8, crumple: { height: 0.25, size: 0.8 }, vary: 0.4 };
const STAR_BALL: Turned = {
	kind: 'turned', surface: 'heart-wood', length: 0.205, radius: 0.105, section: BALL, rows: 4, sides: 26, lumps: { across: 1.5, height: 0.05 }, vary: 0.1,
	bears: [
		{ member: STAR, count: 2700, from: 0.6, to: 5.8, angle: [ 0, 0 ], size: [ 0.6, 0.7 ], age: [ 0.55, 0.2 ], vary: 0.45 },
		// (threads that ran over it and dried there)
		{ member: stalk( { length: 0.3, radius: [ 0.0012, 0.0006 ], surface: 'thread', sides: 3, steps: 34, bend: { arc: - 2.5, wander: 0.13, waves: 3 }, vary: 0.1 } ), count: 58, from: 0.5, to: 2.9, angle: [ 1.06, 1.1 ], size: [ 1, 0.72 ], age: [ 0.3, 0.8 ], vary: 0.24 },
		{ member: PAPER, count: 7, from: 0.35, to: 0.8, angle: [ - 0.6, 0.4 ], age: [ 0.7, 1 ], vary: 0.4 },
		{ member: stalk( { length: 0.16, radius: [ 0.0009, 0.0004 ], surface: 'thread', sides: 3, steps: 14, bend: { weight: 2.6, limp: - 0.3, wander: 0.25, waves: 2 }, vary: 0.7 } ), count: 130, from: 0.35, to: 1.7, angle: [ - 0.5, 0.1 ], size: [ 1.3, 1 ], age: [ 0.5, 1 ], vary: 0.6 },
	],
};
const BALL_OUTLINE = { widest: 0.4, base: 0.45, tip: 0.85, foot: 0.6 };
const BALL_LEAF: Blade = { kind: 'blade', surface: 'strap', length: 0.62, width: 0.1, outline: BALL_OUTLINE, rows: 40, columns: 12, bend: { arc: 0.6, weight: 1, limp: 0.5, wander: 0.05, waves: 1.2, twist: 0.35 }, fold: 0.4, cup: - 0.3, wave: { count: 2.2, height: 0.09 }, ages: { tip: 0.5, edge: 0.06, from: 0.72 }, torn: { count: 0.6, depth: 0.7 }, tiles: 4, vary: 0.22 };
export const PINK_BALL: PlantNumbers = {
	name: 'pink-ball', habit: 'clump', crowns: [ 1, 1 ], spread: 0, vary: 0.1,
	rings: [
		{ kind: 'ring', count: [ 3, 5 ], member: stalk( { length: 0.98, radius: [ 0.0135, 0.0095 ], surface: 'green', tile: 0.1, sides: 14, steps: 30, bend: { arc: 0.32, wander: 0.07, waves: 1.3 }, terminal: STAR_BALL, vary: 0.13, woody: 0.3 } ), rise: [ 1.54, 1.15 ], radius: [ 0.01, 0.07 ], size: [ 1.12, 0.55 ], age: [ 0.24, 0.4 ], vary: 0.2 },
		{ kind: 'ring', count: [ 13, 19 ], member: BALL_LEAF, rise: [ 1.35, 0.15 ], open: 0.9, radius: [ 0.015, 0.08 ], size: [ 0.55, 1.12 ], age: [ 0.24, 0.66 ], weight: [ 0.5, 1.5 ], lightness: [ 1.08, 0.92 ], vary: 0.26 },
		{ kind: 'ring', count: [ 3, 5 ], member: { ...BALL_LEAF, width: 0.055, fold: 0.7, cup: 1, crumple: { height: 0.2, size: 0.9 } }, rise: [ 0.1, - 0.1 ], radius: [ 0.07, 0.09 ], size: [ 0.7, 0.95 ], age: [ 0.86, 1 ], weight: [ 1.8, 2.2 ], vary: 0.4 },
	],
	surfaces: {
		'heart-wood': { ...STALK, ages: [ [ 0.2, 0.1, 0.17 ], [ 0.16, 0.075, 0.13 ], [ 0.12, 0.06, 0.1 ], [ 0.1, 0.055, 0.075 ], [ 0.08, 0.05, 0.05 ], [ 0.05, 0.035, 0.03 ] ], gloss: 0.8, shine: 0.1 },
		star: { ...WALL_FLOWER.surfaces.floret as Sheet, ages: [ [ 0.6, 0.41, 0.5 ], [ 0.49, 0.28, 0.375 ], [ 0.37, 0.18, 0.265 ], [ 0.29, 0.16, 0.2 ], [ 0.3, 0.2, 0.15 ], [ 0.18, 0.12, 0.08 ] ], through: [ 1.15, 0.85, 1.05 ], share: 0.42, vein: [ 0.7, 0.5, 0.7 ] },
		green: { ...STALK, ages: [ [ 0.26, 0.35, 0.12 ], [ 0.19, 0.28, 0.095 ], [ 0.13, 0.2, 0.075 ], [ 0.15, 0.15, 0.07 ], [ 0.13, 0.09, 0.055 ], [ 0.07, 0.048, 0.034 ] ], gloss: 0.4, shine: 0.45 },
		paper: { ...LEAFLET_SHEET, ages: [ [ 0.5, 0.42, 0.24 ], [ 0.46, 0.36, 0.2 ], [ 0.42, 0.31, 0.17 ], [ 0.36, 0.25, 0.135 ], [ 0.28, 0.18, 0.1 ], [ 0.17, 0.11, 0.065 ] ], through: [ 1.2, 1.05, 0.7 ], share: 0.55, gloss: 0.55, shine: 0.25, paint: { ...LEAFLET_SHEET.paint, outline: { widest: 0.35, base: 0.4, tip: 0.9, foot: 0.6 }, aspect: 2.6, pairs: 9, size: 256 } },
		thread: { ...STALK, ages: [ [ 0.36, 0.34, 0.16 ], [ 0.32, 0.28, 0.14 ], [ 0.28, 0.22, 0.115 ], [ 0.23, 0.165, 0.09 ], [ 0.17, 0.115, 0.066 ], [ 0.1, 0.068, 0.042 ] ], gloss: 0.7, shine: 0.2 },
		strap: { ...LEAFLET_SHEET, ages: [ [ 0.22, 0.32, 0.09 ], [ 0.125, 0.22, 0.066 ], [ 0.062, 0.13, 0.046 ], [ 0.2, 0.17, 0.055 ], [ 0.3, 0.2, 0.09 ], [ 0.18, 0.115, 0.07 ] ], gloss: 0.42, shine: 0.45, paint: { veins: 'parallel', outline: BALL_OUTLINE, aspect: 6.2, pairs: 17, midrib: 0.04, spots: 5, holes: 0.2, streaks: 0.2, tiles: 4, size: 1024 }, relief: 0.0009, mottle: 0.2, vein: [ 1.2, 1.15, 1.1 ] },
	},
};

// ---- the whip-headed tuft (Xanthorrhoea, Cyperus): 60 cm to 1.1 m, a short stump clad in old leaf feet, on it a fan of a hundred thin blades, orange at the foot, and round its middle violet bells on threads
const WHIP: Blade = { kind: 'blade', surface: 'whip', length: 0.56, width: 0.0066, outline: { widest: 0.2, base: 0.2, tip: 0.8, foot: 0.8 }, rows: 26, columns: 2, bend: { arc: - 1.5, weight: 0.12, limp: 0.35, wander: 0.05, waves: 1.3, twist: 0.4 }, fold: 0.45, ages: { tip: 0.24, from: 0.8, foot: 0.9 }, vary: 0.16 };
const HANGING_BELL: Turned = {
	kind: 'turned', surface: 'bell', length: 0.021, radius: 0.0074, section: [ [ 0, 0.16 ], [ 0.08, 0.55 ], [ 0.45, 0.72 ], [ 0.86, 0.86 ], [ 1, 1.1 ], [ 0.95, 0.9 ], [ 0.6, 0.62 ], [ 0.2, 0.3 ], [ 0.16, 0 ] ], rows: 3, sides: 18, lobes: { count: 5, depth: 0.2 }, furrows: [ { count: 5, depth: 0.08, from: 0.5, to: 3.9 } ], vary: 0.14,
};
const BELL_THREAD: Shoot = {
	kind: 'shoot', length: 0.7, radius: [ 0.0018, 0.0008 ], surface: 'wire', sides: 5, steps: 24, bend: { arc: 0.4, weight: 0.3, limp: 1.8, wander: 0.08, waves: 1.4 }, bare: 0.74, rank: 'spiral', count: 5, crowd: 1, outline: { widest: 0.4, base: 0.4, tip: 0.5, foot: 0.8, end: 0.6 }, angle: [ 1.4, 0.9 ], member: stalk( { length: 0.028, radius: [ 0.0006, 0.0006 ], surface: 'wire', sides: 3, steps: 6, bend: { weight: 2.6, limp: - 0.2 }, terminal: HANGING_BELL, vary: 0.25 } ), terminal: true, vary: 0.26,
};
const LEAF_FOOT: Blade = { kind: 'blade', surface: 'husk', length: 0.05, width: 0.013, outline: { widest: 0.25, base: 0.3, tip: 0.7, foot: 0.85 }, rows: 7, columns: 4, bend: { arc: 0.5, wander: 0.1 }, cup: 0.7, crumple: { height: 0.2, size: 1 }, vary: 0.4 };
export const WHIP_HEAD: PlantNumbers = {
	name: 'whip-head', habit: 'clump', crowns: [ 1, 2 ], spread: 0.22, vary: 0.14,
	rings: [ { kind: 'ring', count: [ 1, 1 ], member: stalk( {
		length: 0.27, radius: [ 0.044, 0.05 ], surface: 'stump', tile: 0.1, sides: 20, steps: 18, bend: { arc: 0.2, wander: 0.1 }, vary: 0.24, fur: { member: LEAF_FOOT, count: 520, over: 1, angle: [ 0.2, 0.8 ] },
		terminal: { kind: 'cluster', rings: [
			{ kind: 'ring', count: [ 26, 36 ], member: { ...WHIP, bend: { ...WHIP.bend, arc: 0.05 } }, rise: [ 1.54, 1.2 ], radius: [ 0.002, 0.016 ], drop: [ - 0.02, - 0.008 ], size: [ 0.62, 0.86 ], age: [ 0.16, 0.34 ], lightness: [ 1.12, 1.05 ], vary: 0.2 },
			{ kind: 'ring', count: [ 60, 80 ], member: { ...WHIP, bend: { ...WHIP.bend, arc: - 0.4 } }, rise: [ 1.16, 0.7 ], radius: [ 0.012, 0.03 ], drop: [ - 0.01, 0.008 ], size: [ 0.86, 1.05 ], age: [ 0.22, 0.4 ], lightness: [ 1.05, 1 ], vary: 0.18 },
			{ kind: 'ring', count: [ 84, 110 ], member: { ...WHIP, bend: { ...WHIP.bend, arc: - 0.95 } }, rise: [ 0.72, 0.12 ], radius: [ 0.026, 0.042 ], drop: [ 0, 0.022 ], size: [ 1.05, 1.16 ], age: [ 0.28, 0.48 ], weight: [ 0.7, 1.2 ], lightness: [ 1, 0.92 ], vary: 0.18 },
			{ kind: 'ring', count: [ 12, 20 ], member: { ...WHIP, bend: { arc: 0.2, weight: 2.2, wander: 0.1, twist: 0.8 } }, rise: [ 0.3, - 0.5 ], radius: [ 0.042, 0.05 ], drop: [ 0.01, 0.04 ], size: [ 0.5, 0.9 ], age: [ 0.84, 1 ], vary: 0.4 },
			{ kind: 'ring', count: [ 6, 10 ], member: BELL_THREAD, rise: [ 1.56, 1.15 ], radius: [ 0.005, 0.03 ], size: [ 0.8, 1.15 ], age: [ 0.1, 0.4 ], vary: 0.22 },
		] },
	} ), rise: [ 1.5708, 1.4 ], radius: [ 0, 0 ], size: [ 0.8, 1.2 ], age: [ 0.6, 0.9 ], vary: 0.12 } ],
	surfaces: {
		whip: { ...LEAFLET_SHEET, ages: [ [ 0.15, 0.27, 0.06 ], [ 0.07, 0.165, 0.045 ], [ 0.034, 0.1, 0.034 ], [ 0.2, 0.13, 0.03 ], [ 0.42, 0.13, 0.026 ], [ 0.22, 0.1, 0.045 ] ], through: [ 1.3, 1.4, 0.45 ], share: 0.3, gloss: 0.42, shine: 0.4, paint: { veins: 'parallel', outline: { widest: 0.2, base: 0.2, tip: 0.8, foot: 0.8 }, aspect: 108, pairs: 4, midrib: 0.12, size: 128 }, vein: [ 1.2, 1.15, 1.1 ] },
		bell: { ...WALL_FLOWER.surfaces.floret as Sheet, ages: [ [ 0.52, 0.5, 0.86 ], [ 0.36, 0.33, 0.8 ], [ 0.25, 0.2, 0.7 ], [ 0.27, 0.2, 0.54 ], [ 0.28, 0.22, 0.28 ], [ 0.17, 0.12, 0.09 ] ], paint: { veins: 'parallel', outline: { widest: 0.5, base: 0.2, tip: 0.2, foot: 1, end: 1 }, aspect: 1, pairs: 15, midrib: 0.01, size: 256 }, share: 0.46 },
		wire: { ...STALK, ages: [ [ 0.24, 0.26, 0.16 ], [ 0.2, 0.19, 0.15 ], [ 0.17, 0.13, 0.14 ], [ 0.13, 0.09, 0.09 ], [ 0.09, 0.065, 0.05 ], [ 0.05, 0.036, 0.03 ] ] },
		husk: { ...LEAFLET_SHEET, ages: [ [ 0.36, 0.2, 0.075 ], [ 0.29, 0.145, 0.055 ], [ 0.21, 0.1, 0.042 ], [ 0.14, 0.068, 0.032 ], [ 0.09, 0.046, 0.025 ], [ 0.045, 0.027, 0.018 ] ], share: 0.2, gloss: 0.7, shine: 0.2, paint: { ...LEAFLET_SHEET.paint, outline: { widest: 0.25, base: 0.3, tip: 0.7, foot: 0.85 }, aspect: 3.6, pairs: 7, size: 128 } },
		stump: { ...STALK, ages: [ [ 0.12, 0.075, 0.042 ], [ 0.1, 0.062, 0.036 ], [ 0.08, 0.05, 0.03 ], [ 0.06, 0.038, 0.025 ], [ 0.04, 0.027, 0.019 ], [ 0.025, 0.018, 0.014 ] ], gloss: 0.9, shine: 0.1, paint: { fibres: 14, long: 3, rough: 0.8, cracks: 0.7, size: 512 }, relief: 0.002 },
	},
};

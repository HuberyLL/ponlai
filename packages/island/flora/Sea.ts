// What grows on the sea's floor: a kelp as high as a tree, a stalk set with little horns, fleshy
// arches one can swim through, a sward that shines, a meadow of turtle grass, and a branched weed
// with floats.
//
// The water carries their weight: nothing hangs, the floats and the light draw them up, and what
// bends them is the current, the same way for a whole patch.
import type { Blade, Dress, PlantNumbers, Rind, Ring, Sheet, Shoot, Turned } from '../../render/plants.ts';
import { stalk } from './Stalk.ts';

// ---- the great kelp (Macrocystis, Laminaria): stipes of 8 to 10 m, some as thick as an arm, golden brown; blades of a metre with a ruffled, finely toothed margin, marbled in green and orange that shimmer blue
const KELP_OUTLINE = { widest: 0.42, base: 0.62, tip: 1.05, foot: 0.07 };
const KELP_BLADE: Blade = {
	kind: 'blade', surface: 'kelp', length: 0.92, width: 0.25, outline: KELP_OUTLINE, rows: 150, columns: 22,
	bend: { arc: 0.55, wander: 0.2, waves: 1.6, twist: 0.9, sweep: 0.2 }, fold: 0.1, cup: 0.1, wave: { count: 4.6, height: 0.17 }, margin: { kind: 'teeth', count: 46, depth: 0.075, uneven: 0.6 }, pucker: { count: 15, height: 0.07, climb: 0.9 }, torn: { count: 0.4, depth: 0.5 },
	ages: { tip: 0.14, edge: - 0.12, from: 0.7 }, tiles: 4, vary: 0.42,
};
const KELP_SHEET: Sheet = {
	kind: 'sheet', ages: [ [ 0.035, 0.24, 0.2 ], [ 0.07, 0.25, 0.07 ], [ 0.16, 0.225, 0.028 ], [ 0.3, 0.17, 0.022 ], [ 0.27, 0.1, 0.02 ], [ 0.1, 0.05, 0.02 ] ],
	through: [ 1.35, 1.5, 0.5 ], share: 0.46, gloss: 0.34, shine: 0.6, matt: 0.42, pale: 1.05, relief: 0.0035, mottle: 0.75, vein: [ 1.35, 1.25, 1.1 ], film: [ 260, 470 ],
	paint: { veins: 'parallel', outline: KELP_OUTLINE, aspect: 3.7, pairs: 14, midrib: 0.05, swirls: { across: 3.2, strength: 0.34 }, hem: 0.022, spots: 6, holes: 0.3, tiles: 4, size: 1024 },
};
const STIPE: Rind = {
	kind: 'rind', ages: [ [ 0.33, 0.25, 0.055 ], [ 0.32, 0.215, 0.045 ], [ 0.28, 0.165, 0.034 ], [ 0.21, 0.11, 0.026 ], [ 0.13, 0.066, 0.02 ], [ 0.06, 0.035, 0.015 ] ],
	gloss: 0.4, shine: 0.5, paint: { fibres: 14, long: 9, rough: 0.4, pits: 0.3, size: 512 }, relief: 0.0007, mottle: 0.3, flesh: { share: 0.4, deep: 0.01 },
};
const KELP_STEM: Shoot = {
	kind: 'shoot', length: 7.4, radius: [ 0.018, 0.0075 ], surface: 'stipe', tile: 0.14, sides: 12, steps: 130, bend: { wander: 0.2, waves: 3.4, arc: 0.1 }, bare: 0.06, rank: 'alternate', count: 46, crowd: 1, outline: { widest: 0.5, base: 0.3, tip: 0.3, foot: 0.55, end: 0.5 },
	angle: [ 1.2, 0.8 ], lift: 0.3, light: 0.2, member: KELP_BLADE, terminal: true, vary: 0.16, missing: 0.14, harm: 0.6, unrest: 0.5, aged: - 0.2,
};
const KELP_TRUNK: Shoot = stalk( { length: 8.4, radius: [ 0.074, 0.05 ], surface: 'stipe', tile: 0.3, sides: 26, steps: 120, bend: { wander: 0.09, waves: 2.2, arc: 0.06 }, vary: 0.12 } );
export const GREAT_KELP: PlantNumbers = {
	name: 'great-kelp', habit: 'clump', crowns: [ 1, 1 ], spread: 0, vary: 0.12,
	rings: [
		{ kind: 'ring', count: [ 5, 7 ], member: KELP_STEM, rise: [ 1.52, 1.36 ], radius: [ 0.08, 0.6 ], size: [ 1.05, 0.7 ], age: [ 0.42, 0.62 ], vary: 0.22 },
		{ kind: 'ring', count: [ 1, 3 ], member: KELP_TRUNK, rise: [ 1.53, 1.42 ], radius: [ 0.05, 0.5 ], size: [ 1, 0.85 ], age: [ 0.3, 0.6 ], vary: 0.2 },
	],
	surfaces: { kelp: KELP_SHEET, stipe: STIPE },
};

// ---- the horned stalk: a kelp's stipe as thick as a leg, long olive fibres in it, along two of its sides rows of little tubes that open like horns
const HORN: Turned = {
	kind: 'turned', surface: 'horn', inside: 'throat', rim: 5, length: 0.052, radius: 0.0088, section: [ [ - 0.06, 0.62 ], [ 0.14, 0.38 ], [ 0.5, 0.36 ], [ 0.78, 0.56 ], [ 0.95, 0.95 ], [ 1, 1 ], [ 0.985, 0.88 ], [ 0.9, 0.55 ], [ 0.78, 0.3 ], [ 0.7, 0 ] ], rows: 3, sides: 16,
	bend: { arc: 0.5, wander: 0.18 }, wave: { count: 3, height: 0.12 }, ages: { end: - 0.2 }, vary: 0.45,
};
const HORNS: Dress = { member: HORN, repeat: 22, per: 82, slant: [ - 0.2, 0.7 ], side: { toward: 0, hold: 0.82 }, size: [ 0.55, 1.35 ], age: [ 0.3, 0.7 ], aging: 0.8, lightness: [ 0.85, 1.15 ], stands: { over: 0.9, share: 0.66 } };
const HORNED: Dress[] = [ HORNS, { ...HORNS, side: { toward: Math.PI, hold: 0.82 } }, { ...HORNS, per: 34, side: undefined, size: [ 0.3, 0.8 ], stands: { over: 0.7, share: 0.42 } }, { member: KELP_BLADE, per: 1.5, slant: [ 0.2, 0.9 ], size: [ 0.45, 1.05 ], age: [ 0.36, 0.62 ], lightness: [ 0.85, 1.15 ], from: 0.12 } ];
const HORNED_ROPE = { strands: [ 1, 1 ] as const, turns: 0, loose: 0, surface: 'olive', age: [ 0.3, 0.6 ] as const, sides: 54, fine: 26, knots: 0.05, tile: 0.34, cords: { count: 11, depth: 0.05, run: 1.2, broken: 0.3 }, dress: HORNED };
export const HORNED_STALK: PlantNumbers = {
	name: 'horned-stalk', habit: 'hanging', height: 1,
	ropes: [
		{ count: [ 1, 1 ], spread: 0, fall: [ 1, 1 ], swing: 0.25, path: [ [ - 0.35, - 0.15, 0 ], [ - 0.1, 1.1, 0.05 ], [ 0.4, 2.6, 0 ], [ 1.1, 4.2, - 0.1 ], [ 1.7, 5.8, 0 ], [ 2, 7.6, 0.1 ] ], rope: { ...HORNED_ROPE, radius: [ 0.062, 0.076 ] } },
		{ count: [ 1, 1 ], spread: 0, fall: [ 1, 1 ], swing: 0.35, path: [ [ 0.15, - 0.15, - 0.35 ], [ 0.05, 1.3, - 0.4 ], [ - 0.4, 2.9, - 0.3 ], [ - 0.7, 4.6, - 0.35 ], [ - 0.6, 6.6, - 0.3 ] ], rope: { ...HORNED_ROPE, radius: [ 0.03, 0.045 ], sides: 32 } },
	],
	surfaces: {
		kelp: KELP_SHEET,
		olive: { ...STIPE, ages: [ [ 0.21, 0.225, 0.035 ], [ 0.185, 0.185, 0.03 ], [ 0.15, 0.142, 0.025 ], [ 0.105, 0.09, 0.02 ], [ 0.065, 0.052, 0.016 ], [ 0.03, 0.025, 0.01 ] ], gloss: 0.6, shine: 0.35, paint: { fibres: 34, long: 26, rough: 0.7, cracks: 0.45, pits: 0.25, size: 1024 }, relief: 0.003, mottle: 0.45, flesh: undefined },
		horn: { ...STIPE, ages: [ [ 0.38, 0.36, 0.08 ], [ 0.29, 0.27, 0.055 ], [ 0.21, 0.185, 0.04 ], [ 0.15, 0.12, 0.03 ], [ 0.09, 0.07, 0.02 ], [ 0.045, 0.035, 0.012 ] ], gloss: 0.5, flesh: { share: 0.6, deep: 0.004 } },
		throat: { ...STIPE, ages: [ [ 0.12, 0.09, 0.02 ], [ 0.09, 0.066, 0.016 ], [ 0.06, 0.045, 0.012 ], [ 0.045, 0.03, 0.01 ], [ 0.03, 0.02, 0.008 ], [ 0.02, 0.014, 0.006 ] ], gloss: 0.5 },
	},
};

// ---- the arches: a weed of thick flesh whose straps rise as high as a house, bend over and take root again; ribbed along their backs, mottled like a giraffe inside, the sun through them, and between them ribbed jars
const ARCH_OUTLINE = { widest: 0.4, base: 0.24, tip: 0.3, foot: 0.62, end: 0.42 };
const ARCH: Blade = {
	kind: 'blade', surface: 'arch', under: 'arch-lining', length: 7.4, width: 1.15, outline: ARCH_OUTLINE, rows: 190, columns: 48,
	bend: { arc: 2.95, twist: 0.4, wander: 0.08, waves: 1.2 }, cup: 0.75, wave: { count: 2.4, height: 0.05 }, pucker: { count: 9, height: 0.012, climb: 0.5 }, crumple: { height: 0.012, size: 1.4 }, thick: 0.1, ages: { edge: 0.12, foot: 0.24, tip: 0.2, from: 0.75 }, tiles: 2, vary: 0.09,
};
const JAR: Turned = {
	kind: 'turned', surface: 'jar', length: 1.25, radius: 0.44, section: [ [ - 0.04, 0.3 ], [ 0.08, 0.52 ], [ 0.28, 0.88 ], [ 0.5, 1 ], [ 0.72, 0.9 ], [ 0.88, 0.62 ], [ 0.97, 0.5 ], [ 1.02, 0.54 ], [ 1.01, 0.47 ], [ 0.95, 0.42 ], [ 0.84, 0.54 ], [ 0.6, 0.8 ], [ 0.4, 0.7 ], [ 0.3, 0 ] ], rows: 7, sides: 160,
	bend: { arc: 0.5, wander: 0.1 }, furrows: [ { count: 38, depth: 0.012, from: 0, to: 7 } ], lumps: { across: 1.5, height: 0.05 }, wave: { count: 3, height: 0.03 }, lobes: { count: 4, depth: 0.05 }, ages: { end: - 0.1 }, tiles: [ 3, 2 ], vary: 0.4,
};
export const ARCH_WEED: PlantNumbers = {
	name: 'arch-weed', habit: 'clump', crowns: [ 1, 1 ], spread: 0, vary: 0.1,
	rings: [
		{ kind: 'ring', count: [ 3, 4 ], member: ARCH, rise: [ 1.62, 1.4 ], radius: [ 0.15, 0.6 ], size: [ 1.04, 0.62 ], age: [ 0.3, 0.56 ], vary: 0.2 },
		{ kind: 'ring', count: [ 2, 4 ], member: JAR, rise: [ 1.45, 1.05 ], radius: [ 0.6, 1.7 ], size: [ 1, 0.45 ], age: [ 0.24, 0.5 ], vary: 0.5 },
	],
	surfaces: {
		arch: {
			kind: 'sheet', ages: [ [ 0.2, 0.32, 0.035 ], [ 0.12, 0.25, 0.035 ], [ 0.06, 0.165, 0.035 ], [ 0.045, 0.105, 0.03 ], [ 0.05, 0.075, 0.025 ], [ 0.035, 0.045, 0.02 ] ], through: [ 1.8, 1.7, 0.35 ], share: 0.4, gloss: 0.42, shine: 0.45, matt: 0.5, pale: 1.05, relief: 0.012, mottle: 0.5, vein: [ 0.55, 0.62, 0.6 ],
			paint: { veins: 'parallel', outline: ARCH_OUTLINE, aspect: 6.4, pairs: 34, midrib: 0.03, streaks: 0.42, spots: 12, tiles: 2, size: 1024 },
		},
		'arch-lining': {
			kind: 'sheet', ages: [ [ 0.42, 0.4, 0.05 ], [ 0.36, 0.34, 0.04 ], [ 0.27, 0.27, 0.035 ], [ 0.17, 0.16, 0.025 ], [ 0.1, 0.085, 0.02 ], [ 0.045, 0.04, 0.015 ] ], through: [ 1.6, 1.5, 0.35 ], share: 0.42, gloss: 0.46, shine: 0.4, matt: 0.5, pale: 1.05, relief: 0.01, mottle: 0.45, vein: [ 0.24, 0.3, 0.3 ],
			paint: { veins: 'pinnate', outline: ARCH_OUTLINE, aspect: 6.4, pairs: 7, climb: 1.4, swing: 1, net: 30, threads: 0.95, midrib: 0.05, quilt: 0.6, spots: 14, tiles: 2, size: 1024 },
		},
		jar: { ...STIPE, ages: [ [ 0.22, 0.36, 0.05 ], [ 0.13, 0.29, 0.055 ], [ 0.065, 0.2, 0.05 ], [ 0.05, 0.13, 0.04 ], [ 0.05, 0.085, 0.03 ], [ 0.035, 0.045, 0.02 ] ], gloss: 0.4, paint: { fibres: 20, long: 9, rough: 0.45, pits: 0.35, size: 1024 }, relief: 0.004, mottle: 0.45, flesh: { share: 0.7, deep: 0.05 } },
	},
};

// ---- the shining sward (an anemone's arms): tubes of half a metre as close as fur, a pale knob on each, light of their own in them
const KNOB: Turned = { kind: 'turned', surface: 'knob', length: 0.017, radius: 0.0068, section: [ [ - 0.1, 0.62 ], [ 0.18, 0.86 ], [ 0.5, 1 ], [ 0.8, 0.78 ], [ 0.95, 0.38 ], [ 1, 0 ] ], rows: 2, sides: 12, vary: 0.25 };
const ARM: Shoot = stalk( { length: 0.52, radius: [ 0.0066, 0.0045 ], surface: 'arm', tile: 0.06, sides: 9, steps: 18, bend: { arc: 0.24, wander: 0.07, waves: 1.3 }, terminal: KNOB, aged: - 0.3, vary: 0.22 } );
const ARM_RIND: Rind = {
	kind: 'rind', ages: [ [ 0.86, 0.62, 0.1 ], [ 0.82, 0.52, 0.04 ], [ 0.74, 0.4, 0.018 ], [ 0.56, 0.25, 0.012 ], [ 0.32, 0.13, 0.01 ], [ 0.14, 0.06, 0.008 ] ],
	gloss: 0.42, shine: 0.45, paint: { fibres: 10, long: 12, rough: 0.35, size: 256 }, relief: 0.0002, mottle: 0.25, flesh: { share: 0.9, deep: 0.012 }, glow: { colour: [ 1, 0.56, 0.03 ], strength: 0.42, all: 1 },
};
export const SHINING_SWARD: PlantNumbers = {
	name: 'shining-sward', habit: 'patch', radius: 0.3, edge: 0.25, lean: { over: 0.5, angle: 0.32 }, differs: { age: 0.08, lightness: 0.08 },
	kinds: [ { density: 1900, member: ARM, slant: 0.07, size: [ 0.62, 1.12 ], age: [ 0.24, 0.62 ], lightness: [ 0.85, 1.12 ], warmth: [ - 0.3, 0.3 ] } ],
	surfaces: { arm: ARM_RIND, knob: { ...ARM_RIND, ages: [ [ 0.92, 0.86, 0.62 ], [ 0.92, 0.82, 0.5 ], [ 0.9, 0.74, 0.34 ], [ 0.76, 0.52, 0.16 ], [ 0.45, 0.26, 0.07 ], [ 0.2, 0.1, 0.03 ] ], glow: { colour: [ 1, 0.84, 0.42 ], strength: 1.15, all: 1 } } },
};

// ---- the turtle grass (Thalassia): straps of 20 to 45 cm by 1 cm with blunt ends, three to five from a foot, all leaning with the current; the old tips brown and crusted white
const TURTLE_OUTLINE = { widest: 0.5, base: 0.14, tip: 0.2, foot: 0.72, end: 0.45 };
const TURTLE: Blade = {
	kind: 'blade', surface: 'turtle', length: 0.33, width: 0.0112, outline: TURTLE_OUTLINE, rows: 26, columns: 4, bend: { arc: 0.75, wander: 0.16, waves: 1.7, twist: 0.9 }, cup: 0.25, wave: { count: 3, height: 0.05 }, torn: { count: 0.4, depth: 0.7 }, ages: { tip: 0.42, edge: 0.05, from: 0.62 }, tiles: 6, vary: 0.34,
};
const TURTLES: Ring = { kind: 'ring', count: [ 3, 5 ], member: TURTLE, rise: [ 1.5, 1.15 ], radius: [ 0.002, 0.007 ], size: [ 1.05, 0.72 ], age: [ 0.24, 0.62 ], vary: 0.4 };
export const TURTLE_GRASS: PlantNumbers = {
	name: 'turtle-grass', habit: 'patch', radius: 0.32, edge: 0.3, lean: { over: 0.9, angle: 0.55 }, differs: { age: 0.12, lightness: 0.12, warmth: 0.5 },
	kinds: [ { density: 620, member: TURTLES, slant: 0.14, size: [ 0.55, 1.3 ], age: [ 0, 1 ], lightness: [ 0.8, 1.15 ], warmth: [ - 0.6, 0.6 ] } ],
	surfaces: {
		turtle: {
			kind: 'sheet', ages: [ [ 0.3, 0.38, 0.05 ], [ 0.23, 0.29, 0.036 ], [ 0.155, 0.19, 0.026 ], [ 0.22, 0.18, 0.04 ], [ 0.24, 0.17, 0.075 ], [ 0.3, 0.26, 0.19 ] ], through: [ 1.3, 1.4, 0.4 ], share: 0.42, gloss: 0.42, shine: 0.45, matt: 0.5, pale: 1.05, relief: 0.0003, mottle: 0.55, vein: [ 1.15, 1.12, 1.05 ],
			paint: { veins: 'parallel', outline: TURTLE_OUTLINE, aspect: 9, pairs: 11, midrib: 0.05, streaks: 0.12, spots: 26, holes: 0.2, tiles: 6, size: 512 },
		},
	},
};

// ---- the float weed (Sargassum, Fucus): blue-violet branched stems, on their ends oval floats like ripe fruit, among them pale blades cut into fingers and eaten through
const FLOAT: Turned = { kind: 'turned', surface: 'float', length: 0.064, radius: 0.0165, section: [ [ - 0.04, 0.24 ], [ 0.12, 0.46 ], [ 0.36, 0.84 ], [ 0.62, 1 ], [ 0.84, 0.82 ], [ 0.96, 0.42 ], [ 1, 0 ] ], rows: 5, sides: 26, bend: { arc: 0.25 }, lumps: { across: 1.4, height: 0.06 }, ages: { end: - 0.45 }, tiles: [ 2, 1.4 ], vary: 0.4 };
const FLOAT_TWIG: Shoot = stalk( { length: 0.12, radius: [ 0.0034, 0.0026 ], surface: 'violet', tile: 0.05, sides: 8, steps: 14, bend: { arc: - 0.5, wander: 0.2 }, terminal: FLOAT, vary: 0.45 } );
const FLOAT_STEM: Shoot = {
	kind: 'shoot', length: 0.78, radius: [ 0.0098, 0.0036 ], surface: 'violet', tile: 0.08, sides: 14, steps: 60, bend: { wander: 0.16, waves: 2, arc: 0.2 }, bare: 0.24, rank: 'spiral', count: 11, crowd: 0.9, outline: { widest: 0.35, base: 0.3, tip: 0.5, foot: 0.8, end: 0.5 },
	angle: [ 0.95, 0.5 ], light: 0.4, member: FLOAT_TWIG, terminal: { ...FLOAT, length: 0.082, radius: 0.021 }, vary: 0.4, missing: 0.1, aged: - 0.15,
};
const FINGERED_OUTLINE = { widest: 0.46, base: 0.62, tip: 0.8, foot: 0.12, end: 0.05 };
const FINGERED: Blade = {
	kind: 'blade', surface: 'fingered', length: 0.44, width: 0.15, outline: FINGERED_OUTLINE, rows: 120, columns: 20, bend: { arc: 0.7, twist: 0.8, wander: 0.18, waves: 1.6 }, fold: 0.15, cup: 0.25, wave: { count: 3, height: 0.13 }, margin: { kind: 'teeth', count: 9, depth: 0.62, uneven: 0.7 }, pucker: { count: 9, height: 0.05, climb: 0.9 },
	ages: { tip: - 0.3, edge: - 0.16, foot: 0.3, from: 0.45 }, stalk: { length: 0.07, radius: 0.005, surface: 'violet' }, rib: { radius: 0.004, surface: 'violet' }, tiles: 4, vary: 0.42,
};
export const FLOAT_WEED: PlantNumbers = {
	name: 'float-weed', habit: 'clump', crowns: [ 2, 3 ], spread: 0.13, vary: 0.2,
	rings: [
		{ kind: 'ring', count: [ 3, 5 ], member: FLOAT_STEM, rise: [ 1.5, 1.05 ], radius: [ 0.01, 0.05 ], size: [ 1.1, 0.6 ], age: [ 0.3, 0.6 ], vary: 0.45 },
		{ kind: 'ring', count: [ 5, 8 ], member: FINGERED, rise: [ 1.45, 0.35 ], radius: [ 0.01, 0.06 ], size: [ 1.15, 0.55 ], age: [ 0.42, 0.66 ], vary: 0.45 },
	],
	surfaces: {
		violet: { ...STIPE, ages: [ [ 0.26, 0.32, 0.46 ], [ 0.17, 0.22, 0.38 ], [ 0.1, 0.135, 0.28 ], [ 0.07, 0.085, 0.18 ], [ 0.045, 0.05, 0.1 ], [ 0.025, 0.025, 0.045 ] ], gloss: 0.42, relief: 0.0004, flesh: { share: 0.5, deep: 0.006 } },
		float: { ...STIPE, ages: [ [ 0.84, 0.6, 0.16 ], [ 0.8, 0.46, 0.06 ], [ 0.68, 0.32, 0.035 ], [ 0.42, 0.18, 0.04 ], [ 0.16, 0.09, 0.07 ], [ 0.06, 0.045, 0.05 ] ], gloss: 0.45, paint: { fibres: 8, long: 1.5, rough: 0.7, pits: 0.8, size: 512 }, relief: 0.0006, mottle: 0.32, flesh: { share: 0.75, deep: 0.01 } },
		fingered: {
			kind: 'sheet', ages: [ [ 0.62, 0.7, 0.6 ], [ 0.4, 0.55, 0.46 ], [ 0.2, 0.32, 0.36 ], [ 0.13, 0.15, 0.27 ], [ 0.09, 0.075, 0.16 ], [ 0.05, 0.04, 0.07 ] ], through: [ 1.25, 1.35, 1 ], share: 0.42, gloss: 0.42, shine: 0.5, matt: 0.5, pale: 1.05, relief: 0.0016, mottle: 0.5, vein: [ 0.8, 0.85, 1.2 ], film: [ 240, 460 ],
			paint: { veins: 'pinnate', outline: FINGERED_OUTLINE, aspect: 2.9, pairs: 9, climb: 1, swing: 0.6, net: 14, midrib: 0.06, quilt: 0.7, spots: 7, holes: 1, tiles: 4, size: 512 },
		},
	},
};

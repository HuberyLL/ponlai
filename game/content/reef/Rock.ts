// The reef's rock and what covers it, as numbers ( render/reef/Rock.ts ), and the sand between.
import type { Ball, Bed, Cup, Lobes, Plate, ReefDress, ReefSurface, Rock, Thicket, Tuft } from '../../../packages/render/reef.ts';
import { CRACKS, RING, glow } from './Glow.ts';

const bead = ( surface: string, radius: number, length: number, more: Partial<Cup> = {} ): Cup => ( { surface, radius, length, foot: 1.2, wall: 0.4, deep: 0.8, sides: 8, ...more } );

/** The down of short brown threads that grows on all that is dead, the rock and a coral's old branches alike. */
export const DOWN: Tuft = { surface: 'down', threads: 14, high: 0.0085, thick: 0.0005, round: 0.0036, lean: 0.85, bend: 0.8, steps: 5, forked: 0.45 };

/** what little of it stands on the thin crusts too */
const stray: ReefDress = { small: { form: 'tuft', ...DOWN }, kinds: 4, room: 0.0125, lean: 0, size: [ 0.55, 0.55 ], vary: 0.35 };

/** a sponge of fat lobes, each with its hole */
const lobes: { form: 'lobes' } & Lobes = { form: 'lobes', surface: 'honey', cell: 0.0022, count: [ 3, 7 ], round: 0.026, high: [ 0.018, 0.04 ], thick: [ 0.009, 0.014 ], hole: 0.0045, lean: 0.75, lumps: { over: 0.008, high: 0.0009 } };

/** The young of the reef's corals, a hand's breadth across at most. */
const bush: Thicket = {
	form: 'thicket', surface: 'bush', cell: 0.0014, blend: 0.0018, reach: [ 0.034, 0.055 ], height: [ 0.034, 0.055 ], ragged: 0.35, foot: { radius: 0.014, height: 0.006 }, stems: [ 9, 13 ], splay: 1.25,
	radius: { tip: 0.0021, grown: 0.0036, over: 0.03 }, between: [ 0.011, 0.022 ], angle: [ 0.6, 1 ], orders: 4, rises: 14, parts: 4, wander: 0.8, room: 0.0098, pale: 0.0085, alive: 0.24,
	dress: [ { cup: bead( 'bush', 0.00085, 0.0019, { lip: 0.4, foot: 0.95, sides: 7 } ), kinds: 5, room: 0.0028, lean: 0.75, ages: [ 0, 0.72 ] } ],
};
const knobs: Thicket = {
	form: 'thicket', surface: 'knob', cell: 0.0018, blend: 0.003, reach: [ 0.032, 0.05 ], height: [ 0.028, 0.044 ], ragged: 0.4, foot: { radius: 0.02, height: 0.008 }, stems: [ 16, 24 ], splay: 1.35,
	radius: { tip: 0.0052, grown: 0.0062, over: 0.02 }, between: [ 0.015, 0.03 ], angle: [ 0.5, 0.8 ], orders: 1, rises: 8, parts: 5, wander: 0.7, room: 0.0145, pale: 0.006, alive: 0.24, lumps: [ { over: 0.008, high: 0.0011 } ],
	dress: [ { cup: bead( 'knob', 0.0008, 0.0007, { sides: 7 } ), kinds: 4, room: 0.0027, lean: 0.2, ages: [ 0, 0.72 ] } ],
};
const bracket: Plate = {
	form: 'plate', surface: 'bracket', cell: 0.0022, blend: 0.003, wall: 0.35, sheets: [ 1, 4 ], reach: [ 0.05, 0.1 ], spread: { sector: 3.7, start: 0.008, room: 0.0068, step: 0.007, loose: 0.6 }, radius: { rim: 0.0021, grown: 0.0036, over: 0.04 },
	lobes: [ { count: 2, depth: 0.25 }, { count: 5, depth: 0.16 }, { count: 11, depth: 0.05 } ], rise: [ 0.06, 0.34 ], curl: 1.5, wave: { count: 3, height: 0.09 }, stand: { up: [ - 0.004, 0.01 ], out: 0.008, apart: 0.02 }, stalk: [ 0.009, 0.007 ], pale: 0.006, alive: 0.4,
	dead: { share: 0.06, over: 0.03 }, lumps: [ { over: 0.012, high: 0.0009 } ], dress: [ { cup: bead( 'bracket', 0.0011, 0.0011, { sides: 7 } ), kinds: 4, room: 0.0042, lean: 0.5, ages: [ 0, 0.72 ], up: - 0.1 } ],
};
const button: Ball = {
	form: 'ball', surface: 'button', cell: 0.0024, radius: [ 0.024, 0.04 ], tall: [ 0.6, 0.85 ], sunk: 0.35, lumps: [ { over: 0.05, high: 0.006 } ], worn: 0.05, ages: [ 0.3, 0.5 ],
	pattern: { kind: 'rings', cup: { surface: 'button', radius: 0.0042, length: 0.0035, foot: 1.08, wall: 0.3, deep: 0.75, sides: 14, septa: { count: 12, high: 0.35 }, rim: 0.25, hollow: 0.02, dark: 0.5 }, kinds: 5, room: [ 0.0072, 0.0105 ] },
};

export const rock: Rock = {
	surface: 'rock', cell: 0.009, blend: 0.015, uneven: 0.03,
	heads: { room: 0.2, radius: [ 0.07, 0.24 ], flat: [ 0.55, 0.95 ] },
	shelves: { room: 0.42, radius: [ 0.09, 0.24 ], thick: [ 0.016, 0.032 ] },
	holes: { room: 0.3, radius: [ 0.03, 0.09 ] },
	relief: [ { over: 0.12, high: 0.024, crease: 0.35 }, { over: 0.075, high: 0.026, crease: 0.6, pits: 0.16 }, { over: 0.042, high: 0.012, crease: 0.55 }, { over: 0.03, high: 0.011, crease: 0.7, pits: 0.17 }, { over: 0.016, high: 0.0042, crease: 0.5 } ],
	settle: 0.036, ragged: 0.85, free: 6.5,
	crusts: [
		{ surface: 'rose', weight: 0.75, radius: [ 0.012, 0.075 ], light: [ 0.1, 0.85 ], thick: 0.0012, lip: 0.0022, pale: 0.0022, flows: true, broken: 0.36, lumps: [ { over: 0.012, high: 0.0016 } ], dress: [ stray ] },
		{ surface: 'mauve', weight: 0.7, radius: [ 0.012, 0.085 ], light: [ 0, 0.7 ], thick: 0.001, lip: 0.002, pale: 0.0018, flows: true, broken: 0.36, lumps: [ { over: 0.02, high: 0.0012 } ], dress: [ stray ] },
		{ surface: 'olive', weight: 0.6, radius: [ 0.02, 0.1 ], light: [ 0.35, 1 ], thick: 0.0045, lip: 0.008, pale: 0.007, flows: true, broken: 0.14, lumps: [ { over: 0.02, high: 0.005 } ], dress: [ { cup: bead( 'olive', 0.0016, 0.0016 ), kinds: 5, room: 0.0046, lean: 0 } ] },
		{ surface: 'moss', weight: 0.42, radius: [ 0.02, 0.08 ], light: [ 0.3, 1 ], thick: 0.005, lip: 0.008, pale: 0.007, flows: true, broken: 0.14, lumps: [ { over: 0.03, high: 0.004 } ], dots: { room: 0.0085, wide: 0.0027, high: 0.003 } },
		{ surface: 'slate', weight: 0.5, radius: [ 0.015, 0.085 ], light: [ 0, 0.55 ], thick: 0.0045, lip: 0.007, pale: 0.004, flows: true, broken: 0.2, lumps: [ { over: 0.024, high: 0.004 } ], dots: { room: 0.017, wide: 0.0032, high: - 0.0045 } },
		{ surface: 'ember', weight: 0.2, radius: [ 0.012, 0.06 ], light: [ 0, 0.4 ], thick: 0.0045, lip: 0.007, pale: 0.004, flows: true, broken: 0.18, lumps: [ { over: 0.018, high: 0.004 } ], dots: { room: 0.013, wide: 0.0028, high: - 0.004 } },
	],
	down: {
		kinds: 6, room: 0.0062,
		tufts: [
			{ ...DOWN, weight: 1 },
			{ surface: 'straw', weight: 0.7, threads: 12, high: 0.0145, thick: 0.00062, round: 0.0034, lean: 0.7, bend: 1.1, steps: 6, forked: 0.7 },
			{ surface: 'wine', weight: 0.3, threads: 10, high: 0.0115, thick: 0.0009, round: 0.0032, lean: 0.85, bend: 0.6, steps: 5, forked: 0.9 },
			{ surface: 'hair', weight: 0.18, threads: 11, high: 0.03, thick: 0.00055, round: 0.0035, lean: 0.5, bend: 1.4, steps: 9, forked: 0.5 },
		],
	},
	sitting: [
		{
			small: { form: 'vase', surface: 'urn', high: [ 0.028, 0.045 ], outline: [ [ 0, 0.22 ], [ 0.25, 0.36 ], [ 0.7, 0.42 ], [ 1, 0.33 ] ], wall: 0.24, deep: 0.8, ribs: { count: 17, high: 0.1 }, uneven: { count: 5, high: 0.09 }, bend: 0.3, rows: 14, sides: 51, lip: 0.45, hollow: 0.3, dark: 0.3 },
			kinds: 8, room: 0.036, clump: 0.2, share: 0.06, light: [ 0, 0.55 ], size: [ 0.45, 1.8 ], up: 0.25,
		},
		{
			small: { form: 'arms', body: 'daisy', arms: 'petal', radius: [ 0.014, 0.018 ], column: 0.012, dome: - 0.12, ridges: { count: 26, high: 0.035 }, wave: { count: 3, high: 0.05 }, rings: [ { at: 0.97, count: 44, length: [ 0.006, 0.0085 ], thick: [ 0.0009, 0.0006 ], out: [ 1.2, 1.5 ], bend: { arc: - 0.5 }, foot: 0, tip: 0.3 }, { at: 0.8, count: 34, length: [ 0.0045, 0.006 ], thick: [ 0.0008, 0.0006 ], out: [ 0.5, 0.9 ], bend: { arc: 0.3 }, foot: 0, tip: 0.3 } ], rows: 10, sides: 52, steps: 5, round: 5, vary: 0.12 },
			kinds: 6, room: 0.045, clump: 0.17, share: 0.045, light: [ 0.03, 0.7 ], size: [ 0.6, 1.7 ], up: 0.15,
		},
		{
			small: { form: 'tuft', surface: 'pale', threads: 7, high: 0.02, thick: 0.0024, round: 0.008, lean: 0.75, bend: 0.5, steps: 6, forked: 0.2 },
			kinds: 6, room: 0.02, clump: 0.2, share: 0.05, light: [ 0.1, 0.9 ], size: [ 0.6, 1.5 ], up: 0.3,
		},
		{
			small: { form: 'vase', surface: 'tube', high: [ 0.016, 0.036 ], outline: [ [ 0, 0.2 ], [ 0.3, 0.17 ], [ 0.75, 0.15 ], [ 1, 0.1 ] ], wall: 0.26, deep: 0.6, uneven: { count: 4, high: 0.2 }, bend: 0.7, rows: 12, sides: 18, lip: 0.4, hollow: 0.3, dark: 0.3 },
			kinds: 10, room: 0.0105, clump: 0.1, share: 0.022, light: [ 0, 0.65 ], size: [ 0.35, 1.2 ], up: 0.4,
		},
		// brown weed in ruffled fans, green weed in chains of discs, forked ribbons, the feathers of sea firs
		{
			small: { form: 'fans', surface: 'fan', count: [ 3, 6 ], reach: [ 0.016, 0.034 ], sector: [ 1.8, 3 ], lean: [ 0.45, 1.25 ], cupped: 0.4, waves: { count: 5, high: 0.13 }, bands: { count: 4, age: 0.22 }, rows: 9, columns: 24 },
			kinds: 9, room: 0.03, clump: 0.24, share: 0.13, light: [ 0.15, 0.95 ], size: [ 0.6, 1.3 ], up: 0.25,
		},
		{
			small: { form: 'chain', surface: 'disc', stalks: [ 6, 10 ], discs: [ 4, 7 ], width: 0.0085, tall: 0.8, thick: 0.17, forks: 0.25, turn: 0.32, lean: 0.95, sides: 14 },
			kinds: 7, room: 0.034, clump: 0.2, share: 0.07, light: [ 0.2, 0.95 ], size: [ 0.6, 1.25 ], up: 0.35,
		},
		{
			small: { form: 'tuft', surface: 'ribbon', threads: 13, high: 0.03, thick: 0.0007, flat: 5, round: 0.008, lean: 0.95, bend: 0.8, steps: 8, forked: 0.95 },
			kinds: 8, room: 0.021, clump: 0.22, share: 0.13, light: [ 0.25, 1 ], size: [ 0.5, 1.2 ], up: 0.3,
		},
		{
			small: { form: 'plumes', surface: 'plume', count: [ 3, 7 ], long: [ 0.032, 0.062 ], thick: 0.0008, branch: 0.3, room: 0.0019, lean: 0.6, bend: 0.5 },
			kinds: 7, room: 0.034, clump: 0.18, share: 0.07, light: [ 0, 0.7 ], size: [ 0.6, 1.3 ], up: 0.2,
		},
		// lobed sponges in the shade
		{ small: { ...lobes, surface: 'honey' }, kinds: 6, room: 0.06, clump: 0.24, share: 0.035, light: [ 0, 0.55 ], size: [ 0.5, 1.4 ], up: 0.25 },
		{ small: { ...lobes, surface: 'plum', count: [ 5, 11 ], thick: [ 0.0065, 0.01 ], hole: 0.0032 }, kinds: 6, room: 0.06, clump: 0.24, share: 0.045, light: [ 0, 0.5 ], size: [ 0.45, 1.5 ], up: 0.3 },
		// a mat of little button polyps, wall to wall
		{ small: { form: 'arms', body: 'polyp', arms: 'polyp', radius: [ 0.0046, 0.0058 ], column: 0.006, dome: - 0.2, ridges: { count: 14, high: 0.05 }, wave: { count: 3, high: 0.05 }, rings: [ { at: 0.96, count: 22, length: [ 0.0018, 0.0027 ], thick: [ 0.0005, 0.00035 ], out: [ 1, 1.45 ], bend: { arc: - 0.3 }, foot: 0, tip: 0.25 } ], rows: 6, sides: 28, steps: 3, round: 4, vary: 0.15 }, kinds: 7, room: 0.0108, clump: 0.17, share: 0.07, light: [ 0.2, 0.95 ], size: [ 0.7, 1.35 ], up: 0.1 },
		// the small pale specks that are on every hand's breadth of it: worms' tubes, a barnacle's cone
		{ small: { form: 'vase', surface: 'speck', high: [ 0.002, 0.0044 ], outline: [ [ 0, 0.95 ], [ 0.5, 0.6 ], [ 1, 0.4 ] ], wall: 0.35, deep: 0.7, uneven: { count: 3, high: 0.15 }, bend: 0.3, rows: 5, sides: 9, lip: 0.2, hollow: 0.35, dark: 0.35 }, kinds: 6, room: 0.013, clump: 0.09, share: 0.32, light: [ 0, 1 ], size: [ 0.5, 1.7 ], up: 0 },
		{ small: { form: 'vase', surface: 'speck', high: [ 0.009, 0.017 ], outline: [ [ 0, 0.09 ], [ 0.5, 0.085 ], [ 0.9, 0.095 ], [ 1, 0.15 ] ], wall: 0.4, deep: 0.3, uneven: { count: 3, high: 0.1 }, bend: 1.5, rows: 9, sides: 7, lip: 0.3, hollow: 0.2, dark: 0.4 }, kinds: 7, room: 0.0075, clump: 0.07, share: 0.085, light: [ 0, 0.8 ], size: [ 0.5, 1.4 ], up: 0.1 },
		// young corals: a reef's rock is full of them
		{ small: { form: 'young', coral: bush }, kinds: 7, room: 0.062, clump: 0.32, share: 0.17, light: [ 0.3, 1 ], size: [ 0.55, 1.45 ], up: 0.45 },
		{ small: { form: 'young', coral: knobs }, kinds: 6, room: 0.065, clump: 0.3, share: 0.09, light: [ 0.3, 1 ], size: [ 0.55, 1.3 ], up: 0.4 },
		{ small: { form: 'young', coral: bracket }, kinds: 9, room: 0.085, clump: 0.36, share: 0.15, light: [ 0.12, 0.85 ], size: [ 0.6, 1.6 ], up: 0.9, out: true },
		{ small: { form: 'young', coral: button }, kinds: 5, room: 0.07, clump: 0.3, share: 0.07, light: [ 0.25, 1 ], size: [ 0.6, 1.4 ], up: 0.2 },
	],
};

const crust = ( margin: readonly [ number, number, number ], young: readonly [ number, number, number ], grown: readonly [ number, number, number ], old: readonly [ number, number, number ], more: Partial<ReefSurface> = {} ): ReefSurface => ( {
	ages: [ margin, young, grown, old, [ 0.13, 0.115, 0.062 ], [ 0.085, 0.09, 0.052 ] ], gloss: 0.5, shine: 0.35, grain: { over: 0.0018, high: 0.0003, dark: 0.3 }, mottle: { age: 0.12, over: 0.03 }, ...more,
} );

/** What the rock and its cover are made of. */
export const ROCK_SURFACES: Record<string, ReefSurface> = {
	rock: { ages: [ [ 0.36, 0.33, 0.24 ], [ 0.23, 0.205, 0.13 ], [ 0.14, 0.12, 0.072 ], [ 0.09, 0.075, 0.048 ], [ 0.055, 0.05, 0.034 ], [ 0.04, 0.036, 0.026 ] ], gloss: 0.75, shine: 0.2, grain: { over: 0.0028, high: 0.0009, dark: 0.5 }, mottle: { age: 0.25, over: 0.022 } },
	ivory: { ages: [ [ 0.8, 0.76, 0.64 ], [ 0.68, 0.63, 0.5 ], [ 0.54, 0.485, 0.36 ], [ 0.36, 0.315, 0.215 ], [ 0.22, 0.19, 0.125 ], [ 0.13, 0.11, 0.075 ] ], gloss: 0.6, shine: 0.3, flesh: { share: 0.12, deep: 0.003 }, grain: { over: 0.0018, high: 0.0004, dark: 0.34 }, fibres: { over: 0.0014, along: 9, high: 0.0003, dark: 0.22 }, mottle: { age: 0.3, over: 0.07 }, glow: glow( 'cyan', 22, CRACKS ) },
	rose: crust( [ 0.56, 0.43, 0.42 ], [ 0.36, 0.22, 0.225 ], [ 0.24, 0.13, 0.142 ], [ 0.14, 0.08, 0.088 ], { mottle: { age: 0.2, over: 0.014 }, glow: glow( 'teal', 35 ) } ),
	mauve: crust( [ 0.48, 0.42, 0.46 ], [ 0.28, 0.215, 0.26 ], [ 0.18, 0.13, 0.165 ], [ 0.11, 0.08, 0.1 ], { mottle: { age: 0.2, over: 0.014 }, glow: glow( 'blue', 55 ) } ),
	olive: crust( [ 0.58, 0.54, 0.34 ], [ 0.33, 0.29, 0.13 ], [ 0.2, 0.165, 0.066 ], [ 0.12, 0.1, 0.046 ], { flesh: { share: 0.3, deep: 0.003 }, glow: glow( 'green', 56 ) } ),
	moss: crust( [ 0.5, 0.56, 0.36 ], [ 0.24, 0.3, 0.13 ], [ 0.13, 0.175, 0.075 ], [ 0.08, 0.105, 0.05 ], { flesh: { share: 0.3, deep: 0.003 }, glow: glow( 'green', 50 ) } ),
	slate: crust( [ 0.42, 0.46, 0.52 ], [ 0.25, 0.29, 0.36 ], [ 0.155, 0.185, 0.25 ], [ 0.09, 0.11, 0.155 ], { flesh: { share: 0.4, deep: 0.004 }, gloss: 0.6, glow: glow( 'blue', 80 ) } ),
	ember: crust( [ 0.56, 0.35, 0.23 ], [ 0.42, 0.19, 0.09 ], [ 0.31, 0.11, 0.045 ], [ 0.19, 0.065, 0.03 ], { flesh: { share: 0.4, deep: 0.004 }, gloss: 0.6 } ),
	down: { ages: [ [ 0.36, 0.33, 0.17 ], [ 0.22, 0.2, 0.085 ], [ 0.135, 0.12, 0.046 ], [ 0.08, 0.07, 0.03 ], [ 0.05, 0.045, 0.022 ], [ 0.03, 0.03, 0.02 ] ], gloss: 0.6, shine: 0.2, flesh: { share: 0.5, deep: 0.002 } },
	straw: { ages: [ [ 0.5, 0.44, 0.22 ], [ 0.33, 0.265, 0.105 ], [ 0.2, 0.15, 0.055 ], [ 0.11, 0.085, 0.036 ], [ 0.06, 0.05, 0.024 ], [ 0.03, 0.03, 0.02 ] ], gloss: 0.6, shine: 0.2, flesh: { share: 0.5, deep: 0.002 } },
	wine: { ages: [ [ 0.4, 0.2, 0.2 ], [ 0.27, 0.095, 0.1 ], [ 0.17, 0.05, 0.06 ], [ 0.1, 0.035, 0.042 ], [ 0.05, 0.03, 0.03 ], [ 0.03, 0.025, 0.02 ] ], gloss: 0.5, shine: 0.3, flesh: { share: 0.5, deep: 0.002 } },
	hair: { ages: [ [ 0.42, 0.42, 0.24 ], [ 0.25, 0.25, 0.11 ], [ 0.15, 0.155, 0.058 ], [ 0.08, 0.085, 0.034 ], [ 0.05, 0.05, 0.024 ], [ 0.03, 0.03, 0.02 ] ], gloss: 0.5, shine: 0.3, flesh: { share: 0.5, deep: 0.002 } },
	polyp: crust( [ 0.5, 0.6, 0.52 ], [ 0.3, 0.36, 0.25 ], [ 0.17, 0.195, 0.1 ], [ 0.09, 0.1, 0.05 ], { flesh: { share: 0.5, deep: 0.003 }, gloss: 0.4, shine: 0.5, glow: glow( 'green', 60, RING ) } ),
	urn: crust( [ 0.74, 0.78, 0.8 ], [ 0.4, 0.46, 0.51 ], [ 0.225, 0.27, 0.325 ], [ 0.12, 0.15, 0.19 ], { flesh: { share: 0.45, deep: 0.005 }, gloss: 0.7, grain: { over: 0.0028, high: 0.0009, dark: 0.4 }, mottle: { age: 0.16, over: 0.014 }, glow: glow( 'cyan', 76 ) } ),
	tube: crust( [ 0.76, 0.72, 0.54 ], [ 0.48, 0.42, 0.23 ], [ 0.31, 0.255, 0.115 ], [ 0.17, 0.135, 0.06 ], { flesh: { share: 0.45, deep: 0.004 }, gloss: 0.65, glow: glow( 'teal', 66 ) } ),
	daisy: crust( [ 0.4, 0.52, 0.72 ], [ 0.17, 0.27, 0.52 ], [ 0.085, 0.145, 0.36 ], [ 0.045, 0.07, 0.19 ], { flesh: { share: 0.6, deep: 0.004 }, gloss: 0.35, shine: 0.5, glow: glow( 'blue', 62 ) } ),
	petal: crust( [ 0.62, 0.72, 0.82 ], [ 0.26, 0.38, 0.62 ], [ 0.1, 0.17, 0.4 ], [ 0.05, 0.08, 0.2 ], { flesh: { share: 0.7, deep: 0.003 }, gloss: 0.3, shine: 0.5, glow: glow( 'cyan', 76, RING ) } ),
	fan: crust( [ 0.66, 0.6, 0.42 ], [ 0.4, 0.29, 0.13 ], [ 0.24, 0.155, 0.058 ], [ 0.13, 0.09, 0.038 ], { through: { share: 0.4, colour: [ 1.1, 0.95, 0.55 ] }, gloss: 0.4, shine: 0.4, glow: glow( 'teal', 25 ) } ),
	disc: crust( [ 0.5, 0.58, 0.32 ], [ 0.24, 0.36, 0.115 ], [ 0.12, 0.215, 0.058 ], [ 0.21, 0.225, 0.15 ], { through: { share: 0.2, colour: [ 0.9, 1.1, 0.5 ] }, gloss: 0.5 } ),
	ribbon: crust( [ 0.42, 0.48, 0.3 ], [ 0.24, 0.27, 0.12 ], [ 0.14, 0.155, 0.062 ], [ 0.08, 0.085, 0.036 ], { through: { share: 0.45, colour: [ 1, 1.05, 0.6 ] }, gloss: 0.4, shine: 0.4 } ),
	plume: crust( [ 0.78, 0.74, 0.62 ], [ 0.5, 0.42, 0.28 ], [ 0.27, 0.205, 0.12 ], [ 0.13, 0.095, 0.055 ], { glow: glow( 'blue', 62 ) } ),
	blood: crust( [ 0.8, 0.5, 0.42 ], [ 0.56, 0.1, 0.075 ], [ 0.4, 0.042, 0.036 ], [ 0.22, 0.025, 0.026 ], { through: { share: 0.35, colour: [ 1.2, 0.5, 0.45 ] }, gloss: 0.4, shine: 0.45 } ),
	honey: crust( [ 0.62, 0.5, 0.27 ], [ 0.46, 0.325, 0.11 ], [ 0.32, 0.2, 0.055 ], [ 0.19, 0.115, 0.036 ], { flesh: { share: 0.5, deep: 0.005 }, gloss: 0.75, grain: { over: 0.0034, high: 0.0011, dark: 0.45 }, mottle: { age: 0.2, over: 0.012 } } ),
	plum: crust( [ 0.42, 0.37, 0.45 ], [ 0.25, 0.195, 0.28 ], [ 0.15, 0.108, 0.175 ], [ 0.088, 0.062, 0.102 ], { flesh: { share: 0.5, deep: 0.005 }, gloss: 0.75, grain: { over: 0.003, high: 0.001, dark: 0.45 }, mottle: { age: 0.2, over: 0.012 } } ),
	bush: crust( [ 0.8, 0.76, 0.62 ], [ 0.5, 0.38, 0.2 ], [ 0.33, 0.215, 0.088 ], [ 0.18, 0.12, 0.052 ], { flesh: { share: 0.35, deep: 0.003 }, glow: glow( 'cyan', 81 ) } ),
	knob: crust( [ 0.66, 0.68, 0.36 ], [ 0.42, 0.42, 0.15 ], [ 0.29, 0.29, 0.09 ], [ 0.16, 0.16, 0.055 ], { flesh: { share: 0.45, deep: 0.005 }, glow: glow( 'teal', 66 ) } ),
	bracket: crust( [ 0.74, 0.7, 0.54 ], [ 0.42, 0.33, 0.17 ], [ 0.27, 0.19, 0.086 ], [ 0.15, 0.11, 0.05 ], { flesh: { share: 0.3, deep: 0.003 }, glow: glow( 'cyan', 70 ) } ),
	button: crust( [ 0.56, 0.62, 0.38 ], [ 0.36, 0.38, 0.2 ], [ 0.23, 0.225, 0.11 ], [ 0.13, 0.13, 0.065 ], { flesh: { share: 0.45, deep: 0.004 }, glow: glow( 'green', 70, RING ) } ),
	speck: crust( [ 0.78, 0.76, 0.7 ], [ 0.62, 0.58, 0.5 ], [ 0.46, 0.41, 0.34 ], [ 0.3, 0.25, 0.2 ], { glow: glow( 'cyan', 66, RING ) } ),
	pale: crust( [ 0.8, 0.8, 0.72 ], [ 0.6, 0.58, 0.46 ], [ 0.36, 0.33, 0.23 ], [ 0.18, 0.16, 0.11 ], { flesh: { share: 0.7, deep: 0.004 }, gloss: 0.4, shine: 0.5, glow: glow( 'teal', 56 ) } ),
};

export const bed: Bed = {
	surface: 'sand', cell: 0.007, swell: [ { over: 1.9, high: 0.06 }, { over: 0.75, high: 0.02 } ], ripples: { length: 0.115, high: 0.0125, way: 0.5, wind: 0.75, share: 0.75 },
	grain: [ { over: 0.05, high: 0.0022 }, { over: 0.017, high: 0.0007 } ],
	bank: 0.035,
	far: { reach: 34, cell: 0.09 },
	crumbs: { surface: 'crumb', per: 11000, size: [ 0.0012, 0.007 ], kinds: 18 },
	pieces: [
		{ piece: { surface: 'bone', long: [ 0.03, 0.075 ], radius: [ 0.0045, 0.0085 ], stumps: 0.55, flat: 1, worn: { over: 0.0042, high: 0.0009 } }, kinds: 18, per: 420, fades: 0.34, least: 0.008, size: [ 0.4, 1.3 ] },
		{ piece: { surface: 'bone', long: [ 0.04, 0.08 ], radius: [ 0.012, 0.024 ], stumps: 0.1, flat: 0.45, worn: { over: 0.007, high: 0.0014 } }, kinds: 10, per: 110, fades: 0.4, least: 0.004, size: [ 0.4, 1.5 ] },
	],
};

export const BED_SURFACES: Record<string, ReefSurface> = {
	sand: { ages: [ [ 0.74, 0.71, 0.64 ], [ 0.7, 0.665, 0.59 ], [ 0.65, 0.61, 0.53 ], [ 0.56, 0.52, 0.44 ], [ 0.48, 0.44, 0.37 ], [ 0.4, 0.37, 0.31 ] ], gloss: 0.85, shine: 0.25, grain: { over: 0.0009, high: 0.0003, dark: 0.35 }, mottle: { age: 0.3, over: 0.008 } },
	crumb: { ages: [ [ 0.84, 0.82, 0.77 ], [ 0.72, 0.67, 0.58 ], [ 0.6, 0.52, 0.42 ], [ 0.5, 0.4, 0.33 ], [ 0.42, 0.31, 0.26 ], [ 0.34, 0.27, 0.22 ] ], gloss: 0.6, shine: 0.35, grain: { over: 0.0012, high: 0.0002, dark: 0.3 } },
	bone: { ages: [ [ 0.7, 0.67, 0.58 ], [ 0.58, 0.53, 0.43 ], [ 0.44, 0.38, 0.29 ], [ 0.32, 0.22, 0.2 ], [ 0.18, 0.15, 0.095 ], [ 0.11, 0.1, 0.06 ] ], gloss: 0.75, shine: 0.25, grain: { over: 0.0019, high: 0.0005, dark: 0.5 }, mottle: { age: 0.2, over: 0.02 } },
};

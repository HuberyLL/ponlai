// What is soft on the sea floor, and the shells, as numbers: fans and bushes, sponges, anemones, feather
// stars and sea lilies, sea pens, sea squirts, the giant clam ( how each grows is in packages/render/reef/ ).
//
// All of them live in the sea; sizes are those of the living ones, metres. Colours are linear
// reflectances in white light: the water takes the reds, so what is to be seen as red is very red.
import type { Arms, CoralNumbers, Feather, ReefSurface, Small } from '../../../packages/render/reef.ts';
import { FLESH, POINT, RIM, RING, glow } from './Glow.ts';
import { cup, dead, down, skin } from './Hard.ts';
import { DOWN, ROCK_SURFACES } from './Rock.ts';

type Colour = readonly [ number, number, number ];

/** flesh: light goes into it, it is smooth and wet; from its tips to its foot */
const ramp = ( tip: Colour, young: Colour, grown: Colour, old: Colour ): ReefSurface[ 'ages' ] => [ tip, young, grown, old, [ old[ 0 ] * 0.6, old[ 1 ] * 0.6, old[ 2 ] * 0.6 ], [ old[ 0 ] * 0.35, old[ 1 ] * 0.35, old[ 2 ] * 0.35 ] ];
const flesh = ( tip: Colour, young: Colour, grown: Colour, old: Colour, more: Partial<ReefSurface> = {} ): ReefSurface => ( {
	ages: ramp( tip, young, grown, old ), gloss: 0.35, shine: 0.55, flesh: { share: 0.7, deep: 0.004 }, mottle: { age: 0.08, over: 0.02 }, ...more,
} );

/** An open polyp with its eight arms, the size of a grain of rice or less. */
const polyp = ( surface: string, size: number, more: Partial<Arms> = {} ): Small => ( {
	form: 'arms', body: surface, arms: surface, radius: [ 0.28 * size, 0.34 * size ], column: 0.55 * size, dome: - 0.1, rows: 2, sides: 8, steps: 3, round: 4, vary: 0.2,
	rings: [ { at: 0.9, count: 8, length: [ 0.75 * size, 1.05 * size ], thick: [ 0.12 * size, 0.055 * size ], out: [ 0.7, 1.35 ], bend: { arc: - 0.4 }, foot: 0.05, tip: 0.2 } ], ...more,
} );

const mound = ( radius: readonly [ number, number ], height: number, over = 0.05 ) => ( { surface: 'mound', radius, height, cell: 0.005, lumps: { over, high: over * 0.2 }, age: 0.93 } );

/** Sea fan: twigs in one sheet across the current, a pale fur of polyps along them, the stems dark red. */
export const seafan: CoralNumbers = {
	name: 'seafan', form: 'fan', surface: 'twig', sheets: [ 1, 2.4 ], height: [ 0.7, 1.25 ], spread: 1.05, ragged: 0.75, room: 0.005, levels: [ 12, 3.6, 1 ], steady: 0.9, outward: 0.55, wander: 0.9, trunk: 0.06, twig: 0.0008, thickens: 3.3, joined: 0.1, bowed: 0.12, wavy: 0.08, rough: { over: 0.004, share: 0.16 },
	set: [ { small: polyp( 'fur', 0.0036 ), kinds: 8, room: 0.0025, upTo: 0.0042, size: [ 0.7, 1.25 ], lean: 0.35 } ],
	surfaces: { twig: skin( [ 0.84, 0.72, 0.72 ], [ 0.66, 0.44, 0.45 ], [ 0.4, 0.17, 0.17 ], [ 0.2, 0.062, 0.058 ], { gloss: 0.6, forms: [ ramp( [ 0.64, 0.54, 0.82 ], [ 0.42, 0.29, 0.6 ], [ 0.23, 0.125, 0.37 ], [ 0.11, 0.06, 0.18 ] ), ramp( [ 0.86, 0.7, 0.31 ], [ 0.72, 0.47, 0.13 ], [ 0.5, 0.27, 0.055 ], [ 0.24, 0.12, 0.034 ] ) ] } ), fur: flesh( [ 0.95, 0.91, 0.91 ], [ 0.9, 0.8, 0.8 ], [ 0.8, 0.62, 0.64 ], [ 0.5, 0.3, 0.32 ], { forms: [ ramp( [ 0.93, 0.91, 0.96 ], [ 0.84, 0.8, 0.92 ], [ 0.68, 0.6, 0.83 ], [ 0.36, 0.29, 0.5 ] ), ramp( [ 0.95, 0.93, 0.82 ], [ 0.9, 0.84, 0.6 ], [ 0.8, 0.68, 0.36 ], [ 0.5, 0.38, 0.17 ] ) ], flesh: { share: 0.6, deep: 0.002 }, through: { share: 0.45, colour: [ 1.05, 0.98, 0.98 ] }, glow: glow( 'blue', 50 ) } ) },
};

/** Soft coral: a lacy bush of clear yellowish stems, their ends in a mist of pale blue polyps. */
export const softbush: CoralNumbers = {
	name: 'softbush', form: 'bush', surface: 'stem', reach: [ 0.2, 0.3 ], height: [ 0.3, 0.46 ], ragged: 0.5, foot: { radius: 0.03, height: 0.012 }, stems: [ 3, 5 ], splay: 0.8, radius: { tip: 0.0009, grown: 0.0115, over: 0.42 },
	between: [ 0.016, 0.036 ], angle: [ 0.7, 1.15 ], orders: 8, rises: 1.4, parts: 0.9, wander: 0.5, room: 0.0168, pale: 0.05, old: 0.62, rough: { over: 0.012, share: 0.12 },
	set: [ { small: polyp( 'floret', 0.0045, { steps: 4 } ), kinds: 10, room: 0.004, upTo: 0.003, near: 0.052, size: [ 0.7, 1.25 ], lean: 0.5 } ],
	surfaces: { stem: flesh( [ 0.8, 0.8, 0.7 ], [ 0.68, 0.62, 0.42 ], [ 0.5, 0.41, 0.2 ], [ 0.33, 0.25, 0.1 ], { flesh: { share: 0.85, deep: 0.007 } } ), floret: flesh( [ 0.86, 0.9, 0.92 ], [ 0.64, 0.74, 0.84 ], [ 0.42, 0.53, 0.68 ], [ 0.25, 0.32, 0.45 ], { forms: [ ramp( [ 0.9, 0.89, 0.74 ], [ 0.74, 0.69, 0.46 ], [ 0.56, 0.49, 0.27 ], [ 0.34, 0.28, 0.15 ] ), ramp( [ 0.92, 0.83, 0.82 ], [ 0.78, 0.57, 0.58 ], [ 0.6, 0.37, 0.41 ], [ 0.38, 0.22, 0.26 ] ) ], flesh: { share: 0.8, deep: 0.002 }, glow: glow( 'cyan', 35 ) } ) },
};

/** Red coral, the treasure of the old tales: a tree taller than a man, blood red and smooth, in one broad crown; white stars of polyps stand open all over it, and by night the ends of its twigs are lit. */
export const redcoral: CoralNumbers = {
	name: 'redcoral', form: 'thicket', surface: 'red', cell: 0.0052, blend: 0.01, reach: [ 1.4, 1.55 ], height: [ 2.1, 2.35 ], ragged: 0.35, deep: 0.5, foot: { radius: 0.15, height: 0.05 }, stems: [ 1, 1 ], splay: 0.2,
	radius: { tip: 0.0055, grown: 0.1, over: 4 }, between: [ 0.13, 0.32 ], angle: [ 0.7, 1.1 ], orders: 11, rises: 0.6, parts: 1.3, trunk: 0.6, wander: 0.6, room: 0.115, pale: 0.05, alive: 9, lumps: [ { over: 0.07, high: 0.004 }, { over: 0.018, high: 0.0009 } ],
	dress: [ { small: polyp( 'star', 0.0062 ), kinds: 8, room: 0.0125, lean: 0.3, ages: [ 0, 0.8 ], size: [ 0.85, 1.1 ], vary: 0.25 } ],
	surfaces: {
		red: flesh( [ 0.95, 0.4, 0.3 ], [ 0.72, 0.07, 0.036 ], [ 0.58, 0.026, 0.017 ], [ 0.36, 0.015, 0.013 ], { flesh: { share: 0.3, deep: 0.004 }, grain: { over: 0.0018, high: 0.0002, dark: 0.25 }, glow: glow( 'gold', 260, POINT ) } ),
		star: flesh( [ 0.96, 0.92, 0.88 ], [ 0.92, 0.84, 0.79 ], [ 0.84, 0.68, 0.62 ], [ 0.6, 0.36, 0.32 ], { flesh: { share: 0.6, deep: 0.002 }, through: { share: 0.45, colour: [ 1.05, 0.98, 0.96 ] } } ),
	},
};

/** Sea whips: dark blunt rods that rise side by side, velvety with small polyps. */
export const whips: CoralNumbers = {
	name: 'whips', form: 'bush', surface: 'rod', reach: [ 0.26, 0.4 ], height: [ 0.75, 1.2 ], ragged: 0.35, foot: { radius: 0.07, height: 0.02 }, stems: [ 8, 12 ], splay: 0.62, radius: { tip: 0.0078, grown: 0.0112, over: 0.3 },
	between: [ 0.12, 0.42 ], angle: [ 0.5, 0.8 ], orders: 2, rises: 2.6, parts: 0.35, wander: 0.4, room: 0.062, pale: 0.035, old: 0.7, rough: { over: 0.01, share: 0.07 },
	set: [ { small: polyp( 'velvet', 0.0024 ), kinds: 8, room: 0.0038, upTo: 1, size: [ 0.7, 1.3 ], lean: 0.25 } ],
	surfaces: { rod: skin( [ 0.24, 0.25, 0.3 ], [ 0.085, 0.09, 0.125 ], [ 0.045, 0.047, 0.07 ], [ 0.03, 0.03, 0.042 ], { gloss: 0.7 } ), velvet: flesh( [ 0.5, 0.52, 0.55 ], [ 0.22, 0.23, 0.28 ], [ 0.1, 0.105, 0.14 ], [ 0.05, 0.052, 0.075 ], { flesh: { share: 0.4, deep: 0.002 }, glow: glow( 'blue', 66, RIM, { place: true } ) } ) },
};

/** Grey tube sponges: a family of ribbed urns, furry sides, pale lips. */
export const greytubes: CoralNumbers = {
	name: 'greytubes', form: 'cluster', room: 0.06, count: 16, size: [ 0.45, 1.15 ], fades: 0.35, splay: 0.8, loose: 0.1, mound: mound( [ 0.07, 0.12 ], 0.035 ), dress: [ dead ],
	member: { form: 'vase', surface: 'urn', high: [ 0.12, 0.2 ], outline: [ [ 0, 0.14 ], [ 0.2, 0.2 ], [ 0.62, 0.255 ], [ 0.9, 0.235 ], [ 1, 0.2 ] ], wall: 0.2, deep: 0.88, ribs: { count: 23, high: 0.075 }, points: { count: 19, high: 0.085 }, uneven: { count: 6, high: 0.2 }, bend: 0.5, rows: 110, sides: 207, lip: 0.42, hollow: 0.2, dark: 0.1 },
	surfaces: { urn: { ages: [ [ 0.82, 0.84, 0.86 ], [ 0.52, 0.55, 0.62 ], [ 0.29, 0.31, 0.37 ], [ 0.15, 0.16, 0.2 ], [ 0.09, 0.1, 0.12 ], [ 0.05, 0.055, 0.07 ] ], gloss: 0.8, shine: 0.25, flesh: { share: 0.3, deep: 0.0012 }, grain: { over: 0.0034, high: 0.0014, dark: 0.45 }, mottle: { age: 0.24, over: 0.014 }, glow: glow( 'cyan', 76 ) }, mound: ROCK_SURFACES.rock, down },
};

/** Olive rope sponge: long rough tubes that lean on one another, blunt pale ends, each with its hole. */
export const olivetubes: CoralNumbers = {
	name: 'olivetubes', form: 'thicket', surface: 'skin', cell: 0.0034, blend: 0.008, reach: [ 0.3, 0.42 ], height: [ 0.62, 0.95 ], ragged: 0.4, foot: { radius: 0.1, height: 0.03 }, stems: [ 7, 11 ], splay: 0.85,
	radius: { tip: 0.0175, grown: 0.0205, over: 0.1 }, between: [ 0.14, 0.4 ], angle: [ 0.5, 0.8 ], orders: 1, rises: 1.4, parts: 0.5, wander: 0.8, room: 0.075, pale: 0.03, alive: 9, lumps: [ { over: 0.026, high: 0.0036 }, { over: 0.009, high: 0.0016 }, { over: 0.0042, high: 0.0008 } ],
	dress: [ { cup: cup( 0.0015, 0.0008, { deep: 0.95, foot: 1.3, wall: 0.3, dark: 0.3, sides: 7 } ), kinds: 5, room: 0.0088, lean: 0, ages: [ 0, 0.72 ], vary: 0.4 } ],
	bore: { radius: 0.62, deep: 3.4 },
	surfaces: { skin: skin( [ 0.6, 0.58, 0.38 ], [ 0.32, 0.29, 0.13 ], [ 0.175, 0.155, 0.062 ], [ 0.1, 0.09, 0.04 ], { gloss: 0.8, shine: 0.2, flesh: { share: 0.4, deep: 0.005 }, grain: { over: 0.0032, high: 0.0012, dark: 0.45 }, mottle: { age: 0.2, over: 0.016 }, glow: glow( 'green', 56 ) } ), down },
};

/** Carpet anemone: long pointed arms, pale at the tips, out of a dark foot. */
export const pinkanemone: CoralNumbers = {
	name: 'pinkanemone', form: 'lone', size: [ 0.8, 1.25 ],
	member: {
		form: 'arms', body: 'foot', arms: 'arm', radius: [ 0.1, 0.12 ], column: 0.07, dome: 0.1, wave: { count: 2, high: 0.1 }, rows: 12, sides: 60, steps: 16, round: 9, vary: 0.2,
		rings: [
			{ at: 0.97, count: 56, length: [ 0.1, 0.15 ], thick: [ 0.0056, 0.001 ], out: [ 1.2, 1.65 ], bend: { arc: 0.7, wander: 0.22 }, foot: 0.3, tip: 0.5 }, { at: 0.84, count: 50, length: [ 0.1, 0.155 ], thick: [ 0.0056, 0.001 ], out: [ 0.85, 1.3 ], bend: { arc: 0.4, wander: 0.24 }, foot: 0.3, tip: 0.5 },
			{ at: 0.7, count: 42, length: [ 0.1, 0.15 ], thick: [ 0.0054, 0.001 ], out: [ 0.55, 1 ], bend: { arc: 0.2, wander: 0.26 }, foot: 0.3, tip: 0.5 }, { at: 0.54, count: 34, length: [ 0.09, 0.14 ], thick: [ 0.005, 0.001 ], out: [ 0.3, 0.75 ], bend: { arc: 0.1, wander: 0.26 }, foot: 0.3, tip: 0.5 },
			{ at: 0.38, count: 24, length: [ 0.08, 0.125 ], thick: [ 0.005, 0.001 ], out: [ 0.1, 0.5 ], bend: { wander: 0.28 }, foot: 0.3, tip: 0.5 }, { at: 0.2, count: 12, length: [ 0.07, 0.11 ], thick: [ 0.0048, 0.001 ], out: [ 0, 0.35 ], bend: { wander: 0.28 }, foot: 0.3, tip: 0.5 },
		],
	},
	surfaces: { foot: flesh( [ 0.3, 0.16, 0.18 ], [ 0.2, 0.09, 0.11 ], [ 0.12, 0.05, 0.065 ], [ 0.07, 0.03, 0.04 ] ), arm: flesh( [ 0.95, 0.88, 0.86 ], [ 0.84, 0.68, 0.69 ], [ 0.62, 0.42, 0.46 ], [ 0.3, 0.16, 0.2 ], { flesh: { share: 0.8, deep: 0.004 }, glow: glow( 'teal', 66 ) } ) },
};

/** Blue anemones side by side: rings of short pointed arms round a darker disc. */
export const bluedaisies: CoralNumbers = {
	name: 'bluedaisies', form: 'cluster', room: 0.092, count: 12, size: [ 0.55, 1.25 ], fades: 0.3, splay: 0.8, loose: 0.12, mound: mound( [ 0.1, 0.17 ], 0.06 ), dress: [ dead ],
	member: {
		form: 'arms', body: 'disc', arms: 'petal', radius: [ 0.04, 0.052 ], column: 0.03, dome: - 0.1, ridges: { count: 36, high: 0.02 }, wave: { count: 3, high: 0.07 }, rows: 12, sides: 144, steps: 7, round: 7, vary: 0.14,
		rings: [ { at: 0.98, count: 52, length: [ 0.021, 0.03 ], thick: [ 0.0026, 0.0007 ], out: [ 1.35, 1.7 ], bend: { arc: 0.35 }, foot: 0.05, tip: 0.35 }, { at: 0.88, count: 46, length: [ 0.02, 0.028 ], thick: [ 0.0026, 0.0007 ], out: [ 1, 1.35 ], bend: { arc: 0.25 }, foot: 0.05, tip: 0.35 }, { at: 0.76, count: 38, length: [ 0.017, 0.025 ], thick: [ 0.0025, 0.0007 ], out: [ 0.65, 1.05 ], bend: { arc: 0.15 }, foot: 0.05, tip: 0.35 }, { at: 0.63, count: 30, length: [ 0.014, 0.021 ], thick: [ 0.0023, 0.0007 ], out: [ 0.35, 0.8 ], bend: { arc: 0.1 }, foot: 0.05, tip: 0.35 }, { at: 0.5, count: 22, length: [ 0.011, 0.017 ], thick: [ 0.0021, 0.0007 ], out: [ 0.1, 0.5 ], bend: {}, foot: 0.05, tip: 0.35 } ],
	},
	surfaces: { disc: flesh( [ 0.12, 0.2, 0.5 ], [ 0.045, 0.085, 0.32 ], [ 0.02, 0.036, 0.18 ], [ 0.01, 0.015, 0.07 ] ), petal: flesh( [ 0.36, 0.5, 0.84 ], [ 0.1, 0.19, 0.6 ], [ 0.028, 0.062, 0.4 ], [ 0.014, 0.026, 0.17 ], { flesh: { share: 0.75, deep: 0.003 }, glow: glow( 'blue', 91, RING ) } ), mound: ROCK_SURFACES.rock, down },
};

/** Banded anemone: stout arms, dark, with narrow pale bands. */
export const bandedanemone: CoralNumbers = {
	name: 'bandedanemone', form: 'lone', size: [ 0.8, 1.3 ],
	member: {
		form: 'arms', body: 'foot', arms: 'arm', radius: [ 0.058, 0.07 ], column: 0.055, dome: - 0.06, wave: { count: 3, high: 0.08 }, rows: 12, sides: 60, steps: 28, round: 11, vary: 0.18,
		rings: ( [ [ 0.96, 40, 0.12, 1.45 ], [ 0.8, 34, 0.12, 1.1 ], [ 0.62, 26, 0.11, 0.75 ], [ 0.42, 16, 0.09, 0.4 ] ] as const ).map( ( [ at, count, long, out ] ) => ( { at, count, length: [ long * 0.75, long * 1.1 ] as const, thick: [ 0.0056, 0.0016 ] as const, out: [ out - 0.25, out + 0.2 ] as const, bend: { arc: 0.5, wander: 0.26 }, foot: 0.12, tip: 0.05, bands: { count: 8, age: - 0.4, share: 0.3 } } ) ),
	},
	surfaces: { foot: flesh( [ 0.5, 0.42, 0.3 ], [ 0.3, 0.2, 0.12 ], [ 0.17, 0.1, 0.058 ], [ 0.09, 0.055, 0.034 ] ), arm: flesh( [ 0.92, 0.9, 0.82 ], [ 0.7, 0.62, 0.5 ], [ 0.27, 0.155, 0.105 ], [ 0.13, 0.072, 0.052 ], { flesh: { share: 0.7, deep: 0.004 }, mottle: { age: 0.04, over: 0.01 }, glow: glow( 'cyan', 66, RING ) } ) },
};

/** Tube anemone: a soft tube in the sand, a ring of long thin arms that arch out of it and an inner one of short ones. */
export const tubeanemone: CoralNumbers = {
	name: 'tubeanemone', form: 'lone', size: [ 0.8, 1.2 ],
	member: {
		form: 'arms', body: 'disc', arms: 'arm', radius: [ 0.032, 0.036 ], column: 0.14, dome: - 0.15, rows: 8, sides: 48, steps: 22, round: 7, vary: 0.16,
		sheath: { surface: 'sheath', high: [ 0.105, 0.12 ], outline: [ [ 0, 0.29 ], [ 0.4, 0.27 ], [ 0.85, 0.29 ], [ 1, 0.33 ] ], wall: 0.14, deep: 0.35, rings: { count: 7, high: 0.02 }, uneven: { count: 9, high: 0.13 }, bend: 0, rows: 40, sides: 64, lip: 0.1, hollow: 0.2, dark: 0.3 },
		rings: [
			{ at: 0.98, count: 54, length: [ 0.17, 0.25 ], thick: [ 0.0021, 0.0005 ], out: [ 0.55, 0.95 ], bend: { arc: 1.9, limp: 0.5, wander: 0.18 }, foot: 0.2, tip: 0.3, bands: { count: 5, age: 0.14, share: 0.35 } }, { at: 0.86, count: 48, length: [ 0.16, 0.24 ], thick: [ 0.0021, 0.0005 ], out: [ 0.3, 0.7 ], bend: { arc: 1.8, limp: 0.7, wander: 0.18 }, foot: 0.2, tip: 0.3, bands: { count: 5, age: 0.14, share: 0.35 } }, { at: 0.74, count: 36, length: [ 0.14, 0.2 ], thick: [ 0.002, 0.0005 ], out: [ 0.1, 0.45 ], bend: { arc: 1.6, limp: 0.9, wander: 0.18 }, foot: 0.2, tip: 0.3 },
			{ at: 0.3, count: 30, length: [ 0.03, 0.048 ], thick: [ 0.0014, 0.0005 ], out: [ 0.15, 0.55 ], bend: { arc: 0.3, wander: 0.15 }, foot: 0.45, tip: - 0.15 }, { at: 0.16, count: 20, length: [ 0.028, 0.042 ], thick: [ 0.0014, 0.0005 ], out: [ 0, 0.3 ], bend: { wander: 0.15 }, foot: 0.45, tip: - 0.15 },
		],
	},
	surfaces: { disc: flesh( [ 0.4, 0.34, 0.4 ], [ 0.24, 0.17, 0.24 ], [ 0.14, 0.085, 0.13 ], [ 0.07, 0.042, 0.066 ] ), arm: flesh( [ 0.95, 0.93, 0.9 ], [ 0.8, 0.74, 0.78 ], [ 0.52, 0.42, 0.5 ], [ 0.2, 0.11, 0.17 ], { flesh: { share: 0.8, deep: 0.002 }, glow: glow( 'cyan', 60, RING ) } ), sheath: { ages: [ [ 0.4, 0.35, 0.28 ], [ 0.3, 0.25, 0.185 ], [ 0.22, 0.175, 0.125 ], [ 0.14, 0.108, 0.078 ], [ 0.09, 0.07, 0.05 ], [ 0.06, 0.045, 0.034 ] ], gloss: 0.9, shine: 0.15, grain: { over: 0.0022, high: 0.0008, dark: 0.5 }, mottle: { age: 0.3, over: 0.01 } } },
};

const feather = ( long: readonly [ number, number ], more: Partial<Feather> = {} ): Feather => ( { arm: 'arm', side: 'side', length: long, thick: [ 0.0021, 0.0006 ], bend: { arc: - 1.5, limp: 1.4, wander: 0.2 }, pairs: 135, long: 0.0165, fine: 0.00052, open: 0.42, raised: 0.62, curl: 0.5, steps: 48, ...more } );

/** Feather star: a dozen and a half feathered arms spread to the current, held to the reef by its claws. */
export const featherstar: CoralNumbers = {
	name: 'featherstar', form: 'lone', size: [ 0.8, 1.3 ],
	member: {
		form: 'feathers', body: 'arm', radius: 0.0085, high: 0.011, count: [ 20, 28 ], out: [ 0.25, 1.5 ], feather: feather( [ 0.15, 0.21 ], { bands: { count: 5, age: 0.13 } } ),
		claws: { surface: 'claw', count: 22, length: [ 0.022, 0.034 ], thick: [ 0.0012, 0.0004 ], out: [ 1.9, 2.5 ], bend: { arc: - 1.2 }, foot: 0, tip: 0.1 },
	},
	surfaces: { arm: skin( [ 0.7, 0.6, 0.3 ], [ 0.3, 0.17, 0.08 ], [ 0.085, 0.03, 0.03 ], [ 0.045, 0.018, 0.02 ] ), side: flesh( [ 0.95, 0.86, 0.5 ], [ 0.84, 0.6, 0.17 ], [ 0.17, 0.04, 0.04 ], [ 0.06, 0.018, 0.022 ], { flesh: { share: 0.5, deep: 0.002 }, mottle: undefined, glow: glow( 'teal', 56 ) } ), claw: skin( [ 0.5, 0.46, 0.3 ], [ 0.34, 0.3, 0.17 ], [ 0.22, 0.19, 0.1 ], [ 0.12, 0.1, 0.056 ] ) },
};

/** Sea lily: a crown of feathered arms open on a long jointed stalk. */
export const sealily: CoralNumbers = {
	name: 'sealily', form: 'lone', size: [ 0.85, 1.25 ],
	member: {
		form: 'feathers', body: 'arm', radius: 0.014, high: 0.028, count: [ 28, 36 ], out: [ 0.2, 1.6 ], feather: feather( [ 0.22, 0.29 ], { thick: [ 0.003, 0.0008 ], bend: { arc: - 0.55, limp: 0.6, wander: 0.12 }, pairs: 135, long: 0.027 } ),
		stalk: { surface: 'stalk', long: [ 0.6, 0.9 ], thick: 0.0062, joints: 0.0095, bend: { arc: 0.32, wander: 0.12 } },
	},
	surfaces: { arm: skin( [ 0.84, 0.76, 0.5 ], [ 0.66, 0.53, 0.24 ], [ 0.46, 0.34, 0.12 ], [ 0.27, 0.19, 0.07 ] ), side: flesh( [ 0.94, 0.9, 0.72 ], [ 0.82, 0.72, 0.42 ], [ 0.6, 0.47, 0.19 ], [ 0.34, 0.25, 0.09 ], { flesh: { share: 0.5, deep: 0.002 }, mottle: undefined, glow: glow( 'teal', 60, RING ) } ), stalk: skin( [ 0.8, 0.74, 0.56 ], [ 0.62, 0.53, 0.33 ], [ 0.44, 0.35, 0.19 ], [ 0.28, 0.21, 0.11 ] ) },
};

/** Sea pen: a fleshy quill in the sand, two rows of ruffled leaves up its sides. */
export const seapen: CoralNumbers = {
	name: 'seapen', form: 'lone', size: [ 0.8, 1.25 ],
	member: {
		form: 'pen', stalk: 'stalk', leaf: 'leaf', fringe: 'fringe', high: [ 0.42, 0.6 ], thick: [ 0.017, 0.006 ], bend: { arc: 0.35, wander: 0.1 }, leaves: 30, from: 0.27, reach: 0.088, lean: 0.62, cupped: 0.24, ruffles: { count: 3, high: 0.075 }, ribs: 26,
		polyps: { count: 40, length: [ 0.0036, 0.006 ], thick: [ 0.0009, 0.0006 ], bend: { wander: 0.2 }, foot: 0.1, tip: 0.25 },
	},
	surfaces: { stalk: flesh( [ 0.9, 0.74, 0.58 ], [ 0.84, 0.52, 0.31 ], [ 0.74, 0.32, 0.14 ], [ 0.56, 0.2, 0.075 ], { flesh: { share: 0.8, deep: 0.008 }, grain: { over: 0.003, high: 0.0005, dark: 0.2 } } ), leaf: flesh( [ 0.95, 0.86, 0.74 ], [ 0.88, 0.62, 0.42 ], [ 0.78, 0.38, 0.18 ], [ 0.56, 0.22, 0.09 ], { through: { share: 0.45, colour: [ 1.15, 0.9, 0.7 ] }, lines: { high: 0.0006, dark: 0.16 }, glow: glow( 'green', 18, FLESH ) } ), fringe: flesh( [ 0.95, 0.94, 0.9 ], [ 0.88, 0.82, 0.72 ], [ 0.72, 0.58, 0.42 ], [ 0.5, 0.36, 0.22 ], { glow: glow( 'teal', 81, [ 1, 1, 0.7, 0.2, 0, 0 ] ) } ) },
};

/** Spiny clump: domes set with short stout red spines, pale at the points. */
export const redspines: CoralNumbers = {
	name: 'redspines', form: 'cluster', room: 0.085, count: 16, size: [ 0.6, 1.2 ], fades: 0.35, splay: 1.05, loose: 0.12, mound: mound( [ 0.13, 0.2 ], 0.09 ), dress: [ dead ],
	member: {
		form: 'arms', body: 'dome', arms: 'spine', radius: [ 0.036, 0.046 ], column: 0.02, dome: 0.62, rows: 14, sides: 44, steps: 9, round: 7, vary: 0.13,
		rings: ( [ [ 0.98, 34, 1.5 ], [ 0.86, 31, 1.2 ], [ 0.73, 27, 0.92 ], [ 0.59, 22, 0.7 ], [ 0.44, 17, 0.48 ], [ 0.29, 11, 0.28 ], [ 0.12, 5, 0.1 ] ] as const ).map( ( [ at, count, out ] ) => ( { at, count, length: [ 0.03, 0.052 ] as const, thick: [ 0.0033, 0.0009 ] as const, out: [ out - 0.12, out + 0.14 ] as const, bend: { arc: - 0.7, wander: 0.1 }, foot: 0.3, tip: 0.45 } ) ),
	},
	surfaces: { dome: flesh( [ 0.4, 0.1, 0.08 ], [ 0.24, 0.045, 0.04 ], [ 0.13, 0.022, 0.022 ], [ 0.07, 0.014, 0.014 ] ), spine: flesh( [ 0.92, 0.74, 0.64 ], [ 0.72, 0.21, 0.15 ], [ 0.46, 0.055, 0.042 ], [ 0.17, 0.02, 0.02 ], { flesh: { share: 0.5, deep: 0.002 }, glow: glow( 'teal', 45 ) } ), mound: ROCK_SURFACES.rock, down },
};

/** Sea squirts: clear blue jars in a bunch, each with its two mouths, that hang from what they grow on. */
export const squirts: CoralNumbers = {
	name: 'squirts', form: 'cluster', room: 0.032, count: 60, size: [ 0.4, 1.15 ], fades: 0.3, splay: 1.1, loose: 0.16, mound: mound( [ 0.1, 0.18 ], 0.035, 0.03 ), dress: [ dead ],
	member: { form: 'vase', surface: 'jar', high: [ 0.06, 0.1 ], outline: [ [ 0, 0.05 ], [ 0.14, 0.09 ], [ 0.5, 0.19 ], [ 0.76, 0.17 ], [ 0.92, 0.095 ], [ 1, 0.105 ] ], wall: 0.35, deep: 0.55, ribs: { count: 14, high: 0.035 }, uneven: { count: 4, high: 0.1 }, bend: 0.6, rows: 30, sides: 56, lip: 0.45, hollow: 0.3, dark: 0.25, spout: { up: 0.62, size: 0.42, lean: 0.8 } },
	surfaces: { jar: flesh( [ 0.86, 0.9, 0.7 ], [ 0.34, 0.56, 0.86 ], [ 0.12, 0.3, 0.72 ], [ 0.05, 0.14, 0.44 ], { through: { share: 0.6, colour: [ 0.9, 1.05, 1.15 ] }, gloss: 0.12, shine: 1.1, flesh: { share: 0.6, deep: 0.006 }, glow: glow( 'cyan', 76 ) } ), mound: ROCK_SURFACES.rock, down },
};

/** Giant clam: folded valves agape, the flesh between them hung out over their rims, barred green and blue. */
export const clam: CoralNumbers = {
	name: 'clam', form: 'clam', shell: 'shell', flesh: 'mantle', long: [ 0.55, 0.85 ], high: 0.46, bulge: 0.15, folds: 4, wavy: 0.06, teeth: 0.034, gape: 0.23, scales: { count: 7, high: 0.03 }, out: 0.08, ruffles: { count: 13, high: 0.013 }, wave: 0.0088, sunk: 0.2,
	dress: [ { small: { form: 'tuft', ...DOWN }, kinds: 5, room: 0.0085, lean: 0, ages: [ 0.5, 1 ], size: [ 0.8, 1 ], vary: 0.4 } ],
	surfaces: { shell: { ages: [ [ 0.86, 0.85, 0.78 ], [ 0.7, 0.66, 0.54 ], [ 0.48, 0.43, 0.31 ], [ 0.28, 0.24, 0.155 ], [ 0.14, 0.125, 0.07 ], [ 0.085, 0.085, 0.05 ] ], gloss: 0.6, shine: 0.35, grain: { over: 0.0028, high: 0.0008, dark: 0.4 }, mottle: { age: 0.24, over: 0.02 } }, mantle: { ages: [ [ 0.6, 0.86, 0.6 ], [ 0.2, 0.6, 0.46 ], [ 0.05, 0.2, 0.24 ], [ 0.045, 0.055, 0.1 ], [ 0.024, 0.03, 0.055 ], [ 0.012, 0.014, 0.025 ] ], gloss: 0.28, shine: 0.8, flesh: { share: 0.65, deep: 0.006 }, grain: { over: 0.0018, high: 0.0003, dark: 0.25 }, mottle: { age: 0.06, over: 0.006 }, glow: glow( 'teal', 66, RING ) }, down },
};

/** Scallop: a great ribbed fan of a shell, half in the sand. */
export const scallop: CoralNumbers = {
	name: 'scallop', form: 'scallop', surface: 'shell', wide: [ 0.34, 0.5 ], bulge: 0.17, thick: 0.005, ribs: { count: 19, high: 0.034, uneven: 0.22 }, chipped: 0.8, rings: { count: 12, high: 0.0032 }, lean: [ 0.5, 0.95 ], sunk: 0.2,
	dress: [ { small: { form: 'tuft', ...DOWN }, kinds: 5, room: 0.007, lean: 0, ages: [ 0.8, 1 ], size: [ 0.5, 0.9 ], vary: 0.4 }, { cup: cup( 0.0026, 0.0028, { surface: 'shell', foot: 1.5, wall: 0.34, deep: 0.8, sides: 12, rim: 0.3, dark: 0.2 } ), kinds: 6, room: 0.026, lean: 0, ages: [ 0.3, 0.7 ], size: [ 0.5, 1.5 ], vary: 0.5 } ],
	surfaces: { shell: { ages: [ [ 0.86, 0.87, 0.88 ], [ 0.66, 0.68, 0.72 ], [ 0.46, 0.48, 0.55 ], [ 0.3, 0.29, 0.32 ], [ 0.17, 0.15, 0.11 ], [ 0.1, 0.095, 0.06 ] ], gloss: 0.45, shine: 0.6, grain: { over: 0.0022, high: 0.0004, dark: 0.3 }, mottle: { age: 0.2, over: 0.02 } }, down },
};

export const SOFT: Record<string, CoralNumbers> = { seafan, softbush, redcoral, whips, greytubes, olivetubes, pinkanemone, bluedaisies, bandedanemone, tubeanemone, featherstar, sealily, seapen, redspines, squirts, clam, scallop };

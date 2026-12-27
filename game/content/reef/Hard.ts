// The hard corals of the sea floor, as numbers: which way each grows is in packages/render/reef/.
//
// Sizes are those of the living ones, metres. Colours are linear reflectances in white light; the
// living skin is brown, ochre and olive, for what gives a coral its colour is the algae in its flesh,
// and only where it has just grown, before they have moved in, is it pale.
import type { CoralNumbers, Cup, ReefDress, ReefSurface } from '../../../packages/render/reef.ts';
import { FLESH, RIM, RING, glow } from './Glow.ts';
import { DOWN, ROCK_SURFACES } from './Rock.ts';

/** what grows over a coral once it has died: a brown-green down of algae, and a rosy crust under it */
const DEAD = [ [ 0.13, 0.115, 0.062 ], [ 0.085, 0.09, 0.052 ] ] as const;

type Colour = readonly [ number, number, number ];

/** a coral's colours, from its pale tips to its old parts; what is dead looks alike on all of them */
const ramp = ( tip: Colour, young: Colour, grown: Colour, old: Colour ): ReefSurface[ 'ages' ] => [ tip, young, grown, old, ...DEAD ];

export const skin = ( tip: Colour, young: Colour, grown: Colour, old: Colour, more: Partial<ReefSurface> = {} ): ReefSurface => ( {
	ages: ramp( tip, young, grown, old ), gloss: 0.55, shine: 0.35, flesh: { share: 0.35, deep: 0.004 }, grain: { over: 0.0016, high: 0.00035, dark: 0.35 }, mottle: { age: 0.06, over: 0.05 }, ...more,
} );

/** what stands on its dead parts */
export const dead: ReefDress = { small: { form: 'tuft', ...DOWN }, kinds: 5, room: 0.0062, lean: 0, ages: [ 0.8, 1 ], size: [ 1, 1 ], vary: 0.4 };
export const down = ROCK_SURFACES.down;

export const cup = ( radius: number, length: number, more: Partial<Cup> = {} ): Cup => ( { surface: 'skin', radius, length, foot: 0.85, wall: 0.36, deep: 0.55, sides: 9, ...more } );

/** Staghorn: long tapering horns that part at wide angles, each ending in one pale cup. */
export const staghorn: CoralNumbers = {
	name: 'staghorn', form: 'thicket', surface: 'skin', cell: 0.0024, blend: 0.0035,
	reach: [ 0.32, 0.44 ], height: [ 0.36, 0.48 ], ragged: 0.35, foot: { radius: 0.12, height: 0.04 }, stems: [ 13, 17 ], splay: 1.15,
	radius: { tip: 0.0036, grown: 0.0092, over: 0.11 }, between: [ 0.045, 0.09 ], angle: [ 0.75, 1.15 ], orders: 6, rises: 2, parts: 0.5, wander: 0.28, room: 0.036, pale: 0.035, alive: 0.24,
	dress: [
		{ cup: cup( 0.00135, 0.0034, { lip: 0.5, foot: 0.95 } ), kinds: 6, room: 0.004, lean: 0.85, ages: [ 0, 0.72 ], size: [ 0.85, 1.05 ] },
		{ cup: cup( 0.0009, 0.0008, { deep: 0.9, foot: 1.2 } ), kinds: 4, room: 0.0062, lean: 0.2, ages: [ 0, 0.72 ] },
		dead,
	],
	tip: cup( 1.02, 1.1, { foot: 1, wall: 0.45, deep: 0.5, rim: 0.05, sides: 12, vary: 0.06 } ),
	surfaces: { skin: skin( [ 0.72, 0.66, 0.5 ], [ 0.44, 0.32, 0.155 ], [ 0.3, 0.195, 0.078 ], [ 0.17, 0.115, 0.05 ], { forms: [ ramp( [ 0.62, 0.7, 0.44 ], [ 0.31, 0.385, 0.16 ], [ 0.19, 0.25, 0.09 ], [ 0.11, 0.145, 0.054 ] ), ramp( [ 0.44, 0.53, 0.84 ], [ 0.25, 0.3, 0.42 ], [ 0.17, 0.19, 0.235 ], [ 0.11, 0.115, 0.125 ] ) ], glow: glow( 'cyan', 81 ) } ), down },
};

/** Finger coral: blunt fingers side by side on one mound, each by itself, all as high as they can stand. */
export const fingers: CoralNumbers = {
	name: 'fingers', form: 'thicket', surface: 'skin', cell: 0.0034, blend: 0.0024,
	reach: [ 0.26, 0.34 ], height: [ 0.27, 0.36 ], ragged: 0.55, foot: { radius: 0.17, height: 0.075 }, stems: [ 74, 90 ], splay: 0.95,
	radius: { tip: 0.0108, grown: 0.0126, over: 0.06 }, between: [ 0.08, 0.15 ], angle: [ 0.5, 0.8 ], orders: 1, rises: 1.7, parts: 0.7, wander: 0.24, room: 0.034, pale: 0.02, alive: 0.2,
	lumps: [ { over: 0.026, high: 0.0012 }, { over: 0.008, high: 0.0005 } ],
	dress: [ { cup: cup( 0.0011, 0.0011, { deep: 0.8, foot: 1.25, wall: 0.4 } ), kinds: 5, room: 0.0036, lean: 0.35, ages: [ 0, 0.72 ] }, dead ],
	surfaces: { skin: skin( [ 0.6, 0.64, 0.3 ], [ 0.37, 0.41, 0.14 ], [ 0.25, 0.285, 0.088 ], [ 0.145, 0.165, 0.055 ], { forms: [ ramp( [ 0.72, 0.56, 0.31 ], [ 0.47, 0.31, 0.125 ], [ 0.32, 0.195, 0.072 ], [ 0.18, 0.11, 0.046 ] ), ramp( [ 0.6, 0.53, 0.68 ], [ 0.37, 0.3, 0.43 ], [ 0.25, 0.195, 0.29 ], [ 0.145, 0.11, 0.155 ] ) ], flesh: { share: 0.5, deep: 0.007 }, glow: glow( 'green', 60 ) } ), down },
};

/** Table coral: one wide sheet on a stalk, its upper side a lawn of short upright branchlets, its rim pale. */
export const table: CoralNumbers = {
	name: 'table', form: 'plate', surface: 'skin', cell: 0.0045, blend: 0.006,
	sheets: [ 2, 3 ], reach: [ 0.5, 0.62 ], spread: { sector: 2 * Math.PI, start: 0.03, room: 0.021, step: 0.022, loose: 0.75 }, radius: { rim: 0.0048, grown: 0.0095, over: 0.12 },
	lobes: [ { count: 3, depth: 0.2 }, { count: 7, depth: 0.13 }, { count: 17, depth: 0.05 } ], rise: [ 0.06, 0.16 ], curl: 1.6, wave: { count: 3, height: 0.035 },
	stand: { up: [ 0.13, 0.22 ], out: 0.14, apart: 0.11 }, stalk: [ 0.07, 0.034 ], pale: 0.035, alive: 0.75, dead: { share: 0.16, over: 0.16 }, lumps: [ { over: 0.05, high: 0.004 } ], dress: [ dead ],
	lawn: { kinds: 24, room: 0.0098, length: 0.021, radius: [ 0.0034, 0.0022 ], lean: 1.15, forked: 0.35, cup: cup( 0.0011, 0.0026, { lip: 0.5, foot: 0.95 } ), cups: [ 6, 5 ] },
	surfaces: { skin: skin( [ 0.74, 0.69, 0.45 ], [ 0.5, 0.41, 0.19 ], [ 0.33, 0.255, 0.1 ], [ 0.18, 0.135, 0.06 ], { forms: [ ramp( [ 0.66, 0.74, 0.55 ], [ 0.35, 0.44, 0.25 ], [ 0.225, 0.295, 0.145 ], [ 0.13, 0.158, 0.08 ] ), ramp( [ 0.6, 0.71, 0.8 ], [ 0.34, 0.42, 0.48 ], [ 0.21, 0.26, 0.3 ], [ 0.125, 0.142, 0.155 ] ), ramp( [ 0.78, 0.63, 0.42 ], [ 0.5, 0.33, 0.155 ], [ 0.34, 0.205, 0.088 ], [ 0.18, 0.112, 0.052 ] ) ], glow: glow( 'moon', 36, RIM, { place: true } ) } ), down },
};

/** Elkhorn: broad flat palms that rise and part, their rims ending in blunt fingers. */
export const elkhorn: CoralNumbers = {
	name: 'elkhorn', form: 'plate', surface: 'skin', cell: 0.005, blend: 0.011,
	sheets: [ 8, 11 ], reach: [ 0.36, 0.62 ], spread: { sector: 1.5, start: 0.12, room: 0.024, step: 0.026, loose: 0.7 }, radius: { rim: 0.0072, grown: 0.0125, over: 0.2 },
	lobes: [ { count: 5, depth: 0.32 }, { count: 13, depth: 0.14 } ], rise: [ 0.02, 0.22 ], curl: 1.8, wave: { count: 2.4, height: 0.05 },
	stand: { up: [ 0.08, 0.12 ], out: 0.09, apart: 0.04 }, palms: { tilt: [ 0.25, 1 ], cup: 0.25 }, stalk: [ 0.045, 0.03 ], pale: 0.022, alive: 0.62, dead: { share: 0.08, over: 0.12 },
	dress: [ { cup: cup( 0.0012, 0.0026, { lip: 0.45, foot: 0.95 } ), kinds: 6, room: 0.0046, lean: 0.8, ages: [ 0, 0.72 ], size: [ 0.8, 1.05 ] }, dead ],
	surfaces: { skin: skin( [ 0.7, 0.58, 0.33 ], [ 0.44, 0.295, 0.105 ], [ 0.32, 0.2, 0.066 ], [ 0.18, 0.115, 0.045 ], { forms: [ ramp( [ 0.6, 0.67, 0.37 ], [ 0.32, 0.37, 0.135 ], [ 0.215, 0.255, 0.082 ], [ 0.125, 0.145, 0.05 ] ) ], glow: glow( 'teal', 66 ) } ), down },
};

/** Brain coral: one ball, its walls winding over it with deep dark valleys between. */
export const brain: CoralNumbers = {
	name: 'brain', form: 'ball', surface: 'skin', cell: 0.0036, radius: [ 0.2, 0.3 ], tall: [ 0.6, 0.78 ], sunk: 0.24, lumps: [ { over: 0.32, high: 0.035 }, { over: 0.13, high: 0.01 } ],
	pattern: { kind: 'winding', wave: 0.037, high: 0.024, lean: - 0.34, swell: 0.0042, round: 0.0074, groove: 0.66, septa: { fin: { surface: 'skin', long: 0.0066, wide: 0.001, high: 0.0007, round: 0.0062 }, room: 0.0019 } }, worn: 0.1, ages: [ 0.16, 0.74 ], dress: [ dead ],
	surfaces: { skin: skin( [ 0.56, 0.55, 0.33 ], [ 0.36, 0.33, 0.165 ], [ 0.21, 0.2, 0.1 ], [ 0.085, 0.098, 0.05 ], { forms: [ ramp( [ 0.6, 0.48, 0.32 ], [ 0.4, 0.275, 0.155 ], [ 0.25, 0.16, 0.09 ], [ 0.1, 0.078, 0.047 ] ) ], flesh: { share: 0.55, deep: 0.006 }, glow: glow( 'green', 60, RING ) } ), down },
};

/** Star coral: a ball packed with thick pale rings, each with a dark floor. */
export const stars: CoralNumbers = {
	name: 'stars', form: 'ball', surface: 'skin', cell: 0.0045, radius: [ 0.19, 0.28 ], tall: [ 0.72, 0.9 ], sunk: 0.28, lumps: [ { over: 0.36, high: 0.022 }, { over: 0.1, high: 0.004 } ],
	pattern: { kind: 'rings', cup: cup( 0.0125, 0.0115, { foot: 0.93, wall: 0.6, deep: 0.42, sides: 28, septa: { count: 22, high: 0.3 }, rim: 0.2, hollow: 0.14, dark: 0.45, vary: 0.05 } ), kinds: 9, room: [ 0.015, 0.034 ], gap: 0.0009 }, worn: 0, ages: [ 0.42, 0.8 ], dress: [ dead ],
	surfaces: { skin: skin( [ 0.5, 0.54, 0.5 ], [ 0.33, 0.37, 0.335 ], [ 0.19, 0.215, 0.185 ], [ 0.07, 0.08, 0.068 ], { forms: [ ramp( [ 0.56, 0.52, 0.31 ], [ 0.375, 0.325, 0.165 ], [ 0.225, 0.19, 0.092 ], [ 0.08, 0.07, 0.042 ] ) ], flesh: { share: 0.4, deep: 0.004 }, mottle: { age: 0.12, over: 0.03 }, glow: glow( 'teal', 85, RING ) } ), down },
};

/** Rose coral: thin sheets round one another, their rims pale and folded. */
export const rose: CoralNumbers = {
	name: 'rose', form: 'sheets', surface: 'skin', layout: { kind: 'rose', sheets: [ 12, 15 ], sector: [ 2.5, 4.4 ], foot: 0.01, gap: 0.0072, reach: [ 0.1, 0.32 ], lean: [ 0.16, 1.22 ] }, cell: 0.004, thick: [ 0.0075, 0.0028 ], rim: 0.0034,
	folds: [ { over: 0.27, high: 0.021, late: 1.6 }, { over: 0.1, high: 0.0105, late: 2.6 }, { over: 0.041, high: 0.0036, late: 4.5 } ], ragged: [ { over: 0.13, deep: 0.03 }, { over: 0.036, deep: 0.009 }, { over: 0.012, deep: 0.003 } ], pale: 0.011, alive: 0.29, ridges: 0.0034,
	lumps: [ { over: 0.016, high: 0.0007 } ], dress: [ { cup: cup( 0.0013, 0.0011, { deep: 0.9, foot: 1.35, sides: 8 } ), kinds: 4, room: 0.0066, lean: 0, ages: [ 0.16, 0.72 ] }, dead ],
	surfaces: { skin: skin( [ 0.68, 0.7, 0.68 ], [ 0.24, 0.215, 0.155 ], [ 0.135, 0.112, 0.072 ], [ 0.08, 0.066, 0.043 ], { forms: [ ramp( [ 0.66, 0.74, 0.58 ], [ 0.2, 0.275, 0.135 ], [ 0.11, 0.158, 0.072 ], [ 0.066, 0.09, 0.045 ] ), ramp( [ 0.72, 0.67, 0.77 ], [ 0.25, 0.205, 0.28 ], [ 0.145, 0.115, 0.165 ], [ 0.085, 0.07, 0.096 ] ) ], lines: { high: 0.0005, dark: 0.16 }, mottle: { age: 0.12, over: 0.035 }, glow: glow( 'cyan', 76 ) } ), down },
};

/** Striped lips: short folds of thick flesh side by side, barred white and blue like a giant clam's mantle. */
export const lips: CoralNumbers = {
	name: 'lips', form: 'sheets', surface: 'skin', layout: { kind: 'lips', lips: [ 2, 3 ], long: [ 0.24, 0.36 ], high: [ 0.13, 0.17 ], apart: 0.1, lean: 0.5 }, cell: 0.0018, thick: [ 0.034, 0.024 ], rim: 0.03,
	folds: [ { over: 0.15, high: 0.052, late: 1 }, { over: 0.06, high: 0.007, late: 2 } ], ragged: [ { over: 0.12, deep: 0.022 }, { over: 0.03, deep: 0.003 } ], pale: 0.009, alive: 9, stripes: { over: 0.0135, wander: 0.9, share: 0.52, parts: 0.055, high: 0.0022, ages: [ 0.12, 0.72 ] },
	lumps: [ { over: 0.02, high: 0.0014 }, { over: 0.006, high: 0.0005 } ],
	surfaces: { skin: { ages: [ [ 0.74, 0.77, 0.75 ], [ 0.5, 0.57, 0.6 ], [ 0.15, 0.22, 0.36 ], [ 0.042, 0.07, 0.19 ], [ 0.024, 0.036, 0.11 ], [ 0.015, 0.02, 0.06 ] ], gloss: 0.5, shine: 0.5, flesh: { share: 0.7, deep: 0.006 }, grain: { over: 0.0026, high: 0.0007, dark: 0.3 }, mottle: { age: 0.1, over: 0.012 }, glow: glow( 'blue', 66, RING ) } },
};

/** Winding ribbon: two fleshy lips with a groove between them, folded back and forth over a mound. */
export const ribbon: CoralNumbers = {
	name: 'ribbon', form: 'sheets', surface: 'skin', layout: { kind: 'ribbon', round: [ 0.17, 0.27 ], mound: 0.11, apart: 0.032, high: 0.034, wide: 0.026, groove: 0.45 }, cell: 0.0014, thick: [ 0, 0 ], rim: 0,
	folds: [ { over: 0.045, high: 0.004, late: 1 } ], ragged: [], pale: 1, alive: 9, ridges: 0.0024, lumps: [ { over: 0.008, high: 0.0007 } ], dress: [ dead ],
	surfaces: { skin: skin( [ 0.6, 0.63, 0.31 ], [ 0.36, 0.415, 0.135 ], [ 0.17, 0.225, 0.062 ], [ 0.07, 0.1, 0.032 ], { flesh: { share: 0.6, deep: 0.006 }, gloss: 0.45, lines: { high: 0.0004, dark: 0.16 }, grain: { over: 0.003, high: 0.0007, dark: 0.3 }, mottle: { age: 0.16, over: 0.03 }, glow: glow( 'green', 70, RING ) } ), down },
};

/** Mushroom plates: round discs one over another, ridged like the under side of a cap, a fringe of fine teeth round each. */
export const discs: CoralNumbers = {
	name: 'discs', form: 'cluster', room: 0.15, count: 8, size: [ 0.55, 1.15 ], fades: 0.35, splay: 0.75, loose: 0.1, mound: { surface: 'mound', radius: [ 0.13, 0.19 ], height: 0.1, cell: 0.006, lumps: { over: 0.05, high: 0.012 }, age: 0.93 }, dress: [ dead ],
	member: {
		form: 'arms', body: 'skin', arms: 'tooth', radius: [ 0.085, 0.13 ], column: 0.05, dome: - 0.12, wave: { count: 2, high: 0.075 }, ridges: { count: 84, high: 0.017 },
		rings: [ { at: 0.985, count: 72, length: [ 0.015, 0.031 ], thick: [ 0.0031, 0.0012 ], out: [ 1.25, 1.6 ], bend: { arc: - 0.4, wander: 0.2 }, foot: 0.1, tip: 0.35 }, { at: 0.955, count: 58, length: [ 0.009, 0.019 ], thick: [ 0.0026, 0.0012 ], out: [ 0.8, 1.15 ], bend: { arc: - 0.2, wander: 0.2 }, foot: 0.1, tip: 0.35 } ],
		rows: 26, sides: 336, steps: 6, round: 6, vary: 0.1,
	},
	surfaces: { skin: skin( [ 0.64, 0.65, 0.57 ], [ 0.43, 0.44, 0.36 ], [ 0.27, 0.275, 0.205 ], [ 0.13, 0.13, 0.088 ], { flesh: { share: 0.45, deep: 0.005 }, mottle: { age: 0.2, over: 0.025 } } ), tooth: skin( [ 0.88, 0.8, 0.8 ], [ 0.76, 0.62, 0.64 ], [ 0.5, 0.42, 0.46 ], [ 0.25, 0.24, 0.27 ], { flesh: { share: 0.6, deep: 0.003 }, glow: glow( 'cyan', 85, FLESH ) } ), mound: ROCK_SURFACES.rock, down },
};

/** Crowned tubes: a bunch of ribbed green tubes, a ring of white beads round each mouth. */
export const crowns: CoralNumbers = {
	name: 'crowns', form: 'cluster', room: 0.037, count: 80, size: [ 0.5, 1.1 ], fades: 0.4, splay: 1, loose: 0.1, mound: { surface: 'mound', radius: [ 0.09, 0.15 ], height: 0.06, cell: 0.005, lumps: { over: 0.04, high: 0.008 }, age: 0.93 }, dress: [ dead ],
	member: {
		form: 'vase', surface: 'skin', high: [ 0.1, 0.16 ], outline: [ [ 0, 0.15 ], [ 0.3, 0.135 ], [ 0.8, 0.152 ], [ 1, 0.18 ] ], wall: 0.34, deep: 0.45, ribs: { count: 26, high: 0.05 }, uneven: { count: 3, high: 0.06 }, bend: 0.4, rows: 30, sides: 104, lip: 0.2, hollow: 0.2, dark: 0.35,
		crown: { surface: 'bead', count: 17, rings: 2, length: [ 0.007, 0.011 ], thick: [ 0.0021, 0.0019 ], bead: 1.95, out: [ 0.25, 1.15 ], bend: { arc: 0.2 }, foot: 0.25, tip: 0.4 },
	},
	surfaces: { skin: skin( [ 0.5, 0.58, 0.32 ], [ 0.25, 0.36, 0.125 ], [ 0.125, 0.215, 0.06 ], [ 0.06, 0.1, 0.033 ], { flesh: { share: 0.5, deep: 0.006 }, gloss: 0.5, mottle: { age: 0.2, over: 0.018 } } ), bead: skin( [ 0.9, 0.92, 0.88 ], [ 0.76, 0.83, 0.83 ], [ 0.46, 0.57, 0.62 ], [ 0.22, 0.3, 0.34 ], { flesh: { share: 0.8, deep: 0.003 }, gloss: 0.3, glow: glow( 'cyan', 91, FLESH ) } ), mound: ROCK_SURFACES.rock, down },
};

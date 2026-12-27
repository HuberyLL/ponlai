// Dragons ( 龙 ): a sculpted Chinese dragon's head with bared teeth, a viper's trunk drawn out, a monitor's legs and feet, a stag's antlers, whiskers, a mane along the whole back. One body, three coats:
// the azure one of the east, a black one, the yellow one of the middle.
import { MANE, type Coat, type EyeLook, type Fur, type Creature, type Leather, type PlateShape, type Scales, type HornLook, type Tone, type Trail, type Triple } from '../../../../packages/render/creatures.ts';
import { STUFFS } from '../Coats.ts';
import type { Beam, Form, Snake, Soarer } from '../Figure.ts';
import { HORNS, TONES } from '../Palette.ts';

const BARBEL = 14;
/** A spike from its root along a way, bent back to its tip. */
const spike = ( [ x, y, z ]: Triple, [ a, b, c ]: Triple, r: number, back = 0.3 ): Beam => ( { path: [ - 0.2, 0.3, 0.7, 1 ].map( ( t ): Triple => [ x + a * t, y + b * t, z + c * t - back * Math.hypot( a, b, c ) * t * t ] ), r: [ r, 0.85 * r, 0.45 * r, 0.06 * r ] } );

/** What stands and hangs on the sculpted head, told on it: a stag's antlers, spikes behind the jaw, a whisker to each side. Any beast with that head may wear them. */
export const ANTLERS: NonNullable<Form['horns']>[ number ] = { of: 'dragon', stuff: 'antler', bone: 'head', cell: 0.24, furrow: 0.16, many: 7, long: 5, burr: 0.14, at: 0.1, beams: [
	{ path: [ [ 3.3, 3.2, - 8.2 ], [ 4, 6, - 10 ], [ 5.6, 9.5, - 14 ], [ 7.4, 12.5, - 19.5 ], [ 8.8, 17, - 24 ], [ 8.6, 22, - 26.5 ] ], r: [ 1.2, 1.1, 0.95, 0.76, 0.52, 0.08 ] },
	{ path: [ [ 3.9, 5.4, - 9.6 ], [ 3.7, 8, - 7.6 ], [ 4, 10.6, - 6.4 ], [ 4.4, 12.6, - 6.8 ] ], r: [ 0.74, 0.58, 0.38, 0.07 ] },
	{ path: [ [ 5.7, 9.6, - 14.1 ], [ 6.4, 13, - 13.2 ], [ 6.8, 16.4, - 13.4 ], [ 6.4, 19, - 14.6 ] ], r: [ 0.7, 0.58, 0.4, 0.07 ] },
	{ path: [ [ 7.5, 12.7, - 19.8 ], [ 9.8, 14.6, - 19 ], [ 11.6, 17.6, - 19.6 ], [ 12, 20.4, - 21 ] ], r: [ 0.62, 0.5, 0.34, 0.06 ] },
	{ path: [ [ 8.5, 15.8, - 23 ], [ 10.4, 17, - 26 ], [ 11.8, 19.4, - 28.4 ] ], r: [ 0.5, 0.36, 0.06 ] },
] };
export const SPIKES: NonNullable<Form['horns']>[ number ] = { of: 'dragon', stuff: 'spike', bone: 'head', cell: 0.16, furrow: 0.2, beams: [ spike( [ 4.4, - 0.6, 3.4 ], [ 0.9, 1.5, - 1 ], 0.42 ), spike( [ 4.7, - 0.3, 1.6 ], [ 1, 1.3, - 1.2 ], 0.36 ), spike( [ 7.2, - 4.6, - 1.6 ], [ 2, 0.3, - 1.6 ], 0.5 ), spike( [ 7.6, - 6.4, - 3.4 ], [ 2, - 0.3, - 2 ], 0.46 ) ] };
export const WHISKER: NonNullable<Form['limbs']>[ number ] = { of: 'dragon', name: 'barbel', parent: 'head', from: [ 4.3, - 8.5, 11.7 ], way: [ 1, 0.1, 0 ], rest: [ 0.62, 0.2, - 0.76 ], long: 46, links: BARBEL, r: [ 0.4, 0.35, 0.32, 0.3, 0.28, 0.26, 0.24, 0.22, 0.2, 0.18, 0.16, 0.13, 0.1, 0.07, 0.03 ], hole: 0.42, step: 0.3 };

/** What all of them are made of; the horns and the whiskers are told on the sculpted head. */
const BODY: Form = {
	parts: { head: 'dragon', trunk: 'viper', fore: 'monitor', hind: 'monitor' }, long: { trunk: 1.1, neck: 1.15, tail: 2 }, grow: { head: 1.55, legs: 1.8 }, at: { fore: 0.08, hind: 0.86 },
	line: { neck: [ 20, 34 ], trunk: [ - 4, 6 ], tail: [ 4, 16 ] }, cell: 4, melt: 0.9, eyes: { size: 1.12, long: 1.4, open: 0.48, proud: 0.26, slant: 17 },
	fins: { crest: { on: [ [ 'nape', 0.75 ], [ 'vent', 0.8 ] ], at: 0, many: 58, thick: 5, spine: 1, cut: 0.62, curl: 14, sunk: 0.16, rays: [ [ 0, 30, 58 ], [ 0.12, 78, 50 ], [ 0.5, 88, 52 ], [ 0.85, 64, 56 ], [ 1, 20, 64 ] ] } },
	horns: [ ANTLERS, SPIKES ], limbs: [ WHISKER ],
};

export const PLATE: PlateShape = { over: 1.2, across: 1.05, root: 0.72, belly: 0.5, point: 0.25, arch: 0.07, keel: 0.03, thick: 0.05, lift: 3 };
export const SCALE: PlateShape = { over: 1.6, across: 1.12, root: 0.6, belly: 0.46, point: 0.6, arch: 0.05, keel: 0.09, thick: 0.05, lift: 6 };
const SCALES: Omit<Scales, 'paint' | 'tones'> = {
	broad: 0.92, sag: 0.04, wild: 1.1, rough: 0.42, metal: 0.1, film: [ 470, 500 ],
	shapes: [ [ 5, PLATE ], [ 12, SCALE ], [ 22, { ...SCALE, over: 1.8, across: 1.18, point: 0.42 } ] ],
	where: [ { on: [ 'neck', 'trunk', 'tail', 'fore', 'hind' ], soft: 0.01, ragged: 0 }, { on: 'head', along: [ 1.42, 2 ], soft: 0.14, ragged: 0.14, grain: 0.004 } ],
	long: { nose: 4.4, lip: 4.6, chin: 5, bridge: 6, face: 6, brow: 6, crown: 9, cheek: 9, jowl: 9, jaw: 8, throat: 12, nape: 16, ruff: 19, bib: 19, back: 21, rump: 21, flank: 20, breast: 23, belly: 27, arm: 15, elbow: 12, foreleg: 10, forefoot: 7, thigh: 17, knee: 13, shank: 10, hindfoot: 7, tailRoot: 21, tail: 16, tailTip: 9, barbel: 3.6, barbelTip: 2 },
};

const FUR: Fur = {
	sort: MANE, only: true, sag: 0, long: { back: 110, nape: 170, crown: 130, chin: 90, tail: 120, arm: 80, elbow: 90, thigh: 80, knee: 70 },
	tufts: [
		// ( a crest of hair from between its antlers down the neck, locks that stream back from its cheeks, a beard, a plume at the tail's end, tassels at its elbows and its knees )
		{ where: { on: 'head', along: [ 1.5, 2 ], high: [ 0.72, 1 ], soft: 0.06 }, long: 360, aside: 0.3, hang: 0.12, but: { lift: 0.42, wild: 0.8, lock: 1.4 } },
		{ where: { on: 'neck', along: [ 0, 1.4 ], high: [ 0.86, 1 ], soft: 0.04 }, long: 300, aside: 0.4, hang: 0.13, but: { lift: 0.46, wild: 0.8, lock: 1.4 } },
		{ where: { on: 'head', along: [ 1.66, 2 ], high: [ - 0.35, 0.3 ], soft: 0.06 }, long: 300, aside: 0.12, hang: 0.13, but: { lift: 0.2, lock: 1.6 } },
		{ where: { on: 'tail', along: [ 0.8, 1 ], soft: 0.08 }, long: 460, hang: 0.1, but: { lift: 0.36, lock: 1.4, wild: 0.8 } },
		{ where: { on: 'head', of: 'jaw', near: [ 'chin', 44 ], high: [ - 1, - 0.8 ], soft: 0.08 }, long: 210, hang: 0.4, but: { lift: 0.9, wild: 0.7, lock: 1.3 } },
		{ where: { on: 'head', of: 'jaw', along: [ 0.9, 1.7 ], high: [ - 1, - 0.9 ], soft: 0.06 }, long: 130, hang: 0.3, but: { lift: 0.8, thick: 0.8 } },
		{ where: { on: [ 'fore', 'hind' ], along: [ 0.38, 0.48 ], soft: 0.02 }, long: 150, hang: 0.1, but: { lift: 0.6, thick: 0.7 } },
	],
};

/** Its face is bare: leather cracked as dry clay is, worn to the colour of the edges on all that stands out, dark in the hollows about the eyes and along the lips. */
export const bareFace = ( tones: { skin: Triple; pale: Triple; dark: Triple; edge: Triple } ): NonNullable<Creature[ 'flesh' ]> => ( { tones, paint: [
		{ tones: { skin: 1 } }, { tones: { pale: 1 }, where: { high: [ - 1, - 0.4 ], soft: 0.2 }, share: 0.75 },
		{ tones: { edge: 1 }, where: { on: 'head', high: [ 0.62, 1 ], soft: 0.2, ragged: 0.3, grain: 0.008 }, share: 0.8 }, { tones: { edge: 1 }, where: { on: 'head', along: [ 0, 0.22 ], soft: 0.14, ragged: 0.15, grain: 0.008 }, share: 0.7 }, { tones: { edge: 0.6, pale: 0.4 }, where: { on: 'head', along: [ 1.1, 2 ], high: [ - 0.5, 0.3 ], soft: 0.2, ragged: 0.4, grain: 0.01 }, share: 0.6 },
		{ tones: { dark: 1 }, where: { beside: [ 'eye', 1.6 ], soft: 0.35, ragged: 0.2, grain: 0.006 } }, { tones: { dark: 1 }, where: { beside: [ 'lip', 8 ], soft: 0.3, ragged: 0.2, grain: 0.006 }, share: 0.8 }, { tones: { pale: 1 }, where: { on: 'barbel' }, share: 0.6 },
	] } );
/** The whiskers as they hang in the air. */
export const WAVING: Trail = { bones: Array.from( { length: BARBEL }, ( _, i ) => `barbel${ i + 1 }` ), both: true, swing: [ 2.6, 1.1 ], damp: 0.55, weight: 0.5, hang: { way: [ 0.7, 0.2, - 0.6 ], mid: [ 0.4, 0.05, - 1 ], tip: [ 0.1, 0.2, - 1 ] }, sway: { far: [ 9, 9 ], often: 0.4, from: 0 } };

/** One of them by its colours: of its scales, its mane, the bare skin about its mouth and its eyes, its antlers. */
interface Look { plates: Record<string, Tone>; scales: Scales['paint']; mane: Coat['paint']; tones?: Record<string, Tone>; skin: Triple; pale: Triple; dark: Triple; edge: Triple; eyes: EyeLook; antler: HornLook }
const dragon = ( name: string, { plates, scales, mane, tones, skin, pale, dark, edge, eyes, antler }: Look ): Soarer => {

	const flesh = bareFace( { skin, pale, dark, edge } );
	const wet = ( colour: Triple, rough: number, w: number ): Leather => ( { colour, rough, wet: w } );
	return {
		name, thick: 0.64, body: BODY, scales: { ...SCALES, tones: { ...HORNS, ...plates }, paint: scales }, coat: { tones: { ...TONES, ...tones }, paint: mane, fur: FUR }, flesh, eyes,
		hide: { skin: { colour: skin, rough: 0.4, grain: [ 0.8, 1.5 ], creases: [ 0.7, 5 ], wet: 0.15 }, lid: wet( dark, 0.45, 0.3 ), fin: { colour: edge, rough: 0.42, wet: 0.1 }, mouth: wet( [ 0.2, 0.034, 0.03 ], 0.36, 0.8 ) },
		nose: 16,
		horn: { antler, spike: antler, tooth: STUFFS.tooth, claw: { tones: [ [ 0.05, 0.036, 0.028 ], [ 0.024, 0.018, 0.015 ], [ 0.016, 0.012, 0.011 ] ], rough: [ 0.34, 0.2 ] } },
		trails: [ WAVING ],
	};

};

export const AMBER: EyeLook = { iris: [ 0.62, 0.24, 0.015 ], inner: [ 0.86, 0.56, 0.08 ], broad: 0.96, pupil: [ 0.13, 0.84 ], white: [ 0.1, 0.05, 0.02 ], threads: 1.4 };
export const DARK_ANTLER: HornLook = { tones: [ [ 0.06, 0.045, 0.032 ], [ 0.1, 0.075, 0.05 ], [ 0.17, 0.13, 0.085 ], [ 0.42, 0.35, 0.24 ] ], furrow: 0.4, rough: [ 0.55, 0.3 ] };

export const DRAGONS: readonly Soarer[] = [
	// The azure dragon of the east ( 青龙 ): malachite and azurite, worn to bronze along the back, a belly like celadon, a mane of old gold.
	dragon( 'qinglong', {
		plates: {
			sea: { along: [ [ 0.004, 0.012, 0.012 ], [ 0.009, 0.034, 0.034 ], [ 0.016, 0.066, 0.064 ], [ 0.028, 0.1, 0.094 ], [ 0.12, 0.2, 0.17 ] ], vary: 0.5, lustre: 0.14 }, deep: { along: [ [ 0.004, 0.009, 0.013 ], [ 0.008, 0.025, 0.036 ], [ 0.013, 0.046, 0.064 ], [ 0.022, 0.072, 0.092 ], [ 0.09, 0.15, 0.16 ] ], vary: 0.45, lustre: 0.16 },
		},
		scales: [ { tones: { sea: 0.6, deep: 0.4 } }, { tones: { bronze: 0.75, sea: 0.25 }, where: { on: [ 'neck', 'trunk', 'tail' ], high: [ 0.6, 1 ], soft: 0.16, ragged: 0.2, grain: 0.02 }, share: 0.7 }, { tones: { shell: 0.6, celadon: 0.4 }, where: { high: [ - 1, - 0.5 ], soft: 0.08, ragged: 0.03 } } ],
		mane: [ { tones: { old: 0.85, umber: 0.15 } } ], tones: { old: { at: [ 0, 0.3, 0.7, 1 ], along: [ [ 0.03, 0.018, 0.009 ], [ 0.1, 0.055, 0.02 ], [ 0.3, 0.17, 0.055 ], [ 0.58, 0.4, 0.17 ] ], vary: 0.3 } },
		skin: [ 0.018, 0.056, 0.052 ], pale: [ 0.24, 0.26, 0.2 ], dark: [ 0.012, 0.018, 0.018 ], edge: [ 0.15, 0.115, 0.06 ], eyes: AMBER, antler: DARK_ANTLER,
	} ),
	// The black dragon ( 墨龙 ): scales like wet ink with a glint of copper at their edges, a grey belly, a mane gone white, eyes like embers.
	dragon( 'molong', {
		plates: {
			ink: { along: [ [ 0.004, 0.004, 0.005 ], [ 0.008, 0.009, 0.011 ], [ 0.014, 0.016, 0.019 ], [ 0.022, 0.025, 0.029 ], [ 0.1, 0.075, 0.055 ] ], vary: 0.35, lustre: 0.06 }, ember: { along: [ [ 0.006, 0.005, 0.005 ], [ 0.016, 0.011, 0.009 ], [ 0.034, 0.02, 0.014 ], [ 0.07, 0.036, 0.02 ], [ 0.24, 0.12, 0.055 ] ], vary: 0.3, lustre: 0.06 }, slate: { along: [ [ 0.02, 0.021, 0.023 ], [ 0.045, 0.047, 0.05 ], [ 0.085, 0.088, 0.09 ], [ 0.13, 0.133, 0.133 ], [ 0.24, 0.235, 0.22 ] ], vary: 0.26, lustre: 0.2 },
		},
		scales: [ { tones: { ink: 1 } }, { tones: { ember: 0.7, ink: 0.3 }, where: { on: [ 'neck', 'trunk', 'tail' ], high: [ 0.5, 1 ], soft: 0.2, ragged: 0.3, grain: 0.02 }, share: 0.75 }, { tones: { slate: 1 }, where: { high: [ - 1, - 0.5 ], soft: 0.08, ragged: 0.03 } } ],
		mane: [ { tones: { hoar: 0.9, umber: 0.1 } } ], tones: { hoar: { at: [ 0, 0.3, 0.7, 1 ], along: [ [ 0.05, 0.05, 0.054 ], [ 0.18, 0.18, 0.185 ], [ 0.46, 0.455, 0.45 ], [ 0.74, 0.73, 0.7 ] ], vary: 0.26 } },
		skin: [ 0.02, 0.021, 0.023 ], pale: [ 0.15, 0.148, 0.14 ], dark: [ 0.008, 0.008, 0.009 ], edge: [ 0.15, 0.095, 0.06 ],
		eyes: { ...AMBER, iris: [ 0.66, 0.1, 0.01 ], inner: [ 0.9, 0.36, 0.04 ] }, antler: { tones: [ [ 0.02, 0.018, 0.017 ], [ 0.035, 0.031, 0.028 ], [ 0.07, 0.06, 0.05 ], [ 0.34, 0.29, 0.22 ] ], furrow: 0.4, rough: [ 0.5, 0.26 ] },
	} ),
	// The yellow dragon of the middle ( 黄龙 ): scales of worn gold leaf over brown lacquer, an ivory belly, a mane nearly black, eyes of green jade.
	dragon( 'huanglong', {
		plates: {
			gilt: { along: [ [ 0.022, 0.012, 0.005 ], [ 0.08, 0.045, 0.014 ], [ 0.21, 0.125, 0.032 ], [ 0.33, 0.21, 0.058 ], [ 0.5, 0.37, 0.15 ] ], vary: 0.4, lustre: 0.15 }, lacquer: { along: [ [ 0.012, 0.007, 0.005 ], [ 0.036, 0.018, 0.009 ], [ 0.085, 0.04, 0.016 ], [ 0.14, 0.072, 0.026 ], [ 0.3, 0.19, 0.08 ] ], vary: 0.35, lustre: 0.15 },
		},
		scales: [ { tones: { gilt: 0.85, lacquer: 0.15 } }, { tones: { lacquer: 0.8, gilt: 0.2 }, where: { on: [ 'neck', 'trunk', 'tail' ], high: [ 0.45, 1 ], soft: 0.2, ragged: 0.35, grain: 0.02 }, share: 0.85 }, { tones: { shell: 0.5, pearl: 0.5 }, where: { high: [ - 1, - 0.5 ], soft: 0.08, ragged: 0.03 } } ],
		mane: [ { tones: { night: 0.9, umber: 0.1 } } ], tones: { night: { at: [ 0, 0.3, 0.7, 1 ], along: [ [ 0.008, 0.006, 0.005 ], [ 0.02, 0.012, 0.009 ], [ 0.055, 0.028, 0.016 ], [ 0.17, 0.085, 0.036 ] ], vary: 0.3 } },
		skin: [ 0.17, 0.105, 0.034 ], pale: [ 0.42, 0.34, 0.2 ], dark: [ 0.03, 0.017, 0.01 ], edge: [ 0.05, 0.028, 0.014 ],
		eyes: { ...AMBER, iris: [ 0.09, 0.32, 0.1 ], inner: [ 0.4, 0.62, 0.2 ] }, antler: { tones: [ [ 0.12, 0.09, 0.06 ], [ 0.2, 0.155, 0.1 ], [ 0.32, 0.26, 0.17 ], [ 0.56, 0.49, 0.36 ] ], furrow: 0.4, rough: [ 0.55, 0.3 ] },
	} ),
];

/**
 * The flood dragon ( 蛟 ): what a serpent becomes on its way to being a dragon. It has the head already, but no horns yet, only the buds of them, no legs and no mane, and it cannot leave the ground: it lies rolled up by the
 * water it came out of. Black and moss like the bed of a river, the white collar round its neck that the old books tell of, and all along its back a fin like an eel's.
 */
export const FLOOD_DRAGON: Snake = {
	name: 'jiaolong', thick: 0.44, rears: [ 34, 70, 88, 90, 74, 30 ], ring: 330,
	body: {
		parts: { head: 'dragon', trunk: 'viper' }, long: { trunk: 1.1, neck: 2.1, tail: 1.8 }, grow: { head: 1.5 }, line: { neck: [ 20, 34 ], trunk: [ - 4, 6 ], tail: [ 4, 16 ] }, lies: true, cell: 4, melt: 0.9,
		eyes: { size: 1.12, long: 1.4, open: 0.44, proud: 0.26, slant: 18 },
		fins: {
			crest: { on: [ [ 'nape', 0.06 ], [ 'vent', 0.96 ] ], at: 0, many: 130, thick: 3, spine: 1, cut: 0.34, curl: 10, sunk: 0.16, rays: [ [ 0, 40, 60 ], [ 0.05, 120, 46 ], [ 0.12, 150, 42 ], [ 0.24, 104, 50 ], [ 0.4, 80, 54 ], [ 0.8, 76, 56 ], [ 0.94, 96, 60 ], [ 1, 40, 70 ] ] },
			keel: { on: [ [ 'vent', 0.4 ], [ 'vent', 0.96 ] ], at: 180, many: 18, thick: 3, spine: 1, cut: 0.2, sunk: 0.16, rays: [ [ 0, 12, 60 ], [ 0.6, 58, 58 ], [ 0.88, 84, 60 ], [ 1, 34, 70 ] ] },
		},
		horns: [ { of: 'dragon', stuff: 'antler', bone: 'head', cell: 0.2, furrow: 0.2, many: 6, long: 4, burr: 0.1, at: 0.1, beams: [ { path: [ [ 3.3, 3, - 8 ], [ 3.8, 5.2, - 9.6 ], [ 4.3, 6.8, - 11.4 ], [ 4.6, 7.6, - 13 ] ], r: [ 1.4, 1.2, 0.86, 0.2 ] } ] }, SPIKES ], limbs: [ { ...WHISKER, long: 38 } ],
	},
	scales: {
		...SCALES, broad: 1.04, wild: 0.8, rough: 0.56, metal: 0, film: undefined, where: [ { on: [ 'neck', 'trunk', 'tail' ], soft: 0.01, ragged: 0 }, { on: 'head', along: [ 1.42, 2 ], soft: 0.14, ragged: 0.14, grain: 0.004 } ],
		tones: {
			...HORNS,
			silt: { along: [ [ 0.004, 0.004, 0.003 ], [ 0.008, 0.009, 0.006 ], [ 0.014, 0.017, 0.011 ], [ 0.024, 0.027, 0.017 ], [ 0.08, 0.082, 0.05 ] ], vary: 0.3, lustre: 0 },
			moss: { along: [ [ 0.007, 0.01, 0.005 ], [ 0.017, 0.026, 0.011 ], [ 0.033, 0.05, 0.019 ], [ 0.055, 0.077, 0.03 ], [ 0.15, 0.175, 0.085 ] ], vary: 0.3, lustre: 0 },
			clay: { along: [ [ 0.03, 0.024, 0.014 ], [ 0.075, 0.062, 0.036 ], [ 0.15, 0.125, 0.076 ], [ 0.21, 0.18, 0.115 ], [ 0.32, 0.28, 0.19 ] ], vary: 0.2, lustre: 0 },
			collar: { along: [ [ 0.12, 0.12, 0.095 ], [ 0.3, 0.3, 0.245 ], [ 0.47, 0.47, 0.39 ], [ 0.55, 0.55, 0.465 ], [ 0.62, 0.62, 0.54 ] ], vary: 0.1, lustre: 0.2 },
		},
		paint: [
			{ tones: { silt: 1 } },
			{ tones: { moss: 1 }, where: { high: [ - 0.5, 0.45 ], soft: 0.3, ragged: 0.3, grain: 0.012 }, share: 0.9 },
			{ tones: { clay: 1 }, where: { on: [ 'neck', 'trunk', 'tail' ], high: [ - 0.4, 0.8 ], soft: 0.05 }, spots: { apart: 250, size: 0.84, open: 0.8, uneven: 0.3, broken: 0.1 }, share: 0.75 },
			{ tones: { clay: 0.7, shell: 0.3 }, where: { high: [ - 1, - 0.52 ], soft: 0.08, ragged: 0.04 } },
			{ tones: { collar: 1 }, where: { on: 'neck', along: [ 0.4, 0.53 ], soft: 0.03, ragged: 0.05, grain: 0.03 } },
		],
	},
	flesh: bareFace( { skin: [ 0.03, 0.036, 0.022 ], pale: [ 0.24, 0.22, 0.15 ], dark: [ 0.01, 0.011, 0.008 ], edge: [ 0.12, 0.13, 0.065 ] } ),
	eyes: { iris: [ 0.1, 0.2, 0.05 ], inner: [ 0.5, 0.56, 0.14 ], broad: 0.96, pupil: [ 0.12, 0.86 ], white: [ 0.03, 0.035, 0.02 ], threads: 1.4 },
	hide: {
		skin: { colour: [ 0.03, 0.036, 0.022 ], rough: 0.36, grain: [ 0.8, 1.5 ], creases: [ 0.7, 5 ], wet: 0.5 }, lid: { colour: [ 0.01, 0.011, 0.008 ], rough: 0.4, wet: 0.5 },
		fin: { colour: [ 0.014, 0.016, 0.011 ], edge: [ 0.19, 0.045, 0.016 ], ray: 0.35, thin: 0.7, rough: 0.4, wet: 0.35 }, mouth: { colour: [ 0.2, 0.034, 0.03 ], rough: 0.36, wet: 0.8 },
	},
	horn: { antler: DARK_ANTLER, spike: DARK_ANTLER, tooth: STUFFS.tooth },
	// ( they hang, for here is no wind to carry them )
	trails: [ { ...WAVING, weight: 0.8, hang: { way: [ 0.8, 0.5, 0.1 ], mid: [ 0.55, - 0.5, - 0.55 ], tip: [ - 0.2, - 1, 0.3 ] } } ],
};

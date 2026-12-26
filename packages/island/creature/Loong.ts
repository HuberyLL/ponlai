// The dragon ( 龙, "horns like a deer's, a head like a camel's, a neck like a snake's, scales like a carp's, claws like an eagle's" ):
// fifteen metres of it, in scales like the inside of a shell with cinnabar flames down its flanks, a red mane along its whole
// back and a long plume at its tail. It goes through the air as an eel does through water. Its numbers are the units of
// the cat it was drawn out of ( tools/island/creature/measures/loong.mjs ).
import type { Kind, Look } from '../../render/creature/Creature.ts';
import { MANE } from '../../render/creature/Fur.ts';
import type { PlateShape, Scales } from '../../render/creature/Plates.ts';
import { FOUR_LEGS } from './FourLegs.ts';
import { FOX_HIDE } from './Fox.ts';
import { HORNS, TONES } from './Palette.ts';

const UNIT = 0.0032, SPINE = 16, NECK = 8, BARBEL = 14;

const PEBBLE: PlateShape = { over: 1.3, across: 1.02, root: 0.72, belly: 0.5, point: 0.1, arch: 0.09, keel: 0, thick: 0.07, lift: 4 };
const SCALE: PlateShape = { over: 1.75, across: 1.1, root: 0.6, belly: 0.46, point: 0.35, arch: 0.1, keel: 0, thick: 0.07, lift: 6 };
/** A carp's: broad and round, each over half the next. */
const CARP: PlateShape = { over: 1.95, across: 1.2, root: 0.55, belly: 0.5, point: 0.3, arch: 0.08, keel: 0.02, thick: 0.05, lift: 8 };

const SCALES: Scales = {
	tones: HORNS,
	// ( its face is bare; they begin at the cheeks and the brow )
	where: [ { on: 'head', along: [ 1.3, 2 ], soft: 0.12, ragged: 0.12, grain: 0.004 }, { on: [ 'neck', 'trunk', 'tail', 'ear' ], inner: false }, { on: [ 'fore', 'hind' ], along: [ 0, 0.94 ], soft: 0.03 } ],
	broad: 0.94, sag: 0.1, wild: 1.5, metal: 0.16, sheen: [ 0.86, 0.84, 0.76 ], rough: 0.36, film: [ 420, 520 ],
	shapes: [ [ 5, PEBBLE ], [ 10, SCALE ], [ 17, CARP ] ],
	long: {
		nose: 4.4, lip: 4.6, chin: 5, bridge: 5, face: 5, brow: 6, crown: 9, cheek: 8, jowl: 8, jaw: 7, throat: 11,
		nape: 15, ruff: 17, bib: 18, back: 18, rump: 18, flank: 22, breast: 22, belly: 24,
		arm: 15, elbow: 12, foreleg: 9, forefoot: 6, thigh: 16, knee: 12, shank: 9, hindfoot: 6,
		tailRoot: 18, tail: 14, tailTip: 8, earRoot: 6, ear: 5, earTip: 4, barbel: 3.6, barbelTip: 2,
	},
	paint: [
		{ tones: { pearl: 0.8, celadon: 0.2 } },
		{ tones: { celadon: 0.62, pearl: 0.38 }, where: { on: [ 'neck', 'trunk', 'tail' ], high: [ 0.45, 1 ], soft: 0.22 } },
		{ tones: { pearl: 1 }, where: { on: [ 'neck', 'trunk', 'tail' ], high: [ - 1, - 0.45 ], soft: 0.15 } },
		// flames of cinnabar: down from the mane on either side
		{ tones: { vermil: 0.9, pearl: 0.1 }, where: { on: [ 'neck', 'trunk', 'tail' ], high: [ 0.5, 0.86 ], soft: 0.05, ragged: 0.36, grain: 0.02 } },
		{ tones: { vermil: 0.7, celadon: 0.3 }, where: { on: [ 'fore', 'hind' ], along: [ 0.5, 0.95 ], soft: 0.14, ragged: 0.1 } },
		{ tones: { pearl: 0.8, shell: 0.2 }, where: { on: 'head' } },
		{ tones: { vermil: 0.8, pearl: 0.2 }, where: { on: 'head', along: [ 1.25, 2 ], high: [ - 0.2, 0.7 ], soft: 0.1, ragged: 0.2, grain: 0.01 } },
		{ tones: { bronze: 1 }, where: { on: [ 'neck', 'trunk', 'tail' ] }, share: 0.03 },
	],
};

/** Old gold in a dark ring. */
const EYE: Look = { iris: [ 0.3, 0.13, 0.015 ], inner: [ 0.62, 0.4, 0.07 ], broad: 0.84, pupil: [ 0.2, 0.62 ], white: [ 0.05, 0.03, 0.02 ], threads: 1.2 };

export const LOONG: Kind = {
	name: 'loong',
	unit: UNIT,
	scales: SCALES,
	coat: { tones: TONES, paint: [ { tones: { flare: 0.86, cinnabar: 0.14 } }, { tones: { ivory: 0.7, reed: 0.3 }, where: { on: 'head', along: [ 0, 0.8 ], high: [ - 1, 0 ] } } ], fur: {
		sort: MANE, only: true, sag: 0, long: { back: 110, nape: 170, crown: 130, chin: 90, tail: 120, arm: 80, elbow: 90, thigh: 80, knee: 70 },
		tufts: [
			{ where: { on: 'head', along: [ 1.3, 2 ], high: [ 0.55, 1 ], soft: 0.08 }, long: 340, aside: 0.3, hang: 0.14, but: { lift: 0.5, wild: 0.9, lock: 1.2 } },
			{ where: { on: 'head', along: [ 1.5, 2 ], high: [ - 0.8, 0.6 ], soft: 0.08 }, long: 260, aside: 0.2, hang: 0.16, but: { lift: 0.42, lock: 1.2 } },
			{ where: { on: 'neck', high: [ 0.72, 1 ], soft: 0.05 }, long: 290, aside: 0.4, hang: 0.16, but: { lift: 0.55, wild: 0.9, lock: 1.2 } },
			{ where: { on: 'trunk', high: [ 0.88, 1 ], soft: 0.03 }, long: 150, aside: 0.2, hang: 0.1, but: { lift: 0.75, wild: 1 } },
			{ where: { on: 'tail', high: [ 0.86, 1 ], soft: 0.04 }, long: 170, aside: 0.2, hang: 0.1, but: { lift: 0.7 } },
			{ where: { on: 'tail', along: [ 0.72, 1 ], soft: 0.1 }, long: 330, hang: 0.1, but: { lift: 0.5, lock: 1.2, wild: 0.9 } },
			// a beard; tufts that stream from its elbows and its knees
			{ where: { on: 'head', of: 'jaw', near: [ 'chin', 34 ], high: [ - 1, - 0.9 ], soft: 0.08 }, long: 170, hang: 0.4, but: { lift: 0.9, wild: 0.8 } },
			{ where: { on: 'head', of: 'jaw', along: [ 0.7, 1.7 ], high: [ - 1, - 0.86 ], soft: 0.08 }, long: 120, hang: 0.3, but: { lift: 0.8, thick: 0.7 } },
			{ where: { on: [ 'fore', 'hind' ], along: [ 0.36, 0.5 ], soft: 0.03 }, long: 120, hang: 0.1, but: { lift: 0.7, thick: 0.8 } },
		],
	} },
	eyes: EYE,
	// ( the bare face: white leather, red round the eyes and in flecks up the brow, grey in its folds and at the lips; the barbels red at their root )
	flesh: { tones: { white: [ 0.6, 0.55, 0.46 ], bone: [ 0.44, 0.38, 0.3 ], ash: [ 0.2, 0.17, 0.145 ], red: [ 0.4, 0.036, 0.018 ], dark: [ 0.06, 0.036, 0.03 ] }, paint: [
		{ tones: { bone: 1 } }, { tones: { white: 1 }, where: { on: 'head', high: [ - 0.4, 1 ], soft: 0.2 } }, { tones: { ash: 1 }, where: { on: 'head', along: [ 0, 0.3 ], soft: 0.14 }, share: 0.6 },
		{ tones: { red: 1 }, where: { on: 'head', beside: [ 'eye', 1.9 ], soft: 0.16, ragged: 0.22, grain: 0.006 }, share: 0.85 }, { tones: { red: 1 }, where: { on: 'head', line: [ [ 0.6, 0.7, 0.5 ], [ 2.2, 1.7, 0.6 ], [ 4.4, 2.4, 0.2 ] ], soft: 0.12, ragged: 0.2, grain: 0.006 }, share: 0.85 },
		{ tones: { red: 1 }, where: { on: 'head', line: [ [ - 0.8, - 0.9, 0.2 ], [ 1.4, - 1.7, 0.5 ], [ 4, - 1.6, 0.2 ] ], soft: 0.12, ragged: 0.2, grain: 0.006 }, share: 0.7 },
		{ tones: { dark: 1 }, where: { beside: [ 'eye', 1.2 ], soft: 0.06 } }, { tones: { ash: 0.6, dark: 0.4 }, where: { beside: [ 'lip', 7 ], soft: 0.14 }, share: 0.8 },
		{ tones: { red: 0.7, bone: 0.3 }, where: { on: 'barbel' } }, { tones: { ash: 1 }, where: { on: 'ear', inner: true } },
	] },
	hide: {
		...FOX_HIDE, skin: { colour: [ 0.44, 0.38, 0.3 ], rough: 0.46, grain: [ 0.7, 1.5 ], wet: 0.12 }, nose: { colour: [ 0.09, 0.05, 0.04 ], rough: 0.4, grain: [ 0.7, 1 ], wet: 0.3 }, lid: { colour: [ 0.03, 0.014, 0.012 ], rough: 0.4 },
		lip: { colour: [ 0.05, 0.016, 0.014 ], rough: 0.32, wet: 0.6 }, gum: { colour: [ 0.16, 0.04, 0.04 ], rough: 0.34, wet: 0.8 }, tongue: { colour: [ 0.4, 0.07, 0.05 ], rough: 0.36, wet: 0.8, grain: [ 0.6, 0.9 ] }, pad: { colour: [ 0.08, 0.05, 0.04 ], rough: 0.6 },
	},
	horn: {
		antler: { tones: [ [ 0.12, 0.09, 0.06 ], [ 0.2, 0.155, 0.105 ], [ 0.3, 0.24, 0.165 ], [ 0.5, 0.43, 0.32 ] ], furrow: 0.4, rough: [ 0.6, 0.36 ] },
		spike: { tones: [ [ 0.3, 0.2, 0.13 ], [ 0.48, 0.38, 0.27 ], [ 0.62, 0.54, 0.42 ] ], furrow: 0.6, rough: [ 0.5, 0.3 ] },
		tooth: { tones: [ [ 0.42, 0.3, 0.16 ], [ 0.62, 0.52, 0.36 ], [ 0.72, 0.66, 0.54 ] ], rough: [ 0.3, 0.2 ] },
		claw: { tones: [ [ 0.05, 0.036, 0.028 ], [ 0.024, 0.018, 0.015 ], [ 0.016, 0.012, 0.011 ] ], rough: [ 0.34, 0.2 ] },
	},
	build: { ...FOUR_LEGS, trunk: [ 'pelvis', ...Array.from( { length: SPINE }, ( _, k ) => `spine${ k + 1 }` ), 'chest' ], neck: Array.from( { length: NECK }, ( _, k ) => `neck${ k + 1 }` ), swells: { chest: [ 0.03, 0.02 ] } },
	acts: { still: { seconds: 1, loop: true, keys: [ [ 0, {} ] ] } },
	swims: { swim: { speed: 3.1 / UNIT, high: 4.6 / UNIT, winding: 2700, aside: 470, up: 200, bank: 26, rise: 30, ahead: 160, nose: 4, jaw: 15, legs: [ { held: [ - 48, 4, - 30, - 26 ], swing: [ 16, 10, 12, 10 ] }, { held: [ 0, - 6, - 30, - 26, - 24 ], swing: [ 6, 18, 12, 12, 10 ] } ], strokes: 2 } },
	trails: [ { bones: Array.from( { length: BARBEL }, ( _, i ) => `barbel${ i + 1 }` ), both: true, swing: [ 2.6, 1.1 ], damp: 0.55, weight: 0.5, hang: { way: [ 0.62, 0.3, - 0.6 ], mid: [ 0.5, 0.1, - 1 ], tip: [ 0.2, 0.5, - 1 ] }, sway: { far: [ 12, 12 ], often: 0.4, from: 0 } } ],
	breath: 0.14,
};

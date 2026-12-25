// The qilin ( 麒麟, Erya: "a deer's body, an ox's tail, one horn" ): a great deer's body in dark green scales on
// cloven hooves, a pale mane from between its antlers to the shoulders, a strip of it on down the back, a beard,
// and a scaled tail longer than its body that ends in a tuft. Its shoulder is 1.3 m high. Its numbers are the
// units of the goat it is made of ( tools/island/creature/measures/qilin.mjs ).
import type { Kind, Look } from '../../render/creature/Creature.ts';
import { MANE } from '../../render/creature/Fur.ts';
import type { PlateShape, Scales } from '../../render/creature/Plates.ts';
import { FOX_HIDE } from './Fox.ts';
import { FOUR_LEGS } from './FourLegs.ts';
import { gallop, hoofed, trot } from './Gaits.ts';
import { look } from './Acts.ts';
import { HORNS, TONES } from './Palette.ts';

const UNIT = 0.0019, TALL = 674;
export const LINKS = 9;

/** A pebble, as they stand on a face; a scale; and a leaf with a keel. */
const PEBBLE: PlateShape = { over: 1.3, across: 1.02, root: 0.72, belly: 0.5, point: 0.1, arch: 0.17, keel: 0, thick: 0.1, lift: 3 };
const SCALE: PlateShape = { over: 1.75, across: 1.08, root: 0.6, belly: 0.46, point: 0.45, arch: 0.11, keel: 0.03, thick: 0.075, lift: 7 };
const LEAF: PlateShape = { over: 2, across: 1.12, root: 0.5, belly: 0.42, point: 0.85, arch: 0.09, keel: 0.05, thick: 0.06, lift: 9 };

const SCALES: Scales = {
	tones: HORNS,
	// ( none in the hollow of its ears, and none from the knees and the hocks down )
	where: [ { on: [ 'head', 'neck', 'trunk', 'tail', 'barbel', 'ear' ], inner: false }, { on: [ 'fore', 'hind' ], along: [ 0, 0.6 ], soft: 0.05 } ],
	broad: 0.92, sag: 0.35, wild: 2.3, metal: 0.14, sheen: [ 0.42, 0.72, 0.6 ], rough: 0.5, film: [ 424, 468 ],
	shapes: [ [ 6, PEBBLE ], [ 9.5, SCALE ], [ 15, LEAF ] ],
	long: {
		nose: 5.5, lip: 5.5, chin: 6, bridge: 7, face: 7.5, brow: 9, crown: 12, cheek: 11, jaw: 8, throat: 11,
		nape: 11.5, ruff: 12, bib: 10.5, back: 12.5, rump: 13.5, flank: 14, breast: 11.5, belly: 11,
		arm: 12.5, elbow: 10, foreleg: 7.5, forefoot: 6.5, thigh: 13.5, knee: 11, shank: 8, hindfoot: 6.5,
		tailRoot: 12, tail: 10.5, tailTip: 8.5, earRoot: 6, ear: 5, earTip: 4, innerRoot: 5, innerEar: 5, innerTip: 4, barbel: 5.6, barbelTip: 3.6,
	},
	paint: [
		{ tones: { jade: 0.55, teal: 0.08, moss: 0.37 } },
		{ tones: { teal: 0.24, jade: 0.52, moss: 0.24 }, where: { on: [ 'neck', 'trunk' ], high: [ 0.35, 1 ], soft: 0.2 } },
		{ tones: { moss: 0.55, jade: 0.45 }, where: { on: [ 'trunk', 'fore', 'hind' ], high: [ - 1, - 0.35 ], soft: 0.2 }, share: 0.8 },
		{ tones: { shell: 0.8, bronze: 0.2 }, where: { on: [ 'neck', 'trunk' ], high: [ - 1, - 0.8 ], soft: 0.08 }, share: 0.85 },
		{ tones: { bark: 0.6, moss: 0.4 }, where: { on: [ 'fore', 'hind' ], along: [ 0.42, 1 ], soft: 0.12 } },
		{ tones: { moss: 0.62, jade: 0.26, bark: 0.12 }, where: { on: 'head' } },
		{ tones: { bark: 0.7, moss: 0.3 }, where: { on: 'head', along: [ 0, 0.5 ], soft: 0.14 } },
		{ tones: { bark: 0.8, moss: 0.2 }, where: { beside: [ 'eye', 2 ], soft: 0.14 }, share: 0.8 },
		{ tones: { shell: 0.55, moss: 0.45 }, where: { on: 'barbel' } },
		// ( here and there one of old bronze )
		{ tones: { bronze: 1 }, where: { on: [ 'neck', 'trunk', 'tail', 'hind', 'fore' ] }, share: 0.025 },
	],
};

/** The grey green of a still pool, gold round the pupil; an old, mild eye. */
const EYE: Look = { iris: [ 0.085, 0.105, 0.06 ], inner: [ 0.26, 0.19, 0.07 ], broad: 0.82, pupil: [ 0.4, 0.36 ], white: [ 0.03, 0.022, 0.018 ], threads: 1 };

export const QILIN: Kind = {
	name: 'qilin',
	unit: UNIT,
	scales: SCALES,
	coat: { tones: TONES, paint: [
		// ( the mane and the crest grey-brown with pale ends, the beard and what hangs below cream, the legs dark brown )
		{ tones: { reed: 0.76, ash: 0.12, umber: 0.12 } },
		{ tones: { ivory: 0.8, snow: 0.2 }, where: { on: [ 'neck', 'trunk', 'head' ], high: [ - 1, 0 ] } },
		{ tones: { umber: 0.75, smoke: 0.25 }, where: { on: [ 'fore', 'hind' ], along: [ 0.4, 1 ] } },
	], fur: {
		sort: MANE, only: true, sag: 0.4, long: { back: 60, belly: 60, nape: 120, bib: 90, crown: 80, chin: 60, foreleg: 12, shank: 12, tail: 60, ear: 10 },
		tufts: [
			// from between its antlers down the crest, falling to both sides; a strip of it, short and upright, on along the spine
			{ where: { on: 'head', along: [ 1.32, 2 ], high: [ 0.84, 1 ], soft: 0.07 }, long: 190, aside: 0.9, hang: 0.5, but: { lift: 1 } },
			{ where: { on: 'neck', high: [ 0.56, 1 ], soft: 0.08, ragged: 0.1 }, long: 250, aside: 1.2, hang: 0.72, but: { lift: 0.62, lock: 1.2, wild: 0.8 } },
			{ where: { on: 'trunk', high: [ 0.93, 1 ], soft: 0.03 }, long: 92, aside: 0.5, hang: 0.3, but: { lift: 0.8, thick: 0.8, wild: 1.1 } },
			{ where: { on: 'tail', along: [ 0, 0.94 ], high: [ 0.7, 1 ], soft: 0.07 }, long: 100, aside: 0.5, hang: 0.45, but: { lift: 0.8, thick: 0.85 } },
			// a beard from under its chin; long hair down its throat and its breast, a fringe under its belly
			{ where: { on: 'head', of: 'jaw', near: [ 'chin', 40 ], high: [ - 1, - 0.93 ], soft: 0.08 }, long: 200, hang: 0.9, but: { lift: 1.1, droop: 2.4, wild: 0.8, lock: 1.1 } },
			{ where: { on: 'head', of: 'jaw', along: [ 0.6, 1.7 ], high: [ - 1, - 0.93 ], soft: 0.08 }, long: 120, hang: 0.85, but: { lift: 1, droop: 2, thick: 0.6, wild: 0.8 } },
			{ where: [ { on: 'neck', high: [ - 1, - 0.72 ], soft: 0.06 }, { on: 'head', along: [ 1.62, 2 ], high: [ - 1, - 0.9 ], soft: 0.05 }, { on: 'trunk', along: [ 0, 0.14 ], high: [ - 1, - 0.82 ], soft: 0.05 } ], long: 225, hang: 1, but: { lift: 0.36, lock: 1.2, droop: 2, wild: 0.65 } },
			{ where: { on: 'trunk', high: [ - 1, - 0.9 ], soft: 0.05 }, long: 150, hang: 1, but: { lift: 0.6, droop: 2, wild: 0.8, thick: 0.8 } },
			{ where: { on: 'tail', along: [ 0.8, 1 ], soft: 0.07 }, long: 235, hang: 0.72, but: { lift: 0.4, lock: 1.3, wild: 0.6, droop: 1 } },
			// longer hair hangs over its hooves; the lower legs have it short and dark; a little in the ears
			{ where: { on: [ 'fore', 'hind' ], along: [ 0.76, 0.88 ], soft: 0.03 }, long: 46, hang: 0.7, but: { lift: 0.6, thick: 0.8 } },
			{ where: { on: [ 'fore', 'hind' ], along: [ 0.55, 0.9 ], soft: 0.04 }, long: 7, but: { lift: 0.8 } },
			{ where: { on: 'ear', inner: true, along: [ 0, 0.7 ], soft: 0.1 }, long: 14, but: { lift: 0.8, thick: 0.12 } },
		],
	} },
	eyes: EYE,
	flesh: { tones: { dark: [ 0.012, 0.016, 0.013 ], ear: [ 0.09, 0.034, 0.027 ], root: [ 0.03, 0.013, 0.011 ], brow: [ 0.045, 0.03, 0.02 ] }, paint: [ { tones: { dark: 1 } }, { tones: { brow: 1 }, where: { on: 'head', along: [ 0, 0.6 ], soft: 0.2 } }, { tones: { ear: 1 }, where: { on: 'ear', inner: true } }, { tones: { root: 1 }, where: { on: 'ear', inner: true, along: [ 0, 0.3 ], soft: 0.2 }, share: 0.8 } ] },
	hide: { ...FOX_HIDE, skin: { colour: [ 0.012, 0.016, 0.013 ], rough: 0.55, grain: [ 0.5, 1.1 ] }, nose: { colour: [ 0.06, 0.034, 0.026 ], rough: 0.45, grain: [ 0.8, 1.1 ], wet: 0.2 }, hoof: { colour: [ 0.02, 0.016, 0.013 ], rough: 0.5 } },
	horn: {
		antler: { tones: [ [ 0.05, 0.038, 0.027 ], [ 0.036, 0.027, 0.02 ], [ 0.03, 0.023, 0.018 ], [ 0.085, 0.066, 0.048 ] ], furrow: 0.3, rough: [ 0.62, 0.38 ] },
		tusk: { tones: [ [ 0.42, 0.33, 0.2 ], [ 0.62, 0.54, 0.4 ], [ 0.7, 0.64, 0.52 ] ], furrow: 0.75, rough: [ 0.35, 0.22 ] },
	},
	build: FOUR_LEGS,
	gaits: { walk: hoofed.walk( TALL, UNIT, { neck: 2, nose: 6 } ), trot: trot( TALL, UNIT ), gallop: gallop( TALL, UNIT ) },
	breath: 0.22,
	acts: { look: look( TALL, { neck: 14, nose: 3 } ) },
	trails: [
		{ bones: Array.from( { length: LINKS }, ( _, i ) => `tail${ i + 1 }` ), swing: [ 2.4, 1.6 ], damp: 0.6, weight: 0.3, hang: { way: [ 0, - 0.16, - 1 ], mid: [ 0, - 1, - 0.5 ], tip: [ 0, 0.62, - 0.78 ] }, sway: { far: [ 5, 16 ], often: 0.35, from: 0 } },
		// ( the tail goes back and down in a bow and turns up again at its end; the barbels: out from the lip, back under the cheek, their ends curled up )
		{ bones: Array.from( { length: 10 }, ( _, i ) => `barbel${ i + 1 }` ), both: true, swing: [ 3.4, 1.8 ], damp: 0.5, weight: 0.45, hang: { way: [ 0.8, 0.28, - 0.52 ], mid: [ 0.5, - 0.55, - 0.7 ], tip: [ 0.3, 0.95, - 0.1 ] }, sway: { far: [ 8, 8 ], often: 0.31, from: 0.2 } },
	],
};

// The lushu ( 鹿蜀, Shanhaijing: "its shape is like a horse's with a white head, its pattern like a tiger's, its tail red; its call is like
// a song" ). A golden bay in dark stripes that leaves its head white, with a pale mane and a long vermilion tail. Its
// withers are 1.4 m high. Its numbers are millimetres, the units of the horse it is made of
// ( tools/island/creature/measures/lushu.mjs ).
import type { Kind } from '../../render/creature/Creature.ts';
import { MANE, SLEEK } from '../../render/creature/Fur.ts';
import { look } from './Acts.ts';
import { FOUR_LEGS } from './FourLegs.ts';
import { FOX_HIDE } from './Fox.ts';
import { gallop, hoofed, trot } from './Gaits.ts';
import { TONES } from './Palette.ts';

const UNIT = 0.001, TALL = 1030;

/** A horse's: a coat of short stiff hair that lies flat and shines, and long smooth hair on its crest and its dock. */
const COAT = { ...SLEEK, long: 22, lift: 26, lie: 0.3, droop: 0.5, uneven: 0.2, wave: [ 260, 12, 0.8 ] as [ number, number, number ], clump: [ 0.16, 6, 44 ] as [ number, number, number ], tuft: { apart: [ 0.12, 3, 20 ] as [ number, number, number ], grip: 0.45 }, outer: { width: [ 0.09, 0.005, 0.24 ] as [ number, number, number ], cover: 2.2, many: 1.2 }, wool: { width: [ 0.08, 0.002, 0.12 ] as [ number, number, number ], cover: 2.6, long: 0.7 }, stray: MANE.stray };

export const LUSHU: Kind = {
	name: 'lushu',
	unit: UNIT,
	eyes: { iris: [ 0.05, 0.026, 0.012 ], inner: [ 0.1, 0.055, 0.025 ], broad: 0.94, pupil: [ 0.78, 0.4 ], white: [ 0.07, 0.05, 0.045 ], threads: 0.7 },
	coat: { tones: TONES, paint: [
		{ tones: { cream: 0.45, tiger: 0.55 } },
		{ tones: { tiger: 0.85, bay: 0.15 }, where: { on: [ 'trunk', 'neck' ], high: [ 0.2, 1 ], soft: 0.3 } },
		{ tones: { ivory: 0.6, cream: 0.4 }, where: { on: [ 'trunk', 'neck' ], high: [ - 1, - 0.62 ], soft: 0.16 } },
		{ tones: { ivory: 0.7, cream: 0.3 }, where: { on: [ 'fore', 'hind' ], along: [ 0.62, 1 ], soft: 0.12 } },
		{ tones: { peat: 0.8, black: 0.2 }, where: { on: [ 'trunk', 'neck' ], high: [ - 0.75, 1 ], along: [ 0.08, 1 ], soft: 0.1 }, stripes: { apart: 118, wide: 0.28, uneven: 0.7, swerve: [ 20, 3 ] }, share: 0.94 },
		{ tones: { peat: 0.8, black: 0.2 }, where: { on: [ 'fore', 'hind' ], along: [ 0.06, 0.82 ], soft: 0.08 }, stripes: { apart: 84, wide: 0.26, uneven: 0.7 }, share: 0.92 },
		// ( the head white, and the neck's front third; the white ends in the stripes )
		{ tones: { snow: 0.7, ivory: 0.3 }, where: [ { on: 'head' }, { on: 'neck', along: [ 0, 0.34 ], soft: 0.14, ragged: 0.12, grain: 0.02 } ] },
		{ tones: { smoke: 0.7, ash: 0.3 }, where: { on: 'head', along: [ 0, 0.34 ], soft: 0.16 }, share: 0.6 },
		{ tones: { smoke: 0.8, umber: 0.2 }, where: { beside: [ 'eye', 1.36 ], soft: 0.1 }, share: 0.8 },
		{ tones: { snow: 1 }, where: { on: 'ear' } },
		{ tones: { peat: 1 }, where: { on: 'ear', along: [ 0.78, 1 ], inner: false, soft: 0.08 } },
		{ tones: { flare: 0.8, cinnabar: 0.2 }, where: [ { on: 'tail' }, { on: 'trunk', along: [ 0.97, 1 ], high: [ 0.6, 1 ], soft: 0.02 } ] },
	], fur: { sort: COAT, sag: 0.4, long: {
		nose: 4, lip: 6, chin: 9, bridge: 6, face: 7, brow: 8, crown: 11, cheek: 9, jowl: 12, jaw: 12, throat: 13,
		nape: 12, ruff: 11, bib: 13, back: 11, rump: 11, flank: 11, breast: 13, belly: 16,
		arm: 11, elbow: 12, foreleg: 8, forefoot: 9, thigh: 11, knee: 10, shank: 8, hindfoot: 9,
		tailRoot: 60, tail: 500, tailTip: 640, earRoot: 12, ear: 7, earTip: 8, innerRoot: 28, innerEar: 20, innerTip: 10,
	}, tufts: [
		// the forelock, the mane from the poll to the withers, falling to its own side
		{ where: { on: 'head', along: [ 1.55, 2 ], high: [ 0.8, 1 ], soft: 0.05 }, long: 300, hang: 0.8, but: { lift: 0.7 } },
		{ where: { on: 'neck', high: [ 0.94, 1 ], soft: 0.02 }, long: 380, aside: 1.1, hang: 0.85, but: { lift: 0.6, thick: 1.3 } },
		{ where: { on: 'trunk', along: [ 0, 0.05 ], high: [ 0.95, 1 ], soft: 0.02 }, long: 240, aside: 1.1, hang: 0.85, but: { lift: 0.6 } },
		{ where: { on: 'tail' }, long: 640, hang: 0.94, but: { lift: 0.5, thick: 1.3 } },
		{ where: { on: [ 'fore', 'hind' ], along: [ 0.8, 0.88 ], soft: 0.02 }, long: 46, hang: 0.6, but: { lift: 0.6 } },
	], but: Object.fromEntries( ( [ 'nose', 'lip', 'bridge', 'face', 'brow', 'cheek', 'foreleg', 'forefoot', 'shank', 'hindfoot', 'back', 'rump', 'flank', 'arm', 'thigh', 'knee', 'nape', 'ruff' ] as const ).map( ( p ) => [ p, { lock: 0.3 } ] ) ) } },
	hide: { ...FOX_HIDE, skin: { colour: [ 0.2, 0.12, 0.09 ], rough: 0.7 }, nose: { colour: [ 0.09, 0.06, 0.055 ], rough: 0.6, grain: [ 0.3, 1.6 ], wet: 0.1 }, lid: { colour: [ 0.02, 0.014, 0.012 ], rough: 0.4 }, hoof: { colour: [ 0.055, 0.042, 0.032 ], rough: 0.45, grain: [ 0.2, 3 ] } },
	build: FOUR_LEGS,
	gaits: { walk: hoofed.walk( TALL, UNIT, { neck: 6, nose: 2 } ), trot: trot( TALL, UNIT ), gallop: gallop( TALL, UNIT ) },
	acts: { look: look( TALL, { neck: 24, nose: 6 } ) },
	trails: [ { bones: [ 1, 2, 3, 4, 5, 6 ].map( ( k ) => `tail${ k }` ), swing: [ 2.4, 1.6 ], damp: 0.6, weight: 0.4, hang: { way: [ 0, - 0.35, - 1 ], mid: [ 0, - 1, - 0.7 ], tip: [ 0, - 1, - 0.12 ] }, sway: { far: [ 3, 12 ], often: 0.4, from: 0 } } ],
	breath: 0.24,
};

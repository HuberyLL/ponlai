// The baize ( 白泽 ): the white beast that the Yellow Emperor met by the sea, which could speak and knew the shape and the name
// of every thing under heaven. A white lion with a goat's horns and beard; its mane goes over from ivory into a breath
// of gold at its ends. Its shoulder is 1.3 m high. Its numbers are the units of the cat it is made of
// ( tools/island/creature/measures/baize.mjs ).
import type { Kind } from '../../render/creature/Creature.ts';
import { MANE, SLEEK } from '../../render/creature/Fur.ts';
import type { Row } from '../../render/creature/Whiskers.ts';
import { look, roar } from './Acts.ts';
import { FOUR_LEGS } from './FourLegs.ts';
import { FOX_HIDE } from './Fox.ts';
import { gallop, trot, walk } from './Gaits.ts';
import { TONES } from './Palette.ts';

const UNIT = 0.0031, TALL = 412;

const WHISKERS: Row[] = [ 0, 1, 2, 3 ].map( ( row ): Row => ( { from: [ 0.22 + 0.03 * row, 0.02 - 0.15 * row ], to: [ 0.52 + 0.02 * row, - 0.02 - 0.15 * row ], many: 5, long: [ 26, 66 ], r: 0.17, way: [ 0.75, 0.7, 0.05 - 0.14 * row ], sag: 0.2 } ) );

/** Long smooth hair over a short close coat. */
const COAT = { ...SLEEK, droop: 0.5, uneven: 0.2, wave: [ 110, 6, 0.8 ] as [ number, number, number ], clump: [ 0.17, 1.5, 20 ] as [ number, number, number ], tuft: { apart: [ 0.09, 1, 9 ] as [ number, number, number ], grip: 0.5 }, outer: { ...SLEEK.outer, width: [ 0.036, 0.0032, 0.11 ] as [ number, number, number ] }, stray: MANE.stray };

export const BAIZE: Kind = {
	name: 'baize',
	unit: UNIT,
	// ( clear light gold: they look at one as one who knows )
	eyes: { iris: [ 0.2, 0.13, 0.05 ], inner: [ 0.55, 0.42, 0.17 ], broad: 0.82, pupil: [ 0.34, 0.34 ], white: [ 0.09, 0.07, 0.06 ], threads: 1.1 },
	whiskers: WHISKERS,
	coat: { tones: TONES, paint: [
		{ tones: { ivory: 0.8, snow: 0.2 } },
		{ tones: { ash: 0.4, ivory: 0.6 }, where: { on: 'trunk', high: [ 0.55, 1 ], soft: 0.25 } },
		{ tones: { ash: 0.55, snow: 0.45 }, where: { on: 'head', along: [ 0, 1.2 ] } },
		{ tones: { smoke: 0.8, ash: 0.2 }, where: { beside: [ 'eye', 1.36 ], soft: 0.09 }, share: 0.8 },
		{ tones: { smoke: 0.7, ash: 0.3 }, where: { on: 'head', whisker: 1.7, soft: 0.12 }, share: 0.8 },
		{ tones: { straw: 0.6, ivory: 0.4 }, where: [ { on: 'neck' }, { on: 'trunk', along: [ 0, 0.14 ], soft: 0.08 }, { on: 'head', along: [ 1.4, 2 ], soft: 0.12 } ], share: 0.7 },
		{ tones: { umber: 0.6, smoke: 0.4 }, where: { on: 'ear', inner: true }, share: 0.7 },
		{ tones: { straw: 0.8, hay: 0.2 }, where: { on: 'tail', along: [ 0.62, 1 ], soft: 0.12 } },
	], fur: { sort: COAT, sag: 0.4, long: {
		nose: 1.6, lip: 2.8, chin: 7, bridge: 3, face: 5, brow: 7, crown: 30, cheek: 34, jowl: 40, jaw: 9, throat: 60,
		nape: 110, ruff: 120, bib: 130, back: 8, rump: 8, flank: 8, breast: 90, belly: 22,
		arm: 12, elbow: 26, foreleg: 6, forefoot: 4, thigh: 9, knee: 8, shank: 6, hindfoot: 4,
		tailRoot: 9, tail: 9, tailTip: 60, earRoot: 12, ear: 6, earTip: 8, innerRoot: 22, innerEar: 16, innerTip: 8,
	}, tufts: [
		{ where: { on: 'head', along: [ 1.3, 2 ], high: [ [ [ 1.3, 0.8 ], [ 1.5, 0.1 ], [ 1.75, - 0.8 ], [ 2, - 1 ] ], 1 ], soft: 0.1, ragged: 0.12, grain: 0.05 }, long: 104, aside: 0.4, hang: 0.4, but: { lift: 1 } },
		{ where: [ { on: 'neck' }, { on: 'trunk', along: [ 0, 0.16 ], soft: 0.09 } ], long: 150, aside: 0.5, hang: 0.66, but: { lift: 0.9 } },
		// ( a goat's beard )
		{ where: { on: 'head', near: [ 'chin', 24 ], high: [ - 1, - 0.86 ], soft: 0.08 }, long: 130, hang: 0.9, but: { lift: 0.8, wild: 0.7 } },
		{ where: { on: 'tail', along: [ 0.82, 1 ], soft: 0.05 }, long: 74, hang: 0.6, but: { lift: 0.6 } },
	], but: Object.fromEntries( ( [ 'nose', 'lip', 'bridge', 'face', 'foreleg', 'forefoot', 'shank', 'hindfoot', 'back', 'rump', 'flank', 'arm', 'thigh', 'knee' ] as const ).map( ( p ) => [ p, { lock: 0.4 } ] ) ) } },
	hide: { ...FOX_HIDE, skin: { colour: [ 0.3, 0.2, 0.17 ], rough: 0.8 }, nose: { colour: [ 0.24, 0.1, 0.085 ], rough: 0.5, grain: [ 0.8, 1 ], wet: 0.3 }, lid: { colour: [ 0.03, 0.02, 0.018 ], rough: 0.4 }, lip: { colour: [ 0.05, 0.028, 0.026 ], rough: 0.36, wet: 0.6 }, gum: { colour: [ 0.2, 0.07, 0.07 ], rough: 0.36, wet: 0.7 }, tongue: { colour: [ 0.4, 0.16, 0.14 ], rough: 0.4, wet: 0.7, grain: [ 0.7, 0.9 ] }, whisker: { colour: [ 0.8, 0.77, 0.72 ], rough: 0.4 } },
	horn: {
		horn: { tones: [ [ 0.11, 0.085, 0.06 ], [ 0.17, 0.135, 0.095 ], [ 0.2, 0.165, 0.12 ], [ 0.09, 0.07, 0.052 ] ], furrow: 0.45, rough: [ 0.55, 0.3 ] },
		claw: { tones: [ [ 0.3, 0.24, 0.18 ], [ 0.2, 0.16, 0.12 ], [ 0.1, 0.08, 0.06 ] ], rough: [ 0.4, 0.3 ] },
		tooth: { tones: [ [ 0.42, 0.3, 0.16 ], [ 0.62, 0.52, 0.36 ], [ 0.72, 0.66, 0.54 ] ], rough: [ 0.3, 0.2 ] },
	},
	build: FOUR_LEGS,
	lids: 0.14,
	gaits: { walk: walk( TALL, UNIT, { neck: 4, nose: 2 } ), trot: trot( TALL, UNIT ), gallop: gallop( TALL, UNIT ) },
	acts: { look: look( TALL, { neck: 4, nose: 2 } ), roar: roar( TALL, { neck: 4 } ) },
	trails: [ { bones: [ 1, 2, 3, 4, 5, 6 ].map( ( k ) => `tail${ k }` ), swing: [ 2.2, 1.4 ], damp: 0.55, weight: 0.4, hang: { way: [ 0, - 0.5, - 1 ], mid: [ 0, - 1.4, - 0.5 ], tip: [ 0, 0.1, - 1 ] }, sway: { far: [ 4, 14 ], often: 0.3, from: 0 } } ],
	breath: 0.22,
};

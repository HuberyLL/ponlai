// The lion ( 狮, as the masons cut it for a gate: "with a brazen head and an iron brow" ), of flesh and hair: a brow
// that weighs on narrow golden eyes, a pair of tusks, and a mane of clumps as broad as a hand, each with its end curled up,
// as the stone ones have it. Its shoulder is 1.8 m high. Its numbers are the units of the cat it is made of
// ( tools/island/creature/measures/lion.mjs ).
import type { Kind, Look } from '../../render/creature/Creature.ts';
import { CURLS } from '../../render/creature/Fur.ts';
import type { Row } from '../../render/creature/Whiskers.ts';
import { look, roar } from './Acts.ts';
import { FOUR_LEGS } from './FourLegs.ts';
import { FOX_HIDE } from './Fox.ts';
import { gallop, trot, walk } from './Gaits.ts';
import { TONES } from './Palette.ts';

const UNIT = 0.0045, TALL = 400;

/** Old gold, a small round pupil. */
const EYE: Look = { iris: [ 0.17, 0.092, 0.022 ], inner: [ 0.42, 0.27, 0.075 ], broad: 0.8, pupil: [ 0.32, 0.32 ], white: [ 0.07, 0.05, 0.04 ], threads: 1 };

const WHISKERS: Row[] = [ 0, 1, 2, 3 ].map( ( row ): Row => ( { from: [ 0.22 + 0.03 * row, - 0.02 - 0.15 * row ], to: [ 0.52 + 0.02 * row, - 0.06 - 0.15 * row ], many: 5, long: [ 26, 62 ], r: 0.16, way: [ 0.75, 0.7, 0.05 - 0.14 * row ], sag: 0.2 } ) );

export const LION: Kind = {
	name: 'lion',
	unit: UNIT,
	eyes: EYE,
	whiskers: WHISKERS,
	coat: { tones: TONES, paint: [
		{ tones: { fawn: 1 } },
		{ tones: { hay: 0.8, fawn: 0.2 }, where: { on: [ 'trunk', 'neck' ], high: [ - 1, - 0.55 ], soft: 0.2 } },
		{ tones: { tawny: 0.5, fawn: 0.5 }, where: { on: 'trunk', high: [ 0.6, 1 ], soft: 0.2 } },
		// ( the muzzle and the chin pale, with a dark spot where each whisker stands; pale under the eyes; the nose's bridge brown )
		{ tones: { hay: 0.85, fawn: 0.15 }, where: { on: 'head', along: [ 0, 0.62 ], high: [ - 1, 0.5 ], soft: 0.1 } },
		{ tones: { hay: 0.8, fawn: 0.2 }, where: { on: 'head', line: [ [ - 0.9, - 1, 0.3 ], [ 0.1, - 1.25, 0.45 ], [ 1.1, - 0.9, 0.3 ] ], soft: 0.2 }, share: 0.8 },
		{ tones: { tawny: 0.6, fawn: 0.4 }, where: { on: 'head', along: [ 0, 1 ], high: [ 0.75, 1 ], soft: 0.14 } },
		{ tones: { peat: 1 }, where: { on: 'head', whisker: 1.9, soft: 0.12 }, share: 0.85 },
		// a dark streak down its forehead, a dark line round the eyes and on from their inner corners
		{ tones: { peat: 1 }, where: { on: 'head', along: [ 0.98, 1.7 ], high: [ 0.93, 1 ], soft: 0.06 }, share: 0.75 },
		{ tones: { peat: 1 }, where: { beside: [ 'eye', 1.32 ], soft: 0.08 }, share: 0.85 },
		{ tones: { peat: 1 }, where: { on: 'head', line: [ [ - 1, 0, 0.2 ], [ - 1.3, - 0.35, 0.22 ], [ - 1.6, - 0.75, 0.12 ] ], soft: 0.18 }, share: 0.5 },
		{ tones: { tawny: 1 }, where: [ { on: 'head', along: [ 1.16, 2 ], high: [ [ [ 1.16, 0.7 ], [ 1.4, 0.2 ], [ 1.65, - 0.7 ], [ 2, - 1 ] ], 1 ], soft: 0.08, ragged: 0.12, grain: 0.05 }, { on: 'neck' }, { on: 'trunk', along: [ 0, 0.2 ], soft: 0.08 }, { on: 'fore', along: [ 0.4, 0.52 ], soft: 0.04 } ] },
		{ tones: { peat: 1 }, where: { on: 'ear', inner: true }, share: 0.85 },
		{ tones: { peat: 0.7, tawny: 0.3 }, where: { on: 'ear', along: [ 0.45, 1 ], inner: false, soft: 0.1 } },
		{ tones: { peat: 0.7, tawny: 0.3 }, where: { on: 'tail', along: [ 0.3, 1 ], soft: 0.15 } },
		{ tones: { hay: 0.6, tawny: 0.4 }, where: { on: 'head', near: [ 'chin', 26 ], soft: 0.1 } },
	], fur: { sort: CURLS, sag: 0.45, long: {
		nose: 2, lip: 3.2, chin: 6, bridge: 3.6, face: 7, brow: 20, crown: 108, cheek: 104, jowl: 84, jaw: 9, throat: 110,
		nape: 160, ruff: 170, bib: 165, back: 13, rump: 12, flank: 12, breast: 140, belly: 30,
		arm: 18, elbow: 40, foreleg: 9, forefoot: 5, thigh: 14, knee: 13, shank: 9, hindfoot: 5,
		tailRoot: 16, tail: 44, tailTip: 84, earRoot: 16, ear: 7, earTip: 12, innerRoot: 26, innerEar: 20, innerTip: 10,
	}, tufts: [
		// The mane begins at a line over the brow, where the hair is brushed up, comes down behind the eyes and takes in the cheeks
		{ where: { on: 'head', along: [ 1.14, 2 ], high: [ [ [ 1.14, 0.86 ], [ 1.36, 0.35 ], [ 1.6, - 0.6 ], [ 1.9, - 1 ] ], 1 ], soft: 0.09, ragged: 0.14, grain: 0.05 }, long: 122, hang: 0.16, but: { lift: 1.15, curl: 0.9 } },
		{ where: [ { on: 'neck' }, { on: 'trunk', along: [ 0, 0.18 ], soft: 0.08 }, { on: 'fore', along: [ 0, 0.16 ], soft: 0.06 } ], long: 178, hang: 0.4, but: { lift: 1.05 } },
		// a goatee of a few locks
		{ where: { on: 'head', near: [ 'chin', 26 ], high: [ - 1, - 0.86 ], soft: 0.08 }, long: 82, hang: 0.7, but: { lift: 0.9, curl: 0.6 } },
	], but: {
		// ( short hair on so big a beast shows no locks )
		...Object.fromEntries( ( [ 'nose', 'lip', 'bridge', 'face', 'foreleg', 'forefoot', 'shank', 'hindfoot' ] as const ).map( ( p ) => [ p, { lock: 0.2, lift: 0.8 } ] ) ), ...Object.fromEntries( ( [ 'back', 'rump', 'flank', 'arm', 'thigh', 'knee' ] as const ).map( ( p ) => [ p, { lock: 0.15, lift: 0.7 } ] ) ),
		brow: { lift: 1.1 }, tail: { curl: 0.3 }, tailTip: { curl: 0.4 },
	} } },
	hide: { ...FOX_HIDE, skin: { colour: [ 0.1, 0.06, 0.045 ], rough: 0.8 }, nose: { colour: [ 0.082, 0.042, 0.035 ], rough: 0.5, grain: [ 0.8, 1 ], wet: 0.25 }, lid: { colour: [ 0.012, 0.009, 0.008 ], rough: 0.4 }, lip: { colour: [ 0.012, 0.009, 0.01 ], rough: 0.36, wet: 0.6 }, gum: { colour: [ 0.1, 0.032, 0.036 ], rough: 0.36, wet: 0.7 }, tongue: { colour: [ 0.34, 0.12, 0.11 ], rough: 0.4, wet: 0.7, grain: [ 0.7, 0.9 ] }, whisker: { colour: [ 0.6, 0.55, 0.48 ], rough: 0.4 } },
	horn: {
		claw: { tones: [ [ 0.1, 0.075, 0.055 ], [ 0.05, 0.04, 0.03 ], [ 0.025, 0.02, 0.016 ] ], rough: [ 0.4, 0.3 ] },
		tooth: { tones: [ [ 0.42, 0.3, 0.16 ], [ 0.62, 0.52, 0.36 ], [ 0.72, 0.66, 0.54 ] ], rough: [ 0.3, 0.2 ] },
		tusk: { tones: [ [ 0.34, 0.22, 0.1 ], [ 0.56, 0.44, 0.27 ], [ 0.68, 0.6, 0.46 ], [ 0.7, 0.64, 0.52 ] ], furrow: 0.8, rough: [ 0.34, 0.2 ] },
	},
	build: FOUR_LEGS,
	lids: 0.18,
	gaits: { walk: walk( TALL, UNIT, { neck: 6, nose: 4 } ), trot: trot( TALL, UNIT ), gallop: gallop( TALL, UNIT ) },
	breath: 0.16,
	acts: { look: look( TALL, { neck: 8, nose: 4, jaw: 7 } ), roar: roar( TALL, { neck: 8, nose: 4 } ) },
	trails: [ { bones: [ 1, 2, 3, 4, 5, 6 ].map( ( i ) => `tail${ i }` ), swing: [ 1.6, 1.2 ], damp: 0.6, weight: 0.5, hang: { way: [ 0, - 0.5, - 0.86 ], mid: [ 0, - 0.94, - 0.34 ], tip: [ 0, - 0.96, - 0.28 ] }, sway: { far: [ 6, 10 ], often: 0.24, from: 0 } } ],
};

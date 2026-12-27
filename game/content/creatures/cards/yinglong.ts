// The winged dragon ( 应龙 ), who gathers the rain: a dragon's head and a dragon's long tail on the body of a great cat, claws, scales the blue of a storm with silver at their edges, and an eagle's wings, slate and white.
import { HIDES, STUFFS } from '../Coats.ts';
import type { Card } from '../Card.ts';
import { AMBER, ANTLERS, bareFace, PLATE, SCALE, SPIKES, WAVING, WHISKER } from '../figures/dragons.ts';
import { HORNS, TONES } from '../Palette.ts';
import { feather, pinions } from '../Quills.ts';
import { MANE, type HornLook, type Tone, type Triple } from '../../../../packages/render/creatures.ts';

const DARK: Triple = [ 0.01, 0.013, 0.018 ], SKIN: Triple = [ 0.013, 0.032, 0.056 ];
const RIM = [ 0, 0.4, 0.8, 0.92, 1 ], PLATES: Record<string, Tone> = {
	storm: { at: RIM, along: [ [ 0.004, 0.007, 0.013 ], [ 0.009, 0.026, 0.054 ], [ 0.017, 0.058, 0.115 ], [ 0.13, 0.2, 0.26 ], [ 0.42, 0.48, 0.52 ] ], vary: 0.4, lustre: 0.12 },
	rain: { at: RIM, along: [ [ 0.01, 0.016, 0.023 ], [ 0.032, 0.07, 0.105 ], [ 0.075, 0.155, 0.22 ], [ 0.24, 0.33, 0.38 ], [ 0.52, 0.57, 0.58 ] ], vary: 0.35, lustre: 0.16 },
	foam: { along: [ [ 0.05, 0.056, 0.06 ], [ 0.17, 0.185, 0.19 ], [ 0.36, 0.38, 0.375 ], [ 0.52, 0.53, 0.51 ], [ 0.66, 0.66, 0.62 ] ], vary: 0.25, lustre: 0.2 },
};
/** A cloud with the light behind it: slate at the root, white at its ends. */
const CLOUD: Tone = { at: [ 0, 0.35, 0.7, 1 ], along: [ [ 0.01, 0.018, 0.03 ], [ 0.026, 0.056, 0.092 ], [ 0.13, 0.2, 0.26 ], [ 0.6, 0.63, 0.63 ] ], vary: 0.3 };
const PALE_ANTLER: HornLook = { tones: [ [ 0.07, 0.066, 0.062 ], [ 0.13, 0.12, 0.108 ], [ 0.27, 0.25, 0.215 ], [ 0.56, 0.52, 0.44 ] ], furrow: 0.4, rough: [ 0.55, 0.3 ] };

export const YINGLONG: Card = {
	name: 'yinglong', tall: 1.7,
	body: {
		parts: { body: { tiger: 0.6, horse: 0.4 }, legs: 'lioness', tail: 'monitor', head: 'dragon' }, size: 108, cell: 3, grow: { head: 1.6, tail: 0.8, fore: [ 1, 1, 1.05, 1.2, 1.35 ], hind: [ 1, 1, 1.05, 1.2, 1.35 ] }, long: { neck: 1.3, tail: 1.5 }, line: { neck: [ 44, 60 ] }, claws: { fore: { many: 4, spread: 30, long: 26, r: 6 }, hind: { many: 4, spread: 26, long: 24, r: 6 } },
		eyes: { size: 1.12, long: 1.4, open: 0.32, proud: 0.24, slant: 18 },
		horns: [ ANTLERS, SPIKES ], limbs: [ WHISKER ], wings: { long: 500, hand: 1.05, broad: 1.15, many: [ 10, 14, 4 ], at: [ 'breast', 0.2 ], high: 0.2, slope: 4, out: 78, roll: 66 },
	},
	scales: {
		tones: { ...HORNS, ...PLATES }, broad: 0.92, sag: 0.2, wild: 1.3, rough: 0.4, metal: 0.12, film: [ 470, 500 ],
		shapes: [ [ 3.4, PLATE ], [ 7, SCALE ], [ 13, { ...SCALE, over: 1.8, across: 1.16, point: 0.45, lift: 7 } ] ],
		where: [ { on: [ 'neck', 'trunk', 'tail' ] }, { on: [ 'fore', 'hind' ], along: [ 0, 0.9 ], soft: 0.04 }, { on: 'head', along: [ 1.26, 2 ], soft: 0.2, ragged: 0.2, grain: 0.004 } ],
		long: { nose: 3.4, lip: 3.4, chin: 3.6, bridge: 4, face: 4.4, brow: 5, crown: 7, cheek: 7, jowl: 7, jaw: 6, throat: 9, nape: 11, ruff: 12.5, bib: 13, back: 14, rump: 14, flank: 14, breast: 15, belly: 15, arm: 12, elbow: 9, foreleg: 7, forefoot: 5, thigh: 13, knee: 10, shank: 7.4, hindfoot: 5, tailRoot: 13, tail: 10, tailTip: 6, barbel: 2.6, barbelTip: 1.6 },
		paint: [
			{ tones: { storm: 0.75, rain: 0.25 } },
			{ tones: { storm: 1 }, where: { on: [ 'neck', 'trunk', 'tail' ], high: [ 0.5, 1 ], soft: 0.2, ragged: 0.2, grain: 0.02 } },
			{ tones: { rain: 0.8, foam: 0.2 }, where: { high: [ - 0.75, - 0.2 ], soft: 0.25, ragged: 0.3, grain: 0.03 }, share: 0.6 },
			{ tones: { foam: 1 }, where: { on: [ 'neck', 'trunk', 'tail' ], high: [ - 1, - 0.6 ], soft: 0.12, ragged: 0.05 } },
		],
	},
	plumage: pinions(
		{ slate: { colour: [ 0.032, 0.085, 0.155 ], vary: 0.2 }, night: { colour: [ 0.009, 0.017, 0.032 ], vary: 0.2 }, silver: { colour: [ 0.36, 0.4, 0.42 ], vary: 0.15 }, white: { colour: [ 0.68, 0.68, 0.65 ], vary: 0.08 } },
		{
			primary: feather( 'primary', [ { ink: 'white' }, { ink: 'slate', along: [ 0.3, 1 ], soft: 0.14 }, { ink: 'night', along: [ 0.55, 1 ], soft: 0.16 } ] ),
			secondary: feather( 'secondary', [ { ink: 'white' }, { ink: 'slate', along: [ 0.34, 0.86 ], soft: 0.1 }, { ink: 'night', along: [ 0.62, 0.86 ], soft: 0.08, share: 0.35 } ] ),
			covert: feather( 'covert', [ { ink: 'night' }, { ink: 'slate', along: [ 0.3, 1 ], soft: 0.2 }, { ink: 'silver', edge: 0.16, soft: 0.07 } ] ),
			under: feather( 'covert', [ { ink: 'silver' }, { ink: 'white', along: [ 0.4, 1 ], soft: 0.3 } ] ),
		}, { size: 1.1, thick: 12 } ),
	coat: { tones: { ...TONES, cloud: CLOUD }, paint: [ { tones: { cloud: 1 } } ], fur: {
		sort: MANE, only: true, sag: 0.2, long: { back: 60, nape: 120, crown: 90, chin: 60, tail: 100, elbow: 60, knee: 60 },
		tufts: [
			{ where: { on: 'head', along: [ 1.55, 2 ], high: [ 0.8, 1 ], soft: 0.05 }, long: 170, aside: 0.25, hang: 0.12, but: { lift: 0.36, wild: 0.7, lock: 1.6 } },
			{ where: { on: 'neck', high: [ 0.78, 1 ], soft: 0.06 }, long: 175, aside: 0.5, hang: 0.24, but: { lift: 0.4, wild: 0.8, lock: 1.6 } },
			{ where: { on: 'head', along: [ 1.66, 2 ], high: [ - 0.35, 0.3 ], soft: 0.06 }, long: 160, aside: 0.12, hang: 0.16, but: { lift: 0.22, lock: 1.6 } },
			{ where: { on: 'head', of: 'jaw', near: [ 'chin', 30 ], high: [ - 1, - 0.8 ], soft: 0.08 }, long: 120, hang: 0.6, but: { lift: 0.9, wild: 0.7, lock: 1.4 } },
			{ where: { on: 'head', of: 'jaw', along: [ 0.9, 1.7 ], high: [ - 1, - 0.9 ], soft: 0.06 }, long: 80, hang: 0.5, but: { lift: 0.8, thick: 0.8 } },
			{ where: { on: 'tail', along: [ 0.78, 1 ], soft: 0.1 }, long: 260, hang: 0.4, but: { lift: 0.4, lock: 1.5, wild: 0.7 } },
			{ where: { on: 'fore', along: [ 0.32, 0.46 ], soft: 0.03, high: [ 0.2, 1 ] }, long: 100, hang: 0.16, but: { lift: 0.5, lock: 1.5, thick: 0.9 } },
			{ where: { on: 'hind', along: [ 0.52, 0.64 ], soft: 0.03, high: [ 0.2, 1 ] }, long: 100, hang: 0.16, but: { lift: 0.5, lock: 1.5, thick: 0.9 } },
		],
	} },
	flesh: bareFace( { skin: SKIN, pale: [ 0.15, 0.18, 0.19 ], dark: DARK, edge: [ 0.05, 0.085, 0.115 ] } ),
	eyes: AMBER,
	hide: { ...HIDES.cat, skin: { colour: SKIN, rough: 0.36, grain: [ 0.8, 1.5 ], creases: [ 0.7, 5 ], wet: 0.12 }, arm: { colour: SKIN, rough: 0.8 }, lid: { colour: DARK, rough: 0.45, wet: 0.3 }, mouth: { colour: [ 0.2, 0.034, 0.03 ], rough: 0.36, wet: 0.8 } },
	horn: { ...STUFFS, antler: PALE_ANTLER, spike: PALE_ANTLER },
	walks: [ 6, 6 ], bears: { neck: 12, nose: 8 },
	tail: { swing: [ 2.4, 1.6 ], damp: 0.6, weight: 0.3, hang: { way: [ 0, - 0.2, - 1 ], mid: [ 0, - 0.6, - 0.8 ], tip: [ 0, 0.4, - 1 ] } },
	trails: [ WAVING ],
};

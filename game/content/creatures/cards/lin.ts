// The qilin ( 麒麟 ): a dragon's head with a stag's antlers on the body of a horse, cloven hooves, an ox's tail, scales of dark bronze each edged with gold, and hair like fire: along its crest and its spine, at its
// elbows and its hocks, at the end of its tail.
import { HIDES, STUFFS } from '../Coats.ts';
import type { Card } from '../Card.ts';
import { AMBER, ANTLERS, bareFace, DARK_ANTLER, PLATE, SCALE, SPIKES, WAVING, WHISKER } from '../figures/dragons.ts';
import { HORNS, TONES } from '../Palette.ts';
import { MANE, type Tone, type Triple } from '../../../../packages/render/creatures.ts';

const DARK: Triple = [ 0.012, 0.01, 0.008 ], SKIN: Triple = [ 0.036, 0.03, 0.021 ];
/** Dark bronze worn to gold at its edge; the same gone green; and one that is gold all over. */
const RIM = [ 0, 0.4, 0.8, 0.91, 1 ], PLATES: Record<string, Tone> = {
	dusky: { at: RIM, along: [ [ 0.005, 0.005, 0.004 ], [ 0.016, 0.014, 0.01 ], [ 0.034, 0.029, 0.018 ], [ 0.3, 0.19, 0.055 ], [ 0.6, 0.42, 0.14 ] ], vary: 0.4, lustre: 0.08 },
	patina: { at: RIM, along: [ [ 0.005, 0.008, 0.007 ], [ 0.012, 0.024, 0.02 ], [ 0.026, 0.052, 0.042 ], [ 0.24, 0.19, 0.075 ], [ 0.5, 0.4, 0.17 ] ], vary: 0.4, lustre: 0.12 },
	gilt: { along: [ [ 0.03, 0.017, 0.006 ], [ 0.11, 0.066, 0.018 ], [ 0.29, 0.18, 0.046 ], [ 0.46, 0.3, 0.085 ], [ 0.6, 0.44, 0.17 ] ], vary: 0.3, lustre: 0.12 },
};
/** Hair like fire: nearly black at the root, cinnabar, and gold at its ends. */
const BLAZE: Tone = { at: [ 0, 0.25, 0.6, 0.85, 1 ], along: [ [ 0.03, 0.01, 0.008 ], [ 0.12, 0.018, 0.01 ], [ 0.36, 0.05, 0.014 ], [ 0.56, 0.17, 0.035 ], [ 0.72, 0.4, 0.12 ] ], vary: 0.28 };

export const LIN: Card = {
	name: 'lin', tall: 1.4, hips: 400, hooved: true,
	body: {
		parts: { body: { horse: 0.55, goat: 0.45 }, tail: 'lioness', head: 'dragon' }, size: 110, cell: 2.8, grow: { head: 1.6 }, line: { neck: [ 48, 62 ] },
		eyes: { size: 1.12, long: 1.4, open: 0.4, proud: 0.26, slant: 18 },
		horns: [ ANTLERS, SPIKES ], limbs: [ WHISKER ],
	},
	scales: {
		tones: { ...HORNS, ...PLATES }, broad: 0.92, sag: 0.2, wild: 1.4, rough: 0.42, metal: 0.16, film: [ 540, 570 ],
		shapes: [ [ 3.4, PLATE ], [ 7, SCALE ], [ 13, { ...SCALE, over: 1.8, across: 1.16, point: 0.45, lift: 7 } ] ],
		where: [ { on: [ 'neck', 'trunk', 'tail' ] }, { on: [ 'fore', 'hind' ], along: [ 0, 0.84 ], soft: 0.04 }, { on: 'head', along: [ 1.26, 2 ], soft: 0.2, ragged: 0.2, grain: 0.004 } ],
		long: { nose: 3.4, lip: 3.4, chin: 3.6, bridge: 4, face: 4.4, brow: 5, crown: 7, cheek: 7, jowl: 7, jaw: 6, throat: 8, nape: 10, ruff: 11.5, bib: 11, back: 13, rump: 13, flank: 13, breast: 13, belly: 13, arm: 11, elbow: 8.5, foreleg: 6, forefoot: 5, thigh: 12, knee: 9, shank: 6.4, hindfoot: 5, tailRoot: 11, tail: 8, tailTip: 6, barbel: 2.6, barbelTip: 1.6 },
		paint: [
			{ tones: { dusky: 0.72, patina: 0.28 } },
			{ tones: { dusky: 1 }, where: { on: [ 'neck', 'trunk', 'tail' ], high: [ 0.55, 1 ], soft: 0.2 } },
			// ( clouds of gold over its flanks and its thighs )
			{ tones: { gilt: 0.8, dusky: 0.2 }, where: { on: [ 'trunk', 'hind', 'fore' ], along: [ 0, 1 ], soft: 0.1 }, share: 0.07 },
			{ tones: { shell: 0.5, gilt: 0.5 }, where: { on: [ 'neck', 'trunk' ], high: [ - 1, - 0.62 ], soft: 0.12, ragged: 0.05 }, share: 0.85 },
		],
	},
	coat: { tones: { ...TONES, blaze: BLAZE }, paint: [
		{ tones: { blaze: 1 } },
		{ tones: { umber: 0.6, blaze: 0.4 }, where: { on: [ 'fore', 'hind' ], along: [ 0.6, 1 ] } },
	], fur: {
		sort: MANE, only: true, sag: 0.2, long: { back: 60, nape: 120, crown: 90, chin: 60, tail: 100, elbow: 60, knee: 60, foreleg: 12, shank: 12 },
		tufts: [
			// ( from between the antlers down the crest, standing up and blown back as a flame is; on along the spine, low )
			{ where: { on: 'head', along: [ 1.55, 2 ], high: [ 0.84, 1 ], soft: 0.05 }, long: 150, aside: 0.2, hang: 0.1, but: { lift: 0.3, wild: 0.7, lock: 1.6 } },
			{ where: { on: 'neck', high: [ 0.76, 1 ], soft: 0.06 }, long: 165, aside: 0.4, hang: 0.2, but: { lift: 0.42, wild: 0.8, lock: 1.6 } },
			{ where: { on: 'trunk', high: [ 0.94, 1 ], soft: 0.03 }, long: 74, aside: 0.3, hang: 0.14, but: { lift: 0.6, wild: 0.9, lock: 1.3 } },
			{ where: { on: 'head', along: [ 1.66, 2 ], high: [ - 0.35, 0.3 ], soft: 0.06 }, long: 150, aside: 0.12, hang: 0.16, but: { lift: 0.22, lock: 1.6 } },
			{ where: { on: 'head', of: 'jaw', near: [ 'chin', 30 ], high: [ - 1, - 0.8 ], soft: 0.08 }, long: 120, hang: 0.6, but: { lift: 0.9, wild: 0.7, lock: 1.4 } },
			{ where: { on: 'head', of: 'jaw', along: [ 0.9, 1.7 ], high: [ - 1, - 0.9 ], soft: 0.06 }, long: 80, hang: 0.5, but: { lift: 0.8, thick: 0.8 } },
			{ where: { on: 'neck', high: [ - 1, - 0.86 ], soft: 0.05 }, long: 96, hang: 0.8, but: { lift: 0.4, lock: 1.4, wild: 0.7 } },
			// ( the tail's plume; the flames at its elbows and hocks; the fringe over its hooves )
			{ where: { on: 'tail', along: [ 0.6, 1 ], soft: 0.14 }, long: 230, hang: 0.6, but: { lift: 0.4, lock: 1.5, wild: 0.7 } },
			{ where: { on: 'fore', along: [ 0.3, 0.46 ], soft: 0.03, high: [ 0.2, 1 ] }, long: 110, hang: 0.14, but: { lift: 0.5, lock: 1.5, thick: 0.9 } },
			{ where: { on: 'hind', along: [ 0.5, 0.64 ], soft: 0.03, high: [ 0.2, 1 ] }, long: 110, hang: 0.14, but: { lift: 0.5, lock: 1.5, thick: 0.9 } },
			{ where: { on: [ 'fore', 'hind' ], along: [ 0.8, 0.9 ], soft: 0.03 }, long: 40, hang: 0.6, but: { lift: 0.6, thick: 0.9 } },
		],
	} },
	flesh: bareFace( { skin: SKIN, pale: [ 0.085, 0.064, 0.036 ], dark: DARK, edge: [ 0.22, 0.135, 0.042 ] } ),
	eyes: AMBER,
	hide: { ...HIDES.hoofed, skin: { colour: SKIN, rough: 0.36, grain: [ 0.8, 1.5 ], creases: [ 0.7, 5 ], wet: 0.12 }, lid: { colour: DARK, rough: 0.45, wet: 0.3 }, mouth: { colour: [ 0.2, 0.034, 0.03 ], rough: 0.36, wet: 0.8 } },
	horn: { ...STUFFS, antler: DARK_ANTLER, spike: DARK_ANTLER },
	walks: [ 6, 6 ], bears: { neck: 12, nose: 8 },
	tail: { swing: [ 2.4, 1.6 ], damp: 0.6, weight: 0.3, hang: { way: [ 0, - 0.1, - 1 ], mid: [ 0, - 0.9, - 0.6 ], tip: [ 0, 0.2, - 1 ] } },
	trails: [ WAVING ],
};

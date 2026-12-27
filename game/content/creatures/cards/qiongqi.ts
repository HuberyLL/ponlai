// The qiongqi ( 穷奇 ), one of the four evils: a tiger with wings that sides with whoever is in the wrong. A tiger turned inside out: a coat like charcoal, and in it stripes like embers; bristles
// along its spine, as one of the old books gives it a hedgehog's hair; a vulture's dark wings, burnt at their edges.
import { CLOSE, ears, EYES, fangs, fringe, fur, HIDES, rims, stripes, STUFFS, whiskers } from '../Coats.ts';
import type { Card } from '../Card.ts';
import { TONES } from '../Palette.ts';
import { feather, pinions } from '../Quills.ts';
import type { Tone } from '../../../../packages/render/creatures.ts';

/** An ember: dark at the root, red, and bright at its end. */
const EMBER: Tone = { at: [ 0, 0.35, 0.7, 1 ], along: [ [ 0.03, 0.01, 0.007 ], [ 0.16, 0.022, 0.008 ], [ 0.46, 0.07, 0.013 ], [ 0.7, 0.2, 0.035 ] ], vary: 0.3 };
/** Charcoal, a breath of grey at the ends. */
const CHAR: Tone = { at: [ 0, 0.5, 0.88, 1 ], along: [ [ 0.009, 0.008, 0.008 ], [ 0.014, 0.013, 0.013 ], [ 0.034, 0.032, 0.033 ], [ 0.11, 0.104, 0.1 ] ], vary: 0.3 };

export const QIONGQI: Card = {
	name: 'qiongqi', tall: 1.3,
	body: {
		parts: { body: { tiger: 0.75, bear: 0.25 }, head: { roarer: 0.9, tiger: 0.1 }, ear: 'tiger', tail: 'cat' },
		grow: { head: 1.24, front: 1.14, fore: 1.1, ear: 0.66, muzzle: 1.14, chin: 1.08, nose: 1, eye: 1.3 },
		horns: fangs( 1.35 ), feet: 'lioness', paws: 1.3, neck: 6, nose: 10, eyes: { long: 1.2, open: 0.62, slant: 14 },
		wings: { long: 500, hand: 1.05, broad: 1.1, many: [ 10, 14, 5 ], flesh: 0.5, slope: - 4, out: 30, roll: 56 },
		build: { girth: { chest: [ 1.1, 1.1 ], neck1: 1.2, neck2: 1.2, neck3: 1.16, neck4: 1.1, humerus: 1.16, radius: 1.16 } },
	},
	coat: { tones: { ...TONES, ember: EMBER, char: CHAR }, fur: fur( CLOSE, 0.9, {
		long: { nose: 1, lip: 1.5, bridge: 2, face: 3, brow: 4, crown: 9, cheek: 34, jowl: 46, jaw: 8, chin: 10, throat: 36, nape: 26, ruff: 30, bib: 34, breast: 20, belly: 26, elbow: 24, tail: 14, tailTip: 18, foreleg: 4.6, shank: 5, forefoot: 2, hindfoot: 2.2 },
		but: { cheek: { wild: 1.5, lock: 1.5 }, jowl: { wild: 1.5, lock: 1.5 }, throat: { wild: 1.4, lock: 1.3 }, bib: { wild: 1.4, lock: 1.3 } },
		tufts: [
			...fringe( 50 ),
			// ( bristles from between its ears to its rump )
			{ where: { on: 'head', along: [ 1.3, 2 ], high: [ 0.86, 1 ], soft: 0.06 }, long: 62, but: { lift: 1.5, lock: 1.7, wild: 1.2, thick: 1.4 } },
			{ where: { on: 'neck', high: [ 0.8, 1 ], soft: 0.08, ragged: 0.1 }, long: 92, but: { lift: 1.4, lock: 1.8, wild: 1.2, thick: 1.4 } },
			{ where: { on: 'trunk', along: [ 0, 0.95 ], high: [ 0.92, 1 ], soft: 0.06, ragged: 0.1 }, long: 70, but: { lift: 1.3, lock: 1.8, wild: 1.2, thick: 1.4 } },
		],
	} ), paint: [
		{ tones: { char: 1 } },
		{ tones: { char: 0.5, umber: 0.5 }, where: { on: [ 'trunk', 'neck' ], high: [ - 1, - 0.5 ], soft: 0.2 }, share: 0.6 },
		...stripes( { ember: 0.94, amber: 0.06 }, { apart: 76, wide: 0.17, head: 1.3, uneven: 0.8, swerve: [ 28, 2.6 ], split: 0.2, high: - 0.7, legs: 0.62 } ),
		{ tones: { ember: 1 }, where: { on: 'head', along: [ 0.84, 1.6 ], high: [ - 0.9, 0.7 ], soft: 0.06, ragged: 0.06 }, stripes: { apart: 27, wide: 0.24, uneven: 0.8, swerve: [ 16, 3 ] }, share: 0.94 },
		// ( embers down its nose, about its lips and over its eyes )
		{ tones: { ember: 0.7, umber: 0.3 }, where: { on: 'head', along: [ 0.12, 0.96 ], high: [ 0.72, 1 ], soft: 0.14, ragged: 0.14 }, share: 0.6 },
		{ tones: { grizzle: 0.6, peat: 0.4 }, where: { on: 'head', along: [ 0, 0.62 ], high: [ - 1, - 0.1 ], soft: 0.16, ragged: 0.1 }, share: 0.85 },
		{ tones: { ember: 1 }, where: [ { on: 'head', along: [ 0.94, 1.02 ], high: [ 0.5, 0.86 ], soft: 0.04, ragged: 0.06, grain: 0.03 }, { on: 'head', along: [ 1.12, 1.19 ], high: [ 0.6, 0.94 ], soft: 0.04, ragged: 0.06, grain: 0.03 } ], share: 0.9 },
		...rims( { black: 1 }, 1.9, 0.98 ),
		...ears( { char: 1 }, { umber: 0.6, char: 0.4 }, { ember: 1 } ),
	] },
	plumage: pinions(
		{ soot: { colour: [ 0.016, 0.014, 0.014 ], vary: 0.2 }, ash: { colour: [ 0.055, 0.048, 0.046 ], vary: 0.25 }, burnt: { colour: [ 0.32, 0.075, 0.016 ], vary: 0.25 }, brown: { colour: [ 0.1, 0.045, 0.026 ], vary: 0.2 } },
		{
			primary: feather( 'primary', [ { ink: 'burnt' }, { ink: 'soot', along: [ 0.24, 1 ], soft: 0.14 } ] ),
			secondary: feather( 'secondary', [ { ink: 'soot' }, { ink: 'ash', along: [ 0.1, 0.8 ], soft: 0.1, share: 0.5 }, { ink: 'burnt', along: [ 0.86, 1 ], soft: 0.05 } ] ),
			covert: feather( 'covert', [ { ink: 'soot' }, { ink: 'ash', along: [ 0.3, 0.9 ], soft: 0.2, share: 0.6 }, { ink: 'burnt', edge: 0.16, soft: 0.07, share: 0.8 } ] ),
			under: feather( 'covert', [ { ink: 'brown' }, { ink: 'burnt', along: [ 0.5, 1 ], soft: 0.3, share: 0.7 } ] ),
		}, { size: 1.1, thick: 12 } ),
	eyes: { ...EYES.tiger, iris: [ 0.3, 0.3, 0.02 ], inner: [ 0.66, 0.62, 0.1 ], pupil: [ 0.2, 0.42 ] }, whiskers: whiskers( 84, 0.04, 0.16 ), horn: STUFFS,
	hide: { ...HIDES.cat, skin: { colour: [ 0.03, 0.022, 0.02 ], rough: 0.7 }, arm: { colour: [ 0.02, 0.016, 0.015 ], rough: 0.9 }, nose: { colour: [ 0.03, 0.02, 0.019 ], rough: 0.56, grain: [ 0.8, 1 ], wet: 0.3 } },
	walks: [ 14, 4 ], bears: { neck: 30, nose: 8, jaw: 3 },
	tail: { swing: [ 3, 1.8 ], damp: 0.65, weight: 0.3, hang: { way: [ 0, - 0.5, - 0.86 ], mid: [ 0, - 0.7, - 0.7 ], tip: [ 0, 0.5, - 0.9 ] } },
};

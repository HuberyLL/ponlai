// The cheetah ( Acinonyx jubatus ): a hound's body on a cat, deep in the chest and drawn in at the loins, a small round head, whole spots, and a black tear from each eye to the mouth.
import { CLOSE, ears, EYES, fur, HIDES, jaws, rims, STUFFS, under, whiskers } from '../Coats.ts';
import type { Card } from '../Card.ts';
import { TONES } from '../Palette.ts';

const DARK = { black: 0.8, umber: 0.2 };

export const CHEETAH: Card = {
	name: 'cheetah', tall: 0.8,
	body: {
		mix: { body: { cheetah: 1 }, ear: { cheetah: 0.5, lioness: 0.5 } },
		grow: { ear: 0.72, eye: 1.05 },
		neck: 22, eyes: { long: 1.05, open: 0.92, slant: 4 },
	},
	coat: { tones: TONES, fur: fur( CLOSE, 0.95, { long: { nape: 20, ruff: 18, cheek: 16, jowl: 15, tailTip: 16 } } ), paint: [
		{ tones: { honey: 0.4, hay: 0.4, fawn: 0.2 } },
		...under( { snow: 0.6, ivory: 0.4 }, - 0.42 ),
		{ tones: { honey: 0.4, hay: 0.6 }, where: { on: 'head' } },
		...jaws( { snow: 0.7, ivory: 0.3 }, { high: 0, cheeks: - 0.2 } ),
		{ tones: DARK, share: 0.95, where: [ { on: [ 'trunk', 'neck' ], high: [ - 0.66, 1 ], soft: 0.08 }, { on: [ 'fore', 'hind' ], along: [ 0, 0.9 ], soft: 0.08 }, { on: 'head', along: [ 1.02, 2 ], high: [ - 0.4, 1 ], soft: 0.08 }, { on: 'tail', along: [ 0, 0.64 ], soft: 0.06 } ],
			spots: { apart: { else: 27, neck: 20, fore: 19, hind: 21, head: 11, tail: 24 }, size: 0.5, uneven: 0.35 } },
		{ tones: DARK, where: { on: 'tail', along: [ 0.62, 0.94 ], soft: 0.04 }, stripes: { apart: 34, wide: 0.42, uneven: 0.3 }, share: 0.95 },
		{ tones: { snow: 1 }, where: { on: 'tail', along: [ 0.94, 1 ], soft: 0.03 } },
		// ( the tear: down beside the nose from the inner corner of the eye )
		{ tones: { black: 1 }, where: { on: 'head', along: [ 0.34, 0.92 ], high: [ [ [ 0.34, - 0.16 ], [ 0.62, 0.16 ], [ 0.92, 0.4 ] ], [ [ 0.34, 0.02 ], [ 0.62, 0.34 ], [ 0.92, 0.58 ] ] ], soft: 0.03, ragged: 0.03 }, share: 0.95 },
		...rims( { snow: 1 }, 1.8, 0.5 ), ...rims( { black: 1 }, 1.26, 0.95 ),
		...ears( { black: 0.6, umber: 0.4 }, { ivory: 0.6, hay: 0.4 }, { hay: 1 } ),
	] },
	eyes: EYES.gold, whiskers: whiskers( 60, 0.05, 0.14 ), hide: HIDES.cat, horn: STUFFS,
	walks: [ 12, 4 ], bears: { neck: 12, nose: 2 },
	tail: { swing: [ 3, 1.8 ], damp: 0.65, weight: 0.3, hang: { way: [ 0, - 0.75, - 0.66 ], mid: [ 0, - 1, - 0.35 ], tip: [ 0, 0.2, - 1 ] } },
};

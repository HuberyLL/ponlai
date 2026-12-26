// The hippopotamus: a barrel on short legs, smooth wet hide of a brown violet that turns to rose underneath, about its eyes and in its folds.
import { EYES, fur, HIDES, SHORT, STUFFS, whiskers } from '../Coats.ts';
import type { Card } from '../Card.ts';
import { TONES } from '../Palette.ts';

export const HIPPO: Card = {
	name: 'hippo', tall: 1.45,
	body: { mix: { body: { hippo: 1 }, ear: { bear: 1 }, tail: { cat: 1 } }, grow: { ear: 0.6, tail: 0.4 }, feet: 'pig', paws: 1.42, neck: 4, nose: 24, teeth: false, build: { girth: { tail1: 0.9, tail2: 0.8, tail3: 0.8, tail4: 0.7, tail5: 0.7, tail6: 0.6, tail7: 0.6, tail8: 0.6 } } },
	coat: { tones: TONES, fur: fur( SHORT, 1, { only: true, tufts: [ { where: { on: 'ear', inner: true }, long: 9 }, { where: { on: 'tail', along: [ 0.8, 1 ], soft: 0.06 }, long: 14 } ] } ), paint: [ { tones: { peat: 1 } } ] },
	flesh: { tones: { violet: [ 0.105, 0.078, 0.078 ], rose: [ 0.33, 0.165, 0.14 ], dark: [ 0.05, 0.038, 0.038 ] }, paint: [
		{ tones: { violet: 1 } }, { tones: { dark: 1 }, where: { high: [ 0.5, 1 ], soft: 0.3, ragged: 0.2 }, share: 0.5 },
		{ tones: { rose: 1 }, where: [ { on: [ 'trunk', 'neck' ], high: [ - 1, - 0.5 ], soft: 0.25, ragged: 0.2 }, { on: 'head', high: [ - 1, - 0.25 ], soft: 0.2, ragged: 0.2 }, { on: [ 'fore', 'hind' ], high: [ - 1, - 0.6 ], soft: 0.25 } ], share: 0.55 },
		{ tones: { rose: 1 }, where: [ { beside: [ 'eye', 1.7 ], soft: 0.4 }, { on: 'ear', inner: true } ], share: 0.8 },
	] },
	eyes: EYES.boar, whiskers: whiskers( 26, - 0.05, 0.16 ), horn: STUFFS,
	hide: { ...HIDES.hoofed, skin: { colour: [ 0.105, 0.078, 0.078 ], rough: 0.36, wet: 0.45, creases: [ 0.35, 16 ] }, nose: { colour: [ 0.13, 0.085, 0.08 ], rough: 0.36, grain: [ 0.4, 1.4 ], wet: 0.5, creases: [ 0.25, 12 ] }, lip: { colour: [ 0.2, 0.1, 0.09 ], rough: 0.36, wet: 0.5 } },
	walks: [ 4, 2 ], bears: { neck: 10, nose: 2 },
	tail: { swing: [ 3, 2 ], damp: 0.6, weight: 0.3, hang: { way: [ 0, - 0.8, - 0.6 ], tip: [ 0, - 1, - 0.1 ] } },
};

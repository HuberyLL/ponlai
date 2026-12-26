// The rhinoceros ( Ceratotherium simum ): slate hide in folds, creased all over, two horns one behind the other, hair on its ears and its tail alone.
import { EYES, fur, HIDES, SHORT, STUFFS, tassel } from '../Coats.ts';
import type { Card } from '../Card.ts';
import { TONES } from '../Palette.ts';

export const RHINO: Card = {
	name: 'rhino', tall: 1.7, hooved: true,
	body: {
		mix: { body: { rhino: 1 }, tail: { cat: 1 } }, grow: { tail: 0.62 }, feet: 'pig', neck: 4, nose: 40,
		horns: [ { stuff: 'horn', bone: 'head', cell: 2.6, furrow: 0.06, many: 9, long: 5, beams: [
			{ path: [ [ 0, 446, 446 ], [ 0, 478, 458 ], [ 0, 516, 462 ], [ 0, 556, 454 ], [ 0, 590, 436 ] ], r: [ 21, 15, 10.5, 6, 0.9 ] },
			{ path: [ [ 0, 470, 414 ], [ 0, 492, 418 ], [ 0, 516, 416 ], [ 0, 532, 410 ] ], r: [ 16, 11, 6, 0.9 ] },
		] } ],
		build: { girth: { tail1: 0.8, tail2: 0.7, tail3: 0.6, tail4: 0.55, tail5: 0.5, tail6: 0.5, tail7: 0.5, tail8: 0.5 } },
	},
	coat: { tones: TONES, fur: fur( SHORT, 1, { only: true, tufts: [ ...tassel( 46, 0.8 ), { where: { on: 'ear', along: [ 0.7, 1 ], soft: 0.08 }, long: 18, but: { lift: 1.2 } } ] } ), paint: [ { tones: { peat: 0.6, slate: 0.4 } } ] },
	flesh: { tones: { slate: [ 0.13, 0.12, 0.108 ], dust: [ 0.2, 0.175, 0.145 ], dark: [ 0.07, 0.062, 0.056 ] }, paint: [ { tones: { slate: 1 } }, { tones: { dust: 1 }, where: { high: [ 0.2, 1 ], soft: 0.4, ragged: 0.3, grain: 0.3 }, share: 0.6 }, { tones: { dark: 1 }, where: { beside: [ 'eye', 1.5 ], soft: 0.3 }, share: 0.7 }, { tones: { dark: 1 }, where: { on: 'trunk', high: [ - 1, - 0.6 ], soft: 0.2 }, share: 0.4 } ] },
	eyes: EYES.boar, horn: { ...STUFFS, horn: { tones: [ [ 0.1, 0.088, 0.075 ], [ 0.085, 0.074, 0.064 ], [ 0.06, 0.052, 0.046 ], [ 0.04, 0.036, 0.032 ] ], furrow: 0.5, rough: [ 0.7, 0.36 ] } },
	hide: { ...HIDES.hoofed, skin: { colour: [ 0.17, 0.158, 0.145 ], rough: 0.78, creases: [ 0.5, 8 ] }, nose: { colour: [ 0.12, 0.11, 0.1 ], rough: 0.66, grain: [ 0.4, 1.4 ], creases: [ 0.45, 6 ] }, hoof: { colour: [ 0.13, 0.115, 0.1 ], rough: 0.6, grain: [ 0.2, 2 ] } },
	walks: [ 4, 2 ], bears: { neck: 10, nose: 2 },
	tail: { swing: [ 4, 3 ], damp: 0.6, weight: 0.4, hang: { way: [ 0, - 0.6, - 0.8 ], mid: [ 0, - 1, - 0.3 ], tip: [ 0, - 1, - 0.06 ] } },
};

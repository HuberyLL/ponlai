// The pixiu ( 貔貅 ), which swallows gold and lets none of it out: a stocky lion the white of old jade, one horn bent back over its head, flames of hair at its shoulders and its hocks, a curled mane down its spine.
import { beard, collar, ears, EYES, fur, HIDES, rims, saddle, STUFFS, under, CLOSE } from '../Coats.ts';
import type { Card } from '../Card.ts';
import { TONES } from '../Palette.ts';

export const PIXIU: Card = {
	name: 'pixiu', tall: 0.95,
	body: {
		mix: { body: { lioness: 0.7, bear: 0.3 }, head: { guardian: 0.4, pixiu: 0.3, lioness: 0.3 }, nose: { guardian: 0.8, stonelion: 0.2 }, brow: { guardian: 0.7, stonelion: 0.3 }, ear: { lioness: 1 }, tail: { cat: 1 } },
		grow: { head: 1.28, front: 1.12, legs: 0.88, ear: 0.8, eye: 1.1, tail: 0.9 },
		feet: 'lioness', paws: 1.34, neck: 44, nose: 8, teeth: true, eyes: { long: 1.08, open: 0.95, slant: 12 },
		horns: [
			// ( in the middle of its brow, swept back )
			{ stuff: 'jade', bone: 'head', cell: 2, furrow: 0.14, many: 5, long: 4, beams: [ { path: [ [ 0, 520, 402 ], [ 0, 552, 396 ], [ 0, 584, 372 ], [ 0, 604, 334 ], [ 0, 608, 292 ], [ 0, 602, 262 ] ], r: [ 13, 12.4, 10.6, 8, 4.8, 0.9 ] } ] },
			{ stuff: 'tooth', bone: 'head', cell: 1, beams: [ { path: [ [ 14, 432, 456 ], [ 15.4, 422, 460 ], [ 16, 412, 459 ], [ 15, 403, 454 ] ], r: [ 4.2, 4, 2.8, 0.5 ] } ] },
		],
		build: { girth: { chest: [ 1.06, 1.08 ], belly: 1, neck1: 1.1, neck2: 1.12, neck3: 1.12, radius: 1.12, tail5: 1.3, tail6: 1.5, tail7: 1.5, tail8: 1.1 } },
	},
	coat: { tones: TONES, fur: fur( CLOSE, 1, { long: { tail: 40, tailTip: 60, belly: 26 }, tufts: [
		...collar( 74, { hang: 0.3 } ),
		{ where: { on: 'trunk', along: [ 0.1, 1 ], high: [ 0.92, 1 ], soft: 0.04 }, long: 46, but: { lift: 1.3, lock: 1.3 } },
		// ( tongues of flame: behind the shoulder, at the elbow and on the hock )
		{ where: { on: 'fore', along: [ 0.02, 0.3 ], high: [ 0.2, 1 ], soft: 0.08 }, long: 78, hang: - 0.3, but: { lift: 1.2, lock: 1.5 } },
		{ where: { on: 'fore', along: [ 0.38, 0.56 ], high: [ - 1, - 0.2 ], soft: 0.05 }, long: 52, hang: - 0.2, but: { lift: 1.3, lock: 1.5 } },
		{ where: { on: 'hind', along: [ 0.44, 0.66 ], high: [ - 1, - 0.1 ], soft: 0.05 }, long: 56, hang: - 0.2, but: { lift: 1.3, lock: 1.5 } },
		...beard( 56, 28 ),
	] } ), paint: [
		{ tones: { ivory: 0.6, cream: 0.4 } },
		...saddle( { cream: 0.7, honey: 0.3 }, 0.45 ),
		...under( { snow: 0.7, ivory: 0.3 }, - 0.4 ),
		{ tones: { ivory: 0.7, ash: 0.3 }, where: { on: 'head' } },
		// ( the mane and the flames: honey, their ends in the fire )
		{ tones: { brand: 0.6, honey: 0.4 }, where: [ { on: 'head', along: [ 1.16, 2 ], high: [ [ [ 1.16, 0.7 ], [ 1.4, 0.2 ], [ 1.65, - 0.7 ], [ 2, - 1 ] ], 1 ], soft: 0.09, ragged: 0.12 }, { on: 'neck' }, { on: 'trunk', along: [ 0, 0.14 ], soft: 0.08 }, { on: 'trunk', high: [ 0.92, 1 ], soft: 0.05 }, { on: 'fore', along: [ 0.02, 0.3 ], high: [ 0.2, 1 ], soft: 0.08 }, { on: 'fore', along: [ 0.38, 0.56 ], high: [ - 1, - 0.2 ], soft: 0.05 }, { on: 'hind', along: [ 0.44, 0.66 ], high: [ - 1, - 0.1 ], soft: 0.05 }, { on: 'tail', along: [ 0.35, 1 ], soft: 0.12 }, { on: 'head', near: [ 'chin', 26 ], soft: 0.1 } ], share: 0.95 },
		...rims( { honey: 0.6, peat: 0.4 }, 1.6, 0.7 ), ...rims( { black: 1 }, 1.2, 0.95 ),
		...ears( { cream: 0.7, honey: 0.3 }, { brand: 0.5, ivory: 0.5 } ),
	] },
	eyes: EYES.jade, hide: { ...HIDES.white, nose: { colour: [ 0.12, 0.06, 0.05 ], rough: 0.46, grain: [ 0.8, 1 ], wet: 0.3 } }, horn: STUFFS,
	walks: [ 8, 2 ], bears: { neck: 8, nose: 0 },
	tail: { swing: [ 3, 1.8 ], damp: 0.6, weight: 0.3, hang: { way: [ 0, 0.4, - 0.9 ], mid: [ 0, 0.95, - 0.2 ], tip: [ 0, 0.5, 0.8 ] } },
};

// The sika stag ( Cervus nippon ) in summer: red brown with white spots, a dark line down its back, a white rump, and antlers of four points.
import { dapples, ears, EYES, fur, HIDES, rims, SHORT, snout, STUFFS, tassel, under, whiskers } from '../Coats.ts';
import type { Card } from '../Card.ts';
import { TONES } from '../Palette.ts';

export const DEER: Card = {
	name: 'deer', tall: 0.98, hooved: true,
	body: {
		// ( its body lies between a goat's and a foal's )
		host: 'goat', pull: { body: [ 'horse', 0.4 ] }, head: 'stag',
		grow: { head: 0.94, tail: 0.8, legs: 1.05 }, neck: 58, nose: 30,
		horns: [ { stuff: 'antler', bone: 'head', cell: 2.2, furrow: 0.1, many: 7, beams: [
			{ path: [ [ 17, 514, 392 ], [ 22, 540, 380 ], [ 40, 598, 346 ], [ 66, 664, 324 ], [ 88, 728, 328 ], [ 94, 786, 348 ] ], r: [ 8.6, 8.4, 7.4, 6.6, 5, 0.9 ] },
			{ path: [ [ 24, 546, 377 ], [ 28, 566, 402 ], [ 32, 598, 428 ], [ 36, 632, 440 ] ], r: [ 5.6, 5, 3.8, 0.8 ] },
			{ path: [ [ 58, 646, 328 ], [ 62, 676, 352 ], [ 64, 716, 376 ] ], r: [ 5.2, 4.4, 0.8 ] },
			{ path: [ [ 84, 716, 326 ], [ 100, 752, 308 ], [ 112, 790, 298 ] ], r: [ 4.4, 3.6, 0.8 ] },
		] } ],
		build: { girth: { radius: 0.92, hand: 0.9, tibia: 0.92, foot: 0.9 } },
	},
	coat: { tones: TONES, fur: fur( SHORT, 1.7, { long: { ear: 3, innerRoot: 14, innerEar: 11, innerTip: 5 }, tufts: tassel( 26, 0.1 ) } ), paint: [
		{ tones: { roe: 0.8, fawn: 0.2 } },
		...under( { ivory: 0.7, hay: 0.3 }, - 0.62 ),
		{ tones: { fawn: 0.6, hay: 0.4 }, where: { on: [ 'fore', 'hind' ], along: [ 0.34, 1 ], soft: 0.14 } },
		{ tones: { peat: 0.7, roe: 0.3 }, where: [ { on: 'trunk', high: [ 0.955, 1 ], soft: 0.03, ragged: 0.02 }, { on: 'neck', high: [ 0.93, 1 ], soft: 0.05 } ], share: 0.85 },
		...dapples( { ivory: 0.8, snow: 0.2 }, { apart: 40, size: 0.36 } ),
		// ( the mirror: white about the tail, with a dark edge )
		{ tones: { peat: 1 }, where: { on: 'trunk', along: [ 0.955, 1 ], high: [ 0.1, 0.95 ], soft: 0.04 }, share: 0.6 },
		{ tones: { snow: 1 }, where: { on: 'trunk', along: [ 0.975, 1 ], high: [ - 0.2, 0.9 ], soft: 0.02 } },
		{ tones: { fawn: 0.6, dun: 0.4 }, where: { on: 'head' } },
		{ tones: { roe: 0.7, peat: 0.3 }, where: { on: 'head', along: [ 0.9, 2 ], high: [ 0.5, 1 ], soft: 0.16 }, share: 0.8 },
		...snout( { dun: 0.5, peat: 0.5 }, 0.2, 0.6 ),
		{ tones: { ivory: 1 }, where: { on: 'head', of: 'jaw', high: [ - 1, - 0.3 ], soft: 0.12 }, share: 0.85 },
		...rims( { ivory: 0.6, hay: 0.4 }, 1.6, 0.6 ), ...rims( { black: 1 }, 1.16, 0.9 ),
		...ears( { fawn: 0.6, dun: 0.4 }, { ivory: 0.8, hay: 0.2 }, { peat: 0.7, dun: 0.3 } ),
		{ tones: { snow: 1 }, where: { on: 'tail' } }, { tones: { peat: 0.6, roe: 0.4 }, where: { on: 'tail', high: [ 0.55, 1 ], soft: 0.2 }, share: 0.8 },
	] },
	eyes: EYES.deer, whiskers: whiskers( 34, - 0.1, 0.07 ), hide: HIDES.hoofed, horn: STUFFS,
	walks: [ 16, 4 ], bears: { neck: 6, nose: 10 },
	tail: { swing: [ 4, 3 ], damp: 0.7, weight: 0.2, hang: { way: [ 0, - 0.75, - 0.66 ], tip: [ 0, - 1, - 0.2 ] } },
};

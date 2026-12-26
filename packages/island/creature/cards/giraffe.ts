// The giraffe ( Giraffa camelopardalis ), which was led to the court of the Ming as a qilin: an okapi drawn up on its legs and its neck, russet patches with pale seams between.
import { ears, EYES, fur, HIDES, mane, rims, SHORT, snout, STUFFS, tassel, whiskers } from '../Coats.ts';
import type { Card } from '../Card.ts';
import { TONES } from '../Palette.ts';

export const GIRAFFE: Card = {
	name: 'giraffe', tall: 2.9, hooved: true,
	body: {
		mix: { body: { okapi: 1 }, ear: { goat: 0.5, horse: 0.5 }, tail: { cat: 1 } },
		grow: { head: 0.7, ear: 1.05, legs: 1.3, rump: 0.84, belly: 0.86, tail: 0.6 }, feet: 'goat', neck: 66, nose: 24,
		build: { long: { neck1: 2, neck2: 2.4, neck3: 2.5, neck4: 2.2 }, girth: { loin: [ 0.9, 0.86 ], back: [ 0.9, 0.9 ], neck1: [ 0.9, 0.84 ], neck2: [ 0.8, 0.7 ], neck3: [ 0.74, 0.64 ], neck4: [ 0.78, 0.68 ], radius: 0.88, hand: 0.84, tibia: 0.88, foot: 0.84 }, lean: { ear: [ 0, 0, - 16 ] } },
		horns: [ { stuff: 'horn', bone: 'head', cell: 2, beams: [ { path: [ [ 16, 520, 372 ], [ 20, 548, 362 ], [ 22, 572, 354 ], [ 22.5, 580, 351 ] ], r: [ 8, 6.4, 7.4, 3 ] } ] } ],
	},
	coat: { tones: TONES, fur: fur( SHORT, 0.8, { tufts: [ ...mane( 22, { up: true, wide: 0.05 } ), ...tassel( 120, 0.66 ) ] } ), paint: [
		{ tones: { hay: 0.6, ivory: 0.4 } },
		{ tones: { roe: 0.7, umber: 0.3 }, where: [ { on: [ 'trunk', 'neck' ], high: [ - 0.88, 1 ], soft: 0.06 }, { on: [ 'fore', 'hind' ], along: [ 0, 0.62 ], soft: 0.08 }, { on: 'head', along: [ 1.3, 2 ], high: [ - 0.5, 0.6 ], soft: 0.1 } ], spots: { apart: { else: 50, neck: 42, fore: 32, hind: 34, head: 14 }, size: 0.93, uneven: 0.06, soft: 0.03 } },
		{ tones: { hay: 0.6, fawn: 0.4 }, where: { on: 'head', along: [ 0, 1.3 ], soft: 0.1 }, share: 0.8 },
		...snout( { dun: 0.6, ivory: 0.4 }, 0.3, 0.7 ), ...rims( { black: 1 }, 1.3, 0.85 ),
		...ears( { ivory: 0.7, hay: 0.3 }, { ivory: 1 } ),
		{ tones: { umber: 0.8, black: 0.2 }, where: [ { on: 'neck', high: [ 0.95, 1 ], soft: 0.02 }, { on: 'tail', along: [ 0.6, 1 ], soft: 0.05 } ] },
	] },
	eyes: EYES.deer, whiskers: whiskers( 26, - 0.1, 0.05 ), hide: HIDES.hoofed, horn: { ...STUFFS, horn: { tones: [ [ 0.2, 0.11, 0.05 ], [ 0.16, 0.085, 0.04 ], [ 0.03, 0.02, 0.014 ] ], rough: [ 0.9, 0.8 ] } },
	walks: [ 10, 4 ], bears: { neck: 4, nose: 10 },
	tail: { swing: [ 3, 1.8 ], damp: 0.6, weight: 0.4, hang: { way: [ 0, - 0.75, - 0.66 ], mid: [ 0, - 1, - 0.16 ], tip: [ 0, - 1, - 0.02 ] } },
};

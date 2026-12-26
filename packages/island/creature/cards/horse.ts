// A horse ( Equus caballus ): a bay, its legs, its mane and its tail black, a star on its brow.
import { ears, EYES, fur, HIDES, mane, rims, SHORT, snout, socks, STUFFS, tassel, under, whiskers } from '../Coats.ts';
import type { Card } from '../Card.ts';
import { TONES } from '../Palette.ts';

export const HORSE: Card = {
	name: 'horse', tall: 1.6, hooved: true,
	body: {
		mix: { body: { horse: 1 } },
		grow: { head: 0.94, ear: 0.9, legs: 1.04 }, neck: 56, nose: 42,
		build: { girth: { neck1: [ 1, 1.04 ], neck2: [ 1, 1.05 ] } },
	},
	coat: { tones: { ...TONES, chestnut: { along: [ [ 0.05, 0.022, 0.012 ], [ 0.11, 0.045, 0.02 ], [ 0.21, 0.085, 0.034 ], [ 0.26, 0.108, 0.045 ], [ 0.24, 0.1, 0.042 ] ], vary: 0.1 } }, fur: fur( SHORT, 0.8, { tufts: [ ...mane( 110 ), ...tassel( 250, 0.06 ) ] } ), paint: [
		{ tones: { chestnut: 1 } },
		...under( { chestnut: 0.6, fawn: 0.4 }, - 0.75, 0.5 ),
		...socks( { black: 0.9, peat: 0.1 }, 0.52 ),
		...snout( { peat: 0.7, black: 0.3 }, 0.3, 0.8 ),
		{ tones: { snow: 1 }, where: { on: 'head', along: [ 0.95, 1.3 ], high: [ 0.9, 1 ], soft: 0.05, ragged: 0.03 } },
		...rims( { black: 1 }, 1.24, 0.8 ),
		...ears( { chestnut: 0.8, black: 0.2 }, { peat: 0.7, fawn: 0.3 }, { black: 1 } ),
		{ tones: { black: 1 }, where: [ { on: 'neck', high: [ 0.93, 1 ], soft: 0.03 }, { on: 'head', along: [ 1.5, 2 ], high: [ 0.84, 1 ], soft: 0.04 }, { on: 'trunk', along: [ 0, 0.07 ], high: [ 0.94, 1 ], soft: 0.02 }, { on: 'tail' } ] },
	] },
	eyes: EYES.deer, whiskers: whiskers( 30, - 0.1, 0.06 ), hide: HIDES.hoofed, horn: STUFFS,
	walks: [ 14, 4 ], bears: { neck: 8, nose: 8 },
	tail: { swing: [ 3, 1.8 ], damp: 0.6, weight: 0.5, hang: { way: [ 0, - 0.75, - 0.66 ], mid: [ 0, - 1, - 0.14 ], tip: [ 0, - 1, - 0.02 ] } },
};

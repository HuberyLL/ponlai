// The wild boar ( Sus scrofa ): all shoulder and head, narrow behind, under black bristles that stand up along its back, with tusks that curl out of its lip.
import { BRISTLES, crest, ears, EYES, fur, HIDES, rims, snout, socks, STUFFS, tassel, whiskers } from '../Coats.ts';
import type { Card } from '../Card.ts';
import { TONES } from '../Palette.ts';

export const BOAR: Card = {
	name: 'boar', tall: 0.88, hooved: true,
	body: {
		// ( a pig drawn high in front and narrow behind, on a goat's drier legs )
		mix: { body: { pig: 1 }, legs: { pig: 0.65, goat: 0.35 }, tail: { cat: 1 } },
		grow: { head: 1.2, front: 1.05, rump: 0.92, ear: 0.72, tail: 0.5, belly: 0.94 },
		feet: 'pig', neck: 0, nose: 34, eyes: { long: 1, open: 1 },
		horns: [
			{ stuff: 'tusk', bone: 'jaw', cell: 1.2, beams: [ { path: [ [ 14, 420, 448 ], [ 23, 424, 453 ], [ 30, 436, 454 ], [ 32, 451, 448 ] ], r: [ 4.6, 4.4, 3.2, 0.5 ] } ] },
			{ stuff: 'tusk', bone: 'head', cell: 1.2, beams: [ { path: [ [ 16, 426, 440 ], [ 24, 422, 444 ], [ 29, 430, 448 ] ], r: [ 4, 3.6, 0.8 ] } ] },
		],
		build: { girth: { chest: [ 0.92, 1.12 ], back: [ 0.86, 1 ], loin: [ 0.82, 0.92 ], pelvis: [ 0.86, 0.94 ], neck1: [ 0.94, 1.14 ], neck2: [ 0.96, 1.14 ], neck3: [ 0.98, 1.1 ], tail1: 0.6, tail2: 0.55, tail3: 0.5, tail4: 0.5, tail5: 0.5, tail6: 0.5, tail7: 0.5, tail8: 0.5 } },
	},
	coat: { tones: TONES, fur: fur( BRISTLES, 1, { tufts: [ ...crest( 62 ), ...tassel( 44, 0.72 ) ] } ), paint: [
		{ tones: { grizzle: 0.75, umber: 0.25 } },
		{ tones: { peat: 0.5, black: 0.5 }, where: { on: [ 'neck', 'trunk' ], high: [ 0.6, 1 ], soft: 0.2, ragged: 0.14 }, share: 0.7 },
		...socks( { black: 0.7, peat: 0.3 }, 0.4 ),
		{ tones: { grizzle: 0.8, peat: 0.2 }, where: { on: 'head' } },
		// ( worn pale along the jaw and behind the disc of the nose )
		{ tones: { reed: 0.5, grizzle: 0.5 }, where: { on: 'head', along: [ 0.24, 1.5 ], high: [ - 0.8, 0.05 ], soft: 0.16, ragged: 0.1 }, share: 0.6 },
		...snout( { peat: 0.7, black: 0.3 }, 0.2, 0.8 ),
		...rims( { black: 1 }, 1.5, 0.7 ),
		...ears( { black: 0.6, peat: 0.4 }, { grizzle: 0.6, reed: 0.4 } ),
		{ tones: { black: 0.6, peat: 0.4 }, where: { on: 'tail' } },
	] },
	eyes: EYES.boar, whiskers: whiskers( 34, - 0.05, 0.1 ), hide: { ...HIDES.hoofed, skin: { colour: [ 0.055, 0.042, 0.036 ], rough: 0.8 }, nose: { colour: [ 0.07, 0.045, 0.04 ], rough: 0.55, grain: [ 0.8, 1.4 ], wet: 0.3 } }, horn: STUFFS,
	walks: [ 4, 2 ], bears: { neck: 24, nose: 4 },
	tail: { swing: [ 4, 3 ], damp: 0.6, weight: 0.4, hang: { way: [ 0, - 0.5, - 0.86 ], mid: [ 0, - 1, - 0.4 ], tip: [ 0, - 1, - 0.1 ] } },
};

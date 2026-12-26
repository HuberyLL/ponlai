// The guardian lion ( 石狮 ) as if it were flesh: a lion under a brow of curls, with a broad flat nose and a mouth to its ears, a mane of thick locks each with its end curled up, and a plume of a tail.
import { ears, EYES, HIDES, rims, saddle, socks, STUFFS, under, whiskers } from '../Coats.ts';
import type { Card } from '../Card.ts';
import { LION } from '../Lion.ts';
import { TONES } from '../Palette.ts';

export const SHISHI: Card = {
	name: 'shishi', tall: 1.12,
	body: {
		// ( the stone one's brow and nose, a living one's jaw )
		mix: { body: { lioness: 0.8, bear: 0.2 }, head: { lioness: 0.5, guardian: 0.5 }, brow: { stonelion: 0.6, guardian: 0.4 }, nose: { stonelion: 0.75, lioness: 0.25 }, muzzle: { stonelion: 0.45, guardian: 0.3, lioness: 0.25 }, eye: { stonelion: 0.35, lioness: 0.65 }, chin: { guardian: 0.6, lioness: 0.4 }, skull: { lioness: 1 }, ear: { lioness: 1 }, tail: { cat: 1 } },
		grow: { head: 1.3, front: 1.1, ear: 0.6, legs: 0.94, nose: 1.1, muzzle: 1.12, eye: 1.25 },
		feet: 'lioness', paws: 1.36, neck: 38, nose: 12, teeth: true, eyes: { long: 1.05, open: 1, slant: 10 },
		horns: [ { stuff: 'tooth', bone: 'head', cell: 1, beams: [ { path: [ [ 14, 432, 456 ], [ 15.4, 422, 460 ], [ 16, 411, 459 ], [ 15, 402, 454 ] ], r: [ 4.4, 4.2, 3, 0.5 ] } ] } ],
		build: { girth: { chest: [ 1.08, 1.06 ], neck1: 1.1, neck2: 1.12, neck3: 1.1, humerus: 1.12, radius: 1.16, tail4: 1.2, tail5: 1.4, tail6: 1.6, tail7: 1.6, tail8: 1.2 } },
	},
	// ( the first lion's coat: its mane of curls )
	coat: { tones: TONES, fur: LION.coat!.fur, paint: [
		{ tones: { hay: 0.55, honey: 0.3, fawn: 0.15 } },
		...saddle( { honey: 0.6, fawn: 0.4 }, 0.5 ),
		...under( { cream: 0.6, ivory: 0.4 }, - 0.4 ),
		...socks( { hay: 0.7, cream: 0.3 }, 0.5 ),
		{ tones: { hay: 0.6, honey: 0.4 }, where: { on: 'head' } },
		{ tones: { cream: 0.6, ivory: 0.4 }, where: { on: 'head', along: [ 0, 0.62 ], high: [ - 1, 0.4 ], soft: 0.12 } },
		{ tones: { peat: 1 }, where: { on: 'head', whisker: 1.9, soft: 0.12 }, share: 0.7 },
		// ( the mane: gold at the face, deep amber further back )
		{ tones: { tawny: 0.45, amber: 0.35, gold: 0.2 }, where: [ { on: 'head', along: [ 1.12, 2 ], high: [ [ [ 1.12, 0.7 ], [ 1.36, 0.2 ], [ 1.6, - 0.7 ], [ 2, - 1 ] ], 1 ], soft: 0.08, ragged: 0.12, grain: 0.05 }, { on: 'neck' }, { on: 'trunk', along: [ 0, 0.2 ], soft: 0.08 }, { on: 'tail', along: [ 0.3, 1 ], soft: 0.12 } ] },
		{ tones: { amber: 0.7, cream: 0.3 }, where: { on: 'head', near: [ 'chin', 26 ], soft: 0.1 } },
		...rims( { peat: 1 }, 1.42, 0.85 ), ...rims( { black: 1 }, 1.18, 0.95 ),
		...ears( { peat: 0.7, tawny: 0.3 }, { hay: 0.6, cream: 0.4 } ),
	] },
	eyes: EYES.gold, whiskers: whiskers( 80, 0.05, 0.2 ), hide: HIDES.cat, horn: STUFFS,
	walks: [ 8, 2 ], bears: { neck: 10, nose: 0 },
	tail: { swing: [ 3, 1.8 ], damp: 0.6, weight: 0.3, hang: { way: [ 0, 0.5, - 0.86 ], mid: [ 0, 0.9, - 0.3 ], tip: [ 0, 0.7, 0.6 ] } },
};

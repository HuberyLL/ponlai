// The river otter ( Lutra ): a flat head as broad as its neck, small round ears, short legs, a tail as thick as a leg at its root, and fur that lies close as if it were wet.
import { CLOSE, ears, EYES, fur, HIDES, jaws, rims, STUFFS, under, whiskers } from '../Coats.ts';
import type { Card } from '../Card.ts';
import { TONES } from '../Palette.ts';

export const OTTER: Card = {
	name: 'otter', tall: 0.3,
	body: { mix: { body: { otter: 1 } }, grow: { ear: 0.8, legs: 0.9 }, paws: 1.1, neck: 34, eyes: { long: 0.95, open: 0.95 } },
	coat: { tones: TONES, fur: fur( CLOSE, 1.3, { long: { cheek: 14, jowl: 14, throat: 14, chin: 6, tail: 14, tailTip: 12, innerRoot: 10, innerEar: 8 } } ), paint: [
		{ tones: { umber: 0.55, sable: 0.45 } },
		...under( { dun: 0.5, tan: 0.5 }, - 0.4 ),
		{ tones: { ivory: 0.4, dun: 0.6 }, where: { on: 'neck', high: [ - 1, - 0.2 ], soft: 0.2 } },
		{ tones: { umber: 0.6, sable: 0.4 }, where: { on: 'head' } },
		...jaws( { ivory: 0.55, dun: 0.45 }, { high: - 0.15, cheeks: - 0.2 } ),
		...rims( { black: 1 }, 1.2, 0.8 ),
		...ears( { umber: 1 }, { umber: 0.6, dun: 0.4 } ),
	] },
	eyes: EYES.boar, whiskers: whiskers( 74, 0.05, 0.2 ), hide: HIDES.hound, horn: STUFFS,
	walks: [ 14, 6 ], bears: { neck: 8, nose: 4 },
	tail: { swing: [ 2.4, 1.6 ], damp: 0.7, weight: 0.3, hang: { way: [ 0, - 0.6, - 0.8 ], mid: [ 0, - 0.7, - 0.7 ], tip: [ 0, 0.1, - 1 ] } },
};

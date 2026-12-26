// The red panda ( Ailurus fulgens ): a round white-cheeked mask with red tears, white-edged ears, a coat like fire over black legs, a thick tail in rings.
import { ears, EYES, fur, HIDES, jaws, rims, socks, STUFFS, under, whiskers, WINTER } from '../Coats.ts';
import type { Card } from '../Card.ts';
import { TONES } from '../Palette.ts';

export const RED_PANDA: Card = {
	name: 'redpanda', tall: 0.34,
	body: { mix: { body: { redpanda: 1 } }, grow: { ear: 0.86, tail: 0.92, eye: 1.05 }, feet: 'cat', paws: 1.5, neck: 26, eyes: { long: 1, open: 1.05 } },
	coat: { tones: TONES, fur: fur( WINTER, 0.95, { long: { cheek: 38, jowl: 34, ear: 9, earTip: 12, forefoot: 13, hindfoot: 13, foreleg: 20, shank: 20, tail: 46, tailTip: 46 } } ), paint: [
		{ tones: { rust: 0.75, bay: 0.25 } },
		...under( { black: 0.8, umber: 0.2 }, - 0.35 ),
		...socks( { black: 0.8, umber: 0.2 }, 0.16 ),
		{ tones: { rust: 0.6, amber: 0.4 }, where: { on: 'head' } },
		...jaws( { snow: 0.8, ivory: 0.2 }, { high: 0.16, cheeks: 0.1 } ),
		{ tones: { snow: 1 }, where: { on: 'head', along: [ 0.92, 1.12 ], high: [ 0.5, 0.86 ], soft: 0.06 }, share: 0.9 },
		// ( the tear: from the eye down to the corner of the mouth and the throat )
		{ tones: { rust: 0.7, bay: 0.3 }, where: { on: 'head', along: [ 0.84, 1.14 ], high: [ - 1, 0.4 ], soft: 0.05, ragged: 0.05 }, share: 0.9 },
		{ tones: { amber: 0.6, cream: 0.4 }, where: { on: 'tail' }, stripes: { apart: 78, wide: 0.42, uneven: 0.2 }, share: 0.85 },
		...rims( { black: 1 }, 1.2, 0.8 ),
		...ears( { bay: 0.6, umber: 0.4 }, { snow: 0.9, ivory: 0.1 }, { snow: 1 } ),
	] },
	eyes: EYES.boar, whiskers: whiskers( 66, 0.05, 0.16 ), hide: HIDES.hound, horn: STUFFS,
	walks: [ 8, 4 ], bears: { neck: 8, nose: 4 },
	tail: { swing: [ 2.4, 1.6 ], damp: 0.7, weight: 0.3, hang: { way: [ 0, - 0.5, - 0.86 ], mid: [ 0, - 0.6, - 0.8 ], tip: [ 0, 0.1, - 1 ] } },
};

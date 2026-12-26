// The white tiger ( 白虎 ), which keeps the west: a tiger of the north, heavy in the shoulder, on broad paws, white with black stripes and cold blue eyes.
import { CLOSE, ears, EYES, fur, HIDES, rims, stripes, STUFFS, under, whiskers } from '../Coats.ts';
import type { Card } from '../Card.ts';
import { TONES } from '../Palette.ts';

export const WHITE_TIGER: Card = {
	name: 'baihu', tall: 1.08,
	body: {
		// ( whatever a lioness's head has over a cat's, a tiger's has more of: the long broad nose, the heavy muzzle, the small eyes far up )
		mix: { body: { lioness: 1.1, cat: - 0.1 }, head: { lioness: 1.25, cat: - 0.25 }, skull: { lioness: 0.9, cat: 0.1 }, eye: { lioness: 1 }, cheek: { lioness: 1 }, ear: { lioness: 1 } },
		grow: { head: 1.1, front: 1.04, fore: 1.06, ear: 0.72, muzzle: 1.14, nose: 1.16, chin: 1.2, cheek: 1.06, eye: 1.5 },
		paws: 1.14, neck: 26, eyes: { long: 1.24, open: 0.66, slant: 13 },
		build: { girth: { chest: [ 1.04, 1.06 ], neck1: 1.1, neck2: 1.14, neck3: 1.16, neck4: 1.12, humerus: 1.1, radius: 1.14 } },
	},
	coat: { tones: TONES, fur: fur( CLOSE, 1.2, { long: { brow: 3.4, crown: 5, cheek: 48, jowl: 58, throat: 34, bib: 26, belly: 26, tail: 14, tailTip: 15 } } ), paint: [
		{ tones: { ivory: 0.75, snow: 0.25 } },
		...under( { snow: 1 }, - 0.4 ),
		{ tones: { ash: 0.5, ivory: 0.5 }, where: { on: 'head', along: [ 0.2, 1 ], high: [ 0.4, 1 ], soft: 0.14 }, share: 0.8 },
		...stripes( { black: 0.8, umber: 0.2 }, { apart: 50, wide: 0.3, head: 1.34 } ),
		{ tones: { black: 0.8, umber: 0.2 }, where: { on: 'head', along: [ 0.8, 1.42 ], high: [ - 0.8, 0.66 ], soft: 0.06 }, stripes: { apart: 24, wide: 0.26, uneven: 0.7, swerve: [ 12, 3 ] }, share: 0.9 },
		// ( the mark of a king on its brow, 王: three bars and the upright through them )
		{ tones: { black: 0.9, umber: 0.1 }, where: [ ...[ 0.84, 1.04, 1.24 ].map( ( a ) => ( { on: 'head' as const, along: [ a, a + 0.052 ] as [ number, number ], high: [ 0.76, 1 ] as [ number, number ], soft: 0.014, ragged: 0.016 } ) ), { on: 'head', along: [ 0.84, 1.28 ], high: [ 0.975, 1 ], soft: 0.01, ragged: 0.01 } ], share: 0.95 },
		...ears( { black: 0.9, umber: 0.1 }, { snow: 0.8, ivory: 0.2 } ),
		// ( the white spot on the back of each ear )
		{ tones: { snow: 1 }, where: { on: 'ear', along: [ 0.34, 0.68 ], inner: false, soft: 0.1 }, share: 0.9 },
		// ( no stripe runs through an eye )
		{ tones: { snow: 1 }, where: { beside: [ 'eye', 2.1 ], soft: 0.35 }, share: 0.95 },
		...rims( { black: 1 }, 1.42, 0.95 ),
	] },
	eyes: EYES.ice, whiskers: whiskers( 92, 0.05, 0.2 ), horn: STUFFS,
	hide: { ...HIDES.cat, skin: { colour: [ 0.3, 0.2, 0.17 ], rough: 0.8 }, nose: { colour: [ 0.34, 0.125, 0.1 ], rough: 0.5, grain: [ 0.8, 1 ], wet: 0.3 } },
	walks: [ 10, 4 ], bears: { neck: 12, nose: 2 },
	tail: { swing: [ 3, 1.8 ], damp: 0.65, weight: 0.3, hang: { way: [ 0, - 0.75, - 0.66 ], mid: [ 0, - 1, - 0.35 ], tip: [ 0, 0.1, - 1 ] } },
};

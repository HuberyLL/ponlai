// The white tiger ( 白虎 ), which keeps the west and its metal: an old male of the north, heavy in the shoulder, on broad paws. Silver white, grey along
// the back and down the nose, with stripes like strokes of ink; its brows low over narrow, cold eyes, tufts of long hair on them, a ruff round its cheeks.
import { CLOSE, ears, EYES, fangs, fringe, fur, HIDES, rims, saddle, stripes, STUFFS, under, whiskers } from '../Coats.ts';
import type { Card } from '../Card.ts';
import { TONES } from '../Palette.ts';

const INK = { black: 0.88, umber: 0.12 };

export const WHITE_TIGER: Card = {
	name: 'baihu', tall: 1.16,
	body: {
		host: 'lioness', claws: { long: 1.9, thick: 1.45, out: 1, stuff: 'claw' }, pull: { body: [ 'tiger', 0.7 ], head: [ 'tiger', 0.6, { eye: 0, upper: 0.1, lower: 0.1, chin: 0.2 } ] }, grow: { head: 1.18, ear: 0.8 }, flews: 0.085,
		horns: fangs( 0.75 ), neck: 18, nose: 14, eyes: { long: 1.25, open: 0.64, slant: 9 },
		build: { girth: { chest: [ 1.06, 1.04 ], neck1: 1.08, neck2: 1.12, neck3: 1.12, neck4: 1.06, humerus: 1.1, radius: 1.12, hand: 1.12, fingers: 1.15, foot: 1.08, toes: 1.12 } },
	},
	coat: { tones: TONES, fur: fur( CLOSE, 0.85, {
		long: { nose: 1, lip: 1.5, bridge: 2, face: 3, brow: 4, crown: 7, cheek: 46, jowl: 58, jaw: 8, chin: 13, throat: 44, nape: 22, ruff: 32, bib: 36, breast: 20, belly: 30, elbow: 20, tail: 12, tailTip: 14, foreleg: 4.6, shank: 5, forefoot: 2, hindfoot: 2.2 },
		but: { cheek: { wild: 1.3, lock: 1.3 }, jowl: { wild: 1.3, lock: 1.3 }, throat: { wild: 1.3, lock: 1.2 }, bib: { wild: 1.3, lock: 1.2 } },
		tufts: [ ...fringe( 44 ), { where: { on: 'head', along: [ 0.98, 1.12 ], high: [ 0.36, 0.66 ], soft: 0.05 }, long: 17, but: { lift: 0.9, wild: 1.5, lock: 1.2 } } ],
	} ), paint: [
		{ tones: { ash: 0.8, snow: 0.2 } },
		...saddle( { ash: 0.4, smoke: 0.6 }, 0.1, 0.6 ),
		...under( { ash: 0.3, snow: 0.7 }, - 0.3 ),
		// ( grey down the nose and over the brow, white about the eyes, the lips and the cheeks )
		{ tones: { ash: 0.55, snow: 0.45 }, where: { on: 'head', along: [ 0, 1.7 ], high: [ - 1, [ [ 0.2, 0 ], [ 0.7, 0.1 ], [ 1.2, 0.2 ], [ 1.7, 0.1 ] ] ], soft: 0.12, ragged: 0.08 } },
		{ tones: { smoke: 0.75, umber: 0.25 }, where: { on: 'head', along: [ 0.1, 1.0 ], high: [ 0.56, 1 ], soft: 0.16, ragged: 0.12 }, share: 0.85 },
		{ tones: { smoke: 0.4, ash: 0.6 }, where: { on: 'head', along: [ 0.9, 1.4 ], high: [ 0.4, 1 ], soft: 0.2, ragged: 0.12 }, share: 0.7 },
		{ tones: { umber: 0.6, black: 0.4 }, where: { on: 'head', whisker: 2, soft: 0.12 }, share: 0.85 },
		...stripes( INK, { apart: 74, wide: 0.42, head: 1.3, uneven: 0.8, swerve: [ 26, 2.6 ], split: 0.62, high: - 0.5 } ),
		// ( short broken bars from the bridge of the nose up between the eyes )
		{ tones: INK, where: { on: 'head', along: [ 0.56, 0.98 ], high: [ 0.62, 1 ], soft: 0.08, ragged: 0.1 }, stripes: { apart: 15, wide: 0.3, uneven: 0.95, swerve: [ 12, 4 ] }, share: 0.85 },
		// ( across the cheeks from the eye back )
		{ tones: INK, where: { on: 'head', along: [ 0.66, 1.5 ], high: [ - 0.85, 0.5 ], soft: 0.06, ragged: 0.06 }, stripes: { apart: 24, wide: 0.36, uneven: 0.9, swerve: [ 16, 3 ] }, share: 0.94 },
		// ( the mark of a king on its brow, 王, as a brush would leave it: three bars and the upright through them )
		{ tones: INK, where: [ [ 0.93, 0.7, 0.075 ], [ 1.1, 0.8, 0.06 ], [ 1.27, 0.66, 0.085 ] ].map( ( [ a, h, w ] ) => ( { on: 'head' as const, along: [ a, a + w ] as [ number, number ], high: [ h, 1 ] as [ number, number ], soft: 0.03, ragged: 0.045, grain: 0.03 } ) ).concat( { on: 'head', along: [ 0.93, 1.34 ], high: [ 0.955, 1 ], soft: 0.02, ragged: 0.02, grain: 0.03 } ), share: 0.96 },
		...ears( INK, { snow: 0.7, ivory: 0.3 } ),
		// ( the white spot on the back of each ear )
		{ tones: { snow: 1 }, where: { on: 'ear', along: [ 0.34, 0.68 ], inner: false, soft: 0.1 }, share: 0.9 },
		// ( no stripe runs through an eye: white over it and under it, and black lids )
		{ tones: { snow: 1 }, where: { beside: [ 'eye', 2.1 ], soft: 0.4, ragged: 0.2 }, share: 0.85 },
		{ tones: INK, where: { on: 'head', along: [ 0.98, 1.1 ], high: [ 0.5, 0.86 ], soft: 0.05, ragged: 0.08, grain: 0.04 }, share: 0.9 },
		...rims( { black: 1 }, 1.45, 0.98 ),
	] },
	eyes: EYES.ice, whiskers: whiskers( 104, 0.055, 0.25 ), horn: STUFFS,
	hide: { ...HIDES.cat, skin: { colour: [ 0.2, 0.14, 0.12 ], rough: 0.8 }, nose: { colour: [ 0.13, 0.06, 0.052 ], rough: 0.52, grain: [ 0.8, 1 ], wet: 0.3 } },
	walks: [ 12, 4 ], bears: { neck: 18, nose: 6 },
	tail: { swing: [ 3, 1.8 ], damp: 0.65, weight: 0.3, hang: { way: [ 0, - 0.75, - 0.66 ], mid: [ 0, - 1, - 0.35 ], tip: [ 0, 0.1, - 1 ] } },
};

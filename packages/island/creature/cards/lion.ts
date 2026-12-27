// The lion ( Panthera leo ), the male: a sand-coloured coat, a mane that is gold at the face and nearly black on the breast, a tassel on its tail.
import { CLOSE, collar, ears, EYES, fringe, fur, HIDES, rims, STUFFS, tassel, under, whiskers } from '../Coats.ts';
import type { Card } from '../Card.ts';
import { TONES } from '../Palette.ts';

export const MALE_LION: Card = {
	name: 'malelion', tall: 1.15,
	body: {
		// ( of the sculpted one what a male has of his own: the brow, the broad muzzle, the chin )
		parts: { body: { lioness: 0.85, tiger: 0.15 }, head: { leo: 0.5, lioness: 0.5 }, brow: { leo: 0.6, lioness: 0.4 }, nose: { roarer: 0.6, leo: 0.2, lioness: 0.2 }, muzzle: { leo: 0.7, lioness: 0.3 }, eye: { leo: 0.5, lioness: 0.5 }, chin: { leo: 0.6, lioness: 0.4 }, skull: 'lioness', cheek: 'lioness', ear: 'lioness', tail: 'lioness' },
		grow: { head: 1.16, front: 1.08, ear: 0.7, fore: 1.04, eye: 1.16, nose: 0.92, muzzle: 1.2, chin: 1.08 },
		feet: 'lioness', paws: 1.16, neck: 32, nose: 14, eyes: { long: 1.16, open: 0.66, slant: 9 },
		build: { girth: { chest: [ 1.06, 1.06 ], neck1: 1.08, neck2: 1.1, neck3: 1.1, radius: 1.08 } },
	},
	coat: { tones: TONES, fur: fur( CLOSE, 1, { long: { chin: 26 }, tufts: [ ...collar( 104, { hang: 0.55 } ), ...fringe( 96 ), ...tassel( 52, 0.86 ) ] } ), paint: [
		{ tones: { fawn: 0.6, hay: 0.4 } },
		...under( { hay: 0.7, cream: 0.3 }, - 0.45 ),
		{ tones: { hay: 0.7, fawn: 0.3 }, where: { on: 'head' } },
		{ tones: { ivory: 0.7, cream: 0.3 }, where: { on: 'head', along: [ 0, 0.6 ], high: [ - 1, - 0.15 ], soft: 0.12 } },
		{ tones: { peat: 1 }, where: { on: 'head', whisker: 1.6, soft: 0.12 }, share: 0.6 },
		{ tones: { honey: 0.45, fawn: 0.35, tawny: 0.2 }, where: [ { on: 'head', along: [ 1.14, 2 ], high: [ [ [ 1.14, 0.8 ], [ 1.38, 0.3 ], [ 1.6, - 0.6 ], [ 2, - 1 ] ], 1 ], soft: 0.09, ragged: 0.12, grain: 0.05 }, { on: 'neck' }, { on: 'trunk', along: [ 0, 0.16 ], soft: 0.08 } ] },
		{ tones: { tawny: 0.6, peat: 0.4 }, where: [ { on: 'neck', along: [ 0, 0.6 ], soft: 0.2, ragged: 0.15 }, { on: 'trunk', along: [ 0, 0.16 ], soft: 0.08 }, { on: 'fore', along: [ 0, 0.14 ], soft: 0.06 } ], share: 0.8 },
		{ tones: { peat: 1 }, where: { on: 'tail', along: [ 0.86, 1 ], soft: 0.04 } },
		...rims( { cream: 0.6, hay: 0.4 }, 1.7, 0.6 ), ...rims( { black: 1 }, 1.24, 0.95 ),
		...ears( { peat: 0.7, fawn: 0.3 }, { hay: 0.6, cream: 0.4 } ),
	] },
	eyes: EYES.gold, whiskers: whiskers( 90, 0.05, 0.2 ), hide: { ...HIDES.cat, nose: { colour: [ 0.05, 0.03, 0.026 ], rough: 0.6, grain: [ 0.8, 1.4 ], wet: 0.12 } }, horn: STUFFS,
	walks: [ 10, 4 ], bears: { neck: 10, nose: 2 },
	tail: { swing: [ 3, 1.8 ], damp: 0.65, weight: 0.3, hang: { way: [ 0, - 0.75, - 0.66 ], mid: [ 0, - 1, - 0.35 ], tip: [ 0, - 0.4, - 0.9 ] } },
};

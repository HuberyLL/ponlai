// The guardian lion ( 瑞狮, 狮子 ) as if it were flesh: a great lion under heavy brows, its coat like old gilding, its mane and the plume of its tail in thick locks the blue of azurite, as on the painted lions of a temple.
import { CLOSE, ears, EYES, fangs, fur, HIDES, rims, saddle, STUFFS, under, whiskers } from '../Coats.ts';
import type { Card } from '../Card.ts';
import { TONES } from '../Palette.ts';
import type { Layer, Tone } from '../../../../packages/render/creatures.ts';

/** Azurite: nearly black at the root, worn to pale bronze at its ends. */
const AZURE: Tone = { at: [ 0, 0.3, 0.7, 0.9, 1 ], along: [ [ 0.008, 0.01, 0.014 ], [ 0.012, 0.028, 0.05 ], [ 0.02, 0.072, 0.125 ], [ 0.07, 0.14, 0.17 ], [ 0.27, 0.24, 0.16 ] ], vary: 0.3 };
/** Where the mane grows: from a line over its brow, behind the eyes and over its cheeks, round the neck, down to the elbows. */
const MANE = [ { on: 'head', along: [ 1.08, 2 ], high: [ [ [ 1.08, 0.94 ], [ 1.2, 0.5 ], [ 1.32, - 0.1 ], [ 1.46, - 0.6 ], [ 1.7, - 1 ] ], 1 ], soft: 0.08, ragged: 0.12, grain: 0.05 }, { on: 'neck' }, { on: 'trunk', along: [ 0, 0.2 ], soft: 0.08 }, { on: 'fore', along: [ 0, 0.15 ], soft: 0.06 } ] satisfies Layer[ 'where' ];

export const SHISHI: Card = {
	name: 'shishi', tall: 1.35,
	body: {
		parts: { body: { lioness: 0.8, tiger: 0.2 }, head: { leo: 0.6, lioness: 0.4 }, brow: { leo: 0.85, lioness: 0.15 }, nose: { roarer: 0.6, leo: 0.2, lioness: 0.2 }, muzzle: { leo: 0.7, lioness: 0.3 }, eye: { leo: 0.6, lioness: 0.4 }, chin: { leo: 0.6, lioness: 0.4 }, skull: 'lioness', cheek: 'lioness', ear: 'lioness', tail: 'cat' },
		grow: { head: 1.26, front: 1.14, fore: 1.1, ear: 0.7, muzzle: 1.24, chin: 1.12, nose: 0.92, eye: 1.16 },
		feet: 'lioness', paws: 1.3, neck: 28, nose: 12, horns: fangs( 1.1 ), eyes: { long: 1.18, open: 0.6, slant: 11 },
		build: { girth: { chest: [ 1.1, 1.06 ], neck1: 1.12, neck2: 1.14, neck3: 1.12, humerus: 1.12, radius: 1.16, tail6: 1.3, tail7: 1.5, tail8: 1.3 } },
	},
	coat: { tones: { ...TONES, azure: AZURE }, fur: fur( CLOSE, 1, { long: { chin: 14, lip: 5 }, tufts: [
		{ where: MANE.slice( 0, 1 ), long: 112, hang: 0.18, but: { lift: 1.05, lock: 1.9, curl: 0.3, wild: 0.7 } },
		{ where: MANE.slice( 1 ), long: 178, hang: 0.44, but: { lift: 1, lock: 2, curl: 0.35, wild: 0.7 } },
		{ where: { on: 'head', near: [ 'chin', 20 ], high: [ - 1, - 0.88 ], soft: 0.06 }, long: 40, hang: 0.7, but: { lift: 0.7, lock: 1.7 } },
		{ where: { on: 'tail', along: [ 0.66, 1 ], soft: 0.1 }, long: 120, hang: 0.35, but: { lift: 0.6, lock: 1.8, curl: 0.3 } },
		{ where: { on: 'fore', along: [ 0.32, 0.5 ], high: [ 0.3, 1 ], soft: 0.05 }, long: 62, hang: 0.4, but: { lift: 0.6, lock: 1.6 } },
	] } ), paint: [
		{ tones: { honey: 0.5, hay: 0.3, fawn: 0.2 } },
		...saddle( { fawn: 0.6, honey: 0.4 }, 0.5 ),
		...under( { hay: 0.6, cream: 0.4 }, - 0.45 ),
		{ tones: { honey: 0.55, hay: 0.45 }, where: { on: 'head' } },
		{ tones: { tawny: 0.8, umber: 0.2 }, where: { on: 'head', along: [ 0.3, 1.1 ], high: [ 0.86, 1 ], soft: 0.14 }, share: 0.55 },
		{ tones: { ivory: 0.6, cream: 0.4 }, where: { on: 'head', along: [ 0, 0.62 ], high: [ - 1, - 0.1 ], soft: 0.12 } },
		{ tones: { peat: 1 }, where: { on: 'head', whisker: 1.6, soft: 0.12 }, share: 0.7 },
		{ tones: { azure: 1 }, where: [ ...MANE, { on: 'tail', along: [ 0.66, 1 ], soft: 0.08 }, { on: 'fore', along: [ 0.32, 0.5 ], high: [ 0.3, 1 ], soft: 0.05 } ] },
		// ( gold again where the mane meets the face )
		{ tones: { honey: 0.6, tawny: 0.4 }, where: { on: 'head', along: [ 1.02, 1.36 ], high: [ - 0.9, 1 ], soft: 0.14, ragged: 0.2, grain: 0.05 }, share: 0.5 },
		{ tones: { ivory: 0.6, cream: 0.4 }, where: { on: 'head', of: 'jaw', along: [ 0, 0.8 ], soft: 0.1 } },
		{ tones: { umber: 0.8, black: 0.2 }, where: { beside: [ 'lip', 4 ], soft: 0.4, ragged: 0.1 }, share: 0.85 },
		...rims( { black: 1 }, 1.4, 0.95 ),
		...ears( { peat: 0.7, tawny: 0.3 }, { hay: 0.6, cream: 0.4 } ),
	] },
	eyes: EYES.gold, whiskers: whiskers( 90, 0.05, 0.2 ), hide: { ...HIDES.cat, nose: { colour: [ 0.032, 0.02, 0.018 ], rough: 0.62, grain: [ 0.8, 1.4 ], wet: 0.1 } }, horn: STUFFS,
	walks: [ 8, 2 ], bears: { neck: 14, nose: 6, jaw: 2 },
	tail: { swing: [ 3, 1.8 ], damp: 0.6, weight: 0.3, hang: { way: [ 0, 0.3, - 0.95 ], mid: [ 0, 0.6, - 0.7 ], tip: [ 0, 0.8, 0.3 ] } },
};

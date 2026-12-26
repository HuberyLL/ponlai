// The house mouse ( Mus musculus ): great thin ears, black beads of eyes, a tail as long as itself and nearly bare.
import { CLOSE, ears, EYES, fur, HIDES, jaws, STUFFS, under, whiskers } from '../Coats.ts';
import type { Card } from '../Card.ts';
import { TONES } from '../Palette.ts';

export const MOUSE: Card = {
	name: 'mouse', tall: 0.034,
	body: { mix: { body: { mouse: 1 } }, grow: { ear: 1.05 }, neck: 24, teeth: false },
	coat: { tones: TONES, fur: fur( CLOSE, 2.6, { long: { nose: 2, lip: 4, bridge: 6, face: 10, brow: 13, foreleg: 7, forefoot: 2.2, shank: 7, hindfoot: 2.2, tailRoot: 8, tail: 2.4, tailTip: 2.4, ear: 2, earTip: 1.8, earRoot: 12, innerRoot: 6, innerEar: 2, innerTip: 1.6 } } ), paint: [
		{ tones: { grizzle: 0.4, dun: 0.4, umber: 0.2 } },
		...under( { ash: 0.6, dun: 0.4 }, - 0.35 ), ...jaws( { ash: 0.6, dun: 0.4 }, { high: - 0.2, cheeks: - 0.3 } ),
		...ears( { dun: 0.6, umber: 0.4 }, { dun: 0.8, cream: 0.2 } ),
		{ tones: { ash: 0.6, cream: 0.4 }, where: { on: [ 'fore', 'hind' ], along: [ 0.72, 1 ], soft: 0.08 } }, { tones: { dun: 0.6, umber: 0.4 }, where: { on: 'tail' } },
	] },
	eyes: { ...EYES.deer, broad: 1, pupil: [ 0.7, 0.7 ] }, whiskers: whiskers( 150, 0.06, 0.2 ),
	hide: { ...HIDES.cat, skin: { colour: [ 0.4, 0.2, 0.165 ], rough: 0.6, creases: [ 0.3, 3 ] }, nose: { colour: [ 0.42, 0.17, 0.15 ], rough: 0.5, grain: [ 0.5, 1 ], wet: 0.3 } }, horn: STUFFS,
	walks: [ 14, 6 ], bears: { neck: 6, nose: 4 },
	tail: { swing: [ 5, 3 ], damp: 0.7, weight: 0.3, hang: { way: [ 0, - 0.7, - 0.7 ], mid: [ 0, - 0.5, - 0.85 ], tip: [ 0, 0.05, - 1 ] } },
};

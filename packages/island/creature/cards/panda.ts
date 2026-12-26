// The giant panda ( Ailuropoda melanoleuca ): cream, its legs, a band over its shoulders, its ears and the patches about its eyes black.
import { ears, EYES, fur, HIDES, STUFFS, WINTER } from '../Coats.ts';
import type { Card } from '../Card.ts';
import { TONES } from '../Palette.ts';

export const PANDA: Card = {
	name: 'panda', tall: 0.7, hips: 330,
	body: { parts: { body: 'panda' } },
	coat: { tones: TONES, fur: fur( WINTER, 0.62, { long: { ear: 14, earTip: 13, earRoot: 16, innerRoot: 16, innerEar: 14, innerTip: 12, face: 9, brow: 13, bridge: 5, nose: 2, lip: 3, tail: 34, tailTip: 34, forefoot: 11, hindfoot: 11, foreleg: 22, shank: 22, arm: 24 } } ), paint: [
		{ tones: { ivory: 0.75, cream: 0.25 } },
		{ tones: { hay: 0.6, ivory: 0.4 }, where: { on: [ 'trunk' ], high: [ - 1, - 0.4 ], soft: 0.3, ragged: 0.2 }, share: 0.5 },
		{ tones: { black: 0.85, peat: 0.15 }, where: [ { on: 'fore' }, { on: 'hind', along: [ 0.14, 1 ], soft: 0.06, ragged: 0.05 }, { on: 'trunk', along: [ 0, 0.26 ], soft: 0.05, ragged: 0.05 }, { on: 'neck', along: [ 0.72, 1 ], soft: 0.06, ragged: 0.05 } ] },
		{ tones: { black: 1 }, where: { on: 'head', line: [ [ - 0.7, 0.5, 1.2 ], [ 0.4, 0, 2.2 ], [ 1.6, - 1, 2.2 ], [ 2.8, - 2.4, 1.6 ] ], soft: 0.14 } },
		...ears( { black: 1 }, { black: 0.8, peat: 0.2 } ),
	] },
	eyes: { ...EYES.boar, broad: 0.88, pupil: [ 0.4, 0.4 ] }, hide: { ...HIDES.hound, skin: { colour: [ 0.1, 0.08, 0.07 ], rough: 0.8 } }, horn: STUFFS,
	bears: { neck: 2, nose: 4 },
	tail: { swing: [ 4, 3 ], damp: 0.8, weight: 0.1 },
};

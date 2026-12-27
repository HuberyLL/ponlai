// The chimpanzee ( Pan troglodytes ), upright, its arms at its sides: thin black hair, a bare face, ears and hands.
import { CLOSE, EYES, fur, HIDES, STUFFS } from '../Coats.ts';
import type { Card } from '../Card.ts';
import { TONES } from '../Palette.ts';

export const CHIMP: Card = {
	name: 'chimp', tall: 1.0, hips: 230,
	body: { parts: { body: 'chimp' }, build: { free: true, lean: { humerus: [ 0, 62, 0 ], radius: [ 0, 68, 0 ], hand: [ 0, 74, 0 ], fingers: [ 0, 74, 0 ] } } },
	coat: { tones: TONES, fur: fur( CLOSE, 1.4, { sag: 0.7, long: { crown: 18, cheek: 26, jowl: 24, nape: 26, ruff: 26, bib: 14, back: 24, rump: 22, flank: 24, breast: 12, belly: 12, arm: 30, elbow: 34, foreleg: 32, forefoot: 10, thigh: 24, knee: 22, shank: 24, hindfoot: 8, ear: 2, earTip: 2, chin: 9, throat: 12 } } ), paint: [
		{ tones: { black: 0.75, peat: 0.25 } }, { tones: { umber: 0.6, peat: 0.4 }, where: { on: 'trunk', high: [ 0.2, 1 ], soft: 0.3, ragged: 0.2 }, share: 0.3 }, { tones: { smoke: 1 }, where: { on: 'head', along: [ 0, 0.8 ], high: [ - 1, - 0.7 ], soft: 0.15 }, share: 0.6 },
	] },
	eyes: { ...EYES.boar, iris: [ 0.11, 0.045, 0.015 ], inner: [ 0.2, 0.09, 0.03 ], broad: 0.8, pupil: [ 0.4, 0.4 ], white: [ 0.05, 0.03, 0.024 ] },
	hide: { ...HIDES.hound, skin: { colour: [ 0.06, 0.042, 0.036 ], rough: 0.6, creases: [ 0.2, 8 ] }, face: { colour: [ 0.13, 0.078, 0.06 ], rough: 0.5, wet: 0.12, creases: [ 0.5, 6 ] }, lid: { colour: [ 0.09, 0.055, 0.045 ], rough: 0.5 } }, horn: STUFFS,
	bears: { neck: 0, nose: 0 },
};

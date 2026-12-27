// The gorilla, an old male on its knuckles: black, its back silver, its face, its breast and its hands bare.
import { CLOSE, EYES, fur, HIDES, STUFFS } from '../Coats.ts';
import type { Card } from '../Card.ts';
import { TONES } from '../Palette.ts';

export const GORILLA: Card = {
	name: 'gorilla', tall: 1.15, hips: 160,
	body: { parts: { body: 'gorilla' } },
	coat: { tones: { ...TONES, silver: { along: [ [ 0.05, 0.048, 0.046 ], [ 0.12, 0.115, 0.11 ], [ 0.24, 0.23, 0.22 ], [ 0.34, 0.33, 0.31 ], [ 0.4, 0.385, 0.365 ] ], vary: 0.2 } }, fur: fur( CLOSE, 1.7, { sag: 0.7, long: { crown: 22, cheek: 22, jowl: 22, nape: 24, ruff: 24, back: 16, rump: 20, flank: 20, breast: 9, bib: 10, belly: 20, arm: 34, elbow: 40, foreleg: 44, forefoot: 14, thigh: 28, knee: 26, shank: 28, hindfoot: 12, ear: 3, earTip: 3, earRoot: 8 } } ), paint: [
		{ tones: { black: 0.8, peat: 0.2 } },
		{ tones: { silver: 1 }, where: { on: 'trunk', along: [ 0.3, 1 ], high: [ 0.1, 1 ], soft: 0.2, ragged: 0.12 }, share: 0.85 },
		{ tones: { silver: 0.5, black: 0.5 }, where: { on: 'hind', along: [ 0, 0.3 ], soft: 0.2 }, share: 0.6 },
		{ tones: { umber: 0.7, black: 0.3 }, where: { on: 'head', along: [ 1, 2 ], high: [ 0.6, 1 ], soft: 0.2 }, share: 0.7 },
	] },
	eyes: { ...EYES.boar, iris: [ 0.09, 0.035, 0.012 ], inner: [ 0.18, 0.08, 0.025 ], broad: 0.8, pupil: [ 0.4, 0.4 ], white: [ 0.06, 0.035, 0.028 ] },
	hide: { ...HIDES.hound, skin: { colour: [ 0.03, 0.026, 0.025 ], rough: 0.6, creases: [ 0.25, 9 ] }, face: { colour: [ 0.036, 0.03, 0.029 ], rough: 0.44, wet: 0.15, creases: [ 0.55, 7 ] }, nose: { colour: [ 0.026, 0.022, 0.021 ], rough: 0.36, wet: 0.3, grain: [ 0.3, 1.2 ] }, lid: { colour: [ 0.02, 0.016, 0.015 ], rough: 0.45 } }, horn: STUFFS,
	bears: { neck: 0, nose: 0 },
};

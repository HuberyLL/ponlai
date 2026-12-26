// The African elephant ( Loxodonta africana ), a bull: grey hide in a net of creases, dusted with red earth, tusks, hair at the end of its tail.
import { EYES, fur, HIDES, SHORT, STUFFS, tassel } from '../Coats.ts';
import type { Card } from '../Card.ts';
import { TONES } from '../Palette.ts';

export const ELEPHANT: Card = {
	name: 'elephant', tall: 3.1, hooved: true, hips: 350,
	body: { parts: { body: 'elephant' } },
	coat: { tones: TONES, fur: fur( SHORT, 1, { only: true, tufts: [ ...tassel( 34, 0.82 ) ] } ), paint: [ { tones: { peat: 0.6, black: 0.4 } } ] },
	flesh: { tones: { grey: [ 0.115, 0.104, 0.096 ], dust: [ 0.21, 0.15, 0.11 ], dark: [ 0.055, 0.049, 0.046 ], rose: [ 0.3, 0.19, 0.16 ] }, paint: [
		{ tones: { grey: 1 } }, { tones: { dust: 1 }, where: { high: [ 0.1, 1 ], soft: 0.5, ragged: 0.4, grain: 0.2 }, share: 0.55 }, { tones: { dark: 1 }, where: { on: [ 'trunk', 'fore', 'hind' ], high: [ - 1, - 0.4 ], soft: 0.3, ragged: 0.2 }, share: 0.5 }, { tones: { rose: 1 }, where: [ { on: 'ear', along: [ 0.75, 1 ], soft: 0.3, ragged: 0.3 }, { on: 'barbel', along: [ 0.1, 1 ], high: [ - 1, 0.2 ], soft: 0.5, ragged: 0.4 } ], share: 0.35 },
		{ tones: { dark: 1 }, where: { beside: [ 'eye', 1.6 ], soft: 0.4 }, share: 0.7 },
	] },
	eyes: { ...EYES.ox, iris: [ 0.12, 0.055, 0.02 ], inner: [ 0.22, 0.12, 0.05 ], pupil: [ 0.4, 0.4 ] },
	hide: { ...HIDES.hoofed, skin: { colour: [ 0.115, 0.104, 0.096 ], rough: 0.74, creases: [ 0.55, 6.5 ] }, tusk: { colour: [ 0.62, 0.52, 0.36 ], rough: 0.32, wet: 0.2 }, lid: { colour: [ 0.05, 0.044, 0.042 ], rough: 0.6 } }, horn: STUFFS,
	walks: [ 0, 0 ], bears: { neck: 0, nose: 0 },
	tail: { swing: [ 4, 3 ], damp: 0.6, weight: 0.5 },
	trails: [ { bones: [ 1, 2, 3, 4, 5, 6, 7, 8 ].map( ( k ) => `barbel${ k }` ), swing: [ 3.4, 2.1 ], damp: 0.8, weight: 0.2, hang: { way: [ 0, - 0.75, 0.66 ], mid: [ 0, - 1, 0.1 ], tip: [ 0, - 0.8, 0.6 ] } } ],
};

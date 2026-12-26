// Trials of bodies put together from animals that were never laid on one another ( Figure.ts, Spliced ).
import { CLOSE, ears, EYES, fur, HIDES, rims, stripes, STUFFS, under, whiskers, WINTER } from '../Coats.ts';
import type { Card } from '../Card.ts';
import { TONES } from '../Palette.ts';

export const ELEPHANT_TIGER: Card = {
	name: 'trial-elephant-tiger', tall: 1.6, hips: 370,
	body: { spliced: { parts: { head: 'elephant', trunk: 'tiger', fore: 'tiger', hind: 'tiger' }, size: 93, cell: 2.6, naked: { hide: [ 'head', 'ear', 'barbel' ] } } },
	coat: { tones: TONES, fur: fur( CLOSE, 1.1, { long: { nape: 16, ruff: 20, bib: 20 } } ), paint: [ { tones: { tiger: 0.8, fawn: 0.2 } }, ...under( { ivory: 1 }, - 0.45 ), ...stripes( { black: 1 }, { apart: 46, wide: 0.32 } ) ] },
	eyes: { ...EYES.ox, iris: [ 0.12, 0.055, 0.02 ], inner: [ 0.22, 0.12, 0.05 ], pupil: [ 0.4, 0.4 ] },
	hide: { ...HIDES.cat, hide: { colour: [ 0.13, 0.115, 0.105 ], rough: 0.72, creases: [ 0.55, 6.5 ] }, tusk: { colour: [ 0.62, 0.52, 0.36 ], rough: 0.32, wet: 0.2 }, lid: { colour: [ 0.05, 0.044, 0.042 ], rough: 0.6 } }, horn: STUFFS,
	bears: { neck: 0, nose: 0 },
	tail: { swing: [ 3, 2 ], damp: 0.6, weight: 0.3 },
	trails: [ { bones: [ 1, 2, 3, 4, 5, 6, 7, 8 ].map( ( k ) => `barbel${ k }` ), swing: [ 3.4, 2.1 ], damp: 0.8, weight: 0.2, hang: { way: [ 0, - 0.75, 0.66 ], mid: [ 0, - 1, 0.1 ], tip: [ 0, - 0.8, 0.6 ] } } ],
};

const HALF = { panda: 1, tiger: 1 };
export const PANDA_TIGER: Card = {
	name: 'trial-panda-tiger', tall: 0.95, hips: 350,
	body: { spliced: { parts: { head: HALF, trunk: HALF, tail: 'tiger', fore: HALF, hind: HALF }, size: 118, cell: 2.8 } },
	coat: { tones: TONES, fur: fur( WINTER, 0.42, { long: { face: 7, brow: 9, bridge: 4, nose: 2, lip: 3, ear: 9, earTip: 8, forefoot: 6, hindfoot: 6 } } ), paint: [
		{ tones: { ivory: 0.7, cream: 0.3 } }, ...stripes( { black: 0.9, peat: 0.1 }, { apart: 58, wide: 0.36, legs: 0.3 } ),
		{ tones: { black: 0.9, peat: 0.1 }, where: { on: [ 'fore', 'hind' ], along: [ 0.42, 1 ], soft: 0.1, ragged: 0.06 } },
		{ tones: { black: 1 }, where: { on: 'head', line: [ [ - 0.7, 0.5, 1.2 ], [ 0.4, 0, 2 ], [ 1.6, - 1, 1.8 ], [ 2.6, - 2, 1 ] ], soft: 0.14 } }, ...rims( { black: 1 }, 1.5, 0.9 ), ...ears( { black: 1 }, { black: 0.7, peat: 0.3 } ),
	] },
	eyes: EYES.tiger, whiskers: whiskers( 60 ), hide: HIDES.hound, horn: STUFFS,
	bears: { neck: 4, nose: 2 },
	tail: { swing: [ 3, 2 ], damp: 0.6, weight: 0.3 },
};

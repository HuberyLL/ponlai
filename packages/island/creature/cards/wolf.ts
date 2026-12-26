// The wolf ( Canis lupus ) in its winter coat.
import { ears, EYES, fur, HIDES, jaws, rims, saddle, socks, STUFFS, tip, under, whiskers, WINTER } from '../Coats.ts';
import type { Card } from '../Card.ts';
import { TONES } from '../Palette.ts';

export const WOLF: Card = {
	name: 'wolf', tall: 0.85,
	body: {
		// ( a dog's body with a bigger head, a stronger chin, a narrower chest, longer legs and smaller ears )
		mix: { body: { dog: 1 }, muzzle: { dog: 0.72, lioness: 0.28 }, nose: { dog: 0.85, lioness: 0.15 }, chin: { dog: 0.5, lioness: 0.5 } },
		grow: { ear: 0.78, head: 1.17, muzzle: 1.1, nose: 1.08, chin: 1.08, legs: 1.05 },
		paws: 1.12, eyes: { long: 1.24, open: 0.8, slant: 13 },
		build: { girth: { chest: [ 0.94, 1.02 ], neck1: 1.08, neck2: 1.08, neck3: 1.08 } },
	},
	coat: { tones: TONES, fur: fur( WINTER ), paint: [
		{ tones: { pewter: 0.7, ash: 0.25, cream: 0.05 } },
		...saddle( { soot: 0.6, pewter: 0.4 }, 0.38 ),
		...under( { ivory: 0.6, ash: 0.4 }, - 0.45 ),
		...socks( { ivory: 0.5, ash: 0.35, cream: 0.15 }, 0.34 ),
		{ tones: { mist: 0.55, pewter: 0.4, tan: 0.05 }, where: { on: 'head' } },
		{ tones: { soot: 0.55, pewter: 0.45 }, where: { on: 'head', along: [ 0.9, 2 ], high: [ 0.55, 1 ], soft: 0.14 } },
		...jaws( { ivory: 0.75, milk: 0.25 }, { high: 0.1, cheeks: 0 } ),
		...rims( { black: 1 }, 1.26, 0.8 ),
		...ears( { tan: 0.15, soot: 0.5, pewter: 0.35 }, { straw: 0.4, ivory: 0.6 }, { black: 0.85, soot: 0.15 } ),
		...tip( { black: 0.8, soot: 0.2 }, 0.84 ),
	] },
	eyes: EYES.wolf, whiskers: whiskers( 58, 0.1, 0.12 ), hide: HIDES.hound, horn: STUFFS,
	tail: { swing: [ 4, 2.6 ], damp: 0.7, weight: 0.24, hang: { way: [ 0, - 0.7, - 0.7 ], mid: [ 0, - 1, - 0.3 ], tip: [ 0, - 0.95, - 0.4 ] } },
};

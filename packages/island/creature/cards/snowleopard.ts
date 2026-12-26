// The snow leopard ( Panthera uncia ): short in the leg, small in the ear, in thick smoky fur, with a tail as long as its body and as thick as an arm.
import { ears, EYES, fur, HIDES, jaws, rims, rosettes, STUFFS, under, whiskers, WINTER } from '../Coats.ts';
import type { Card } from '../Card.ts';
import { TONES } from '../Palette.ts';

const TAIL = Array.from( { length: 8 }, ( _, k ) => `tail${ k + 1 }` ), all = ( by: number ) => Object.fromEntries( TAIL.map( ( t ) => [ t, by ] ) );

export const SNOW_LEOPARD: Card = {
	name: 'snowleopard', tall: 0.62,
	body: {
		mix: { body: { lioness: 0.65, cat: 0.35 }, head: { lioness: 0.85, cat: 0.15 }, skull: { cat: 0.6, lioness: 0.4 }, ear: { lioness: 1 }, tail: { cat: 1 } },
		grow: { legs: 0.9, ear: 0.6, head: 1.04, muzzle: 1.06, nose: 1.06, chin: 1.08, eye: 1.2 },
		paws: 1.24, neck: 24, eyes: { long: 1.12, open: 0.74, slant: 7 },
		build: { long: all( 1.12 ), girth: { ...all( 1.5 ), neck2: 1.06, neck3: 1.08 } },
	},
	coat: { tones: TONES, fur: fur( WINTER, 0.46, { long: { crown: 15, cheek: 32, jowl: 32, belly: 40, bib: 38, tailRoot: 34, tail: 50, tailTip: 54, foreleg: 9, shank: 9, forefoot: 7, hindfoot: 7 }, but: { tail: { lift: 0.9, stout: 1 }, tailTip: { lift: 0.8, stout: 1 } } } ), paint: [
		{ tones: { ash: 0.6, mist: 0.2, ivory: 0.2 } },
		{ tones: { smoke: 0.35, ash: 0.4, cream: 0.25 }, where: { on: [ 'neck', 'trunk' ], high: [ 0.35, 1 ], soft: 0.2 }, share: 0.6 },
		...under( { snow: 0.8, ivory: 0.2 }, - 0.36 ),
		{ tones: { ash: 0.6, smoke: 0.25, ivory: 0.15 }, where: { on: 'head' } },
		...jaws( { snow: 0.8, ivory: 0.2 }, { high: 0.12, cheeks: - 0.05 } ),
		...rosettes( { black: 0.55, umber: 0.45 }, { smoke: 0.7, mist: 0.3 }, { apart: 62 } ),
		...ears( { black: 0.7, umber: 0.3 }, { ivory: 0.6, ash: 0.4 } ),
		{ tones: { ash: 1 }, where: { on: 'ear', along: [ 0.35, 0.75 ], inner: false, soft: 0.12 }, share: 0.85 },
		...rims( { black: 1 }, 1.26, 0.9 ),
	] },
	eyes: EYES.leopard, whiskers: whiskers( 100, 0.05, 0.17 ), hide: HIDES.cat, horn: STUFFS,
	walks: [ 10, 4 ], bears: { neck: 12, nose: 2 },
	tail: { swing: [ 2.4, 1.4 ], damp: 0.65, weight: 0.3, hang: { way: [ 0, - 0.7, - 0.7 ], mid: [ 0, - 1, - 0.6 ], tip: [ 0, 0.35, - 1 ] } },
};

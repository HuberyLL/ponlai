// The water buffalo ( 水牛, Bubalus bubalis ): a grey barrel on short strong legs, its head held low and level, a crescent of horn swept back over its neck.
import { beard, ears, EYES, fur, HIDES, rims, SHORT, snout, socks, STUFFS, tassel, under, whiskers } from '../Coats.ts';
import type { Card } from '../Card.ts';
import { TONES } from '../Palette.ts';

export const BUFFALO: Card = {
	name: 'buffalo', tall: 1.55, hooved: true,
	body: {
		mix: { body: { bull: 1 }, legs: { bull: 0.8, goat: 0.2 }, tail: { cat: 1 } },
		grow: { head: 1.06, ear: 1.12, tail: 0.62, legs: 0.96 },
		feet: 'goat', paws: 1.15, neck: 12, nose: 36, eyes: { long: 1.05, open: 1.05 },
		horns: [ { stuff: 'horn', bone: 'head', cell: 2.6, furrow: 0.1, many: 5, long: 3, beams: [
			{ path: [ [ 20, 532, 370 ], [ 46, 536, 364 ], [ 82, 528, 342 ], [ 110, 515, 304 ], [ 123, 505, 256 ], [ 119, 502, 212 ], [ 104, 508, 180 ] ], r: [ 15, 15, 13.8, 11.8, 8.8, 5, 1.2 ], flat: 0.66 },
		] } ],
		build: { girth: { tail1: 0.8, tail2: 0.7, tail3: 0.65, tail4: 0.6, tail5: 0.6, tail6: 0.6, tail7: 0.6, tail8: 0.6, neck1: [ 1, 0.92 ], neck2: [ 1, 0.9 ] }, lean: { ear: [ 0, 0, - 16 ] } },
	},
	// ( thin hair that lets the slate of its hide through; white stockings and a white bar across the throat )
	coat: { tones: TONES, fur: fur( SHORT, 2, { tufts: [ ...tassel( 52, 0.74 ), ...beard( 16, 26 ) ], long: { innerRoot: 16, innerEar: 12, ear: 6, crown: 10, brow: 6 } } ), paint: [
		{ tones: { slate: 0.8, umber: 0.2 } },
		{ tones: { umber: 0.6, slate: 0.4 }, where: { on: [ 'neck', 'trunk' ], high: [ 0.5, 1 ], soft: 0.2, ragged: 0.12 }, share: 0.6 },
		...under( { slate: 0.5, smoke: 0.5 }, - 0.7 ),
		...socks( { smoke: 0.7, dun: 0.3 }, 0.56 ),
		{ tones: { ash: 0.6, dun: 0.4 }, where: { on: 'neck', along: [ 0.62, 0.8 ], high: [ - 1, - 0.45 ], soft: 0.1 }, share: 0.6 },
		...snout( { black: 0.6, slate: 0.4 }, 0.16, 0.7 ),
		...rims( { dun: 0.6, smoke: 0.4 }, 1.5, 0.5 ), ...rims( { black: 1 }, 1.18, 0.9 ),
		...ears( { slate: 0.7, umber: 0.3 }, { dun: 0.6, ash: 0.4 } ),
		{ tones: { black: 0.7, umber: 0.3 }, where: { on: 'tail', along: [ 0.66, 1 ], soft: 0.08 } },
	] },
	eyes: EYES.ox, whiskers: whiskers( 34, - 0.1, 0.1 ), hide: { ...HIDES.hoofed, skin: { colour: [ 0.05, 0.043, 0.039 ], rough: 0.72 } }, horn: STUFFS,
	walks: [ 4, 2 ], bears: { neck: 20, nose: 6 },
	tail: { swing: [ 3.4, 2.2 ], damp: 0.6, weight: 0.5, hang: { way: [ 0, - 0.86, - 0.5 ], mid: [ 0, - 1, - 0.08 ], tip: [ 0, - 1, - 0.02 ] } },
};

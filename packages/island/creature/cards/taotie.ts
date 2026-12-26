// The taotie ( 饕餮 ), the glutton of the old bronzes: a mouth as broad as its head on the body of a bear and a bull, horns curled like a ram's, tusks, claws, and a mane like rusted iron.
import { beard, collar, crest, ears, EYES, fur, HIDES, rims, saddle, snout, socks, STUFFS, tassel, under, BRISTLES } from '../Coats.ts';
import type { Card } from '../Card.ts';
import { TONES } from '../Palette.ts';

export const TAOTIE: Card = {
	name: 'taotie', tall: 1.3,
	body: {
		// ( the guardian's head, drawn larger; under it all shoulder )
		mix: { body: { bull: 0.55, bear: 0.45 }, neck: { bear: 0.6, bull: 0.4 }, legs: { bear: 0.6, lioness: 0.4 }, head: { guardian: 1 }, ear: { cat: 0.5, bear: 0.5 }, tail: { cat: 1 } },
		grow: { head: 1.34, front: 1.1, neck: 1.12, ear: 0.7, tail: 0.6, legs: 0.94, rump: 0.96 },
		feet: 'lioness', paws: 1.3, neck: 20, nose: 6, teeth: true, eyes: { long: 1.05, open: 0.86, slant: 8 },
		horns: [
			// ( out of the skull, up, back, down and forward again )
			{ stuff: 'horn', bone: 'head', cell: 2.6, furrow: 0.16, many: 3, long: 2.4, beams: [ { path: [ [ 24, 520, 372 ], [ 44, 544, 360 ], [ 66, 558, 334 ], [ 84, 550, 300 ], [ 92, 520, 282 ], [ 92, 490, 292 ], [ 88, 474, 318 ], [ 86, 478, 342 ] ], r: [ 17, 17.5, 16.5, 14.5, 12, 9, 5.6, 1.2 ], flat: 0.8 } ] },
			{ stuff: 'tusk', bone: 'jaw', cell: 1.2, beams: [ { path: [ [ 12, 417, 448 ], [ 15, 427, 461 ], [ 18, 440, 466 ], [ 18.6, 453, 462 ] ], r: [ 4.6, 4.8, 3.4, 0.5 ] } ] },
		],
		build: { girth: { ...Object.fromEntries( Array.from( { length: 8 }, ( _, k ) => [ `tail${ k + 1 }`, 0.9 - 0.05 * k ] ) ) } },
	},
	coat: { tones: TONES, fur: fur( BRISTLES, 0.9, { tufts: [ ...collar( 64, { hang: 0.35 } ), ...crest( 92, 0.7 ), ...tassel( 60, 0.6 ), ...beard( 70, 34 ) ] } ), paint: [
		{ tones: { umber: 0.6, black: 0.25, grizzle: 0.15 } },
		...saddle( { black: 0.75, umber: 0.25 }, 0.3 ),
		...under( { peat: 0.6, rust: 0.4 }, - 0.5 ),
		...socks( { black: 0.8, umber: 0.2 }, 0.44 ),
		{ tones: { umber: 0.7, black: 0.3 }, where: { on: 'head' } },
		// ( the mane: rust over black )
		{ tones: { rust: 0.55, bay: 0.25, black: 0.2 }, where: [ { on: 'head', along: [ 1.16, 2 ], high: [ [ [ 1.16, 0.7 ], [ 1.4, 0.2 ], [ 1.65, - 0.7 ], [ 2, - 1 ] ], 1 ], soft: 0.1, ragged: 0.14 }, { on: 'neck' }, { on: 'trunk', along: [ 0, 0.16 ], soft: 0.08 }, { on: 'trunk', along: [ 0, 0.7 ], high: [ 0.86, 1 ], soft: 0.06 } ], share: 0.85 },
		{ tones: { rust: 0.6, amber: 0.4 }, where: { on: 'head', near: [ 'chin', 30 ], soft: 0.12 }, share: 0.8 },
		...snout( { black: 0.8, umber: 0.2 }, 0.3, 0.7 ),
		...rims( { rust: 1 }, 1.7, 0.6 ), ...rims( { black: 1 }, 1.24, 0.95 ),
		...ears( { black: 0.6, umber: 0.4 }, { rust: 0.6, peat: 0.4 } ),
		{ tones: { rust: 0.6, black: 0.4 }, where: { on: 'tail', along: [ 0.55, 1 ], soft: 0.1 } },
	] },
	eyes: EYES.gold, hide: { ...HIDES.cat, skin: { colour: [ 0.05, 0.036, 0.03 ], rough: 0.75 }, nose: { colour: [ 0.045, 0.03, 0.027 ], rough: 0.46, grain: [ 0.9, 1.2 ], wet: 0.3 } }, horn: STUFFS,
	walks: [ 6, 2 ], bears: { neck: 18, nose: 2 },
	tail: { swing: [ 3, 2 ], damp: 0.6, weight: 0.4, hang: { way: [ 0, - 0.5, - 0.86 ], mid: [ 0, - 1, - 0.35 ], tip: [ 0, - 0.9, - 0.4 ] } },
};

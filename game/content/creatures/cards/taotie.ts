// The taotie ( 饕餮 ), the glutton of the old bronzes, as if one had got up: a hide of dark bronze gone green in its hollows, with the bronzes' own scrolls laid into it in gold; a mouth as broad as its head on the body of a bear and a bull, horns curled like a ram's, tusks, claws, a black mane.
import { beard, BRISTLES, crest, EYES, fur, HIDES, STUFFS, tassel } from '../Coats.ts';
import type { Card } from '../Card.ts';
import { TONES } from '../Palette.ts';
import type { Tone } from '../../../../packages/render/creatures.ts';

const SOOT: Tone = { at: [ 0, 0.5, 0.86, 1 ], along: [ [ 0.008, 0.007, 0.006 ], [ 0.014, 0.012, 0.01 ], [ 0.04, 0.028, 0.016 ], [ 0.12, 0.07, 0.026 ] ], vary: 0.3 };

export const TAOTIE: Card = {
	name: 'taotie', tall: 1.3,
	body: {
		// ( the guardian's head, drawn larger; under it all shoulder )
		parts: { body: { bull: 0.55, bear: 0.45 }, neck: { bear: 0.6, bull: 0.4 }, legs: { bear: 0.6, lioness: 0.4 }, head: 'guardian', ear: { cat: 0.5, bear: 0.5 }, tail: 'cat' },
		grow: { head: 1.34, front: 1.1, neck: 1.12, ear: 0.7, tail: 0.8, legs: 0.96, rump: 0.96 },
		feet: 'lioness', paws: 1.3, neck: 20, nose: 6, teeth: true, eyes: { long: 1.1, open: 0.62, slant: 12 },
		horns: [
			// ( out of the skull, up, back, down and forward again )
			{ stuff: 'horn', bone: 'head', cell: 2.6, furrow: 0.16, many: 3, long: 2.4, beams: [ { path: [ [ 24, 520, 372 ], [ 44, 544, 360 ], [ 66, 558, 334 ], [ 84, 550, 300 ], [ 92, 520, 282 ], [ 92, 490, 292 ], [ 88, 474, 318 ], [ 86, 478, 342 ] ], r: [ 17, 17.5, 16.5, 14.5, 12, 9, 5.6, 1.2 ], flat: 0.8 } ] },
			{ stuff: 'tusk', bone: 'jaw', cell: 1.2, beams: [ { path: [ [ 12, 417, 448 ], [ 15, 427, 460 ], [ 17.5, 436, 465 ], [ 18.4, 446, 464 ] ], r: [ 4.8, 4.6, 3.2, 0.5 ] } ] },
		],
		build: { girth: { ...Object.fromEntries( Array.from( { length: 8 }, ( _, k ) => [ `tail${ k + 1 }`, 0.9 - 0.05 * k ] ) ) } },
	},
	// ( bare but for the mane, the brows, the beard and the tail's end )
	coat: { tones: { ...TONES, soot: SOOT }, fur: fur( BRISTLES, 0.9, { only: true, tufts: [ { where: [ { on: 'head', along: [ 1.2, 2 ], high: [ [ [ 1.2, 0.8 ], [ 1.45, 0.3 ], [ 1.7, - 0.5 ], [ 2, - 1 ] ], 1 ], soft: 0.08, ragged: 0.12 }, { on: 'neck' }, { on: 'trunk', along: [ 0, 0.09 ], high: [ - 1, 1 ], soft: 0.06, ragged: 0.1 } ], long: 78, hang: 0.55, but: { lift: 0.7, lock: 1.8 } }, ...crest( 104, 0.6 ), ...tassel( 80, 0.6 ), ...beard( 84, 30 ), { where: { on: 'ear', inner: true }, long: 16 } ] } ), paint: [ { tones: { soot: 0.8, black: 0.2 } } ] },
	// ( bronze: brown where it is rubbed, verdigris where it lies low, and scrolls laid into it in gold )
	flesh: { tones: { bronze: [ 0.075, 0.056, 0.034 ], rubbed: [ 0.17, 0.12, 0.062 ], verdigris: [ 0.04, 0.07, 0.056 ], dark: [ 0.022, 0.02, 0.017 ], gold: [ 0.4, 0.26, 0.085 ], maw: [ 0.13, 0.035, 0.028 ] }, paint: [
		{ tones: { bronze: 1 } },
		{ tones: { verdigris: 1 }, where: { high: [ - 1, 0.1 ], soft: 0.5, ragged: 0.6, grain: 0.12 }, share: 0.75 },
		{ tones: { rubbed: 1 }, where: [ { on: 'trunk', high: [ 0.55, 1 ], soft: 0.35, ragged: 0.4 }, { on: [ 'fore', 'hind' ], along: [ 0, 0.3 ], high: [ 0, 1 ], soft: 0.3, ragged: 0.4 } ], share: 0.55 },
		{ tones: { dark: 1 }, where: { on: [ 'fore', 'hind' ], along: [ 0.62, 1 ], soft: 0.2, ragged: 0.3 }, share: 0.75 },
		{ tones: { gold: 1 }, scrolls: { apart: { else: 74, hind: 66, fore: 60 }, turns: 1.9, square: 7, wide: 0.4, worn: 0.5, soft: 0.16 }, where: [ { on: 'trunk', high: [ - 0.45, 1 ], soft: 0.16 }, { on: [ 'fore', 'hind' ], along: [ 0, 0.52 ], soft: 0.1 } ], share: 0.8 },
		{ tones: { rubbed: 1 }, where: { on: 'head', high: [ 0.2, 1 ], soft: 0.4, ragged: 0.3 }, share: 0.6 },
		{ tones: { gold: 1 }, scrolls: { apart: 40, turns: 1.4, square: 6, wide: 0.4, worn: 0.35, soft: 0.16 }, where: [ { on: 'head', along: [ 0.62, 1.4 ], high: [ 0.3, 1 ], soft: 0.1 }, { on: 'head', along: [ 0.9, 1.5 ], high: [ - 0.7, 0.3 ], soft: 0.1 } ], share: 0.75 },
		{ tones: { dark: 1 }, where: { beside: [ 'eye', 1.6 ], soft: 0.4 }, share: 0.85 },
		{ tones: { maw: 1 }, where: { beside: [ 'lip', 8 ], soft: 0.6, ragged: 0.2 }, share: 0.8 },
	] },
	eyes: EYES.gold, horn: STUFFS,
	hide: { ...HIDES.cat, skin: { colour: [ 0.075, 0.056, 0.034 ], rough: 0.42, wet: 0.2, creases: [ 0.45, 14 ] }, nose: { colour: [ 0.04, 0.032, 0.024 ], rough: 0.42, grain: [ 0.9, 1.2 ], wet: 0.3, creases: [ 0.3, 10 ] } },
	walks: [ 6, 2 ], bears: { neck: 18, nose: 2 },
	tail: { swing: [ 3, 2 ], damp: 0.6, weight: 0.4, hang: { way: [ 0, - 0.5, - 0.86 ], mid: [ 0, - 1, - 0.35 ], tip: [ 0, - 0.9, - 0.4 ] } },
};

// The pixiu ( 貔貅, 天禄, 辟邪 ), which swallows gold and lets none of it out: the winged lion that stands before the tombs of the Southern Dynasties, chest out, head thrown back, a beard down to its breast. White as
// old jade with a breath of green in the shade, one horn bent back over its head, and all that is long on it gold: mane, beard, the flames at its shoulders and its hocks, the edges of its feathers.
import { CLOSE, ears, EYES, fangs, fur, HIDES, rims, STUFFS, under } from '../Coats.ts';
import type { Card } from '../Card.ts';
import { TONES } from '../Palette.ts';
import { feather, pinions } from '../Quills.ts';
import type { Tone, Where } from '../../../../packages/render/creatures.ts';

/** Mutton-fat jade: green where the light does not reach, white at the ends. */
const JADE: Tone = { at: [ 0, 0.4, 0.8, 1 ], along: [ [ 0.16, 0.19, 0.15 ], [ 0.4, 0.43, 0.35 ], [ 0.66, 0.66, 0.57 ], [ 0.8, 0.79, 0.71 ] ], vary: 0.12 };
/** Old gold, its ends in the light. */
const GOLD: Tone = { at: [ 0, 0.35, 0.75, 1 ], along: [ [ 0.07, 0.034, 0.01 ], [ 0.27, 0.135, 0.028 ], [ 0.56, 0.32, 0.075 ], [ 0.8, 0.58, 0.24 ] ], vary: 0.25 };
/** Where it has a mane: a crest from between its ears down the back of its neck to its withers, and no more; its breast is smooth. */
const CREST: Where[] = [ { on: 'head', along: [ 1.24, 2 ], high: [ [ [ 1.24, 0.9 ], [ 1.4, 0.6 ], [ 1.6, 0.3 ], [ 2, 0.1 ] ], 1 ], soft: 0.08, ragged: 0.12, grain: 0.05 }, { on: 'neck', high: [ 0.25, 1 ], soft: 0.14, ragged: 0.16, grain: 0.05 }, { on: 'trunk', along: [ 0, 0.12 ], high: [ 0.5, 1 ], soft: 0.08, ragged: 0.1 } ];
/** The tongues of flame: at its shoulders, its elbows and its hocks; the plume of its tail; its beard and its brows. */
const SHOULDER: Where = { on: 'fore', along: [ 0.04, 0.2 ], high: [ 0.1, 1 ], soft: 0.06, ragged: 0.1 }, ELBOW: Where = { on: 'fore', along: [ 0.38, 0.5 ], high: [ - 1, - 0.5 ], soft: 0.05 }, HOCK: Where = { on: 'hind', along: [ 0.5, 0.62 ], high: [ - 1, - 0.55 ], soft: 0.05 }, PLUME: Where = { on: 'tail', along: [ 0.72, 1 ], soft: 0.08 }, BEARD: Where = { on: 'head', of: 'jaw', along: [ 0.3, 0.86 ], high: [ - 1, - 0.93 ], soft: 0.05 },
	BROW: Where = { on: 'head', along: [ 0.94, 1.16 ], high: [ [ [ 0.94, 0.62 ], [ 1.16, 0.44 ] ], [ [ 0.94, 0.86 ], [ 1.16, 0.7 ] ] ], soft: 0.04, ragged: 0.04 };

export const PIXIU: Card = {
	name: 'pixiu', tall: 1.2,
	body: {
		parts: { body: { lioness: 0.65, bear: 0.2, tiger: 0.15 }, head: { roarer: 0.8, leo: 0.2 }, brow: { roarer: 0.6, leo: 0.4 }, nose: 'roarer', ear: 'lioness', tail: 'cat' },
		grow: { head: 1.3, front: 1.16, fore: 1.06, ear: 0.7, muzzle: 1.16, chin: 1.12, nose: 0.94, eye: 1.24, tail: 0.94 },
		feet: 'lioness', paws: 1.36, neck: 46, nose: 6, eyes: { long: 1.24, open: 0.56, slant: 15 },
		horns: [
			// ( in the middle of its brow, swept back )
			{ stuff: 'jade', bone: 'head', cell: 2, furrow: 0.14, many: 6, long: 4, beams: [ { path: [ [ 0, 508, 392 ], [ 0, 546, 392 ], [ 0, 586, 372 ], [ 0, 614, 334 ], [ 0, 624, 286 ], [ 0, 616, 240 ], [ 0, 600, 206 ] ], r: [ 15, 14.4, 12.6, 10, 7, 3.8, 0.8 ] } ] },
			...fangs( 1.15 ),
		],
		wings: { long: 430, hand: 0.95, broad: 1.2, many: [ 9, 12, 5 ], flesh: 0.5, slope: - 6, out: 30, roll: 56 },
		build: { girth: { chest: [ 1.12, 1.12 ], belly: 0.96, neck1: 1.16, neck2: 1.18, neck3: 1.14, humerus: 1.1, radius: 1.14, tail5: 1.3, tail6: 1.5, tail7: 1.5, tail8: 1.1 } },
	},
	coat: { tones: { ...TONES, jade: JADE, gold: GOLD }, fur: fur( CLOSE, 1, { long: { tail: 40, belly: 24, chin: 14, lip: 5 }, tufts: [
		{ where: CREST, long: 118, hang: 0.16, but: { lift: 0.9, lock: 2, curl: 0.35, wild: 0.6 } },
		{ where: { on: 'trunk', along: [ 0.1, 1 ], high: [ 0.93, 1 ], soft: 0.04 }, long: 44, but: { lift: 1.2, lock: 1.6 } },
		{ where: SHOULDER, long: 70, hang: - 0.1, but: { lift: 0.8, lock: 2 } },
		{ where: ELBOW, long: 38, hang: 0, but: { lift: 0.9, lock: 1.8 } },
		{ where: HOCK, long: 38, hang: 0, but: { lift: 0.9, lock: 1.8 } },
		{ where: PLUME, long: 120, hang: 0.2, but: { lift: 0.5, lock: 2, curl: 0.3 } },
		{ where: BROW, long: 44, hang: - 0.1, but: { lift: 0.9, lock: 2, wild: 0.6 } },
		// ( down to its breast )
		{ where: BEARD, long: 175, hang: 0.8, but: { lift: 0.6, lock: 2, wild: 0.6 } },
	] } ), paint: [
		{ tones: { jade: 1 } },
		...under( { snow: 0.7, jade: 0.3 }, - 0.4 ),
		{ tones: { snow: 0.6, jade: 0.4 }, where: { on: 'head', along: [ 0, 0.7 ], soft: 0.14 } },
		{ tones: { peat: 0.7, gold: 0.3 }, where: { on: 'head', whisker: 1.6, soft: 0.12 }, share: 0.6 },
		{ tones: { gold: 1 }, where: [ ...CREST, SHOULDER, ELBOW, HOCK, PLUME, BEARD, BROW, { on: 'trunk', high: [ 0.93, 1 ], soft: 0.05 } ], share: 0.97 },
		// ( gold dust over its eyes and down its nose )
		{ tones: { gold: 1 }, where: { on: 'head', along: [ 0.5, 1.24 ], high: [ 0.78, 1 ], soft: 0.16, ragged: 0.2, grain: 0.04 }, share: 0.5 },
		// ( and clouds on its flanks, as if the light were in the stone )
		{ tones: { gold: 0.85, jade: 0.15 }, where: [ { on: 'trunk', high: [ - 0.6, 0.86 ], soft: 0.15 }, { on: [ 'fore', 'hind' ], along: [ 0, 0.62 ], soft: 0.1 }, { on: 'neck', high: [ - 0.9, 0.2 ], soft: 0.15 } ], scrolls: { apart: 124, turns: 1.6, wide: 0.27, square: 2, worn: 0.3, soft: 0.14 }, share: 0.8 },
		{ tones: { gold: 0.7, jade: 0.3 }, where: [ { on: 'head', along: [ 0.7, 1.3 ], high: [ - 0.75, 0.1 ], soft: 0.12, ragged: 0.12 } ], stripes: { apart: 30, wide: 0.24, uneven: 0.7, swerve: [ 18, 2.6 ] }, share: 0.8 },
		{ tones: { umber: 0.8, black: 0.2 }, where: { beside: [ 'lip', 4 ], soft: 0.4, ragged: 0.1 }, share: 0.8 },
		...rims( { gold: 0.6, peat: 0.4 }, 1.7, 0.8 ), ...rims( { black: 1 }, 1.3, 0.95 ),
		...ears( { jade: 0.8, gold: 0.2 }, { gold: 0.5, snow: 0.5 } ),
	] },
	plumage: pinions(
		{ jade: { colour: [ 0.66, 0.67, 0.58 ], vary: 0.08 }, green: { colour: [ 0.2, 0.3, 0.24 ], vary: 0.15 }, gold: { colour: [ 0.58, 0.34, 0.075 ], vary: 0.14, lustre: 0.2 }, dark: { colour: [ 0.1, 0.07, 0.03 ], vary: 0.15 } },
		{
			primary: feather( 'primary', [ { ink: 'jade' }, { ink: 'gold', along: [ 0.58, 1 ], soft: 0.14 }, { ink: 'dark', along: [ 0.88, 1 ], soft: 0.06, share: 0.8 } ] ),
			secondary: feather( 'secondary', [ { ink: 'jade' }, { ink: 'green', along: [ 0.5, 0.8 ], soft: 0.1, share: 0.6 }, { ink: 'gold', along: [ 0.82, 1 ], soft: 0.05 } ] ),
			covert: feather( 'covert', [ { ink: 'jade' }, { ink: 'green', along: [ 0, 0.5 ], soft: 0.2, share: 0.4 }, { ink: 'gold', edge: 0.2, soft: 0.06 } ] ),
			under: feather( 'covert', [ { ink: 'jade' }, { ink: 'gold', along: [ 0.6, 1 ], soft: 0.3, share: 0.6 } ] ),
		}, { size: 1.15, thick: 12 } ),
	eyes: { ...EYES.gold, iris: [ 0.42, 0.24, 0.03 ], inner: [ 0.7, 0.5, 0.12 ], pupil: [ 0.2, 0.42 ] }, hide: { ...HIDES.white, arm: { colour: [ 0.4, 0.38, 0.3 ], rough: 0.9 }, nose: { colour: [ 0.05, 0.036, 0.03 ], rough: 0.5, grain: [ 0.8, 1 ], wet: 0.25 } }, horn: STUFFS,
	walks: [ 8, 2 ], bears: { neck: 8, nose: 0, jaw: 3 },
	tail: { swing: [ 3, 1.8 ], damp: 0.6, weight: 0.3, hang: { way: [ 0, - 0.3, - 0.95 ], mid: [ 0, 0.1, - 1 ], tip: [ 0, 0.9, - 0.4 ] } },
};

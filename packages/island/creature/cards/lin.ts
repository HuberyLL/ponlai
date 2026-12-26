// The qilin ( 麒麟 ): a stag's slender body under dark green scales on cloven hooves, a dragon's brow and nostrils on a horse's long face, antlers, a mane like fire, an ox's tail.
import { EYES, HIDES, STUFFS } from '../Coats.ts';
import type { Card } from '../Card.ts';
import { HORNS, TONES } from '../Palette.ts';
import { QILIN } from '../Qilin.ts';
import { MANE } from '../../../render/creature/Fur.ts';

/** A length told in the first qilin's units, whose blade stands 694 high. */
const OLD = 452 / 694, shorter = ( list: Record<string, number> ) => Object.fromEntries( Object.entries( list ).map( ( [ k, v ] ) => [ k, v * OLD ] ) );

export const LIN: Card = {
	name: 'lin', tall: 1.3, hooved: true,
	body: {
		mix: { body: { horse: 0.55, goat: 0.45 }, head: { horse: 0.42, guardian: 0.58 }, muzzle: { guardian: 0.7, horse: 0.3 }, brow: { guardian: 0.85, horse: 0.15 }, eye: { guardian: 0.7, horse: 0.3 }, chin: { horse: 0.55, guardian: 0.45 }, ear: { goat: 1 }, tail: { cat: 1 } },
		grow: { head: 1.12, ear: 0.9, tail: 0.95, belly: 0.94, neck: 1.02 },
		feet: 'goat', neck: 56, nose: 24, eyes: { long: 1.05, open: 0.95, slant: 9 },
		horns: [ { stuff: 'antler', bone: 'head', cell: 2.2, furrow: 0.18, many: 7, long: 6, burr: 0.14, at: 0.08, beams: [
			{ path: [ [ 16, 518, 388 ], [ 24, 552, 370 ], [ 38, 596, 338 ], [ 60, 640, 312 ], [ 68, 690, 292 ], [ 84, 738, 262 ] ], r: [ 11, 10, 8.4, 6.6, 4.8, 1 ] },
			{ path: [ [ 34, 586, 346 ], [ 34, 630, 330 ], [ 40, 676, 322 ], [ 38, 722, 300 ] ], r: [ 7, 5.8, 4, 0.9 ] },
			{ path: [ [ 22, 548, 372 ], [ 26, 570, 398 ], [ 30, 600, 414 ], [ 34, 628, 418 ] ], r: [ 6.4, 5.2, 3.6, 0.8 ] },
			{ path: [ [ 52, 624, 320 ], [ 74, 644, 306 ], [ 92, 676, 300 ] ], r: [ 5, 4, 0.8 ] },
		] } ],
		limbs: [ { name: 'barbel', parent: 'head', from: [ 20, 432, 458 ], way: [ 1, 0.1, 0.1 ], rest: [ 0.62, 0.1, - 0.78 ], long: 190, links: 10, r: [ 4.4, 4, 3.6, 3.3, 3, 2.7, 2.4, 2, 1.6, 1.2, 0.7 ], hole: 4.6, step: 3 } ],
		build: { girth: { neck2: 0.96, neck3: 0.94, radius: 0.94, hand: 0.92, tibia: 0.94, foot: 0.92 } },
	},
	scales: { ...QILIN.scales!, tones: HORNS, long: shorter( QILIN.scales!.long as Record<string, number> ), shapes: QILIN.scales!.shapes.map( ( [ long, shape ] ) => [ long * OLD, shape ] ) },
	coat: { tones: TONES, paint: [
		// ( the mane: cinnabar in its depth, its ends worn to orange; the beard and the tail's end the same )
		{ tones: { flare: 0.85, cinnabar: 0.15 } },
		{ tones: { umber: 0.6, flare: 0.4 }, where: { on: [ 'fore', 'hind' ], along: [ 0.4, 1 ] } },
	], fur: { ...QILIN.coat!.fur, sort: MANE, long: shorter( QILIN.coat!.fur.long as Record<string, number> ), tufts: QILIN.coat!.fur.tufts!.map( ( t ) => ( { ...t, long: t.long * OLD } ) ) } },
	flesh: QILIN.flesh, eyes: EYES.gold, hide: { ...HIDES.hoofed, skin: { colour: [ 0.012, 0.016, 0.013 ], rough: 0.55, grain: [ 0.5, 1.1 ] }, nose: { colour: [ 0.03, 0.028, 0.024 ], rough: 0.45, grain: [ 0.8, 1.1 ], wet: 0.2 } }, horn: STUFFS,
	walks: [ 6, 6 ], bears: { neck: 10, nose: 6 },
	tail: { swing: [ 2.4, 1.6 ], damp: 0.6, weight: 0.3, hang: { way: [ 0, - 0.2, - 1 ], mid: [ 0, - 1, - 0.5 ], tip: [ 0, 0.4, - 0.9 ] } },
	trails: [ { bones: Array.from( { length: 10 }, ( _, i ) => `barbel${ i + 1 }` ), both: true, swing: [ 3.4, 1.8 ], damp: 0.5, weight: 0.45, hang: { way: [ 0.8, 0.28, - 0.52 ], mid: [ 0.5, - 0.55, - 0.7 ], tip: [ 0.3, 0.95, - 0.1 ] }, sway: { far: [ 8, 8 ], often: 0.31, from: 0.2 } } ],
};

// The plains zebra ( Equus quagga ): a stout small horse with big ears, an upright mane that is striped with its neck, and a tail that is tufted from half its length.
import { ears, EYES, fur, HIDES, mane, rims, SHORT, snout, STUFFS, tassel, whiskers } from '../Coats.ts';
import type { Card } from '../Card.ts';
import { TONES } from '../Palette.ts';
import type { Layer } from '../../../../packages/render/creatures.ts';

/** Black as wide as white: across the neck and the barrel, slanting back over the haunches, round the legs down to the hooves, fine on the face. */
const STRIPES: Layer = { tones: { black: 0.8, umber: 0.2 }, stripes: { apart: { else: 54, neck: 44, fore: 32, hind: 38, tail: 26, head: 15, ear: 24 }, wide: { else: 0.5, head: 0.46, tail: 0.44 }, uneven: 0.3, swerve: [ 22, 4 ] }, where: [ { on: [ 'trunk', 'neck' ], high: [ - 0.9, 1 ], soft: 0.06 }, { on: [ 'fore', 'hind' ], along: [ 0, 0.95 ], soft: 0.04 }, { on: 'head', along: [ 0.3, 2 ], soft: 0.06 }, { on: 'tail', along: [ 0, 0.5 ] } ] };

export const ZEBRA: Card = {
	name: 'zebra', tall: 1.3, hooved: true,
	body: {
		parts: { body: 'horse' },
		grow: { head: 1.1, ear: 1.3, legs: 0.93, belly: 1.05 },
		neck: 50, nose: 40,
		build: { girth: { neck1: [ 1, 1.08 ], neck2: [ 1.04, 1.12 ], neck3: [ 1.06, 1.12 ], neck4: 1.06, radius: 1.08, hand: 1.08, tibia: 1.06, foot: 1.06 }, long: { neck1: 0.92, neck2: 0.92, neck3: 0.92 } },
	},
	coat: { tones: TONES, fur: fur( SHORT, 1.1, { tufts: [ ...mane( 36, { up: true, wide: 0.06 } ), ...tassel( 120, 0.5 ) ] } ), paint: [
		{ tones: { ivory: 0.55, ash: 0.3, snow: 0.15 } },
		{ tones: { cream: 0.5, ivory: 0.5 }, where: { on: 'trunk', high: [ 0.3, 1 ], soft: 0.3 }, share: 0.4 },
		STRIPES,
		...snout( { black: 0.7, peat: 0.3 }, 0.26, 0.95 ),
		...rims( { black: 1 }, 1.3, 0.85 ),
		...ears( { ivory: 0.8, ash: 0.2 }, { ivory: 0.7, smoke: 0.3 }, { black: 0.9, ivory: 0.1 } ),
		{ tones: { black: 0.85, ivory: 0.15 }, where: { on: 'tail', along: [ 0.5, 1 ], soft: 0.1 } },
	] },
	eyes: EYES.deer, whiskers: whiskers( 30, - 0.1, 0.07 ), hide: HIDES.hoofed, horn: STUFFS,
	walks: [ 14, 4 ], bears: { neck: 14, nose: 8 },
	tail: { swing: [ 3, 1.8 ], damp: 0.6, weight: 0.4, hang: { way: [ 0, - 0.75, - 0.66 ], mid: [ 0, - 1, - 0.2 ], tip: [ 0, - 1, - 0.04 ] } },
};

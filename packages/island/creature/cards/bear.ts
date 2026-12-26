// The brown bear ( Ursus arctos ): a hump of muscle over the shoulders, a dished face with small eyes, a shaggy coat with worn ends.
import { ears, EYES, fur, HIDES, rims, saddle, snout, socks, STUFFS, WINTER } from '../Coats.ts';
import type { Card } from '../Card.ts';
import { TONES } from '../Palette.ts';

export const BROWN_BEAR: Card = {
	name: 'brownbear', tall: 1.05,
	body: {
		mix: { body: { bear: 1 }, head: { grizzly: 0.85, bear: 0.15 }, chin: { grizzly: 0.4, lioness: 0.6 }, ear: { bear: 1 }, tail: { cat: 1 } },
		grow: { head: 1.06, ear: 0.8, tail: 0.24, eye: 0.9 },
		feet: 'lioness', paws: 1.3, neck: 16, nose: 10, eyes: { long: 1, open: 0.95 },
		build: { girth: { neck1: 1.06, neck2: 1.08 } },
	},
	coat: { tones: TONES, fur: fur( WINTER, 1.1, { long: { nose: 1.6, lip: 4, bridge: 5, face: 9, brow: 14, crown: 24, cheek: 34, foreleg: 24, shank: 22, forefoot: 13, hindfoot: 12, ear: 14, earTip: 16, tail: 30, tailTip: 30 } } ), paint: [
		{ tones: { sable: 0.55, umber: 0.3, tan: 0.15 } },
		...saddle( { sable: 0.6, honey: 0.4 }, 0.6, 0.7 ),
		...socks( { umber: 0.7, sable: 0.3 }, 0.42 ),
		{ tones: { sable: 0.6, tan: 0.4 }, where: { on: 'head' } },
		...snout( { tan: 0.6, umber: 0.4 }, 0.62, 0.85 ),
		...rims( { umber: 1 }, 1.6, 0.7 ), ...rims( { black: 1 }, 1.18, 0.95 ),
		...ears( { sable: 0.5, umber: 0.5 }, { umber: 0.6, tan: 0.4 } ),
	] },
	eyes: EYES.boar, hide: HIDES.hound, horn: STUFFS,
	walks: [ 6, 2 ], bears: { neck: 8, nose: 4 },
	tail: { swing: [ 5, 4 ], damp: 0.8, weight: 0.2, hang: { way: [ 0, - 0.9, - 0.45 ], tip: [ 0, - 1, - 0.2 ] } },
};

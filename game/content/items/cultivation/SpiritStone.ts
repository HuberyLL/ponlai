// A stone that holds the breath of one of the five phases, as it is spent: a crystal the length of a finger, closed at
// both ends, dug out loose from clay. There is one of each phase, and they differ in nothing but their colour and which
// crystal it was.
import { type HeldItem as Item, crystalOf } from '../../../../packages/render/making.ts';
import { type Phase, crystal } from '../../buildings/cultivation/Looks.ts';

export const spiritStone = ( phase: Phase, seed: number ): Item => ( {
	pieces: { stone: { by: 'forming', of: { ...crystal( phase ), form: crystalOf( { long: 0.021, thick: 0.017, both: true, uneven: 0.75, steep: 1.15 }, seed ) } } },
	grips: { fingers: { from: [ - 0.012, 0, 0 ], to: [ 0.012, 0, 0 ], palm: [ 0, 1, 0 ], worn: 0.1 } },
	down: [ 0, - 1, 0 ],
} );

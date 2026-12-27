// What lies on a roof in Japan that is no tile: bark of the cypress and shingles split so thin that they bend, both
// laid so close that only a finger's breadth of each is seen and the roof is one smooth back with a thick, clean
// edge; and reed or straw half a metre thick, combed down and cut along the eave.
import type { Thatch } from '../../../../packages/render/building.ts';
import { type Scales, type Straw } from '../Coverings.ts';
import { madeOf } from '../Making.ts';
import { COVERS } from '../europe/Covers.ts';
import { PIECE } from '../china/Woods.ts';

const { of: straw, ridge, hazel } = madeOf( COVERS.straw, { hazel: 'roofHazel' } ), thin = { ...PIECE, wood: 'woodBark', end: 'woodBarkEnd', askew: 0, bowed: 0.004, edge: [ 0.0006, 0.002 ] as const, checks: { ...PIECE.checks, per: 0.4 }, fine: [ 0.007, 0.0026 ] as const };
/** A layer of bark, or of thin shingles, as broad as one sees them run through: several courses in one piece. */
const layered = ( name: string, wood: string, [ long, broad, thick, shown ]: readonly [ number, number, number, number ] ): Scales => ( { as: 'scales', name, piece: { wood: { ...thin, wood, end: `${ wood }End` } }, courses: [ [ long, broad, thick, shown ] ], breadths: [ 0.7, 0.85, 1, 1.2, 1.35 ], gap: 0.002, hangs: 0.05, variants: 8, loose: 0.55, split: true } );

/** `far`: how thick it lies. The tufts are longer the thicker it is, so that each still lies nearly in the roof's plane. */
const deep = ( far: number ): Thatch => ( { ...straw, thick: far, laths: 0.17, apart: 0.075, reach: 0.2, strays: 0.002, askew: 0.006, uneven: 0.004, tuft: { ...straw.tuft, stalk: 'greyStraw', blade: 'greyStrawLeaf', length: [ 1.36, 1.46 ], stalks: 520, held: [ 0.056, 0.02 ], foot: [ 0.056, 0.02 ], tips: [ 0.06, 0.022 ], stray: 0.004, loose: 0.07, bent: 0.015 } } );
export const JAPAN_COVERS = {
	/** bark of the cypress, in strips as long as a forearm, half a finger of each to be seen: on a palace, a shrine, a gate's lintel */
	bark: layered( 'bark', 'woodBark', [ 0.5, 0.62, 0.0085, 0.05 ] ),
	/** shingles a few millimetres thick, split along the grain: on a hut for tea, on a prince's house */
	thin: layered( 'thin shingle', 'woodShingle', [ 0.3, 0.32, 0.0062, 0.036 ] ),
	/** straw as deep as an arm is long, over a farmer's house under a steep roof or over the oldest shrines */
	deep: { as: 'straw', of: deep( 0.5 ), ridge: { ...ridge, thick: 0.24, tuft: { ...ridge.tuft, stalk: 'greyStraw', blade: 'greyStrawLeaf', stray: 0.004, loose: 0.07 } }, hazel, band: 0.95, high: 0.4 } satisfies Straw,
	/** the same under a ridge of planks: no band of its own */
	shrine: { as: 'straw', of: deep( 0.5 ), ridge: { ...ridge, thick: 0.08, tuft: { ...ridge.tuft, stalk: 'greyStraw', blade: 'greyStrawLeaf' } }, hazel, band: 0.5, high: 0.4 } satisfies Straw,
} as const;

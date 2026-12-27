// The wood is told in a screen's primaries, the water in those of Rec. 2020: a few metres of it let through a purer blue-green than a screen's three can mix.
import type { Vec } from '../../../packages/render/light/index.ts';
import { narrow, wide } from '../../../packages/render/sea/index.ts';

/** Three colours as the columns of a matrix, four numbers to each. */
const columns = ( turn: ( c: Vec ) => Vec ): number[] => [ ...( [ [ 1, 0, 0 ], [ 0, 1, 0 ], [ 0, 0, 1 ] ] as const ).flatMap( ( c ) => [ ...turn( c ), 0 ] ), 0, 0, 0, 1 ];

export const TO_WIDE = columns( wide );
export const TO_SCREEN = columns( narrow );

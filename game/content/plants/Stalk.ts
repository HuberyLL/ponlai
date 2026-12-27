// A stalk by itself: a line without ranks of members along it, bare or with something at its end.
import type { Shoot } from '../../../packages/render/plants.ts';

/** What stands evenly along a line, none longer than the next. */
export const EVEN = { widest: 0.5, base: 0.2, tip: 0.2, foot: 0.95, end: 0.95 };

export const stalk = ( line: Omit<Shoot, 'kind' | 'bare' | 'rank' | 'count' | 'outline' | 'angle'> ): Shoot => ( { kind: 'shoot', bare: 1, rank: 'spiral', count: 0, outline: EVEN, angle: [ 1, 1 ], ...line } );

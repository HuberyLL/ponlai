// Where the fox's eyes sit: the body is cut open there and the coat ends there. Millimetres, in the head's frame ( Fox.ts ).
import type { Vec } from '../../render/creature/Vec.ts';

/** The eyeball's middle, in the head's frame. */
export const EYE: Vec = [ 20.6, 0.2, - 0.8 ];

/** Which way the lids open, and the way from their inner corner to the outer one, which stands higher. */
export const LIDS: { out: Vec; across: Vec } = { out: [ 0.44, 0.06, 0.9 ], across: [ 0.83, 0.38, - 0.41 ] };

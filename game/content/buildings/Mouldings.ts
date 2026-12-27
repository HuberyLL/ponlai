// Mouldings that belong to no order: the foot and the head of a high base, a string between two storeys, the
// block under a column, the scroll that carries a shelf or a cornice. Each is a list of members drawn for a column
// one metre thick, as an order's are ( render/building/plan/Orders.ts ), so it runs along any line and is laid at
// any size; a list of materials only says in which stone.
import type { Member } from '../../../packages/render/building.ts';
import type { MouldBand, PedestalKit, PieceKit, Stone } from './Orders.ts';

export const MOULDINGS = {
	foot: [ [ 'fillet', 0.16, 0.2 ], [ 'torus', 0.09, 0.2 ], [ 'cyma', 0.13, 0.06 ], [ 'fillet', 0.03, 0.02 ] ],
	head: [ [ 'fillet', 0.03, 0.03 ], [ 'reversa', 0.1, 0.1 ], [ 'fillet', 0.13, 0.19 ], [ 'cyma', 0.1, 0.26 ], [ 'fillet', 0.05, 0.27 ] ],
	string: [ [ 'reversa', 0.05, 0.04 ], [ 'fillet', 0.05, 0.08 ], [ 'cyma', 0.04, 0.1 ], [ 'fillet', 0.02, 0.105 ] ],
} as const satisfies Readonly<Record<string, readonly Member[]>>;

/** One of them, or any other list of members, in a stone. */
export const moulding = ( members: readonly Member[], stone: Stone, long = 2.2 ): MouldBand => ( { as: 'moulding', members, deep: 0.25, stone, long } );
/** The block a column or a figure stands on, with its own foot and head. */
export const pedestal = ( stone: Stone ): PedestalKit => ( { as: 'pedestal', stone, base: [ [ 'fillet', 0.14, 0.12 ], [ 'cyma', 0.1, 0.03 ], [ 'fillet', 0.02, 0.02 ] ], cap: [ [ 'reversa', 0.08, 0.06 ], [ 'fillet', 0.09, 0.13 ], [ 'cyma', 0.05, 0.15 ] ] } );
/** The same with hardly more than a plinth. */
export const plainPedestal = ( stone: Stone ): PedestalKit => ( { as: 'pedestal', stone, base: [ [ 'fillet', 0.12, 0.05 ] ], cap: [] } );
/** A block that stands out of a wall and carries something: a scroll seen from its side. */
export const scrollBlock = ( stone: Stone, high = 0.6, out = 0.7, broad = 0.32 ): PieceKit => ( { as: 'piece', of: { ...stone, form: { kind: 'joined', soft: 0.01, of: [ { form: { kind: 'sawn', thick: broad, straight: true, line: [ [ - 0.2, 0 ], [ 0, 0 ], [ 0.12 * out, 0.04 * high ], [ 0.3 * out, 0.2 * high ], [ 0.62 * out, 0.52 * high ], [ 0.94 * out, 0.66 * high ], [ out, 0.8 * high ], [ out, high ], [ - 0.2, high ] ] }, turn: [ 0, - Math.PI / 2, 0 ] }, ...[ - 1, 1 ].map( ( e ) => ( { form: { kind: 'box' as const, size: [ 0.06, 0.8 * high, 0.05 ] as [ number, number, number ] }, at: [ e * broad / 4, 0.36 * high, 0.42 * out ] as [ number, number, number ], turn: [ - 0.85, 0, 0 ] as [ number, number, number ], less: true } ) ) ] } } } );

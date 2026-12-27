// The columns of Egypt and of the Maya as tables, told and laid as the orders of Greece and Rome are
// ( render/building/plan/Orders.ts, ../Orders.ts ): every number a share of the shaft's diameter.
//
// Those of Egypt are plants in stone. The shaft is a stalk, or a bundle of them, drawn in where it leaves the
// ground and tied under its head with five bands; the head is the open flower, or a bud still shut, and a block
// hardly broader than the shaft lies on it, so that the beam seems to rest on the plant itself.
import type { Member, Order } from '../../../../packages/render/building.ts';

const TIED: Member[] = Array.from( { length: 5 }, (): Member => [ 'torus', 0.05, 0.478 ] );
const PLAIN = { face: 0.36, architrave: [ [ 'fillet', 0.54, 0 ] ], frieze: { high: 0 }, cornice: [], sima: [], apart: 2.2 } as const satisfies Partial<Order>;

export const ANCIENT_ORDERS = {
	/** the flower open, as wide again as its stalk */
	openFlower: { ...PLAIN, name: 'openFlower', column: 5.77, base: { round: [ [ 'fillet', 0.15, 0.68 ], [ 'slope', 0.02, 0.66 ] ] }, shaft: { top: 0.9, swell: 0.6, drums: 8, foot: 0.12 },
		capital: { as: 'cushion', high: 1.36, round: [ [ 'fillet', 0.02, 0.45 ], ...TIED, [ 'fillet', 0.05, 0.455 ], [ 'cavetto', 0.7, 0.8 ], [ 'fillet', 0.045, 0.82 ] ], slab: [ 0.26, 0.36 ] } },
	/** the bud shut: widest where it leaves the bands */
	shutBud: { ...PLAIN, name: 'shutBud', column: 4.57, base: { round: [ [ 'fillet', 0.15, 0.68 ], [ 'slope', 0.02, 0.66 ] ] }, shaft: { top: 0.9, swell: 0.7, drums: 6, foot: 0.14 },
		capital: { as: 'cushion', high: 1.42, round: [ [ 'fillet', 0.02, 0.45 ], ...TIED, [ 'slope', 0.05, 0.53 ], [ 'slope', 0.14, 0.555 ], [ 'slope', 0.3, 0.52 ], [ 'slope', 0.38, 0.41 ] ], slab: [ 0.26, 0.42 ] } },
	/** the same as a bundle of stalks, each with a bud of its own */
	budBundle: { ...PLAIN, name: 'budBundle', column: 4.8, base: { round: [ [ 'fillet', 0.13, 0.66 ] ] }, shaft: { top: 0.88, swell: 0.6, drums: 5, foot: 0.14, flutes: { count: 8, deep: 0.05 } },
		capital: { as: 'cushion', high: 1.4, stalks: true, round: [ [ 'fillet', 0.02, 0.43 ], ...TIED, [ 'slope', 0.05, 0.5 ], [ 'slope', 0.16, 0.525 ], [ 'slope', 0.3, 0.49 ], [ 'slope', 0.38, 0.39 ] ], slab: [ 0.24, 0.42 ] } },
	/** a palm: a round stem, eight leaves that bend out over its bands */
	palm: { ...PLAIN, name: 'palm', column: 6.4, base: { round: [ [ 'fillet', 0.13, 0.66 ] ] }, shaft: { top: 0.86, swell: 0.4, drums: 6 },
		capital: { as: 'cushion', high: 1.5, stalks: { count: 8, deep: 0.075 }, round: [ [ 'fillet', 0.02, 0.43 ], ...TIED, [ 'slope', 0.1, 0.5 ], [ 'slope', 0.42, 0.55 ], [ 'cavetto', 0.4, 0.72 ], [ 'fillet', 0.05, 0.7 ] ], slab: [ 0.25, 0.4 ] } },
	/** a pillar whose corners were cut away until it had sixteen sides, a slab on it */
	manySided: { ...PLAIN, name: 'manySided', column: 5.4, base: { round: [ [ 'fillet', 0.08, 0.7 ] ] }, shaft: { top: 0.86, swell: 0, drums: 4, flutes: { count: 16, deep: 0.012, as: 'edge' } }, capital: { as: 'cushion', high: 0.24, round: [ [ 'fillet', 0.015, 0.43 ], [ 'fillet', 0.015, 0.435 ] ], slab: [ 0.21, 0.5 ] } },
	/** the Maya's: a plain drum under a slab wider than it */
	drumAndSlab: { ...PLAIN, name: 'drumAndSlab', column: 3.6, shaft: { top: 1, swell: 0, drums: 4 }, capital: { as: 'cushion', high: 0.34, round: [ [ 'fillet', 0.02, 0.5 ], [ 'fillet', 0.02, 0.505 ] ], slab: [ 0.3, 0.68 ] } },
} as const satisfies Readonly<Record<string, Order>>;

/** Mouldings that run round a body, each drawn one metre high: its size is how high it is. */
export const ANCIENT_MOULDINGS = {
	/** Egypt's one cornice: a round roll, a hollow that comes out as it rises, a flat edge */
	hollow: [ [ 'torus', 0.15, 0.1 ], [ 'cavetto', 0.6, 0.42 ], [ 'fillet', 0.25, 0.45 ] ],
	/** the Maya's belt: out, straight, and in again */
	belt: [ [ 'slope', 0.34, 0.42 ], [ 'fillet', 0.28, 0.3 ], [ 'slope', 0.38, 0.06 ] ],
} as const satisfies Readonly<Record<string, readonly Member[]>>;

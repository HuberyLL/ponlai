import { isBuilt } from './buildings.ts';
import { count } from './items.ts';
import type { Items, SimState } from './types.ts';

// What the island holds: the items in its built buildings' stores (a chest's contents), counted by kind.
// What an islander carries is their own, what lies on the ground no one's store, and what was
// brought to a site is the site's (buildings.ts). The build bar reads its costs against what lies on
// the island for anyone to fetch (`islandStock`: the stores and the piles on the ground, where heavy
// things stay: work.ts), and a cost it lacks informs and never stops a blueprint, since the
// islanders gather what a site lacks. A cost is met when the stock holds every kind it names.

/** The island's stock: every built building's store, summed by item kind. */
export function stockOf( state: SimState ): Items {

	const stock: Items = {};
	for ( const b of state.buildings ) if ( isBuilt( b ) ) for ( const kind in b.items ) stock[ kind ] = count( stock, kind ) + b.items[ kind ];
	return stock;

}

/** What lies on the island for anyone to fetch: the stores' stock and the piles on the ground,
 * summed by item kind. */
export function islandStock( state: SimState ): Items {

	const stock = stockOf( state );
	for ( const p of state.piles ) for ( const kind in p.items ) stock[ kind ] = count( stock, kind ) + p.items[ kind ];
	return stock;

}

/** What a cost lacks against a stock: each kind it needs more of, and how many more; empty when met. */
export function shortfall( cost: Items, stock: Items ): Items {

	const short: Items = {};
	for ( const kind in cost ) {

		const lack = cost[ kind ] - count( stock, kind );
		if ( lack > 0 ) short[ kind ] = lack;

	}
	return short;

}

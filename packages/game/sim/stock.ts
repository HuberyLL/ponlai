import { isBuilt } from './buildings.ts';
import { count } from './items.ts';
import type { Items, SimState } from './types.ts';

// What the island holds: the items in its built buildings' stores (a chest's contents), counted by kind.
//
// What an islander carries is their own, what lies on the ground no one's store, and what was
// brought to a site is the site's (buildings.ts). A blueprint's cost the island lacks informs the
// player and never stops the blueprint, since the islanders gather what a site lacks.

/** Summed by item kind. */
export function stockOf( state: SimState ): Items {

	const stock: Items = {};
	for ( const b of state.buildings ) if ( isBuilt( b ) ) for ( const kind in b.items ) stock[ kind ] = count( stock, kind ) + b.items[ kind ];
	return stock;

}

/** What lies on the island for anyone to fetch, which the build bar reads its costs against: the
 * stores and the piles on the ground, where heavy things stay (work.ts). */
export function islandStock( state: SimState ): Items {

	const stock = stockOf( state );
	for ( const p of state.piles ) for ( const kind in p.items ) stock[ kind ] = count( stock, kind ) + p.items[ kind ];
	return stock;

}

/** What a cost needs more of, and how many more; empty when met. */
export function shortfall( cost: Items, stock: Items ): Items {

	const short: Items = {};
	for ( const kind in cost ) {

		const lack = cost[ kind ] - count( stock, kind );
		if ( lack > 0 ) short[ kind ] = lack;

	}
	return short;

}

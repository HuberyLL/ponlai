import { bagOf, count, fits, itemCount, transfer } from '../items.ts';
import { clearPile, dropAt, pileStore } from '../piles.ts';
import { register } from '../registry.ts';
import type { Sim } from '../Sim.ts';
import type { PileState, Vec2, Villager } from '../types.ts';

// Putting down and picking up: `put` at the ground, wherever one stands, and `take` at a pile.
//
// As a chest's `put` and `take` (chest.ts) on the ground (piles.ts). One puts a thing down before
// the feet, not on them. What the cell there cannot take falls on the nearest cells that can, so
// `put` always succeeds for what the bag holds; a `take` that does not fit is refused whole.

// The cell next to the one at the feet, the way the body faces; the one at the feet where one
// cannot walk to that.
function before( { grid }: Sim, { pos, facing }: Villager ): Vec2 {

	const x = pos.x + Math.round( facing.x ) * grid.size, z = pos.z + Math.round( facing.z ) * grid.size, k = grid.indexAt( x, z );
	return k >= 0 && grid.open[ k ] === 1 && grid.region[ k ] === grid.region[ grid.indexAt( pos.x, pos.z ) ] ? { x, z } : pos;

}

register( { options: [
	{ id: 'put', at: 'ground', motion: 'crouch', make: () => ( {
		open: () => true,
		start: ( sim, body, args ) => {

			const what = itemCount( args );
			if ( typeof what === 'string' ) return { ok: false, reason: what };
			const bag = bagOf( sim, body );
			const carried = count( bag.items, what.item );
			if ( carried < what.n ) return { ok: false, reason: `the bag holds ${ carried } ${ what.item }` };
			dropAt( sim, bag, before( sim, body ), what.item, what.n );
			return { ok: true, value: `put ${ what.n } ${ what.item } down` };

		},
	} ) },
	{ id: 'take', at: 'pile', motion: 'crouch', make: ( pile: PileState ) => ( {
		open: () => true,
		start: ( sim, body, args ) => {

			const what = itemCount( args );
			if ( typeof what === 'string' ) return { ok: false, reason: what };
			const bag = bagOf( sim, body ), store = pileStore( pile );
			const lying = count( store.items, what.item );
			if ( lying < what.n ) return { ok: false, reason: `${ pile.id } holds ${ lying } ${ what.item }` };
			if ( ! fits( bag, what.item, what.n ) ) return { ok: false, reason: 'too heavy to carry' };
			transfer( sim, store, bag, what.item, what.n );
			clearPile( sim, pile );
			return { ok: true, value: `took ${ what.n } ${ what.item } from ${ pile.id }` };

		},
	} ) },
] } );

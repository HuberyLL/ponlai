import { bagOf, count, fits, itemCount, transfer } from '../items.ts';
import { clearPile, dropAt, pileStore } from '../piles.ts';
import { itemKinds, register } from '../registry.ts';
import type { PileState } from '../types.ts';
import { DONE, GROUND, carried, doAt, failed, fetch, fits as fitsKnown, places } from './carrying.ts';

// Putting down and picking up: `put` at the ground, wherever one stands, and `take` at a pile.
//
// Putting things down and picking them up again, as a chest's `put` and `take` (chest.ts) on the
// ground (piles.ts):
//
// - `put` ( { item, count = 1 } ) at the ground (content/sleep.ts: every islander stands at it),
//   instant: what the islander carries falls at its feet, and what that cell cannot take on the
//   nearest cells that can, so it always succeeds for what the bag holds.
// - `take` ( { item, count = 1 } ) at a pile, instant: refused whole when the pile holds fewer, or
//   when the islander cannot carry them all (items.ts, the load limit). A pile taken empty is gone.

register( { options: [
	{ id: 'put', at: 'ground', motion: 'crouch', make: () => ( {
		open: () => true,
		start: ( sim, body, args ) => {

			const what = itemCount( args );
			if ( typeof what === 'string' ) return { ok: false, reason: what };
			const bag = bagOf( sim, body );
			const carried = count( bag.items, what.item );
			if ( carried < what.n ) return { ok: false, reason: `the bag holds ${ carried } ${ what.item }` };
			dropAt( sim, bag, body.pos, what.item, what.n );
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
], activities: [
	{
		id: 'pick', args: [ 'item', 'from' ], repeats: true, counts: 'taken',
		plans: ( p ) => itemKinds().flatMap( ( { id: item } ) => [ GROUND, ...places( p, item ).filter( ( from ) => from !== GROUND ) ].map( ( from ) => [ item, from ] ) ),
		list: ( p ) => itemKinds().filter( ( { id } ) => fitsKnown( p, id ) ).flatMap( ( { id: item } ) => places( p, item ).map( ( from ) => ( { args: { item, from }, gives: item } ) ) ),
		step: ( sim, body, { args: { item, from }, did, left = Infinity } ) => did.take ? DONE : fetch( sim, body, item, from, left ),
	},
	{
		id: 'drop', args: [ 'item' ],
		plans: ( p ) => Object.keys( p.body.bag ).map( ( item ) => [ item ] ),
		// (putting something down answers a need when there is no room for anything that would)
		eases: ( p, { args } ) => Object.keys( p.answers ).filter( ( need ) => ! ( args.item in p.answers[ need ] ) && Object.keys( p.answers[ need ] ).every( ( item ) => carried( p, item ) === 0 && ! fitsKnown( p, item ) ) ),
		list: ( p ) => Object.keys( p.body.bag ).map( ( item ) => ( { args: { item } } ) ),
		step: ( _sim, body, { args: { item }, did } ) => did.put ? DONE : count( body.bag, item ) === 0 ? failed( `no ${ item } in the bag` ) : doAt( 'put', 'ground', { item, count: count( body.bag, item ) } ),
	},
] } );

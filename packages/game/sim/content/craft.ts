import { bagOf, bring, count, spend, weightOf, weightOfKind } from '../items.ts';
import { craftOf, crafts, register } from '../registry.ts';
import type { Items } from '../types.ts';

// Making something by hand: `craft` at the ground, wherever one stands, of what it is made of.
//
// The things made by hand are registered definitions (registry.ts CraftDef: the item made, what it
// is made of, the work and the attribute it leans on; the stone axe's: fell.ts), and this option
// makes any of them, naming none:
//
// - `craft` ( { item, count = 1 } ) at the ground (content/sleep.ts: every islander stands at it),
//   timed: refused for an item nothing makes by hand, while the bag lacks what `count` of it are
//   made of (saying what it lacks), and when the bag could not carry what is made once that is
//   spent. It takes the craft's work times the count over the islander's ability for it
//   (abilities.ts), and holds while the bag still holds what it is made of; its finish spends that
//   and puts what was made in the bag. A new action interrupts it and nothing is spent or made.
//
// The materials are spent at the finish, not at the start, so an interrupted craft loses only the
// time. What a person makes and from what is perceived by everyone (agent.ts Perception `crafts`),
// as people know their own crafts.

// what the bag lacks of `n` of a thing made of `from`
function lacking( bag: Items, from: Readonly<Items>, n: number ): Items {

	const lack: Items = {};
	for ( const kind in from ) if ( count( bag, kind ) < from[ kind ] * n ) lack[ kind ] = from[ kind ] * n - count( bag, kind );
	return lack;

}

// what a collection is in words: "1 branch, 1 stone"
const words = ( items: Items ) => Object.keys( items ).map( ( kind ) => `${ items[ kind ] } ${ kind }` ).join( ', ' );

register( { options: [
	{ id: 'craft', at: 'ground', make: () => ( {
		open: () => crafts().length > 0,
		start: ( sim, body, args ) => {

			if ( args.item === undefined ) return { ok: false, reason: 'no item named' };
			const c = craftOf( args.item );
			if ( ! c ) return { ok: false, reason: `nothing makes ${ args.item } by hand` };
			const n = args.count ?? 1, bag = bagOf( sim, body ), lack = lacking( bag.items, c.from, n );
			if ( Object.keys( lack ).length > 0 ) return { ok: false, reason: `${ n } ${ c.id } needs ${ words( lack ) } more` };
			const made = Object.fromEntries( Object.keys( c.from ).map( ( kind ) => [ kind, c.from[ kind ] * n ] ) );
			if ( weightOf( bag.items ) - weightOf( made ) + n * weightOfKind( c.id ) > bag.capacity ) return { ok: false, reason: 'too heavy to carry' };
			return { ok: true, seconds: Math.ceil( n * c.work / sim.ability( body, c.ability ) ) };

		},
		holds: ( _sim, body, args ) => {

			const c = craftOf( args.item )!;
			return Object.keys( lacking( body.bag, c.from, args.count ?? 1 ) ).length > 0 ? `no longer holds what ${ c.id } is made of` : null;

		},
		finish: ( sim, body, args ) => {

			const c = craftOf( args.item )!, n = args.count ?? 1, bag = bagOf( sim, body );
			for ( const kind in c.from ) spend( sim, bag, kind, c.from[ kind ] * n );
			bring( sim, bag, c.id, n );
			return { ok: true, value: `made ${ n } ${ c.id }` };

		},
	} ) },
] } );

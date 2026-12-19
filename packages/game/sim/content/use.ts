import { answersOf, itemKind, itemKinds, register } from '../registry.ts';
import { BAG, DONE, carried, fetch, fits, places } from './carrying.ts';

// Using an item as an activity: eating, drinking, one piece of it, from wherever it is.
//
// `use` (item, use, from): one piece of an item put to one of its uses (registry.ts ItemDef), taken
// from the bag, the ground or a store (carrying.ts). Each use of an item and each place it comes
// from is a choice of its own. It is there whenever there is a piece to be had, hungry or not; what
// must first be picked from the land is got with `take` (take.ts).

register( { activities: [ {
	id: 'use', args: [ 'item', 'use', 'from' ],
	plans: () => itemKinds().flatMap( ( { id: item, uses } ) => Object.keys( uses ).map( ( use ) => [ item, use ] ) ),
	eases: ( _p, { gives } ) => answersOf( gives ),
	list: ( p ) => itemKinds().flatMap( ( { id: item, uses } ) => Object.keys( uses ).flatMap( ( use ) =>
		[ ...( carried( p, item ) > 0 ? [ BAG ] : [] ), ...( fits( p, item ) ? places( p, item ) : [] ) ].map( ( from ) => ( { args: { item, use, from }, gives: item } ) ) ) ),
	step: ( sim, body, { args: { item, use, from }, did } ) => {

		if ( did.use ) return DONE;
		if ( from !== BAG && ! did.take ) return fetch( sim, body, item, from, 1 );
		return Object.hasOwn( itemKind( item )?.uses ?? {}, use ) ? { tool: 'use', args: { item, use } } : { end: 'failed', reason: `a ${ item } is not for ${ use }` };

	},
} ] } );

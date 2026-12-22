import { isBuilt } from '../buildings.ts';
import { bagOf, count, itemCount } from '../items.ts';
import { buildingKind, register } from '../registry.ts';
import { feed, supplyOf, takesMore } from '../supply.ts';
import type { BuildingState, Items } from '../types.ts';

// Feeding a building what it runs on: `feed` at every building, of what the bag carries that gives it.
//
// It is open while the building has room for a whole piece of the least that any item gives
// (supply.ts `takesMore`), so a mark to feed it (OptionDef `marked`) ends once it is as full as it
// gets. Of the item named, at most `count` goes in (all the bag holds without a count); without an
// item, every item that gives the supply, in the bag's order. A piece goes in only while the
// building has room for all it gives, and the rest stays in the bag.
//
// It names no supply and no kind: a fire fed fuel and anything else that runs on a supply are fed
// alike.

// "3 branch, 1 log"
const words = ( items: Items ) => Object.keys( items ).map( ( kind ) => `${ items[ kind ] } ${ kind }` ).join( ', ' );

register( { options: [
	{ id: 'feed', at: 'building', motion: 'hands', make: ( b: BuildingState ) => ( {
		open: () => isBuilt( b ) && takesMore( b ),
		start: ( sim, body, args ) => {

			const runs = buildingKind( b.kind )?.runs;
			if ( ! runs ) return { ok: false, reason: `${ b.id } runs on nothing` };
			if ( ! isBuilt( b ) ) return { ok: false, reason: `${ b.id } is not built` };
			if ( ! takesMore( b ) ) return { ok: false, reason: `${ b.id } holds all the ${ runs.supply } it takes` };
			let item: string | undefined, n: number | undefined;
			if ( args.item !== undefined ) {

				const what = itemCount( args );
				if ( typeof what === 'string' ) return { ok: false, reason: what };
				if ( supplyOf( what.item, runs.supply ) <= 0 ) return { ok: false, reason: `${ what.item } gives no ${ runs.supply }` };
				if ( count( body.bag, what.item ) < ( args.count ?? 1 ) ) return { ok: false, reason: `the bag holds ${ count( body.bag, what.item ) } ${ what.item }` };
				[ item, n ] = [ what.item, args.count ?? Infinity ];

			}
			const gives = item ?? Object.keys( body.bag ).find( ( kind ) => supplyOf( kind, runs.supply ) > 0 );
			if ( gives === undefined ) return { ok: false, reason: `nothing in the bag gives ${ runs.supply }` };
			const put = feed( sim, b, bagOf( sim, body ), item, n );
			if ( Object.keys( put ).length === 0 ) return { ok: false, reason: `${ b.id } has no room for a whole ${ gives }` };
			return { ok: true, value: `put ${ words( put ) } in ${ b.id }` };

		},
	} ), marked: true },
] } );
